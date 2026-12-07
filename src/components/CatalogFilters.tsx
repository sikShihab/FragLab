import { Plus, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { FL_EASE } from '../lib/environments';
import type { CatalogCategory, CatalogFacets, CatalogQueryFilters } from '../types/fragrance';

interface CatalogFiltersProps {
  filters: CatalogQueryFilters;
  facets: CatalogFacets;
  onChange: (patch: Partial<CatalogQueryFilters>) => void;
  onReset: () => void;
}

const CATEGORY_TABS: { value: CatalogCategory; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'trending', label: 'Trending' },
  { value: 'popular', label: 'Popular' },
  { value: 'og', label: 'OGs' },
  { value: 'dupe', label: 'Dupes' },
  { value: 'niche', label: 'Niche' },
  { value: 'designer', label: 'Designer' },
];

const GENDER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'unisex', label: 'Unisex' },
  { value: 'women', label: 'Women' },
  { value: 'men', label: 'Men' },
];

const FAMILY_OPTIONS = [
  { value: '', label: 'All Families' },
  { value: 'woody', label: 'Woody' },
  { value: 'amber', label: 'Amber & Resin' },
  { value: 'citrus', label: 'Citrus' },
  { value: 'floral', label: 'Floral' },
  { value: 'oud', label: 'Oud' },
  { value: 'fresh', label: 'Fresh' },
  { value: 'vanilla', label: 'Vanilla' },
  { value: 'warm spicy', label: 'Warm Spicy' },
  { value: 'aromatic', label: 'Aromatic' },
  { value: 'musky', label: 'Musky' },
];

const CONCENTRATION_PRESETS = [
  { value: '', label: 'Any Strength' },
  { value: 'Extrait', label: 'Extrait de Parfum' },
  { value: 'Eau de Parfum', label: 'Eau de Parfum' },
  { value: 'Eau de Toilette', label: 'Eau de Toilette' },
  { value: 'Cologne', label: 'Eau de Cologne' },
];

const SEASON_PRESETS = [
  { value: '', label: 'All Seasons', notes: [] as string[] },
  { value: 'humid', label: 'Warm & Humid', notes: ['Bergamot'] },
  { value: 'spring', label: 'Mild Spring', notes: ['Jasmine'] },
  { value: 'autumn', label: 'Crisp Autumn', notes: ['Cedar'] },
  { value: 'winter', label: 'Cold Winter', notes: ['Amber'] },
];

const VOTE_OPTIONS = [
  { value: '', label: 'All' },
  { value: '10', label: '10+' },
  { value: '100', label: '100+' },
  { value: '500', label: '500+' },
  { value: '1000', label: '1,000+' },
];

const QUICK_NOTES = ['Musk', 'Vanilla', 'Jasmine', 'Bergamot', 'Amber', 'Sandalwood', 'Rose'];

