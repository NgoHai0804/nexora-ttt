// Settings → Skills: list the saved skills, create, edit, enable/disable and delete them, and show who wrote each one.
// The user writes a skill here; the model may load one by itself when it is on and model-invocable, and the user may
// run one with `/` when it is user-invocable. Skill bodies are guidance, not page content (spec 005).
import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { builtinUpdate, deleteSkill, reloadBuiltinSkill, setSkillEnabled, setSkillPinned } from '@src/store/skills';
import { Button, Switch } from '@src/ui/components';
import { t } from '@src/ui/i18n';
import { CloseIcon, PencilIcon, RestartIcon, StarIcon, TrashIcon } from '@src/ui/icons';
import { EmptyState } from '@src/ui/kit';
import { EMPTY_SKILL, SkillEditor, toDraft, useSkills } from '@src/ui/skills';
import type { SkillDraft } from '@src/ui/skills';
import { SettingsCard } from './SettingsCard';

const ICON_BUTTON =
  'rounded-md p-1.5 text-nb-muted hover:bg-nb-surface hover:text-nb-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent';

export function SkillsSection() {
  const skills = useSkills();
  const [editing, setEditing] = useState<SkillDraft | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-6">
      <h2 className="sr-only">{t('settings.nav.skills')}</h2>
      <SettingsCard
        title={t('settings.nav.skills')}
        description={t('skills.hint')}
        className="flex flex-col gap-6 pt-2">
        <Button className="self-start" variant="primary" onClick={() => setEditing(EMPTY_SKILL)}>
          {t('skill.new')}
        </Button>
        {skills.length ? (
          <ul className="divide-y divide-nb-border border-t border-nb-border" aria-label={t('settings.nav.skills')}>
            {skills.map(s => (
              <li key={s.id} className="flex flex-col gap-1 py-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={s.pinned}
                    aria-label={`${s.pinned ? t('skill.unpin') : t('skill.pin')} /${s.name}`}
                    title={s.pinned ? t('skill.unpin') : t('skill.pin')}
                    className={`-ml-1 flex size-7 items-center justify-center rounded-lg hover:bg-nb-surface ${s.pinned ? 'text-amber-500' : 'text-nb-muted hover:text-nb-fg'}`}
                    onClick={() => void setSkillPinned(s.id, !s.pinned)}>
                    <StarIcon filled={s.pinned} size={16} />
                  </button>
                  <span className="font-mono text-sm font-medium">/{s.name}</span>
                  <span className="rounded-full border border-nb-border px-1.5 py-0.5 text-[0.625rem] text-nb-muted">
                    {s.source === 'agent'
                      ? t('skill.sourceAgent')
                      : s.source === 'builtin'
                        ? t('skill.sourceBuiltin')
                        : t('skill.sourceUser')}
                  </span>
                  {s.modelInvocable ? (
                    <span className="rounded-full border border-nb-border px-1.5 py-0.5 text-[0.625rem] text-nb-muted">
                      {t('skill.modelBadge')}
                    </span>
                  ) : null}
                  {s.source === 'agent' && !s.enabled ? (
                    <span className="rounded-full border border-amber-400 px-1.5 py-0.5 text-[0.625rem] text-amber-700 dark:border-amber-600 dark:text-amber-300">
                      {t('skill.agentOff')}
                    </span>
                  ) : null}
                  <span className="flex-1" />
                  {s.source === 'builtin' ? (
                    <button
                      type="button"
                      className={`${ICON_BUTTON} disabled:opacity-40`}
                      aria-label={`${t('skill.reload')} /${s.name}`}
                      disabled={!builtinUpdate(s)}
                      title={t('skill.reloadHint')}
                      onClick={() => void reloadBuiltinSkill(s.id)}>
                      <RestartIcon size={16} />
                    </button>
                  ) : null}
                  <Switch
                    aria-label={`${t('skill.enabled')} /${s.name}`}
                    checked={s.enabled}
                    onChange={enabled => void setSkillEnabled(s.id, enabled)}
                  />
                  <button
                    type="button"
                    className={ICON_BUTTON}
                    aria-label={`${t('skill.edit')} /${s.name}`}
                    title={t('skill.edit')}
                    onClick={() => setEditing(toDraft(s))}>
                    <PencilIcon size={16} />
                  </button>
                  {deleting === s.id ? (
                    <>
                      <span className="text-xs">{t('skill.confirmDelete')}</span>
                      <Button variant="danger" onClick={() => void deleteSkill(s.id).then(() => setDeleting(null))}>
                        {t('skill.delete')}
                      </Button>
                      <Button variant="ghost" onClick={() => setDeleting(null)}>
                        {t('common.cancel')}
                      </Button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={ICON_BUTTON}
                      aria-label={`${t('skill.delete')} /${s.name}`}
                      title={t('skill.delete')}
                      onClick={() => setDeleting(s.id)}>
                      <TrashIcon size={16} />
                    </button>
                  )}
                </div>
                {s.description ? <p className="text-xs text-nb-muted">{s.description}</p> : null}
                {s.siteScope.length ? <p className="truncate text-xs text-nb-muted">{s.siteScope.join(', ')}</p> : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={t('skills.empty')} description={t('skills.emptyHint')} />
        )}
      </SettingsCard>
      <Dialog.Root open={editing !== null} onOpenChange={open => !open && setEditing(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/40" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed left-1/2 top-1/2 flex max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-xl border border-nb-border bg-nb-bg p-5 shadow-pop focus:outline-none sm:p-6">
            <div className="flex items-center gap-2">
              <Dialog.Title className="flex-1 text-xl font-semibold">
                {editing?.id ? t('skill.editTitle', { name: editing.name }) : t('skill.new')}
              </Dialog.Title>
              <Dialog.Close
                className="flex size-8 items-center justify-center rounded-lg text-nb-muted hover:bg-nb-surface hover:text-nb-fg"
                aria-label={t('common.close')}>
                <CloseIcon size={18} />
              </Dialog.Close>
            </div>
            {editing ? <SkillEditor initial={editing} onDone={() => setEditing(null)} /> : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
