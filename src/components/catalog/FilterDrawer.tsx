import { Plus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { FL_EASE } from '../../lib/environments';
import type { CatalogFacets, CatalogQueryFilters } from '../../types/fragrance';
import { FilterCombobox } from './FilterCombobox';
import {
  CONCENTRATION_PRESETS,
  GENDER_OPTIONS,
  QUICK_NOTES,
  SEASON_PRESETS,
  VOTE_OPTIONS,
} from './filterConstants';

interface FilterDrawerProps {
  open: boolean;
  filters: CatalogQueryFilters;
  facets: CatalogFacets;
  activeNotes: string[];
  currentConcentration?: string;
  currentSeason?: string;
  onSelectSeason?: (seasonKey: string) => void;
  onClose: () => void;
  onChange: (patch: Partial<CatalogQueryFilters>) => void;
  onAddNote: (note: string) => void;
  onReset: () => void;
}

export function FilterDrawer({
  open,
  filters,
  facets,
  activeNotes,
  currentConcentration = '',
  currentSeason = '',
  onSelectSeason,
  onClose,
  onChange,
  onAddNote,
  onReset,
}: FilterDrawerProps) {
  const [noteInput, setNoteInput] = useState('');
  const [noteMenuOpen, setNoteMenuOpen] = useState(false);

  const minYearNum = filters.yearMin ? Number.parseInt(filters.yearMin, 10) : null;
  const maxYearNum = filters.yearMax ? Number.parseInt(filters.yearMax, 10) : null;
  const yearRangeError =
    minYearNum !== null &&
    maxYearNum !== null &&
    Number.isFinite(minYearNum) &&
    Number.isFinite(maxYearNum) &&
    minYearNum > maxYearNum
      ? 'Start year cannot exceed end year.'
      : null;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredNotes = useMemo(() => {
    const q = noteInput.trim().toLowerCase();
    const selectedSet = new Set(activeNotes.map((n) => n.toLowerCase()));
    const pool = facets.notes.filter((n) => !selectedSet.has(n.name.toLowerCase()));
    if (!q) return pool.slice(0, 30);
    return pool.filter((n) => n.name.toLowerCase().includes(q)).slice(0, 30);
  }, [facets.notes, noteInput, activeNotes]);

  const commitNote = (rawNote: string) => {
    onAddNote(rawNote);
    setNoteInput('');
    setNoteMenuOpen(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/80"
          onClick={onClose}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Refine archive filters"
            initial={{ x: 36, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 28, opacity: 0 }}
            transition={{ duration: 0.2, ease: FL_EASE }}
            className="lg-panel flex h-full w-full max-w-md flex-col rounded-l-[8px] rounded-r-none border-y-0 border-r-0 text-black"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-4 border-black bg-[#CCFF00] px-4 py-3.5 sm:px-6 sm:py-4">
              <div>
                <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-black">
                  Archive Filters
                </p>
                <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                  Refine Selection
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close filters drawer"
                className="lg-btn inline-flex h-10 w-10 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Edition Window
                </span>
                <button
                  type="button"
                  aria-pressed={filters.yearMin === '2025'}
                  onClick={() => {
                    const active = filters.yearMin === '2025';
                    onChange({
                      yearMin: active ? '' : '2025',
                      sort: active ? 'rating_count_desc' : 'year_desc',
                      page: 1,
                    });
                  }}
                  className={`mt-2 w-full px-4 py-2.5 text-left text-xs font-medium ${
                    filters.yearMin === '2025' ? 'lg-btn-primary' : 'lg-btn'
                  }`}
                >
                  2025–2026 Releases Only
                </button>
              </div>

              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Target Audience
                </span>
                <div className="lg-pill-track mt-2 grid grid-cols-4 p-1">
                  {GENDER_OPTIONS.map((opt) => {
                    const active = filters.gender === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChange({ gender: opt.value, page: 1 })}
                        className={`lg-pill min-h-[34px] text-xs font-medium ${
                          active
                            ? 'lg-pill-active'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <FilterCombobox
                id="filter-brand-search"
                label={`House / Designer (${facets.brands.length.toLocaleString()})`}
                listboxLabel="Matching houses"
                clearLabel="Clear house filter"
                placeholder="e.g. Guerlain, Diptyque, Amouage..."
                value={filters.brand}
                options={facets.brands}
                commitExactOrFirstOnEnter
                onSelect={(name) => onChange({ brand: name, page: 1 })}
              />

              <FilterCombobox
                id="filter-perfumer-search"
                label="Perfumer (Nose)"
                listboxLabel="Matching perfumers"
                clearLabel="Clear perfumer filter"
                placeholder="e.g. Jean-Claude Ellena, Dominique Ropion..."
                value={filters.perfumer}
                options={facets.perfumers}
                onSelect={(name) => onChange({ perfumer: name, page: 1 })}
              />

              <div className="relative">
                <label
                  htmlFor="filter-note-search"
                  className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"
                >
                  Notes / Ingredients
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="filter-note-search"
                    type="text"
                    value={noteInput}
                    placeholder="Add note (e.g. Vetiver, Iris)..."
                    onFocus={() => setNoteMenuOpen(true)}
                    onBlur={() => setNoteMenuOpen(false)}
                    onChange={(e) => {
                      setNoteInput(e.target.value);
                      setNoteMenuOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && noteInput.trim()) {
                        e.preventDefault();
                        commitNote(noteInput);
                      } else if (e.key === 'Escape') {
                        setNoteMenuOpen(false);
                      }
                    }}
                    className="lg-input h-10 min-w-0 flex-1 px-3 text-xs placeholder:text-[var(--text-muted)]"
                  />
                  <button
                    type="button"
                    disabled={!noteInput.trim()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => commitNote(noteInput)}
                    aria-label="Add note filter"
                    className="lg-btn inline-flex h-10 w-10 shrink-0 items-center justify-center disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {noteMenuOpen && filteredNotes.length > 0 && (
                  <ul
                    role="listbox"
                    aria-label="Matching olfactory notes"
                    className="lg-panel absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-[8px] py-1"
                  >
                    {filteredNotes.map((n) => (
                      <li key={n.name}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => commitNote(n.name)}
                          className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                        >
                          <span className="truncate">{n.name}</span>
                          <span className="ml-2 shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            {n.count.toLocaleString()}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {QUICK_NOTES.filter(
                    (qn) => !activeNotes.some((an) => an.toLowerCase() === qn.toLowerCase())
                  )
                    .slice(0, 5)
                    .map((qn) => (
                      <button
                        key={qn}
                        type="button"
                        onClick={() => commitNote(qn)}
                        className="lg-pill lg-pill-idle px-2.5 py-1 text-[11px] font-medium"
                      >
                        +{qn}
                      </button>
                    ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="filter-country"
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"
                  >
                    Origin
                  </label>
                  <select
                    id="filter-country"
                    value={filters.country}
                    onChange={(e) => onChange({ country: e.target.value, page: 1 })}
                    className="lg-input mt-2 h-10 w-full px-2.5 text-xs"
                  >
                    <option value="">All countries</option>
                    {facets.countries.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.count.toLocaleString()})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="filter-rating"
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"
                  >
                    Min Rating
                  </label>
                  <select
                    id="filter-rating"
                    value={filters.minRating}
                    onChange={(e) => onChange({ minRating: e.target.value, page: 1 })}
                    className="lg-input mt-2 h-10 w-full px-2.5 text-xs"
                  >
                    <option value="">Any rating</option>
                    <option value="4.5">4.50 and above</option>
                    <option value="4.2">4.20 and above</option>
                    <option value="4.0">4.00 and above</option>
                    <option value="3.5">3.50 and above</option>
                  </select>
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Minimum Reviews
                </span>
                <div className="lg-pill-track mt-2 grid grid-cols-5 p-1">
                  {VOTE_OPTIONS.map((opt) => {
                    const active = filters.minVotes === opt.value;
                    return (
                      <button
                        key={opt.value || 'all'}
                        type="button"
                        onClick={() => onChange({ minVotes: opt.value, page: 1 })}
                        className={`lg-pill min-h-[34px] font-mono-tabular text-[11px] font-medium ${
                          active
                            ? 'lg-pill-active'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:hidden">
                <div>
                  <label
                    htmlFor="drawer-concentration"
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"
                  >
                    Strength
                  </label>
                  <select
                    id="drawer-concentration"
                    value={currentConcentration}
                    onChange={(e) => onChange({ q: e.target.value, page: 1 })}
                    className="lg-input mt-2 h-10 w-full px-2.5 text-xs"
                  >
                    {CONCENTRATION_PRESETS.map((opt) => (
                      <option key={opt.value || 'any'} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="drawer-season"
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"
                  >
                    Season
                  </label>
                  <select
                    id="drawer-season"
                    value={currentSeason}
                    onChange={(e) => onSelectSeason?.(e.target.value)}
                    className="lg-input mt-2 h-10 w-full px-2.5 text-xs"
                  >
                    {SEASON_PRESETS.map((opt) => (
                      <option key={opt.value || 'all'} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="filter-year-min"
                      className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"
                    >
                      From Year
                    </label>
                    <input
                      id="filter-year-min"
                      type="number"
                      min={1700}
                      max={2030}
                      aria-invalid={Boolean(yearRangeError)}
                      aria-describedby={yearRangeError ? 'filter-year-error' : undefined}
                      placeholder={facets.yearRange.min ? String(facets.yearRange.min) : '1920'}
                      value={filters.yearMin}
                      onChange={(e) => onChange({ yearMin: e.target.value, page: 1 })}
                      className={`lg-input mt-2 h-10 w-full px-3 font-mono-tabular text-xs ${
                        yearRangeError ? 'border-red-600' : ''
                      }`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="filter-year-max"
                      className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"
                    >
                      To Year
                    </label>
                    <input
                      id="filter-year-max"
                      type="number"
                      min={1700}
                      max={2030}
                      aria-invalid={Boolean(yearRangeError)}
                      aria-describedby={yearRangeError ? 'filter-year-error' : undefined}
                      placeholder={facets.yearRange.max ? String(facets.yearRange.max) : '2026'}
                      value={filters.yearMax}
                      onChange={(e) => onChange({ yearMax: e.target.value, page: 1 })}
                      className={`lg-input mt-2 h-10 w-full px-3 font-mono-tabular text-xs ${
                        yearRangeError ? 'border-red-600' : ''
                      }`}
                    />
                  </div>
                </div>
                {yearRangeError && (
                  <p
                    id="filter-year-error"
                    role="alert"
                    className="mt-1.5 font-mono-tabular text-[11px] font-bold text-red-600"
                  >
                    {yearRangeError}
                  </p>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={filters.hasImage}
                  onChange={(e) => onChange({ hasImage: e.target.checked, page: 1 })}
                  className="h-4 w-4 rounded border-[var(--border-hairline-strong)] accent-[#8C5A32]"
                />
                <span>Only entries with bottle imagery</span>
              </label>
            </div>

            <div className="flex items-center justify-between gap-3 border-t-4 border-black bg-white px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
              <button
                type="button"
                onClick={onReset}
                className="min-h-[44px] px-2 text-xs font-bold uppercase text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Reset all
              </button>
              <button
                type="button"
                onClick={onClose}
                className="lg-btn-primary min-h-[44px] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.12em]"
              >
                Apply Filters
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
