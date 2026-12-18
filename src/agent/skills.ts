// The `skills` agent tool and the `## Skills` prompt section. A skill is instructions the user saved for a task or a
// site; the run sees only each skill's name and description, and loads a body on demand. Loading a skill changes
// neither the run's tools nor the user's permissions — it is guidance, like the custom instructions.
import { cutText } from '@src/browser-control';
import {
  BODY_CUT,
  checkSkill,
  modelSkills,
  normalizeSite,
  saveSkill,
  siteSkills,
  summarizeSkills,
} from '@src/store/skills';
import type { SavedSkill, SkillSummary } from '@src/store/skills';
import { DESCRIPTION_MAX, NAME_MAX } from '@src/store/shortcuts';
import type { SkillSource } from '@src/store/types';
import type { AgentTool } from './tools';

const NAME_RULE = `Use 1–${NAME_MAX} lowercase ASCII letters or digits separated by single hyphens, e.g. "zalo-reply". No spaces, accents, "new" or "compact". Keep the localized title in description.`;

export const SKILLS_TOOL: AgentTool = {
  name: 'skills',
  source: 'agent',
  group: 'working',
  description:
    'List site skills or load enabled guidance. Propose save (new, off) or update with user approval. Load before editing.',
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['list', 'load', 'save', 'update'] },
      name: { type: 'string', description: `Lowercase ASCII kebab-case, max ${NAME_MAX}, e.g. zalo-reply` },
      query: { type: 'string', description: 'List filter' },
      description: { type: 'string', description: 'What it is for' },
      body: {
        type: 'string',
        description: `Full text including unchanged steps (max ${BODY_CUT}). Omit if unchanged.`,
      },
      siteScope: {
        type: 'array',
        items: { type: 'string' },
        description: 'Hosts. [] = all. Omit for current site or unchanged scope.',
      },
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
  if (!given.summaries.length) return '';
  const lines = [
    '## Skills',
    '',
    "The user saved skills: instructions for particular tasks or sites. Each is listed below by name and description; a skill's full instructions are not here.",
    'When the task matches a skill, load it with the `skills` tool (action "load" and its name) and follow it. Loading a skill does not change your tools or the user\'s permissions.',
    'When a task on a site produced a procedure that will come up again, you may propose saving it with action "save" (or "update" for one that already applies). Saving always shows the user what would be saved, and a new skill is off until the user turns it on in Settings; it is guidance only.',
  ];
  return [...lines, ...summaryLines(given)].join('\n');
}

function summaryLines({ summaries, omitted, truncated }: ReturnType<typeof summarizeSkills>): string[] {
  const lines = summaries.map(s => `- ${s.name} — ${s.description}${siteNote(s.siteScope)}`);
  if (omitted) lines.push(`… ${omitted} more skill(s) were left out to keep this list within its limit.`);
  if (truncated) lines.push('… a skill description above was cut short.');
  return lines;
}

