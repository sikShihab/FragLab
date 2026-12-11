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
      <div className="lg-panel rounded-[8px] px-5 py-12 text-center text-black sm:px-6 sm:py-14">
        <Clock className="mx-auto h-7 w-7 text-black" aria-hidden="true" />
        <h2 className="mt-3 font-display text-2xl font-normal text-black">
          Add bottles to begin logging wears
        </h2>
        <p className="mx-auto mt-2 max-w-[46ch] text-sm font-normal text-[#475569]">
          Collect fragrances from the Archive to record daily wears and seasonal rotation notes.
        </p>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="lg-btn-primary mt-5 inline-flex min-h-[36px] items-center gap-2 px-4 text-[11px] font-semibold uppercase tracking-[0.1em] sm:mt-6 sm:min-h-[42px] sm:px-6 sm:text-xs"
        >
          <span>Browse Archive</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:gap-8 lg:grid-cols-12">
      <div className="lg-panel rounded-[8px] p-4 text-black sm:p-6 lg:col-span-5">
        <h2 className="font-display text-xl font-normal text-black sm:text-2xl">
          Quick Log
        </h2>
        <p className="mt-1 text-xs font-normal text-[#475569]">
          Tap any bottle to record today&apos;s wear.
        </p>
        <div className="mt-4 divide-y divide-black/15 border-y border-black/15">
          {entries.map((entry) => (
            <div
              key={entry.fragrance.id}
              className="flex items-center justify-between gap-3 py-2.5 sm:py-3"
            >
              <button
                type="button"
                onClick={() => onSelectFragrance(entry.fragrance)}
                className="min-w-0 flex-1 text-left"
              >
                <p className="truncate font-display text-base font-normal text-black hover:underline">
                  {entry.fragrance.name}
                </p>
                <p className="truncate font-mono-tabular text-[11px] font-normal text-[#475569]">
                  {entry.fragrance.brandName} · {entry.wearCount || 0} wears
                </p>
              </button>
              <button
                type="button"
                onClick={() => onLogWear(entry.fragrance.id)}
                className="lg-btn inline-flex h-7 shrink-0 items-center gap-1 px-2.5 text-[10px] font-medium text-black sm:h-8 sm:px-3.5 sm:text-xs"
              >
                <Plus className="h-3 w-3 text-black sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span>Log Wear</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="lg-panel rounded-[8px] p-4 text-black sm:p-6 lg:col-span-7">
        <h2 className="font-display text-xl font-normal text-black sm:text-2xl">
          Wear Timeline
        </h2>
        {recentWearJournal.length === 0 ? (
          <p className="mt-3 text-sm font-normal text-[#475569]">
            No wears logged yet. Use Quick Log to record your first wear.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-black/15 border-y border-black/15">
            {recentWearJournal.slice(0, 30).map((ev, idx) => (
              <li
                key={`${ev.fragrance.id}-${ev.timestamp}-${idx}`}
                className="flex items-center justify-between gap-4 py-2.5 text-xs sm:py-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectFragrance(ev.fragrance)}
                  className="min-w-0 text-left hover:underline"
                >
                  <span className="font-medium text-black">
                    {ev.fragrance.name}
                  </span>{' '}
                  <span className="font-normal text-[#475569]">— {ev.fragrance.brandName}</span>
                </button>
                <span className="shrink-0 font-mono-tabular text-[11px] font-normal text-[#475569]">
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