export function CatalogFilters({
  filters,
  facets,
  onChange,
  onReset,
}: CatalogFiltersProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [brandInput, setBrandInput] = useState(filters.brand);
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);

  const [perfumerInput, setPerfumerInput] = useState(filters.perfumer);
  const [perfumerMenuOpen, setPerfumerMenuOpen] = useState(false);

  const [noteInput, setNoteInput] = useState('');
  const [noteMenuOpen, setNoteMenuOpen] = useState(false);

  useEffect(() => {
    setBrandInput(filters.brand);
  }, [filters.brand]);

  useEffect(() => {
    setPerfumerInput(filters.perfumer);
  }, [filters.perfumer]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const activeNotes = useMemo(() => {
    const merged = [...filters.notes];
    if (filters.note && !merged.some((n) => n.toLowerCase() === filters.note.toLowerCase())) {
      merged.push(filters.note);
    }
    return merged;
  }, [filters.notes, filters.note]);

  const currentConcentration = useMemo(() => {
    const qLower = filters.q.trim().toLowerCase();
    const matched = CONCENTRATION_PRESETS.find((c) => c.value && c.value.toLowerCase() === qLower);
    return matched ? matched.value : '';
  }, [filters.q]);

  const currentSeason = useMemo(() => {
    const found = SEASON_PRESETS.find(
      (s) =>
        s.notes.length > 0 &&
        s.notes.every((n) => activeNotes.some((an) => an.toLowerCase() === n.toLowerCase()))
    );
    return found ? found.value : '';
  }, [activeNotes]);

  const filteredBrands = useMemo(() => {
    const q = brandInput.trim().toLowerCase();
    if (!q) return facets.brands.slice(0, 30);
    return facets.brands.filter((b) => b.name.toLowerCase().includes(q)).slice(0, 30);
  }, [facets.brands, brandInput]);

  const filteredPerfumers = useMemo(() => {
    const q = perfumerInput.trim().toLowerCase();
    if (!q) return facets.perfumers.slice(0, 30);
    return facets.perfumers.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 30);
  }, [facets.perfumers, perfumerInput]);

  const filteredNotes = useMemo(() => {
    const q = noteInput.trim().toLowerCase();
    const selectedSet = new Set(activeNotes.map((n) => n.toLowerCase()));
    const pool = facets.notes.filter((n) => !selectedSet.has(n.name.toLowerCase()));
    if (!q) return pool.slice(0, 30);
    return pool.filter((n) => n.name.toLowerCase().includes(q)).slice(0, 30);
  }, [facets.notes, noteInput, activeNotes]);

  const addNoteFilter = (rawNote: string) => {
    const clean = rawNote.trim();
    if (!clean) return;
    if (activeNotes.some((n) => n.toLowerCase() === clean.toLowerCase())) {
      setNoteInput('');
      setNoteMenuOpen(false);
      return;
    }
    onChange({ notes: [...activeNotes, clean], note: '', page: 1 });
    setNoteInput('');
    setNoteMenuOpen(false);
  };

  const removeNoteFilter = (targetNote: string) => {
    const next = activeNotes.filter((n) => n.toLowerCase() !== targetNote.toLowerCase());
    onChange({ notes: next, note: '', page: 1 });
  };

  const drawerFilterCount =
    (filters.gender !== 'all' ? 1 : 0) +
    (filters.brand ? 1 : 0) +
    (filters.perfumer ? 1 : 0) +
    (filters.country ? 1 : 0) +
    activeNotes.length +
    (filters.yearMin ? 1 : 0) +
    (filters.yearMax ? 1 : 0) +
    (filters.minRating ? 1 : 0) +
    (filters.minVotes ? 1 : 0) +
    (filters.hasImage ? 1 : 0);

  const totalActiveCount =
    drawerFilterCount +
    (filters.accord ? 1 : 0) +
    (filters.q ? 1 : 0) +
    (filters.category !== 'all' ? 1 : 0);

  const handleConcentrationChange = (val: string) => {
    onChange({ q: val, page: 1 });
  };

  const handleSeasonChange = (seasonKey: string) => {
    const preset = SEASON_PRESETS.find((s) => s.value === seasonKey);
    const otherSeasonNotes = new Set(
      SEASON_PRESETS.flatMap((s) => s.notes.map((n) => n.toLowerCase()))
    );
    const cleaned = activeNotes.filter((n) => !otherSeasonNotes.has(n.toLowerCase()));
    if (!preset || preset.notes.length === 0) {
      onChange({ notes: cleaned, note: '', page: 1 });
      return;
    }
    onChange({ notes: [...cleaned, ...preset.notes], note: '', page: 1 });
  };

  return (
    <section aria-label="Archive search and filters" className="mb-8 space-y-3">
      {/* Category Segment Bar: All · Trending · Popular · OGs · Dupes · Niche · Designer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Fragrance category"
          className="lg-pill-track no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto p-1"
        >
          {CATEGORY_TABS.map((tab) => {
            const active = filters.category === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  const nextSort =
                    tab.value === 'trending'
                      ? 'trending'
                      : tab.value === 'popular'
                      ? 'rating_count_desc'
                      : filters.sort;
                  onChange({ category: tab.value, sort: nextSort, page: 1 });
                }}
                className={`lg-pill shrink-0 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                  active
                    ? 'lg-pill-active text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontal Filter Bar */}
      <div className="flex flex-col gap-2.5 rounded-2xl bg-[var(--bg-surface)]/75 p-2.5 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="catalog-search-input" className="sr-only">
            Search archive
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            id="catalog-search-input"
            type="search"
            value={filters.q}
            onChange={(e) => onChange({ q: e.target.value, page: 1 })}
            placeholder="Search bottle, house, nose, or note…"
            className="lg-input h-10 w-full pl-10 pr-3 text-xs placeholder:text-[var(--text-muted)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <label htmlFor="catalog-sort-select" className="sr-only">
            Sort by
          </label>
          <select
            id="catalog-sort-select"
            value={filters.sort}
            onChange={(e) =>
              onChange({ sort: e.target.value as CatalogQueryFilters['sort'], page: 1 })
            }
            className="lg-input h-10 px-3 text-xs"
          >
            <option value="trending">Sort: Trending</option>
            <option value="rating_count_desc">Sort: Most Popular</option>
            <option value="rating_desc">Sort: Top Rated</option>
            <option value="year_desc">Sort: Newest</option>
            <option value="year_asc">Sort: Vintage</option>
            <option value="name_asc">Sort: A–Z</option>
          </select>

          <label htmlFor="catalog-family-select" className="sr-only">
            Olfactory Family
          </label>
          <select
            id="catalog-family-select"
            value={filters.accord}
            onChange={(e) => onChange({ accord: e.target.value, page: 1 })}
            className="lg-input h-10 px-3 text-xs"
          >
            {FAMILY_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <label htmlFor="catalog-concentration-select" className="sr-only">
            Concentration
          </label>
          <select
            id="catalog-concentration-select"
            value={currentConcentration}
            onChange={(e) => handleConcentrationChange(e.target.value)}
            className="lg-input h-10 px-3 text-xs"
          >
            {CONCENTRATION_PRESETS.map((opt) => (
              <option key={opt.value || 'any'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <label htmlFor="catalog-season-select" className="sr-only">
            Season
          </label>
          <select
            id="catalog-season-select"
            value={currentSeason}
            onChange={(e) => handleSeasonChange(e.target.value)}
            className="lg-input h-10 px-3 text-xs"
          >
            {SEASON_PRESETS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
            className={`col-span-2 inline-flex h-10 items-center justify-center gap-2 px-4 text-xs font-medium whitespace-nowrap sm:col-span-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
              drawerFilterCount > 0
                ? 'lg-btn-primary'
                : 'lg-btn'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Filters
              {drawerFilterCount > 0 && (
                <span className="ml-1 font-mono-tabular">({drawerFilterCount})</span>
              )}
            </span>
          </button>
        </div>
      </div>

      {/* Interactive Active Filter Pills */}
      {totalActiveCount > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="mr-1 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Active
          </span>

          {filters.category !== 'all' && (
            <button
              type="button"
              onClick={() => onChange({ category: 'all', page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 capitalize text-[var(--text-primary)]"
            >
              <span>{filters.category === 'og' ? 'OGs' : filters.category}</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          {filters.q && (
            <button
              type="button"
              onClick={() => onChange({ q: '', page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
            >
              <span>“{filters.q}”</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          {filters.gender !== 'all' && (
            <button
              type="button"
              onClick={() => onChange({ gender: 'all', page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 capitalize text-[var(--text-primary)]"
            >
              <span>{filters.gender}</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          {filters.brand && (
            <button
              type="button"
              onClick={() => onChange({ brand: '', page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
            >
              <span>House: {filters.brand}</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          {filters.perfumer && (
            <button
              type="button"
              onClick={() => onChange({ perfumer: '', page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
            >
              <span>Nose: {filters.perfumer}</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          {filters.country && (
            <button
              type="button"
              onClick={() => onChange({ country: '', page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
            >
              <span>{filters.country}</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          {filters.accord && (
            <button
              type="button"
              onClick={() => onChange({ accord: '', page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 capitalize text-[var(--text-primary)]"
            >
              <span>Family: {filters.accord}</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          {activeNotes.map((noteName) => (
            <button
              key={noteName}
              type="button"
              onClick={() => removeNoteFilter(noteName)}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
            >
              <span>Note: {noteName}</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          ))}

          {filters.minVotes && (
            <button
              type="button"
              onClick={() => onChange({ minVotes: '', page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 font-mono-tabular text-[var(--text-primary)]"
            >
              <span>{Number(filters.minVotes).toLocaleString()}+ votes</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          {filters.minRating && (
            <button
              type="button"
              onClick={() => onChange({ minRating: '', page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 font-mono-tabular text-[var(--text-primary)]"
            >
              <span>{filters.minRating}+ rating</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          {(filters.yearMin || filters.yearMax) && (
            <button
              type="button"
              onClick={() => onChange({ yearMin: '', yearMax: '', page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 font-mono-tabular text-[var(--text-primary)]"
            >
              <span>
                {filters.yearMin || '…'}–{filters.yearMax || '…'}
              </span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          {filters.hasImage && (
            <button
              type="button"
              onClick={() => onChange({ hasImage: false, page: 1 })}
              className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
            >
              <span>With imagery</span>
              <X className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="lg-btn ml-auto inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-[var(--text-secondary)]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Clear all</span>
          </button>
        </div>
      )}

      {/* Slide-Over Liquid Glass Filter Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex justify-end bg-[var(--backdrop-scrim)] backdrop-blur-[6px]"
            onClick={() => setDrawerOpen(false)}
          >
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Refine archive filters"
              initial={{ x: 36, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 28, opacity: 0 }}
              transition={{ duration: 0.22, ease: FL_EASE }}
              className="lg-panel flex h-full w-full max-w-md flex-col rounded-l-2xl border-y-0 border-r-0 text-[var(--text-primary)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-6 py-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                    Archive Filters
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                    Refine Selection
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close filters drawer"
                  className="lg-btn inline-flex h-9 w-9 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
                {/* Release Index Shortcut */}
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

                {/* Audience */}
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

                {/* House / Designer */}
                <div className="relative">
                  <label
                    htmlFor="filter-brand-search"
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"
                  >
                    House / Designer ({facets.brands.length.toLocaleString()})
                  </label>
                  <div className="relative mt-2">
                    <input
                      id="filter-brand-search"
                      type="text"
                      value={brandInput}
                      placeholder="e.g. Guerlain, Diptyque, Amouage..."
                      onFocus={() => setBrandMenuOpen(true)}
                      onBlur={() => setBrandMenuOpen(false)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBrandInput(val);
                        setBrandMenuOpen(true);
                        if (!val.trim() && filters.brand) {
                          onChange({ brand: '', page: 1 });
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && filteredBrands.length > 0) {
                          e.preventDefault();
                          const exact =
                            filteredBrands.find(
                              (b) => b.name.toLowerCase() === brandInput.trim().toLowerCase()
                            ) || filteredBrands[0];
                          setBrandInput(exact.name);
                          onChange({ brand: exact.name, page: 1 });
                          setBrandMenuOpen(false);
                        } else if (e.key === 'Escape') {
                          setBrandMenuOpen(false);
                        }
                      }}
                      className="lg-input h-10 w-full px-3 pr-8 text-xs placeholder:text-[var(--text-muted)]"
                    />
                    {(brandInput || filters.brand) && (
                      <button
                        type="button"
                        aria-label="Clear house filter"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setBrandInput('');
                          onChange({ brand: '', page: 1 });
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {brandMenuOpen && filteredBrands.length > 0 && (
                    <ul
                      role="listbox"
                      aria-label="Matching houses"
                      className="lg-panel absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl py-1"
                    >
                      {filteredBrands.map((b) => (
                        <li key={b.name}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setBrandInput(b.name);
                              onChange({ brand: b.name, page: 1 });
                              setBrandMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-[var(--bg-surface)] ${
                              filters.brand.toLowerCase() === b.name.toLowerCase()
                                ? 'bg-[var(--bg-surface)] font-semibold text-[var(--accent-primary)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            <span className="truncate">{b.name}</span>
                            <span className="ml-2 shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                              {b.count.toLocaleString()}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Perfumer */}
                <div className="relative">
                  <label
                    htmlFor="filter-perfumer-search"
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]"
                  >
                    Perfumer (Nose)
                  </label>
                  <div className="relative mt-2">
                    <input
                      id="filter-perfumer-search"
                      type="text"
                      value={perfumerInput}
                      placeholder="e.g. Jean-Claude Ellena, Dominique Ropion..."
                      onFocus={() => setPerfumerMenuOpen(true)}
                      onBlur={() => setPerfumerMenuOpen(false)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPerfumerInput(val);
                        setPerfumerMenuOpen(true);
                        if (!val.trim() && filters.perfumer) {
                          onChange({ perfumer: '', page: 1 });
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          onChange({ perfumer: perfumerInput.trim(), page: 1 });
                          setPerfumerMenuOpen(false);
                        } else if (e.key === 'Escape') {
                          setPerfumerMenuOpen(false);
                        }
                      }}
                      className="lg-input h-10 w-full px-3 pr-8 text-xs placeholder:text-[var(--text-muted)]"
                    />
                    {(perfumerInput || filters.perfumer) && (
                      <button
                        type="button"
                        aria-label="Clear perfumer filter"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setPerfumerInput('');
                          onChange({ perfumer: '', page: 1 });
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {perfumerMenuOpen && filteredPerfumers.length > 0 && (
                    <ul
                      role="listbox"
                      aria-label="Matching perfumers"
                      className="lg-panel absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl py-1"
                    >
                      {filteredPerfumers.map((p) => (
                        <li key={p.name}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setPerfumerInput(p.name);
                              onChange({ perfumer: p.name, page: 1 });
                              setPerfumerMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-[var(--bg-surface)] ${
                              filters.perfumer.toLowerCase() === p.name.toLowerCase()
                                ? 'bg-[var(--bg-surface)] font-semibold text-[var(--accent-primary)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            <span className="truncate">{p.name}</span>
                            <span className="ml-2 shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                              {p.count.toLocaleString()}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Multi-note ingredient search */}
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
                          addNoteFilter(noteInput);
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
                      onClick={() => addNoteFilter(noteInput)}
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
                      className="lg-panel absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl py-1"
                    >
                      {filteredNotes.map((n) => (
                        <li key={n.name}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => addNoteFilter(n.name)}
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
                          onClick={() => addNoteFilter(qn)}
                          className="lg-pill lg-pill-idle px-2.5 py-1 text-[11px] font-medium"
                        >
                          +{qn}
                        </button>
                      ))}
                  </div>
                </div>

                {/* Country & Minimum Rating */}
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

                {/* Minimum Votes */}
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

                {/* Release Year Bounds */}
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
                      placeholder={facets.yearRange.min ? String(facets.yearRange.min) : '1920'}
                      value={filters.yearMin}
                      onChange={(e) => onChange({ yearMin: e.target.value, page: 1 })}
                      className="lg-input mt-2 h-10 w-full px-3 font-mono-tabular text-xs"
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
                      placeholder={facets.yearRange.max ? String(facets.yearRange.max) : '2026'}
                      value={filters.yearMax}
                      onChange={(e) => onChange({ yearMax: e.target.value, page: 1 })}
                      className="lg-input mt-2 h-10 w-full px-3 font-mono-tabular text-xs"
                    />
                  </div>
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

              <div className="flex items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/75 px-6 py-4">
                <button
                  type="button"
                  onClick={onReset}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Reset all filters
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="lg-btn-primary px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.12em]"
                >
                  Apply Filters
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
