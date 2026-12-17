// Skills: saved instructions the model may load by itself, and the user may run with `/`. Each is stored as the text of
// an Agent Skills file (`SKILL.md`), in the same format as shortcuts (`./shortcuts.ts`) with two more fields in the
// front matter: the invocability flags and `site-scope`. Two stores, one format, so a shortcut keeps working as it did.
import { siteOf } from '@src/browser-control';
import { db } from './db';
import { newId } from './conversations';
import { BUILTIN_SKILLS } from './default-skills';
import { isStartUrl, parseFrontmatter, scalar, str, NAME_MAX } from './shortcuts';
import type { Yaml } from './shortcuts';
import type { ModelRef, PermissionMode, SkillSource, StoredSkill } from './types';

export interface Skill {
  /** Lowercase letters, digits and hyphens, as Agent Skills names are. */
  name: string;
  description: string;
  /** The instructions: sent only when the user runs it with `/` or the model loads it. */
  body: string;
  /** The user may run it with `/`. */
  userInvocable: boolean;
  /** The model may load it by itself. */
  modelInvocable: boolean;
  /** The sites (`siteOf` keys) it applies to; empty means every site. */
  siteScope: string[];
  startUrl?: string;
  mode?: PermissionMode;
  model?: ModelRef;
}

export interface SavedSkill extends Skill {
  id: string;
  /** The skill is on: the user may run it, and the model may load it. */
  enabled: boolean;
  source: SkillSource;
  pinned: boolean;
  updatedAt: string;
}

/** The name rule (NAME_MAX is shared with `./shortcuts.ts`). */
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The always-visible part of the prompt: at most this many skills and characters together. */
export const SKILLS_MAX = 20;
export const SUMMARY_CHARS_MAX = 6_000;
/** A description in the prompt is cut here; a loaded body is cut here, both stated when they are. */
export const DESCRIPTION_CUT = 200;
export const BODY_CUT = 20_000;
/** A skill names at most this many sites. */
export const SITE_MAX = 20;

/** Why a skill cannot be saved, or null. Messages are i18n keys for the editor. */
export type SkillProblem = 'skill.error.name' | 'skill.error.taken' | 'skill.error.body' | 'skill.error.site';

export function checkSkill(
  s: { name: string; body: string; siteScope: string[] },
  others: Array<{ name: string }> = [],
): SkillProblem | null {
  if (!NAME.test(s.name) || s.name.length > NAME_MAX) return 'skill.error.name';
  if (s.name === 'new' || s.name === 'compact' || others.some(o => o.name === s.name)) return 'skill.error.taken';
  if (!s.body.trim()) return 'skill.error.body';
  if (s.siteScope.length > SITE_MAX || s.siteScope.some(x => !x || x.length > 253)) return 'skill.error.site';
  return null;
}

/** A site key from a typed or pasted address: `siteOf`, so `docs.google.com` and `https://docs.google.com/x` agree. */
export function normalizeSite(raw: string): string {
  const t = raw.trim();
  if (!t) return '';
  return siteOf(t.includes('://') ? t : `https://${t}`);
}

/** The non-empty site tokens in a text field, before normalization. */
export function siteTokens(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map(t => t.trim())
    .filter(Boolean);
}

/** The scope from one text field: comma- or newline-separated addresses, normalized and deduplicated. */
export function parseSiteScope(raw: string): string[] {
  const seen = new Set<string>();
  for (const token of siteTokens(raw)) {
    const site = normalizeSite(token);
    if (site) seen.add(site);
  }
  return [...seen];
}

/** The `SKILL.md` text of a skill. */
export function skillToMd(s: Skill): string {
  const lines = [
    '---',
    `name: ${s.name}`,
    `description: ${scalar(s.description.replace(/\s+/g, ' ').trim())}`,
    `user-invocable: ${s.userInvocable}`,
    `disable-model-invocation: ${!s.modelInvocable}`,
  ];
  if (s.siteScope.length) lines.push(`site-scope: ${scalar(s.siteScope.join(', '))}`);
  const meta: string[] = [];
  if (s.startUrl) meta.push(`    start-url: ${scalar(s.startUrl)}`);
  if (s.mode) meta.push(`    mode: ${s.mode}`);
  if (s.model) meta.push(`    provider: ${scalar(s.model.providerId)}`, `    model: ${scalar(s.model.model)}`);
  if (meta.length) lines.push('metadata:', '  nexora:', ...meta);
  lines.push('---', s.body.replace(/\s+$/, ''), '');
  return lines.join('\n');
}

