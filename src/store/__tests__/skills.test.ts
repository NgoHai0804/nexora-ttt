import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  BODY_CUT,
  checkSkill,
  clearSkills,
  closeDb,
  deleteSkill,
  ensureBuiltinSkills,
  listSkills,
  modelSkills,
  normalizeSite,
  parseSiteScope,
  builtinUpdate,
  reloadBuiltinSkill,
  siteSkills,
  skillFromMd,
  saveSkill,
  setSkillEnabled,
  setSkillPinned,
  skillMatchesSite,
  summarizeSkills,
  skillToMd,
  userSkills,
} from '../index';
import { BUILTIN_SKILLS } from '../default-skills';
import type { SavedSkill, Skill } from '../index';

afterEach(async () => {
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
});

const full: Skill = {
  name: 'fill-tax-form',
  description: 'Fill the quarterly tax form on the revenue site.',
  body: 'Open the form.\n\nFill every field from the numbers I give.',
  userInvocable: true,
  modelInvocable: true,
  siteScope: ['docs.google.com', 'sheets.google.com'],
};

describe('SKILL.md for skills', () => {
  it('writes the invocability flags and the site scope, and reads them back', () => {
    const md = skillToMd(full);
    expect(md).toContain('user-invocable: true');
    expect(md).toContain('disable-model-invocation: false');
    expect(md).toContain('site-scope: docs.google.com, sheets.google.com');
    expect(skillFromMd(md)).toEqual(full);
    expect(skillFromMd(skillToMd({ ...full, userInvocable: false, modelInvocable: false, siteScope: [] }))).toEqual({
      ...full,
      userInvocable: false,
      modelInvocable: false,
      siteScope: [],
    });
  });

  it('reads the Agent Skills default: user-invocable and model-invocable unless said otherwise', () => {
    const md = ['---', 'name: plain', 'description: A plain skill.', '---', 'Do it.'].join('\n');
    expect(skillFromMd(md)).toEqual({
      name: 'plain',
      description: 'A plain skill.',
      body: 'Do it.',
      userInvocable: true,
      modelInvocable: true,
      siteScope: [],
    });
    const disabled = ['---', 'name: plain', 'disable-model-invocation: true', '---', 'Do it.'].join('\n');
    expect(skillFromMd(disabled)?.modelInvocable).toBe(false);
  });

  it('normalizes the scope the way the site rules are keyed', () => {
    expect(normalizeSite('https://www.docs.google.com/x?a=1')).toBe('docs.google.com');
    expect(normalizeSite('Example.COM.')).toBe('example.com');
    expect(normalizeSite('localhost:8787')).toBe('localhost:8787');
    expect(normalizeSite('not a host')).toBe('');
    expect(parseSiteScope('docs.google.com, www.sheets.google.com\nDOCS.GOOGLE.COM')).toEqual([
      'docs.google.com',
      'sheets.google.com',
    ]);
  });
});

