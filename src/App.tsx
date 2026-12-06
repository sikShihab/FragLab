import { BookOpen, Compass, ExternalLink, RefreshCw, Scale, Search, SearchX } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { AskView } from './components/AskView';
import { AuthModal, type AuthModalTab } from './components/AuthModal';
import { CatalogFilters } from './components/CatalogFilters';
import { CatalogStatusBanner } from './components/CatalogStatusBanner';
import { CommandPalette } from './components/CommandPalette';
import { CompareView } from './components/CompareView';
import {
  AccountPortalBridgeView,
  CollectionAnalyticsView,
  DealIntelligenceView,
  EditorialStoriesView,
  FingerprintLabView,
  PersonalDashboardView,
  ScentDiscoveryView,
  ScentProfileView,
  WearJournalView,
} from './components/EnvironmentBridges';
import { FinderView } from './components/FinderView';
import { FragranceCard } from './components/FragranceCard';
import { FragranceDetailModal } from './components/FragranceDetailModal';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { PaginationBar } from './components/PaginationBar';
import { ReleaseSyncModal } from './components/ReleaseSyncModal';
import { ShelfView } from './components/ShelfView';
import { WishlistView } from './components/WishlistView';
import { useCollectionStore } from './hooks/useCollectionStore';
import {
  fetchCatalogFacets,
  fetchCatalogPage,
  fetchCatalogStatus,
  fetchFragranceDetail,
  fetchScentoPortraitsBatch,
  fetchScentoSearch,
  isSafeExternalUrl,
} from './lib/api';
import { ALL_APP_VIEWS, getEnvironmentForView } from './lib/environments';
import type {
  AppView,
  CatalogFacets,
  CatalogQueryFilters,
  CatalogStatus,
  Fragrance,
  ScentoPortrait,
  ScentoSearchResponse,
} from './types/fragrance';

const DEFAULT_FILTERS: CatalogQueryFilters = {
  q: '',
  brand: '',
  perfumer: '',
  country: '',
  gender: 'all',
  accord: '',
  note: '',
  notes: [],
  yearMin: '',
  yearMax: '',
  minRating: '',
  minVotes: '',
  hasImage: false,
  sort: 'rating_count_desc',
  page: 1,
  pageSize: 24,
};