/** Global skills are already in the fixed prompt. Highlight only skills specific to the active site. */
export function siteSkillHint(all: SavedSkill[], site: string): string {
  const matches = modelSkills(all, site).filter(s => s.siteScope.length > 0);
  if (!matches.length) return '';
  return [
    'Skills for the active tab. Before acting, use the skills tool with action "load" and the skill name to read any that match the task.',
    ...summaryLines(summarizeSkills(matches)),
  ].join('\n');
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
 * The `skills` tool's read actions for the skills that apply to the current site. `list` shows name, description, scope
 * and whether a skill is off; `load` returns one enabled body, cut at BODY_CUT, inside a `<skill>` block. A name that
 * does not apply, or a skill the user turned off, is a typed refusal. Track successful reads for edits in this run.
 */
export function runSkillsTool(
  args: Record<string, unknown>,
  available: SavedSkill[],
  loadedSkills?: Map<string, string>,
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
    const byName = new Map(matched.map(s => [s.name, s]));
    const lines = summaries.map(s => {
      const skill = byName.get(s.name);
      const note = !skill ? '' : !skill.enabled ? ' — off' : !skill.modelInvocable ? ' — not for the agent' : '';
      return `- ${s.name} — ${s.description}${s.siteScope.length ? ` (site: ${s.siteScope.join(', ')})` : ' (all sites)'}${note}`;
    });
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
    if (!skill.enabled) {
      return {
        text: `error SKILL_OFF (nothing loaded)\nThe skill "${name}" is off. The user must turn it on in Settings → Skills before it can be loaded.`,
        isError: true,
      };
    }
    if (!skill.modelInvocable) {
      return {
        text: `error SKILL_NOT_MODEL (nothing loaded)\nThe skill "${name}" is on, but not available to the agent. The user can allow the agent to load it in Settings → Skills.`,
        isError: true,
      };
    }
    const body = cutText(
      skill.body,
      BODY_CUT,
      `… the skill was cut at ${BODY_CUT} characters; ask the user for the rest if you need it.`,
    );
    loadedSkills?.set(skill.id, skill.updatedAt);
    return { text: skillBodyBlock(skill.name, body), isError: false };
  }
  return { text: 'error INVALID_ARGUMENT (nothing loaded)\nskills needs action "list" or "load".', isError: true };
}

/** The content a save or update proposes: the final fields, and what the card shows for an update. */
export interface SkillProposal {
  name: string;
  description: string;
  body: string;
  siteScope: string[];
  userInvocable: boolean;
  modelInvocable: boolean;
  /** The state the skill has after the save: a new skill is off; an update keeps the state it had. */
  enabled: boolean;
  isNew: boolean;
  before?: { description: string; body: string; siteScope: string[] };
  /** A field was cut at its limit; the card and the result say so. */
  cut: { description: boolean; body: boolean };
}

/** The card's data for a proposal. Plain JSON: the panel draws it and never reads the stores. */
export interface SkillCardData {
  name: string;
  description: string;
  siteScope: string[];
  isNew: boolean;
  /** The state the skill has if the user saves: off for a new one; an update keeps it. */
  enabled: boolean;
  /** The complete proposed instructions, including unchanged steps. */
  body: string;
  /** For an update: the line diff of the instructions, when they changed. */
  diff?: string;
  diffOmitted?: boolean;
  /** For an update: fields whose value changed, before and after. */
  changes: Array<{ field: 'description' | 'siteScope'; before: string; after: string }>;
  cut: { description: boolean; body: boolean };
}

function textArg(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function cutTo(text: string, max: number): { text: string; cut: boolean } {
  return text.length > max ? { text: text.slice(0, max), cut: true } : { text, cut: false };
}

/** Host names from the tool's array, normalized the way site rules are keyed; null when one is not a host. */
function scopeFrom(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.some(value => typeof value !== 'string')) return null;
  const out: string[] = [];
  for (const value of raw) {
    const token = String(value).trim();
    if (!token) return null;
    const site = normalizeSite(token);
    if (!site) return null;
    if (!out.includes(site)) out.push(site);
  }
  return out;
}

/**
 * The final fields of a proposed save or update, within the limits, or a typed reason it cannot be saved. A new skill
 * defaults to the current tab's site and both invocability flags; an update keeps every field the agent did not send,
 * including the flags. `existing` is the skill being updated, found among those that apply to the site.
 */
