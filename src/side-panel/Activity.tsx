// Each tool has its own expandable row. Only the live status needs a timer.
import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import type { ScreenshotData } from '@src/browser-control';
import { screenshotUrl } from '@src/store/conversations';
import type { ToolRow } from '@src/ui/protocol';
import { t } from '@src/ui/i18n';
import type { MessageKey } from '@src/ui/i18n';
import { activityLine, maskArgs } from './activity-label';
import { ActivityIcon } from './ActivityIcon';
import { CloseIcon, SpinnerIcon } from '@src/ui/icons';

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
      {row.screenshotEntryId || row.thumbnail ? <ScreenshotPreview row={row} /> : null}
      {line.details.map(d => (
        <span key={d} className="ml-5 break-words text-xs leading-snug text-nb-muted">
          {d}
        </span>
      ))}
      {open ? (
        <div className="ml-5 flex flex-col gap-1 py-1">
          {row.args !== undefined ? <Detail title={t('act.arguments')} value={maskArgs(row.args)} /> : null}
          {row.tool === 'screenshot' && row.text ? <Detail title={t('act.result')} value={row.text} /> : null}
          {result?.receipt ? <Detail title={t('act.result')} value={result.receipt} /> : null}
          {result?.error?.hint ? <Detail title={t('act.hint')} value={result.error.hint} /> : null}
        </div>
      ) : null}
    </li>
  );
}

function ScreenshotPreview({ row }: { row: ToolRow }) {
  const shot = (row.result as { data?: Omit<ScreenshotData, 'base64'> } | undefined)?.data;
  const zoom = (row.args as { scale?: number } | undefined)?.scale ?? 1;
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState<string | null>();
  const [size, setSize] = useState(0);
  const [point, setPoint] = useState('');
  const { screenshotEntryId, toolCallId } = row;
  useEffect(() => {
    if (!open) return;
    let active = true;
    const load = screenshotEntryId ? screenshotUrl(screenshotEntryId, toolCallId) : Promise.resolve(row.thumbnail);
    void load
      .catch(() => undefined)
      .then(url => {
        if (active) setSrc(url ?? null);
      });
    return () => {
      active = false;
    };
  }, [open, screenshotEntryId, toolCallId, row.thumbnail]);
  const round = (n: number) => Math.round(n * 100) / 100;
  const bounds =
    shot?.origin && shot.scale > 0
      ? `x ${round(shot.origin.x)} · y ${round(shot.origin.y)} · ${round(shot.width / shot.scale)} × ${round(shot.height / shot.scale)} CSS px`
      : '';
  const dimensions = shot?.width ? `${zoom}× · ${shot.width} × ${shot.height} px` : '';
  return (
    <Dialog.Root
      open={open}
      onOpenChange={next => {
        setOpen(next);
        if (!next) {
          setSrc(undefined);
          setSize(0);
          setPoint('');
        }
      }}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={t('act.openScreenshot')}
          title={t('act.openScreenshot')}
          className="my-1 ml-5 flex min-w-0 cursor-zoom-in flex-col items-start gap-1 self-start rounded-md text-left text-xs tabular-nums hover:text-nb-fg">
          {row.thumbnail ? (
            <img
              src={row.thumbnail}
              alt={t('act.thumbnail')}
              className="max-h-32 max-w-full rounded-md border border-nb-border object-contain hover:border-nb-link"
            />
          ) : (
            t('act.openScreenshot')
          )}
          {dimensions && <span className="text-nb-fg">{dimensions}</span>}
          {bounds && <span>{bounds}</span>}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content className="fixed inset-2 z-50 flex min-w-0 flex-col gap-2 rounded-xl border border-nb-border bg-nb-canvas p-3 text-nb-fg shadow-xl focus:outline-none">
          <div className="flex items-center justify-between gap-2">
            <Dialog.Title className="text-sm font-semibold">{t('act.thumbnail')}</Dialog.Title>
            <Dialog.Close aria-label={t('common.close')} className="rounded-md p-1.5 hover:bg-nb-surface">
              <CloseIcon size={18} />
            </Dialog.Close>
          </div>
          <Dialog.Description className="text-xs tabular-nums text-nb-muted">
            {dimensions}
            <br />
            {bounds}
          </Dialog.Description>
          <div className="flex gap-1 text-xs">
            {[0, 1, 2].map(n => (
              <button
                key={n}
                type="button"
                aria-pressed={size === n}
                onClick={() => setSize(n)}
                className="rounded-md border border-nb-border px-3 py-1 hover:bg-nb-surface aria-pressed:bg-nb-fg aria-pressed:text-nb-canvas">
                {n ? n * 100 + '%' : t('act.fitScreenshot')}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-auto rounded-lg bg-black/90">
            <div className="flex size-full">
              {src ? (
                <img
                  src={src}
                  alt={t('act.thumbnail')}
                  data-role="screenshot-viewer"
                  onError={() => setSrc(null)}
                  className={
                    size
                      ? 'm-auto max-w-none shrink-0 cursor-crosshair'
                      : 'm-auto max-h-full max-w-full cursor-crosshair'
                  }
                  style={size && shot?.width ? { width: shot.width * size } : undefined}
                  onMouseLeave={() => setPoint('')}
                  onMouseMove={event => {
                    if (!shot?.origin || !shot.scale) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    const x = ((event.clientX - rect.left) * shot.width) / rect.width / shot.scale;
                    const y = ((event.clientY - rect.top) * shot.height) / rect.height / shot.scale;
                    setPoint(`x ${round(shot.origin.x + x)} · y ${round(shot.origin.y + y)} CSS px`);
                  }}
                />
              ) : (
                <span className="m-auto text-sm text-white" role="status">
                  {t(src === null ? 'act.screenshotMissing' : 'panel.loading')}
                </span>
              )}
            </div>
          </div>
          <div className="h-4 text-xs tabular-nums text-nb-muted">{point}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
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
