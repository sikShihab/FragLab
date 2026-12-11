import { ArrowRight, ChevronRight, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  fetchDiscoverSections,
  fetchFragranceDetail,
  fetchLivePerfumes,
  isPublicSourceUrl,
  isSafeExternalUrl,
} from '../lib/api';
import { FL_EASE, FL_VIEWPORT_ONCE } from '../lib/environments';
import type {
  AppView,
  CatalogCategory,
  DiscoverSectionsResponse,
  Fragrance,
  LivePerfumeEntry,
  LivePerfumeFeedResponse,
} from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { ScentWheel } from './ScentWheel';
import {
  CompareBottlesIcon,
  FragAskDropIcon,
  NotePyramidIcon,
  ShelfBottleIcon,
} from './icons/FragranceIcons';

interface HomeViewProps {
  refreshSeq?: number;
  onNavigate: (view: AppView) => void;
  onOpenPalette: () => void;
  onSearchCatalog: (query: string) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onExploreAccord: (accord: string, noteQuery?: string) => void;
  onExploreCategory: (category: CatalogCategory) => void;
}

type SectionTabKey = 'trending' | 'popular' | 'og' | 'dupe' | 'niche' | 'designer';
type LiveTabKey = 'trending' | 'newReleases' | 'news';

const SECTION_TABS: { key: SectionTabKey; label: string; category: CatalogCategory }[] = [
  { key: 'trending', label: 'Trending', category: 'trending' },
  { key: 'popular', label: 'Popular', category: 'popular' },
  { key: 'og', label: 'OGs', category: 'og' },
  { key: 'dupe', label: 'Dupes', category: 'dupe' },
  { key: 'niche', label: 'Niche', category: 'niche' },
  { key: 'designer', label: 'Designer', category: 'designer' },
];

const FAMILY_ENTRY_POINTS = [
  { label: 'Woods', accord: 'woody' },
  { label: 'Amber', accord: 'amber' },
  { label: 'Citrus', accord: 'citrus' },
  { label: 'Florals', accord: 'floral' },
  { label: 'Fresh', accord: 'fresh' },
];

