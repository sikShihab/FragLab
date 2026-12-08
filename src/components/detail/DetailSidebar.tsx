import {
  Bookmark,
  Check,
  ExternalLink,
  Layers,
  Scale,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Fragrance, ShelfEntry } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';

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
    <div className="flex flex-col justify-between bg-[#F4F4F5] p-6 text-black sm:p-8 md:col-span-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-[4px] border-2 border-black bg-[#CCFF00] px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.12em] text-black">
            {atmosphereLabel}
          </span>
          <button
            type="button"
            onClick={onToggleZoom}
            aria-pressed={inspectZoomed}
            className="lg-btn inline-flex items-center gap-1.5 px-3 py-1 font-mono-tabular text-[11px]"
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

        <div className="mt-5 overflow-hidden rounded-[8px]">
          <div
            className="transition-transform duration-200 ease-out motion-reduce:transform-none"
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

        <dl className="mt-6 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] text-xs">
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-[var(--text-secondary)]">House</dt>
            <dd className="text-right font-medium text-[var(--text-primary)]">
              {detail.brandName}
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
              {perfumers.length > 0 ? perfumers.join(', ') : '—'}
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

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => onToggleShelf(detail)}
            className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 px-4 py-2 text-xs ${
              isOnShelf ? 'lg-btn bg-black text-[#CCFF00]' : 'lg-btn-primary'
            }`}
          >
            {isOnShelf ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isOnShelf ? 'On My Shelf' : 'Add to Shelf'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onToggleWishlist(detail)}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 px-3 text-xs ${
                isWishlisted ? 'lg-btn-primary' : 'lg-btn'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isWishlisted ? 'Saved' : 'Wishlist'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleCompare(detail)}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 px-3 text-xs ${
                isCompared ? 'lg-btn-primary' : 'lg-btn'
              }`}
            >
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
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
                    value={shelfEntry.batchCode ?? ''}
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
                  value={shelfEntry.wearNotes ?? shelfEntry.occasion ?? ''}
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
        {safeExternalUrl && (
          <a
            href={safeExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-mono-tabular font-bold uppercase text-black hover:underline"
          >
            <span>Source record</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
}
