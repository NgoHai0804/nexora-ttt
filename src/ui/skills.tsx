// Skills in the settings page and the panel: the live list, the `/` launcher's list (shortcuts plus the skills the user
// may run), and the editor of Settings → Skills. Only the user writes a skill through this editor; the model loads one
// at run time with the `skills` tool, and spec 006 lets the agent propose one that the user then approves.
import { useEffect, useMemo, useState } from 'react';
import {
  checkSkill,
  ensureBuiltinSkills,
  listSkills,
  normalizeSite,
  onSkillsChanged,
  parseSiteScope,
  saveSkill,
  siteTokens,
  userSkills,
} from '@src/store/skills';
import type { SavedSkill, Skill } from '@src/store/skills';
import type { SavedShortcut } from '@src/store/shortcuts';
import type { SkillSource } from '@src/store/types';
import { Button, Field, Input, Switch } from './components';
import { t } from './i18n';
import { useShortcuts } from './shortcuts';

/** The user's skills, kept current across the extension's pages. */
export function useSkills(): SavedSkill[] {
  const [list, setList] = useState<SavedSkill[]>([]);
  useEffect(() => {
    let live = true;
    const load = () =>
      void ensureBuiltinSkills()
        .then(() => listSkills())
        .then(next => live && setList(next))
        .catch(() => undefined);
    load();
    const off = onSkillsChanged(load);
    return () => {
      live = false;
      off();
    };
  }, []);
  return list;
}

/** A skill as the `/` launcher shows it: the shape a shortcut has, with the skill's body as the text. */
function asShortcut(s: SavedSkill): SavedShortcut {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    text: s.body,
    pinned: s.pinned,
    updatedAt: s.updatedAt,
    ...(s.startUrl ? { startUrl: s.startUrl } : {}),
    ...(s.mode ? { mode: s.mode } : {}),
    ...(s.model ? { model: s.model } : {}),
  };
}

/** A launcher entry, marked when it is a skill so the panel shows `/name` instead of the instructions. */
export interface LauncherShortcut extends SavedShortcut {
  skill?: true;
}

/**
 * What the `/` launcher offers: the saved shortcuts plus the skills the user may run. A shortcut and a skill with the
 * same name keep the shortcut, so nothing is listed twice. Pinned first, then by name.
 */
export function useLauncherShortcuts(): LauncherShortcut[] {
  const shortcuts = useShortcuts();
  const skills = useSkills();
  return useMemo(() => {
    const taken = new Set(shortcuts.map(s => s.name));
    const runnable = userSkills(skills)
      .map((s): LauncherShortcut => ({ ...asShortcut(s), skill: true }))
      .filter(s => !taken.has(s.name));
    return [...shortcuts, ...runnable].sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name),
    );
  }, [shortcuts, skills]);
}

export interface SkillDraft {
  id?: string;
  name: string;
  description: string;
  body: string;
  /** The scope as typed: comma- or newline-separated addresses; empty is every site. */
  siteScope: string;
  userInvocable: boolean;
  modelInvocable: boolean;
  enabled: boolean;
  source: SkillSource;
  pinned: boolean;
}

export const EMPTY_SKILL: SkillDraft = {
  name: '',
  description: '',
  body: '',
  siteScope: '',
  userInvocable: true,
  modelInvocable: true,
  enabled: true,
  source: 'user',
  pinned: false,
};

/** A saved skill opened for editing. */
export function toDraft(s: SavedSkill): SkillDraft {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    body: s.body,
    siteScope: s.siteScope.join(', '),
    userInvocable: s.userInvocable,
    modelInvocable: s.modelInvocable,
    enabled: s.enabled,
    source: s.source,
    pinned: s.pinned,
  };
}

export function SkillEditor({ initial, onDone }: { initial: SkillDraft; onDone: (saved: string | null) => void }) {
  const [draft, setDraft] = useState<SkillDraft>(initial);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<SkillDraft>) => setDraft(d => ({ ...d, ...patch }));
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={e => {
        e.preventDefault();
        void (async () => {
          const name = draft.name.trim();
          const siteScope = parseSiteScope(draft.siteScope);
          if (siteTokens(draft.siteScope).some(token => !normalizeSite(token))) return setError(t('skill.error.site'));
          const skill: Skill = {
            name,
            description: draft.description.trim(),
            body: draft.body,
            userInvocable: draft.userInvocable,
            modelInvocable: draft.modelInvocable,
            siteScope,
          };
          const others = (await listSkills()).filter(s => s.id !== draft.id);
          const problem = checkSkill(skill, others);
          if (problem) return setError(t(problem));
          await saveSkill({
            ...skill,
            id: draft.id,
            enabled: draft.enabled,
            source: draft.source,
            pinned: draft.pinned,
          });
          onDone(name);
        })();
      }}>
      <Field label={t('skill.name')} hint={t('skill.nameHint', { name: draft.name || 'name' })}>
        <Input
          aria-label={t('skill.name')}
          value={draft.name}
          maxLength={64}
          className="font-mono"
          onChange={e => set({ name: e.target.value.toLowerCase().replace(/\//g, '').replace(/\s+/g, '-') })}
        />
      </Field>
      <Field label={t('skill.description')} hint={t('skill.descriptionHint')}>
        <textarea
          aria-label={t('skill.description')}
          value={draft.description}
          rows={2}
          maxLength={1024}
          className="rounded-lg border border-nb-border bg-nb-bg px-2.5 py-1.5 text-sm focus:border-nb-accent focus:outline-none focus:ring-2 focus:ring-nb-accent/25"
          onChange={e => set({ description: e.target.value })}
        />
      </Field>
      <Field label={t('skill.body')} hint={t('skill.bodyHint')}>
        <textarea
          aria-label={t('skill.body')}
          value={draft.body}
          rows={6}
          className="rounded-lg border border-nb-border bg-nb-bg px-2.5 py-1.5 text-sm focus:border-nb-accent focus:outline-none focus:ring-2 focus:ring-nb-accent/25"
          onChange={e => set({ body: e.target.value })}
        />
      </Field>
      <Field label={t('skill.siteScope')} hint={t('skill.siteScopeHint')}>
        <Input
          aria-label={t('skill.siteScope')}
          value={draft.siteScope}
          placeholder="docs.google.com"
          onChange={e => set({ siteScope: e.target.value })}
        />
      </Field>
      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm">
          <Switch
            aria-label={t('skill.modelInvocable')}
            checked={draft.modelInvocable}
            onChange={modelInvocable => set({ modelInvocable })}
          />
          {t('skill.modelInvocable')}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Switch
            aria-label={t('skill.userInvocable')}
            checked={draft.userInvocable}
            onChange={userInvocable => set({ userInvocable })}
          />
          {t('skill.userInvocable')}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Switch aria-label={t('skill.enabled')} checked={draft.enabled} onChange={enabled => set({ enabled })} />
          {t('skill.enabled')}
        </label>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button onClick={() => onDone(null)}>{t('common.cancel')}</Button>
        <Button type="submit" variant="primary">
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
}
