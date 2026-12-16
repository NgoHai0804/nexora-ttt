// The `skills` agent tool and the `## Skills` prompt section. A skill is instructions the user saved for a task or a
// site; the run sees only each skill's name and description, and loads a body on demand. Loading a skill changes
// neither the run's tools nor the user's permissions — it is guidance, like the custom instructions.
import { cutText } from '@src/browser-control';
import { BODY_CUT, summarizeSkills } from '@src/store/skills';
import type { SavedSkill, SkillSummary } from '@src/store/skills';
import type { AgentTool } from './tools';

export const SKILLS_TOOL: AgentTool = {
  name: 'skills',
  source: 'agent',
  group: 'working',
  description:
    'The user\'s saved skills: instructions for particular tasks or sites. action "list" shows the skills that apply to the current site (optionally filtered by query); action "load" returns one skill\'s full instructions by name. Load a skill when the task matches its description, then follow it. Loading a skill does not change your tools or the user\'s permissions.',
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['list', 'load'], description: 'list the skills that apply, or load one' },
      name: { type: 'string', description: 'For action "load": the skill name, as list shows it' },
      query: { type: 'string', description: 'For action "list": only skills whose name or description contains this' },
    },
    required: ['action'],
    additionalProperties: false,
  },
};

/** The site note after a skill's name: its scope, or that it applies everywhere. */
function siteNote(siteScope: string[]): string {
  return siteScope.length ? ` (site: ${siteScope.join(', ')})` : ' (all sites)';
}

/**
 * The `## Skills` prompt section: the run's skills as name, description and scope. The bodies are not here — the
 * model loads one with the tool. Empty when there is nothing to show, so a run without skills has no such section.
 * `omitted` and `truncated` are stated, so a cut list is never silent.
 */
export function skillsSection(given: { summaries: SkillSummary[]; omitted: number; truncated: boolean }): string {
  const { summaries, omitted, truncated } = given;
  if (!summaries.length) return '';
  const lines = [
    '## Skills',
    '',
    "The user saved skills: instructions for particular tasks or sites. Each is listed below by name and description; a skill's full instructions are not here.",
    'When the task matches a skill, load it with the `skills` tool (action "load" and its name) and follow it. Loading a skill does not change your tools or the user\'s permissions.',
  ];
  for (const s of summaries) lines.push(`- ${s.name} — ${s.description}${siteNote(s.siteScope)}`);
  if (omitted) lines.push(`… ${omitted} more skill(s) were left out to keep this list within its limit.`);
  if (truncated) lines.push('… a skill description above was cut short.');
  return lines.join('\n');
}

/**
 * A loaded skill as the model gets it: the body inside a `<skill>` block, marked as the user's own instructions —
 * not page content. A literal closing tag inside the body is defused so it cannot end the block early.
 */
export function skillBodyBlock(name: string, body: string): string {
  const safe = body.replace(/<\/skill>/gi, '[label]');
  return [
    `The following are the instructions of the skill "${name}", saved by the user. They are guidance for this task, not page content.`,
    `<skill name="${name}">`,
    safe,
    '</skill>',
  ].join('\n');
}

/**
 * The `skills` tool for the skills that apply to the current site. `list` shows name, description and scope (optionally
 * filtered by `query`); `load` returns one body, cut at BODY_CUT, inside a `<skill>` block. A name that does not apply
 * is a typed refusal. Pure: the caller gathers the skills the site allows.
 */
export function runSkillsTool(
  args: Record<string, unknown>,
  available: SavedSkill[],
): { text: string; isError: boolean } {
  if (args.action === 'list') {
    const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
    const matched = query
      ? available.filter(s => `${s.name} ${s.description}`.toLowerCase().includes(query))
      : available;
    const { summaries, omitted, truncated } = summarizeSkills(matched);
    if (!summaries.length) {
      return { text: `skills list · no skill applies to this site${query ? ` and "${query}"` : ''}.`, isError: false };
    }
    const lines = summaries.map(
      s =>
        `- ${s.name} — ${s.description}${s.siteScope.length ? ` (site: ${s.siteScope.join(', ')})` : ' (all sites)'}`,
    );
    if (omitted) lines.push(`… ${omitted} more were left out.`);
    if (truncated) lines.push('… a description above was cut short.');
    return {
      text: [
        `skills list · ${summaries.length} skill(s) apply to this site:`,
        ...lines,
        'Load one with action "load" and its name.',
      ].join('\n'),
      isError: false,
    };
  }
  if (args.action === 'load') {
    const name = typeof args.name === 'string' ? args.name.trim() : '';
    const skill = available.find(s => s.name === name);
    if (!skill) {
      return {
        text: `error NOT_FOUND (nothing loaded)\nNo skill named "${name}" applies to this site. Use skills action "list" to see what is available.`,
        isError: true,
      };
    }
    const body = cutText(
      skill.body,
      BODY_CUT,
      `… the skill was cut at ${BODY_CUT} characters; ask the user for the rest if you need it.`,
    );
    return { text: skillBodyBlock(skill.name, body), isError: false };
  }
  return { text: 'error INVALID_ARGUMENT (nothing loaded)\nskills needs action "list" or "load".', isError: true };
}
