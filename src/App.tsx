import { BookOpen, Compass, ExternalLink, Scale, Search, SearchX, Sparkles } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { AskView } from './components/AskView';
import { AuthModal, type AuthModalTab } from './components/AuthModal';
import { CatalogFilters } from './components/CatalogFilters';
import { CatalogStatusBanner } from './components/CatalogStatusBanner';
import { SemanticMatchPanel } from './components/catalog/SemanticMatchPanel';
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
import { ErrorBoundary } from './components/ErrorBoundary';
import { FinderView } from './components/FinderView';
import { FragranceCard } from './components/FragranceCard';
import { FragranceDetailModal } from './components/FragranceDetailModal';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { LoginView } from './components/LoginView';
import { PaginationBar } from './components/PaginationBar';
import { ShelfView } from './components/ShelfView';
import { WishlistView } from './components/WishlistView';
import {
  DEFAULT_CATALOG_FILTERS,
  useCatalogController,
} from './hooks/useCatalogController';
import { useCollectionStore } from './hooks/useCollectionStore';
import {
  fetchFragranceDetail,
  isSafeExternalUrl,
} from './lib/api';
import {
  ALL_APP_VIEWS,
  applyThemeMode,
  getEnvironmentForView,
  type ThemeMode,
} from './lib/environments';
import type {
  AppView,
  CatalogCategory,
  CatalogQueryFilters,
  Fragrance,
} from './types/fragrance';

