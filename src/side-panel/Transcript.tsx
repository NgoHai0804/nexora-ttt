// Replies appear in order with their own tool steps, answer and actions.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { AttachmentRef, DisplayEntry, ToolRow } from '@src/ui/protocol';
import { runRows } from '@src/ui/protocol';
import { AttachmentChips } from './Composer';
import { t, useLanguage } from '@src/ui/i18n';
import type { MessageKey } from '@src/ui/i18n';
import en from '@src/ui/locales/en.json';
import { Markdown } from './Markdown';
import { StepList, StatusLine, phaseOf } from './Activity';
import { messageTime, messageTimeFull } from './message-time';
import { ArrowDownIcon, CheckIcon, CopyIcon, FileIcon, PencilIcon, RestartIcon } from '@src/ui/icons';
import { useGrantedPermissions } from '@src/ui/optional-permissions';

export interface MessageActions {
  /** False while a run works: Edit, Restart and Retry wait for it. */
  idle: boolean;
  edit(entryId: string, text: string): void;
  /** Runs the conversation again from a user's message, as a new branch. */
  restart(entryId: string): void;
  retry(): void;
}

type AssistantEntry = Extract<DisplayEntry, { kind: 'assistant' }>;
/** When the run that wrote a reply began; a reply stored without it, from when its model call began. */
function runStart(e: AssistantEntry): number {
  return e.runStartedAt ? Date.parse(e.runStartedAt) : Date.parse(e.at) - (e.durationMs ?? 0);
}

export function Transcript({
  entries,
  streaming,
  live,
  footer,
  actions,
}: {
  entries: DisplayEntry[];
  streaming: { id: string; text: string } | null;
  /** Set while the run works: when it began, and whether it waits for the user's answer. */
  live?: { startedAt?: string; waiting: boolean };
  footer?: ReactNode;
  actions?: MessageActions;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const lastUser = [...entries].reverse().find(e => e.kind === 'user')?.id;

  // A new question scrolls to the bottom, so it is in view while the answer streams.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastUser]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && atBottom) el.scrollTop = el.scrollHeight;
  });

  const now = useMinute();
  const lastItem = entries.at(-1);
  const pending = streaming && !entries.some(e => e.id === streaming.id) ? streaming : null;
  const working = !!live || !!streaming;
  const lastUserIndex = entries.findLastIndex(e => e.kind === 'user');
  const turn = entries.slice(lastUserIndex + 1).filter((e): e is AssistantEntry => e.kind === 'assistant');
  const start = live?.startedAt ? Date.parse(live.startedAt) : turn.length ? runStart(turn[0]) : 0;
  const floor = lastUserIndex < 0 ? 0 : Date.parse(entries[lastUserIndex].at);
  // Keep the disclosure on the first step so it stays open as later tool results arrive.
  const activity = new Map<string, ToolRow[]>();
  let steps: ToolRow[] | undefined;
  for (const entry of entries) {
    if (entry.kind !== 'assistant' || entry.text || streaming?.id === entry.id) steps = undefined;
    if (entry.kind !== 'assistant' || !entry.tools.length) continue;
    if (!steps) {
      steps = [];
      activity.set(entry.id, steps);
    }
    steps.push(...runRows(entry.tools));
  }
  const items = entries.map((item, i) => {
    const answer = item.kind === 'assistant' ? (streaming?.id === item.id ? streaming.text : item.text) : '';
    const rows = activity.get(item.id) ?? [];
    if (item.kind === 'assistant' && !rows.length && !answer) return null;
    return (
      <li
        key={item.id}
        className={
          item.kind === 'user'
            ? 'mt-4 flex flex-col gap-3 first:mt-0'
            : item.kind === 'assistant' && !answer
              ? ''
              : 'mt-1.5'
        }>
        <ItemView
          item={item}
          now={now}
          answer={answer}
          rows={rows}
          settled={!working || i < lastUserIndex}
          actions={actions}
          retry={item === lastItem && item.kind === 'notice' && item.tone === 'error'}
        />
        {item.kind === 'user' && item.opened ? <StepList rows={runRows([], { messageId: item.id })} /> : null}
      </li>
    );
  });
  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scroller}
        className="h-full overflow-y-auto p-4"
        onScroll={e => {
          const el = e.currentTarget;
          setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
        }}>
        <ol className="flex flex-col gap-0.5" aria-label={t('panel.transcript')} data-role="transcript">
          {items}
          {pending?.text ? (
            <li className="mt-1.5">
              <div className="nb-answer">
                <Markdown text={pending.text} />
              </div>
            </li>
          ) : null}
          {working ? (
            <li className="mt-1">
              <StatusLine
                phase={phaseOf(
                  turn.flatMap(e => e.tools),
                  !!live?.waiting,
                )}
                start={Math.max(floor, start) || Date.now()}
              />
            </li>
          ) : null}
        </ol>
        {footer}
      </div>
      {!atBottom ? (
        <button
          type="button"
          aria-label={t('panel.jumpToLatest')}
          title={t('panel.jumpToLatest')}
          className="absolute bottom-3 left-1/2 flex size-8 -translate-x-1/2 items-center justify-center rounded-full border border-nb-border bg-nb-bg text-nb-muted shadow-pop transition-colors hover:bg-nb-surface hover:text-nb-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent"
          onClick={() => {
            const el = scroller.current;
            if (el) el.scrollTop = el.scrollHeight;
          }}>
          <ArrowDownIcon size={16} />
        </button>
      ) : null}
    </div>
  );
}

