// Kit: an empty state, for a list with nothing in it yet: a mark, a title, a line and an optional action.
import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-nb-border px-6 py-8 text-center">
      {icon ? <div className="text-nb-accent">{icon}</div> : null}
      <p className="text-sm font-medium text-nb-fg">{title}</p>
      {description ? <p className="max-w-sm text-sm leading-relaxed text-nb-muted">{description}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
