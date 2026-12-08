import { ExternalLink, Sparkles } from 'lucide-react';
import { getSwatchHex } from '../../lib/atmosphere';
import type { Fragrance, ScentoPortrait } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';
import type { PyramidTier } from './detailHelpers';

interface DetailNotesTabProps {
  detail: Fragrance;
  scentoPortrait: ScentoPortrait | null;
  loadingScento: boolean;
  tastingNote: string;
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  safeScentoPageUrl: string | null;
  hoveredTier: PyramidTier;
  onHoverTier: (tier: PyramidTier) => void;
  activeNote: string | null;
  onToggleNote: (note: string | null) => void;
  noteMatches: Fragrance[];
  loadingNoteMatches: boolean;
  onJumpToId: (id: string) => void;
  onSelectSimilar: (fragrance: Fragrance) => void;
}

export function DetailNotesTab({
  detail,
  scentoPortrait,
  loadingScento,
  tastingNote,
  topNotes,
  middleNotes,
  baseNotes,
  safeScentoPageUrl,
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
    { key: 'heart', title: 'Heart', subtitle: 'Core hours', notes: middleNotes },
    { key: 'base', title: 'Base', subtitle: 'Skin drydown', notes: baseNotes },
  ];

  const accordLines = detail.mainAccords.slice(0, 6).map((accord, idx) => ({
    label: accord.charAt(0).toUpperCase() + accord.slice(1),
    pct: Math.max(32, 100 - idx * 12),
    color: getSwatchHex(accord),
  }));

  return (
    <>
      {(detail.classification?.inspiredBy ||
        (detail.classification?.dupes && detail.classification.dupes.length > 0) ||
        detail.classification?.tier) && (
        <div className="mt-5 rounded-[8px] border-2 border-black bg-[#F4F4F5] p-4 text-black">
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
                onClick={() => onJumpToId(detail.classification!.inspiredBy!.id)}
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
                    onClick={() => onJumpToId(dupe.id)}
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
                  onMouseEnter={() => onHoverTier(layer.key)}
                  onMouseLeave={() => onHoverTier(null)}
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
                      const selected = activeNote?.toLowerCase() === note.toLowerCase();
                      return (
                        <button
                          key={note}
                          type="button"
                          onClick={() => onToggleNote(selected ? null : note)}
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
                  onClick={() => onToggleNote(selected ? null : note)}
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

        {activeNote && (
          <div className="lg-panel mt-4 rounded-[8px] p-4 text-[var(--text-primary)]">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[var(--accent-primary)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cross-Reference · {activeNote}</span>
              </p>
              <button
                type="button"
                onClick={() => onToggleNote(null)}
                className="lg-btn px-2.5 py-0.5 text-[11px] text-[var(--text-secondary)]"
              >
                Close
              </button>
            </div>

            {loadingNoteMatches ? (
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-14 animate-pulse rounded-[8px] bg-[#E2E8F0]" />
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
