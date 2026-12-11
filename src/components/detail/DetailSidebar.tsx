import {
  Bookmark,
  Check,
  ExternalLink,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { isPublicSourceUrl } from '../../lib/api';
import type { Fragrance, ShelfEntry } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';
import { HouseLogo } from '../directory/HouseLogo';
import { PerfumerPortrait } from '../directory/PerfumerPortrait';
import { CompareBottlesIcon, ShelfBottleIcon } from '../icons/FragranceIcons';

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
              className={`h-3 w-[2px] ${
                idx < filledTicks
                  ? 'bg-black'
                  : 'bg-[#CBD5E1]'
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

interface DetailSidebarProps {
  detail: Fragrance;
  atmosphereLabel: string;
  inspectZoomed: boolean;
  onToggleZoom: () => void;
  releaseYear: number | null;
  perfumers: string[];
  concentrationLabel: string | null;
  safeExternalUrl: string | null;
  shelfEntry?: ShelfEntry;
  isOnShelf: boolean;
  isWishlisted: boolean;
  isCompared: boolean;
  onToggleShelf: (fragrance: Fragrance) => void;
  onToggleWishlist: (fragrance: Fragrance) => void;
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

export function DetailSidebar({
  detail,
  atmosphereLabel,
  inspectZoomed,
  onToggleZoom,
  releaseYear,
  perfumers,
  concentrationLabel,
  safeExternalUrl,
  shelfEntry,
  isOnShelf,
  isWishlisted,
  isCompared,
  onToggleShelf,
  onToggleWishlist,
  onToggleCompare,
  onSelectHouse,
  onSelectPerfumer,
  onUpdateShelfEntry,
}: DetailSidebarProps) {
  const noteCount = detail.allNotes.length;
  const accordCount = detail.mainAccords.length;
  const noteTicks = Math.min(8, Math.max(1, Math.round(noteCount / 2)));
  const accordTicks = Math.min(8, Math.max(1, accordCount));
  const ratingTicks =
    detail.ratingValue !== null
      ? Math.min(8, Math.max(1, Math.round((detail.ratingValue / 5) * 8)))
      : 0;

  return (
    <div className="flex flex-col justify-between bg-[#F4F4F5] p-4 text-black sm:p-8 md:col-span-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[10px] font-medium uppercase tracking-[0.1em] text-black sm:px-2.5 sm:text-[11px]">
            {atmosphereLabel}
          </span>
          <button
            type="button"
            onClick={onToggleZoom}
            aria-pressed={inspectZoomed}
            className="lg-btn inline-flex min-h-[30px] items-center gap-1 px-2.5 py-0.5 font-mono-tabular text-[10px] sm:min-h-[36px] sm:gap-1.5 sm:px-3 sm:py-1 sm:text-[11px]"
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

        <div className="mx-auto mt-4 max-w-[210px] overflow-hidden rounded-[8px] sm:mt-5 sm:max-w-[260px] md:max-w-none">
          <div
            className="transition-transform duration-200 ease-out motion-reduce:transform-none"
            style={{ transform: `scale(${inspectZoomed ? 1.24 : 1})` }}
          >
            <FragranceImageFrame
              name={detail.name}
              brandName={detail.brandName}
              image={detail.image}
              size="detail"
              priority
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {onSelectHouse ? (
            <button
              type="button"
              onClick={() => onSelectHouse(detail.brandName)}
              title={`Explore ${detail.brandName}`}
              className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-[6px] border-2 border-black bg-white p-1.5 text-left transition-colors hover:bg-[#CCFF00]"
            >
              <HouseLogo
                name={detail.brandName}
                tier={detail.classification?.tier || 'atelier'}
                topAccord={detail.mainAccords[0] || null}
                size="sm"
                className="!h-9 !w-14 !shadow-none"
              />
              <div className="min-w-0">
                <p className="font-mono-tabular text-[9px] uppercase tracking-[0.12em] text-[#475569]">
                  House
                </p>
                <p className="truncate text-xs font-semibold text-black group-hover:underline">
                  {detail.brandName}
                </p>
              </div>
            </button>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[6px] border-2 border-black bg-white p-1.5">
              <HouseLogo
                name={detail.brandName}
                tier={detail.classification?.tier || 'atelier'}
                topAccord={detail.mainAccords[0] || null}
                size="sm"
                className="!h-9 !w-14 !shadow-none"
              />
              <div className="min-w-0">
                <p className="font-mono-tabular text-[9px] uppercase tracking-[0.12em] text-[#475569]">
                  House
                </p>
                <p className="truncate text-xs font-semibold text-black">
                  {detail.brandName}
                </p>
              </div>
            </div>
          )}

          {perfumers.length > 0 && (
            onSelectPerfumer ? (
              <button
                type="button"
                onClick={() => onSelectPerfumer(perfumers[0])}
                title={`View ${perfumers[0]}'s creations`}
                className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-[6px] border-2 border-black bg-white p-1.5 text-left transition-colors hover:bg-[#CCFF00]"
              >
                <PerfumerPortrait
                  name={perfumers[0]}
                  topAccord={detail.mainAccords[0] || null}
                  size="sm"
                  className="!h-9 !w-9 !shadow-none"
                />
                <div className="min-w-0">
                  <p className="font-mono-tabular text-[9px] uppercase tracking-[0.12em] text-[#475569]">
                    Nose
                  </p>
                  <p className="truncate text-xs font-semibold text-black group-hover:underline">
                    {perfumers[0]}
                  </p>
                </div>
              </button>
            ) : (
              <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[6px] border-2 border-black bg-white p-1.5">
                <PerfumerPortrait
                  name={perfumers[0]}
                  topAccord={detail.mainAccords[0] || null}
                  size="sm"
                  className="!h-9 !w-9 !shadow-none"
                />
                <div className="min-w-0">
                  <p className="font-mono-tabular text-[9px] uppercase tracking-[0.12em] text-[#475569]">
                    Nose
                  </p>
                  <p className="truncate text-xs font-semibold text-black">
                    {perfumers[0]}
                  </p>
                </div>
              </div>
            )
          )}
        </div>

        <dl className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] text-xs">
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-[var(--text-secondary)]">House</dt>
            <dd className="text-right font-medium text-[var(--text-primary)]">
              {onSelectHouse ? (
                <button
                  type="button"
                  onClick={() => onSelectHouse(detail.brandName)}
                  className="font-medium text-black underline-offset-4 hover:underline"
                >
                  {detail.brandName}
                </button>
              ) : (
                detail.brandName
              )}
              {detail.country ? ` · ${detail.country}` : ''}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-[var(--text-secondary)]">Release Year</dt>
            <dd className="font-mono-tabular text-[var(--text-primary)]">
              {releaseYear ?? '—'}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="shrink-0 text-[var(--text-secondary)]">Perfumer</dt>
            <dd className="text-right text-[var(--text-primary)]">
              {perfumers.length > 0 ? (
                onSelectPerfumer ? (
                  <span className="inline-flex flex-wrap justify-end gap-x-1.5 gap-y-0.5">
                    {perfumers.map((nose, idx) => (
                      <span key={nose}>
                        <button
                          type="button"
                          onClick={() => onSelectPerfumer(nose)}
                          className="text-black underline-offset-4 hover:underline"
                        >
                          {nose}
                        </button>
                        {idx < perfumers.length - 1 ? ',' : ''}
                      </span>
                    ))}
                  </span>
                ) : (
                  perfumers.join(', ')
                )
              ) : (
                'Uncredited'
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-[var(--text-secondary)]">
              {concentrationLabel ? 'Concentration' : 'Audience'}
            </dt>
            <dd className="capitalize text-[var(--text-primary)]">
              {concentrationLabel || detail.gender || 'Unisex'}
            </dd>
          </div>
        </dl>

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

        <div className="mt-4 flex flex-col gap-2 sm:mt-6 sm:gap-2.5">
          <button
            type="button"
            onClick={() => onToggleShelf(detail)}
            className={`inline-flex min-h-[36px] w-full items-center justify-center gap-2 px-3 py-1.5 text-[11px] sm:min-h-[44px] sm:px-4 sm:py-2 sm:text-xs ${
              isOnShelf ? 'lg-btn bg-black text-[#CCFF00]' : 'lg-btn-primary'
            }`}
          >
            {isOnShelf ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ShelfBottleIcon className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{isOnShelf ? 'On My Shelf' : 'Add to Shelf'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => onToggleWishlist(detail)}
              className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 px-2.5 text-[11px] sm:min-h-[42px] sm:px-3 sm:text-xs ${
                isWishlisted ? 'lg-btn-primary' : 'lg-btn'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isWishlisted ? 'In Next Buy' : 'Next Buy'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleCompare(detail)}
              className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 px-2.5 text-[11px] sm:min-h-[42px] sm:px-3 sm:text-xs ${
                isCompared ? 'lg-btn-primary' : 'lg-btn'
              }`}
            >
              <CompareBottlesIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{isCompared ? 'Paired' : 'Compare'}</span>
            </button>
          </div>

          {shelfEntry && onUpdateShelfEntry && (
            <div className="lg-panel mt-2 space-y-2.5 p-3.5 text-xs">
              <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-black">
                Shelf Entry
              </p>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-[var(--text-secondary)]">
                  Format
                  <select
                    value={shelfEntry.format}
                    onChange={(e) =>
                      onUpdateShelfEntry(detail.id, {
                        format: e.target.value as ShelfEntry['format'],
                      })
                    }
                    className="lg-input mt-1 h-10 w-full px-2 text-xs sm:h-8"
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
                    value={shelfEntry.batchCode ?? ''}
                    onChange={(e) =>
                      onUpdateShelfEntry(detail.id, { batchCode: e.target.value })
                    }
                    placeholder="e.g. A34 · 2024"
                    className="lg-input mt-1 h-10 w-full px-2 font-mono-tabular text-xs sm:h-8"
                  />
                </label>
              </div>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Wear Notes
                <input
                  type="text"
                  value={shelfEntry.wearNotes ?? shelfEntry.occasion ?? ''}
                  onChange={(e) =>
                    onUpdateShelfEntry(detail.id, {
                      wearNotes: e.target.value,
                      occasion: e.target.value,
                    })
                  }
                  placeholder="Sprays, skin performance, season..."
                  className="lg-input mt-1 h-10 w-full px-2 text-xs sm:h-8"
                />
              </label>
            </div>
          )}
        </div>
      </div>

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
        {safeExternalUrl && isPublicSourceUrl(safeExternalUrl) && (
          <a
            href={safeExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-mono-tabular font-medium uppercase text-black hover:underline"
          >
            <span>Source record</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
}
