import { Scale, Star, Trash2 } from 'lucide-react';
import type { Fragrance, ShelfEntry } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';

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
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
      {entries.map((entry) => (
        <article
          key={entry.fragrance.id}
          className="flex flex-col gap-5 border-t border-[var(--border-hairline)] pt-5 sm:flex-row"
        >
          <button
            type="button"
            onClick={() => onSelectFragrance(entry.fragrance)}
            className="w-28 shrink-0 self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            <FragranceImageFrame
              name={entry.fragrance.name}
              brandName={entry.fragrance.brandName}
              image={entry.fragrance.image}
              size="card"
            />
          </button>

          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-primary)]">
                {entry.fragrance.brandName}
              </p>
              <button
                type="button"
                onClick={() => onSelectFragrance(entry.fragrance)}
                className="mt-0.5 text-left font-display text-2xl font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
              >
                {entry.fragrance.name}
              </button>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <label className="text-[11px] text-[var(--text-secondary)]">
                  Format
                  <select
                    value={entry.format}
                    onChange={(e) =>
                      onUpdateEntry(entry.fragrance.id, {
                        format: e.target.value as ShelfEntry['format'],
                      })
                    }
                    className="lg-input mt-1 h-9 w-full px-2.5 text-xs"
                  >
                    <option value="Full Bottle">Full Bottle</option>
                    <option value="Decant">Decant</option>
                    <option value="Sample">Sample</option>
                  </select>
                </label>

                <label className="text-[11px] text-[var(--text-secondary)]">
                  Personal Rating
                  <select
                    value={entry.personalRating ?? ''}
                    onChange={(e) =>
                      onUpdateEntry(entry.fragrance.id, {
                        personalRating: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="lg-input mt-1 h-9 w-full px-2.5 font-mono-tabular text-xs"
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
                <label className="text-[11px] text-[var(--text-secondary)]">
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
                    className="lg-input mt-1 h-9 w-full px-3 text-xs"
                  />
                </label>

                <label className="text-[11px] text-[var(--text-secondary)]">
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
                    className="lg-input mt-1 h-9 w-full px-3 font-mono-tabular text-xs"
                  />
                </label>
              </div>

              <label className="mt-2.5 block text-[11px] text-[var(--text-secondary)]">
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
                  className="lg-input mt-1 h-9 w-full px-3 text-xs"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
              <button
                type="button"
                onClick={() => onLogWear(entry.fragrance.id)}
                className="lg-btn inline-flex min-h-[34px] items-center gap-1 px-3.5 text-xs font-medium"
              >
                <Star className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Wear ({entry.wearCount || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleCompare(entry.fragrance)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 px-3.5 text-xs font-medium ${
                  isCompared(entry.fragrance.id)
                    ? 'lg-btn-primary'
                    : 'lg-btn text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isCompared(entry.fragrance.id) ? 'Compared' : 'Compare'}</span>
              </button>

              <button
                type="button"
                onClick={() => onRemove(entry.fragrance)}
                aria-label={`Remove ${entry.fragrance.name} from shelf`}
                className="ml-auto inline-flex min-h-[34px] items-center gap-1 px-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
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
