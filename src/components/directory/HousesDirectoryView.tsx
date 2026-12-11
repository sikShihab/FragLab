import { ArrowLeft, ArrowRight, Search, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEFAULT_CATALOG_FILTERS } from '../../hooks/useCatalogController';
import {
  fetchCatalogPage,
  fetchFragranceDetail,
  fetchHousesDirectory,
} from '../../lib/api';
import type {
  CatalogQueryFilters,
  Fragrance,
  HouseDirectoryItem,
} from '../../types/fragrance';
import { FragranceCard } from '../FragranceCard';
import { FragranceImageFrame } from '../FragranceImageFrame';
import { PaginationBar } from '../PaginationBar';
import { HouseLogo } from './HouseLogo';

interface HousesDirectoryViewProps {
  selectedHouse: string | null;
  onSelectHouse: (houseName: string | null) => void;
  onSelectPerfumer?: (perfumerName: string) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  isWishlisted: (id: string) => boolean;
  isOnShelf: (id: string) => boolean;
  isCompared: (id: string) => boolean;
  onToggleWishlist: (fragrance: Fragrance) => void;
  onToggleShelf: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
}

type HouseTierFilter = 'all' | 'niche' | 'designer' | 'dupe' | 'atelier';
type DirectorySort = 'count_desc' | 'rating_desc' | 'name_asc';

const TIER_FILTERS: { id: HouseTierFilter; label: string }[] = [
  { id: 'all', label: 'All Houses' },
  { id: 'niche', label: 'Niche' },
  { id: 'designer', label: 'Designer' },
  { id: 'dupe', label: 'Inspired' },
  { id: 'atelier', label: 'Atelier' },
];

const TIER_LABELS: Record<HouseDirectoryItem['tier'], string> = {
  niche: 'Niche',
  designer: 'Designer',
  dupe: 'Inspired',
  atelier: 'Atelier',
};