export function proposeSkill(
  args: Record<string, unknown>,
  site: string,
  all: SavedSkill[],
  existing?: SavedSkill,
):
  | { proposal: SkillProposal }
  | { error: 'INVALID_ARGUMENT' | 'NAME_TAKEN' | 'NOT_FOUND' | 'NO_CHANGE'; detail?: string } {
  const isNew = !existing;
  const name = String(args.name ?? '').trim();
  if (!name || name === 'new' || name === 'compact' || (existing && name !== existing.name))
    return { error: 'INVALID_ARGUMENT', detail: NAME_RULE };
  const descriptionIn = textArg(args.description);
  const bodyIn = textArg(args.body);
  if (isNew && (descriptionIn === undefined || bodyIn === undefined)) return { error: 'INVALID_ARGUMENT' };
  if (!isNew && descriptionIn === undefined && bodyIn === undefined && args.siteScope === undefined)
    return { error: 'INVALID_ARGUMENT' };
  const descriptionRaw =
    descriptionIn !== undefined ? descriptionIn.replace(/\s+/g, ' ').trim() : (existing?.description ?? '');
  const description =
    descriptionIn === undefined ? { text: descriptionRaw, cut: false } : cutTo(descriptionRaw, DESCRIPTION_MAX);
  const bodyRaw = bodyIn !== undefined ? bodyIn.replace(/\s+$/, '') : (existing?.body ?? '');
  if (existing && bodyIn !== undefined && (existing.body.length > BODY_CUT || bodyRaw.length > BODY_CUT))
    return {
      error: 'INVALID_ARGUMENT',
      detail: `Cannot replace incomplete instructions. The edit limit is ${BODY_CUT} characters. Edit the full text in Settings → Skills.`,
    };
  if (existing && description.cut)
    return {
      error: 'INVALID_ARGUMENT',
      detail: `Description exceeds ${DESCRIPTION_MAX} characters. Shorten it before updating.`,
    };
  const body = bodyIn === undefined ? { text: bodyRaw, cut: false } : cutTo(bodyRaw, BODY_CUT);
  let siteScope: string[];
  if (args.siteScope !== undefined) {
    const scope = scopeFrom(args.siteScope);
    if (!scope)
      return { error: 'INVALID_ARGUMENT', detail: 'siteScope must be an array of hosts, e.g. ["chat.zalo.me"].' };
    siteScope = scope;
  } else if (existing) {
    siteScope = existing.siteScope;
  } else if (site) {
    siteScope = [site];
  } else {
    // With no active web tab there is no site to default to; the agent names one or the save does not happen.
    return { error: 'INVALID_ARGUMENT' };
  }
  const problem = checkSkill(
    { name, body: body.text, siteScope },
    all.filter(s => s.id !== existing?.id),
  );
  if (problem === 'skill.error.taken') return { error: isNew ? 'NAME_TAKEN' : 'NOT_FOUND' };
  if (problem === 'skill.error.name') return { error: 'INVALID_ARGUMENT', detail: 'Invalid skill name. ' + NAME_RULE };
  if (problem === 'skill.error.body')
    return { error: 'INVALID_ARGUMENT', detail: 'Instructions cannot be blank. Supply the complete body.' };
  if (problem)
    return { error: 'INVALID_ARGUMENT', detail: 'Invalid siteScope. Check the host lengths and number of sites.' };
  const proposal: SkillProposal = {
    name,
    description: description.text,
    body: body.text,
    siteScope,
    userInvocable: existing?.userInvocable ?? true,
    modelInvocable: existing?.modelInvocable ?? true,
    enabled: existing?.enabled ?? false,
    isNew,
    ...(existing
      ? {
          before: {
            description: existing.description,
            body: existing.body,
            siteScope: existing.siteScope,
          },
        }
      : {}),
    cut: { description: description.cut, body: body.cut },
  };
  if (
    existing &&
    proposal.description === existing.description &&
    proposal.body === existing.body &&
    proposal.siteScope.join(', ') === existing.siteScope.join(', ')
  )
    return { error: 'NO_CHANGE' };
  return { proposal };
}

export interface SkillDiffLine {
  kind: 'same' | 'add' | 'del';
  text: string;
}

const DIFF_LINES_MAX = 400;

/**
 * A line diff of two instruction texts. Beyond a line cap the whole before and after are shown as removed and added,
 * and `omitted` is true, so a long body never grows the card without a bound.
 */