describe('skill matching', () => {
  const base: SavedSkill = {
    id: 'a',
    name: 'a',
    description: '',
    body: 'b',
    userInvocable: true,
    modelInvocable: true,
    siteScope: [],
    enabled: true,
    source: 'user',
    pinned: false,
    updatedAt: '',
  };
  it('matches every site when the scope is empty, and only its sites otherwise', () => {
    expect(skillMatchesSite(base, 'anything.example')).toBe(true);
    const scoped = { ...base, siteScope: ['docs.google.com'] };
    expect(skillMatchesSite(scoped, 'docs.google.com')).toBe(true);
    expect(skillMatchesSite(scoped, 'mail.google.com')).toBe(false);
  });

  it('offers model-invocable, enabled skills for the site; user-invocable skills for the launcher', () => {
    const off = { ...base, id: 'b', enabled: false };
    const notModel = { ...base, id: 'c', modelInvocable: false };
    const notUser = { ...base, id: 'd', userInvocable: false };
    const other = { ...base, id: 'e', siteScope: ['other.example'] };
    const list = [base, off, notModel, notUser, other];
    expect(modelSkills(list, 'docs.google.com').map(s => s.id)).toEqual(['a', 'd']);
    expect(userSkills(list).map(s => s.id)).toEqual(['a', 'c', 'e']);
  });

  it('lists every skill for a site, including the ones that are off', () => {
    const off = { ...base, id: 'b', enabled: false };
    const notModel = { ...base, id: 'c', modelInvocable: false };
    const other = { ...base, id: 'e', siteScope: ['other.example'] };
    expect(siteSkills([base, off, notModel, other], 'docs.google.com').map(s => s.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('checks', () => {
  it('needs a valid unused name, a body and valid sites', () => {
    expect(checkSkill(full)).toBeNull();
    expect(checkSkill({ ...full, name: 'Tax Form' })).toBe('skill.error.name');
    expect(checkSkill({ ...full, name: 'new' })).toBe('skill.error.taken');
    expect(checkSkill(full, [{ name: 'fill-tax-form' }])).toBe('skill.error.taken');
    expect(checkSkill({ ...full, body: '  ' })).toBe('skill.error.body');
    expect(checkSkill({ ...full, siteScope: Array.from({ length: 21 }, (_, i) => `s${i}.example`) })).toBe(
      'skill.error.site',
    );
  });
});

describe('the summaries in the prompt', () => {
  const skill = (n: number): SavedSkill => ({
    id: `s${n}`,
    name: `skill-${n}`,
    description: 'a description',
    body: 'b',
    userInvocable: true,
    modelInvocable: true,
    siteScope: [],
    enabled: true,
    source: 'user',
    pinned: false,
    updatedAt: '',
  });

  it('caps the count and says how many were left out', () => {
    const { summaries, omitted, truncated } = summarizeSkills(Array.from({ length: 25 }, (_, i) => skill(i)));
    expect(summaries).toHaveLength(20);
    expect(omitted).toBe(5);
    expect(truncated).toBe(false);
  });

  it('caps the characters and says how many were left out, distinct from a cut description', () => {
    const wide: SavedSkill = {
      ...skill(0),
      siteScope: Array.from({ length: 20 }, (_, i) => `${'x'.repeat(250)}${i}`),
    };
    const byChars = summarizeSkills([wide, wide, skill(1)]);
    expect(byChars.summaries).toHaveLength(1);
    expect(byChars.omitted).toBe(2);
    // The character cap left the rest out; no shown description was cut.
    expect(byChars.truncated).toBe(false);
    const long = { ...skill(0), description: 'y'.repeat(300) };
    const cut = summarizeSkills([long]);
    expect(cut.summaries[0].description.endsWith('…')).toBe(true);
    expect(cut.summaries[0].description.length).toBe(200);
    expect(cut.truncated).toBe(true);
  });
});

describe('the store', () => {
  it('saves, lists, toggles and deletes skills', async () => {
    const id = await saveSkill(full);
    await saveSkill({ ...full, name: 'second', pinned: true });
    expect((await listSkills()).map(s => s.name)).toEqual(['second', 'fill-tax-form']);
    expect((await listSkills()).find(s => s.id === id)).toMatchObject({
      enabled: true,
      source: 'user',
      siteScope: ['docs.google.com', 'sheets.google.com'],
    });
    await setSkillEnabled(id, false);
    expect((await listSkills()).find(s => s.id === id)?.enabled).toBe(false);
    await setSkillPinned(id, true);
    expect((await listSkills())[0].id).toBe(id);
    await deleteSkill(id);
    expect((await listSkills()).map(s => s.name)).toEqual(['second']);
  });

  it('keeps the flags and scope when an edit is saved', async () => {
    const id = await saveSkill(full);
    await saveSkill({ ...full, id, description: 'edited', enabled: false, modelInvocable: false, siteScope: [] });
    const edited = (await listSkills()).find(s => s.id === id);
    expect(edited).toMatchObject({ description: 'edited', enabled: false, modelInvocable: false, siteScope: [] });
  });

  it('clears every skill', async () => {
    await saveSkill(full);
    await saveSkill({ ...full, name: 'second' });
    await clearSkills();
    expect(await listSkills()).toEqual([]);
  });
});

describe('the builtin skills', () => {
  it('reloads the shipped instructions by id and keeps the user settings', async () => {
    await ensureBuiltinSkills();
    const saved = (await listSkills()).find(s => s.name === 'google-sheets')!;
    await saveSkill({
      ...saved,
      body: 'Older instructions',
      description: 'Older description',
      enabled: false,
      pinned: true,
      modelInvocable: false,
      siteScope: [],
    });
    await reloadBuiltinSkill(saved.id);
    const updated = (await listSkills()).find(s => s.id === saved.id)!;
    expect(updated).toMatchObject({
      body: saved.body,
      description: saved.description,
      enabled: false,
      pinned: true,
      modelInvocable: false,
      siteScope: [],
    });
    expect(builtinUpdate(updated)).toBeUndefined();
    await saveSkill({ ...updated, body: 'My instructions', source: 'user' });
    await reloadBuiltinSkill(saved.id);
    expect((await listSkills()).find(s => s.id === saved.id)?.body).toBe('My instructions');
  });

  it('seeds all builtins once, on and not cut, and is idempotent', async () => {
    const names = BUILTIN_SKILLS.map(s => s.name);
    expect(await ensureBuiltinSkills()).toEqual(names);
    const all = await listSkills();
    expect(all.map(s => s.name).sort()).toEqual([...names].sort());
    for (const s of all) {
      expect(s).toMatchObject({ source: 'builtin', enabled: true, userInvocable: true, modelInvocable: true });
      // The body must fit the store's limit, so nothing is silently cut on load.
      expect(s.body.length).toBeLessThanOrEqual(20_000);
      expect(s.body).toContain('When to stop');
      // The always-visible summary cuts descriptions at 200 characters.
      expect(s.description.length).toBeLessThanOrEqual(200);
    }
    // Running again seeds nothing new.
    expect(await ensureBuiltinSkills()).toEqual([]);
    expect(await listSkills()).toHaveLength(names.length);
  });

  it('keeps the shipped site scope and round-trips through SKILL.md', async () => {
    await ensureBuiltinSkills();
    const all = await listSkills();
    const sheets = all.filter(s => s.name.startsWith('google-sheets'));
    expect(sheets.map(s => s.name)).toEqual(['google-sheets']);
    expect(sheets[0].body.length).toBeLessThanOrEqual(BODY_CUT);
    expect(sheets[0].body).toContain('keys "Delete" once, omitting target and expect');
    expect(sheets[0].siteScope).toEqual(['docs.google.com']);
    expect(summarizeSkills(sheets).truncated).toBe(false);
    expect(sheets[0].description + sheets[0].body).not.toMatch(
      /https?:\/\/|gviz|fetch\s*\(|XMLHttpRequest|Apps Script/i,
    );
    expect(all.find(s => s.name === 'google-colab')?.siteScope).toEqual(['colab.research.google.com']);
    expect(all.find(s => s.name === 'skill-authoring')?.siteScope).toEqual([]);
    for (const skill of BUILTIN_SKILLS) expect(skillFromMd(skillToMd(skill))).toEqual(skill);
  });

  it('never overwrites a skill the user or agent already has', async () => {
    await saveSkill({ ...full, name: 'google-sheets' });
    const seeded = await ensureBuiltinSkills();
    expect(seeded).not.toContain('google-sheets');
    expect((await listSkills()).find(s => s.name === 'google-sheets')).toMatchObject({
      source: 'user',
      body: full.body,
    });
  });
});