/** A front-matter boolean; the Agent Skills default is used when it is absent or unreadable. */
function flag(v: string | Yaml | undefined, fallback: boolean): boolean {
  const s = str(v);
  if (s === undefined) return fallback;
  if (/^(true|yes)$/i.test(s)) return true;
  if (/^(false|no)$/i.test(s)) return false;
  return fallback;
}

/** A skill from its `SKILL.md` text, or null when the text is not one. */
export function skillFromMd(text: string): Skill | null {
  const parsed = parseFrontmatter(text);
  if (!parsed) return null;
  const yaml = parsed.yaml;
  const name = str(yaml.name);
  if (!name) return null;
  const meta = typeof yaml.metadata === 'object' ? yaml.metadata.nexora : undefined;
  const nb = typeof meta === 'object' ? meta : {};
  const mode = str(nb.mode);
  const provider = str(nb.provider);
  const model = str(nb.model);
  const startUrl = str(nb['start-url']);
  // A skill is user-invocable unless said otherwise, and model-invocable unless model invocation is disabled.
  const userInvocable = flag(yaml['user-invocable'], true);
  const modelInvocable = !flag(yaml['disable-model-invocation'], false);
  return {
    name,
    description: str(yaml.description) ?? '',
    body: parsed.body.replace(/\s+$/, ''),
    userInvocable,
    modelInvocable,
    siteScope: parseSiteScope(str(yaml['site-scope']) ?? ''),
    ...(startUrl && isStartUrl(startUrl) ? { startUrl } : {}),
    ...(mode === 'ask' || mode === 'auto' ? { mode } : {}),
    ...(provider && model ? { model: { providerId: provider, model } } : {}),
  };
}

function read(stored: StoredSkill): SavedSkill | null {
  const parsed = skillFromMd(stored.text);
  return parsed
    ? {
        ...parsed,
        id: stored.id,
        enabled: stored.enabled,
        source: stored.source,
        pinned: stored.pinned,
        updatedAt: stored.updatedAt,
      }
    : null;
}

/** Pinned first, then by name: the launcher's order, as shortcuts use it. */
function order(list: SavedSkill[]): SavedSkill[] {
  return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name));
}

export async function listSkills(): Promise<SavedSkill[]> {
  const all = await (await db()).getAll('skills');
  return order(all.map(read).filter((s): s is SavedSkill => !!s));
}

/** The installed extension's replacement instructions, if the saved builtin differs. */
export function builtinUpdate(skill: SavedSkill): Pick<Skill, 'description' | 'body'> | undefined {
  if (skill.source !== 'builtin') return;
  const shipped = BUILTIN_SKILLS.find(b => b.name === skill.name);
  if (shipped && (shipped.description !== skill.description || shipped.body !== skill.body)) {
    return { description: shipped.description, body: shipped.body };
  }
  return undefined;
}

export async function reloadBuiltinSkill(id: string): Promise<void> {
  const tx = (await db()).transaction('skills', 'readwrite');
  const stored = await tx.store.get(id);
  const skill = stored && read(stored);
  const update = skill && builtinUpdate(skill);
  if (stored && skill && update) {
    await tx.store.put({ ...stored, text: skillToMd({ ...skill, ...update }), updatedAt: new Date().toISOString() });
  }
  await tx.done;
  if (update) notify();
}

/**
 * Seeds the skills the extension ships, once each: a builtin skill is written only when the store holds no skill with
 * that name, so a user's or agent's skill is never overwritten and a builtin the user turned off stays off. The read and
 * the writes run in one `readwrite` transaction, so two overlapping calls cannot seed the same name twice. Idempotent;
 * returns the names it seeded. Called from the product's run path, never from an entrypoint.
 */
export async function ensureBuiltinSkills(): Promise<string[]> {
  const database = await db();
  const tx = database.transaction('skills', 'readwrite');
  const store = tx.objectStore('skills');
  const taken = new Set((await store.getAll()).map(s => skillFromMd(s.text)?.name ?? ''));
  const seeded: string[] = [];
  for (const skill of BUILTIN_SKILLS) {
    if (taken.has(skill.name)) continue;
    taken.add(skill.name);
    await store.put({
      id: newId(),
      text: skillToMd(skill),
      enabled: true,
      source: 'builtin',
      pinned: false,
      updatedAt: new Date().toISOString(),
    });
    seeded.push(skill.name);
  }
  await tx.done;
  if (seeded.length) notify();
  return seeded;
}

