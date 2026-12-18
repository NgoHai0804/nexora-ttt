// Each tool has its own expandable row. Only the live status needs a timer.
import { useEffect, useState } from 'react';
import type { ToolRow } from '@src/ui/protocol';
import { t } from '@src/ui/i18n';
import type { MessageKey } from '@src/ui/i18n';
import { activityLine, maskArgs } from './activity-label';
import { ActivityIcon } from './ActivityIcon';
import { SpinnerIcon } from '@src/ui/icons';

/** What a working run is doing: waiting for the model, running a tool, or waiting for the user's answer. */
export type Phase = 'thinking' | 'working' | 'waiting';

const PHASES: Record<Phase, MessageKey> = {
  thinking: 'panel.thinking',
  working: 'activity.working',
  waiting: 'activity.waiting',
};

const TONES: Record<ToolRow['status'], string> = {
  running: 'text-nb-link',
  done: 'text-nb-muted',
  failed: 'text-red-600 dark:text-red-400',
  skipped: 'text-nb-muted',
  waiting: 'text-amber-600 dark:text-amber-400',
};
const STATUS: Partial<Record<ToolRow['status'], Parameters<typeof t>[0]>> = {
  running: 'act.running',
  waiting: 'act.waiting',
  skipped: 'act.skipped',
  failed: 'act.failed',
};

/** The phase of a working run from its rows: a card waiting for the user, then a tool running, else the model. */
export function phaseOf(rows: ToolRow[], waiting: boolean): Phase {
  if (waiting || rows.some(r => r.status === 'waiting')) return 'waiting';
  return rows.some(r => r.status === 'running') ? 'working' : 'thinking';
}

/** "4s", "2m 5s", "1h 3m". */
export function elapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return t('activity.hours', { h, m });
  if (m) return t('activity.minutes', { m, s });
  return t('activity.seconds', { s });
}

export function ThinkPanel({
  text,
  open,
  phase,
  start,
  writing,
}: {
  /** The reasoning text; when absent the panel shows just the live phase line. */
  text?: string;
  /** Starts expanded; a block with reasoning text opens by default. */
  open?: boolean;
  phase?: Phase;
  start?: number;
  writing?: boolean;
}) {
  const [now, setNow] = useState(Date.now);
  const [expanded, setExpanded] = useState(open ?? !!text);
  useEffect(() => {
    if (!phase) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [phase]);
  const label = phase ? t(phase === 'thinking' && writing ? 'activity.writing' : PHASES[phase]) : undefined;
  if (!text) {
    if (!phase) return null;
    return (
      <div role="status" data-role="run-status" className="flex items-center gap-1 px-1 py-0.5 text-xs text-nb-muted">
        <SpinnerIcon size={12} className="text-nb-link motion-safe:animate-spin" />
        {label}{' '}
        <span aria-live="off" className="tabular-nums opacity-60">
          {elapsed(now - (start ?? now))}
        </span>
      </div>
    );
  }
  return (
    <details
      open={expanded}
      onToggle={e => setExpanded(e.currentTarget.open)}
      className="rounded-md border border-nb-border"
      data-role="think">
      <summary className="cursor-pointer px-2 py-1 text-xs text-nb-muted">
        {t('activity.think')}
        {phase && (
          <span role="status" data-role="run-status" className="ml-2 inline-flex items-center gap-1">
            <SpinnerIcon size={12} className="text-nb-link motion-safe:animate-spin" />
            {label}{' '}
            <span aria-live="off" className="tabular-nums opacity-60">
              {elapsed(now - (start ?? now))}
            </span>
          </span>
        )}
      </summary>
      <div className="max-h-64 overflow-y-auto overscroll-contain whitespace-pre-wrap break-words border-t border-nb-border p-2 text-sm text-nb-muted">
        {text}
      </div>
    </details>
  );
}

export function StepList({ rows }: { rows: ToolRow[] }) {
  if (!rows.length) return null;
  return (
    <ul data-role="activity" className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm leading-snug text-nb-muted">
      {rows.map(row => (
        <Row key={row.toolCallId} row={row} />
      ))}
    </ul>
  );
}

function Row({ row }: { row: ToolRow }) {
  const [open, setOpen] = useState(false);
  const line = activityLine(row);
  const status = STATUS[row.status];
  const result = row.result as { receipt?: unknown; error?: { hint?: string } } | undefined;
  return (
    <li className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        className="-mx-1 flex items-start gap-1.5 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-nb-surface hover:text-nb-fg aria-expanded:bg-nb-surface aria-expanded:text-nb-fg"
        onClick={() => setOpen(o => !o)}>
        <span aria-hidden className={`mt-0.5 shrink-0 ${TONES[row.status]}`}>
          <ActivityIcon tool={row.tool} args={row.args} />
        </span>
        <span className="min-w-0 flex-1 break-words">
          {line.label}
          {[...(status ? [t(status)] : []), ...line.tags].map(tag => (
            <span key={tag} className="ml-1 rounded-full bg-nb-surface px-1.5 text-[0.625rem] text-nb-muted">
              {tag}
            </span>
          ))}
        </span>
      </button>
      {row.thumbnail ? (
        <img
          src={row.thumbnail}
          alt={t('act.thumbnail')}
          className="ml-5 mt-0.5 h-16 w-auto self-start rounded-md border border-nb-border"
        />
      ) : null}
      {line.details.map(d => (
        <span key={d} className="ml-5 break-words text-xs leading-snug text-nb-muted">
          {d}
        </span>
      ))}
      {open ? (
        <div className="ml-5 flex flex-col gap-1 py-1">
          {row.args !== undefined ? <Detail title={t('act.arguments')} value={maskArgs(row.args)} /> : null}
          {result?.receipt ? <Detail title={t('act.result')} value={result.receipt} /> : null}
          {result?.error?.hint ? <Detail title={t('act.hint')} value={result.error.hint} /> : null}
        </div>
      ) : null}
    </li>
  );
}

function Detail({ title, value }: { title: string; value: unknown }) {
  return (
    <div>
      <span className="text-nb-muted">{title}</span>
      <pre className="whitespace-pre-wrap break-words rounded-md bg-nb-surface p-1.5 font-mono text-[0.6875rem]">
        {typeof value === 'string' ? value : JSON.stringify(value, null, 1)}
      </pre>
    </div>
  );
}
