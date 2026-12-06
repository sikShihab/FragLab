import { ArrowRight, RefreshCw, Scale, Search, Sparkles, Wand2 } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import atelierBlotterImg from '../assets/images/atelier_blotter_desk_1796581268257.jpg';
import heroBenchImg from '../assets/images/hero_perfumer_bench_1796581268199.jpg';
import { fetchCatalogPage } from '../lib/api';
import { FL_EASE, FL_VIEWPORT_ONCE } from '../lib/environments';
import type { AppView, CatalogStatus, Fragrance } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { ScentWheel } from './ScentWheel';

interface HomeViewProps {
  status: CatalogStatus | null;
  shelfCount: number;
  wishlistCount: number;
  compareCount: number;
  onNavigate: (view: AppView) => void;
  onOpenPalette: () => void;
  onOpenSync: () => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onExploreAccord: (accord: string, noteQuery?: string) => void;
  onExploreRecentReleases: () => void;
}

const FAMILY_ENTRY_POINTS = [
  { label: 'Woods', accord: 'woody' },
  { label: 'Resins', accord: 'amber' },
  { label: 'Citrus', accord: 'citrus' },
  { label: 'Florals', accord: 'floral' },
  { label: 'Musks', accord: 'musky' },
];

export function HomeView({
  status,
  shelfCount,
  wishlistCount,
  compareCount,
  onNavigate,
  onOpenPalette,
  onOpenSync,
  onSelectFragrance,
  onExploreAccord,
  onExploreRecentReleases,
}: HomeViewProps) {
  const [featured, setFeatured] = useState<Fragrance[]>([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);
  const [recentReleases, setRecentReleases] = useState<Fragrance[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [shelfTab, setShelfTab] = useState<'reference' | 'recent'>('reference');

  const prefersReducedMotion = useReducedMotion();
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const atelierSectionRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const { scrollYProgress: atelierScroll } = useScroll({
    target: atelierSectionRef,
    offset: ['start end', 'end start'],
  });

  const heroImageY = useTransform(heroScroll, [0, 1], [0, prefersReducedMotion ? 0 : 28]);
  const atelierImageY = useTransform(atelierScroll, [0, 1], [prefersReducedMotion ? 0 : -18, prefersReducedMotion ? 0 : 18]);

  useEffect(() => {
    const controller = new AbortController();

    fetchCatalogPage(
      {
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
        minVotes: '1000',
        hasImage: true,
        sort: 'rating_count_desc',
        page: 1,
        pageSize: 8,
      },
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) setFeatured(res.items);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingFeatured(false);
      });

    fetchCatalogPage(
      {
        q: '',
        brand: '',
        perfumer: '',
        country: '',
        gender: 'all',
        accord: '',
        note: '',
        notes: [],
        yearMin: '2025',
        yearMax: '',
        minRating: '',
        minVotes: '',
        hasImage: true,
        sort: 'year_desc',
        page: 1,
        pageSize: 8,
      },
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) setRecentReleases(res.items);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingRecent(false);
      });

    return () => controller.abort();
  }, []);

  const displayedItems = shelfTab === 'reference' ? featured : recentReleases;
  const isLoadingTab = shelfTab === 'reference' ? loadingFeatured : loadingRecent;

  return (
    <div className="flex flex-col bg-[#F7F4EF] text-[#1C1A17]">
      {/* 1. Split Asymmetrical Editorial Hero with Parallax Depth & Specimen Collage */}
      <section ref={heroSectionRef} className="border-b border-[rgba(28,26,23,0.12)]">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 items-stretch gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: FL_EASE }}
            className="flex flex-col justify-between lg:col-span-6"
          >
            <div>
              <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.2em] text-[#8C5A32]">
                Perfumery Archive ·{' '}
                {status ? `${status.totalFragrances.toLocaleString()} Formulations` : 'Curated Index'}
              </p>

              <h1 className="mt-4 font-display text-5xl font-semibold leading-[1.03] tracking-tight text-[#1C1A17] sm:text-6xl lg:text-[4.1rem] [text-wrap:balance]">
                Read the formula before it touches your skin.
              </h1>

              <p className="mt-5 max-w-[48ch] text-base leading-relaxed text-[#635D54]">
                An unhurried archive of note pyramids, accord structures, and perfumer signatures—built for tracing how materials open, settle, and compare across seasons.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('catalog')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[2px] bg-[#8C5A32] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF8F5] transition-colors hover:bg-[#734826]"
                >
                  <span>Browse the Archive</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('finder')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[2px] border border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C1A17] transition-colors hover:border-[#8C5A32] hover:text-[#8C5A32]"
                >
                  <Wand2 className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                  <span>Start Scent Finder</span>
                </button>
              </div>
            </div>

            <div className="mt-10 border-t border-[rgba(28,26,23,0.12)] pt-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#8E867B]">
                    Enter by family
                  </span>
                  {FAMILY_ENTRY_POINTS.map((fam) => (
                    <button
                      key={fam.accord}
                      type="button"
                      onClick={() => onExploreAccord(fam.accord)}
                      className="editorial-rule-link pb-0.5 text-sm font-medium text-[#1C1A17] transition-colors hover:text-[#8C5A32]"
                    >
                      {fam.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onOpenPalette}
                  className="inline-flex items-center gap-2 text-xs text-[#635D54] hover:text-[#1C1A17]"
                >
                  <Search className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                  <span>Quick Search</span>
                  <kbd className="font-mono-tabular text-[11px] text-[#8E867B]">⌘K</kbd>
                </button>
              </div>
            </div>
          </motion.div>

          {/* Right: Tactile Perfumery Photograph + Overlapping Layered Specimen Sheet */}
          <div className="flex flex-col justify-between lg:col-span-6">
            <div className="relative flex-1 overflow-hidden rounded-[2px] bg-[#EFECE4]">
              <motion.img
                src={heroBenchImg}
                style={{ y: heroImageY, scale: 1.04 }}
                alt="Perfumer workbench with amber and clear glass sample vials, dried vetiver root, crushed green cardamom pods, and hand-numbered paper blotters"
                className="h-full min-h-[300px] w-full object-cover will-change-transform"
                referrerPolicy="no-referrer"
              />

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.46, delay: 0.14, ease: FL_EASE }}
                className="absolute bottom-4 left-4 max-w-[240px] rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#FAF8F5]/95 p-3.5 backdrop-blur-[2px]"
              >
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#8C5A32]">
                  Specimen Sheet · No. 01
                </p>
                <p className="mt-1 font-display text-base font-semibold leading-tight text-[#1C1A17]">
                  Vetiver Bourbon &amp; Crushed Cardamom
                </p>
                <p className="mt-1 font-mono-tabular text-[10px] text-[#635D54]">
                  Raw root · Cold-pressed peel · Dry paper blotter
                </p>
              </motion.div>
            </div>
            <p className="mt-2.5 flex items-center justify-between gap-4 font-mono-tabular text-[11px] text-[#8E867B]">
              <span>fig. 01 — Vetiver bourbon, crushed green cardamom &amp; blotters</span>
              {status && <span>{status.totalBrands.toLocaleString()} Houses</span>}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Reference Editions & Recent Pressings (4-Column Interactive Tilt Grid) */}
      <section className="border-b border-[rgba(28,26,23,0.12)] py-14 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-5">
            <div>
              <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => setShelfTab('reference')}
                  className={`border-b-2 pb-1 text-left font-display text-2xl font-semibold transition-colors sm:text-3xl ${
                    shelfTab === 'reference'
                      ? 'border-[#8C5A32] text-[#1C1A17]'
                      : 'border-transparent text-[#8E867B] hover:text-[#1C1A17]'
                  }`}
                >
                  Reference Editions
                </button>
                <button
                  type="button"
                  onClick={() => setShelfTab('recent')}
                  className={`border-b-2 pb-1 text-left font-display text-2xl font-semibold transition-colors sm:text-3xl ${
                    shelfTab === 'recent'
                      ? 'border-[#8C5A32] text-[#1C1A17]'
                      : 'border-transparent text-[#8E867B] hover:text-[#1C1A17]'
                  }`}
                >
                  2025–2026 Pressings
                </button>
              </div>
              <p className="mt-2 text-sm text-[#635D54]">
                {shelfTab === 'reference'
                  ? 'Benchmark formulations across heritage and contemporary houses.'
                  : 'Newly indexed contemporary, niche, and Gulf releases.'}
              </p>
            </div>

            <div className="flex items-center gap-4">
              {shelfTab === 'recent' && (
                <button
                  type="button"
                  onClick={onOpenSync}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#635D54] hover:text-[#8C5A32]"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                  <span>Sync Releases</span>
                </button>
              )}
              <button
                type="button"
                onClick={
                  shelfTab === 'recent'
                    ? onExploreRecentReleases
                    : () => onNavigate('catalog')
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#1C1A17] hover:text-[#8C5A32]"
              >
                <span>{shelfTab === 'recent' ? 'All 2025–2026' : 'Open Archive'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-12">
            {isLoadingTab
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i}>
                    <div className="aspect-[4/5] w-full animate-pulse rounded-[2px] bg-[#EFECE4]" />
                    <div className="mt-3 h-3 w-20 animate-pulse bg-[#EFECE4]" />
                    <div className="mt-2 h-5 w-36 animate-pulse bg-[#EFECE4]" />
                  </div>
                ))
              : displayedItems.slice(0, 8).map((item, idx) => {
                  const notePreview =
                    item.topNotes.length > 0 && item.baseNotes.length > 0
                      ? [...item.topNotes.slice(0, 2), ...item.baseNotes.slice(0, 1)].join(' · ')
                      : item.allNotes.slice(0, 3).join(' · ');

                  const moodTag = item.mainAccords[0]
                    ? `${item.mainAccords[0]}${item.mainAccords[1] ? ` · ${item.mainAccords[1]}` : ''}`
                    : null;

                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={FL_VIEWPORT_ONCE}
                      transition={{ duration: 0.32, delay: Math.min(idx * 0.04, 0.24), ease: FL_EASE }}
                      onClick={() => onSelectFragrance(item)}
                      className="group text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C5A32]"
                    >
                      <FragranceImageFrame
                        name={item.name}
                        brandName={item.brandName}
                        image={item.image}
                        size="card"
                        interactiveTilt
                        cornerNote={moodTag}
                      />
                      <div className="mt-3.5 flex items-baseline justify-between gap-2">
                        <p className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-[#635D54]">
                          {item.brandName}
                        </p>
                        {item.releaseYear && (
                          <span className="shrink-0 font-mono-tabular text-[11px] text-[#8E867B]">
                            {item.releaseYear}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate font-display text-[1.22rem] font-semibold leading-snug text-[#1C1A17] transition-colors group-hover:text-[#8C5A32]">
                        {item.name}
                      </p>
                      {notePreview && (
                        <p className="mt-1 truncate text-[13px] text-[#635D54]">
                          {notePreview}
                        </p>
                      )}
                    </motion.button>
                  );
                })}
          </div>
        </div>
      </section>

      {/* 3. Archival Scent Organ */}
      <section className="border-b border-[rgba(28,26,23,0.12)] bg-[#FAF8F5] py-14 sm:py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={FL_VIEWPORT_ONCE}
            transition={{ duration: 0.36, ease: FL_EASE }}
            className="mb-8 max-w-2xl"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C5A32]">
              Perfumery Organ
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-semibold text-[#1C1A17] sm:text-4xl">
              Explore by Olfactory Family
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#635D54]">
              Select a botanical or resinous family on the dial to inspect subfamilies, signature materials, and live bottles built around them.
            </p>
          </motion.div>

          <ScentWheel
            onSelectFragrance={onSelectFragrance}
            onExploreAccord={onExploreAccord}
          />
        </div>
      </section>

      {/* 4. Blotter Study, Perfumer AI & Personal Shelf Split with Parallax */}
      <section ref={atelierSectionRef} className="bg-[#F7F4EF] py-14 sm:py-16">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="flex flex-col justify-between lg:col-span-6">
            <div className="relative flex-1 overflow-hidden rounded-[2px] bg-[#EFECE4]">
              <motion.img
                src={atelierBlotterImg}
                style={{ y: atelierImageY, scale: 1.05 }}
                alt="Hand-numbered paper perfume blotter strips, clear glass decant vial, cedar shavings, dried rosebuds, and frankincense resin tears"
                className="h-full min-h-[280px] w-full object-cover will-change-transform"
                referrerPolicy="no-referrer"
              />

              <div className="absolute right-4 bottom-4 rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#FAF8F5]/95 px-3 py-2 text-right backdrop-blur-[2px]">
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#8C5A32]">
                  Blotter Study · No. 02
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#1C1A17]">
                  Cedarwood &amp; Olibanum Tears
                </p>
              </div>
            </div>
            <p className="mt-2.5 font-mono-tabular text-[11px] text-[#8E867B]">
              fig. 02 — Blotter study, cedarwood shavings &amp; frankincense tears
            </p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={FL_VIEWPORT_ONCE}
            transition={{ duration: 0.4, ease: FL_EASE }}
            className="flex flex-col justify-between lg:col-span-6"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C5A32]">
                Studio Workspace
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#1C1A17] sm:text-4xl [text-wrap:balance]">
                Compare blotters, keep a quiet shelf, or consult the archivist.
              </h2>
              <p className="mt-3 max-w-[50ch] text-sm leading-relaxed text-[#635D54]">
                Track full bottles and decants with batch and wear notes, weigh up to four creations side by side, or ask Perfumer AI for an exact count of climate-matched bottles.
              </p>
            </div>

            <div className="mt-8 divide-y divide-[rgba(28,26,23,0.12)] border-y border-[rgba(28,26,23,0.12)]">
              <button
                type="button"
                onClick={() => onNavigate('ask')}
                className="group flex w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:text-[#8C5A32]"
              >
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-[#1C1A17] transition-colors group-hover:text-[#8C5A32]">
                    <Sparkles className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                    <span>Perfumer AI Consultation</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#635D54]">
                    Sensory trade-offs, strict recommendation limits, and note exclusions
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#8E867B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#8C5A32]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('compare')}
                className="group flex w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:text-[#8C5A32]"
              >
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-[#1C1A17] transition-colors group-hover:text-[#8C5A32]">
                    <Scale className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                    <span>Side-by-Side Comparison Sheet</span>
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-xs text-[#635D54]">
                    {compareCount} / 4 bottles staged for comparison &amp; layering
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#8E867B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#8C5A32]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('shelf')}
                className="group flex w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:text-[#8C5A32]"
              >
                <div>
                  <p className="text-sm font-semibold text-[#1C1A17] transition-colors group-hover:text-[#8C5A32]">
                    My Perfume Shelf
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-xs text-[#635D54]">
                    {shelfCount} shelved · {wishlistCount} saved to wishlist
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#8E867B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#8C5A32]" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