/** Whether a skill applies to a site: no scope means every site. */
export function skillMatchesSite(skill: { siteScope: string[] }, site: string): boolean {
  return skill.siteScope.length === 0 || skill.siteScope.includes(site);
}

/**
 * Every skill that applies to a site, whether it is on or off: what the agent lists, so it can propose an update to a
 * skill the user turned off. Loading still takes only an enabled, model-invocable skill.
 */
export function siteSkills(list: SavedSkill[], site: string): SavedSkill[] {
  return list.filter(s => skillMatchesSite(s, site));
}

/** The skills a run may load for a site: enabled and model-invocable, and matching the site. */
export function modelSkills(list: SavedSkill[], site: string): SavedSkill[] {
  return siteSkills(list, site).filter(s => s.enabled && s.modelInvocable);
}

/** The skills the `/` launcher offers: enabled and user-invocable. */
export function userSkills(list: SavedSkill[]): SavedSkill[] {
  return list.filter(s => s.enabled && s.userInvocable);
}

/** Writes a skill: a new one without `id`. Returns its id. */
export async function saveSkill(
  s: Skill & { id?: string; enabled?: boolean; source?: SkillSource; pinned?: boolean },
): Promise<string> {
  const id = s.id ?? newId();
  await (
    await db()
  ).put('skills', {
    id,
    text: skillToMd(s),
    enabled: s.enabled ?? true,
    source: s.source ?? 'user',
    pinned: !!s.pinned,
    updatedAt: new Date().toISOString(),
  });
  notify();
  return id;
}

export async function setSkillEnabled(id: string, enabled: boolean): Promise<void> {
  const database = await db();
  const stored = await database.get('skills', id);
  if (!stored) return;
  await database.put('skills', { ...stored, enabled, updatedAt: new Date().toISOString() });
  notify();
}

export async function setSkillPinned(id: string, pinned: boolean): Promise<void> {
  const database = await db();
  const stored = await database.get('skills', id);
  if (!stored) return;
  await database.put('skills', { ...stored, pinned, updatedAt: new Date().toISOString() });
  notify();
}

export async function deleteSkill(id: string): Promise<void> {
  await (await db()).delete('skills', id);
  notify();
}

export async function clearSkills(): Promise<void> {
  await (await db()).clear('skills');
  notify();
}

// The settings page and the panel are separate documents: a change in one reaches the other through a broadcast.
const CHANNEL = 'nb-skills';

function notify(): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage('changed');
  channel.close();
}

/** Calls `listener` when skills change in any of the extension's pages. */
export function onSkillsChanged(listener: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined;
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = () => listener();
  return () => channel.close();
}

/** The always-visible part of a skill in the prompt: its name, its description and its scope. */
export interface SkillSummary {
  name: string;
  description: string;
  siteScope: string[];
}

function cut(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * The summaries that go into the prompt at the start of a run: at most SKILLS_MAX skills and SUMMARY_CHARS_MAX
 * characters together, each description cut at DESCRIPTION_CUT. `omitted` is how many skills the caps left out;
 * `truncated` is true only when a shown description was itself cut. Both are stated, so the caller can say which.
 */
export function summarizeSkills(list: SavedSkill[]): {
  summaries: SkillSummary[];
  omitted: number;
  truncated: boolean;
} {
  const summaries: SkillSummary[] = [];
  let chars = 0;
  let truncated = false;
  let omitted = 0;
  for (const [i, s] of list.entries()) {
    if (summaries.length >= SKILLS_MAX) {
      omitted = list.length - i;
      break;
    }
    const description = cut(s.description, DESCRIPTION_CUT);
    if (description !== s.description) truncated = true;
    const cost = s.name.length + description.length + s.siteScope.join(', ').length + 3;
    // The character cap leaves the rest of the list out; that is `omitted`, not a cut description.
    if (chars + cost > SUMMARY_CHARS_MAX) {
      omitted = list.length - i;
      break;
    }
    chars += cost;
    summaries.push({ name: s.name, description, siteScope: s.siteScope });
  }
  return { summaries, omitted, truncated };
}
