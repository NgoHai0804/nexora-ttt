// Kit: the buttons shared by the panel and the settings page. Variants, tokens and focus live here, so a screen only
// picks a variant and never re-invents colour, corner or ring.
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-nb-accent font-medium text-white shadow-sm hover:bg-nb-accent-strong disabled:opacity-50 disabled:hover:bg-nb-accent',
  secondary:
    'border border-nb-border bg-nb-bg shadow-sm hover:border-nb-accent/40 hover:bg-nb-surface disabled:opacity-50',
  ghost: 'hover:bg-nb-surface disabled:opacity-50',
  danger:
    'border border-red-300 bg-nb-bg text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950',
};

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type="button"
      className={`rounded-lg px-3.5 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nb-accent ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

/**
 * A square button with only an icon. The label is for assistive technology and the tooltip comes from `title` when it
 * says more than the label; the icon's own `svg` is hidden from readers.
 */
export function IconButton({
  label,
  title,
  disabled,
  onClick,
  children,
  className = '',
}: {
  label: string;
  /** The tooltip, when it says more than the label. */
  title?: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={title ?? label}
      aria-label={label}
      disabled={disabled}
      className={`flex size-7 items-center justify-center rounded-lg text-nb-muted transition-colors hover:bg-nb-surface hover:text-nb-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-nb-muted ${className}`}
      onClick={onClick}>
      {children}
    </button>
  );
}
