import { Search } from 'lucide-react';
import { motion } from 'motion/react';
import { getSwatchHex } from '../../lib/atmosphere';
import { getNoteProfile } from '../../lib/noteLibrary';
import { buildConciseMonographCopy } from '../../lib/sanitizeCopy';
import type { Fragrance, ScentoPortrait } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';
import { NoteThumbnail } from '../notes/NoteThumbnail';
import { NoteDistributionChart } from './NoteDistributionChart';
import type { PyramidTier } from './detailHelpers';

interface DetailNotesTabProps {
  detail: Fragrance;
  scentoPortrait: ScentoPortrait | null;
  loadingScento: boolean;
  tastingNote: string;
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  hoveredTier: PyramidTier;
  onHoverTier: (tier: PyramidTier) => void;
  activeNote: string | null;
  onToggleNote: (note: string | null) => void;
  noteMatches: Fragrance[];
  loadingNoteMatches: boolean;
  onJumpToId: (id: string) => void;
  onSelectSimilar: (fragrance: Fragrance) => void;
}

const PYRAMID_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function DetailNotesTab({
  detail,
  scentoPortrait,
  loadingScento,
  tastingNote,
  topNotes,
  middleNotes,
  baseNotes,
  hoveredTier,
  onHoverTier,
  activeNote,
  onToggleNote,
  noteMatches,
  loadingNoteMatches,
  onJumpToId,
  onSelectSimilar,
}: DetailNotesTabProps) {
  const hasPyramid =
    topNotes.length > 0 || middleNotes.length > 0 || baseNotes.length > 0;

  const pyramidLayers: {
    key: Exclude<PyramidTier, null>;
    title: string;
    subtitle: string;
    notes: string[];
  }[] = [
    { key: 'top', title: 'Top', subtitle: 'Opening minutes', notes: topNotes },
    { key: 'heart', title: 'Middle', subtitle: 'Core hours', notes: middleNotes },
    { key: 'base', title: 'Base', subtitle: 'Skin drydown', notes: baseNotes },
  ];

  const visiblePyramidLayers = pyramidLayers.filter((layer) => layer.notes.length > 0);

  const accordLines = detail.mainAccords.slice(0, 6).map((accord, idx) => ({
    label: accord.charAt(0).toUpperCase() + accord.slice(1),
    pct: Math.max(32, 100 - idx * 12),
    color: getSwatchHex(accord),
  }));

  const activeNoteProfile = activeNote ? getNoteProfile(activeNote) : null;
  const conciseSummary = buildConciseMonographCopy({
    description: detail.description,
    scentoLede: scentoPortrait?.lede,
    tastingNote,
    hasPyramid,
  });

  return (
    <>
      {(detail.classification?.inspiredBy ||
        (detail.classification?.dupes && detail.classification.dupes.length > 0) ||
        detail.classification?.tier) && (
        <div className="mt-4 rounded-[8px] border-2 border-black bg-[#F4F4F5] p-3.5 text-black sm:mt-5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.14em] text-[#475569]">
              Lineage &amp; House Tier
            </span>
            <span className="font-mono-tabular text-[11px] font-normal uppercase tracking-wider text-[#334155]">
              {detail.classification?.tier === 'dupe'
                ? 'Inspired House'
                : detail.classification?.tier}
            </span>
          </div>

          {detail.classification?.inspiredBy && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-normal text-[#475569]">
                Inspired by OG:
              </span>
              <button
                type="button"
                onClick={() => onJumpToId(detail.classification!.inspiredBy!.id)}
                className="lg-btn px-3 py-1 text-[11px] font-medium text-black"
              >
                {detail.classification.inspiredBy.brandName} ·{' '}
                {detail.classification.inspiredBy.name} →
              </button>
            </div>
          )}

          {detail.classification?.dupes && detail.classification.dupes.length > 0 && (
            <div className="mt-2.5">
              <p className="text-xs font-normal text-[#475569]">
                Tracked Dupes ({detail.classification.dupes.length}):
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {detail.classification.dupes.map((dupe) => (
                  <button
                    key={dupe.id}
                    type="button"
                    onClick={() => onJumpToId(dupe.id)}
                    className="lg-pill lg-pill-idle px-2.5 py-1 text-[11px] font-normal text-black"
                  >
                    {dupe.brandName} · {dupe.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {conciseSummary && (
        <p className="mt-4 text-sm font-normal leading-relaxed text-[#334155] sm:mt-5">
          {conciseSummary}
        </p>
      )}

      {loadingScento && !scentoPortrait && (
        <div className="mt-4 border-t border-black/15 pt-4">
          <div className="h-3 w-36 animate-pulse rounded bg-[#E4E4E7]" />
          <div className="mt-2 h-8 w-full animate-pulse rounded bg-[#E4E4E7]" />
        </div>
      )}

      {scentoPortrait &&
        (scentoPortrait.detail.family ||
          scentoPortrait.detail.subfamily ||
          scentoPortrait.detail.character_words.length > 0 ||
          (scentoPortrait.detail.wears &&
            (scentoPortrait.detail.wears.seasons.length > 0 ||
              scentoPortrait.detail.wears.hours.length > 0)) ||
          scentoPortrait.detail.signature_materials.length > 0) && (
          <div className="mt-4 border-t border-black/15 pt-4 sm:mt-5 sm:pt-5">
            <h3 className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.14em] text-[#475569]">
              Olfactory Notes
            </h3>

            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
              {(scentoPortrait.detail.family || scentoPortrait.detail.subfamily) && (
                <div>
                  <dt className="font-normal text-[#475569]">Family</dt>
                  <dd className="mt-0.5 font-normal text-black">
                    {[scentoPortrait.detail.family, scentoPortrait.detail.subfamily]
                      .filter(Boolean)
                      .join(' · ')}
                  </dd>
                </div>
              )}

              {scentoPortrait.detail.character_words.length > 0 && (
                <div>
                  <dt className="font-normal text-[#475569]">Texture</dt>
                  <dd className="mt-0.5 font-normal capitalize text-black">
                    {scentoPortrait.detail.character_words.join(' · ')}
                  </dd>
                </div>
              )}

              {scentoPortrait.detail.wears &&
                (scentoPortrait.detail.wears.seasons.length > 0 ||
                  scentoPortrait.detail.wears.hours.length > 0) && (
                  <div>
                    <dt className="font-normal text-[#475569]">Season &amp; Hour</dt>
                    <dd className="mt-0.5 font-normal capitalize text-black">
                      {[
                        ...scentoPortrait.detail.wears.seasons,
                        ...scentoPortrait.detail.wears.hours,
                      ].join(' · ')}
                    </dd>
                  </div>
                )}

              {scentoPortrait.detail.signature_materials.length > 0 && (
                <div>
                  <dt className="font-normal text-[#475569]">Signature Materials</dt>
                  <dd className="mt-0.5 font-normal text-black">
                    {scentoPortrait.detail.signature_materials.join(' · ')}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}

      <NoteDistributionChart
        key={`dist-${detail.id}`}
        topNotes={topNotes}
        middleNotes={middleNotes}
        baseNotes={baseNotes}
        allNotes={detail.allNotes}
        hoveredTier={hoveredTier}
        onHoverTier={onHoverTier}
      />

      <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Note Pyramid
          </h3>
          <span className="text-[11px] text-[var(--text-muted)]">
            Click any ingredient to read its profile &amp; cross-reference
          </span>
        </div>

        {hasPyramid ? (
          <div
            key={`pyramid-${detail.id}`}
            className="mt-3 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]"
          >
            {visiblePyramidLayers.map((layer, layerIdx) => {
              const isHighlighted = hoveredTier === layer.key;
              const dimmed = hoveredTier !== null && !isHighlighted;
              const tierDelay = layerIdx * 0.1;

              return (
                <motion.div
                  key={layer.key}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: dimmed ? 0.55 : 1, y: 0 }}
                  transition={{
                    duration: 0.28,
                    delay: hoveredTier === null ? tierDelay : 0,
                    ease: PYRAMID_EASE,
                  }}
                  onMouseEnter={() => onHoverTier(layer.key)}
                  onMouseLeave={() => onHoverTier(null)}
                  className="grid grid-cols-1 gap-2.5 py-3.5 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-4">
                    <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                      {layer.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">{layer.subtitle}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs sm:col-span-8">
                    {layer.notes.map((note, noteIdx) => {
                      const selected = activeNote?.toLowerCase() === note.toLowerCase();
                      const noteDelay = tierDelay + 0.04 + Math.min(noteIdx, 10) * 0.032;
                      return (
                        <motion.button
                          key={note}
                          type="button"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.24,
                            delay: noteDelay,
                            ease: PYRAMID_EASE,
                          }}
                          onClick={() => onToggleNote(selected ? null : note)}
                          aria-pressed={selected}
                          className={`group inline-flex items-center gap-1.5 rounded-[5px] border px-2 py-1 text-left transition-colors ${
                            selected
                              ? 'border-black bg-[#CCFF00] font-semibold text-black shadow-[2px_2px_0_0_#000]'
                              : 'border-transparent bg-transparent text-[var(--text-primary)] hover:border-black/25 hover:bg-[#F4F4F5]'
                          }`}
                        >
                          <NoteThumbnail note={note} size="sm" />
                          <span className="leading-none">{note}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : detail.allNotes.length > 0 ? (
          <div
            key={`notes-flat-${detail.id}`}
            className="mt-3 flex flex-wrap items-center gap-2 text-xs"
          >
            {detail.allNotes.map((note, noteIdx) => {
              const selected = activeNote?.toLowerCase() === note.toLowerCase();
              return (
                <motion.button
                  key={note}
                  type="button"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.24,
                    delay: Math.min(noteIdx, 14) * 0.028,
                    ease: PYRAMID_EASE,
                  }}
                  onClick={() => onToggleNote(selected ? null : note)}
                  aria-pressed={selected}
                  className={`group inline-flex items-center gap-1.5 rounded-[5px] border px-2 py-1 text-left transition-colors ${
                    selected
                      ? 'border-black bg-[#CCFF00] font-semibold text-black shadow-[2px_2px_0_0_#000]'
                      : 'border-transparent bg-transparent text-[var(--text-primary)] hover:border-black/25 hover:bg-[#F4F4F5]'
                  }`}
                >
                  <NoteThumbnail note={note} size="sm" />
                  <span className="leading-none">{note}</span>
                </motion.button>
              );
            })}
          </div>
        ) : (
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Individual note pyramid not supplied in the source archive.
          </p>
        )}

        {activeNote && activeNoteProfile && (
          <div className="lg-panel mt-4 rounded-[8px] border-2 border-black bg-white p-3.5 text-black sm:p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <NoteThumbnail note={activeNote} size="lg" className="border-2 border-black" />
                <div className="min-w-0">
                  <p className="font-mono-tabular text-[10px] font-normal uppercase tracking-[0.12em] text-[#475569]">
                    {activeNoteProfile.family} · {activeNoteProfile.typicalTier}
                  </p>
                  <h4 className="mt-0.5 font-display text-xl uppercase leading-none text-black sm:text-2xl">
                    {activeNoteProfile.name}
                  </h4>
                  <p className="mt-1 font-mono-tabular text-[11px] font-normal text-[#475569]">
                    Volatility: {activeNoteProfile.volatility}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onToggleNote(null)}
                className="lg-btn shrink-0 px-2.5 py-1 text-[10px] text-black sm:text-[11px]"
              >
                Close
              </button>
            </div>

            <p className="mt-3 text-xs font-normal leading-relaxed text-[#334155] sm:text-[13px]">
              {activeNoteProfile.summary}
            </p>

            {activeNoteProfile.pairings.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-hairline)] pt-3">
                <span className="mr-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.12em] text-[#475569]">
                  Common Pairings:
                </span>
                {activeNoteProfile.pairings.map((pairing) => (
                  <button
                    key={pairing}
                    type="button"
                    onClick={() => onToggleNote(pairing)}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-black/25 bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-medium text-black transition-colors hover:border-black hover:bg-[#CCFF00]"
                  >
                    <NoteThumbnail note={pairing} size="xs" />
                    <span>{pairing}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 border-t border-[var(--border-hairline)] pt-3">
              <p className="flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.12em] text-black">
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Also featuring {activeNote}</span>
              </p>

              {loadingNoteMatches ? (
                <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-14 animate-pulse rounded-[8px] bg-[#E2E8F0]" />
                  ))}
                </div>
              ) : noteMatches.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  No additional photographed entries surfaced for this note.
                </p>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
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
          </div>
        )}
      </div>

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
              <li key={row.label} className="grid grid-cols-12 items-center gap-3 text-xs">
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
  );
}