export function HomeView({
  refreshSeq = 0,
  onNavigate,
  onOpenPalette,
  onSearchCatalog,
  onSelectFragrance,
  onExploreAccord,
  onExploreCategory,
}: HomeViewProps) {
  const [heroQuery, setHeroQuery] = useState('');
  const [sections, setSections] = useState<DiscoverSectionsResponse | null>(null);
  const [loadingSections, setLoadingSections] = useState(true);
  const [activeTab, setActiveTab] = useState<SectionTabKey>('trending');

  const [liveFeed, setLiveFeed] = useState<LivePerfumeFeedResponse | null>(null);
  const [loadingLive, setLoadingLive] = useState(true);
  const [liveTab, setLiveTab] = useState<LiveTabKey>('trending');
  const [liveSearchInput, setLiveSearchInput] = useState('');
  const [openingId, setOpeningId] = useState<string | null>(null);

  const loadLiveFeed = useCallback(
    async (query: string, refresh: boolean, signal?: AbortSignal) => {
      setLoadingLive(true);
      try {
        const res = await fetchLivePerfumes({ query, refresh }, signal);
        if (!signal?.aborted) {
          setLiveFeed(res);
        }
      } catch {
        if (!signal?.aborted) {
          setLiveFeed(null);
        }
      } finally {
        if (!signal?.aborted) {
          setLoadingLive(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoadingSections(true);
    fetchDiscoverSections(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setSections(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSections(false);
      });

    loadLiveFeed('', false, controller.signal);

    return () => controller.abort();
  }, [refreshSeq, loadLiveFeed]);

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroQuery.trim();
    if (!q) {
      onOpenPalette();
      return;
    }
    setLiveSearchInput(q);
    loadLiveFeed(q, true);
    onSearchCatalog(q);
  };

  const handleLiveSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadLiveFeed(liveSearchInput.trim(), true);
  };

  const handleOpenLivePerfume = async (entry: LivePerfumeEntry) => {
    if (entry.catalogId) {
      setOpeningId(entry.catalogId);
      try {
        const res = await fetchFragranceDetail(entry.catalogId);
        if (res.fragrance) {
          onSelectFragrance(res.fragrance);
          return;
        }
      } catch {
        // Fallback to catalog search below
      } finally {
        setOpeningId(null);
      }
    }
    onSearchCatalog(entry.name);
  };

  const currentTabMeta = SECTION_TABS.find((t) => t.key === activeTab) || SECTION_TABS[0];
  const displayedItems = sections ? sections[activeTab] || [] : [];

  const liveEntries =
    liveTab === 'newReleases'
      ? liveFeed?.newReleases || []
      : liveFeed?.trendingNow || [];
  const liveNews = liveFeed?.news || [];

  const livePriceByCatalogId = new Map<string, string>();
  const livePriceByNameKey = new Map<string, string>();
  if (liveFeed) {
    for (const entry of [...liveFeed.trendingNow, ...liveFeed.newReleases]) {
      if (!entry.priceRange) continue;
      if (entry.catalogId) {
        livePriceByCatalogId.set(entry.catalogId, entry.priceRange);
      }
      livePriceByNameKey.set(
        `${entry.brandName.toLowerCase()}::${entry.name.toLowerCase()}`,
        entry.priceRange
      );
    }
  }

  return (
    <div className="flex flex-col bg-[#121212] text-white">
      {/* 1. Disruptor Industrial Hero */}
      <section className="border-b-8 border-black bg-[#121212] px-4 py-6 md:px-6 md:py-16 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1380px]">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: FL_EASE }}
          >
            <span className="inline-block -rotate-1 rounded-[4px] border-2 border-black bg-white px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.12em] text-black shadow-[3px_3px_0_0_#CCFF00] md:border-4 md:px-4 md:py-1.5 md:text-xs">
              Notes · Dupes · Prices
            </span>

            <h1 className="mt-3.5 max-w-5xl font-display text-[2.45rem] uppercase leading-[0.88] text-white [text-shadow:4px_4px_0_#000] sm:text-6xl md:mt-6 md:text-8xl md:[text-shadow:6px_6px_0_#000] lg:text-[7.25rem]">
              Every Scent, Decoded.
            </h1>

            <p className="mt-2.5 max-w-[46ch] text-sm font-medium leading-snug text-[#E4E4E7] md:mt-5 md:text-lg">
              Trending launches, note pyramids, OG-to-dupe lineage &amp; personal shelf picks.
            </p>

            {/* Compact Single-Row Mobile Search (<768px) -> Brutalist Desktop Search (768px+) */}
            <form
              onSubmit={handleHeroSubmit}
              className="mt-5 flex max-w-3xl flex-row items-center overflow-hidden rounded-[12px] border border-[#2E2E2E] bg-[#181818] md:mt-8 md:rounded-[8px] md:border-4 md:border-black md:bg-white md:shadow-[8px_8px_0_0_#CCFF00]"
            >
              <label htmlFor="hero-search-input" className="sr-only">
                Search perfumes, notes, dupes, or live prices
              </label>
              <div className="flex min-w-0 flex-1 items-center">
                <Search
                  className="ml-3.5 h-4 w-4 shrink-0 text-[#A1A1AA] md:ml-4 md:text-[#475569]"
                  aria-hidden="true"
                />
                <input
                  id="hero-search-input"
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Search perfumes, notes, dupes..."
                  className="compact-hero-input h-11 min-w-0 flex-1 bg-transparent px-2.5 text-sm font-medium text-white placeholder:text-[#A1A1AA] focus:outline-none md:h-14 md:bg-white md:px-3 md:font-mono-tabular md:font-bold md:uppercase md:tracking-[0.06em] md:text-black md:placeholder:text-[#475569]"
                />
              </div>
              <button
                type="submit"
                aria-label="Run search"
                className="flex h-11 w-11 shrink-0 items-center justify-center bg-[#c8f500] text-black transition-colors hover:bg-black hover:text-[#c8f500] md:h-14 md:w-auto md:gap-2 md:border-l-4 md:border-black md:bg-[#CCFF00] md:px-6"
              >
                <span className="hidden font-mono-tabular text-xs font-bold uppercase tracking-[0.1em] md:inline">
                  Run Search
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-2 md:mt-7 md:gap-3">
              <button
                type="button"
                onClick={() => onNavigate('catalog')}
                className="lg-btn-primary inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 px-3 text-[10px] whitespace-nowrap md:min-h-[44px] md:flex-initial md:gap-2 md:px-6 md:text-xs"
              >
                <span>Browse Archive</span>
                <ArrowRight className="h-3 w-3 shrink-0 md:h-3.5 md:w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('finder')}
                className="lg-btn inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 px-3 text-[10px] whitespace-nowrap md:min-h-[44px] md:flex-initial md:gap-2 md:px-5 md:text-xs"
              >
                <NotePyramidIcon className="h-3.5 w-3.5 shrink-0 text-black md:h-4 md:w-4" />
                <span>Scent Finder</span>
              </button>

              <button
                type="button"
                onClick={onOpenPalette}
                aria-label="Open quick command search"
                className="lg-btn desktop-shortcut-only hidden min-h-[44px] items-center justify-center gap-2 px-4 text-xs md:inline-flex"
              >
                <Search className="h-3.5 w-3.5 text-black" aria-hidden="true" />
                <kbd className="font-mono-tabular text-[11px]">⌘K</kbd>
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t-4 border-black pt-4 md:mt-9 md:gap-x-5 md:pt-5">
              <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.16em] text-[#CCFF00]">
                Accords
              </span>
              {FAMILY_ENTRY_POINTS.map((fam) => (
                <button
                  key={fam.accord}
                  type="button"
                  onClick={() => onExploreAccord(fam.accord)}
                  className="editorial-rule-link pb-0.5 font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] text-white hover:text-[#CCFF00]"
                >
                  {fam.label}
                </button>
              ))}
              <span aria-hidden="true" className="hidden text-[#52525B] sm:inline">
                |
              </span>
              <button
                type="button"
                onClick={() => onNavigate('perfumers')}
                className="editorial-rule-link pb-0.5 font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] text-[#CCFF00] hover:text-white"
              >
                Perfumers
              </button>
              <button
                type="button"
                onClick={() => onNavigate('houses')}
                className="editorial-rule-link pb-0.5 font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] text-[#CCFF00] hover:text-white"
              >
                Houses
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="editorial-rule-link pb-0.5 font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] text-white hover:text-[#CCFF00]"
              >
                About
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. Live Scraped Trending, Launches, Prices & News (Volt Green Section) */}
      <section className="border-b-8 border-black bg-[#CCFF00] px-3.5 py-6 text-black sm:px-6 sm:py-14 lg:px-8">
        <div className="mx-auto max-w-[1380px]">
          <div className="flex flex-col justify-between gap-3 border-b-4 border-black pb-4 sm:gap-5 sm:pb-6 lg:flex-row lg:items-end">
            <div>
              <h2 className="font-display text-3xl uppercase leading-[0.88] text-black sm:text-6xl">
                Trending &amp; Launches
              </h2>
              {liveFeed?.query && (
                <p className="mt-1 font-mono-tabular text-[11px] font-bold text-black sm:mt-1.5 sm:text-xs">
                  Query: “{liveFeed.query}”
                </p>
              )}
            </div>

            <form
              onSubmit={handleLiveSearchSubmit}
              className="flex w-full items-center gap-2 sm:w-auto"
            >
              <input
                type="text"
                value={liveSearchInput}
                onChange={(e) => setLiveSearchInput(e.target.value)}
                placeholder="Filter live prices or releases..."
                aria-label="Search live perfume prices and trends"
                className="lg-input h-8 min-w-0 flex-1 px-2.5 font-mono-tabular text-xs font-normal text-black sm:h-11 sm:min-w-[230px] sm:px-3"
              />
              <button
                type="submit"
                disabled={loadingLive}
                className="lg-btn inline-flex h-8 shrink-0 items-center justify-center gap-1.5 px-2.5 text-[10px] disabled:opacity-60 sm:h-11 sm:gap-2 sm:px-4 sm:text-xs"
              >
                <Search className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span>
                  Fetch<span className="hidden sm:inline"> Live</span>
                </span>
              </button>
              <button
                type="button"
                disabled={loadingLive}
                onClick={() => {
                  loadLiveFeed(liveSearchInput.trim(), true);
                  toast('Scraping latest public perfume data');
                }}
                aria-label="Refresh live scraped perfume data"
                className="lg-btn inline-flex h-8 w-8 shrink-0 items-center justify-center gap-2 text-[10px] disabled:opacity-60 sm:h-11 sm:w-auto sm:px-4 sm:text-xs"
              >
                <RefreshCw
                  className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${loadingLive ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </form>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 sm:mt-6 sm:gap-4">
            <div
              role="tablist"
              aria-label="Live scraped perfume feed"
              className="lg-pill-track no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto p-1"
            >
              {[
                {
                  key: 'trending' as LiveTabKey,
                  label: `Trending Now${liveFeed ? ` (${liveFeed.trendingNow.length})` : ''}`,
                },
                {
                  key: 'newReleases' as LiveTabKey,
                  label: `New Drops${liveFeed ? ` (${liveFeed.newReleases.length})` : ''}`,
                },
                {
                  key: 'news' as LiveTabKey,
                  label: `Fragrance News${liveFeed ? ` (${liveFeed.news.length})` : ''}`,
                },
              ].map((tab) => {
                const active = liveTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLiveTab(tab.key)}
                    className={`lg-pill shrink-0 px-2.5 py-1.5 text-[11px] whitespace-nowrap sm:px-4 sm:py-2 sm:text-xs ${
                      active ? 'lg-pill-active' : 'text-[#475569] hover:text-black'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {liveFeed?.fetchedAt && (
              <span className="font-mono-tabular text-[10px] font-bold uppercase text-black sm:text-[11px]">
                Fetched {new Date(liveFeed.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>

          {loadingLive ? (
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-5 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-56 animate-pulse rounded-[8px] border-2 border-black bg-white p-3 shadow-[4px_4px_0_0_#000] sm:h-72 sm:border-4 sm:p-5 sm:shadow-[8px_8px_0_0_#000]"
                />
              ))}
            </div>
          ) : liveFeed && liveFeed.status !== 'ok' ? (
            <div className="mt-4 rounded-[8px] border-2 border-black bg-white p-4 text-black shadow-[4px_4px_0_0_#000] sm:mt-6 sm:border-4 sm:p-6 sm:shadow-[8px_8px_0_0_#000]">
              <p className="font-mono-tabular text-xs font-bold uppercase tracking-[0.1em]">
                Public Feed Status
              </p>
              <p className="mt-2 text-sm font-medium text-[#475569]">
                {liveFeed.message || 'Live public database feed is temporarily unavailable.'}
              </p>
            </div>
          ) : liveTab === 'news' ? (
            liveNews.length === 0 ? (
              <div className="mt-4 rounded-[8px] border-2 border-black bg-white p-4 text-sm font-bold text-black shadow-[4px_4px_0_0_#000] sm:mt-6 sm:border-4 sm:p-6 sm:shadow-[8px_8px_0_0_#000]">
                No scraped news headlines matched this query. Try clearing the search filter or refreshing.
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-5">
                {liveNews.map((item, idx) => (
                  <article
                    key={`${item.headline}-${idx}`}
                    className="flex min-w-0 flex-col justify-between rounded-[8px] border-2 border-black bg-white p-3 text-black shadow-[4px_4px_0_0_#000] sm:border-4 sm:p-5 sm:shadow-[8px_8px_0_0_#000]"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1 font-mono-tabular text-[9px] font-bold uppercase text-[#475569] sm:gap-2 sm:text-[10px]">
                        <span className="truncate rounded-[4px] border-2 border-black bg-[#CCFF00] px-1.5 py-0.5 text-black sm:px-2">
                          {item.sourceName || 'News'}
                        </span>
                        {item.publishedHint && <span className="truncate">{item.publishedHint}</span>}
                      </div>
                      <h3 className="mt-2 line-clamp-3 font-display text-base uppercase leading-tight text-black sm:mt-3 sm:line-clamp-none sm:text-2xl">
                        {item.headline}
                      </h3>
                      <p className="mt-1.5 line-clamp-3 text-[11px] leading-snug text-[#334155] sm:mt-2 sm:line-clamp-none sm:text-xs sm:leading-relaxed">
                        {item.summary}
                      </p>
                    </div>
                    {item.url && isPublicSourceUrl(item.url) && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1 font-mono-tabular text-[10px] font-bold uppercase underline decoration-2 underline-offset-4 hover:text-[#475569] sm:mt-4 sm:gap-1.5 sm:text-xs"
                      >
                        <span>Read Article</span>
                        <ExternalLink className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            )
          ) : liveEntries.length === 0 ? (
            <div className="mt-4 rounded-[8px] border-2 border-black bg-white p-4 text-sm font-bold text-black shadow-[4px_4px_0_0_#000] sm:mt-6 sm:border-4 sm:p-6 sm:shadow-[8px_8px_0_0_#000]">
              No live entries matched. Try a broader term or click Refresh.
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-5 lg:grid-cols-4">
                {liveEntries.map((item, idx) => {
                  const safeImgUrl = item.imageUrl && isSafeExternalUrl(item.imageUrl) ? item.imageUrl : null;
                  const safeSourceUrl =
                    item.sourceUrl && isPublicSourceUrl(item.sourceUrl) ? item.sourceUrl : null;
                  return (
                    <article
                      key={`${item.brandName}-${item.name}-${idx}`}
                      className="flex h-full min-w-0 flex-col justify-between rounded-[6px] border-2 border-black bg-white p-2.5 text-black shadow-[4px_4px_0_0_#000] transition-transform hover:-translate-y-1 sm:rounded-[8px] sm:border-4 sm:p-4 sm:shadow-[8px_8px_0_0_#000]"
                    >
                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-1 sm:mb-3 sm:gap-2">
                          <span className="truncate rounded-[4px] border-2 border-black bg-[#CCFF00] px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase text-black sm:px-2 sm:text-[10px]">
                            {item.category.replace('_', ' ')}
                          </span>
                          {item.priceRange && (
                            <span className="truncate rounded-[4px] border-2 border-black bg-black px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold text-[#CCFF00] sm:px-2.5 sm:text-[10px]">
                              {item.priceRange}
                            </span>
                          )}
                        </div>

                        {safeImgUrl && (
                          <div className="mb-2 sm:mb-3">
                            <FragranceImageFrame
                              name={item.name}
                              brandName={item.brandName}
                              image={{
                                id: idx + 1,
                                imageUrl: safeImgUrl,
                                sourceType: 'development_reference',
                                licenseStatus: 'reference_only',
                                isDevOnly: false,
                                attribution: item.brandName,
                              }}
                              size="card"
                              priority={idx < 4}
                            />
                          </div>
                        )}

                        <div className="flex items-baseline justify-between gap-1.5">
                          <p className="min-w-0 truncate font-mono-tabular text-[10px] font-medium uppercase text-[#475569] sm:text-[11px]">
                            {item.brandName}
                          </p>
                          {item.releaseYear && (
                            <span className="shrink-0 font-mono-tabular text-[10px] font-normal text-[#475569] sm:text-[11px]">
                              {item.releaseYear}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-1 line-clamp-2 font-display text-base uppercase leading-tight text-black sm:text-2xl">
                          {item.name}
                        </h3>

                        {item.notesSummary && (
                          <p className="mt-1.5 truncate font-mono-tabular text-[10px] font-normal text-[#475569] sm:mt-2 sm:text-[11px]">
                            {item.notesSummary}
                          </p>
                        )}

                        <p className="mt-1.5 line-clamp-2 text-[11px] font-normal leading-snug text-[#334155] sm:mt-2 sm:line-clamp-none sm:text-xs sm:leading-relaxed">
                          {item.reason}
                        </p>

                        {item.dupeOf && (
                          <p className="mt-1.5 inline-block max-w-full truncate rounded-[4px] border-2 border-black bg-[#CCFF00] px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase text-black sm:mt-2 sm:px-2 sm:text-[10px]">
                            Dupe of {item.dupeOf}
                          </p>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center gap-1.5 sm:mt-4 sm:gap-2">
                        <button
                          type="button"
                          disabled={Boolean(openingId && openingId === item.catalogId)}
                          onClick={() => handleOpenLivePerfume(item)}
                          className="lg-btn inline-flex h-7 flex-1 items-center justify-center gap-1 px-2 text-[10px] sm:h-10 sm:gap-1.5 sm:text-xs"
                        >
                          <span>
                            {openingId && openingId === item.catalogId
                              ? 'Opening…'
                              : item.catalogId
                              ? 'Inspect'
                              : 'Find Match'}
                          </span>
                          <ArrowRight className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                        </button>
                        {safeSourceUrl && (
                          <a
                            href={safeSourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open live source for ${item.name}`}
                            className="lg-btn inline-flex h-7 w-7 shrink-0 items-center justify-center sm:h-10 sm:w-10"
                          >
                            <ExternalLink className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {liveTab === 'trending' && liveNews.length > 0 && (
                <div className="mt-6 border-t-4 border-black pt-5 sm:mt-8 sm:pt-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
                    <h3 className="font-display text-2xl uppercase leading-none text-black sm:text-3xl">
                      Latest Fragrance Headlines
                    </h3>
                    <button
                      type="button"
                      onClick={() => setLiveTab('news')}
                      className="lg-btn inline-flex h-8 items-center gap-1.5 px-2.5 text-[10px] sm:h-auto sm:px-3.5 sm:py-1.5 sm:text-xs"
                    >
                      <span>All News ({liveNews.length})</span>
                      <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                    {liveNews.slice(0, 2).map((item, idx) => (
                      <article
                        key={`${item.headline}-strip-${idx}`}
                        className="flex min-w-0 flex-col justify-between rounded-[8px] border-2 border-black bg-white p-2.5 text-black shadow-[4px_4px_0_0_#000] sm:border-4 sm:p-4 sm:shadow-[6px_6px_0_0_#000]"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-1 font-mono-tabular text-[9px] font-bold uppercase text-[#475569] sm:gap-2 sm:text-[10px]">
                            <span className="truncate">{item.sourceName}</span>
                            {item.publishedHint && <span className="truncate">{item.publishedHint}</span>}
                          </div>
                          <h4 className="mt-1 line-clamp-3 font-display text-sm uppercase leading-tight text-black sm:mt-1.5 sm:line-clamp-none sm:text-xl">
                            {item.headline}
                          </h4>
                          <p className="mt-1 line-clamp-2 text-[11px] text-[#334155] sm:mt-1.5 sm:text-xs">
                            {item.summary}
                          </p>
                        </div>
                        {item.url && isPublicSourceUrl(item.url) && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 font-mono-tabular text-[10px] font-bold uppercase underline decoration-2 underline-offset-4 hover:text-[#475569] sm:mt-3 sm:text-[11px]"
                          >
                            <span>Read Source</span>
                            <ExternalLink className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
                          </a>
                        )}
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {liveFeed && liveFeed.sources.some((src) => isPublicSourceUrl(src.uri)) && (
            <div className="mt-7 flex flex-wrap items-center gap-2 border-t-4 border-black pt-4">
              <span className="font-mono-tabular text-[11px] font-bold uppercase text-black">
                Public Sources:
              </span>
              {liveFeed.sources
                .filter((src) => isPublicSourceUrl(src.uri))
                .slice(0, 8)
                .map((src, i) => (
                  <a
                    key={`${src.uri}-${i}`}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[4px] border-2 border-black bg-white px-2.5 py-1 font-mono-tabular text-[10px] font-bold uppercase text-black hover:bg-black hover:text-[#CCFF00]"
                  >
                    <span className="max-w-[180px] truncate">{src.title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Catalog Index Matrix: Trending · Popular · OGs · Dupes · Niche · Designer */}
      <section className="border-b-8 border-black bg-[#121212] px-3.5 py-7 text-white sm:px-6 sm:py-14 lg:px-8">
        <div className="mx-auto max-w-[1380px]">
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4 sm:gap-4 sm:pb-8">
            <div
              role="tablist"
              aria-label="Curated fragrance tiers"
              className="lg-pill-track no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto p-1"
            >
              {SECTION_TABS.map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.key)}
                    className={`lg-pill shrink-0 px-2.5 py-1.5 text-[11px] whitespace-nowrap sm:px-4 sm:py-2 sm:text-xs ${
                      active ? 'lg-pill-active' : 'text-[#475569] hover:text-black'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onExploreCategory(currentTabMeta.category)}
              className="lg-btn-primary inline-flex h-8 items-center gap-1.5 px-3 text-[10px] sm:h-11 sm:gap-2 sm:px-5 sm:text-xs"
            >
              <span>All {currentTabMeta.label}</span>
              <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
            {loadingSections
              ? Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-[6px] border-2 border-black bg-white p-2 shadow-[4px_4px_0_0_#000] sm:rounded-[8px] sm:border-4 sm:p-3 sm:shadow-[8px_8px_0_0_#000]"
                  >
                    <div className="aspect-[4/5] w-full animate-pulse rounded-[4px] bg-[#E4E4E7]" />
                    <div className="mt-3 h-3 w-20 animate-pulse rounded bg-[#E4E4E7]" />
                    <div className="mt-2 h-5 w-36 animate-pulse rounded bg-[#E4E4E7]" />
                  </div>
                ))
              : displayedItems.slice(0, 8).map((item, idx) => {
                  const notePreview =
                    item.topNotes.length > 0 && item.baseNotes.length > 0
                      ? [...item.topNotes.slice(0, 2), ...item.baseNotes.slice(0, 1)].join(' · ')
                      : item.allNotes.slice(0, 3).join(' · ');

                  const moodTag = item.mainAccords[0] || null;
                  const cls = item.classification;
                  const lineageHint = cls?.inspiredBy
                    ? `Dupe of ${cls.inspiredBy.brandName} ${cls.inspiredBy.name}`
                    : cls?.dupes && cls.dupes.length > 0
                    ? `OG · ${cls.dupes.length} ${cls.dupes.length === 1 ? 'dupe' : 'dupes'}`
                    : null;
                  const matchedPrice =
                    livePriceByCatalogId.get(item.id) ||
                    livePriceByNameKey.get(`${item.brandName.toLowerCase()}::${item.name.toLowerCase()}`) ||
                    null;

                  return (
                    <motion.button
                      key={`${activeTab}-${item.id}`}
                      type="button"
                      initial={{ opacity: 0, y: 6 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={FL_VIEWPORT_ONCE}
                      transition={{ duration: 0.18, delay: Math.min(idx * 0.02, 0.12), ease: FL_EASE }}
                      onClick={() => onSelectFragrance(item)}
                      className="group flex h-full flex-col rounded-[6px] border-2 border-black bg-white p-2 text-left text-black shadow-[4px_4px_0_0_#000] transition-transform hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CCFF00] sm:rounded-[8px] sm:border-4 sm:p-3 sm:shadow-[8px_8px_0_0_#000]"
                    >
                      <FragranceImageFrame
                        name={item.name}
                        brandName={item.brandName}
                        image={item.image}
                        size="card"
                        priority={idx < 4}
                        cornerNote={matchedPrice || moodTag}
                      />
                      <div className="mt-2 flex items-baseline justify-between gap-1.5 sm:mt-3 sm:gap-2">
                        <p className="truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.06em] text-[#475569] sm:text-[11px] sm:tracking-[0.1em]">
                          {item.brandName}
                        </p>
                        {item.releaseYear && (
                          <span className="shrink-0 font-mono-tabular text-[10px] font-normal text-[#475569] sm:text-[11px]">
                            {item.releaseYear}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 font-display text-base uppercase leading-tight text-black group-hover:underline sm:truncate sm:text-2xl sm:leading-none">
                        {item.name}
                      </p>
                      {item.perfumers.length > 0 && (
                        <p className="mt-0.5 truncate font-mono-tabular text-[10px] font-normal text-[#475569]">
                          By {item.perfumers.slice(0, 2).join(', ')}
                          {item.perfumers.length > 2 ? ` +${item.perfumers.length - 2}` : ''}
                        </p>
                      )}
                      {notePreview && (
                        <p className="mt-1 truncate text-[11px] font-normal text-[#334155] sm:mt-1.5 sm:text-xs">
                          {notePreview}
                        </p>
                      )}
                      {lineageHint && (
                        <p className="mt-1.5 inline-block max-w-full truncate self-start rounded-[4px] border-2 border-black bg-[#CCFF00] px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase text-black sm:px-2 sm:text-[10px]">
                          {lineageHint}
                        </p>
                      )}
                    </motion.button>
                  );
                })}
          </div>
        </div>
      </section>

      {/* 4. Accord Family Explorer (White High-Contrast Section) */}
      <section className="border-b-8 border-black bg-white px-3.5 py-7 text-black sm:px-6 sm:py-14 lg:px-8">
        <div className="mx-auto max-w-[1380px]">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4 border-b-4 border-black pb-3.5 sm:mb-8 sm:pb-5">
            <div>
              <span className="inline-block -rotate-1 rounded-[4px] border-2 border-black bg-[#CCFF00] px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.14em] text-black">
                Accord Matrix
              </span>
              <h2 className="mt-2 font-display text-4xl uppercase leading-none text-black sm:text-5xl">
                Explore by Family
              </h2>
            </div>
          </div>

          <ScentWheel
            onSelectFragrance={onSelectFragrance}
            onExploreAccord={onExploreAccord}
          />
        </div>
      </section>

      {/* 5A. Mobile Compact 2-Column Bento Grid (< 768px) */}
      <section
        aria-label="FragAsk and wardrobe tools"
        className="block border-b-8 border-black bg-[#121212] px-4 py-6 text-white md:hidden"
      >
        <div className="mx-auto grid max-w-[1380px] grid-cols-[repeat(2,minmax(0,1fr))] gap-[10px]">
          <button
            type="button"
            onClick={() => onNavigate('ask')}
            className="col-span-2 flex min-h-[68px] w-full items-center gap-3 rounded-[14px] border border-[#2A2A2A] bg-[#141414] p-3.5 text-left transition-colors hover:border-[#3F3F46] active:border-[#c8f500]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[#2A2A2A] bg-[#1C1C1C] text-[#c8f500]">
              <FragAskDropIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl leading-none tracking-wide text-white">
                FRAGASK.
              </p>
              <p className="mt-1 text-xs leading-snug text-[#A1A1AA]">
                Fragrance discovery, layering, dupes &amp; recommendations.
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('compare')}
            className="flex min-w-0 flex-col justify-between rounded-[14px] border border-[#2A2A2A] bg-[#141414] p-3.5 text-left transition-colors hover:border-[#3F3F46] active:border-[#c8f500]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#c8f500]">
                Matrix
              </span>
              <CompareBottlesIcon className="h-5 w-5 shrink-0 text-white" />
            </div>
            <div className="mt-3">
              <p className="font-display text-lg uppercase leading-none text-white">
                Compare
              </p>
              <p className="mt-1 text-[11px] leading-snug text-[#A1A1AA]">
                Side-by-side fragrance analysis
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('shelf')}
            className="flex min-w-0 flex-col justify-between rounded-[14px] border border-[#2A2A2A] bg-[#141414] p-3.5 text-left transition-colors hover:border-[#3F3F46] active:border-[#c8f500]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#c8f500]">
                Wardrobe
              </span>
              <ShelfBottleIcon className="h-5 w-5 shrink-0 text-white" />
            </div>
            <div className="mt-3">
              <p className="font-display text-lg uppercase leading-none text-white">
                My Shelf
              </p>
              <p className="mt-1 text-[11px] leading-snug text-[#A1A1AA]">
                Collection &amp; wishlist
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 5B. Desktop 3-Column Industrial Feature Strip (768px+) */}
      <section className="hidden border-b-8 border-black bg-[#CCFF00] px-6 py-12 text-black md:block lg:px-8">
        <div className="mx-auto grid max-w-[1380px] grid-cols-3 gap-6">
          {[
            {
              num: '01',
              tag: 'FragAsk',
              title: 'Ask FragAsk',
              desc: 'Fragrance discovery, dupe matching, layering & recommendations.',
              icon: FragAskDropIcon,
              view: 'ask' as AppView,
            },
            {
              num: '02',
              tag: 'Matrix',
              title: 'Compare Bottles',
              desc: 'Side-by-side notes & accord overlap.',
              icon: CompareBottlesIcon,
              view: 'compare' as AppView,
            },
            {
              num: '03',
              tag: 'Wardrobe',
              title: 'Shelf & Next Buy',
              desc: 'Track bottles, wear logs & next purchases.',
              icon: ShelfBottleIcon,
              view: 'shelf' as AppView,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.num}
                type="button"
                onClick={() => onNavigate(card.view)}
                className="group relative overflow-hidden rounded-[8px] border-4 border-black bg-white p-6 text-left shadow-[8px_8px_0_0_#000] transition-all hover:translate-x-[4px] hover:translate-y-[4px] hover:shadow-none"
              >
                <span
                  aria-hidden="true"
                  className="font-archivo pointer-events-none absolute -right-2 -top-4 text-[7rem] font-black leading-none text-black/[0.04]"
                >
                  {card.num}
                </span>
                <span className="inline-block -rotate-2 rounded-[4px] border-2 border-black bg-[#CCFF00] px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold text-black">
                  {card.tag}
                </span>
                <p className="mt-4 flex items-center gap-2 font-display text-3xl uppercase text-black">
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{card.title}</span>
                </p>
                <p className="mt-1.5 text-xs font-medium text-[#475569]">{card.desc}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
