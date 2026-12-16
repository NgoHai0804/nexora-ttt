// Fixture set S: the skills system (spec 005). The scripted model drives the real loop with a real store: it is offered
// only the skills whose site-scope matches the tab, lists them, loads one, and is refused one that belongs elsewhere.
// The skill body reaches the model only on load, inside a <skill> block; the prompt holds names and descriptions.
import { siteOf } from '@src/browser-control';
import type { ToolCallRequest } from '@src/llm';
import { agentSystemPrompt } from '@src/agent/prompt';
import { runSkillsTool } from '@src/agent/skills';
import { toolsForRun } from '@src/agent/tools';
import { deleteSkill, listSkills, modelSkills, saveSkill, summarizeSkills } from '@src/store/skills';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineScenario, outcome } from './registry';
import { runAgent } from './set-f';

const PAGE = `${FIXTURE_ORIGIN}/c-effects.html`;
const BODY_MARKER = 'TAXBODY open the effects page and click Add a row.';

defineScenario({
  id: 'S-005-load-by-site',
  set: 'S',
  title: 'The model loads a skill for its site, and only there',
  covers:
    'the Skills prompt section names the site-matching skill and not the other; skills list shows it; skills load returns the body in a <skill> block; a skill for another site is not offered',
  async run(ctx) {
    const site = siteOf(PAGE);
    const saved: string[] = [];
    try {
      saved.push(
        await saveSkill({
          name: 'tax-form',
          description: 'Fill the effects page form',
          body: BODY_MARKER,
          userInvocable: true,
          modelInvocable: true,
          siteScope: [site],
        }),
      );
      saved.push(
        await saveSkill({
          name: 'other-site',
          description: 'Only for another site',
          body: 'OTHERBODY',
          userInvocable: true,
          modelInvocable: true,
          siteScope: ['example.com'],
        }),
      );
      const tools = toolsForRun({ vision: false });
      const skills = summarizeSkills(modelSkills(await listSkills(), site));
      const system = agentSystemPrompt({ tools: tools.map(t => t.name), skills });
      // The worker's own gathering: the tool is pure, so the scenario wires it the same way run-manager does.
      const agentTool = async (call: ToolCallRequest) =>
        call.toolName === 'skills'
          ? runSkillsTool((call.input ?? {}) as Record<string, unknown>, modelSkills(await listSkills(), site))
          : { text: `error: ${call.toolName} is not available.`, isError: true };

      const run = await runAgent(
        ctx,
        PAGE,
        (_call, i) => {
          if (i === 0) return { toolCalls: [{ name: 'skills', input: { action: 'list' }, id: 'l' }] };
          if (i === 1)
            return { toolCalls: [{ name: 'skills', input: { action: 'load', name: 'tax-form' }, id: 'load' }] };
          if (i === 2)
            return { toolCalls: [{ name: 'skills', input: { action: 'load', name: 'other-site' }, id: 'deny' }] };
          return {
            toolCalls: [{ name: 'done', input: { outcome: 'success', summary: 'Used tax-form.' }, id: 'd' }],
          };
        },
        { task: 'Fill the form on this page.', loop: { system, agentTool } },
      );

      // The SDK folds the system prompt into the request's first message, so that is where the model reads it.
      const systemText = run.scripted.calls[0]?.prompt.find(m => m.role === 'system')?.content;
      const first = typeof systemText === 'string' ? systemText : '';
      const listed = run.results.l ?? '';
      const loaded = run.results.load ?? '';
      const denied = run.results.deny ?? '';
      const pass =
        first.includes('## Skills') &&
        first.includes('- tax-form') &&
        !first.includes('other-site') &&
        !first.includes('TAXBODY') &&
        listed.includes('tax-form') &&
        !listed.includes('other-site') &&
        loaded.includes('<skill name="tax-form">') &&
        loaded.includes('TAXBODY') &&
        /NOT_FOUND/.test(denied) &&
        run.end.status === 'done';
      return outcome(
        'the prompt names the matching skill; list shows it and not the other; load returns its body; a skill for another site is not offered',
        `prompt: tax-form=${first.includes('tax-form')} other-site=${first.includes('other-site')} body=${first.includes('TAXBODY')}; load body=${loaded.includes('TAXBODY')}; other-site refused=${/NOT_FOUND/.test(denied)}; end=${run.end.status}`,
        pass,
      );
    } finally {
      for (const id of saved) await deleteSkill(id);
    }
  },
});
