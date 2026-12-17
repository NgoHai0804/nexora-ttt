// Kit: a dropdown that picks one value from a list. It replaces the browser's own select (which places its list itself,
// so it cannot open above its button) and the menus the panel and the settings wrote by hand. The button carries
// `data-label`/`data-value` and `aria-haspopup="menu"`; the list is `role="menu"` of `role="menuitemradio"` items. The
// arrow keys move, Home and End jump, Escape closes and returns the focus to the button, Tab leaves, and a pointer
// outside closes it. The list opens upwards when there is no room below.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CheckIcon, ChevronIcon } from '../icons';

export interface DropdownOption {
  value: string;
  label: ReactNode;
  /** A second line under the label. */
  description?: ReactNode;
}

export function Dropdown({
  label,
  value,
  options,
  onSelect,
  renderButton,
  renderItem,
  footer,
  tabToFooter = false,
  align = 'left',
  direction = 'auto',
  ariaLabel,
  buttonTitle,
  disabled = false,
  buttonClassName = '',
  menuClassName = '',
  'aria-describedby': describedBy,
}: {
  /** The control's name: its `aria-label` and its `data-label` for the checks. */
  label: string;
  value: string;
  options: DropdownOption[];
  onSelect: (value: string) => void;
  /** The button's content; the current label and a chevron by default. */
  renderButton?: (current: DropdownOption | undefined) => ReactNode;
  /** One item's content; the label and a check mark by default. */
  renderItem?: (option: DropdownOption, checked: boolean) => ReactNode;
  /** Content under the list, such as the model menu's effort row. */
  footer?: ReactNode;
  /** Tab from an item goes to the reasoning slider instead of leaving. */
  tabToFooter?: boolean;
  align?: 'left' | 'right';
  /** Where the list opens: `down` and `up` are fixed, `auto` measures the room. */
  direction?: 'auto' | 'up' | 'down';
  /** The button's `aria-label`, when it says more than `label`. */
  ariaLabel?: string;
  /** The button's tooltip. */
  buttonTitle?: string;
  disabled?: boolean;
  buttonClassName?: string;
  menuClassName?: string;
  'aria-describedby'?: string;
}) {
  const [open, setOpen] = useState(false);
  const [measuredAbove, setMeasuredAbove] = useState(false);
  const above = direction === 'auto' ? measuredAbove : direction === 'up';
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const current = options.find(o => o.value === value);

  // Measured before the list is painted: above when it does not fit below and there is more room above.
  useLayoutEffect(() => {
    if (!open || direction !== 'auto' || !button.current || !menu.current) return;
    const box = button.current.getBoundingClientRect();
    const below = window.innerHeight - box.bottom;
    setMeasuredAbove(menu.current.offsetHeight + 8 > below && box.top > below);
  }, [open, direction]);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]')?.focus();
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  return (
    <div ref={root} className="relative min-w-0">
      <button
        ref={button}
        type="button"
        aria-label={ariaLabel ?? label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-describedby={describedBy}
        data-label={label}
        data-value={value}
        title={buttonTitle}
        disabled={disabled}
        className={buttonClassName}
        onClick={() => setOpen(o => !o)}>
        {renderButton ? renderButton(current) : <span className="truncate">{current?.label ?? ''}</span>}
        <ChevronIcon size={14} className={`shrink-0 transition-transform ${open ? '-rotate-90' : 'rotate-90'}`} />
      </button>
      {open ? (
        <div
          ref={menu}
          role="menu"
          aria-label={label}
          tabIndex={-1}
          onKeyDown={e => {
            const target = e.target as HTMLElement;
            if (e.key === 'Escape') {
              e.stopPropagation();
              close();
            } else if (e.key === 'Tab') {
              // From any model, Tab goes on to the reasoning slider; otherwise it leaves the menu.
              if (tabToFooter && !e.shiftKey && target.getAttribute('role') === 'menuitemradio') {
                const slider = e.currentTarget.querySelector<HTMLInputElement>('input[type="range"]');
                if (slider) {
                  e.preventDefault();
                  slider.focus();
                  return;
                }
              }
              if (tabToFooter && e.shiftKey && target.matches('input[type="range"]')) {
                const model = e.currentTarget.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]');
                if (model) {
                  e.preventDefault();
                  model.focus();
                  return;
                }
              }
              setOpen(false);
            } else if (
              (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') &&
              target.getAttribute('role') === 'menuitemradio'
            ) {
              e.preventDefault();
              const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
              const at = items.indexOf(document.activeElement as HTMLElement);
              const last = items.length - 1;
              const next =
                e.key === 'Home'
                  ? 0
                  : e.key === 'End'
                    ? last
                    : (at + (e.key === 'ArrowDown' ? 1 : last)) % items.length;
              items[next]?.focus();
            }
          }}
          className={`absolute z-10 flex flex-col rounded-xl border border-nb-border bg-nb-bg p-1 text-sm shadow-pop ${align === 'right' ? 'right-0' : 'left-0'} ${above ? 'bottom-full mb-1' : 'top-full mt-1'} ${menuClassName}`}>
          {/* A long list scrolls rather than running past the viewport; the footer stays below it. */}
          <div className="flex max-h-60 flex-col overflow-y-auto">
            {options.map(o => {
              const checked = o.value === value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={checked}
                  data-value={o.value}
                  className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-left hover:bg-nb-surface focus-visible:bg-nb-surface focus-visible:outline-none"
                  onClick={() => {
                    if (!checked) onSelect(o.value);
                    close();
                  }}>
                  {renderItem ? (
                    renderItem(o, checked)
                  ) : (
                    <>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate">{o.label}</span>
                        {o.description ? <span className="truncate text-nb-muted">{o.description}</span> : null}
                      </span>
                      <CheckIcon size={16} className={checked ? 'text-nb-accent' : 'invisible'} />
                    </>
                  )}
                </button>
              );
            })}
          </div>
          {footer}
        </div>
      ) : null}
    </div>
  );
}