const action =
  'rounded-md px-1.5 py-0.5 text-[0.6875rem] text-nb-muted transition-colors hover:bg-nb-surface hover:text-nb-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent';
const iconAction =
  'flex size-6 items-center justify-center rounded-md text-nb-muted transition-colors hover:bg-nb-surface hover:text-nb-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent';

/** The current time, every 30 seconds, for the times under the messages. */
function useMinute(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** A message's time: short under it, in full as the tooltip. */
function Time({ at, now }: { at: string; now: number }) {
  const language = useLanguage();
  const ms = Date.parse(at);
  if (!ms) return null;
  return (
    <time dateTime={at} title={messageTimeFull(ms, language)} className="px-1 text-xs text-nb-muted">
      {messageTime(ms, now, language)}
    </time>
  );
}

/** Copy as an icon, with a check for a moment once copied. */
function CopyButton({ text }: { text: string }) {
  // When it last copied, so a second copy shows the check for its own 1.5 s.
  const [copiedAt, setCopiedAt] = useState(0);
  const copied = copiedAt > 0;
  useEffect(() => {
    if (!copiedAt) return;
    const timer = setTimeout(() => setCopiedAt(0), 1500);
    return () => clearTimeout(timer);
  }, [copiedAt]);
  const label = copied ? t('msg.copied') : t('msg.copy');
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={iconAction}
      onClick={() =>
        void navigator.clipboard
          ?.writeText(text)
          .then(() => setCopiedAt(Date.now()))
          .catch(() => undefined)
      }>
      {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
    </button>
  );
}

function ItemView({
  item,
  now,
  answer,
  rows,
  settled,
  actions,
  retry,
}: {
  item: DisplayEntry;
  now: number;
  answer: string;
  rows: ToolRow[];
  /** The run this block belongs to has stopped. */
  settled: boolean;
  actions?: MessageActions;
  retry: boolean;
}) {
  if (item.kind === 'user')
    return (
      <UserMessage
        id={item.id}
        text={item.text}
        skill={item.skill}
        attachments={item.attachments}
        quotes={item.quotes}
        at={item.at}
        now={now}
        actions={actions}
      />
    );
  if (item.kind === 'notice') {
    const tone =
      item.tone === 'error'
        ? 'text-red-700 dark:text-red-300'
        : item.tone === 'warn'
          ? 'text-amber-700 dark:text-amber-300'
          : 'text-nb-muted';
    return (
      <p className={`text-xs ${tone}`}>
        {noticeText(item.text)}
        {retry && actions?.idle ? (
          <button type="button" className={`${action} ml-2 underline`} onClick={() => actions.retry()}>
            {t('msg.retry')}
          </button>
        ) : null}
      </p>
    );
  }
  if (item.kind === 'download') return <SavedFile name={item.name} downloadId={item.downloadId} bytes={item.bytes} />;
  return (
    <div className="group/reply flex flex-col gap-1.5 text-sm" data-role="assistant">
      {answer ? (
        <div className="nb-answer">
          <Markdown text={answer} />
        </div>
      ) : null}
      {rows.length > 0 && (
        <details className="min-w-0 rounded-md border border-nb-border">
          <summary className="cursor-pointer rounded-md px-2 py-1 text-xs text-nb-muted hover:text-nb-fg">
            {t('activity.steps', { count: rows.length })}
          </summary>
          <div className="h-32 overflow-y-auto overscroll-contain border-t border-nb-border px-2 py-1">
            <StepList rows={rows} />
          </div>
        </details>
      )}
      {settled && answer ? (
        <div className="-ml-1 flex items-center gap-0.5">
          <CopyButton text={answer} />
          <Time at={item.at} now={now} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * A notice is stored in English, as the worker wrote it; one that has a `notice.*` string in the catalogue is shown in
 * the panel's language.
 */
function noticeText(text: string): string {
  const key = NOTICE_KEYS.find(k => en[k] === text);
  return key ? t(key) : text;
}

const NOTICE_KEYS = (Object.keys(en) as MessageKey[]).filter(k => k.startsWith('notice.'));

/**
 * A file the agent saved: its name, Open and Show in folder. The two buttons need Chrome's downloads permissions; while
 * either is not allowed they are not shown, and they never ask for it.
 */
function SavedFile({ name, downloadId, bytes }: { name: string; downloadId: number; bytes: number }) {
  const granted = useGrantedPermissions();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-nb-border bg-nb-bg px-2.5 py-1.5 text-xs shadow-sm">
      <FileIcon size={14} className="text-nb-link" />
      <span>{t('download.saved', { name })}</span>
      <span className="text-nb-muted">{bytes.toLocaleString()} B</span>
      {granted?.['downloads.open'] && granted.downloads ? (
        <>
          <button type="button" className={action} onClick={() => void chrome.downloads.open(downloadId)}>
            {t('download.open')}
          </button>
          <button type="button" className={action} onClick={() => chrome.downloads.show(downloadId)}>
            {t('download.show')}
          </button>
        </>
      ) : null}
    </div>
  );
}

function UserMessage({
  id,
  text,
  skill,
  attachments,
  quotes,
  at,
  now,
  actions,
}: {
  id: string;
  text: string;
  /** The skill this message runs: shown as a chip with its name, not its instructions. */
  skill?: string;
  attachments?: AttachmentRef[];
  quotes?: Array<{ text: string; url: string; title: string }>;
  at: string;
  now: number;
  actions?: MessageActions;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(text);
  if (editing) {
    return (
      <form
        className="ml-8 flex flex-col gap-1"
        onSubmit={e => {
          e.preventDefault();
          setEditing(false);
          if (value.trim() && value !== text) actions?.edit(id, value);
        }}>
        <textarea
          aria-label={t('msg.edit')}
          value={value}
          onChange={e => setValue(e.target.value)}
          rows={3}
          className="rounded-2xl border border-nb-border bg-nb-bg px-3.5 py-2 text-[0.9375rem] focus:border-nb-accent focus:outline-none focus:ring-2 focus:ring-nb-accent/25"
        />
        <div className="flex justify-end gap-1">
          <button type="button" className={action} onClick={() => setEditing(false)}>
            {t('common.cancel')}
          </button>
          <button type="submit" className={`${action} font-medium`}>
            {t('composer.send')}
          </button>
        </div>
      </form>
    );
  }
  return (
    <div className="group relative ml-8 flex flex-col items-end">
      <div
        className="flex max-w-full flex-col gap-1 whitespace-pre-wrap break-words rounded-2xl bg-orange-300 px-3.5 py-2 text-[0.9375rem] leading-normal text-orange-950 dark:bg-orange-400 [&_[data-role=chips]]:text-nb-fg"
        data-role="user">
        {(quotes ?? []).map((q, i) => (
          <blockquote key={i} className="border-l-2 border-orange-950/40 pl-2 text-xs">
            <span className="line-clamp-3 italic">“{q.text}”</span>
            <span className="block truncate text-orange-950/80">{q.title || q.url}</span>
          </blockquote>
        ))}
        {skill ? (
          <span className="mb-0.5 inline-flex w-fit max-w-full items-center truncate rounded-full border border-nb-border bg-nb-bg px-2 py-0.5 font-mono text-xs text-nb-link">
            /{skill}
          </span>
        ) : null}
        {skill ? text || null : text}
        <AttachmentChips files={(attachments ?? []).map(ref => ({ ref }))} />
      </div>
      {/* Over the gap below the message, shown on hover or while a button in it has focus; the buttons stay in place
          for the keyboard. */}
      <div className="absolute right-0 top-full z-10 flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <Time at={at} now={now} />
        <CopyButton text={text} />
        {actions?.idle ? (
          <>
            <button
              type="button"
              aria-label={t('msg.edit')}
              title={t('msg.edit')}
              className={iconAction}
              onClick={() => {
                setValue(text);
                setEditing(true);
              }}>
              <PencilIcon size={14} />
            </button>
            <button
              type="button"
              aria-label={t('msg.restart')}
              title={t('msg.restart')}
              className={iconAction}
              onClick={() => actions.restart(id)}>
              <RestartIcon size={14} />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
