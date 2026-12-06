import { Plus, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { FL_EASE } from '../lib/environments';
import type { CatalogFacets, CatalogQueryFilters } from '../types/fragrance';

interface CatalogFiltersProps {
  filters: CatalogQueryFilters;
  facets: CatalogFacets;
  onChange: (patch: Partial<CatalogQueryFilters>) => void;
  onReset: () => void;
}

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
  { value: '', label: 'Any Concentration' },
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
    drawerFilterCount + (filters.accord ? 1 : 0) + (filters.q ? 1 : 0);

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
    <section aria-label="Archive search and filters" className="mb-8">
      {/* Calm Single Horizontal Filter Bar */}
      <div className="flex flex-col gap-2.5 border-y border-[rgba(28,26,23,0.12)] py-3.5 lg:flex-row lg:items-center">
        {/* Search */}
        <div className="relative min-w-0 flex-1">
          <label htmlFor="catalog-search-input" className="sr-only">
            Search archive by bottle, house, perfumer, accord, or note
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E867B]"
            aria-hidden="true"
          />
          <input
            id="catalog-search-input"
            type="search"
            value={filters.q}
            onChange={(e) => onChange({ q: e.target.value, page: 1 })}
            placeholder="Search bottle, house, perfumer, or note..."
            className="h-10 w-full rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] pl-9 pr-3 text-xs text-[#1C1A17] placeholder:text-[#8E867B] focus:border-[#8C5A32] focus:outline-none"
          />
        </div>

        {/* Sort + Family + Concentration + Season + Drawer Toggle */}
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
            className="h-10 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] px-2.5 text-xs text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
          >
            <option value="rating_count_desc">Sort: Most Referenced</option>
            <option value="rating_desc">Sort: Highest Rated</option>
            <option value="year_desc">Sort: Newest</option>
            <option value="year_asc">Sort: Oldest</option>
            <option value="name_asc">Sort: A–Z</option>
          </select>

          <label htmlFor="catalog-family-select" className="sr-only">
            Olfactory Family
          </label>
          <select
            id="catalog-family-select"
            value={filters.accord}
            onChange={(e) => onChange({ accord: e.target.value, page: 1 })}
            className="h-10 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] px-2.5 text-xs text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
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
            className="h-10 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] px-2.5 text-xs text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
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
            className="h-10 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] px-2.5 text-xs text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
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
            className={`col-span-2 inline-flex h-10 items-center justify-center gap-2 rounded-[2px] border px-3.5 text-xs font-medium whitespace-nowrap transition-colors sm:col-span-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5A32] ${
              drawerFilterCount > 0
                ? 'border-[#8C5A32] bg-[#EFECE4] text-[#8C5A32]'
                : 'border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] text-[#1C1A17] hover:border-[#8C5A32]'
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

      {/* Minimal Underlined Active Filter Tags */}
      {totalActiveCount > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
            Active
          </span>

          {filters.q && (
            <button
              type="button"
              onClick={() => onChange({ q: '', page: 1 })}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>“{filters.q}”</span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          )}

          {filters.gender !== 'all' && (
            <button
              type="button"
              onClick={() => onChange({ gender: 'all', page: 1 })}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 capitalize text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>{filters.gender}</span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          )}

          {filters.brand && (
            <button
              type="button"
              onClick={() => onChange({ brand: '', page: 1 })}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>House: {filters.brand}</span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          )}

          {filters.perfumer && (
            <button
              type="button"
              onClick={() => onChange({ perfumer: '', page: 1 })}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>Nose: {filters.perfumer}</span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          )}

          {filters.country && (
            <button
              type="button"
              onClick={() => onChange({ country: '', page: 1 })}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>{filters.country}</span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          )}

          {filters.accord && (
            <button
              type="button"
              onClick={() => onChange({ accord: '', page: 1 })}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 capitalize text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>Family: {filters.accord}</span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          )}

          {activeNotes.map((noteName) => (
            <button
              key={noteName}
              type="button"
              onClick={() => removeNoteFilter(noteName)}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>Note: {noteName}</span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          ))}

          {filters.minVotes && (
            <button
              type="button"
              onClick={() => onChange({ minVotes: '', page: 1 })}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 font-mono-tabular text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>{Number(filters.minVotes).toLocaleString()}+ votes</span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          )}

          {filters.minRating && (
            <button
              type="button"
              onClick={() => onChange({ minRating: '', page: 1 })}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 font-mono-tabular text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>{filters.minRating}+ rating</span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          )}

          {(filters.yearMin || filters.yearMax) && (
            <button
              type="button"
              onClick={() => onChange({ yearMin: '', yearMax: '', page: 1 })}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 font-mono-tabular text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>
                {filters.yearMin || '…'}–{filters.yearMax || '…'}
              </span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          )}

          {filters.hasImage && (
            <button
              type="button"
              onClick={() => onChange({ hasImage: false, page: 1 })}
              className="inline-flex items-center gap-1 border-b border-[#8C5A32] pb-0.5 text-[#1C1A17] hover:text-[#8C5A32]"
            >
              <span>With imagery</span>
              <X className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="ml-auto inline-flex items-center gap-1 text-[#635D54] hover:text-[#8C5A32]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Clear all</span>
          </button>
        </div>
      )}

      {/* Slide-Over Progressive Filter Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex justify-end bg-[#1C1A17]/35 backdrop-blur-[2px]"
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
              className="flex h-full w-full max-w-md flex-col border-l border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] text-[#1C1A17]"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between border-b border-[rgba(28,26,23,0.12)] px-6 py-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C5A32]">
                  Archive Filters
                </p>
                <h2 className="font-display text-2xl font-semibold text-[#1C1A17]">
                  Refine Selection
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters drawer"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] text-[#635D54] hover:border-[#8C5A32] hover:text-[#1C1A17]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
              {/* Release Index Shortcut */}
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E867B]">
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
                  className={`mt-2 w-full rounded-[2px] border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                    filters.yearMin === '2025'
                      ? 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5]'
                      : 'border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] text-[#1C1A17] hover:border-[#8C5A32]'
                  }`}
                >
                  2025–2026 Releases Only
                </button>
              </div>

              {/* Audience */}
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E867B]">
                  Target Audience
                </span>
                <div className="mt-2 grid grid-cols-4 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] p-0.5">
                  {GENDER_OPTIONS.map((opt) => {
                    const active = filters.gender === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChange({ gender: opt.value, page: 1 })}
                        className={`min-h-[34px] rounded-[2px] text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#1C1A17] text-[#FAF8F5]'
                            : 'text-[#635D54] hover:text-[#1C1A17]'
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
                  className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E867B]"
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
                    className="h-10 w-full rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] px-3 pr-8 text-xs text-[#1C1A17] placeholder:text-[#8E867B] focus:border-[#8C5A32] focus:outline-none"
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
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#8E867B] hover:text-[#1C1A17]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {brandMenuOpen && filteredBrands.length > 0 && (
                  <ul
                    role="listbox"
                    aria-label="Matching houses"
                    className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] py-1"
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
                          className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-[#EFECE4] ${
                            filters.brand.toLowerCase() === b.name.toLowerCase()
                              ? 'bg-[#EFECE4] font-semibold text-[#8C5A32]'
                              : 'text-[#1C1A17]'
                          }`}
                        >
                          <span className="truncate">{b.name}</span>
                          <span className="ml-2 shrink-0 font-mono-tabular text-[11px] text-[#8E867B]">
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
                  className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E867B]"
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
                    className="h-10 w-full rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] px-3 pr-8 text-xs text-[#1C1A17] placeholder:text-[#8E867B] focus:border-[#8C5A32] focus:outline-none"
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
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#8E867B] hover:text-[#1C1A17]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {perfumerMenuOpen && filteredPerfumers.length > 0 && (
                  <ul
                    role="listbox"
                    aria-label="Matching perfumers"
                    className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] py-1"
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
                          className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-[#EFECE4] ${
                            filters.perfumer.toLowerCase() === p.name.toLowerCase()
                              ? 'bg-[#EFECE4] font-semibold text-[#8C5A32]'
                              : 'text-[#1C1A17]'
                          }`}
                        >
                          <span className="truncate">{p.name}</span>
                          <span className="ml-2 shrink-0 font-mono-tabular text-[11px] text-[#8E867B]">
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
                  className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E867B]"
                >
                  Notes / Ingredients
                </label>
                <div className="mt-2 flex gap-1.5">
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
                    className="h-10 min-w-0 flex-1 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] px-3 text-xs text-[#1C1A17] placeholder:text-[#8E867B] focus:border-[#8C5A32] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!noteInput.trim()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => addNoteFilter(noteInput)}
                    aria-label="Add note filter"
                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] px-3 text-xs text-[#1C1A17] hover:border-[#8C5A32] disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {noteMenuOpen && filteredNotes.length > 0 && (
                  <ul
                    role="listbox"
                    aria-label="Matching olfactory notes"
                    className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] py-1"
                  >
                    {filteredNotes.map((n) => (
                      <li key={n.name}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => addNoteFilter(n.name)}
                          className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-[#1C1A17] hover:bg-[#EFECE4]"
                        >
                          <span className="truncate">{n.name}</span>
                          <span className="ml-2 shrink-0 font-mono-tabular text-[11px] text-[#8E867B]">
                            {n.count.toLocaleString()}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-2 flex flex-wrap gap-3">
                  {QUICK_NOTES.filter(
                    (qn) => !activeNotes.some((an) => an.toLowerCase() === qn.toLowerCase())
                  )
                    .slice(0, 5)
                    .map((qn) => (
                      <button
                        key={qn}
                        type="button"
                        onClick={() => addNoteFilter(qn)}
                        className="border-b border-[rgba(28,26,23,0.18)] text-[11px] text-[#635D54] hover:border-[#8C5A32] hover:text-[#8C5A32]"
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
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E867B]"
                  >
                    Origin
                  </label>
                  <select
                    id="filter-country"
                    value={filters.country}
                    onChange={(e) => onChange({ country: e.target.value, page: 1 })}
                    className="mt-2 h-10 w-full rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] px-2.5 text-xs text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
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
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E867B]"
                  >
                    Min Rating
                  </label>
                  <select
                    id="filter-rating"
                    value={filters.minRating}
                    onChange={(e) => onChange({ minRating: e.target.value, page: 1 })}
                    className="mt-2 h-10 w-full rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] px-2.5 text-xs text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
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
                <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E867B]">
                  Minimum Reviews
                </span>
                <div className="mt-2 grid grid-cols-5 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] p-0.5">
                  {VOTE_OPTIONS.map((opt) => {
                    const active = filters.minVotes === opt.value;
                    return (
                      <button
                        key={opt.value || 'all'}
                        type="button"
                        onClick={() => onChange({ minVotes: opt.value, page: 1 })}
                        className={`min-h-[34px] rounded-[2px] font-mono-tabular text-[11px] font-medium transition-colors ${
                          active
                            ? 'bg-[#1C1A17] text-[#FAF8F5]'
                            : 'text-[#635D54] hover:text-[#1C1A17]'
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
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E867B]"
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
                    className="mt-2 h-10 w-full rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] px-3 font-mono-tabular text-xs text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="filter-year-max"
                    className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8E867B]"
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
                    className="mt-2 h-10 w-full rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] px-3 font-mono-tabular text-xs text-[#1C1A17] focus:border-[#8C5A32] focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#635D54]">
                <input
                  type="checkbox"
                  checked={filters.hasImage}
                  onChange={(e) => onChange({ hasImage: e.target.checked, page: 1 })}
                  className="h-4 w-4 rounded-[2px] border-[rgba(28,26,23,0.25)] accent-[#8C5A32]"
                />
                <span>Only entries with bottle imagery</span>
              </label>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[rgba(28,26,23,0.12)] bg-[#EFECE4] px-6 py-4">
              <button
                type="button"
                onClick={onReset}
                className="text-xs font-medium text-[#635D54] hover:text-[#1C1A17]"
              >
                Reset all filters
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-[2px] bg-[#8C5A32] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF8F5] hover:bg-[#734826]"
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
