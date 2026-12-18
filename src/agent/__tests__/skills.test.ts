import { describe, expect, it } from 'vitest';
import { agentSystemPrompt } from '../prompt';
import {
  proposeSkill,
  runSkillsTool,
  saveProposedSkill,
  skillBodyBlock,
  skillCardData,
  skillDiff,
  skillsSection,
} from '../skills';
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

  it('appears exactly when the run has at least one model skill', () => {
    const without = agentSystemPrompt({
      tools: ['skills', 'done'],
      skills: { summaries: [], omitted: 0, truncated: false },
    });
    expect(without.match(/## Skills/g)).toBeNull();
    const withOne = agentSystemPrompt({
      tools: ['skills', 'done'],
      skills: { summaries: [summary('a', 'b')], omitted: 0, truncated: false },
    });
    expect(withOne.match(/## Skills/g)).toHaveLength(1);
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
  it('is in the run and is a read, except a save or update, which is a state change', () => {
    expect(toolsForRun({ vision: false }).some(t => t.name === 'skills')).toBe(true);
    expect(kindOf('skills', { action: 'load', name: 'x' })).toBe('read');
    expect(kindOf('skills', { action: 'list' })).toBe('read');
    expect(kindOf('skills', { action: 'save', name: 'x' })).toBe('state');
    expect(kindOf('skills', { action: 'update', name: 'x' })).toBe('state');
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

  it('marks a skill the user turned off, and refuses to load it', () => {
    const off = { ...savedSkill('off', 'Hidden body'), enabled: false };
    const listed = runSkillsTool({ action: 'list' }, [off]);
    expect(listed.text).toContain('- off — off does a thing (all sites) — off');
    const loaded = runSkillsTool({ action: 'load', name: 'off' }, [off]);
    expect(loaded.isError).toBe(true);
    expect(loaded.text).toContain('SKILL_OFF');
  });

  it('marks a skill the agent may not load, with its own refusal', () => {
    const userOnly = { ...savedSkill('mine', 'User-only body'), modelInvocable: false };
    const listed = runSkillsTool({ action: 'list' }, [userOnly]);
    expect(listed.text).toContain('— not for the agent');
    const loaded = runSkillsTool({ action: 'load', name: 'mine' }, [userOnly]);
    expect(loaded.isError).toBe(true);
    expect(loaded.text).toContain('SKILL_NOT_MODEL');
  });

  it('refuses an unknown action', () => {
    expect(runSkillsTool({ action: 'nope' }, [])).toEqual({
      text: 'error INVALID_ARGUMENT (nothing loaded)\nskills needs action "list" or "load".',
      isError: true,
    });
  });
});

describe('a proposed skill', () => {
  const saved = (over: Partial<SavedSkill> = {}): SavedSkill => ({
    id: 'existing',
    name: 'existing',
    description: 'Old description',
    body: 'Old body',
    userInvocable: false,
    modelInvocable: true,
    siteScope: ['docs.google.com'],
    enabled: false,
    source: 'agent',
    pinned: true,
    updatedAt: '',
    ...over,
  });

  it('identifies an invalid localized name without blaming the valid Zalo host', async () => {
    const args = {
      action: 'save',
      name: 'Zalo — trả lời tin nhắn',
      description: 'Trả lời tin nhắn',
      body: 'Đọc hội thoại.',
      siteScope: ['chat.zalo.me'],
    };
    const out = await saveProposedSkill(args, {
      site: 'chat.zalo.me',
      all: [],
      confirm: async () => 'cancel',
      latest: async () => [],
    });
    expect(out.text).toContain('Invalid skill name');
    expect(out.text).toContain('zalo-reply');
    expect(proposeSkill({ ...args, name: 'zalo-reply' }, 'chat.zalo.me', [])).toMatchObject({
      proposal: { siteScope: ['chat.zalo.me'], body: args.body },
    });
  });

  it('requires a fresh load before proposing a replacement body', async () => {
    const existing = saved({ enabled: true, updatedAt: 'v1' });
    const loadedSkills = new Map<string, string>();
    const args = { action: 'update', name: existing.name, body: 'Old body\nNew step' };
    const deps = {
      site: 'docs.google.com',
      all: [existing],
      loadedSkills,
      confirm: async () => 'cancel' as const,
      latest: async () => [existing],
    };
    expect((await saveProposedSkill(args, deps)).text).toContain('LOAD_REQUIRED');
    runSkillsTool({ action: 'load', name: existing.name }, [existing], loadedSkills);
    expect((await saveProposedSkill(args, deps)).text).toContain('USER_DECLINED');
    existing.updatedAt = 'v2';
    expect((await saveProposedSkill(args, deps)).text).toContain('LOAD_REQUIRED');
  });

  it('preserves long bodies on metadata edits and rejects truncated replacements', () => {
    const existing = saved({ body: 'x'.repeat(20001) });
    const edit = (fields: Record<string, unknown>) =>
      proposeSkill({ name: existing.name, action: 'update', ...fields }, 'docs.google.com', [existing], existing);
    expect(edit({ description: 'New' })).toMatchObject({ proposal: { body: existing.body } });
    expect(edit({ body: 'partial' })).toMatchObject({ error: 'INVALID_ARGUMENT' });
    existing.body = 'Short';
    expect(edit({ body: 'x'.repeat(20001) })).toMatchObject({ error: 'INVALID_ARGUMENT' });
  });

  it('defaults a new skill to the current site, both invocation flags, and source agent', () => {
    const result = proposeSkill(
      { action: 'save', name: 'tax-form', description: '  Fill  the form ', body: 'Open it.\nFill it.' },
      'docs.google.com',
      [],
    );
    if (!('proposal' in result)) throw new Error(JSON.stringify(result));
    expect(result.proposal).toMatchObject({
      name: 'tax-form',
      description: 'Fill the form',
      body: 'Open it.\nFill it.',
      siteScope: ['docs.google.com'],
      userInvocable: true,
      modelInvocable: true,
      enabled: false,
      isNew: true,
    });
  });

  it('keeps the fields an update did not send, and the state flags', () => {
    const existing = saved();
    const result = proposeSkill(
      { action: 'update', name: 'existing', body: 'New body' },
      'docs.google.com',
      [existing],
      existing,
    );
    if (!('proposal' in result)) throw new Error(JSON.stringify(result));
    expect(result.proposal).toMatchObject({
      description: 'Old description',
      body: 'New body',
      siteScope: ['docs.google.com'],
      userInvocable: false,
      modelInvocable: true,
      enabled: false,
      isNew: false,
    });
    const card = skillCardData(result.proposal);
    expect(card.isNew).toBe(false);
    expect(card.body).toBe('New body');
    expect(card.diff).toContain('- Old body');
    expect(card.diff).toContain('+ New body');
    expect(card.changes).toEqual([]);
  });

  it('shows the description and site changes an update makes', () => {
    const existing = saved();
    const result = proposeSkill(
      {
        action: 'update',
        name: 'existing',
        description: 'New description',
        siteScope: ['sheets.google.com'],
      },
      'docs.google.com',
      [existing],
      existing,
    );
    if (!('proposal' in result)) throw new Error(JSON.stringify(result));
    const card = skillCardData(result.proposal);
    expect(card.changes).toEqual([
      { field: 'description', before: 'Old description', after: 'New description' },
      { field: 'siteScope', before: 'docs.google.com', after: 'sheets.google.com' },
    ]);
    expect(card.diff).toBeUndefined();
  });

  it('refuses a taken name, a missing site, and an update that changes nothing', () => {
    const taken = saved({ name: 'tax-form' });
    expect(
      proposeSkill({ action: 'save', name: 'tax-form', description: 'd', body: 'b' }, 'docs.google.com', [taken]),
    ).toEqual({ error: 'NAME_TAKEN' });
    expect(proposeSkill({ action: 'save', name: 'other', description: 'd', body: 'b' }, '', [])).toEqual({
      error: 'INVALID_ARGUMENT',
    });
    const existing = saved();
    expect(
      proposeSkill({ action: 'update', name: 'existing', body: 'Old body' }, 'docs.google.com', [existing], existing),
    ).toEqual({
      error: 'NO_CHANGE',
    });
  });

  it('cuts the body and description at their limits and says so', () => {
    const result = proposeSkill(
      {
        action: 'save',
        name: 'big',
        description: 'd'.repeat(1_100),
        body: 'b'.repeat(20_100),
      },
      'docs.google.com',
      [],
    );
    if (!('proposal' in result)) throw new Error(JSON.stringify(result));
    expect(result.proposal.description).toHaveLength(1_024);
    expect(result.proposal.body).toHaveLength(20_000);
    expect(result.proposal.cut).toEqual({ description: true, body: true });
  });

  it('diffs instructions by line', () => {
    const diff = skillDiff('a\nb\nc', 'a\nx\nc');
    expect(diff.lines).toEqual([
      { kind: 'same', text: 'a' },
      { kind: 'del', text: 'b' },
      { kind: 'add', text: 'x' },
      { kind: 'same', text: 'c' },
    ]);
    expect(diff.omitted).toBe(false);
  });

  it('does not write the store when the user declines', async () => {
    let card: unknown;
    const out = await saveProposedSkill(
      { action: 'save', name: 'declined', description: 'd', body: 'b' },
      {
        site: 'docs.google.com',
        all: [],
        latest: async () => [],
        confirm: async data => {
          card = data;
          return 'cancel';
        },
      },
    );
    expect(card).toMatchObject({ name: 'declined', isNew: true, enabled: false });
    expect(out.isError).toBe(true);
    expect(out.text).toContain('USER_DECLINED');
  });

  it('reports a card that closed without an answer as interrupted, not a decline', async () => {
    const out = await saveProposedSkill(
      { action: 'save', name: 'stopped', description: 'd', body: 'b' },
      {
        site: 'docs.google.com',
        all: [],
        latest: async () => [],
        confirm: async () => 'withdrawn',
      },
    );
    expect(out.isError).toBe(true);
    expect(out.text).toContain('INTERRUPTED');
    expect(out.text).not.toContain('USER_DECLINED');
  });

  it('does not overwrite a skill that changed while the card was open', async () => {
    const existing = saved();
    const out = await saveProposedSkill(
      { action: 'update', name: 'existing', body: 'New body' },
      {
        site: 'docs.google.com',
        all: [existing],
        latest: async () => [{ ...existing, body: 'Edited meanwhile' }],
        confirm: async () => 'save',
      },
    );
    expect(out.isError).toBe(true);
    expect(out.text).toContain('STALE');
  });

  it('refuses a name that was taken while the card was open', async () => {
    const out = await saveProposedSkill(
      { action: 'save', name: 'late', description: 'd', body: 'b' },
      {
        site: 'docs.google.com',
        all: [],
        latest: async () => [saved({ id: 'late', name: 'late', siteScope: [] })],
        confirm: async () => 'save',
      },
    );
    expect(out.isError).toBe(true);
    expect(out.text).toContain('NAME_TAKEN');
  });

  it('says the save failed when the store cannot be read after approval', async () => {
    const out = await saveProposedSkill(
      { action: 'save', name: 'unreadable', description: 'd', body: 'b' },
      {
        site: 'docs.google.com',
        all: [],
        latest: async () => {
          throw new Error('store closed');
        },
        confirm: async () => 'save',
      },
    );
    expect(out.isError).toBe(true);
    expect(out.text).toContain('SAVE_FAILED');
    expect(out.text).toContain('store closed');
  });
});
