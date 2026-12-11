import { BookOpen, Building2, Compass, Search, SearchX, SlidersHorizontal, Users, WifiOff } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { AboutView } from './components/AboutView';
import { AskView } from './components/AskView';
import { AuthModal, type AuthModalTab } from './components/AuthModal';
import { CatalogFilters } from './components/CatalogFilters';
import { CatalogStatusBanner } from './components/CatalogStatusBanner';
import { SemanticMatchPanel } from './components/catalog/SemanticMatchPanel';
import { CommandPalette } from './components/CommandPalette';
import { CompareView } from './components/CompareView';
import { HousesDirectoryView } from './components/directory/HousesDirectoryView';
import { PerfumersDirectoryView } from './components/directory/PerfumersDirectoryView';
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
import { MobileBottomNav } from './components/MobileBottomNav';
import { PaginationBar } from './components/PaginationBar';
import { ShelfView } from './components/ShelfView';
import { WishlistView } from './components/WishlistView';
import { CompareBottlesIcon, NotePyramidIcon } from './components/icons/FragranceIcons';
import {
  ARCHIVE_PAGE_SIZE_OPTIONS,
  DEFAULT_CATALOG_FILTERS,
  useCatalogController,
} from './hooks/useCatalogController';
import { useCollectionStore } from './hooks/useCollectionStore';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import {
  fetchFragranceDetail,
  isSafeExternalUrl,
} from './lib/api';
import {
  applyThemeMode,
  getEnvironmentForView,
  type ThemeMode,
} from './lib/environments';
import {
  applyRouteSeo,
  buildFragrancePath,
  getPathForView,
  parseLocationRoute,
} from './lib/seo';
import type {
  AppView,
  CatalogCategory,
  CatalogQueryFilters,
  Fragrance,
} from './types/fragrance';

type ArchiveGridDensity = 'auto' | 'cozy' | 'dense';

const ARCHIVE_GRID_STORAGE_KEY = 'fragrancelab_archive_grid_density';

const ARCHIVE_GRID_CLASSES: Record<ArchiveGridDensity, string> = {
  auto: 'grid grid-cols-2 gap-3 min-[480px]:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6',
  cozy: 'grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 sm:gap-5',
  dense: 'grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 sm:gap-3.5',
};

const ARCHIVE_DENSITY_OPTIONS: {
  id: ArchiveGridDensity;
  label: string;
  title: string;
}[] = [
  { id: 'auto', label: 'Auto', title: '2–3 per row on phone, 4–6 on tablet & PC' },
  { id: 'cozy', label: '2–4', title: 'Larger cards: 2 on phone, 3–4 on tablet & PC' },
  { id: 'dense', label: '3–6', title: 'More per row: 3 on phone, 4–6 on tablet & PC' },
];

