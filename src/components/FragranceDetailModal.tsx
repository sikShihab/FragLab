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
type DetailTab = 'dossier' | 'fingerprint';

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
      <span className="text-[11px] uppercase tracking-[0.12em] text-[#635D54]">
        {label}
      </span>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-[3px]" aria-hidden="true">
          {Array.from({ length: totalTicks }).map((_, idx) => (
            <span
              key={idx}
              className={`h-3 w-[1.5px] ${
                idx < filledTicks ? 'bg-[#8C5A32]' : 'bg-[rgba(28,26,23,0.16)]'
              }`}
            />
          ))}
        </div>
        <span className="min-w-[4.5rem] text-right font-mono-tabular text-[11px] text-[#1C1A17]">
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
        className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#1C1A17]/40 p-4 backdrop-blur-[2px] sm:p-6 lg:p-10"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="relative my-auto w-full max-w-5xl overflow-hidden rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] text-[#1C1A17]"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fragrance monograph"
            className="absolute right-4 top-4 z-20 inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] text-[#635D54] transition-colors hover:border-[#8C5A32] hover:text-[#1C1A17]"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="grid grid-cols-1 md:grid-cols-12 md:divide-x md:divide-[rgba(28,26,23,0.12)]">
            {/* Left Monograph Column: Framed Bottle, Metadata Ledger & Actions */}
            <div className="flex flex-col justify-between bg-[#F7F4EF]/65 p-6 sm:p-8 md:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-[#8C5A32]">
                    {atmosphere.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectZoomed((z) => !z)}
                    aria-pressed={inspectZoomed}
                    className="inline-flex items-center gap-1.5 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5] px-2.5 py-1 font-mono-tabular text-[11px] text-[#635D54] transition-colors hover:border-[#8C5A32] hover:text-[#1C1A17]"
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

                <div className="mt-5 overflow-hidden rounded-[2px]">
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
                <dl className="mt-6 divide-y divide-[rgba(28,26,23,0.1)] border-y border-[rgba(28,26,23,0.12)] text-xs">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-[#635D54]">House</dt>
                    <dd className="text-right font-medium text-[#1C1A17]">
                      {detail.brandName}
                      {detail.country ? ` · ${detail.country}` : ''}
                    </dd>
                  </div>
                  {releaseYear && (
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="text-[#635D54]">Release Year</dt>
                      <dd className="font-mono-tabular text-[#1C1A17]">{releaseYear}</dd>
                    </div>
                  )}
                  {perfumers.length > 0 && (
                    <div className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="shrink-0 text-[#635D54]">Perfumer</dt>
                      <dd className="text-right text-[#1C1A17]">{perfumers.join(', ')}</dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-[#635D54]">
                      {concentrationLabel ? 'Concentration' : 'Audience'}
                    </dt>
                    <dd className="capitalize text-[#1C1A17]">
                      {concentrationLabel || detail.gender || 'Unisex'}
                    </dd>
                  </div>
                </dl>

                {/* Minimal Vertical-Tick Structural Gauges */}
                <div className="mt-4 divide-y divide-[rgba(28,26,23,0.08)]">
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

                {/* Monograph Primary & Secondary Actions */}
                <div className="mt-6 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleShelf(detail)}
                    className={`inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[2px] border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                      isOnShelf(detail.id)
                        ? 'border-[#1C1A17] bg-[#1C1A17] text-[#FAF8F5]'
                        : 'border-[#8C5A32] bg-[#8C5A32] text-[#FAF8F5] hover:bg-[#734826]'
                    }`}
                  >
                    {isOnShelf(detail.id) ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{isOnShelf(detail.id) ? 'On My Shelf' : 'Add to Shelf'}</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(detail)}
                      className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[2px] border px-3 text-xs font-medium transition-colors ${
                        isWishlisted(detail.id)
                          ? 'border-[#8C5A32] bg-[#EFECE4] text-[#8C5A32]'
                          : 'border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] text-[#1C1A17] hover:border-[#8C5A32]'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isWishlisted(detail.id) ? 'Saved' : 'Wishlist'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleCompare(detail)}
                      className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[2px] border px-3 text-xs font-medium transition-colors ${
                        isCompared(detail.id)
                          ? 'border-[#8C5A32] bg-[#EFECE4] text-[#8C5A32]'
                          : 'border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] text-[#1C1A17] hover:border-[#8C5A32]'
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
                      <div className="mt-2 space-y-2.5 rounded-[2px] border border-[rgba(28,26,23,0.12)] bg-[#FAF8F5] p-3 text-xs">
                        <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#8C5A32]">
                          Shelf Ledger Entry
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] text-[#635D54]">
                            Format
                            <select
                              value={currentShelf.format}
                              onChange={(e) =>
                                onUpdateShelfEntry(detail.id, {
                                  format: e.target.value as ShelfEntry['format'],
                                })
                              }
                              className="mt-1 h-8 w-full rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#F7F4EF] px-2 text-xs text-[#1C1A17]"
                            >
                              <option value="Full Bottle">Full Bottle</option>
                              <option value="Decant">Decant</option>
                              <option value="Sample">Sample</option>
                            </select>
                          </label>
                          <label className="text-[11px] text-[#635D54]">
                            Batch Code
                            <input
                              type="text"
                              value={currentShelf.batchCode ?? ''}
                              onChange={(e) =>
                                onUpdateShelfEntry(detail.id, { batchCode: e.target.value })
                              }
                              placeholder="e.g. A34 · 2024"
                              className="mt-1 h-8 w-full rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#F7F4EF] px-2 font-mono-tabular text-xs text-[#1C1A17]"
                            />
                          </label>
                        </div>
                        <label className="block text-[11px] text-[#635D54]">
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
                            className="mt-1 h-8 w-full rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#F7F4EF] px-2 text-xs text-[#1C1A17]"
                          />
                        </label>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Provenance Footer */}
              <div className="mt-6 space-y-1.5 border-t border-[rgba(28,26,23,0.12)] pt-4 text-[11px] text-[#8E867B]">
                <div className="flex items-center justify-between gap-2">
                  <span>{detail.externalId > 0 ? 'Archive ID' : 'Archive Slug'}</span>
                  <span className="truncate font-mono-tabular text-[#635D54]">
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
                    className="inline-flex items-center gap-1.5 font-medium text-[#8C5A32] hover:underline"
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
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C5A32]">
                  {detail.brandName}
                  {concentrationLabel ? ` · ${concentrationLabel}` : ''}
                </p>
                <h2
                  id="fragrance-detail-title"
                  className="mt-1.5 font-display text-3xl font-semibold leading-tight text-[#1C1A17] sm:text-4xl [text-wrap:balance]"
                >
                  {detail.name}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#635D54]">
                  {releaseYear && <span className="font-mono-tabular">{releaseYear}</span>}
                  {releaseYear && <span aria-hidden="true">·</span>}
                  <span className="capitalize">{detail.gender}</span>
                  {detail.ratingValue !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular font-medium text-[#1C1A17]">
                        {detail.ratingValue.toFixed(2)} / 5.00
                      </span>
                      <span className="font-mono-tabular text-[#8E867B]">
                        ({detail.ratingCount.toLocaleString()} reviews)
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Monograph Tabs */}
              <div className="mt-6 flex items-center gap-6 border-b border-[rgba(28,26,23,0.12)]">
                <button
                  type="button"
                  onClick={() => setActiveTab('dossier')}
                  className={`border-b-2 pb-2.5 text-xs font-semibold transition-colors ${
                    activeTab === 'dossier'
                      ? 'border-[#8C5A32] text-[#1C1A17]'
                      : 'border-transparent text-[#8E867B] hover:text-[#1C1A17]'
                  }`}
                >
                  Olfactory Narrative &amp; Pyramid
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('fingerprint')}
                  className={`border-b-2 pb-2.5 text-xs font-semibold transition-colors ${
                    activeTab === 'fingerprint'
                      ? 'border-[#8C5A32] text-[#1C1A17]'
                      : 'border-transparent text-[#8E867B] hover:text-[#1C1A17]'
                  }`}
                >
                  Formulation Sheet &amp; Shelf Fit
                </button>
              </div>

              {activeTab === 'fingerprint' ? (
                <div className="mt-5 space-y-5">
                  <FragranceFingerprint
                    fragrance={detail}
                    scento={scentoPortrait}
                    accentHex="#8C5A32"
                    tone="light"
                  />

                  {wardrobeContext && (
                    <div className="border-b border-[rgba(28,26,23,0.12)] pb-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C1A17]">
                          <ShieldCheck className="h-4 w-4 text-[#8C5A32]" aria-hidden="true" />
                          <span>Skin &amp; Shelf Fit</span>
                        </h3>
                        <span className="font-mono-tabular text-[11px] text-[#8E867B]">
                          {wardrobeContext.confidenceLabel}
                        </span>
                      </div>

                      <div className="mt-3 space-y-2 text-xs leading-relaxed text-[#635D54]">
                        {wardrobeContext.hasCabinet ? (
                          <>
                            <p>
                              {wardrobeContext.sharedWithShelf.length > 0 ? (
                                <>
                                  Shares{' '}
                                  <span className="font-medium text-[#1C1A17]">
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
                              <p className="text-[#8E867B]">
                                Familiar accord footing:{' '}
                                <span className="capitalize text-[#8C5A32]">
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
                  {/* Olfactory Narrative */}
                  {(tastingNote || detail.description) && (
                    <div className="mt-5 space-y-2.5 text-sm leading-relaxed text-[#635D54]">
                      {tastingNote && <p className="text-[#1C1A17]">{tastingNote}</p>}
                      {detail.description && <p>{detail.description}</p>}
                    </div>
                  )}

                  {loadingScento && !scentoPortrait && (
                    <div className="mt-5 border-t border-[rgba(28,26,23,0.1)] pt-4">
                      <div className="h-3 w-36 animate-pulse bg-[#EFECE4]" />
                      <div className="mt-2 h-10 w-full animate-pulse bg-[#EFECE4]" />
                    </div>
                  )}

                  {scentoPortrait && (
                    <div className="mt-5 border-t border-[rgba(28,26,23,0.1)] pt-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
                          Editorial Study
                        </h3>
                        {scentoPortrait.cite && (
                          <span className="text-[11px] text-[#8E867B]">{scentoPortrait.cite}</span>
                        )}
                      </div>

                      {scentoPortrait.lede && (
                        <p className="mt-2 font-display text-lg leading-snug text-[#1C1A17]">
                          {scentoPortrait.lede}
                        </p>
                      )}

                      <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2.5 text-xs sm:grid-cols-2">
                        {(scentoPortrait.detail.family || scentoPortrait.detail.subfamily) && (
                          <div>
                            <dt className="text-[#8E867B]">Family</dt>
                            <dd className="mt-0.5 text-[#1C1A17]">
                              {[scentoPortrait.detail.family, scentoPortrait.detail.subfamily]
                                .filter(Boolean)
                                .join(' · ')}
                            </dd>
                          </div>
                        )}

                        {scentoPortrait.detail.character_words.length > 0 && (
                          <div>
                            <dt className="text-[#8E867B]">Texture</dt>
                            <dd className="mt-0.5 capitalize text-[#1C1A17]">
                              {scentoPortrait.detail.character_words.join(' · ')}
                            </dd>
                          </div>
                        )}

                        {scentoPortrait.detail.wears &&
                          (scentoPortrait.detail.wears.seasons.length > 0 ||
                            scentoPortrait.detail.wears.hours.length > 0) && (
                            <div>
                              <dt className="text-[#8E867B]">Season &amp; Hour</dt>
                              <dd className="mt-0.5 capitalize text-[#1C1A17]">
                                {[
                                  ...scentoPortrait.detail.wears.seasons,
                                  ...scentoPortrait.detail.wears.hours,
                                ].join(' · ')}
                              </dd>
                            </div>
                          )}

                        {scentoPortrait.detail.signature_materials.length > 0 && (
                          <div>
                            <dt className="text-[#8E867B]">Signature Materials</dt>
                            <dd className="mt-0.5 text-[#1C1A17]">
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
                              className="inline-flex items-center gap-1 font-medium text-[#8C5A32] hover:underline"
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
                              className="inline-flex items-center gap-1 text-[#635D54] hover:text-[#1C1A17] hover:underline"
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
                  <div className="mt-6 border-t border-[rgba(28,26,23,0.1)] pt-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
                        Note Pyramid
                      </h3>
                      <span className="text-[11px] text-[#8E867B]">
                        Click any ingredient to cross-reference
                      </span>
                    </div>

                    {hasPyramid ? (
                      <div className="mt-3 divide-y divide-[rgba(28,26,23,0.1)] border-y border-[rgba(28,26,23,0.1)]">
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
                                <p className="font-display text-lg font-semibold text-[#1C1A17]">
                                  {layer.title}
                                </p>
                                <p className="text-[11px] text-[#8E867B]">{layer.subtitle}</p>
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
                                          ? 'border-[#8C5A32] font-semibold text-[#8C5A32]'
                                          : 'border-[rgba(28,26,23,0.18)] text-[#1C1A17] hover:border-[#8C5A32] hover:text-[#8C5A32]'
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
                                  ? 'border-[#8C5A32] font-semibold text-[#8C5A32]'
                                  : 'border-[rgba(28,26,23,0.18)] text-[#1C1A17] hover:border-[#8C5A32]'
                              }`}
                            >
                              {note}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[#8E867B]">
                        Individual note pyramid not supplied in the source archive.
                      </p>
                    )}

                    {/* Inline Note Cross-Reference */}
                    {activeNote && (
                      <div className="mt-4 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#EFECE4] p-4 text-[#1C1A17]">
                        <div className="flex items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8C5A32]">
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cross-Reference · {activeNote}</span>
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveNote(null)}
                            className="text-xs text-[#635D54] hover:text-[#1C1A17]"
                          >
                            Close
                          </button>
                        </div>

                        {loadingNoteMatches ? (
                          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            {[1, 2, 3, 4].map((n) => (
                              <div key={n} className="h-14 animate-pulse bg-[#FAF8F5]" />
                            ))}
                          </div>
                        ) : noteMatches.length === 0 ? (
                          <p className="mt-2 text-xs text-[#635D54]">
                            No additional photographed entries surfaced for this note.
                          </p>
                        ) : (
                          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {noteMatches.map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => onSelectSimilar(m)}
                                className="flex items-center gap-2.5 border-b border-[rgba(28,26,23,0.1)] pb-2 text-left hover:border-[#8C5A32]"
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
                                  <p className="truncate text-[10px] uppercase tracking-wider text-[#635D54]">
                                    {m.brandName}
                                  </p>
                                  <p className="truncate font-display text-base font-semibold text-[#1C1A17]">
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
                    <div className="mt-6 border-t border-[rgba(28,26,23,0.1)] pt-5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
                          Accord Breakdown
                        </h3>
                        <span className="font-mono-tabular text-[11px] text-[#8E867B]">
                          Dominance order
                        </span>
                      </div>
                      <ul className="mt-3 space-y-2">
                        {accordLines.map((row) => (
                          <li
                            key={row.label}
                            className="grid grid-cols-12 items-center gap-3 text-xs"
                          >
                            <span className="col-span-4 truncate font-medium text-[#1C1A17]">
                              {row.label}
                            </span>
                            <div className="col-span-7 h-[3px] w-full bg-[rgba(28,26,23,0.1)]">
                              <div
                                className="h-full"
                                style={{
                                  width: `${row.pct}%`,
                                  backgroundColor: row.color,
                                }}
                              />
                            </div>
                            <span className="col-span-1 text-right font-mono-tabular text-[11px] text-[#635D54]">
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
                <div className="mt-8 border-t border-[rgba(28,26,23,0.12)] pt-6">
                  <h3 className="font-display text-xl font-semibold text-[#1C1A17]">
                    Related Formulations
                  </h3>
                  {loadingDetail && similar.length === 0 ? (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="h-20 animate-pulse bg-[#EFECE4]" />
                      ))}
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {similar.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectSimilar(item)}
                          className="flex items-center gap-3 border-b border-[rgba(28,26,23,0.1)] pb-2.5 text-left transition-colors hover:border-[#8C5A32]"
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
                            <p className="truncate text-[11px] uppercase tracking-wider text-[#635D54]">
                              {item.brandName}
                            </p>
                            <p className="truncate font-display text-base font-semibold text-[#1C1A17]">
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
