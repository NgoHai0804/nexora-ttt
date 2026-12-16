// Kit: the surface a screen groups things on. `plain` drops the shadow and grows the padding, for the settings page's
// calm, borderless cards.
import type { ReactNode } from 'react';

export function Card({
  children,
  className = '',
  plain = false,
}: {
  children: ReactNode;
  className?: string;
  plain?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border border-nb-border bg-nb-bg ${plain ? 'p-5 sm:px-8 sm:py-7' : 'p-4 shadow-soft'} ${className}`}>
      {children}
    </div>
  );
}
