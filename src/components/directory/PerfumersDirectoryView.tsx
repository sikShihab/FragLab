import { ArrowLeft, ArrowRight, Search, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEFAULT_CATALOG_FILTERS } from '../../hooks/useCatalogController';
import {
  fetchCatalogPage,
  fetchFragranceDetail,
  fetchPerfumersDirectory,
} from '../../lib/api';
import type {
  CatalogQueryFilters,
  Fragrance,
  PerfumerDirectoryItem,
} from '../../types/fragrance';
import { FragranceCard } from '../FragranceCard';
import { FragranceImageFrame } from '../FragranceImageFrame';
import { PaginationBar } from '../PaginationBar';
import { PerfumerPortrait } from './PerfumerPortrait';

interface PerfumersDirectoryViewProps {
  selectedPerfumer: string | null;
  onSelectPerfumer: (perfumerName: string | null) => void;
  onSelectHouse?: (houseName: string) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  isWishlisted: (id: string) => boolean;
  isOnShelf: (id: string) => boolean;
  isCompared: (id: string) => boolean;
  onToggleWishlist: (fragrance: Fragrance) => void;
  onToggleShelf: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
}

type DirectorySort = 'count_desc' | 'rating_desc' | 'name_asc';

export function PerfumersDirectoryView({
  selectedPerfumer,
  onSelectPerfumer,
  onSelectHouse,
  onSelectFragrance,
  isWishlisted,
  isOnShelf,
  isCompared,
  onToggleWishlist,
  onToggleShelf,
  onToggleCompare,
}: PerfumersDirectoryViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sort, setSort] = useState<DirectorySort>('count_desc');
  const [page, setPage] = useState(1);
  const pageSize = 24;

  const [items, setItems] = useState<PerfumerDirectoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Portfolio state when inspecting a specific perfumer
  const [perfumerMeta, setPerfumerMeta] = useState<PerfumerDirectoryItem | null>(null);
  const [portfolioQuery, setPortfolioQuery] = useState('');
  const [debouncedPortfolioQuery, setDebouncedPortfolioQuery] = useState('');
  const [portfolioSort, setPortfolioSort] = useState<CatalogQueryFilters['sort']>('rating_count_desc');
  const [portfolioPage, setPortfolioPage] = useState(1);
  const [portfolioItems, setPortfolioItems] = useState<Fragrance[]>([]);
  const [portfolioTotal, setPortfolioTotal] = useState(0);
  const [portfolioTotalPages, setPortfolioTotalPages] = useState(1);
  const [loadingPortfolio, setLoadingPortfolio] = useState(false);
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
      setDebouncedPortfolioQuery(portfolioQuery.trim());
      setPortfolioPage(1);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [portfolioQuery]);

  // Reset portfolio filters when selectedPerfumer changes
  useEffect(() => {
    setPortfolioQuery('');
    setDebouncedPortfolioQuery('');
    setPortfolioSort('rating_count_desc');
    setPortfolioPage(1);
  }, [selectedPerfumer]);

  // Fetch perfumer directory list
  useEffect(() => {
    if (selectedPerfumer) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchPerfumersDirectory(
      { q: debouncedQuery, sort, page, pageSize },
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
          setError(err instanceof Error ? err.message : 'Unable to load perfumers.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [selectedPerfumer, debouncedQuery, sort, page]);

  // Fetch profile metadata + all perfumes for selected perfumer
  useEffect(() => {
    if (!selectedPerfumer) {
      setPerfumerMeta(null);
      return;
    }

    const controller = new AbortController();

    const matchedFromList = items.find(
      (x) => x.name.toLowerCase() === selectedPerfumer.toLowerCase()
    );
    if (matchedFromList) {
      setPerfumerMeta(matchedFromList);
    } else {
      fetchPerfumersDirectory({ q: selectedPerfumer, pageSize: 12 }, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          const exact =
            res.items.find((x) => x.name.toLowerCase() === selectedPerfumer.toLowerCase()) ||
            res.items[0] ||
            null;
          setPerfumerMeta(exact);
        })
        .catch(() => {});
    }

    setLoadingPortfolio(true);
    fetchCatalogPage(
      {
        ...DEFAULT_CATALOG_FILTERS,
        perfumer: selectedPerfumer,
        q: debouncedPortfolioQuery,
        sort: portfolioSort,
        page: portfolioPage,
        pageSize: 24,
      },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setPortfolioItems(res.items);
        setPortfolioTotal(res.total);
        setPortfolioTotalPages(Math.max(1, res.totalPages));
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingPortfolio(false);
      });

    return () => controller.abort();
  }, [selectedPerfumer, debouncedPortfolioQuery, portfolioSort, portfolioPage, items]);

  const handleOpenPreviewBottle = async (fragranceId: string) => {
    setOpeningPreviewId(fragranceId);
    try {
      const res = await fetchFragranceDetail(fragranceId);
      if (res.fragrance) {
        onSelectFragrance(res.fragrance);
      }
    } catch {
      // ignore fetch abort
    } finally {
      setOpeningPreviewId(null);
    }
  };

  if (selectedPerfumer) {
    const activeMeta =
      perfumerMeta && perfumerMeta.name.toLowerCase() === selectedPerfumer.toLowerCase()
        ? perfumerMeta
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
            onClick={() => onSelectPerfumer(null)}
            className="lg-btn inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1.5 text-[11px] sm:min-h-[40px] sm:px-4 sm:text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>All Perfumers</span>
          </button>
        </div>

        {/* Perfumer Monograph Header Card */}
        <section className="lg-panel mb-6 p-4 text-black sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <PerfumerPortrait
              name={selectedPerfumer}
              topAccord={activeMeta?.topAccords[0] || null}
              imageUrl={activeMeta?.imageUrl}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-black">
                  Master Perfumer
                </span>
                {activeYears && (
                  <span className="font-mono-tabular text-xs font-medium text-[#475569]">
                    Active {activeYears}
                  </span>
                )}
              </div>

              <h1 className="mt-2 font-display text-3xl uppercase leading-none text-black sm:text-5xl">
                {selectedPerfumer}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono-tabular text-xs text-[#334155]">
                <span>
                  <strong className="text-black">
                    {(activeMeta?.fragranceCount ?? portfolioTotal).toLocaleString()}
                  </strong>{' '}
                  Creations indexed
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
                    Signatures:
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

              {activeMeta && activeMeta.topBrands.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.1em] text-[#475569]">
                    Houses:
                  </span>
                  {activeMeta.topBrands.map((brand) =>
                    onSelectHouse ? (
                      <button
                        key={brand}
                        type="button"
                        onClick={() => onSelectHouse(brand)}
                        className="rounded-[4px] border border-black bg-white px-2 py-0.5 font-mono-tabular text-[10px] font-medium text-black transition-colors hover:bg-[#CCFF00]"
                      >
                        {brand} →
                      </button>
                    ) : (
                      <span
                        key={brand}
                        className="rounded-[4px] border border-black bg-white px-2 py-0.5 font-mono-tabular text-[10px] font-medium text-black"
                      >
                        {brand}
                      </span>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Portfolio Filter Bar */}
        <div className="mb-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={portfolioQuery}
              onChange={(e) => setPortfolioQuery(e.target.value)}
              placeholder={`Search ${selectedPerfumer}'s perfumes...`}
              aria-label={`Search ${selectedPerfumer}'s creations`}
              className="lg-input h-10 w-full pl-9 pr-3 text-xs font-medium text-black"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="font-mono-tabular text-xs font-semibold uppercase text-[#E4E4E7]">
              <span className="text-[#CCFF00]">{portfolioTotal.toLocaleString()}</span> perfumes
            </p>
            <select
              value={portfolioSort}
              onChange={(e) => {
                setPortfolioSort(e.target.value as CatalogQueryFilters['sort']);
                setPortfolioPage(1);
              }}
              aria-label="Sort perfumer creations"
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

        {/* Portfolio Perfumes Grid */}
        {loadingPortfolio ? (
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
        ) : portfolioItems.length === 0 ? (
          <div className="lg-panel px-6 py-12 text-center text-black">
            <SearchX className="mx-auto h-7 w-7" aria-hidden="true" />
            <p className="mt-2 font-display text-2xl uppercase">No Creations Matched</p>
            <p className="mt-1 text-xs text-[#475569]">
              Clear the search filter to see all perfumes composed by {selectedPerfumer}.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4">
              {portfolioItems.map((fragrance, idx) => (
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
              page={portfolioPage}
              pageSize={24}
              total={portfolioTotal}
              totalPages={portfolioTotalPages}
              onPageChange={(nextPage) => {
                setPortfolioPage(nextPage);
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
              Atelier Noses &amp; Composers
            </p>
            <h1 className="mt-1 font-display text-3xl uppercase text-white [text-shadow:4px_4px_0_#000] sm:text-6xl">
              Master Perfumers
            </h1>
            <p className="mt-1.5 max-w-[56ch] text-xs font-normal text-[#E4E4E7] sm:text-sm">
              Explore studio portraits, signature olfactory accords, and complete creation catalogs for every perfumer in the archive.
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
                placeholder="Search perfumer name..."
                aria-label="Search perfumers directory"
                className="lg-input h-10 w-full pl-9 pr-3 text-xs font-medium text-black"
              />
            </div>

            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as DirectorySort);
                setPage(1);
              }}
              aria-label="Sort perfumers"
              className="lg-input h-10 px-3 font-mono-tabular text-xs font-bold text-black"
            >
              <option value="count_desc">Most Creations</option>
              <option value="rating_desc">Highest Rated</option>
              <option value="name_asc">Name A–Z</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between font-mono-tabular text-xs text-[#E4E4E7]">
          <p>
            <span className="font-semibold text-[#CCFF00]">{total.toLocaleString()}</span> perfumers indexed
          </p>
          <p>
            Page {page} of {totalPages}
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
            No Perfumers Matched
          </h2>
          <p className="mt-1.5 text-xs text-[#475569]">
            Try searching a first or last name like Alberto Morillas, Francis Kurkdjian, or Olivier Polge.
          </p>
          <button
            type="button"
            onClick={() => setSearchInput('')}
            className="lg-btn-primary mt-4 inline-flex min-h-[38px] items-center px-5 py-1.5 text-xs"
          >
            Reset Search
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3">
            {items.map((item) => {
              const yearsLabel =
                item.firstYear && item.lastYear
                  ? item.firstYear === item.lastYear
                    ? `${item.firstYear}`
                    : `${item.firstYear}–${item.lastYear}`
                  : null;
              return (
                <article
                  key={item.name}
                  className="flex h-full min-w-0 flex-col justify-between rounded-[6px] border-2 border-black bg-white p-2.5 text-black shadow-[4px_4px_0_0_#000] transition-transform hover:-translate-y-0.5 sm:rounded-[8px] sm:border-4 sm:p-4 sm:shadow-[6px_6px_0_0_#000]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-3.5">
                      <PerfumerPortrait
                        name={item.name}
                        topAccord={item.topAccords[0] || null}
                        imageUrl={item.imageUrl}
                        size="sm"
                        className="sm:h-16 sm:w-16"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="rounded-[4px] border border-black bg-[#CCFF00] px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase text-black sm:text-[10px]">
                            {item.fragranceCount.toLocaleString()} {item.fragranceCount === 1 ? 'perfume' : 'perfumes'}
                          </span>
                          {item.avgRating !== null && (
                            <span className="font-mono-tabular text-[10px] font-medium text-[#334155]">
                              {item.avgRating.toFixed(2)} ★
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectPerfumer(item.name)}
                          className="mt-1.5 block w-full text-left"
                        >
                          <h2 className="line-clamp-2 font-display text-lg uppercase leading-tight text-black hover:underline sm:text-2xl">
                            {item.name}
                          </h2>
                        </button>
                        {yearsLabel && (
                          <p className="mt-0.5 font-mono-tabular text-[10px] text-[#475569]">
                            Active {yearsLabel}
                          </p>
                        )}
                      </div>
                    </div>

                    {item.topBrands.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {item.topBrands.slice(0, 3).map((brand) =>
                          onSelectHouse ? (
                            <button
                              key={brand}
                              type="button"
                              onClick={() => onSelectHouse(brand)}
                              className="truncate rounded-[4px] border border-black/25 bg-[#F4F4F5] px-1.5 py-0.5 font-mono-tabular text-[9px] font-medium text-black transition-colors hover:border-black hover:bg-[#CCFF00] sm:text-[10px]"
                            >
                              {brand}
                            </button>
                          ) : (
                            <span
                              key={brand}
                              className="truncate rounded-[4px] border border-black/25 bg-[#F4F4F5] px-1.5 py-0.5 font-mono-tabular text-[9px] font-medium text-black sm:text-[10px]"
                            >
                              {brand}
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
                    onClick={() => onSelectPerfumer(item.name)}
                    className="lg-btn-primary mt-3 inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 px-2.5 py-1 text-[10px] sm:min-h-[38px] sm:text-xs"
                  >
                    <span>View {item.fragranceCount} Perfumes</span>
                    <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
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