export function skillDiff(before: string, after: string): { lines: SkillDiffLine[]; omitted: boolean } {
  const a = before.split('\n');
  const b = after.split('\n');
  if (a.length > DIFF_LINES_MAX || b.length > DIFF_LINES_MAX) {
    return {
      lines: [...a.map(text => ({ kind: 'del' as const, text })), ...b.map(text => ({ kind: 'add' as const, text }))],
      omitted: true,
    };
  }
  const lengths = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i][j] = a[i] === b[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  const lines: SkillDiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      lines.push({ kind: 'same', text: a[i] });
      i++;
      j++;
    } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
      lines.push({ kind: 'del', text: a[i++] });
    } else {
      lines.push({ kind: 'add', text: b[j++] });
    }
  }
  while (i < a.length) lines.push({ kind: 'del', text: a[i++] });
  while (j < b.length) lines.push({ kind: 'add', text: b[j++] });
  return { lines, omitted: false };
}

/** The JSON the confirmation card draws. The instructions are data; the panel escapes them as text. */
export function skillCardData(proposal: SkillProposal): SkillCardData {
  const changes: SkillCardData['changes'] = [];
  if (proposal.before) {
    if (proposal.before.description !== proposal.description)
      changes.push({
        field: 'description',
        before: proposal.before.description,
        after: proposal.description,
      });
    const before = proposal.before.siteScope.join(', ');
    const after = proposal.siteScope.join(', ');
    if (before !== after) changes.push({ field: 'siteScope', before, after });
  }
  const data: SkillCardData = {
    body: proposal.body,
    name: proposal.name,
    description: proposal.description,
    siteScope: proposal.siteScope,
    isNew: proposal.isNew,
    enabled: proposal.enabled,
    changes,
    cut: proposal.cut,
  };
  if (proposal.before && proposal.before.body !== proposal.body) {
    const diff = skillDiff(proposal.before.body, proposal.body);
    data.diff = diff.lines
      .map(line => `${line.kind === 'add' ? '+ ' : line.kind === 'del' ? '- ' : '  '}${line.text}`)
      .join('\n');
    if (diff.omitted) data.diffOmitted = true;
  }
  return data;
}

/** What to tell the model about a saved skill: its name, its state, and any cut. */
export function skillSavedText(proposal: SkillProposal, enabled: boolean, source: SkillSource): string {
  const cut = [
    proposal.cut.body ? `the instructions were cut at ${BODY_CUT} characters` : '',
    proposal.cut.description ? `the description was cut at ${DESCRIPTION_MAX} characters` : '',
  ].filter(Boolean);
  const sites = proposal.siteScope.length ? `site: ${proposal.siteScope.join(', ')}` : 'all sites';
  return [
    `skills ${proposal.isNew ? 'save' : 'update'} · ${proposal.isNew ? 'saved' : 'updated'} "${proposal.name}" (source: ${source}, ${enabled ? 'on' : 'off'}; ${sites}).`,
    enabled ? '' : 'The user must turn it on in Settings → Skills before it can be loaded.',
    ...(cut.length ? [`Note: ${cut.join('; ')}.`] : []),
  ]
    .filter(Boolean)
    .join('\n');
}

/** The reason a proposal cannot be saved, for the model. */
function proposalErrorDetail(
  code: 'INVALID_ARGUMENT' | 'NAME_TAKEN' | 'NOT_FOUND' | 'NO_CHANGE' | 'STALE',
  name: string,
  onSite = false,
): string {
  switch (code) {
    case 'NAME_TAKEN':
      return onSite
        ? `A skill named "${name}" already exists. Use action "update" to propose a change, or choose another name.`
        : `A skill named "${name}" already exists for another site. Choose another name.`;
    case 'NO_CHANGE':
      return 'The proposal does not change anything.';
    case 'NOT_FOUND':
      return `No skill named "${name}" applies to this site.`;
    case 'STALE':
      return `The skill "${name}" changed or was deleted while the user was deciding; nothing was saved. Use action "list" and propose again.`;
    default:
      return 'A skill needs a name, a description and instructions for save; an update needs something to change; sites must be host names, and a save without sites needs an active web tab.';
  }
}

/**
 * Saves a proposal after the user confirms it, or changes nothing when they decline. `confirm` is the host's card;
 * approving writes the skill with its source and state: a new agent skill is off, and an update keeps the flags,
 * source and pinned state it had. The store is read again after approval, so an edit made while the card was open is
 * never overwritten with the older proposal.
 */
