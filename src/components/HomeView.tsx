import { ArrowRight, ExternalLink, RefreshCw, Scale, Search, Sparkles, Wand2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  fetchDiscoverSections,
  fetchFragranceDetail,
  fetchLivePerfumes,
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
      <section className="border-b-8 border-black bg-[#121212] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1380px]">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: FL_EASE }}
          >
            <span className="inline-block -rotate-2 rounded-[4px] border-4 border-black bg-white px-4 py-1.5 font-mono-tabular text-xs font-bold uppercase tracking-[0.12em] text-black shadow-[4px_4px_0_0_#CCFF00]">
              Fragrance Index · Notes · Dupes
            </span>

            <h1 className="mt-6 max-w-5xl font-display text-6xl uppercase leading-[0.86] text-white [text-shadow:6px_6px_0_#000] sm:text-8xl lg:text-[7.25rem]">
              Every Scent, Decoded.
            </h1>

            <p className="mt-5 max-w-[54ch] text-base font-medium leading-relaxed text-[#E4E4E7] sm:text-lg">
              Track live trending launches, retail price ranges, note pyramids, and OG-to-dupe lineage in one archive.
            </p>

            {/* Fused Brutalist Search Bar */}
            <form
              onSubmit={handleHeroSubmit}
              className="mt-8 flex max-w-3xl flex-col overflow-hidden rounded-[8px] border-4 border-black bg-white shadow-[8px_8px_0_0_#CCFF00] sm:flex-row"
            >
              <label htmlFor="hero-search-input" className="sr-only">
                Search perfumes, dupes, notes, or live prices
              </label>
              <div className="relative flex flex-1 items-center">
                <Search
                  className="pointer-events-none absolute left-4 h-4 w-4 text-[#475569]"
                  aria-hidden="true"
                />
                <input
                  id="hero-search-input"
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="SEARCH PERFUMES, DUPES, OR LIVE PRICES..."
                  className="h-14 w-full bg-white pl-11 pr-4 font-mono-tabular text-xs font-bold uppercase tracking-[0.06em] text-black placeholder:text-[#475569] focus:outline-none sm:text-sm"
                />
              </div>
              <button
                type="submit"
                className="flex h-14 shrink-0 items-center justify-center gap-2 border-t-4 border-black bg-[#CCFF00] px-6 font-mono-tabular text-xs font-bold uppercase tracking-[0.1em] text-black transition-colors hover:bg-black hover:text-[#CCFF00] sm:border-l-4 sm:border-t-0"
              >
                <span>Run Search</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('catalog')}
                className="lg-btn-primary inline-flex min-h-[44px] items-center gap-2 px-6 text-xs"
              >
                <span>Browse Archive</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('finder')}
                className="lg-btn inline-flex min-h-[44px] items-center gap-2 px-5 text-xs"
              >
                <Wand2 className="h-3.5 w-3.5 text-black" aria-hidden="true" />
                <span>Scent Finder</span>
              </button>

              <button
                type="button"
                onClick={onOpenPalette}
                className="lg-btn inline-flex min-h-[44px] items-center gap-2 px-4 text-xs"
              >
                <Search className="h-3.5 w-3.5 text-black" aria-hidden="true" />
                <kbd className="font-mono-tabular text-[11px]">⌘K</kbd>
              </button>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 border-t-4 border-black pt-5">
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
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. Live Scraped Trending, Launches, Prices & News (Volt Green Section) */}
      <section className="border-b-8 border-black bg-[#CCFF00] px-4 py-12 text-black sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-[1380px]">
          <div className="flex flex-col justify-between gap-6 border-b-4 border-black pb-6 lg:flex-row lg:items-end">
            <div>
              <span className="inline-block rotate-1 rounded-[4px] border-4 border-black bg-black px-3 py-1 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.12em] text-[#CCFF00]">
                Public Databases · Live Feed
              </span>
              <h2 className="mt-3 font-display text-5xl uppercase leading-[0.88] text-black sm:text-6xl">
                Trending, Prices &amp; News
              </h2>
              <p className="mt-2 max-w-[60ch] text-sm font-semibold text-black">
                {liveFeed?.query
                  ? `Live database scrape for "${liveFeed.query}".`
                  : 'Dynamically fetched from public perfume catalogs, release feeds, and industry publications.'}
              </p>
            </div>

            <form onSubmit={handleLiveSearchSubmit} className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={liveSearchInput}
                onChange={(e) => setLiveSearchInput(e.target.value)}
                placeholder="Filter live prices or releases..."
                aria-label="Search live perfume prices and trends"
                className="lg-input h-11 min-w-[230px] px-3 font-mono-tabular text-xs font-bold text-black"
              />
              <button
                type="submit"
                disabled={loadingLive}
                className="lg-btn inline-flex h-11 items-center gap-2 px-4 text-xs disabled:opacity-60"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Fetch Live</span>
              </button>
              <button
                type="button"
                disabled={loadingLive}
                onClick={() => {
                  loadLiveFeed(liveSearchInput.trim(), true);
                  toast('Scraping latest public perfume data');
                }}
                aria-label="Refresh live scraped perfume data"
                className="lg-btn inline-flex h-11 items-center gap-2 px-4 text-xs disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingLive ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
            </form>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Live scraped perfume feed"
              className="lg-pill-track inline-flex flex-wrap items-center gap-1 p-1"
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
                    className={`lg-pill px-4 py-2 text-xs ${
                      active ? 'lg-pill-active' : 'text-[#475569] hover:text-black'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {liveFeed?.fetchedAt && (
              <span className="font-mono-tabular text-[11px] font-bold uppercase text-black">
                Fetched {new Date(liveFeed.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>

          {loadingLive ? (
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-[8px] border-4 border-black bg-white p-5 shadow-[8px_8px_0_0_#000]"
                />
              ))}
            </div>
          ) : liveFeed && liveFeed.status !== 'ok' ? (
            <div className="mt-6 rounded-[8px] border-4 border-black bg-white p-6 text-black shadow-[8px_8px_0_0_#000]">
              <p className="font-mono-tabular text-xs font-bold uppercase tracking-[0.1em]">
                Public Feed Status
              </p>
              <p className="mt-2 text-sm font-medium text-[#475569]">
                {liveFeed.message || 'Live public database feed is temporarily unavailable.'}
              </p>
            </div>
          ) : liveTab === 'news' ? (
            liveNews.length === 0 ? (
              <div className="mt-6 rounded-[8px] border-4 border-black bg-white p-6 text-sm font-bold text-black shadow-[8px_8px_0_0_#000]">
                No scraped news headlines matched this query. Try clearing the search filter or refreshing.
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
                {liveNews.map((item, idx) => (
                  <article
                    key={`${item.headline}-${idx}`}
                    className="flex flex-col justify-between rounded-[8px] border-4 border-black bg-white p-5 text-black shadow-[8px_8px_0_0_#000]"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[10px] font-bold uppercase text-[#475569]">
                        <span className="rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 text-black">
                          {item.sourceName || 'News'}
                        </span>
                        {item.publishedHint && <span>{item.publishedHint}</span>}
                      </div>
                      <h3 className="mt-3 font-display text-2xl uppercase leading-tight text-black">
                        {item.headline}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                        {item.summary}
                      </p>
                    </div>
                    {item.url && isSafeExternalUrl(item.url) && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold uppercase underline decoration-2 underline-offset-4 hover:text-[#475569]"
                      >
                        <span>Read Article</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            )
          ) : liveEntries.length === 0 ? (
            <div className="mt-6 rounded-[8px] border-4 border-black bg-white p-6 text-sm font-bold text-black shadow-[8px_8px_0_0_#000]">
              No live entries matched. Try a broader term or click Refresh.
            </div>
          ) : (
            <>
              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {liveEntries.map((item, idx) => {
                  const safeImgUrl = item.imageUrl && isSafeExternalUrl(item.imageUrl) ? item.imageUrl : null;
                  const safeSourceUrl =
                    item.sourceUrl && isSafeExternalUrl(item.sourceUrl) ? item.sourceUrl : null;
                  return (
                    <article
                      key={`${item.brandName}-${item.name}-${idx}`}
                      className="flex flex-col justify-between rounded-[8px] border-4 border-black bg-white p-4 text-black shadow-[8px_8px_0_0_#000] transition-transform hover:-translate-y-1"
                    >
                      <div>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-black">
                            {item.category.replace('_', ' ')}
                          </span>
                          {item.priceRange && (
                            <span className="rounded-[4px] border-2 border-black bg-black px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#CCFF00]">
                              {item.priceRange}
                            </span>
                          )}
                        </div>

                        {safeImgUrl && (
                          <div className="mb-3">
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
                            />
                          </div>
                        )}

                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate font-mono-tabular text-[11px] font-bold uppercase text-[#475569]">
                            {item.brandName}
                          </p>
                          {item.releaseYear && (
                            <span className="font-mono-tabular text-[11px] font-bold text-[#475569]">
                              {item.releaseYear}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-1 font-display text-2xl uppercase leading-tight text-black">
                          {item.name}
                        </h3>

                        {item.notesSummary && (
                          <p className="mt-2 truncate font-mono-tabular text-[11px] font-bold text-[#475569]">
                            {item.notesSummary}
                          </p>
                        )}

                        <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                          {item.reason}
                        </p>

                        {item.dupeOf && (
                          <p className="mt-2 inline-block rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-black">
                            Dupe of {item.dupeOf}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={Boolean(openingId && openingId === item.catalogId)}
                          onClick={() => handleOpenLivePerfume(item)}
                          className="lg-btn inline-flex h-10 flex-1 items-center justify-center gap-1.5 text-xs"
                        >
                          <span>
                            {openingId && openingId === item.catalogId
                              ? 'Opening…'
                              : item.catalogId
                              ? 'Inspect'
                              : 'Find Match'}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        {safeSourceUrl && (
                          <a
                            href={safeSourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open live source for ${item.name}`}
                            className="lg-btn inline-flex h-10 w-10 shrink-0 items-center justify-center"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {liveTab === 'trending' && liveNews.length > 0 && (
                <div className="mt-8 border-t-4 border-black pt-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-3xl uppercase leading-none text-black">
                      Latest Fragrance Headlines
                    </h3>
                    <button
                      type="button"
                      onClick={() => setLiveTab('news')}
                      className="lg-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
                    >
                      <span>All News ({liveNews.length})</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {liveNews.slice(0, 2).map((item, idx) => (
                      <article
                        key={`${item.headline}-strip-${idx}`}
                        className="flex flex-col justify-between rounded-[8px] border-4 border-black bg-white p-4 text-black shadow-[6px_6px_0_0_#000]"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[10px] font-bold uppercase text-[#475569]">
                            <span>{item.sourceName}</span>
                            {item.publishedHint && <span>{item.publishedHint}</span>}
                          </div>
                          <h4 className="mt-1.5 font-display text-xl uppercase leading-tight text-black">
                            {item.headline}
                          </h4>
                          <p className="mt-1.5 line-clamp-2 text-xs text-[#334155]">
                            {item.summary}
                          </p>
                        </div>
                        {item.url && isSafeExternalUrl(item.url) && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-1 font-mono-tabular text-[11px] font-bold uppercase underline decoration-2 underline-offset-4 hover:text-[#475569]"
                          >
                            <span>Read Source</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {liveFeed && liveFeed.sources.length > 0 && (
            <div className="mt-7 flex flex-wrap items-center gap-2 border-t-4 border-black pt-4">
              <span className="font-mono-tabular text-[11px] font-bold uppercase text-black">
                Public Sources:
              </span>
              {liveFeed.sources.slice(0, 8).map((src, i) => (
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
      <section className="border-b-8 border-black bg-[#121212] px-4 py-12 text-white sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-[1380px]">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-8">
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
                    className={`lg-pill shrink-0 px-4 py-2 text-xs whitespace-nowrap ${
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
              className="lg-btn-primary inline-flex h-11 items-center gap-2 px-5 text-xs"
            >
              <span>All {currentTabMeta.label}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {loadingSections
              ? Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-[8px] border-4 border-black bg-white p-3 shadow-[8px_8px_0_0_#000]"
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
                      className="group flex flex-col rounded-[8px] border-4 border-black bg-white p-3 text-left text-black shadow-[8px_8px_0_0_#000] transition-transform hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CCFF00]"
                    >
                      <FragranceImageFrame
                        name={item.name}
                        brandName={item.brandName}
                        image={item.image}
                        size="card"
                        cornerNote={matchedPrice || moodTag}
                      />
                      <div className="mt-3 flex items-baseline justify-between gap-2">
                        <p className="truncate font-mono-tabular text-[11px] font-bold uppercase tracking-[0.1em] text-[#475569]">
                          {item.brandName}
                        </p>
                        {item.releaseYear && (
                          <span className="shrink-0 font-mono-tabular text-[11px] font-bold text-[#475569]">
                            {item.releaseYear}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate font-display text-2xl uppercase leading-none text-black group-hover:underline">
                        {item.name}
                      </p>
                      {notePreview && (
                        <p className="mt-2 truncate text-xs font-medium text-[#475569]">
                          {notePreview}
                        </p>
                      )}
                      {lineageHint && (
                        <p className="mt-2 inline-block self-start rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-black">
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
      <section className="border-b-8 border-black bg-white px-4 py-12 text-black sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-[1380px]">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b-4 border-black pb-5">
            <div>
              <span className="inline-block -rotate-1 rounded-[4px] border-2 border-black bg-[#CCFF00] px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.14em] text-black">
                Accord Matrix
              </span>
              <h2 className="mt-2 font-display text-5xl uppercase leading-none text-black">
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

      {/* 5. 3-Column Industrial Feature Strip */}
      <section className="border-b-8 border-black bg-[#CCFF00] px-4 py-12 text-black sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-[1380px] grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              num: '01',
              tag: 'Advisor',
              title: 'Olfactory Queries',
              desc: 'Ask for note pairings, climate fits, or clone alternatives.',
              icon: Sparkles,
              view: 'ask' as AppView,
            },
            {
              num: '02',
              tag: 'Matrix',
              title: 'Compare Side-by-Side',
              desc: 'Inspect accord overlap, sillage, longevity, and notes.',
              icon: Scale,
              view: 'compare' as AppView,
            },
            {
              num: '03',
              tag: 'Wardrobe',
              title: 'My Shelf',
              desc: 'Track bottles, decants, batch codes, and wear logs.',
              icon: ArrowRight,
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
                <span className="inline-block -rotate-2 rounded-[4px] border-2 border-black bg-[#CCFF00] px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-black">
                  {card.tag}
                </span>
                <p className="mt-4 flex items-center gap-2 font-display text-3xl uppercase text-black">
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{card.title}</span>
                </p>
                <p className="mt-2 text-xs font-medium text-[#475569]">{card.desc}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