const EMPTY_FACETS: CatalogFacets = {
  brands: [],
  perfumers: [],
  countries: [],
  genders: [],
  accords: [],
  notes: [],
  yearRange: { min: null, max: null },
};

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [filters, setFilters] = useState<CatalogQueryFilters>(DEFAULT_FILTERS);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [items, setItems] = useState<Fragrance[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [status, setStatus] = useState<CatalogStatus | null>(null);
  const [facets, setFacets] = useState<CatalogFacets>(EMPTY_FACETS);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [selectedFragrance, setSelectedFragrance] = useState<Fragrance | null>(null);
  const [scentoById, setScentoById] = useState<Record<string, ScentoPortrait>>({});
  const [scentoSearch, setScentoSearch] = useState<ScentoSearchResponse | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('signin');
  const [syncRefreshSeq, setSyncRefreshSeq] = useState(0);

  const collection = useCollectionStore();

  useEffect(() => {
    if (collection.recoveryRequested) {
      setAuthModalTab('set_password');
      setAuthModalOpen(true);
    }
  }, [collection.recoveryRequested]);

  const openAuthModal = useCallback((tab: AuthModalTab = 'signin') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(filters.q);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [filters.q]);

  // Support deep link ?fragrance=<id> and ?view=<view>
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get('fragrance');
    const viewParam = params.get('view') as AppView | null;
    if (viewParam && ALL_APP_VIEWS.includes(viewParam)) {
      setActiveView(viewParam);
    }
    if (idParam) {
      fetchFragranceDetail(idParam)
        .then((res) => {
          if (res.fragrance) setSelectedFragrance(res.fragrance);
        })
        .catch(() => {});
    }
  }, []);

  const refreshStatusAndFacets = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const [nextStatus, nextFacets] = await Promise.all([
        fetchCatalogStatus(),
        fetchCatalogFacets().catch(() => EMPTY_FACETS),
      ]);
      setStatus(nextStatus);
      setFacets(nextFacets);
    } catch {
      // ignore transient error
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    refreshStatusAndFacets();
  }, [refreshStatusAndFacets]);

  const notesKey = filters.notes.join('|');

  useEffect(() => {
    const controller = new AbortController();
    setLoadingCatalog(true);
    setCatalogError(null);

    fetchCatalogPage({ ...filters, q: debouncedQuery }, controller.signal)
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
        setStatus(res.status);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setCatalogError(err instanceof Error ? err.message : 'Unable to load catalog.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingCatalog(false);
        }
      });

    return () => controller.abort();
  }, [
    debouncedQuery,
    filters.brand,
    filters.perfumer,
    filters.country,
    filters.gender,
    filters.accord,
    filters.note,
    notesKey,
    filters.yearMin,
    filters.yearMax,
    filters.minRating,
    filters.minVotes,
    filters.hasImage,
    filters.sort,
    filters.page,
    filters.pageSize,
    syncRefreshSeq,
  ]);

  useEffect(() => {
    if (activeView !== 'catalog') return;
    const itemsWithoutPersisted = items.filter((item) => !item.scento);
    if (itemsWithoutPersisted.length === 0) return;

    const controller = new AbortController();
    const payload = itemsWithoutPersisted.map((item) => ({
      id: item.id,
      name: item.name,
      house: item.brandName,
    }));

    fetchScentoPortraitsBatch(payload, controller.signal)
      .then((portraits) => {
        if (!controller.signal.aborted && Object.keys(portraits).length > 0) {
          setScentoById((prev) => ({ ...prev, ...portraits }));
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [items, activeView]);

  useEffect(() => {
    if (activeView !== 'catalog') return;
    const q = debouncedQuery.trim();
    if (q.length < 2) {
      setScentoSearch(null);
      return;
    }
    const controller = new AbortController();
    fetchScentoSearch(q, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setScentoSearch(res);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [debouncedQuery, activeView]);

  const syncViewInUrl = useCallback((view: AppView) => {
    const url = new URL(window.location.href);
    if (view === 'home') {
      url.searchParams.delete('view');
    } else {
      url.searchParams.set('view', view);
    }
    window.history.replaceState({}, '', url.toString());
  }, []);

  const handleNavigate = useCallback(
    (view: AppView) => {
      setActiveView(view);
      syncViewInUrl(view);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncViewInUrl]
  );

  const handleFilterChange = useCallback((patch: Partial<CatalogQueryFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setDebouncedQuery('');
  }, []);

  const handleSelectFragrance = useCallback((fragrance: Fragrance) => {
    setSelectedFragrance(fragrance);
    const url = new URL(window.location.href);
    url.searchParams.set('fragrance', fragrance.id);
    window.history.replaceState({}, '', url.toString());
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedFragrance(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('fragrance');
    window.history.replaceState({}, '', url.toString());
  }, []);

  const handleSearchCatalog = useCallback(
    (query: string) => {
      setFilters({ ...DEFAULT_FILTERS, q: query, page: 1 });
      setDebouncedQuery(query);
      setActiveView('catalog');
      syncViewInUrl('catalog');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncViewInUrl]
  );

  const handleSelectBrand = useCallback(
    (brandName: string) => {
      setFilters({ ...DEFAULT_FILTERS, brand: brandName, page: 1 });
      setDebouncedQuery('');
      setActiveView('catalog');
      syncViewInUrl('catalog');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncViewInUrl]
  );

  const handleExploreAccord = useCallback(
    (accord: string, noteQuery?: string) => {
      setFilters({
        ...DEFAULT_FILTERS,
        accord,
        note: noteQuery || '',
        page: 1,
      });
      setDebouncedQuery('');
      setActiveView('catalog');
      syncViewInUrl('catalog');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncViewInUrl]
  );

  const handleExploreRecentReleases = useCallback(() => {
    setFilters({
      ...DEFAULT_FILTERS,
      yearMin: '2025',
      sort: 'year_desc',
      page: 1,
    });
    setDebouncedQuery('');
    setActiveView('catalog');
    syncViewInUrl('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [syncViewInUrl]);

  const dbTotalCount = status?.totalFragrances ?? 0;
  const dbBrandCount = status?.totalBrands ?? 0;
  const dbImageCount = status?.totalImageReferences ?? 0;
  const env = getEnvironmentForView(activeView);

  return (
    <MotionConfig reducedMotion="user">
      <div className={`min-h-screen flex flex-col bg-[#F7F4EF] text-[#1C1A17] ${env.shellClass}`}>
        <Header
          activeView={activeView}
          onNavigate={handleNavigate}
          onOpenPalette={() => setPaletteOpen(true)}
          onExploreRecentReleases={handleExploreRecentReleases}
          onOpenAuth={() => openAuthModal('signin')}
          isAuthenticated={Boolean(collection.authUser)}
          userDisplayName={
            collection.authProfile?.displayName ||
            collection.authProfile?.username ||
            collection.authUser?.email.split('@')[0] ||
            null
          }
          wishlistCount={collection.wishlist.length}
          shelfCount={collection.shelf.length}
          compareCount={collection.compare.length}
        />

        <main className="w-full flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {activeView === 'home' && (
                <HomeView
                  status={status}
                  shelfCount={collection.shelf.length}
                  wishlistCount={collection.wishlist.length}
                  compareCount={collection.compare.length}
                  onNavigate={handleNavigate}
                  onOpenPalette={() => setPaletteOpen(true)}
                  onOpenSync={() => setSyncModalOpen(true)}
                  onSelectFragrance={handleSelectFragrance}
                  onExploreAccord={handleExploreAccord}
                  onExploreRecentReleases={handleExploreRecentReleases}
                />
              )}

              {activeView === 'finder' && (
                <FinderView
                  onSelectFragrance={handleSelectFragrance}
                  isWishlisted={collection.isWishlisted}
                  isOnShelf={collection.isOnShelf}
                  isCompared={collection.isCompared}
                  onToggleWishlist={collection.toggleWishlist}
                  onToggleShelf={collection.toggleShelf}
                  onToggleCompare={collection.toggleCompare}
                  onExploreDiscover={(accord) => handleExploreAccord(accord)}
                />
              )}

              {activeView === 'shelf' && (
                <ShelfView
                  entries={collection.shelf}
                  wishlistEntries={collection.wishlist}
                  authUser={collection.authUser}
                  authProfile={collection.authProfile}
                  syncingCollection={collection.syncingCollection}
                  onOpenAuth={() => openAuthModal('signin')}
                  onOpenAccount={() => handleNavigate('account')}
                  onSelectFragrance={handleSelectFragrance}
                  onUpdateEntry={collection.updateShelfEntry}
                  onLogWear={collection.logShelfWear}
                  onRenameShelfTier={collection.renameShelfTier}
                  onReorderShelf={collection.reorderShelf}
                  onRemove={collection.toggleShelf}
                  onToggleCompare={collection.toggleCompare}
                  isCompared={collection.isCompared}
                  onBrowseCatalog={() => handleNavigate('catalog')}
                  onUpdateWishlistNote={collection.updateWishlistNote}
                  onMoveWishlistToShelf={collection.moveWishlistToShelf}
                  onToggleWishlist={collection.toggleWishlist}
                />
              )}

              {activeView === 'ask' && (
                <AskView
                  shelf={collection.shelf}
                  wishlist={collection.wishlist}
                  compare={collection.compare}
                  onSearchCatalog={handleSearchCatalog}
                  onSelectFragrance={handleSelectFragrance}
                  isWishlisted={collection.isWishlisted}
                  isOnShelf={collection.isOnShelf}
                  isCompared={collection.isCompared}
                  onToggleWishlist={collection.toggleWishlist}
                  onToggleShelf={collection.toggleShelf}
                  onToggleCompare={collection.toggleCompare}
                />
              )}

              {activeView === 'catalog' && (
                <div className="mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
                  {/* Editorial Archive Header */}
                  <section className="mb-8 border-b border-[rgba(28,26,23,0.12)] pb-7">
                    <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                      <div className="max-w-2xl">
                        <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#8C5A32]">
                          Olfactory Encyclopedia
                        </p>
                        <h1 className="mt-1.5 font-display text-4xl font-semibold tracking-tight text-[#1C1A17] sm:text-5xl [text-wrap:balance]">
                          The Fragrance Archive
                        </h1>
                        <p className="mt-2.5 max-w-[58ch] text-sm leading-relaxed text-[#635D54]">
                          Search note pyramids, accord architecture, perfumers, and heritage houses across the indexed collection.
                        </p>
                      </div>

                      <div className="flex flex-col items-start gap-3 lg:items-end">
                        <dl className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#635D54]">
                          <div>
                            <dt className="text-[10px] uppercase tracking-wider text-[#8E867B]">
                              Formulations
                            </dt>
                            <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[#1C1A17]">
                              {dbTotalCount.toLocaleString()}
                            </dd>
                          </div>
                          <div className="h-7 w-px bg-[rgba(28,26,23,0.12)]" aria-hidden="true" />
                          <div>
                            <dt className="text-[10px] uppercase tracking-wider text-[#8E867B]">
                              Houses
                            </dt>
                            <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[#1C1A17]">
                              {dbBrandCount.toLocaleString()}
                            </dd>
                          </div>
                          <div className="h-7 w-px bg-[rgba(28,26,23,0.12)]" aria-hidden="true" />
                          <div>
                            <dt className="text-[10px] uppercase tracking-wider text-[#8E867B]">
                              Bottle Imagery
                            </dt>
                            <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[#1C1A17]">
                              {dbImageCount.toLocaleString()}
                            </dd>
                          </div>
                        </dl>

                        <div className="flex flex-wrap items-center gap-4 text-xs">
                          <button
                            type="button"
                            onClick={() => handleNavigate('discovery')}
                            className="inline-flex items-center gap-1.5 font-medium text-[#635D54] transition-colors hover:text-[#8C5A32]"
                          >
                            <Compass className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                            <span>Scent Wheel</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNavigate('compare')}
                            className="inline-flex items-center gap-1.5 font-medium text-[#635D54] transition-colors hover:text-[#8C5A32]"
                          >
                            <Scale className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                            <span>
                              Compare
                              {collection.compare.length > 0
                                ? ` (${collection.compare.length})`
                                : ''}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPaletteOpen(true)}
                            className="inline-flex items-center gap-1.5 font-medium text-[#635D54] transition-colors hover:text-[#1C1A17]"
                          >
                            <Search className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                            <span>Quick Jump</span>
                            <kbd className="font-mono-tabular text-[10px] text-[#8E867B]">⌘K</kbd>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSyncModalOpen(true)}
                            className="inline-flex items-center gap-1.5 font-medium text-[#635D54] transition-colors hover:text-[#8C5A32]"
                          >
                            <RefreshCw className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                            <span>Sync Releases</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>

                  <CatalogStatusBanner
                    status={status}
                    onRetry={refreshStatusAndFacets}
                    isRefreshing={loadingStatus}
                  />

                  <CatalogFilters
                    filters={filters}
                    facets={facets}
                    onChange={handleFilterChange}
                    onReset={handleResetFilters}
                  />

                  {scentoSearch && scentoSearch.matches.length > 0 && (
                    <section
                      aria-label="Scento editorial matches"
                      className="mb-8 border-y border-[rgba(28,26,23,0.12)] bg-[#EFECE4]/55 px-4 py-4 sm:px-5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <h2 className="text-[11px] font-semibold tracking-wider uppercase text-[#635D54]">
                            Scento Editorial Discovery
                          </h2>
                          {scentoSearch.lede && (
                            <p className="mt-1 text-xs text-[#635D54]">{scentoSearch.lede}</p>
                          )}
                        </div>
                        <span className="text-[11px] text-[#8E867B]">Scento Perfume API</span>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {scentoSearch.matches.slice(0, 4).map((match) => (
                          <div
                            key={match.slug}
                            className="flex items-start justify-between gap-2 border-t border-[rgba(28,26,23,0.12)] pt-3"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const existing = items.find(
                                  (f) =>
                                    f.name.toLowerCase() === match.name.toLowerCase() &&
                                    f.brandName.toLowerCase().includes(match.house.toLowerCase())
                                );
                                if (existing) {
                                  handleSelectFragrance(existing);
                                } else {
                                  setFilters({
                                    ...DEFAULT_FILTERS,
                                    q: match.name,
                                    brand: '',
                                    page: 1,
                                  });
                                  setDebouncedQuery(match.name);
                                }
                              }}
                              className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5A32]"
                            >
                              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-[#635D54]">
                                {match.house}
                              </p>
                              <p className="truncate font-display text-lg font-semibold text-[#1C1A17] hover:text-[#8C5A32]">
                                {match.name}
                              </p>
                              {match.family && (
                                <p className="truncate text-xs text-[#8C5A32]">{match.family}</p>
                              )}
                            </button>
                            {isSafeExternalUrl(match.page) && (
                              <a
                                href={match.page}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${match.name} on Scento`}
                                className="shrink-0 p-1 text-[#8E867B] hover:text-[#1C1A17]"
                              >
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {catalogError && (
                    <div
                      role="alert"
                      className="mb-6 rounded-[2px] border border-[rgba(122,46,29,0.3)] bg-[#FAF0EC] p-4 text-sm text-[#7A2E1D]"
                    >
                      {catalogError}
                    </div>
                  )}

                  {loadingCatalog ? (
                    <div
                      aria-busy="true"
                      aria-label="Loading catalog page"
                      className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4"
                    >
                      {Array.from({ length: 8 }).map((_, idx) => (
                        <div key={idx}>
                          <div className="aspect-[4/5] w-full animate-pulse rounded-[2px] bg-[#EFECE4]" />
                          <div className="mt-3.5 h-3 w-20 animate-pulse bg-[#EFECE4]" />
                          <div className="mt-2 h-6 w-4/5 animate-pulse bg-[#EFECE4]" />
                          <div className="mt-2 h-3 w-3/5 animate-pulse bg-[#EFECE4]" />
                        </div>
                      ))}
                    </div>
                  ) : items.length === 0 ? (
                    <div className="border-y border-[rgba(28,26,23,0.12)] bg-[#FAF8F5] px-6 py-16 text-center">
                      {dbTotalCount === 0 ? (
                        <>
                          <BookOpen className="mx-auto h-8 w-8 text-[#8C5A32]" aria-hidden="true" />
                          <h2 className="mt-3 font-display text-2xl font-semibold text-[#1C1A17]">
                            No Catalog Records Imported Yet
                          </h2>
                          <p className="mx-auto mt-2 max-w-[54ch] text-sm leading-relaxed text-[#635D54]">
                            Configure <code className="font-mono-tabular">DATABASE_URL</code> and run{' '}
                            <code className="font-mono-tabular">npm run setup:catalog</code> to populate the archive.
                          </p>
                        </>
                      ) : (
                        <>
                          <SearchX className="mx-auto h-8 w-8 text-[#8C5A32]" aria-hidden="true" />
                          <h2 className="mt-3 font-display text-2xl font-semibold text-[#1C1A17]">
                            No matching fragrances found
                          </h2>
                          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[#635D54]">
                            Adjust your search terms, year bounds, or accord filters to view more entries from the{' '}
                            {dbTotalCount.toLocaleString()}-fragrance archive.
                          </p>
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="mt-6 inline-flex min-h-[40px] items-center rounded-[2px] bg-[#8C5A32] px-5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF8F5] hover:bg-[#734826]"
                          >
                            Clear All Filters
                          </button>
                        </>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="mb-5 flex items-center justify-between text-xs text-[#635D54]">
                        <p>
                          <span className="font-mono-tabular font-semibold text-[#1C1A17]">
                            {total.toLocaleString()}
                          </span>{' '}
                          {total === 1 ? 'result' : 'results'} matching current criteria
                        </p>
                        <p className="font-mono-tabular">
                          Page {filters.page} of {totalPages}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                        {items.map((fragrance) => (
                          <FragranceCard
                            key={fragrance.id}
                            fragrance={fragrance}
                            scento={fragrance.scento ?? scentoById[fragrance.id] ?? null}
                            onSelect={handleSelectFragrance}
                            isWishlisted={collection.isWishlisted(fragrance.id)}
                            isOnShelf={collection.isOnShelf(fragrance.id)}
                            isCompared={collection.isCompared(fragrance.id)}
                            onToggleWishlist={collection.toggleWishlist}
                            onToggleShelf={collection.toggleShelf}
                            onToggleCompare={collection.toggleCompare}
                          />
                        ))}
                      </div>

                      <PaginationBar
                        page={filters.page}
                        pageSize={filters.pageSize}
                        total={total}
                        totalPages={totalPages}
                        onPageChange={(nextPage) => {
                          handleFilterChange({ page: nextPage });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      />
                    </>
                  )}
                </div>
              )}

              {activeView === 'discovery' && (
                <ScentDiscoveryView
                  onSelectFragrance={handleSelectFragrance}
                  onExploreAccord={handleExploreAccord}
                />
              )}

              {activeView === 'stories' && (
                <EditorialStoriesView
                  onExploreAccord={handleExploreAccord}
                  onNavigate={handleNavigate}
                />
              )}

              {activeView === 'dashboard' && (
                <PersonalDashboardView
                  shelf={collection.shelf}
                  wishlist={collection.wishlist}
                  compare={collection.compare}
                  onNavigate={handleNavigate}
                  onSelectFragrance={handleSelectFragrance}
                />
              )}

              {activeView === 'journal' && (
                <WearJournalView
                  shelf={collection.shelf}
                  onSelectFragrance={handleSelectFragrance}
                  onLogWear={collection.logShelfWear}
                  onNavigate={handleNavigate}
                />
              )}

              {activeView === 'profile' && (
                <ScentProfileView
                  shelf={collection.shelf}
                  wishlist={collection.wishlist}
                  onExploreAccord={handleExploreAccord}
                  onNavigate={handleNavigate}
                />
              )}

              {activeView === 'fingerprint' && (
                <FingerprintLabView
                  shelf={collection.shelf}
                  compare={collection.compare}
                  catalogSample={items}
                  onNavigate={handleNavigate}
                />
              )}

              {activeView === 'deals' && (
                <DealIntelligenceView onSearchCatalog={handleSearchCatalog} />
              )}

              {activeView === 'analytics' && (
                <CollectionAnalyticsView
                  shelf={collection.shelf}
                  onNavigate={handleNavigate}
                />
              )}

              {activeView === 'account' && (
                <AccountPortalBridgeView
                  user={collection.authUser}
                  profile={collection.authProfile}
                  authMode={collection.authMode}
                  shelfCount={collection.shelf.length}
                  wishlistCount={collection.wishlist.length}
                  totalWears={collection.shelf.reduce((s, e) => s + (e.wearCount || 0), 0)}
                  onNavigate={handleNavigate}
                  onOpenAuth={(tab) => openAuthModal(tab || 'signin')}
                  onSaveProfile={collection.saveProfile}
                  onSignOut={collection.signOutAndResetLocal}
                />
              )}

              {activeView === 'wishlist' && (
                <div className="mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
                  <WishlistView
                    entries={collection.wishlist}
                    authUser={collection.authUser}
                    onOpenAuth={() => openAuthModal('signin')}
                    onOpenAccount={() => handleNavigate('account')}
                    onSelectFragrance={handleSelectFragrance}
                    onUpdateNote={collection.updateWishlistNote}
                    onMoveToShelf={collection.moveWishlistToShelf}
                    onRemove={collection.toggleWishlist}
                    onToggleCompare={collection.toggleCompare}
                    isCompared={collection.isCompared}
                    onBrowseCatalog={() => handleNavigate('catalog')}
                  />
                </div>
              )}

              {activeView === 'compare' && (
                <div className="mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
                  <CompareView
                    items={collection.compare}
                    onSelectFragrance={handleSelectFragrance}
                    onRemove={collection.toggleCompare}
                    onClearAll={collection.clearCompare}
                    onBrowseCatalog={() => handleNavigate('catalog')}
                  />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="border-t border-[rgba(28,26,23,0.12)] bg-[#EFECE4]/65 py-7 text-[#635D54]">
          <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-4 px-4 text-xs sm:flex-row sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/fragrancelab-horizontal-dark_9cfaef60.png"
                alt="FragranceLab"
                className="h-5 w-auto object-contain opacity-90"
              />
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#635D54]">
                {dbTotalCount.toLocaleString()} indexed fragrances
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5">
              <button
                type="button"
                onClick={() => handleNavigate('catalog')}
                className="whitespace-nowrap transition-colors hover:text-[#8C5A32]"
              >
                Archive
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('finder')}
                className="whitespace-nowrap transition-colors hover:text-[#8C5A32]"
              >
                Scent Finder
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('ask')}
                className="whitespace-nowrap transition-colors hover:text-[#8C5A32]"
              >
                Perfumer AI
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('shelf')}
                className="whitespace-nowrap transition-colors hover:text-[#8C5A32]"
              >
                My Shelf
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('compare')}
                className="whitespace-nowrap transition-colors hover:text-[#8C5A32]"
              >
                Compare
              </button>
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="whitespace-nowrap transition-colors hover:text-[#8C5A32]"
              >
                Sync Releases
              </button>
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-[#8C5A32]"
              >
                <span>Search</span>
                <kbd className="font-mono-tabular text-[10px]">⌘K</kbd>
              </button>
            </div>
          </div>
        </footer>

        <FragranceDetailModal
          fragrance={selectedFragrance}
          initialScento={
            selectedFragrance
              ? (selectedFragrance.scento ?? scentoById[selectedFragrance.id] ?? null)
              : null
          }
          shelfEntries={collection.shelf}
          wishlistEntries={collection.wishlist}
          onClose={handleCloseDetail}
          onSelectSimilar={handleSelectFragrance}
          isWishlisted={collection.isWishlisted}
          isOnShelf={collection.isOnShelf}
          isCompared={collection.isCompared}
          onToggleWishlist={collection.toggleWishlist}
          onToggleShelf={collection.toggleShelf}
          onToggleCompare={collection.toggleCompare}
          onUpdateShelfEntry={collection.updateShelfEntry}
        />

        <AuthModal
          open={authModalOpen}
          initialTab={authModalTab}
          authMode={collection.authMode}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={collection.completeAuthentication}
          onRecoveryComplete={collection.clearRecoveryRequested}
        />

        <ReleaseSyncModal
          open={syncModalOpen}
          onClose={() => setSyncModalOpen(false)}
          onSynced={(queryHint) => {
            refreshStatusAndFacets();
            setSyncRefreshSeq((n) => n + 1);
            if (queryHint) {
              setFilters({ ...DEFAULT_FILTERS, q: queryHint, page: 1 });
              setDebouncedQuery(queryHint);
              setSyncModalOpen(false);
            }
          }}
        />

        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          onNavigate={handleNavigate}
          onSelectFragrance={handleSelectFragrance}
          onSearchCatalog={handleSearchCatalog}
          onOpenSync={() => setSyncModalOpen(true)}
          catalogBrands={facets.brands}
          onSelectBrand={handleSelectBrand}
        />

        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#FAF8F5',
              color: '#1C1A17',
              border: '1px solid rgba(28,26,23,0.16)',
              borderRadius: '2px',
              fontSize: '12px',
              boxShadow: 'none',
            },
          }}
        />
      </div>
    </MotionConfig>
  );
}
