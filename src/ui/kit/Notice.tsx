// Kit: a boxed note, in the size and shape of the Auto notice in Settings. A tone mark leads it.
import type { ReactNode } from 'react';
import { AlertIcon, CheckIcon, InfoIcon } from '@src/ui/icons';

export type NoticeTone = 'info' | 'warn' | 'error' | 'ok';

const tones: Record<NoticeTone, string> = {
  info: 'border-nb-accent/20 bg-nb-surface',
  warn: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100',
  error: 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100',
  ok: 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100',
};

const marks: Record<NoticeTone, ReactNode> = {
  info: <InfoIcon size={16} />,
  warn: <AlertIcon size={16} />,
  error: <AlertIcon size={16} />,
  ok: <CheckIcon size={16} />,
};

export function Notice({ tone = 'info', children }: { tone?: NoticeTone; children: ReactNode }) {
  return (
    <div className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm leading-relaxed ${tones[tone]}`}>
      <span className="mt-0.5 shrink-0" aria-hidden="true">
        {marks[tone]}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