export function HousesDirectoryView({
  selectedHouse,
  onSelectHouse,
  onSelectPerfumer,
  onSelectFragrance,
  isWishlisted,
  isOnShelf,
  isCompared,
  onToggleWishlist,
  onToggleShelf,
  onToggleCompare,
}: HousesDirectoryViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<HouseTierFilter>('all');
  const [sort, setSort] = useState<DirectorySort>('count_desc');
  const [page, setPage] = useState(1);
  const pageSize = 24;

  const [items, setItems] = useState<HouseDirectoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Portfolio state when inspecting a specific house
  const [houseMeta, setHouseMeta] = useState<HouseDirectoryItem | null>(null);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [debouncedCatalogQuery, setDebouncedCatalogQuery] = useState('');
  const [catalogSort, setCatalogSort] = useState<CatalogQueryFilters['sort']>('rating_count_desc');
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogItems, setCatalogItems] = useState<Fragrance[]>([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalogTotalPages, setCatalogTotalPages] = useState(1);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [openingPreviewId, setOpeningPreviewId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedCatalogQuery(catalogQuery.trim());
      setCatalogPage(1);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [catalogQuery]);

  useEffect(() => {
    setCatalogQuery('');
    setDebouncedCatalogQuery('');
    setCatalogSort('rating_count_desc');
    setCatalogPage(1);
  }, [selectedHouse]);

  useEffect(() => {
    if (selectedHouse) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchHousesDirectory(
      { q: debouncedQuery, tier: tierFilter, sort, page, pageSize },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setItems(res.items);
        setTotal(res.total);
        setTotalPages(Math.max(1, res.totalPages));
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unable to load houses directory.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [selectedHouse, debouncedQuery, tierFilter, sort, page]);

  useEffect(() => {
    if (!selectedHouse) {
      setHouseMeta(null);
      return;
    }

    const controller = new AbortController();

    const matchedFromList = items.find(
      (x) => x.name.toLowerCase() === selectedHouse.toLowerCase()
    );
    if (matchedFromList) {
      setHouseMeta(matchedFromList);
    } else {
      fetchHousesDirectory({ q: selectedHouse, pageSize: 12 }, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          const exact =
            res.items.find((x) => x.name.toLowerCase() === selectedHouse.toLowerCase()) ||
            res.items[0] ||
            null;
          setHouseMeta(exact);
        })
        .catch(() => {});
    }

    setLoadingCatalog(true);
    fetchCatalogPage(
      {
        ...DEFAULT_CATALOG_FILTERS,
        brand: selectedHouse,
        q: debouncedCatalogQuery,
        sort: catalogSort,
        page: catalogPage,
        pageSize: 24,
      },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setCatalogItems(res.items);
        setCatalogTotal(res.total);
        setCatalogTotalPages(Math.max(1, res.totalPages));
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCatalog(false);
      });

    return () => controller.abort();
  }, [selectedHouse, debouncedCatalogQuery, catalogSort, catalogPage, items]);

  const handleOpenPreviewBottle = async (fragranceId: string) => {
    setOpeningPreviewId(fragranceId);
    try {
      const res = await fetchFragranceDetail(fragranceId);
      if (res.fragrance) {
        onSelectFragrance(res.fragrance);
      }
    } catch {
      // ignore abort
    } finally {
      setOpeningPreviewId(null);
    }
  };

  if (selectedHouse) {
    const activeMeta =
      houseMeta && houseMeta.name.toLowerCase() === selectedHouse.toLowerCase()
        ? houseMeta
        : null;
    const activeYears =
      activeMeta?.firstYear && activeMeta?.lastYear
        ? activeMeta.firstYear === activeMeta.lastYear
          ? `${activeMeta.firstYear}`
          : `${activeMeta.firstYear}–${activeMeta.lastYear}`
        : null;

    return (
      <div className="mx-auto w-full max-w-[1380px] px-3.5 py-5 sm:px-6 sm:py-9 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectHouse(null)}
            className="lg-btn inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1.5 text-[11px] sm:min-h-[40px] sm:px-4 sm:text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>All Houses</span>
          </button>
        </div>

        <section className="lg-panel mb-6 p-4 text-black sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <HouseLogo
              name={selectedHouse}
              tier={activeMeta?.tier || 'atelier'}
              topAccord={activeMeta?.topAccords[0] || null}
              imageUrl={activeMeta?.imageUrl}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-black">
                  {activeMeta ? TIER_LABELS[activeMeta.tier] : 'Fragrance House'}
                </span>
                {activeMeta?.country && (
                  <span className="font-mono-tabular text-xs font-medium text-[#475569]">
                    {activeMeta.country}
                  </span>
                )}
                {activeYears && (
                  <span className="font-mono-tabular text-xs text-[#475569]">
                    · {activeYears}
                  </span>
                )}
              </div>

              <h1 className="mt-2 font-display text-3xl uppercase leading-none text-black sm:text-5xl">
                {selectedHouse}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono-tabular text-xs text-[#334155]">
                <span>
                  <strong className="text-black">
                    {(activeMeta?.fragranceCount ?? catalogTotal).toLocaleString()}
                  </strong>{' '}
                  Perfumes indexed
                </span>
                {activeMeta?.avgRating != null && (
                  <span>
                    <strong className="text-black">{activeMeta.avgRating.toFixed(2)}</strong> / 5 avg score
                  </span>
                )}
              </div>

              {activeMeta && activeMeta.topAccords.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.1em] text-[#475569]">
                    House DNA:
                  </span>
                  {activeMeta.topAccords.map((accord) => (
                    <span
                      key={accord}
                      className="rounded-[4px] border border-black bg-[#F4F4F5] px-2 py-0.5 font-mono-tabular text-[10px] capitalize text-black"
                    >
                      {accord}
                    </span>
                  ))}
                </div>
              )}

              {activeMeta && activeMeta.topPerfumers.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.1em] text-[#475569]">
                    Perfumers:
                  </span>
                  {activeMeta.topPerfumers.map((nose) =>
                    onSelectPerfumer ? (
                      <button
                        key={nose}
                        type="button"
                        onClick={() => onSelectPerfumer(nose)}
                        className="rounded-[4px] border border-black bg-white px-2 py-0.5 font-mono-tabular text-[10px] font-medium text-black transition-colors hover:bg-[#CCFF00]"
                      >
                        {nose} →
                      </button>
                    ) : (
                      <span
                        key={nose}
                        className="rounded-[4px] border border-black bg-white px-2 py-0.5 font-mono-tabular text-[10px] font-medium text-black"
                      >
                        {nose}
                      </span>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <div className="mb-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={catalogQuery}
              onChange={(e) => setCatalogQuery(e.target.value)}
              placeholder={`Search ${selectedHouse} releases...`}
              aria-label={`Search ${selectedHouse} catalog`}
              className="lg-input h-10 w-full pl-9 pr-3 text-xs font-medium text-black"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="font-mono-tabular text-xs font-semibold uppercase text-[#E4E4E7]">
              <span className="text-[#CCFF00]">{catalogTotal.toLocaleString()}</span> perfumes
            </p>
            <select
              value={catalogSort}
              onChange={(e) => {
                setCatalogSort(e.target.value as CatalogQueryFilters['sort']);
                setCatalogPage(1);
              }}
              aria-label="Sort house releases"
              className="lg-input h-10 px-3 font-mono-tabular text-xs font-bold text-black"
            >
              <option value="rating_count_desc">Most Reviewed</option>
              <option value="rating_desc">Highest Rated</option>
              <option value="year_desc">Newest First</option>
              <option value="year_asc">Earliest First</option>
              <option value="name_asc">Name A–Z</option>
            </select>
          </div>
        </div>

        {loadingCatalog ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-[8px] border-2 border-black bg-white p-2.5 shadow-[4px_4px_0_0_#000] sm:border-4"
              >
                <div className="aspect-[4/5] w-full animate-pulse rounded-[4px] bg-[#E4E4E7]" />
                <div className="mt-3 h-3 w-20 animate-pulse rounded bg-[#E4E4E7]" />
                <div className="mt-2 h-5 w-32 animate-pulse rounded bg-[#E4E4E7]" />
              </div>
            ))}
          </div>
        ) : catalogItems.length === 0 ? (
          <div className="lg-panel px-6 py-12 text-center text-black">
            <SearchX className="mx-auto h-7 w-7" aria-hidden="true" />
            <p className="mt-2 font-display text-2xl uppercase">No Releases Matched</p>
            <p className="mt-1 text-xs text-[#475569]">
              Clear the search filter to browse all releases from {selectedHouse}.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4">
              {catalogItems.map((fragrance, idx) => (
                <FragranceCard
                  key={fragrance.id}
                  fragrance={fragrance}
                  priority={idx < 4}
                  onSelect={onSelectFragrance}
                  isWishlisted={isWishlisted(fragrance.id)}
                  isOnShelf={isOnShelf(fragrance.id)}
                  isCompared={isCompared(fragrance.id)}
                  onToggleWishlist={onToggleWishlist}
                  onToggleShelf={onToggleShelf}
                  onToggleCompare={onToggleCompare}
                />
              ))}
            </div>

            <PaginationBar
              page={catalogPage}
              pageSize={24}
              total={catalogTotal}
              totalPages={catalogTotalPages}
              onPageChange={(nextPage) => {
                setCatalogPage(nextPage);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1380px] px-3.5 py-5 sm:px-6 sm:py-9 lg:px-8">
      <section className="mb-5 border-b-4 border-black pb-4 sm:mb-7 sm:pb-5">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <div>
            <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
              Maisons &amp; Collections
            </p>
            <h1 className="mt-1 font-display text-3xl uppercase text-white [text-shadow:4px_4px_0_#000] sm:text-6xl">
              Perfume Houses
            </h1>
            <p className="mt-1.5 max-w-[56ch] text-xs font-normal text-[#E4E4E7] sm:text-sm">
              Browse over 2,200 designer, niche, artisanal, and inspired houses with maison emblems, collaborating noses, and full fragrance catalogs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:w-64 sm:flex-initial">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search house or country..."
                aria-label="Search perfume houses"
                className="lg-input h-10 w-full pl-9 pr-3 text-xs font-medium text-black"
              />
            </div>

            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as DirectorySort);
                setPage(1);
              }}
              aria-label="Sort houses"
              className="lg-input h-10 px-3 font-mono-tabular text-xs font-bold text-black"
            >
              <option value="count_desc">Most Perfumes</option>
              <option value="rating_desc">Highest Rated</option>
              <option value="name_asc">Name A–Z</option>
            </select>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <div
            role="tablist"
            aria-label="House tiers"
            className="lg-pill-track no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto p-1"
          >
            {TIER_FILTERS.map((t) => {
              const active = tierFilter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTierFilter(t.id);
                    setPage(1);
                  }}
                  className={`lg-pill min-h-[30px] shrink-0 px-2.5 py-1 text-[11px] whitespace-nowrap sm:min-h-0 sm:px-3.5 sm:py-1.5 sm:text-xs ${
                    active ? 'lg-pill-active' : 'text-[#475569] hover:text-black'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <p className="font-mono-tabular text-xs text-[#E4E4E7]">
            <span className="font-semibold text-[#CCFF00]">{total.toLocaleString()}</span> houses · Page {page} of {totalPages}
          </p>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-[8px] border-4 border-black bg-[#CCFF00] p-4 text-xs font-bold text-black"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className="h-64 animate-pulse rounded-[8px] border-2 border-black bg-white p-4 shadow-[4px_4px_0_0_#000] sm:border-4"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="lg-panel px-6 py-14 text-center text-black">
          <SearchX className="mx-auto h-8 w-8 text-black" aria-hidden="true" />
          <h2 className="mt-3 font-display text-3xl uppercase text-black">
            No Houses Matched
          </h2>
          <p className="mt-1.5 text-xs text-[#475569]">
            Clear your search query or switch tier filters to browse all perfume houses.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setTierFilter('all');
            }}
            className="lg-btn-primary mt-4 inline-flex min-h-[38px] items-center px-5 py-1.5 text-xs"
          >
            Show All Houses
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3">
            {items.map((item) => (
              <article
                key={item.name}
                className="flex h-full min-w-0 flex-col justify-between rounded-[6px] border-2 border-black bg-white p-2.5 text-black shadow-[4px_4px_0_0_#000] transition-transform hover:-translate-y-0.5 sm:rounded-[8px] sm:border-4 sm:p-4 sm:shadow-[6px_6px_0_0_#000]"
              >
                <div className="min-w-0">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-3.5">
                    <button
                      type="button"
                      onClick={() => onSelectHouse(item.name)}
                      className="shrink-0 self-start text-left"
                      aria-label={`Open ${item.name} showcase`}
                    >
                      <HouseLogo
                        name={item.name}
                        tier={item.tier}
                        topAccord={item.topAccords[0] || null}
                        imageUrl={item.imageUrl}
                        size="sm"
                        className="sm:h-16 sm:w-24"
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="rounded-[4px] border border-black bg-[#CCFF00] px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase text-black sm:text-[10px]">
                          {TIER_LABELS[item.tier]}
                        </span>
                        {item.avgRating !== null && (
                          <span className="font-mono-tabular text-[10px] font-medium text-[#334155]">
                            {item.avgRating.toFixed(2)} ★
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectHouse(item.name)}
                        className="mt-1.5 block w-full text-left"
                      >
                        <h2 className="line-clamp-2 font-display text-lg uppercase leading-tight text-black hover:underline sm:text-2xl">
                          {item.name}
                        </h2>
                      </button>

                      <p className="mt-0.5 truncate font-mono-tabular text-[10px] text-[#475569]">
                        {item.fragranceCount.toLocaleString()} {item.fragranceCount === 1 ? 'perfume' : 'perfumes'}
                        {item.country ? ` · ${item.country}` : ''}
                      </p>
                    </div>
                  </div>

                  {item.topPerfumers.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {item.topPerfumers.slice(0, 2).map((nose) =>
                        onSelectPerfumer ? (
                          <button
                            key={nose}
                            type="button"
                            onClick={() => onSelectPerfumer(nose)}
                            className="truncate rounded-[4px] border border-black/25 bg-[#F4F4F5] px-1.5 py-0.5 font-mono-tabular text-[9px] font-medium text-black transition-colors hover:border-black hover:bg-[#CCFF00] sm:text-[10px]"
                          >
                            {nose}
                          </button>
                        ) : (
                          <span
                            key={nose}
                            className="truncate rounded-[4px] border border-black/25 bg-[#F4F4F5] px-1.5 py-0.5 font-mono-tabular text-[9px] font-medium text-black sm:text-[10px]"
                          >
                            {nose}
                          </span>
                        )
                      )}
                    </div>
                  )}

                  {item.topAccords.length > 0 && (
                    <p className="mt-2 truncate font-mono-tabular text-[10px] capitalize text-[#475569]">
                      {item.topAccords.slice(0, 3).join(' · ')}
                    </p>
                  )}

                  {item.previews.length > 0 && (
                    <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                      {item.previews.slice(0, 3).map((preview) => (
                        <button
                          key={preview.id}
                          type="button"
                          disabled={openingPreviewId === preview.id}
                          onClick={() => handleOpenPreviewBottle(preview.id)}
                          title={`${preview.name} by ${preview.brandName}`}
                          className="group min-w-0 text-left focus-visible:outline-2 focus-visible:outline-black"
                        >
                          <FragranceImageFrame
                            name={preview.name}
                            brandName={preview.brandName}
                            image={preview.image}
                            size="thumb"
                          />
                          <p className="mt-1 truncate font-mono-tabular text-[9px] font-medium text-[#334155] group-hover:underline">
                            {preview.name}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectHouse(item.name)}
                  className="lg-btn-primary mt-3 inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 px-2.5 py-1 text-[10px] sm:min-h-[38px] sm:text-xs"
                >
                  <span>Explore House</span>
                  <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>

          <PaginationBar
            page={page}
            pageSize={pageSize}
            total={total}
            totalPages={totalPages}
            onPageChange={(nextPage) => {
              setPage(nextPage);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}
    </div>
  );
}