function readSavedGridDensity(): ArchiveGridDensity {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(ARCHIVE_GRID_STORAGE_KEY);
    if (raw === 'auto' || raw === 'cozy' || raw === 'dense') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

const SIDEBAR_RAIL_ITEMS: { id: AppView; label: string; activeViews: AppView[] }[] = [
  { id: 'home', label: 'Trending', activeViews: ['home'] },
  { id: 'catalog', label: 'Archive', activeViews: ['catalog', 'discovery', 'stories', 'perfumers', 'houses'] },
  { id: 'finder', label: 'Finder', activeViews: ['finder'] },
  { id: 'shelf', label: 'Shelf', activeViews: ['shelf', 'journal', 'profile', 'dashboard'] },
  { id: 'wishlist', label: 'Next Buy', activeViews: ['wishlist'] },
  { id: 'ask', label: 'FragAsk', activeViews: ['ask', 'compare', 'fingerprint', 'deals', 'analytics'] },
];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() => parseLocationRoute().view);
  const [selectedFragrance, setSelectedFragrance] = useState<Fragrance | null>(null);
  const [selectedPerfumer, setSelectedPerfumer] = useState<string | null>(
    () => parseLocationRoute().perfumer
  );
  const [selectedHouse, setSelectedHouse] = useState<string | null>(
    () => parseLocationRoute().house
  );
  const [advisorInitialPrompt, setAdvisorInitialPrompt] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [semanticPanelOpen, setSemanticPanelOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('signin');
  const [themeMode] = useState<ThemeMode>('dark');
  const [archiveDensity, setArchiveDensity] = useState<ArchiveGridDensity>(readSavedGridDensity);

  useEffect(() => {
    applyThemeMode(themeMode);
  }, [themeMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ARCHIVE_GRID_STORAGE_KEY, archiveDensity);
    } catch {
      // ignore storage errors
    }
  }, [archiveDensity]);

  const catalog = useCatalogController(activeView);
  const collection = useCollectionStore();
  const network = useNetworkStatus();
  const archiveGridClass = ARCHIVE_GRID_CLASSES[archiveDensity];
  const [slowCatalog, setSlowCatalog] = useState(false);

  useEffect(() => {
    if (!catalog.loadingCatalog) {
      setSlowCatalog(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowCatalog(true), 2500);
    return () => window.clearTimeout(timer);
  }, [catalog.loadingCatalog]);

  useEffect(() => {
    applyRouteSeo({ view: activeView, fragrance: selectedFragrance });
  }, [activeView, selectedFragrance]);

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

  const syncUrlState = useCallback(
    (
      view: AppView,
      fragrance: Fragrance | null = null,
      replace = false,
      directoryTarget?: { perfumer?: string | null; house?: string | null }
    ) => {
      if (typeof window === 'undefined') return;
      let targetPath = fragrance ? buildFragrancePath(fragrance) : getPathForView(view);
      if (!fragrance && view === 'perfumers' && directoryTarget?.perfumer) {
        targetPath = `/perfumers?perfumer=${encodeURIComponent(directoryTarget.perfumer)}`;
      } else if (!fragrance && view === 'houses' && directoryTarget?.house) {
        targetPath = `/houses?house=${encodeURIComponent(directoryTarget.house)}`;
      }
      const currentPath = window.location.pathname + window.location.search;
      if (currentPath === targetPath) return;
      const hash = window.location.hash || '';
      const nextUrl = `${targetPath}${hash}`;
      if (replace) {
        window.history.replaceState({}, '', nextUrl);
      } else {
        window.history.pushState({}, '', nextUrl);
      }
    },
    []
  );

  // Support deep links (/fragrance/<slug>--<id>, /archive, /perfumers, /houses, ?view=, ?fragrance=) & browser Back/Forward
  useEffect(() => {
    const controller = new AbortController();
    const initial = parseLocationRoute();
    setActiveView(initial.view);
    setSelectedPerfumer(initial.perfumer);
    setSelectedHouse(initial.house);

    const search = window.location.search;
    const hash = window.location.hash;
    const hasAuthRecoveryState =
      search.includes('recovery=1') ||
      search.includes('code=') ||
      hash.includes('access_token=') ||
      hash.includes('type=recovery') ||
      hash.includes('error=');

    if (initial.fragranceId) {
      fetchFragranceDetail(initial.fragranceId, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted && res.fragrance) {
            setSelectedFragrance(res.fragrance);
            syncUrlState(initial.view, res.fragrance, true);
          }
        })
        .catch(() => {});
    } else if (
      !hasAuthRecoveryState &&
      (search.includes('view=') || search.includes('fragrance='))
    ) {
      syncUrlState(initial.view, null, true, {
        perfumer: initial.perfumer,
        house: initial.house,
      });
    }

    const handlePopState = () => {
      const next = parseLocationRoute();
      setActiveView(next.view);
      setSelectedPerfumer(next.perfumer);
      setSelectedHouse(next.house);
      if (next.fragranceId) {
        fetchFragranceDetail(next.fragranceId)
          .then((res) => {
            setSelectedFragrance(res.fragrance || null);
          })
          .catch(() => setSelectedFragrance(null));
      } else {
        setSelectedFragrance(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      controller.abort();
      window.removeEventListener('popstate', handlePopState);
    };
  }, [syncUrlState]);

  const handleNavigate = useCallback(
    (view: AppView) => {
      setSelectedFragrance(null);
      setSelectedPerfumer(null);
      setSelectedHouse(null);
      setActiveView(view);
      syncUrlState(view, null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncUrlState]
  );

  const handleOpenPerfumer = useCallback(
    (perfumerName: string | null) => {
      setSelectedFragrance(null);
      setSelectedHouse(null);
      setSelectedPerfumer(perfumerName);
      setActiveView('perfumers');
      syncUrlState('perfumers', null, false, { perfumer: perfumerName });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncUrlState]
  );

  const handleOpenHouse = useCallback(
    (houseName: string | null) => {
      setSelectedFragrance(null);
      setSelectedPerfumer(null);
      setSelectedHouse(houseName);
      setActiveView('houses');
      syncUrlState('houses', null, false, { house: houseName });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncUrlState]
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

  const handleSelectFragrance = useCallback(
    (fragrance: Fragrance) => {
      setSelectedFragrance(fragrance);
      syncUrlState(activeView, fragrance);
    },
    [activeView, syncUrlState]
  );

  const handleCloseDetail = useCallback(() => {
    setSelectedFragrance(null);
    syncUrlState(activeView, null, false, {
      perfumer: selectedPerfumer,
      house: selectedHouse,
    });
  }, [activeView, selectedHouse, selectedPerfumer, syncUrlState]);

  const handleSearchCatalog = useCallback(
    (query: string) => {
      catalog.commitFilters(
        { ...DEFAULT_CATALOG_FILTERS, q: query, page: 1, pageSize: catalog.filters.pageSize },
        query
      );
      setSelectedFragrance(null);
      setActiveView('catalog');
      syncUrlState('catalog', null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [catalog.commitFilters, catalog.filters.pageSize, syncUrlState]
  );

  const handleExploreAccord = useCallback(
    (accord: string, noteQuery?: string) => {
      catalog.commitFilters(
        {
          ...DEFAULT_CATALOG_FILTERS,
          accord,
          note: noteQuery || '',
          page: 1,
          pageSize: catalog.filters.pageSize,
        },
        ''
      );
      setSelectedFragrance(null);
      setActiveView('catalog');
      syncUrlState('catalog', null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [catalog.commitFilters, catalog.filters.pageSize, syncUrlState]
  );

  const handleExploreCategory = useCallback(
    (category: CatalogCategory) => {
      catalog.applyPresetCategory(category);
      setSelectedFragrance(null);
      setActiveView('catalog');
      syncUrlState('catalog', null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [catalog.applyPresetCategory, syncUrlState]
  );

  const dbTotalCount = catalog.status?.totalFragrances ?? 0;
  const env = getEnvironmentForView(activeView);
  const isLoginView = activeView === 'login';

  const authFallbackLabel =
    (collection.authUser?.email?.endsWith('@phone.fraglab.local')
      ? collection.authUser.phone
      : collection.authUser?.email.split('@')[0]) || null;

  return (
    <MotionConfig reducedMotion="user">
      <div className={`min-h-screen flex flex-col ${env.shellClass}`}>
        {!isLoginView && (
          <Header
            activeView={activeView}
            onNavigate={handleNavigate}
            onOpenPalette={() => setPaletteOpen(true)}
            onOpenAuth={() => handleNavigate('login')}
            onSignOut={() => {
              void collection.signOutAndResetLocal();
              handleNavigate('home');
            }}
            isAuthenticated={Boolean(collection.authUser)}
            userDisplayName={collection.authProfile?.displayName ?? null}
            userUsername={collection.authProfile?.username ?? null}
            userAvatarUrl={collection.authProfile?.avatarUrl ?? null}
            userFallbackLabel={authFallbackLabel}
            nextBuyCount={collection.wishlist.length}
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
                <a
                  key={item.id}
                  href={getPathForView(item.id)}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      handleNavigate(item.id);
                    }
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-1 items-center justify-center border-b-4 border-black transition-colors last:border-b-0 ${
                    isActive
                      ? 'bg-[#CCFF00] text-black'
                      : 'bg-white text-black hover:bg-black hover:text-[#CCFF00]'
                  }`}
                >
                  <span
                    className={`writing-vertical-rl font-mono-tabular text-[11px] font-bold tracking-[0.16em] ${
                      item.id === 'ask' ? '' : 'uppercase'
                    }`}
                  >
                    {item.label}
                  </span>
                </a>
              );
            })}
          </aside>
        )}

        <main className={`w-full flex-1 ${isLoginView ? '' : 'pb-16 lg:pb-0 xl:pr-16'}`}>
          {!network.isOnline && (
            <div
              role="status"
              className="border-b-4 border-black bg-[#CCFF00] px-4 py-2 text-center font-mono-tabular text-xs font-bold text-black"
            >
              <span className="inline-flex items-center gap-2">
                <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>You are offline — saved Shelf &amp; Next Buy items remain available.</span>
              </span>
            </div>
          )}

          {collection.sessionExpired && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 border-b-4 border-black bg-white px-4 py-2.5 text-xs font-bold text-black sm:px-6"
            >
              <span>Session expired — your local Shelf &amp; Next Buy drafts are preserved.</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="lg-btn-primary px-3 py-1 text-[11px]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={collection.dismissSessionExpired}
                  className="lg-btn px-2.5 py-1 text-[11px]"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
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
                    onUpdateWishlistEntry={collection.updateWishlistEntry}
                    onMoveWishlistToShelf={collection.moveWishlistToShelf}
                    onToggleWishlist={collection.toggleWishlist}
                    onConsultNextBuy={() => {
                      setAdvisorInitialPrompt(
                        'Which perfume from my Next Buy list should I buy first based on my shelf?'
                      );
                      handleNavigate('ask');
                    }}
                  />
                )}

                {activeView === 'ask' && (
                  <AskView
                    shelf={collection.shelf}
                    wishlist={collection.wishlist}
                    compare={collection.compare}
                    isOnline={network.isOnline}
                    initialPrompt={advisorInitialPrompt}
                    onConsumeInitialPrompt={() => setAdvisorInitialPrompt(null)}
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
                  <div className="mx-auto w-full max-w-[1380px] px-3.5 py-4 sm:px-6 sm:py-9 lg:px-8">
                    <section className="mb-3.5 border-b-4 border-black pb-3 sm:mb-6 sm:pb-5">
                      <div className="flex flex-col justify-between gap-2.5 lg:flex-row lg:items-end">
                        <div>
                          <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
                            Fragrance Catalog
                          </p>
                          <h1 className="mt-0.5 font-display text-3xl uppercase text-white [text-shadow:4px_4px_0_#000] sm:mt-1 sm:text-6xl">
                            Archive
                          </h1>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:gap-2.5 sm:text-xs">
                          <button
                            type="button"
                            onClick={() => handleNavigate('finder')}
                            className="lg-btn inline-flex min-h-[34px] items-center gap-1.5 px-2.5 py-1.5 sm:min-h-[40px] sm:px-4 sm:py-2"
                          >
                            <NotePyramidIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>Finder</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSemanticPanelOpen((open) => !open)}
                            aria-pressed={semanticPanelOpen}
                            className={`lg-btn inline-flex min-h-[34px] items-center gap-1.5 px-2.5 py-1.5 sm:min-h-[40px] sm:px-4 sm:py-2 ${
                              semanticPanelOpen ? 'bg-[#CCFF00] text-black' : ''
                            }`}
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Semantic Match</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNavigate('discovery')}
                            className="lg-btn inline-flex min-h-[34px] items-center gap-1.5 px-2.5 py-1.5 sm:min-h-[40px] sm:px-4 sm:py-2"
                          >
                            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Accord Index</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNavigate('perfumers')}
                            className="lg-btn inline-flex min-h-[34px] items-center gap-1.5 px-2.5 py-1.5 sm:min-h-[40px] sm:px-4 sm:py-2"
                          >
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Perfumers</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNavigate('houses')}
                            className="lg-btn inline-flex min-h-[34px] items-center gap-1.5 px-2.5 py-1.5 sm:min-h-[40px] sm:px-4 sm:py-2"
                          >
                            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Houses</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNavigate('compare')}
                            className="lg-btn inline-flex min-h-[34px] items-center gap-1.5 px-2.5 py-1.5 sm:min-h-[40px] sm:px-4 sm:py-2"
                          >
                            <CompareBottlesIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Compare
                              {collection.compare.length > 0 ? ` (${collection.compare.length})` : ''}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPaletteOpen(true)}
                            className="lg-btn-primary desktop-shortcut-only hidden min-h-[40px] items-center gap-1.5 px-3.5 py-2 md:inline-flex md:px-4"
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

                        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:gap-4 lg:grid-cols-4">
                          {catalog.scentoSearch.matches.slice(0, 4).map((match) => (
                            <div
                              key={match.slug}
                              className="flex items-start justify-between gap-2 border-t-2 border-black pt-2.5 sm:border-t-4 sm:pt-3"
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
                                        pageSize: catalog.filters.pageSize,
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
                      <div aria-busy="true" aria-label="Loading catalog page" className="space-y-4">
                        {(slowCatalog || network.isSlowConnection) && (
                          <p
                            role="status"
                            className="rounded-[8px] border-2 border-black bg-[#CCFF00] px-4 py-2.5 font-mono-tabular text-xs font-bold text-black shadow-[4px_4px_0_0_#000]"
                          >
                            Taking longer than usual — archive requests stay active…
                          </p>
                        )}
                        <div className={archiveGridClass}>
                          {Array.from({ length: Math.min(catalog.filters.pageSize, 12) }).map((_, idx) => (
                            <div
                              key={idx}
                              className="rounded-[6px] border-2 border-black bg-white p-2 shadow-[4px_4px_0_0_#000] sm:rounded-[8px] sm:border-4 sm:p-2.5 sm:shadow-[6px_6px_0_0_#000]"
                            >
                              <div className="aspect-[4/5] w-full animate-pulse rounded-[4px] bg-[#E4E4E7]" />
                              <div className="mt-3 h-2.5 w-16 animate-pulse rounded bg-[#E4E4E7]" />
                              <div className="mt-2 h-5 w-4/5 animate-pulse rounded bg-[#E4E4E7]" />
                              <div className="mt-2 h-2.5 w-3/5 animate-pulse rounded bg-[#E4E4E7]" />
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : catalog.items.length === 0 ? (
                      <div className="lg-panel px-6 py-14 text-center">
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
                              Try a popular accord below or clear filters to return to the full archive.
                            </p>
                            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                              {(['woody', 'amber', 'citrus', 'vanilla'] as const).map((accord) => (
                                <button
                                  key={accord}
                                  type="button"
                                  onClick={() => handleExploreAccord(accord)}
                                  className="lg-btn min-h-[38px] px-3.5 py-1.5 font-mono-tabular text-xs capitalize"
                                >
                                  {accord}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => handleExploreCategory('trending')}
                                className="lg-btn min-h-[38px] px-3.5 py-1.5 font-mono-tabular text-xs"
                              >
                                Trending
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={handleResetFilters}
                              className="lg-btn-primary mt-5 inline-flex min-h-[42px] items-center px-6 py-2 text-xs"
                            >
                              Clear All Filters
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-xs font-bold uppercase text-[#E4E4E7]">
                            <p>
                              <span className="text-[#CCFF00]">
                                {catalog.total.toLocaleString()}
                              </span>{' '}
                              {catalog.total === 1 ? 'result' : 'results'}
                            </p>
                            <span aria-hidden="true" className="text-[#71717A]">
                              ·
                            </span>
                            <p>
                              Page {catalog.filters.page} of {catalog.totalPages}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div
                              role="group"
                              aria-label="Cards per row"
                              className="inline-flex items-center gap-1 rounded-[8px] border-2 border-black bg-white p-1 shadow-[3px_3px_0_0_#000]"
                            >
                              {ARCHIVE_DENSITY_OPTIONS.map((opt) => {
                                const active = archiveDensity === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setArchiveDensity(opt.id)}
                                    aria-pressed={active}
                                    title={opt.title}
                                    className={`min-h-[34px] rounded-[4px] px-2.5 font-mono-tabular text-[11px] font-bold uppercase transition-colors sm:min-h-[28px] ${
                                      active
                                        ? 'border-2 border-black bg-[#CCFF00] text-black'
                                        : 'text-[#475569] hover:text-black'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>

                            <div className="flex items-center">
                              <label htmlFor="archive-page-size-select" className="sr-only">
                                Fragrances per page
                              </label>
                              <select
                                id="archive-page-size-select"
                                value={catalog.filters.pageSize}
                                onChange={(e) => {
                                  const nextSize = Number.parseInt(e.target.value, 10);
                                  if (Number.isFinite(nextSize)) {
                                    handleFilterChange({ pageSize: nextSize, page: 1 });
                                  }
                                }}
                                className="lg-input h-11 px-3 font-mono-tabular text-xs font-bold sm:h-10"
                              >
                                {ARCHIVE_PAGE_SIZE_OPTIONS.map((size) => (
                                  <option key={size} value={size}>
                                    Show {size} / page
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>

                        <div className={archiveGridClass}>
                          {catalog.items.map((fragrance, idx) => (
                            <FragranceCard
                              key={fragrance.id}
                              fragrance={fragrance}
                              scento={fragrance.scento ?? catalog.scentoById[fragrance.id] ?? null}
                              priority={idx < 6}
                              compact={archiveDensity === 'dense'}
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
                          pageSizeOptions={ARCHIVE_PAGE_SIZE_OPTIONS}
                          onPageSizeChange={(nextSize) =>
                            handleFilterChange({ pageSize: nextSize, page: 1 })
                          }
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

                {activeView === 'perfumers' && (
                  <PerfumersDirectoryView
                    selectedPerfumer={selectedPerfumer}
                    onSelectPerfumer={handleOpenPerfumer}
                    onSelectHouse={(houseName) => handleOpenHouse(houseName)}
                    onSelectFragrance={handleSelectFragrance}
                    isWishlisted={collection.isWishlisted}
                    isOnShelf={collection.isOnShelf}
                    isCompared={collection.isCompared}
                    onToggleWishlist={collection.toggleWishlist}
                    onToggleShelf={collection.toggleShelf}
                    onToggleCompare={collection.toggleCompare}
                  />
                )}

                {activeView === 'houses' && (
                  <HousesDirectoryView
                    selectedHouse={selectedHouse}
                    onSelectHouse={handleOpenHouse}
                    onSelectPerfumer={(perfumerName) => handleOpenPerfumer(perfumerName)}
                    onSelectFragrance={handleSelectFragrance}
                    isWishlisted={collection.isWishlisted}
                    isOnShelf={collection.isOnShelf}
                    isCompared={collection.isCompared}
                    onToggleWishlist={collection.toggleWishlist}
                    onToggleShelf={collection.toggleShelf}
                    onToggleCompare={collection.toggleCompare}
                  />
                )}

                {activeView === 'stories' && (
                  <EditorialStoriesView
                    onExploreAccord={handleExploreAccord}
                    onNavigate={handleNavigate}
                  />
                )}

                {activeView === 'about' && (
                  <AboutView
                    status={catalog.status}
                    facets={catalog.facets}
                    shelfCount={collection.shelf.length}
                    wishlistCount={collection.wishlist.length}
                    onNavigate={handleNavigate}
                    onSelectFragrance={handleSelectFragrance}
                    onSelectHouse={(houseName) => handleOpenHouse(houseName)}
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
                      onUpdateEntry={collection.updateWishlistEntry}
                      onMoveToShelf={collection.moveWishlistToShelf}
                      onRemove={collection.toggleWishlist}
                      onToggleCompare={collection.toggleCompare}
                      isCompared={collection.isCompared}
                      onBrowseCatalog={() => handleNavigate('catalog')}
                      onConsultNextBuy={() => {
                        setAdvisorInitialPrompt(
                          'Which perfume from my Next Buy list should I buy first based on my shelf?'
                        );
                        handleNavigate('ask');
                      }}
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
          <footer className="border-t-8 border-black bg-black py-8 pb-[calc(5.25rem+env(safe-area-inset-bottom))] text-white lg:pb-8 xl:pr-16">
            <div className="mx-auto flex max-w-[1380px] flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
              <div className="flex items-center">
                <img
                  src="/assets/aistudio/fragrancelab-horizontal-white_e4f32a71.png"
                  alt="FragranceLab"
                  width={467}
                  height={128}
                  className="h-7 w-auto object-contain"
                />
              </div>

              <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono-tabular text-xs font-bold uppercase">
                {(
                  [
                    { view: 'catalog', label: 'Archive' },
                    { view: 'perfumers', label: 'Perfumers' },
                    { view: 'houses', label: 'Houses' },
                    { view: 'finder', label: 'Finder' },
                    { view: 'ask', label: 'FragAsk' },
                    { view: 'shelf', label: 'Shelf' },
                    { view: 'wishlist', label: 'Next Buy' },
                    { view: 'compare', label: 'Compare' },
                    { view: 'discovery', label: 'Accords' },
                    { view: 'about', label: 'About' },
                  ] as const
                ).map((item) => (
                  <a
                    key={item.view}
                    href={getPathForView(item.view)}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        handleNavigate(item.view);
                      }
                    }}
                    className={`py-1 hover:text-[#CCFF00] ${item.view === 'ask' ? 'normal-case' : ''}`}
                  >
                    {item.label}
                  </a>
                ))}
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="inline-flex items-center gap-1 py-1 hover:text-[#CCFF00]"
                >
                  <span>Search</span>
                  <kbd className="desktop-shortcut-only hidden text-[10px] text-[#CCFF00] md:inline">⌘K</kbd>
                </button>
              </nav>
            </div>
          </footer>
        )}

        {!isLoginView && (
          <MobileBottomNav
            activeView={activeView}
            onNavigate={handleNavigate}
            nextBuyCount={collection.wishlist.length}
          />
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
          onSelectHouse={(houseName) => handleOpenHouse(houseName)}
          onSelectPerfumer={(perfumerName) => handleOpenPerfumer(perfumerName)}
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
          onSelectBrand={(brandName) => handleOpenHouse(brandName)}
          themeMode={themeMode}
        />

        <Toaster
          position="bottom-right"
          toastOptions={{
            className: 'mb-14 lg:mb-0',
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
