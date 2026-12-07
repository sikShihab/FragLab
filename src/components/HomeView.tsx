import { ArrowRight, Scale, Search, Sparkles, Wand2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { fetchDiscoverSections } from '../lib/api';
import { FL_EASE, FL_VIEWPORT_ONCE } from '../lib/environments';
import type {
  AppView,
  CatalogCategory,
  CatalogStatus,
  DiscoverSectionsResponse,
  Fragrance,
} from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { ScentWheel } from './ScentWheel';
import { HeroFlacon3D } from './three/HeroFlacon3D';

interface HomeViewProps {
  status: CatalogStatus | null;
  shelfCount: number;
  wishlistCount: number;
  compareCount: number;
  refreshSeq?: number;
  onNavigate: (view: AppView) => void;
  onOpenPalette: () => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onExploreAccord: (accord: string, noteQuery?: string) => void;
  onExploreCategory: (category: CatalogCategory) => void;
}

type SectionTabKey = 'trending' | 'popular' | 'og' | 'dupe' | 'niche' | 'designer';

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
  status,
  shelfCount,
  wishlistCount,
  compareCount,
  refreshSeq = 0,
  onNavigate,
  onOpenPalette,
  onSelectFragrance,
  onExploreAccord,
  onExploreCategory,
}: HomeViewProps) {
  const [sections, setSections] = useState<DiscoverSectionsResponse | null>(null);
  const [loadingSections, setLoadingSections] = useState(true);
  const [activeTab, setActiveTab] = useState<SectionTabKey>('trending');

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
    return () => controller.abort();
  }, [refreshSeq]);

  const currentTabMeta = SECTION_TABS.find((t) => t.key === activeTab) || SECTION_TABS[0];
  const displayedItems = sections ? sections[activeTab] || [] : [];

  return (
    <div className="retro-matrix-bg flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* 1. Retrofuturist Split Hero + Interactive 3D Flacon */}
      <section className="py-10 sm:py-14 lg:py-16">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: FL_EASE }}
            className="flex flex-col justify-between lg:col-span-6"
          >
            <div>
              <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                {status
                  ? `${status.totalFragrances.toLocaleString()} Formulations · Auto-Synced`
                  : 'Retrofuturist Olfactory Index'}
              </p>

              <h1 className="mt-3 font-display text-4xl font-bold leading-[1.02] text-[var(--text-primary)] sm:text-5xl lg:text-[3.75rem] [text-wrap:balance]">
                Scent architecture in full dimension.
              </h1>

              <p className="mt-4 max-w-[44ch] text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                Trace note pyramids, inspect bottles in 3D, and map every OG blueprint alongside its closest tracked dupes.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('catalog')}
                  className="lg-btn-primary inline-flex min-h-[44px] items-center gap-2 px-6 text-xs font-semibold uppercase tracking-[0.14em]"
                >
                  <span>Explore Archive</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('finder')}
                  className="lg-btn inline-flex min-h-[44px] items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.14em]"
                >
                  <Wand2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span>Scent Finder</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenPalette}
                  className="lg-btn inline-flex h-[44px] items-center gap-2 px-4 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Search className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  <kbd className="font-mono-tabular text-[11px]">⌘K</kbd>
                </button>
              </div>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border-hairline)] pt-5">
              <span className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Quick Family
              </span>
              {FAMILY_ENTRY_POINTS.map((fam) => (
                <button
                  key={fam.accord}
                  type="button"
                  onClick={() => onExploreAccord(fam.accord)}
                  className="editorial-rule-link pb-0.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent-primary)]"
                >
                  {fam.label}
                </button>
              ))}
            </div>
          </motion.div>

          {/* Right: Live 3D Flacon Sculpture */}
          <div className="lg:col-span-6">
            <div className="h-[380px] sm:h-[430px]">
              <HeroFlacon3D />
            </div>
            <p className="mt-2.5 flex items-center justify-between font-mono-tabular text-[11px] text-[var(--text-muted)]">
              <span>Interactive 3D Flacon · Drag to orbit</span>
              {status && <span>{status.totalBrands.toLocaleString()} Houses</span>}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Intelligence Showcase: Trending · Popular · OGs · Dupes · Niche · Designer */}
      <section className="bg-[var(--bg-elevated)]/55 py-12 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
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
                    className={`lg-pill shrink-0 px-4 py-1.5 text-xs font-semibold whitespace-nowrap ${
                      active
                        ? 'lg-pill-active text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
              className="lg-btn inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold"
            >
              <span>All {currentTabMeta.label}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-x-5 gap-y-9 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-10">
            {loadingSections
              ? Array.from({ length: 8 }).map((_, i) => (
                  <div key={i}>
                    <div className="aspect-[4/5] w-full animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
                    <div className="mt-3 h-3 w-20 animate-pulse rounded bg-[var(--bg-surface)]" />
                    <div className="mt-2 h-4 w-36 animate-pulse rounded bg-[var(--bg-surface)]" />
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

                  return (
                    <motion.button
                      key={`${activeTab}-${item.id}`}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={FL_VIEWPORT_ONCE}
                      transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.2), ease: FL_EASE }}
                      onClick={() => onSelectFragrance(item)}
                      className="group text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
                    >
                      <FragranceImageFrame
                        name={item.name}
                        brandName={item.brandName}
                        image={item.image}
                        size="card"
                        interactiveTilt
                        cornerNote={moodTag}
                      />
                      <div className="mt-3 flex items-baseline justify-between gap-2">
                        <p className="truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                          {item.brandName}
                        </p>
                        {item.releaseYear && (
                          <span className="shrink-0 font-mono-tabular text-[10px] text-[var(--text-muted)]">
                            {item.releaseYear}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate font-display text-[1.06rem] font-semibold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-primary)]">
                        {item.name}
                      </p>
                      {notePreview && (
                        <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                          {notePreview}
                        </p>
                      )}
                      {lineageHint && (
                        <p className="mt-1 truncate font-mono-tabular text-[10px] uppercase tracking-[0.1em] text-[var(--accent-secondary)]">
                          {lineageHint}
                        </p>
                      )}
                    </motion.button>
                  );
                })}
          </div>
        </div>
      </section>

      {/* 3. 3D Scent Orbit & Family Explorer */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                Olfactory Orbit
              </p>
              <h2 className="mt-1 font-display text-3xl font-semibold text-[var(--text-primary)]">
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

      {/* 4. Minimalist Workspace Strip (Borderless Surface Tiles) */}
      <section className="bg-[var(--bg-surface)]/55 py-12">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-4 px-4 sm:px-6 md:grid-cols-3 lg:px-8">
          <button
            type="button"
            onClick={() => onNavigate('ask')}
            className="group flex items-center justify-between gap-4 rounded-2xl bg-[var(--bg-elevated)]/80 p-5 text-left transition-colors hover:bg-[var(--bg-elevated)]"
          >
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Perfumer Advisor</span>
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Climate &amp; note guidance from live catalog
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:translate-x-0.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('compare')}
            className="group flex items-center justify-between gap-4 rounded-2xl bg-[var(--bg-elevated)]/80 p-5 text-left transition-colors hover:bg-[var(--bg-elevated)]"
          >
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                <Scale className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Compare &amp; Layer 3D</span>
              </p>
              <p className="mt-1 font-mono-tabular text-xs text-[var(--text-secondary)]">
                {compareCount} / 4 staged
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:translate-x-0.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('shelf')}
            className="group flex items-center justify-between gap-4 rounded-2xl bg-[var(--bg-elevated)]/80 p-5 text-left transition-colors hover:bg-[var(--bg-elevated)]"
          >
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                My Shelf
              </p>
              <p className="mt-1 font-mono-tabular text-xs text-[var(--text-secondary)]">
                {shelfCount} bottles · {wishlistCount} saved
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
