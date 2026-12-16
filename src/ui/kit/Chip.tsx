// Kit: a small rounded label, with an optional leading mark and an optional remove button.
import type { ReactNode } from 'react';
import { CloseIcon } from '@src/ui/icons';

export function Chip({
  children,
  icon,
  onRemove,
  removeLabel,
  title,
  className = '',
}: {
  children: ReactNode;
  icon?: ReactNode;
  onRemove?: () => void;
  /** The accessible name of the remove button. */
  removeLabel?: string;
  title?: string;
  className?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex min-w-0 max-w-full items-center gap-1 rounded-full border border-nb-accent/15 bg-nb-surface px-2 py-0.5 text-xs ${className}`}>
      {icon}
      <span className="min-w-0 truncate">{children}</span>
      {onRemove ? (
        <button
          type="button"
          aria-label={removeLabel}
          className="shrink-0 rounded-full p-0.5 text-nb-muted transition-colors hover:bg-nb-bg hover:text-nb-fg"
          onClick={onRemove}>
          <CloseIcon size={11} />
        </button>
      ) : null}
    </span>
  );
}
