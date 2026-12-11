import { Search, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CatalogFacets, CatalogQueryFilters } from '../types/fragrance';
import { ActiveFilterBar } from './catalog/ActiveFilterBar';
import { FilterDrawer } from './catalog/FilterDrawer';
import { NotePyramidExplorer } from './catalog/NotePyramidExplorer';
import { NotePyramidIcon } from './icons/FragranceIcons';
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
  const [pyramidOpen, setPyramidOpen] = useState(false);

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

  const pyramidFilterCount =
    (filters.topNotes?.length || 0) +
    (filters.middleNotes?.length || 0) +
    (filters.baseNotes?.length || 0);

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
    (filters.hasImage ? 1 : 0) +
    (currentConcentration ? 1 : 0) +
    (currentSeason ? 1 : 0);

  const totalActiveCount =
    drawerFilterCount +
    pyramidFilterCount +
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
    <section aria-label="Archive search and filters" className="mb-6 space-y-2.5 sm:mb-8 sm:space-y-3">
      <div className="flex items-center">
        <div
          role="tablist"
          aria-label="Fragrance category"
          className="no-scrollbar inline-flex max-w-full items-center gap-1.5 overflow-x-auto rounded-[8px] border-2 border-black bg-white p-1 shadow-[3px_3px_0_0_#000] sm:border-4 sm:shadow-[4px_4px_0_0_#000]"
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
                className={`lg-pill min-h-[34px] shrink-0 px-3 py-1 text-xs whitespace-nowrap sm:min-h-0 sm:px-3.5 sm:py-1.5 ${
                  active ? 'lg-pill-active' : 'text-[#475569] hover:text-black'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-[8px] border-2 border-black bg-white p-2.5 text-black shadow-[4px_4px_0_0_#000] sm:border-4 sm:p-3 sm:shadow-[8px_8px_0_0_#000] lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="catalog-search-input" className="sr-only">
              Search archive
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
              aria-hidden="true"
            />
            <input
              id="catalog-search-input"
              type="search"
              value={filters.q}
              onChange={(e) => onChange({ q: e.target.value, page: 1 })}
              placeholder="Search bottle, brand, or note…"
              className="h-11 w-full rounded-[6px] border-2 border-black bg-[#F4F4F5] pl-9 pr-3 text-sm font-medium text-black placeholder:text-[#475569] focus:bg-white focus:outline-none sm:h-10 sm:border-4"
            />
          </div>

          <button
            type="button"
            aria-expanded={pyramidOpen}
            onClick={() => setPyramidOpen((prev) => !prev)}
            aria-label="Toggle note pyramid explorer"
            className={`inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[6px] border-2 border-black px-2.5 font-mono-tabular text-xs font-bold uppercase sm:hidden ${
              pyramidOpen || pyramidFilterCount > 0 ? 'bg-[#CCFF00] text-black' : 'bg-[#F4F4F5] text-black'
            }`}
          >
            <NotePyramidIcon className="h-4 w-4 shrink-0" />
            {pyramidFilterCount > 0 && <span>{pyramidFilterCount}</span>}
          </button>

          <button
            type="button"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
            aria-label="Open all filters"
            className={`inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[6px] border-2 border-black px-3 font-mono-tabular text-xs font-bold uppercase sm:hidden ${
              drawerFilterCount > 0 ? 'bg-[#CCFF00] text-black' : 'bg-[#F4F4F5] text-black'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            {drawerFilterCount > 0 && <span>{drawerFilterCount}</span>}
          </button>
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
            className="h-10 min-w-0 w-full rounded-[6px] border-2 border-black bg-[#F4F4F5] px-2.5 font-mono-tabular text-xs font-bold text-black focus:bg-white focus:outline-none sm:w-auto sm:border-4"
          >
            <option value="rating_count_desc">Popular</option>
            <option value="trending">Trending</option>
            <option value="rating_desc">Top Rated</option>
            <option value="year_desc">Newest</option>
            <option value="year_asc">Vintage</option>
            <option value="name_asc">Name A–Z</option>
          </select>

          <label htmlFor="catalog-family-select" className="sr-only">
            Family
          </label>
          <select
            id="catalog-family-select"
            value={filters.accord}
            onChange={(e) => onChange({ accord: e.target.value, page: 1 })}
            className="h-10 min-w-0 w-full rounded-[6px] border-2 border-black bg-[#F4F4F5] px-2.5 font-mono-tabular text-xs font-bold text-black focus:bg-white focus:outline-none sm:w-auto sm:border-4"
          >
            {FAMILY_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <label htmlFor="catalog-concentration-select" className="sr-only">
            Strength
          </label>
          <select
            id="catalog-concentration-select"
            value={currentConcentration}
            onChange={(e) => onChange({ q: e.target.value, page: 1 })}
            className="hidden h-10 rounded-[6px] border-4 border-black bg-[#F4F4F5] px-2.5 font-mono-tabular text-xs font-bold text-black focus:bg-white focus:outline-none sm:block"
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
            className="hidden h-10 rounded-[6px] border-4 border-black bg-[#F4F4F5] px-2.5 font-mono-tabular text-xs font-bold text-black focus:bg-white focus:outline-none sm:block"
          >
            {SEASON_PRESETS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-expanded={pyramidOpen}
            onClick={() => setPyramidOpen((prev) => !prev)}
            className={`hidden h-10 items-center justify-center gap-2 px-3.5 text-xs whitespace-nowrap sm:inline-flex ${
              pyramidOpen || pyramidFilterCount > 0 ? 'lg-btn-primary' : 'lg-btn'
            }`}
          >
            <NotePyramidIcon className="h-3.5 w-3.5 shrink-0" />
            <span>
              Pyramid
              {pyramidFilterCount > 0 && (
                <span className="ml-1 font-mono-tabular">({pyramidFilterCount})</span>
              )}
            </span>
          </button>

          <button
            type="button"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
            className={`hidden h-10 items-center justify-center gap-2 px-4 text-xs whitespace-nowrap sm:inline-flex ${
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

      {pyramidOpen && (
        <NotePyramidExplorer
          filters={filters}
          facets={facets}
          onChange={onChange}
        />
      )}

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
        currentConcentration={currentConcentration}
        currentSeason={currentSeason}
        onSelectSeason={handleSeasonChange}
        onClose={() => setDrawerOpen(false)}
        onChange={onChange}
        onAddNote={addNoteFilter}
        onReset={onReset}
      />
    </section>
  );
}
