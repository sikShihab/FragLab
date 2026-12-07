import {
  Bookmark,
  Check,
  ExternalLink,
  Layers,
  Scale,
  ShieldCheck,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import {
  fetchCatalogPage,
  fetchFragranceDetail,
  fetchScentoPortrait,
  isSafeExternalUrl,
} from '../lib/api';
import { getFragranceAtmosphere, getSwatchHex } from '../lib/atmosphere';
import type {
  Fragrance,
  ScentoPortrait,
  ShelfEntry,
  WishlistEntry,
} from '../types/fragrance';
import { FragranceFingerprint } from './FragranceFingerprint';
import { FragranceImageFrame } from './FragranceImageFrame';
import { FragranceSpecimen3D } from './three/FragranceSpecimen3D';

interface FragranceDetailModalProps {
  fragrance: Fragrance | null;
  initialScento?: ScentoPortrait | null;
  shelfEntries?: ShelfEntry[];
  wishlistEntries?: WishlistEntry[];
  onClose: () => void;
  onSelectSimilar: (fragrance: Fragrance) => void;
  isWishlisted: (id: string) => boolean;
  isOnShelf: (id: string) => boolean;
  isCompared: (id: string) => boolean;
  onToggleWishlist: (fragrance: Fragrance) => void;
  onToggleShelf: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
  onUpdateShelfEntry?: (
    id: string,
    patch: Partial<
      Pick<
        ShelfEntry,
        'format' | 'personalRating' | 'occasion' | 'batchCode' | 'wearNotes' | 'shelfName'
      >
    >
  ) => void;
}

type PyramidTier = 'top' | 'heart' | 'base' | null;
type DetailTab = 'dossier' | '3d' | 'fingerprint';

function buildTastingObservation(
  detail: Fragrance,
  top: string[],
  base: string[]
): string {
  const accords = detail.mainAccords.slice(0, 3).map((a) => a.toLowerCase());
  const openingLead = top.slice(0, 2).join(' and ');
  const baseAnchor = base.slice(0, 2).join(' and ');

  const isSweetHeavy = accords.some((a) =>
    ['sweet', 'vanilla', 'gourmand', 'caramel', 'amber'].some((k) => a.includes(k))
  );
  const isFreshAiry = accords.some((a) =>
    ['citrus', 'aquatic', 'fresh', 'green', 'marine', 'ozonic'].some((k) =>
      a.includes(k)
    )
  );
  const isDryWood = accords.some((a) =>
    ['woody', 'earthy', 'mossy', 'aromatic'].some((k) => a.includes(k))
  );

  const parts: string[] = [];
  if (openingLead) {
    parts.push(`The opening leans on ${openingLead}`);
  } else if (accords[0]) {
    parts.push(`Opens directly into a ${accords[0]} register`);
  }

  if (baseAnchor) {
    parts.push(
      `before settling over ${baseAnchor} in the drydown${
        isDryWood && !isSweetHeavy ? ' with a dry, un-syrupy finish' : ''
      }.`
    );
  } else if (parts.length > 0) {
    parts.push('.');
  }

  if (isSweetHeavy && !isFreshAiry) {
    parts.push(
      'With noticeable warmth in the base, it fares best in cooler air or measured sprays.'
    );
  } else if (isFreshAiry && !isSweetHeavy) {
    parts.push(
      'Built for air and higher temperatures, offering clean lift rather than a heavy trail.'
    );
  }

  return parts.join(' ').replace(/\s+\./g, '.');
}

function inferConcentrationLabel(
  name: string,
  scentoConcentration: string | null | undefined
): string | null {
  if (scentoConcentration) return scentoConcentration;
  const lower = name.toLowerCase();
  if (lower.includes('extrait')) return 'Extrait de Parfum';
  if (lower.includes('eau de parfum') || /\bedp\b/.test(lower)) return 'Eau de Parfum';
  if (lower.includes('eau de toilette') || /\bedt\b/.test(lower)) return 'Eau de Toilette';
  if (lower.includes('eau de cologne') || lower.includes('cologne')) return 'Eau de Cologne';
  if (lower.includes('parfum')) return 'Parfum';
  return null;
}

function TickMeter({
  label,
  valueText,
  filledTicks,
  totalTicks = 8,
}: {
  label: string;
  valueText: string;
  filledTicks: number;
  totalTicks?: number;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <span className="text-[11px] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
        {label}
      </span>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-[3px]" aria-hidden="true">
          {Array.from({ length: totalTicks }).map((_, idx) => (
            <span
              key={idx}
              className={`h-3 w-[1.5px] ${
                idx < filledTicks ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-hairline-strong)]'
              }`}
            />
          ))}
        </div>
        <span className="min-w-[4.5rem] text-right font-mono-tabular text-[11px] text-[var(--text-primary)]">
          {valueText}
        </span>
      </div>
    </div>
  );
}

export function FragranceDetailModal({
  fragrance,
  initialScento = null,
  shelfEntries = [],
  wishlistEntries = [],
  onClose,
  onSelectSimilar,
  isWishlisted,
  isOnShelf,
  isCompared,
  onToggleWishlist,
  onToggleShelf,
  onToggleCompare,
  onUpdateShelfEntry,
}: FragranceDetailModalProps) {
  const [detail, setDetail] = useState<Fragrance | null>(fragrance);
  const [similar, setSimilar] = useState<Fragrance[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [scentoPortrait, setScentoPortrait] = useState<ScentoPortrait | null>(
    initialScento
  );
  const [loadingScento, setLoadingScento] = useState(false);

  const [activeTab, setActiveTab] = useState<DetailTab>('dossier');
  const [inspectZoomed, setInspectZoomed] = useState(false);

  const [hoveredTier, setHoveredTier] = useState<PyramidTier>(null);
  const [activeNote, setActiveNote] = useState<string | null>(null);
  const [noteMatches, setNoteMatches] = useState<Fragrance[]>([]);
  const [loadingNoteMatches, setLoadingNoteMatches] = useState(false);

  useEffect(() => {
    const resolvedInitial = initialScento ?? fragrance?.scento ?? null;
    setDetail(fragrance);
    setSimilar([]);
    setScentoPortrait(resolvedInitial);
    setHoveredTier(null);
    setActiveNote(null);
    setNoteMatches([]);
    setActiveTab('dossier');
    setInspectZoomed(false);
    if (!fragrance) return;

    const controller = new AbortController();
    setLoadingDetail(true);

    fetchFragranceDetail(fragrance.id, controller.signal)
      .then((res) => {
        setDetail(res.fragrance);
        setSimilar(res.similar || []);
        if (res.fragrance?.scento) {
          setScentoPortrait(res.fragrance.scento);
          setLoadingScento(false);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDetail(false);
      });

    if (!resolvedInitial) {
      setLoadingScento(true);
      fetchScentoPortrait(fragrance.name, fragrance.brandName, controller.signal)
        .then((portrait) => {
          if (!controller.signal.aborted && portrait) setScentoPortrait(portrait);
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setLoadingScento(false);
        });
    } else {
      setLoadingScento(false);
    }

    return () => controller.abort();
  }, [fragrance, initialScento]);

  useEffect(() => {
    if (!activeNote) {
      setNoteMatches([]);
      return;
    }
    const controller = new AbortController();
    setLoadingNoteMatches(true);

    fetchCatalogPage(
      {
        q: '',
        brand: '',
        perfumer: '',
        country: '',
        gender: 'all',
        category: 'all',
        accord: '',
        note: activeNote,
        notes: [],
        yearMin: '',
        yearMax: '',
        minRating: '',
        minVotes: '50',
        hasImage: true,
        sort: 'rating_count_desc',
        page: 1,
        pageSize: 4,
      },
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) {
          setNoteMatches(res.items.filter((x) => x.id !== detail?.id).slice(0, 4));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingNoteMatches(false);
      });

    return () => controller.abort();
  }, [activeNote, detail?.id]);

  useEffect(() => {
    if (!fragrance) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fragrance, onClose]);

  const wardrobeContext = useMemo(() => {
    if (!detail) return null;
    const shelfNotes = new Set<string>();
    const shelfAccords = new Set<string>();
    for (const s of shelfEntries) {
      if (s.fragrance.id === detail.id) continue;
      for (const n of s.fragrance.allNotes) shelfNotes.add(n.toLowerCase());
      for (const a of s.fragrance.mainAccords) shelfAccords.add(a.toLowerCase());
    }
    const sharedWithShelf = detail.allNotes.filter((n) =>
      shelfNotes.has(n.toLowerCase())
    );
    const sharedAccords = detail.mainAccords.filter((a) =>
      shelfAccords.has(a.toLowerCase())
    );
    const newNotes = detail.allNotes.filter((n) => !shelfNotes.has(n.toLowerCase()));

    let confidenceLabel = 'Early Index Entry';
    if (detail.ratingCount >= 1000) confidenceLabel = 'Established Reference (1,000+ votes)';
    else if (detail.ratingCount >= 200) confidenceLabel = 'Solid Consensus (200+ votes)';
    else if (detail.ratingCount >= 30) confidenceLabel = 'Growing Consensus (30+ votes)';

    return {
      hasCabinet: shelfEntries.length > 0,
      wishlistCount: wishlistEntries.length,
      sharedWithShelf: sharedWithShelf.slice(0, 5),
      sharedAccords: sharedAccords.slice(0, 3),
      noveltyRatio:
        detail.allNotes.length > 0
          ? Math.round((newNotes.length / detail.allNotes.length) * 100)
          : null,
      confidenceLabel,
    };
  }, [detail, shelfEntries, wishlistEntries.length]);

  if (!fragrance || !detail) return null;

  const atmosphere = getFragranceAtmosphere(detail);

  const topNotes =
    detail.topNotes.length > 0
      ? detail.topNotes
      : scentoPortrait?.detail.pyramid?.top || [];
  const middleNotes =
    detail.middleNotes.length > 0
      ? detail.middleNotes
      : scentoPortrait?.detail.pyramid?.heart || [];
  const baseNotes =
    detail.baseNotes.length > 0
      ? detail.baseNotes
      : scentoPortrait?.detail.pyramid?.base || [];

  const hasPyramid =
    topNotes.length > 0 || middleNotes.length > 0 || baseNotes.length > 0;
  const releaseYear = detail.releaseYear ?? scentoPortrait?.detail.year ?? null;
  const perfumers =
    detail.perfumers.length > 0
      ? detail.perfumers
      : scentoPortrait?.detail.perfumer
      ? [scentoPortrait.detail.perfumer]
      : [];
  const concentrationLabel = inferConcentrationLabel(
    detail.name,
    scentoPortrait?.detail.concentration
  );

  const accordLines = detail.mainAccords.slice(0, 6).map((accord, idx) => ({
    label: accord.charAt(0).toUpperCase() + accord.slice(1),
    pct: Math.max(32, 100 - idx * 12),
    color: getSwatchHex(accord),
  }));

  const handleJumpToId = (targetId: string) => {
    fetchFragranceDetail(targetId)
      .then((res) => {
        if (res.fragrance) {
          onSelectSimilar(res.fragrance);
        }
      })
      .catch(() => {});
  };

  const tastingNote = buildTastingObservation(detail, topNotes, baseNotes);
  const safeExternalUrl = isSafeExternalUrl(detail.sourceUrl)
    ? detail.sourceUrl
    : null;
  const safeScentoPageUrl =
    scentoPortrait?.scento_page && isSafeExternalUrl(scentoPortrait.scento_page.url)
      ? scentoPortrait.scento_page.url
      : null;

  const pyramidLayers: {
    key: Exclude<PyramidTier, null>;
    title: string;
    subtitle: string;
    notes: string[];
  }[] = [
    { key: 'top', title: 'Top', subtitle: 'Opening minutes', notes: topNotes },
    { key: 'heart', title: 'Heart', subtitle: 'Core hours', notes: middleNotes },
    { key: 'base', title: 'Base', subtitle: 'Skin drydown', notes: baseNotes },
  ];

  // Honest architectural structure ticks from real note & accord counts
  const noteCount = detail.allNotes.length;
  const accordCount = detail.mainAccords.length;
  const noteTicks = Math.min(8, Math.max(1, Math.round(noteCount / 2)));
  const accordTicks = Math.min(8, Math.max(1, accordCount));
  const ratingTicks =
    detail.ratingValue !== null
      ? Math.min(8, Math.max(1, Math.round((detail.ratingValue / 5) * 8)))
      : 0;

  return (
    <AnimatePresence>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fragrance-detail-title"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[var(--backdrop-scrim)] p-4 backdrop-blur-[6px] sm:p-6 lg:p-10"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.985 }}
          transition={{ duration: 0.22, ease: [0.25, 0.8, 0.25, 1] }}
          className="lg-panel relative my-auto w-full max-w-5xl overflow-hidden rounded-2xl text-[var(--text-primary)]"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fragrance monograph"
            className="lg-btn absolute right-4 top-4 z-20 inline-flex h-9 w-9 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="grid grid-cols-1 md:grid-cols-12 md:divide-x md:divide-[var(--border-hairline)]">
            {/* Left Monograph Column: Framed Bottle, Metadata Ledger & Actions */}
            <div className="flex flex-col justify-between bg-[var(--bg-surface)]/45 p-6 sm:p-8 md:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                    {atmosphere.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectZoomed((z) => !z)}
                    aria-pressed={inspectZoomed}
                    className="lg-btn inline-flex items-center gap-1.5 px-3 py-1 font-mono-tabular text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {inspectZoomed ? (
                      <>
                        <ZoomOut className="h-3 w-3" aria-hidden="true" />
                        <span>1×</span>
                      </>
                    ) : (
                      <>
                        <ZoomIn className="h-3 w-3" aria-hidden="true" />
                        <span>1.5×</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-5 overflow-hidden rounded-2xl">
                  <div
                    className="transition-transform duration-300 ease-out motion-reduce:transform-none"
                    style={{ transform: `scale(${inspectZoomed ? 1.24 : 1})` }}
                  >
                    <FragranceImageFrame
                      name={detail.name}
                      brandName={detail.brandName}
                      image={detail.image}
                      size="detail"
                    />
                  </div>
                </div>

                {/* Archival Specs Ledger */}
                <dl className="mt-6 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] text-xs">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-[var(--text-secondary)]">House</dt>
                    <dd className="text-right font-medium text-[var(--text-primary)]">
                      {detail.brandName}
                      {detail.country ? ` · ${detail.country}` : ''}
                    </dd>
                  </div>
                  {releaseYear && (
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="text-[var(--text-secondary)]">Release Year</dt>
                      <dd className="font-mono-tabular text-[var(--text-primary)]">{releaseYear}</dd>
                    </div>
                  )}
                  {perfumers.length > 0 && (
                    <div className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="shrink-0 text-[var(--text-secondary)]">Perfumer</dt>
                      <dd className="text-right text-[var(--text-primary)]">{perfumers.join(', ')}</dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-[var(--text-secondary)]">
                      {concentrationLabel ? 'Concentration' : 'Audience'}
                    </dt>
                    <dd className="capitalize text-[var(--text-primary)]">
                      {concentrationLabel || detail.gender || 'Unisex'}
                    </dd>
                  </div>
                </dl>

                {/* Minimal Vertical-Tick Structural Gauges */}
                <div className="mt-4 divide-y divide-[var(--border-hairline)]">
                  <TickMeter
                    label="Notes Indexed"
                    valueText={noteCount > 0 ? `${noteCount} listed` : '—'}
                    filledTicks={noteCount > 0 ? noteTicks : 0}
                  />
                  <TickMeter
                    label="Accord Breadth"
                    valueText={accordCount > 0 ? `${accordCount} accords` : '—'}
                    filledTicks={accordCount > 0 ? accordTicks : 0}
                  />
                  {detail.ratingValue !== null && (
                    <TickMeter
                      label="Community Score"
                      valueText={`${detail.ratingValue.toFixed(2)} / 5`}
                      filledTicks={ratingTicks}
                    />
                  )}
                </div>

                {/* Monograph Primary & Secondary Liquid Glass Actions */}
                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleShelf(detail)}
                    className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] ${
                      isOnShelf(detail.id) ? 'lg-btn border-[var(--accent-primary)] text-[var(--accent-primary)]' : 'lg-btn-primary'
                    }`}
                  >
                    {isOnShelf(detail.id) ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{isOnShelf(detail.id) ? 'On My Shelf' : 'Add to Shelf'}</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(detail)}
                      className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 px-3 text-xs font-medium ${
                        isWishlisted(detail.id)
                          ? 'lg-btn-primary'
                          : 'lg-btn'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isWishlisted(detail.id) ? 'Saved' : 'Wishlist'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleCompare(detail)}
                      className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 px-3 text-xs font-medium ${
                        isCompared(detail.id)
                          ? 'lg-btn-primary'
                          : 'lg-btn'
                      }`}
                    >
                      <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isCompared(detail.id) ? 'Paired' : 'Compare'}</span>
                    </button>
                  </div>

                  {(() => {
                    const currentShelf = shelfEntries.find((s) => s.fragrance.id === detail.id);
                    if (!currentShelf || !onUpdateShelfEntry) return null;
                    return (
                      <div className="lg-panel mt-2 space-y-2.5 rounded-2xl p-3.5 text-xs">
                        <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[var(--accent-primary)]">
                          Shelf Ledger Entry
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] text-[var(--text-secondary)]">
                            Format
                            <select
                              value={currentShelf.format}
                              onChange={(e) =>
                                onUpdateShelfEntry(detail.id, {
                                  format: e.target.value as ShelfEntry['format'],
                                })
                              }
                              className="lg-input mt-1 h-8 w-full px-2 text-xs"
                            >
                              <option value="Full Bottle">Full Bottle</option>
                              <option value="Decant">Decant</option>
                              <option value="Sample">Sample</option>
                            </select>
                          </label>
                          <label className="text-[11px] text-[var(--text-secondary)]">
                            Batch Code
                            <input
                              type="text"
                              value={currentShelf.batchCode ?? ''}
                              onChange={(e) =>
                                onUpdateShelfEntry(detail.id, { batchCode: e.target.value })
                              }
                              placeholder="e.g. A34 · 2024"
                              className="lg-input mt-1 h-8 w-full px-2 font-mono-tabular text-xs"
                            />
                          </label>
                        </div>
                        <label className="block text-[11px] text-[var(--text-secondary)]">
                          Wear Notes
                          <input
                            type="text"
                            value={currentShelf.wearNotes ?? currentShelf.occasion ?? ''}
                            onChange={(e) =>
                              onUpdateShelfEntry(detail.id, {
                                wearNotes: e.target.value,
                                occasion: e.target.value,
                              })
                            }
                            placeholder="Sprays, skin performance, season..."
                            className="lg-input mt-1 h-8 w-full px-2 text-xs"
                          />
                        </label>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Provenance Footer */}
              <div className="mt-6 space-y-1.5 border-t border-[var(--border-hairline)] pt-4 text-[11px] text-[var(--text-muted)]">
                <div className="flex items-center justify-between gap-2">
                  <span>{detail.externalId > 0 ? 'Archive ID' : 'Archive Slug'}</span>
                  <span className="truncate font-mono-tabular text-[var(--text-secondary)]">
                    {detail.externalId > 0 ? `#${detail.externalId}` : detail.slug}
                  </span>
                </div>
                {detail.image?.attribution && (
                  <p className="leading-relaxed">{detail.image.attribution}</p>
                )}
                {safeExternalUrl && (
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    <span>Source record</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            {/* Right Monograph Column: Olfactory Narrative, Pyramid & Accords */}
            <div className="p-6 sm:p-8 md:col-span-7">
              <div className="pr-10">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                  {detail.brandName}
                  {concentrationLabel ? ` · ${concentrationLabel}` : ''}
                </p>
                <h2
                  id="fragrance-detail-title"
                  className="mt-1.5 font-display text-3xl font-semibold leading-tight text-[var(--text-primary)] sm:text-4xl [text-wrap:balance]"
                >
                  {detail.name}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                  {releaseYear && <span className="font-mono-tabular">{releaseYear}</span>}
                  {releaseYear && <span aria-hidden="true">·</span>}
                  <span className="capitalize">{detail.gender}</span>
                  {detail.ratingValue !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
                        {detail.ratingValue.toFixed(2)} / 5.00
                      </span>
                      <span className="font-mono-tabular text-[var(--text-muted)]">
                        ({detail.ratingCount.toLocaleString()} reviews)
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Monograph Segmented Tabs */}
              <div className="mt-6 border-b border-[var(--border-hairline)] pb-4">
                <div className="lg-pill-track inline-flex flex-wrap items-center gap-1 p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('dossier')}
                    className={`lg-pill px-4 py-1.5 text-xs font-semibold ${
                      activeTab === 'dossier'
                        ? 'lg-pill-active'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Pyramid &amp; Lineage
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('3d')}
                    className={`lg-pill px-4 py-1.5 text-xs font-semibold ${
                      activeTab === '3d'
                        ? 'lg-pill-active'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    3D Specimen
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('fingerprint')}
                    className={`lg-pill px-4 py-1.5 text-xs font-semibold ${
                      activeTab === 'fingerprint'
                        ? 'lg-pill-active'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Fingerprint
                  </button>
                </div>
              </div>

              {activeTab === '3d' ? (
                <div className="mt-5 space-y-4">
                  <FragranceSpecimen3D
                    fragrance={detail}
                    highlightedTier={hoveredTier}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      Inspect Pyramid Orbit
                    </span>
                    <div className="lg-pill-track inline-flex items-center gap-1 p-0.5 text-xs">
                      {(['top', 'heart', 'base'] as const).map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => setHoveredTier(hoveredTier === tier ? null : tier)}
                          className={`lg-pill px-3 py-1 capitalize ${
                            hoveredTier === tier
                              ? 'lg-pill-active text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {tier}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : activeTab === 'fingerprint' ? (
                <div className="mt-5 space-y-5">
                  <FragranceFingerprint
                    fragrance={detail}
                    scento={scentoPortrait}
                    accentHex="#D15B1D"
                    tone="light"
                  />

                  {wardrobeContext && (
                    <div className="border-b border-[var(--border-hairline)] pb-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">
                          <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                          <span>Skin &amp; Shelf Fit</span>
                        </h3>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          {wardrobeContext.confidenceLabel}
                        </span>
                      </div>

                      <div className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {wardrobeContext.hasCabinet ? (
                          <>
                            <p>
                              {wardrobeContext.sharedWithShelf.length > 0 ? (
                                <>
                                  Shares{' '}
                                  <span className="font-medium text-[var(--text-primary)]">
                                    {wardrobeContext.sharedWithShelf.join(', ')}
                                  </span>{' '}
                                  with bottles already on your shelf
                                  {wardrobeContext.noveltyRatio !== null
                                    ? ` (${wardrobeContext.noveltyRatio}% distinct note contrast).`
                                    : '.'}
                                </>
                              ) : (
                                <>
                                  Minimal note overlap with your current shelf — introduces a distinct register.
                                </>
                              )}
                            </p>
                            {wardrobeContext.sharedAccords.length > 0 && (
                              <p className="text-[var(--text-muted)]">
                                Familiar accord footing:{' '}
                                <span className="capitalize text-[var(--accent-primary)]">
                                  {wardrobeContext.sharedAccords.join(' · ')}
                                </span>
                              </p>
                            )}
                          </>
                        ) : (
                          <p>
                            Add bottles to your shelf to compare note overlap before sampling or collecting.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* OG <-> Dupe Lineage Mapping */}
                  {(detail.classification?.inspiredBy ||
                    (detail.classification?.dupes && detail.classification.dupes.length > 0) ||
                    detail.classification?.tier) && (
                    <div className="mt-5 rounded-2xl bg-[var(--bg-surface)]/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                          Lineage &amp; House Tier
                        </span>
                        <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                          {detail.classification?.tier === 'dupe'
                            ? 'Inspired House'
                            : detail.classification?.tier}
                        </span>
                      </div>

                      {detail.classification?.inspiredBy && (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-[var(--text-secondary)]">
                            Inspired by OG:
                          </span>
                          <button
                            type="button"
                            onClick={() => handleJumpToId(detail.classification!.inspiredBy!.id)}
                            className="lg-btn px-3.5 py-1 text-xs font-semibold text-[var(--accent-primary)]"
                          >
                            {detail.classification.inspiredBy.brandName} ·{' '}
                            {detail.classification.inspiredBy.name} →
                          </button>
                        </div>
                      )}

                      {detail.classification?.dupes && detail.classification.dupes.length > 0 && (
                        <div className="mt-2.5">
                          <p className="text-xs text-[var(--text-secondary)]">
                            Tracked Dupes ({detail.classification.dupes.length}):
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {detail.classification.dupes.map((dupe) => (
                              <button
                                key={dupe.id}
                                type="button"
                                onClick={() => handleJumpToId(dupe.id)}
                                className="lg-pill lg-pill-idle px-3 py-1 text-xs font-medium text-[var(--text-primary)]"
                              >
                                {dupe.brandName} · {dupe.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Olfactory Narrative */}
                  {(tastingNote || detail.description) && (
                    <div className="mt-5 space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {tastingNote && <p className="text-[var(--text-primary)]">{tastingNote}</p>}
                      {detail.description && <p>{detail.description}</p>}
                    </div>
                  )}

                  {loadingScento && !scentoPortrait && (
                    <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
                      <div className="h-3 w-36 animate-pulse rounded bg-[var(--bg-surface)]" />
                      <div className="mt-2 h-10 w-full animate-pulse rounded bg-[var(--bg-surface)]" />
                    </div>
                  )}

                  {scentoPortrait && (
                    <div className="mt-5 border-t border-[var(--border-hairline)] pt-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                          Editorial Study
                        </h3>
                        {scentoPortrait.cite && (
                          <span className="text-[11px] text-[var(--text-muted)]">{scentoPortrait.cite}</span>
                        )}
                      </div>

                      {scentoPortrait.lede && (
                        <p className="mt-2 font-display text-lg leading-snug text-[var(--text-primary)]">
                          {scentoPortrait.lede}
                        </p>
                      )}

                      <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2.5 text-xs sm:grid-cols-2">
                        {(scentoPortrait.detail.family || scentoPortrait.detail.subfamily) && (
                          <div>
                            <dt className="text-[var(--text-muted)]">Family</dt>
                            <dd className="mt-0.5 text-[var(--text-primary)]">
                              {[scentoPortrait.detail.family, scentoPortrait.detail.subfamily]
                                .filter(Boolean)
                                .join(' · ')}
                            </dd>
                          </div>
                        )}

                        {scentoPortrait.detail.character_words.length > 0 && (
                          <div>
                            <dt className="text-[var(--text-muted)]">Texture</dt>
                            <dd className="mt-0.5 capitalize text-[var(--text-primary)]">
                              {scentoPortrait.detail.character_words.join(' · ')}
                            </dd>
                          </div>
                        )}

                        {scentoPortrait.detail.wears &&
                          (scentoPortrait.detail.wears.seasons.length > 0 ||
                            scentoPortrait.detail.wears.hours.length > 0) && (
                            <div>
                              <dt className="text-[var(--text-muted)]">Season &amp; Hour</dt>
                              <dd className="mt-0.5 capitalize text-[var(--text-primary)]">
                                {[
                                  ...scentoPortrait.detail.wears.seasons,
                                  ...scentoPortrait.detail.wears.hours,
                                ].join(' · ')}
                              </dd>
                            </div>
                          )}

                        {scentoPortrait.detail.signature_materials.length > 0 && (
                          <div>
                            <dt className="text-[var(--text-muted)]">Signature Materials</dt>
                            <dd className="mt-0.5 text-[var(--text-primary)]">
                              {scentoPortrait.detail.signature_materials.join(' · ')}
                            </dd>
                          </div>
                        )}
                      </dl>

                      {(safeScentoPageUrl || scentoPortrait.further_reading.length > 0) && (
                        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                          {safeScentoPageUrl && scentoPortrait.scento_page && (
                            <a
                              href={safeScentoPageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                            >
                              <span>{scentoPortrait.scento_page.label}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                          {scentoPortrait.further_reading.slice(0, 3).map((link) => (
                            <a
                              key={link.url}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
                            >
                              <span>{link.label}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3-Row Hairline Note Pyramid */}
                  <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                        Note Pyramid
                      </h3>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Click any ingredient to cross-reference
                      </span>
                    </div>

                    {hasPyramid ? (
                      <div className="mt-3 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                        {pyramidLayers.map((layer) => {
                          if (layer.notes.length === 0) return null;
                          const isHighlighted = hoveredTier === layer.key;
                          const dimmed = hoveredTier !== null && !isHighlighted;
                          return (
                            <div
                              key={layer.key}
                              onMouseEnter={() => setHoveredTier(layer.key)}
                              onMouseLeave={() => setHoveredTier(null)}
                              className={`grid grid-cols-1 gap-2 py-3.5 transition-opacity sm:grid-cols-12 sm:items-baseline ${
                                dimmed ? 'opacity-55' : 'opacity-100'
                              }`}
                            >
                              <div className="sm:col-span-4">
                                <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                                  {layer.title}
                                </p>
                                <p className="text-[11px] text-[var(--text-muted)]">{layer.subtitle}</p>
                              </div>

                              <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs sm:col-span-8">
                                {layer.notes.map((note) => {
                                  const selected =
                                    activeNote?.toLowerCase() === note.toLowerCase();
                                  return (
                                    <button
                                      key={note}
                                      type="button"
                                      onClick={() => setActiveNote(selected ? null : note)}
                                      className={`border-b pb-0.5 transition-colors ${
                                        selected
                                          ? 'border-[var(--accent-primary)] font-semibold text-[var(--accent-primary)]'
                                          : 'border-[var(--border-hairline-strong)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]'
                                      }`}
                                    >
                                      {note}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : detail.allNotes.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
                        {detail.allNotes.map((note) => {
                          const selected = activeNote?.toLowerCase() === note.toLowerCase();
                          return (
                            <button
                              key={note}
                              type="button"
                              onClick={() => setActiveNote(selected ? null : note)}
                              className={`border-b pb-0.5 transition-colors ${
                                selected
                                  ? 'border-[var(--accent-primary)] font-semibold text-[var(--accent-primary)]'
                                  : 'border-[var(--border-hairline-strong)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                              }`}
                            >
                              {note}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[var(--text-muted)]">
                        Individual note pyramid not supplied in the source archive.
                      </p>
                    )}

                    {/* Inline Liquid Glass Note Cross-Reference */}
                    {activeNote && (
                      <div className="lg-panel mt-4 rounded-2xl p-4 text-[var(--text-primary)]">
                        <div className="flex items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--accent-primary)]">
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cross-Reference · {activeNote}</span>
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveNote(null)}
                            className="lg-btn px-2.5 py-0.5 text-[11px] text-[var(--text-secondary)]"
                          >
                            Close
                          </button>
                        </div>

                        {loadingNoteMatches ? (
                          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            {[1, 2, 3, 4].map((n) => (
                              <div key={n} className="h-14 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
                            ))}
                          </div>
                        ) : noteMatches.length === 0 ? (
                          <p className="mt-2 text-xs text-[var(--text-secondary)]">
                            No additional photographed entries surfaced for this note.
                          </p>
                        ) : (
                          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {noteMatches.map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => onSelectSimilar(m)}
                                className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] pb-2 text-left hover:border-[var(--accent-primary)]"
                              >
                                <div className="w-10 shrink-0">
                                  <FragranceImageFrame
                                    name={m.name}
                                    brandName={m.brandName}
                                    image={m.image}
                                    size="thumb"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                                    {m.brandName}
                                  </p>
                                  <p className="truncate font-display text-base font-semibold text-[var(--text-primary)]">
                                    {m.name}
                                  </p>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Accord Breakdown */}
                  {accordLines.length > 0 && (
                    <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                          Accord Breakdown
                        </h3>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          Dominance order
                        </span>
                      </div>
                      <ul className="mt-3 space-y-2">
                        {accordLines.map((row) => (
                          <li
                            key={row.label}
                            className="grid grid-cols-12 items-center gap-3 text-xs"
                          >
                            <span className="col-span-4 truncate font-medium text-[var(--text-primary)]">
                              {row.label}
                            </span>
                            <div className="col-span-7 h-[3px] w-full bg-[var(--border-hairline)]">
                              <div
                                className="h-full"
                                style={{
                                  width: `${row.pct}%`,
                                  backgroundColor: row.color,
                                }}
                              />
                            </div>
                            <span className="col-span-1 text-right font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                              {row.pct}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}

              {/* Related Accord Profiles */}
              {(loadingDetail || similar.length > 0) && (
                <div className="mt-8 border-t border-[var(--border-hairline)] pt-6">
                  <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    Related Formulations
                  </h3>
                  {loadingDetail && similar.length === 0 ? (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="h-20 animate-pulse rounded-xl bg-[var(--bg-surface)]" />
                      ))}
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {similar.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectSimilar(item)}
                          className="flex items-center gap-3 border-b border-[var(--border-hairline)] pb-2.5 text-left transition-colors hover:border-[var(--accent-primary)]"
                        >
                          <div className="w-12 shrink-0">
                            <FragranceImageFrame
                              name={item.name}
                              brandName={item.brandName}
                              image={item.image}
                              size="thumb"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                              {item.brandName}
                            </p>
                            <p className="truncate font-display text-base font-semibold text-[var(--text-primary)]">
                              {item.name}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
