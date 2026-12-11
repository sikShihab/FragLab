import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import {
  fetchCatalogPage,
  fetchFragranceDetail,
  fetchScentoPortrait,
  isPublicSourceUrl,
} from '../lib/api';
import { getFragranceAtmosphere } from '../lib/atmosphere';
import type {
  Fragrance,
  ScentoPortrait,
  ShelfEntry,
  WishlistEntry,
} from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { DetailFingerprintTab } from './detail/DetailFingerprintTab';
import { DetailNotesTab } from './detail/DetailNotesTab';
import { DetailSidebar } from './detail/DetailSidebar';
import {
  type DetailTab,
  type PyramidTier,
  buildTastingObservation,
  inferConcentrationLabel,
} from './detail/detailHelpers';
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
  onSelectHouse?: (houseName: string) => void;
  onSelectPerfumer?: (perfumerName: string) => void;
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
  onSelectHouse,
  onSelectPerfumer,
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
  const safeExternalUrl = isPublicSourceUrl(detail.sourceUrl)
    ? detail.sourceUrl
    : null;

  const currentShelfEntry = shelfEntries.find((s) => s.fragrance.id === detail.id);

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
        className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/80 p-2 sm:p-6 lg:p-10"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.985 }}
          transition={{ duration: 0.2, ease: [0.25, 0.8, 0.25, 1] }}
          className="lg-panel relative my-auto w-full max-w-5xl overflow-hidden text-black"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Sticky mobile top bar so user can dismiss at any scroll depth */}
          <div className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b-2 border-black bg-[#CCFF00] px-3.5 py-2 md:hidden">
            <div className="min-w-0">
              <p className="truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.1em] text-black">
                {detail.brandName}
              </p>
              <p className="truncate font-display text-base uppercase leading-none text-black">
                {detail.name}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close fragrance monograph"
              className="lg-btn inline-flex h-8 w-8 shrink-0 items-center justify-center"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close fragrance monograph"
            className="lg-btn absolute right-4 top-4 z-30 hidden h-10 w-10 items-center justify-center md:inline-flex"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="grid grid-cols-1 md:grid-cols-12 md:divide-x md:divide-[var(--border-hairline)]">
            <DetailSidebar
              detail={detail}
              atmosphereLabel={atmosphere.label}
              inspectZoomed={inspectZoomed}
              onToggleZoom={() => setInspectZoomed((z) => !z)}
              releaseYear={releaseYear}
              perfumers={perfumers}
              concentrationLabel={concentrationLabel}
              safeExternalUrl={safeExternalUrl}
              shelfEntry={currentShelfEntry}
              isOnShelf={isOnShelf(detail.id)}
              isWishlisted={isWishlisted(detail.id)}
              isCompared={isCompared(detail.id)}
              onToggleShelf={onToggleShelf}
              onToggleWishlist={onToggleWishlist}
              onToggleCompare={onToggleCompare}
              onSelectHouse={onSelectHouse}
              onSelectPerfumer={onSelectPerfumer}
              onUpdateShelfEntry={onUpdateShelfEntry}
            />

            <div className="p-4 sm:p-8 md:col-span-7">
              <div className="md:pr-14">
                <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.16em] text-[#475569]">
                  {onSelectHouse ? (
                    <button
                      type="button"
                      onClick={() => onSelectHouse(detail.brandName)}
                      className="uppercase underline-offset-4 hover:text-black hover:underline"
                    >
                      {detail.brandName}
                    </button>
                  ) : (
                    detail.brandName
                  )}
                  {concentrationLabel ? ` · ${concentrationLabel}` : ''}
                </p>
                <h2
                  id="fragrance-detail-title"
                  className="mt-1.5 font-display text-2xl font-normal leading-tight text-black sm:text-4xl [text-wrap:balance]"
                >
                  {detail.name}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-normal text-[#334155]">
                  {releaseYear && <span className="font-mono-tabular">{releaseYear}</span>}
                  {releaseYear && <span aria-hidden="true">·</span>}
                  <span className="capitalize">{detail.gender}</span>
                  {detail.ratingValue !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular font-medium text-black">
                        {detail.ratingValue.toFixed(2)} / 5.00
                      </span>
                      <span className="font-mono-tabular text-[#475569]">
                        ({detail.ratingCount.toLocaleString()} reviews)
                      </span>
                    </>
                  )}
                </div>
                {perfumers.length > 0 && (
                  <p className="mt-1.5 text-xs font-normal text-[#334155]">
                    <span className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.08em] text-[#475569]">
                      Perfumer{perfumers.length > 1 ? 's' : ''}:
                    </span>{' '}
                    {onSelectPerfumer ? (
                      <span className="inline-flex flex-wrap gap-x-1.5 gap-y-0.5 font-normal text-black">
                        {perfumers.map((nose, idx) => (
                          <span key={nose}>
                            <button
                              type="button"
                              onClick={() => onSelectPerfumer(nose)}
                              className="underline-offset-4 hover:underline"
                            >
                              {nose}
                            </button>
                            {idx < perfumers.length - 1 ? ',' : ''}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="font-normal text-black">{perfumers.join(', ')}</span>
                    )}
                  </p>
                )}
              </div>

              <div className="mt-4 border-b border-black/15 pb-3.5 sm:mt-6 sm:pb-4">
                <div className="lg-pill-track no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('dossier')}
                    className={`lg-pill min-h-[30px] shrink-0 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap sm:min-h-0 sm:px-4 sm:py-1.5 sm:text-xs ${
                      activeTab === 'dossier'
                        ? 'lg-pill-active'
                        : 'text-[#475569] hover:text-black'
                    }`}
                  >
                    Pyramid &amp; Lineage
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('3d')}
                    className={`lg-pill min-h-[30px] shrink-0 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap sm:min-h-0 sm:px-4 sm:py-1.5 sm:text-xs ${
                      activeTab === '3d'
                        ? 'lg-pill-active'
                        : 'text-[#475569] hover:text-black'
                    }`}
                  >
                    3D Specimen
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('fingerprint')}
                    className={`lg-pill min-h-[30px] shrink-0 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap sm:min-h-0 sm:px-4 sm:py-1.5 sm:text-xs ${
                      activeTab === 'fingerprint'
                        ? 'lg-pill-active'
                        : 'text-[#475569] hover:text-black'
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
                      Inspect Pyramid Layers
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
                <DetailFingerprintTab
                  detail={detail}
                  scentoPortrait={scentoPortrait}
                  wardrobeContext={wardrobeContext}
                />
              ) : (
                <DetailNotesTab
                  detail={detail}
                  scentoPortrait={scentoPortrait}
                  loadingScento={loadingScento}
                  tastingNote={tastingNote}
                  topNotes={topNotes}
                  middleNotes={middleNotes}
                  baseNotes={baseNotes}
                  hoveredTier={hoveredTier}
                  onHoverTier={setHoveredTier}
                  activeNote={activeNote}
                  onToggleNote={setActiveNote}
                  noteMatches={noteMatches}
                  loadingNoteMatches={loadingNoteMatches}
                  onJumpToId={handleJumpToId}
                  onSelectSimilar={onSelectSimilar}
                />
              )}

              {(loadingDetail || similar.length > 0) && (
                <div className="mt-8 border-t border-[var(--border-hairline)] pt-6">
                  <h3 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    Related Formulations
                  </h3>
                  {loadingDetail && similar.length === 0 ? (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className="h-20 animate-pulse rounded-[8px] border-2 border-black bg-[#E4E4E7]"
                        />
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
