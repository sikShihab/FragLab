import {
  ArrowRight,
  Bookmark,
  Clock,
  Compass,
  Layers,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useMemo } from 'react';
import type { AppView, Fragrance, ShelfEntry, WishlistEntry } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';

export function PersonalDashboardView({
  shelf,
  wishlist,
  compare,
  onNavigate,
  onSelectFragrance,
}: {
  shelf: ShelfEntry[];
  wishlist: WishlistEntry[];
  compare: Fragrance[];
  onNavigate: (view: AppView) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
}) {
  const totalWears = shelf.reduce((acc, s) => acc + (s.wearCount || 0), 0);
  const topSignature = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of shelf) {
      for (const acc of entry.fragrance.mainAccords.slice(0, 3)) {
        counts.set(acc, (counts.get(acc) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  }, [shelf]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Personal Index
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Wardrobe Overview
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            Your collected bottles, sampling queue, wear cadence, and recurring signature accords.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="lg-btn-primary inline-flex min-h-[40px] items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.12em]"
        >
          <span>Open My Shelf</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="lg-panel grid grid-cols-1 divide-y-4 divide-black overflow-hidden rounded-[8px] sm:grid-cols-2 sm:divide-y-0 sm:divide-x-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="px-5 py-6 text-left transition-colors hover:bg-[var(--bg-surface)]/55"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            <span>Shelf</span>
            <Layers className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono-tabular text-3xl font-semibold text-[var(--text-primary)]">
            {shelf.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Collected bottles &amp; decants</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('wishlist')}
          className="px-5 py-6 text-left transition-colors hover:bg-[var(--bg-surface)]/55"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            <span>Wishlist</span>
            <Bookmark className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono-tabular text-3xl font-semibold text-[var(--text-primary)]">
            {wishlist.length}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Saved for sampling</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('journal')}
          className="px-5 py-6 text-left transition-colors hover:bg-[var(--bg-surface)]/55"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            <span>Wear Journal</span>
            <Clock className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono-tabular text-3xl font-semibold text-[var(--text-primary)]">
            {totalWears}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Logged wear entries</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="px-5 py-6 text-left transition-colors hover:bg-[var(--bg-surface)]/55"
        >
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            <span>Dominant Accord</span>
            <Compass className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 truncate font-display text-2xl font-semibold capitalize text-[var(--text-primary)]">
            {topSignature || 'Uncharted'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {compare.length} staged in comparison
          </p>
        </button>
      </div>

      {shelf.length > 0 && (
        <div className="mt-10 pt-2">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Recent Shelf Additions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('shelf')}
              className="lg-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary)]"
            >
              <span>Open My Shelf</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-6 sm:grid-cols-4 lg:grid-cols-6">
            {shelf.slice(0, 6).map((entry) => (
              <button
                key={entry.fragrance.id}
                type="button"
                onClick={() => onSelectFragrance(entry.fragrance)}
                className="group text-left"
              >
                <FragranceImageFrame
                  name={entry.fragrance.name}
                  brandName={entry.fragrance.brandName}
                  image={entry.fragrance.image}
                  size="card"
                />
                <p className="mt-2 truncate text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  {entry.fragrance.brandName}
                </p>
                <p className="truncate font-display text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
                  {entry.fragrance.name}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function WearJournalView({
  shelf,
  onSelectFragrance,
  onLogWear,
  onNavigate,
}: {
  shelf: ShelfEntry[];
  onSelectFragrance: (fragrance: Fragrance) => void;
  onLogWear: (id: string) => void;
  onNavigate: (view: AppView) => void;
}) {
  const events = useMemo(() => {
    const rows: Array<{ fragrance: Fragrance; timestamp: string }> = [];
    for (const entry of shelf) {
      for (const ts of entry.wearLog || []) {
        rows.push({ fragrance: entry.fragrance, timestamp: ts });
      }
    }
    rows.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return rows;
  }, [shelf]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Olfactory Diary
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Wear Journal
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            A chronological record of the fragrances you wear across seasons and occasions.
          </p>
        </div>
        <span className="font-mono-tabular text-xs font-medium text-[var(--accent-primary)]">
          {events.length} logged {events.length === 1 ? 'wear' : 'wears'}
        </span>
      </div>

      {shelf.length === 0 ? (
        <div className="lg-panel rounded-[8px] py-16 px-6 text-center">
          <Clock className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--text-primary)]">
            Add bottles to begin logging wears
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[var(--text-secondary)]">
            Once fragrances are on your shelf, log wears directly here or from My Shelf.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="lg-btn-primary mt-6 inline-flex min-h-[42px] items-center gap-2 px-6 text-xs font-semibold uppercase tracking-[0.14em]"
          >
            <span>Explore Archive</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="border-t border-[var(--border-hairline)] pt-5 lg:col-span-5">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Quick Log from Shelf
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Record today&apos;s wear in one tap.
            </p>
            <div className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
              {shelf.map((entry) => (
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
                    className="lg-btn inline-flex h-8 shrink-0 items-center gap-1 px-3 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Log</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-5 lg:col-span-7">
            <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
              Wear Timeline
            </h2>
            {events.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                No wears logged yet. Select any bottle on the left to record your first entry.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                {events.slice(0, 25).map((ev, idx) => (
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
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ScentProfileView({
  shelf,
  wishlist,
  onExploreAccord,
  onNavigate,
}: {
  shelf: ShelfEntry[];
  wishlist: WishlistEntry[];
  onExploreAccord: (accord: string, noteQuery?: string) => void;
  onNavigate: (view: AppView) => void;
}) {
  const { topAccords, topNotes, topHouses } = useMemo(() => {
    const accMap = new Map<string, number>();
    const noteMap = new Map<string, number>();
    const houseMap = new Map<string, number>();
    for (const item of [...shelf.map((s) => s.fragrance), ...wishlist.map((w) => w.fragrance)]) {
      houseMap.set(item.brandName, (houseMap.get(item.brandName) || 0) + 1);
      for (const a of item.mainAccords.slice(0, 4)) accMap.set(a, (accMap.get(a) || 0) + 1);
      for (const n of item.allNotes.slice(0, 8)) noteMap.set(n, (noteMap.get(n) || 0) + 1);
    }
    return {
      topAccords: Array.from(accMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6),
      topNotes: Array.from(noteMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8),
      topHouses: Array.from(houseMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5),
    };
  }, [shelf, wishlist]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 text-[var(--text-primary)] sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Olfactory Identity
          </p>
          <h1 className="mt-1.5 font-display text-4xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Scent Profile
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-[var(--text-secondary)]">
            Derived from your collected bottles and sampling wishlist to reveal recurring accords, notes, and preferred houses.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('finder')}
          className="lg-btn-primary inline-flex min-h-[40px] items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.12em]"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refine with Finder</span>
        </button>
      </div>

      {topAccords.length === 0 ? (
        <div className="lg-panel rounded-[8px] py-16 px-6 text-center">
          <Compass className="mx-auto h-7 w-7 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[var(--text-primary)]">
            Your olfactory profile is uncharted
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[var(--text-secondary)]">
            Save or collect at least one fragrance to generate your personal accord &amp; ingredient signature.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="border-t border-[var(--border-hairline)] pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Signature Accords
            </h2>
            <ul className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
              {topAccords.map(([acc, count]) => (
                <li key={acc} className="flex items-center justify-between py-2.5">
                  <button
                    type="button"
                    onClick={() => onExploreAccord(acc)}
                    className="capitalize text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                  >
                    {acc}
                  </button>
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">{count}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Recurring Ingredients
            </h2>
            <ul className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
              {topNotes.map(([note, count]) => (
                <li key={note} className="flex items-center justify-between py-2.5">
                  <span className="capitalize text-[var(--text-primary)]">{note}</span>
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">{count}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Preferred Houses
            </h2>
            <ul className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
              {topHouses.map(([house, count]) => (
                <li key={house} className="flex items-center justify-between py-2.5">
                  <span className="truncate text-[var(--text-primary)]">{house}</span>
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">{count}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
