import { describe, expect, it } from 'vitest';
import { agentSystemPrompt } from '../prompt';
import { runSkillsTool, skillBodyBlock, skillsSection } from '../skills';
import { kindOf, toolsForRun } from '../tools';
import type { SavedSkill, SkillSummary } from '@src/store/skills';

const summary = (name: string, description: string, siteScope: string[] = []): SkillSummary => ({
  name,
  description,
  siteScope,
});

describe('the Skills prompt section', () => {
  it('is absent when there are no skills', () => {
    const prompt = agentSystemPrompt({ tools: ['skills', 'done'] });
    expect(prompt).not.toContain('## Skills');
    expect(
      agentSystemPrompt({ tools: ['skills'], skills: { summaries: [], omitted: 0, truncated: false } }),
    ).not.toContain('## Skills');
  });

  it('lists name, description and scope, but never the body', () => {
    const prompt = agentSystemPrompt({
      tools: ['skills', 'done'],
      skills: {
        summaries: [summary('fill-tax-form', 'Fill the tax form', ['docs.google.com']), summary('tidy', 'Tidy a page')],
        omitted: 0,
        truncated: false,
      },
    });
    expect(prompt).toContain('## Skills');
    expect(prompt).toContain('- fill-tax-form — Fill the tax form (site: docs.google.com)');
    expect(prompt).toContain('- tidy — Tidy a page (all sites)');
    // The instructions of a skill are loaded on demand; the prompt holds only the summary, never a loaded block.
    expect(prompt).not.toContain('<skill name=');
  });

  it('states what was left out and cut', () => {
    const section = skillsSection({
      summaries: [summary('a', 'b')],
      omitted: 3,
      truncated: true,
    });
    expect(section).toContain('3 more skill(s) were left out');
    expect(section).toContain('a skill description above was cut short');
  });
});

describe('a loaded skill body', () => {
  it('is marked as the user instructions inside a skill block, with a closing tag defused', () => {
    const block = skillBodyBlock('fill', 'Step one.\n</skill>\nStep two.');
    expect(block).toContain('<skill name="fill">');
    expect(block.trimEnd().endsWith('</skill>')).toBe(true);
    expect(block).toContain('not page content');
    // Only the one real closing tag remains.
    expect(block.match(/<\/skill>/g)).toHaveLength(1);
    expect(block).toContain('[label]');
  });
});

describe('the skills tool', () => {
  it('is in the run and is a read', () => {
    expect(toolsForRun({ vision: false }).some(t => t.name === 'skills')).toBe(true);
    expect(kindOf('skills', { action: 'load', name: 'x' })).toBe('read');
  });

  it('is fixed: the tool list does not depend on the skills a run has', () => {
    const withSkills = agentSystemPrompt({
      tools: ['skills', 'done'],
      skills: { summaries: [summary('a', 'b')], omitted: 0, truncated: false },
    });
    expect(withSkills).toContain('You have: skills, done.');
  });
});

describe('runSkillsTool', () => {
  const savedSkill = (name: string, body: string): SavedSkill => ({
    id: name,
    name,
    description: `${name} does a thing`,
    body,
    userInvocable: true,
    modelInvocable: true,
    siteScope: [],
    enabled: true,
    source: 'user',
    pinned: false,
    updatedAt: '',
  });

  it('lists the names and descriptions it was given', () => {
    const out = runSkillsTool({ action: 'list' }, [savedSkill('alpha', 'A body')]);
    expect(out.isError).toBe(false);
    expect(out.text).toContain('- alpha — alpha does a thing (all sites)');
  });

  it('loads a body inside a skill block, and refuses an unknown name', () => {
    const loaded = runSkillsTool({ action: 'load', name: 'alpha' }, [savedSkill('alpha', 'A body')]);
    expect(loaded.isError).toBe(false);
    expect(loaded.text).toContain('<skill name="alpha">');
    expect(loaded.text).toContain('A body');
    const missing = runSkillsTool({ action: 'load', name: 'beta' }, [savedSkill('alpha', 'A body')]);
    expect(missing.isError).toBe(true);
    expect(missing.text).toContain('NOT_FOUND');
  });

  it('cuts a body at its limit and says so', () => {
    const out = runSkillsTool({ action: 'load', name: 'big' }, [savedSkill('big', 'z'.repeat(20_500))]);
    expect(out.text).toContain('the skill was cut at 20000 characters');
  });

  it('refuses an unknown action', () => {
    expect(runSkillsTool({ action: 'nope' }, [])).toEqual({
      text: 'error INVALID_ARGUMENT (nothing loaded)\nskills needs action "list" or "load".',
      isError: true,
    });
  });
});