export async function saveProposedSkill(
  args: Record<string, unknown>,
  deps: {
    site: string;
    all: SavedSkill[];
    loadedSkills?: ReadonlyMap<string, string>;
    confirm: (data: SkillCardData) => Promise<'save' | 'cancel' | 'withdrawn'>;
    /** The store, read after the answer: the card may be open for a long time. */
    latest: () => Promise<SavedSkill[]>;
  },
): Promise<{ text: string; isError: boolean }> {
  const action = args.action;
  const name = String(args.name ?? '').trim();
  const existing = action === 'update' ? siteSkills(deps.all, deps.site).find(s => s.name === name) : undefined;
  if (action === 'update' && !existing) {
    return {
      text: `error NOT_FOUND (nothing saved)\nNo skill named "${name}" applies to this site. Use action "list" to see the names that do.`,
      isError: true,
    };
  }
  if (
    existing &&
    args.body !== undefined &&
    deps.loadedSkills &&
    deps.loadedSkills.get(existing.id) !== existing.updatedAt
  ) {
    return {
      text: 'error LOAD_REQUIRED (nothing saved)\nUse action "load" on the current skill first. Then send the complete revised body, keeping unchanged instructions.',
      isError: true,
    };
  }
  const proposed = proposeSkill(args, deps.site, deps.all, existing);
  if ('error' in proposed) {
    const onSite = siteSkills(deps.all, deps.site).some(s => s.name === name);
    return {
      text: `error ${proposed.error} (nothing saved)\n${proposed.detail ?? proposalErrorDetail(proposed.error, name, onSite)}`,
      isError: true,
    };
  }
  const answer = await deps.confirm(skillCardData(proposed.proposal));
  if (answer === 'withdrawn')
    return {
      text: 'error INTERRUPTED (nothing saved)\nThe card closed before it was answered; nothing was saved.',
      isError: true,
    };
  if (answer !== 'save')
    return {
      text: 'error USER_DECLINED (nothing saved)\nThe user declined to save the skill; nothing changed.',
      isError: true,
    };
  const p = proposed.proposal;
  let latest: SavedSkill[];
  try {
    latest = await deps.latest();
  } catch (error) {
    return {
      text: `error SAVE_FAILED (not saved)\nThe store could not be read: ${String((error as Error)?.message ?? error)}`,
      isError: true,
    };
  }
  let current: SavedSkill | undefined;
  if (existing) {
    current = latest.find(s => s.id === existing.id);
    const unchanged =
      !!current &&
      current.name === existing.name &&
      current.description === existing.description &&
      current.body === existing.body &&
      current.siteScope.join('\n') === existing.siteScope.join('\n');
    if (!unchanged) {
      return {
        text: `error STALE (nothing saved)\n${proposalErrorDetail('STALE', name)}`,
        isError: true,
      };
    }
  } else if (latest.some(s => s.name === p.name)) {
    const onSite = siteSkills(latest, deps.site).some(s => s.name === p.name);
    return {
      text: `error NAME_TAKEN (nothing saved)\n${proposalErrorDetail('NAME_TAKEN', name, onSite)}`,
      isError: true,
    };
  }
  // The user's choices made while the card was open win: a toggle, a pin, or the invocability flags are not undone.
  const source: SkillSource = current?.source ?? 'agent';
  const enabled = current?.enabled ?? false;
  const userInvocable = current?.userInvocable ?? p.userInvocable;
  const modelInvocable = current?.modelInvocable ?? p.modelInvocable;
  try {
    await saveSkill({
      ...current,
      name: p.name,
      description: p.description,
      body: p.body,
      userInvocable,
      modelInvocable,
      siteScope: p.siteScope,
      id: existing?.id,
      enabled,
      source,
      pinned: current?.pinned ?? false,
    });
  } catch (error) {
    return {
      text: `error SAVE_FAILED (not saved)\nThe skill was not saved: ${String((error as Error)?.message ?? error)}`,
      isError: true,
    };
  }
  return { text: skillSavedText(p, enabled, source), isError: false };
}
