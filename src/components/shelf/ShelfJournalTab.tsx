import { ArrowRight, Clock, Plus } from 'lucide-react';
import type { Fragrance, ShelfEntry } from '../../types/fragrance';

interface ShelfJournalTabProps {
  entries: ShelfEntry[];
  recentWearJournal: Array<{ fragrance: Fragrance; timestamp: string }>;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onLogWear: (id: string) => void;
  onBrowseCatalog: () => void;
}

export function ShelfJournalTab({
  entries,
  recentWearJournal,
  onSelectFragrance,
  onLogWear,
  onBrowseCatalog,
}: ShelfJournalTabProps) {
  if (entries.length === 0) {
    return (
      <div className="lg-panel rounded-[8px] py-14 px-6 text-center">
        <Clock className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
        <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--text-primary)]">
          Add bottles to begin logging wears
        </h2>
        <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[var(--text-secondary)]">
          Collect fragrances from the Archive to record daily wears and seasonal rotation notes.
        </p>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="lg-btn-primary mt-6 inline-flex min-h-[42px] items-center gap-2 px-6 text-xs font-semibold uppercase tracking-[0.14em]"
        >
          <span>Browse Archive</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
          Quick Log
        </h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Tap any bottle to record today&apos;s wear.
        </p>
        <div className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
          {entries.map((entry) => (
            <div
              key={entry.fragrance.id}
              className="flex items-center justify-between gap-3 py-3"
            >
              <button
                type="button"
                onClick={() => onSelectFragrance(entry.fragrance)}
                className="min-w-0 flex-1 text-left"
              >
                <p className="truncate font-display text-base font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]">
                  {entry.fragrance.name}
                </p>
                <p className="truncate font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                  {entry.fragrance.brandName} · {entry.wearCount || 0} wears
                </p>
              </button>
              <button
                type="button"
                onClick={() => onLogWear(entry.fragrance.id)}
                className="lg-btn inline-flex h-8 shrink-0 items-center gap-1 px-3.5 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Log Wear</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-7">
        <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
          Wear Timeline
        </h2>
        {recentWearJournal.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--text-secondary)]">
            No wears logged yet. Use Quick Log on the left or Log Wear on any shelf bottle.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
            {recentWearJournal.slice(0, 30).map((ev, idx) => (
              <li
                key={`${ev.fragrance.id}-${ev.timestamp}-${idx}`}
                className="flex items-center justify-between gap-4 py-3 text-xs"
              >
                <button
                  type="button"
                  onClick={() => onSelectFragrance(ev.fragrance)}
                  className="min-w-0 text-left hover:text-[var(--accent-primary)]"
                >
                  <span className="font-semibold text-[var(--text-primary)]">
                    {ev.fragrance.name}
                  </span>{' '}
                  <span className="text-[var(--text-secondary)]">— {ev.fragrance.brandName}</span>
                </button>
                <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  {new Date(ev.timestamp).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
