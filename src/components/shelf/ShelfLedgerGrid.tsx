import { Star, Trash2 } from 'lucide-react';
import type { Fragrance, ShelfEntry } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';
import { CompareBottlesIcon } from '../icons/FragranceIcons';

interface ShelfLedgerGridProps {
  entries: ShelfEntry[];
  onSelectFragrance: (fragrance: Fragrance) => void;
  onUpdateEntry: (
    id: string,
    patch: Partial<
      Pick<
        ShelfEntry,
        'format' | 'personalRating' | 'occasion' | 'batchCode' | 'wearNotes' | 'shelfName'
      >
    >
  ) => void;
  onLogWear: (id: string) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
  isCompared: (id: string) => boolean;
  onRemove: (fragrance: Fragrance) => void;
}

export function ShelfLedgerGrid({
  entries,
  onSelectFragrance,
  onUpdateEntry,
  onLogWear,
  onToggleCompare,
  isCompared,
  onRemove,
}: ShelfLedgerGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
      {entries.map((entry) => (
        <article
          key={entry.fragrance.id}
          className="lg-panel grid grid-cols-[76px_minmax(0,1fr)] gap-x-3 gap-y-2.5 p-3 text-black sm:grid-cols-[112px_minmax(0,1fr)] sm:gap-x-5 sm:gap-y-3 sm:p-4"
        >
          <button
            type="button"
            onClick={() => onSelectFragrance(entry.fragrance)}
            className="col-start-1 row-start-1 w-full self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black sm:row-span-2"
          >
            <FragranceImageFrame
              name={entry.fragrance.name}
              brandName={entry.fragrance.brandName}
              image={entry.fragrance.image}
              size="card"
            />
          </button>

          <div className="col-start-2 row-start-1 min-w-0">
            <p className="truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.12em] text-[#475569] sm:text-[11px]">
              {entry.fragrance.brandName}
            </p>
            <button
              type="button"
              onClick={() => onSelectFragrance(entry.fragrance)}
              className="mt-0.5 line-clamp-2 text-left font-display text-xl font-normal text-black hover:underline sm:text-2xl"
            >
              {entry.fragrance.name}
            </button>
          </div>

          <div className="col-span-2 flex min-w-0 flex-col justify-between sm:col-span-1 sm:col-start-2">
            <div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-[11px] font-medium text-[#334155]">
                  Format
                  <select
                    value={entry.format}
                    onChange={(e) =>
                      onUpdateEntry(entry.fragrance.id, {
                        format: e.target.value as ShelfEntry['format'],
                      })
                    }
                    className="lg-input mt-1 h-9 w-full px-2.5 text-xs font-normal"
                  >
                    <option value="Full Bottle">Full Bottle</option>
                    <option value="Decant">Decant</option>
                    <option value="Sample">Sample</option>
                  </select>
                </label>

                <label className="text-[11px] font-medium text-[#334155]">
                  Personal Rating
                  <select
                    value={entry.personalRating ?? ''}
                    onChange={(e) =>
                      onUpdateEntry(entry.fragrance.id, {
                        personalRating: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="lg-input mt-1 h-9 w-full px-2.5 font-mono-tabular text-xs font-normal"
                  >
                    <option value="">Unrated</option>
                    <option value="5">5 / 5 — Signature</option>
                    <option value="4">4 / 5 — Love</option>
                    <option value="3">3 / 5 — Enjoy</option>
                    <option value="2">2 / 5 — Seldom</option>
                    <option value="1">1 / 5 — Archive</option>
                  </select>
                </label>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="text-[11px] font-medium text-[#334155]">
                  Shelf Tier
                  <input
                    type="text"
                    value={entry.shelfName ?? 'Signature Tier'}
                    onChange={(e) =>
                      onUpdateEntry(entry.fragrance.id, {
                        shelfName: e.target.value,
                      })
                    }
                    placeholder="Shelf tier..."
                    className="lg-input mt-1 h-9 w-full px-3 text-xs font-normal"
                  />
                </label>

                <label className="text-[11px] font-medium text-[#334155]">
                  Batch Code
                  <input
                    type="text"
                    value={entry.batchCode ?? ''}
                    onChange={(e) =>
                      onUpdateEntry(entry.fragrance.id, {
                        batchCode: e.target.value,
                      })
                    }
                    placeholder="e.g. A34 · 2024"
                    className="lg-input mt-1 h-9 w-full px-3 font-mono-tabular text-xs font-normal"
                  />
                </label>
              </div>

              <label className="mt-2.5 block text-[11px] font-medium text-[#334155]">
                Wear Notes
                <input
                  type="text"
                  value={entry.wearNotes ?? entry.occasion ?? ''}
                  onChange={(e) =>
                    onUpdateEntry(entry.fragrance.id, {
                      wearNotes: e.target.value,
                      occasion: e.target.value,
                    })
                  }
                  placeholder="Autumn evenings, 3 sprays, drydown notes..."
                  className="lg-input mt-1 h-9 w-full px-3 text-xs font-normal"
                />
              </label>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t-2 border-black pt-3">
              <button
                type="button"
                onClick={() => onLogWear(entry.fragrance.id)}
                className="lg-btn inline-flex min-h-[32px] items-center gap-1 px-3 text-[11px] font-medium text-black sm:min-h-[34px] sm:text-xs"
              >
                <Star className="h-3 w-3 text-black" aria-hidden="true" />
                <span>Wear ({entry.wearCount || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleCompare(entry.fragrance)}
                className={`inline-flex min-h-[32px] items-center gap-1.5 px-3 text-[11px] font-medium sm:min-h-[34px] sm:text-xs ${
                  isCompared(entry.fragrance.id)
                    ? 'lg-btn-primary'
                    : 'lg-btn text-black'
                }`}
              >
                <CompareBottlesIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{isCompared(entry.fragrance.id) ? 'Compared' : 'Compare'}</span>
              </button>

              <button
                type="button"
                onClick={() => onRemove(entry.fragrance)}
                aria-label={`Remove ${entry.fragrance.name} from shelf`}
                className="ml-auto inline-flex min-h-[32px] items-center gap-1 px-2 text-[11px] font-normal text-[#475569] hover:text-black sm:min-h-[34px] sm:text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
