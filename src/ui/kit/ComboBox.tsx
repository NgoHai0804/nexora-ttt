// Kit: a combo box that picks a value from a list or takes one typed freely. Typing filters the list; a value the list
// does not hold is still accepted. The input is `role="combobox"`; the list is `role="listbox"` of `role="option"`s. The
// arrow keys move the active option, Enter takes it, Escape closes, Tab leaves, and a pointer outside closes it.
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronIcon } from '../icons';

export function ComboBox({
  label,
  value,
  options,
  onChange,
  onEnter,
  placeholder,
  disabled = false,
  inputClassName = '',
  listClassName = '',
  'aria-describedby': describedBy,
}: {
  /** The input's name: its `aria-label`. */
  label: string;
  value: string;
  /** The values offered; the button's text is the value. */
  options: string[];
  /** Called on every change, typed or picked. */
  onChange: (value: string) => void;
  /** Enter with no active option, such as saving the typed model. */
  onEnter?: () => void;
  placeholder?: string;
  disabled?: boolean;
  inputClassName?: string;
  listClassName?: string;
  'aria-describedby'?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const query = value.trim().toLowerCase();
  const filtered = query ? options.filter(o => o.toLowerCase().includes(query)) : options;

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
    setActive(-1);
    input.current?.focus();
  };

  return (
    <div ref={root} className="relative min-w-0">
      <div className="relative flex items-center">
        <input
          ref={input}
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={open ? `${id}-list` : undefined}
          aria-activedescendant={open && active >= 0 ? `${id}-option-${active}` : undefined}
          aria-autocomplete="list"
          aria-describedby={describedBy}
          autoComplete="off"
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          className={inputClassName}
          onChange={e => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={e => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (!open) return setOpen(true);
              if (!filtered.length) return;
              const last = filtered.length - 1;
              // Wraps at both ends, like the Dropdown: ArrowUp from nothing lands on the last option.
              setActive(current => {
                const from = current < 0 ? (e.key === 'ArrowDown' ? -1 : last + 1) : current;
                return (from + (e.key === 'ArrowDown' ? 1 : -1) + filtered.length) % filtered.length;
              });
            } else if (e.key === 'Enter') {
              if (open && active >= 0 && filtered[active] !== undefined) {
                e.preventDefault();
                pick(filtered[active]);
                return;
              }
              onEnter?.();
            } else if (e.key === 'Escape') {
              if (open) {
                e.stopPropagation();
                setOpen(false);
              }
            } else if (e.key === 'Tab') {
              setOpen(false);
            }
          }}
        />
        <ChevronIcon size={14} className="pointer-events-none absolute right-2.5 text-nb-muted" />
      </div>
      {open && filtered.length ? (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className={`absolute left-0 top-full z-10 mt-1 flex max-h-60 w-full min-w-48 flex-col overflow-y-auto rounded-xl border border-nb-border bg-nb-bg p-1 text-sm shadow-pop ${listClassName}`}>
          {filtered.map((option, i) => (
            // The input keeps focus and handles the keys (aria-activedescendant); a click picks too.
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <li
              key={option}
              id={`${id}-option-${i}`}
              role="option"
              aria-selected={i === active}
              className={`cursor-pointer rounded-lg px-3 py-1.5 ${i === active ? 'bg-nb-surface' : ''}`}
              // Keeps the input's focus so a click selects before the field blurs.
              onMouseDown={e => e.preventDefault()}
              onClick={() => pick(option)}>
              {option}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
