// Kit: the form controls shared by the panel and the settings page.
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';

/** A label, its control and an optional hint, stacked. The control is passed in as `children`. */
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    // eslint-disable-next-line jsx-a11y/label-has-associated-control
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-nb-muted">{label}</span>
      {children}
      {hint ? <span className="text-xs text-nb-muted">{hint}</span> : null}
    </label>
  );
}

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-w-0 max-w-full rounded-lg border border-nb-border bg-nb-bg px-2.5 py-1.5 text-sm transition-colors focus:border-nb-accent focus:outline-none focus:ring-2 focus:ring-nb-accent/25 ${className}`}
      {...props}
    />
  );
}

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`max-w-full rounded-lg border border-nb-border bg-nb-bg px-2.5 py-1.5 text-sm transition-colors focus:border-nb-accent focus:outline-none focus:ring-2 focus:ring-nb-accent/25 ${className}`}
      {...props}
    />
  );
}
