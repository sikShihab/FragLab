import { Search, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CatalogFacets, CatalogQueryFilters } from '../types/fragrance';
import { ActiveFilterBar } from './catalog/ActiveFilterBar';
import { FilterDrawer } from './catalog/FilterDrawer';
import {
  CATEGORY_TABS,
  CONCENTRATION_PRESETS,
  FAMILY_OPTIONS,
  SEASON_PRESETS,
} from './catalog/filterConstants';

interface CatalogFiltersProps {
  filters: CatalogQueryFilters;
  facets: CatalogFacets;
  onChange: (patch: Partial<CatalogQueryFilters>) => void;
  onReset: () => void;
}

export function CatalogFilters({
  filters,
  facets,
  onChange,
  onReset,
}: CatalogFiltersProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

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

  const addNoteFilter = (rawNote: string) => {
    const clean = rawNote.trim();
    if (!clean) return;
    if (activeNotes.some((n) => n.toLowerCase() === clean.toLowerCase())) return;
    onChange({ notes: [...activeNotes, clean], note: '', page: 1 });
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
                className={`lg-pill shrink-0 px-3.5 py-1.5 text-xs whitespace-nowrap ${
                  active ? 'lg-pill-active' : 'text-[#475569] hover:text-black'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg-panel flex flex-col gap-2.5 p-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="catalog-search-input" className="sr-only">
            Search archive
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
            aria-hidden="true"
          />
          <input
            id="catalog-search-input"
            type="search"
            value={filters.q}
            onChange={(e) => onChange({ q: e.target.value, page: 1 })}
            placeholder="Search bottle, house, nose, or note…"
            className="lg-input h-10 w-full pl-10 pr-3 text-xs font-medium"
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
            className="lg-input h-10 px-3 font-mono-tabular text-xs font-bold"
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
            className="lg-input h-10 px-3 font-mono-tabular text-xs font-bold"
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
            onChange={(e) => onChange({ q: e.target.value, page: 1 })}
            className="lg-input h-10 px-3 font-mono-tabular text-xs font-bold"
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
            className="lg-input h-10 px-3 font-mono-tabular text-xs font-bold"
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
            className={`col-span-2 inline-flex h-10 items-center justify-center gap-2 px-4 text-xs whitespace-nowrap sm:col-span-1 ${
              drawerFilterCount > 0 ? 'lg-btn-primary' : 'lg-btn'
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

      {totalActiveCount > 0 && (
        <ActiveFilterBar
          filters={filters}
          activeNotes={activeNotes}
          onChange={onChange}
          onRemoveNote={removeNoteFilter}
          onReset={onReset}
        />
      )}

      <FilterDrawer
        open={drawerOpen}
        filters={filters}
        facets={facets}
        activeNotes={activeNotes}
        onClose={() => setDrawerOpen(false)}
        onChange={onChange}
        onAddNote={addNoteFilter}
        onReset={onReset}
      />
    </section>
  );
}
