import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

interface FacetOption {
  name: string;
  count: number;
}

interface FilterComboboxProps {
  id: string;
  label: string;
  listboxLabel: string;
  clearLabel: string;
  placeholder: string;
  value: string;
  options: FacetOption[];
  commitExactOrFirstOnEnter?: boolean;
  onSelect: (name: string) => void;
}

export function FilterCombobox({
  id,
  label,
  listboxLabel,
  clearLabel,
  placeholder,
  value,
  options,
  commitExactOrFirstOnEnter = false,
  onSelect,
}: FilterComboboxProps) {
  const [input, setInput] = useState(value);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setInput(value);
  }, [value]);

  const filtered = useMemo(() => {
    const q = input.trim().toLowerCase();
    if (!q) return options.slice(0, 30);
    return options.filter((opt) => opt.name.toLowerCase().includes(q)).slice(0, 30);
  }, [options, input]);

  return (
    <div className="relative">
      <label
        htmlFor={id}
        className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"
      >
        {label}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          type="text"
          value={input}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            const val = e.target.value;
            setInput(val);
            setOpen(true);
            if (!val.trim() && value) {
              onSelect('');
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (commitExactOrFirstOnEnter && filtered.length > 0) {
                e.preventDefault();
                const exact =
                  filtered.find(
                    (b) => b.name.toLowerCase() === input.trim().toLowerCase()
                  ) || filtered[0];
                setInput(exact.name);
                onSelect(exact.name);
                setOpen(false);
              } else if (!commitExactOrFirstOnEnter) {
                e.preventDefault();
                onSelect(input.trim());
                setOpen(false);
              }
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          className="lg-input h-10 w-full px-3 pr-8 text-xs placeholder:text-[var(--text-muted)]"
        />
        {(input || value) && (
          <button
            type="button"
            aria-label={clearLabel}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setInput('');
              onSelect('');
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && filtered.length > 0 && (
        <ul
          role="listbox"
          aria-label={listboxLabel}
          className="lg-panel absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-[8px] py-1"
        >
          {filtered.map((item) => (
            <li key={item.name}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setInput(item.name);
                  onSelect(item.name);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-[var(--bg-surface)] ${
                  value.toLowerCase() === item.name.toLowerCase()
                    ? 'bg-[var(--bg-surface)] font-semibold text-[var(--accent-primary)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                <span className="truncate">{item.name}</span>
                <span className="ml-2 shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  {item.count.toLocaleString()}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