const SIDEBAR_RAIL_ITEMS: { id: AppView; label: string; activeViews: AppView[] }[] = [
  { id: 'home', label: 'Trending', activeViews: ['home'] },
  { id: 'catalog', label: 'Archive', activeViews: ['catalog', 'discovery', 'stories'] },
  { id: 'finder', label: 'Finder', activeViews: ['finder'] },
  { id: 'shelf', label: 'Shelf', activeViews: ['shelf', 'wishlist', 'journal', 'profile', 'dashboard'] },
  { id: 'ask', label: 'Advisor', activeViews: ['ask', 'compare', 'fingerprint', 'deals', 'analytics'] },
];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [selectedFragrance, setSelectedFragrance] = useState<Fragrance | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [semanticPanelOpen, setSemanticPanelOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('signin');
  const [themeMode] = useState<ThemeMode>('dark');

  useEffect(() => {
    applyThemeMode(themeMode);
  }, [themeMode]);

  const catalog = useCatalogController(activeView);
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

  // Support deep link ?fragrance=<id> and ?view=<view>
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get('fragrance');
    const viewParam = params.get('view') as AppView | null;
    if (viewParam && ALL_APP_VIEWS.includes(viewParam)) {
      setActiveView(viewParam);
    }
    if (idParam) {
      fetchFragranceDetail(idParam, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted && res.fragrance) {
            setSelectedFragrance(res.fragrance);
          }
        })
        .catch(() => {});
    }
    return () => controller.abort();
  }, []);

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

  const handleFilterChange = useCallback(
    (patch: Partial<CatalogQueryFilters>) => {
      catalog.setFiltersPatch(patch);
    },
    [catalog.setFiltersPatch]
  );

  const handleResetFilters = useCallback(() => {
    catalog.resetFilters();
  }, [catalog.resetFilters]);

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
      catalog.commitFilters({ ...DEFAULT_CATALOG_FILTERS, q: query, page: 1 }, query);
      setActiveView('catalog');
      syncViewInUrl('catalog');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [catalog.commitFilters, syncViewInUrl]
  );

  const handleSelectBrand = useCallback(
    (brandName: string) => {
      catalog.commitFilters({ ...DEFAULT_CATALOG_FILTERS, brand: brandName, page: 1 }, '');
      setActiveView('catalog');
      syncViewInUrl('catalog');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [catalog.commitFilters, syncViewInUrl]
  );

  const handleExploreAccord = useCallback(
    (accord: string, noteQuery?: string) => {
      catalog.commitFilters(
        {
          ...DEFAULT_CATALOG_FILTERS,
          accord,
          note: noteQuery || '',
          page: 1,
        },
        ''
      );
      setActiveView('catalog');
      syncViewInUrl('catalog');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [catalog.commitFilters, syncViewInUrl]
  );

  const handleExploreCategory = useCallback(
    (category: CatalogCategory) => {
      catalog.applyPresetCategory(category);
      setActiveView('catalog');
      syncViewInUrl('catalog');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [catalog.applyPresetCategory, syncViewInUrl]
  );

  const handleExploreRecentReleases = useCallback(() => {
    handleExploreCategory('trending');
  }, [handleExploreCategory]);

  const dbTotalCount = catalog.status?.totalFragrances ?? 0;
  const env = getEnvironmentForView(activeView);
  const isLoginView = activeView === 'login';

  const authDisplayName =
    collection.authProfile?.displayName ||
    collection.authProfile?.username ||
    (collection.authUser?.email?.endsWith('@phone.fraglab.local')
      ? collection.authUser.phone
      : collection.authUser?.email.split('@')[0]) ||
    null;

  return (
    <MotionConfig reducedMotion="user">
      <div className={`min-h-screen flex flex-col ${env.shellClass}`}>
        {!isLoginView && (
          <Header
            activeView={activeView}
            onNavigate={handleNavigate}
            onOpenPalette={() => setPaletteOpen(true)}
            onExploreRecentReleases={handleExploreRecentReleases}
            onOpenAuth={() => handleNavigate('login')}
            isAuthenticated={Boolean(collection.authUser)}
            userDisplayName={authDisplayName}
          />
        )}

        {/* Fixed Disruptor Desktop Structural Sidebar (hidden on LoginView) */}
        {!isLoginView && (
          <aside
            aria-label="Section rail"
            className="fixed bottom-0 right-0 top-[72px] z-30 hidden w-16 flex-col border-l-4 border-black bg-white xl:flex"
          >
            {SIDEBAR_RAIL_ITEMS.map((item) => {
              const isActive = item.activeViews.includes(activeView);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`flex flex-1 items-center justify-center border-b-4 border-black transition-colors last:border-b-0 ${
                    isActive
                      ? 'bg-[#CCFF00] text-black'
                      : 'bg-white text-black hover:bg-black hover:text-[#CCFF00]'
                  }`}
                >
                  <span className="writing-vertical-rl font-mono-tabular text-[11px] font-bold uppercase tracking-[0.16em]">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </aside>
        )}

        <main className={`w-full flex-1 ${isLoginView ? '' : 'xl:pr-16'}`}>
          <ErrorBoundary resetKey={activeView} onResetToHome={() => handleNavigate('home')}>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
              >
                {activeView === 'home' && (
                  <HomeView
                    refreshSeq={catalog.syncRefreshSeq}
                    onNavigate={handleNavigate}
                    onOpenPalette={() => setPaletteOpen(true)}
                    onSearchCatalog={handleSearchCatalog}
                    onSelectFragrance={handleSelectFragrance}
                    onExploreAccord={handleExploreAccord}
                    onExploreCategory={handleExploreCategory}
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
                    themeMode={themeMode}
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
                  <div className="mx-auto w-full max-w-[1380px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
                    <section className="mb-6 border-b-4 border-black pb-5">
                      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                        <div>
                          <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#CCFF00]">
                            Fragrance Catalog
                          </p>
                          <h1 className="mt-1 font-display text-5xl uppercase text-white [text-shadow:4px_4px_0_#000] sm:text-6xl">
                            Archive
                          </h1>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 text-xs">
                          <button
                            type="button"
                            onClick={() => setSemanticPanelOpen((open) => !open)}
                            aria-pressed={semanticPanelOpen}
                            className={`lg-btn inline-flex items-center gap-1.5 px-4 py-2 ${
                              semanticPanelOpen ? 'bg-[#CCFF00] text-black' : ''
                            }`}
                          >
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Semantic Match</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNavigate('discovery')}
                            className="lg-btn inline-flex items-center gap-1.5 px-4 py-2"
                          >
                            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Accord Index</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNavigate('compare')}
                            className="lg-btn inline-flex items-center gap-1.5 px-4 py-2"
                          >
                            <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              Compare
                              {collection.compare.length > 0 ? ` (${collection.compare.length})` : ''}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPaletteOpen(true)}
                            className="lg-btn-primary inline-flex items-center gap-1.5 px-4 py-2"
                          >
                            <Search className="h-3.5 w-3.5" aria-hidden="true" />
                            <kbd className="font-mono-tabular text-[10px]">⌘K</kbd>
                          </button>
                        </div>
                      </div>
                    </section>

                    <CatalogStatusBanner
                      status={catalog.status}
                      onRetry={catalog.refreshStatusAndFacets}
                      isRefreshing={catalog.isCatalogBusy}
                    />

                    {semanticPanelOpen && (
                      <SemanticMatchPanel
                        onSelectFragrance={handleSelectFragrance}
                        isWishlisted={collection.isWishlisted}
                        isOnShelf={collection.isOnShelf}
                        isCompared={collection.isCompared}
                        onToggleWishlist={collection.toggleWishlist}
                        onToggleShelf={collection.toggleShelf}
                        onToggleCompare={collection.toggleCompare}
                        onClose={() => setSemanticPanelOpen(false)}
                      />
                    )}

                    <CatalogFilters
                      filters={catalog.filters}
                      facets={catalog.facets}
                      onChange={handleFilterChange}
                      onReset={handleResetFilters}
                    />

                    {catalog.scentoSearch && catalog.scentoSearch.matches.length > 0 && (
                      <section
                        aria-label="Editorial matches"
                        className="lg-panel mb-8 px-5 py-5"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <h2 className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-black">
                              Editorial Index Matches
                            </h2>
                            {catalog.scentoSearch.lede && (
                              <p className="mt-1 text-xs font-medium text-[#475569]">
                                {catalog.scentoSearch.lede}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                          {catalog.scentoSearch.matches.slice(0, 4).map((match) => (
                            <div
                              key={match.slug}
                              className="flex items-start justify-between gap-2 border-t-4 border-black pt-3"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  const existing = catalog.items.find(
                                    (f) =>
                                      f.name.toLowerCase() === match.name.toLowerCase() &&
                                      f.brandName.toLowerCase().includes(match.house.toLowerCase())
                                  );
                                  if (existing) {
                                    handleSelectFragrance(existing);
                                  } else {
                                    catalog.commitFilters(
                                      {
                                        ...DEFAULT_CATALOG_FILTERS,
                                        q: match.name,
                                        brand: '',
                                        page: 1,
                                      },
                                      match.name
                                    );
                                  }
                                }}
                                className="min-w-0 flex-1 text-left"
                              >
                                <p className="truncate font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#475569]">
                                  {match.house}
                                </p>
                                <p className="truncate font-display text-xl uppercase text-black hover:underline">
                                  {match.name}
                                </p>
                                {match.family && (
                                  <p className="truncate font-mono-tabular text-[11px] font-bold text-black">
                                    {match.family}
                                  </p>
                                )}
                              </button>
                              {isSafeExternalUrl(match.page) && (
                                <a
                                  href={match.page}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Open ${match.name}`}
                                  className="shrink-0 p-1 text-black hover:bg-[#CCFF00]"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {catalog.catalogError && (
                      <div
                        role="alert"
                        className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border-4 border-black bg-[#CCFF00] p-4 text-sm font-bold text-black shadow-[4px_4px_0_0_#000]"
                      >
                        <span>{catalog.catalogError}</span>
                        <button
                          type="button"
                          onClick={catalog.retryCatalog}
                          className="lg-btn px-3 py-1.5 text-xs"
                        >
                          Retry
                        </button>
                      </div>
                    )}

                    {catalog.loadingCatalog ? (
                      <div
                        aria-busy="true"
                        aria-label="Loading catalog page"
                        className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
                      >
                        {Array.from({ length: 8 }).map((_, idx) => (
                          <div
                            key={idx}
                            className="rounded-[8px] border-4 border-black bg-white p-3 shadow-[8px_8px_0_0_#000]"
                          >
                            <div className="aspect-[4/5] w-full animate-pulse rounded-[4px] bg-[#E4E4E7]" />
                            <div className="mt-3.5 h-3 w-20 animate-pulse rounded bg-[#E4E4E7]" />
                            <div className="mt-2 h-6 w-4/5 animate-pulse rounded bg-[#E4E4E7]" />
                            <div className="mt-2 h-3 w-3/5 animate-pulse rounded bg-[#E4E4E7]" />
                          </div>
                        ))}
                      </div>
                    ) : catalog.items.length === 0 ? (
                      <div className="lg-panel px-6 py-16 text-center">
                        {dbTotalCount === 0 ? (
                          <>
                            <BookOpen className="mx-auto h-8 w-8 text-black" aria-hidden="true" />
                            <h2 className="mt-3 font-display text-3xl uppercase text-black">
                              No Fragrances Loaded Yet
                            </h2>
                            <p className="mx-auto mt-2 max-w-[54ch] text-sm text-[#475569]">
                              Catalog entries are currently unavailable. Check back shortly.
                            </p>
                          </>
                        ) : (
                          <>
                            <SearchX className="mx-auto h-8 w-8 text-black" aria-hidden="true" />
                            <h2 className="mt-3 font-display text-3xl uppercase text-black">
                              No matching fragrances found
                            </h2>
                            <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[#475569]">
                              Adjust search terms, year bounds, or accord filters to view more results.
                            </p>
                            <button
                              type="button"
                              onClick={handleResetFilters}
                              className="lg-btn-primary mt-6 inline-flex min-h-[42px] items-center px-6 py-2 text-xs"
                            >
                              Clear All Filters
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="mb-5 flex items-center justify-between font-mono-tabular text-xs font-bold uppercase text-[#E4E4E7]">
                          <p>
                            <span className="text-[#CCFF00]">
                              {catalog.total.toLocaleString()}
                            </span>{' '}
                            {catalog.total === 1 ? 'result' : 'results'}
                          </p>
                          <p>
                            Page {catalog.filters.page} of {catalog.totalPages}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                          {catalog.items.map((fragrance) => (
                            <FragranceCard
                              key={fragrance.id}
                              fragrance={fragrance}
                              scento={fragrance.scento ?? catalog.scentoById[fragrance.id] ?? null}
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
                          page={catalog.filters.page}
                          pageSize={catalog.filters.pageSize}
                          total={catalog.total}
                          totalPages={catalog.totalPages}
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
                    catalogSample={catalog.items}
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
                    onAuthenticated={collection.completeAuthentication}
                    onSaveProfile={collection.saveProfile}
                    onSignOut={collection.signOutAndResetLocal}
                  />
                )}

                {activeView === 'login' && (
                  <LoginView
                    authMode={collection.authMode}
                    onAuthenticated={async (user, profile) => {
                      await collection.completeAuthentication(user, profile);
                      handleNavigate('account');
                    }}
                    onContinueAsGuest={() => handleNavigate('home')}
                  />
                )}

                {activeView === 'wishlist' && (
                  <div className="mx-auto w-full max-w-[1380px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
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
                  <div className="mx-auto w-full max-w-[1380px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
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
          </ErrorBoundary>
        </main>

        {!isLoginView && (
          <footer className="border-t-8 border-black bg-black py-8 text-white xl:pr-16">
            <div className="mx-auto flex max-w-[1380px] flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
              <div className="flex items-center">
                <img
                  src="/assets/aistudio/fragrancelab-horizontal-white_e4f32a71.png"
                  alt="FragranceLab"
                  className="h-7 w-auto object-contain"
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-5 font-mono-tabular text-xs font-bold uppercase">
                <button
                  type="button"
                  onClick={() => handleNavigate('catalog')}
                  className="hover:text-[#CCFF00]"
                >
                  Archive
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('finder')}
                  className="hover:text-[#CCFF00]"
                >
                  Finder
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('ask')}
                  className="hover:text-[#CCFF00]"
                >
                  Advisor
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('shelf')}
                  className="hover:text-[#CCFF00]"
                >
                  Shelf
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('compare')}
                  className="hover:text-[#CCFF00]"
                >
                  Compare
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="inline-flex items-center gap-1 hover:text-[#CCFF00]"
                >
                  <span>Search</span>
                  <kbd className="text-[10px] text-[#CCFF00]">⌘K</kbd>
                </button>
              </div>
            </div>
          </footer>
        )}

        <FragranceDetailModal
          fragrance={selectedFragrance}
          initialScento={
            selectedFragrance
              ? (selectedFragrance.scento ?? catalog.scentoById[selectedFragrance.id] ?? null)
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

        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          onNavigate={handleNavigate}
          onSelectFragrance={handleSelectFragrance}
          onSearchCatalog={handleSearchCatalog}
          onSelectCategory={handleExploreCategory}
          catalogBrands={catalog.facets.brands}
          onSelectBrand={handleSelectBrand}
          themeMode={themeMode}
        />

        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#FFFFFF',
              color: '#000000',
              border: '4px solid #000000',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 700,
              boxShadow: '6px 6px 0 #000000',
            },
          }}
        />
      </div>
    </MotionConfig>
  );
}
