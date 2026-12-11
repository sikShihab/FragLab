import {
  ArrowRight,
  Bookmark,
  Clock,
  Compass,
  Plus,
} from 'lucide-react';
import { useMemo } from 'react';
import type { AppView, Fragrance, ShelfEntry, WishlistEntry } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';
import { NotePyramidIcon, ShelfBottleIcon } from '../icons/FragranceIcons';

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
    <div className="mx-auto max-w-[1320px] px-3.5 py-5 text-white sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-3 border-b-2 border-[#2E2E2E] pb-4 sm:mb-8 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
        <div>
          <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
            Personal Index
          </p>
          <h1 className="mt-1 font-display text-3xl uppercase leading-[0.9] text-white [text-shadow:4px_4px_0_#000] sm:mt-1.5 sm:text-5xl">
            Wardrobe Overview
          </h1>
          <p className="mt-1.5 max-w-[60ch] text-xs font-normal text-[#E4E4E7] sm:mt-2 sm:text-sm">
            Your collected bottles, sampling queue, wear cadence, and recurring signature accords.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="lg-btn-primary inline-flex min-h-[34px] self-start items-center gap-1.5 px-3.5 text-[10px] sm:min-h-[40px] sm:self-auto sm:gap-2 sm:px-5 sm:text-xs"
        >
          <span>Open My Shelf</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="lg-panel grid grid-cols-2 divide-x-2 divide-y-2 divide-black overflow-hidden rounded-[6px] sm:grid-cols-2 sm:divide-y-0 sm:divide-x-4 sm:rounded-[8px] lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('shelf')}
          className="px-4 py-4 text-left transition-colors hover:bg-[#CCFF00]/30 sm:px-5 sm:py-6"
        >
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#475569] sm:text-xs">
            <span>Shelf</span>
            <ShelfBottleIcon className="h-4 w-4 shrink-0 text-black" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-black sm:mt-3 sm:text-3xl">
            {shelf.length}
          </p>
          <p className="mt-1 text-[11px] font-normal text-[#475569] sm:text-xs">Collected bottles &amp; decants</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('wishlist')}
          className="px-4 py-4 text-left transition-colors hover:bg-[#CCFF00]/30 sm:px-5 sm:py-6"
        >
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#475569] sm:text-xs">
            <span>Wishlist</span>
            <Bookmark className="h-4 w-4 text-black" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-black sm:mt-3 sm:text-3xl">
            {wishlist.length}
          </p>
          <p className="mt-1 text-[11px] font-normal text-[#475569] sm:text-xs">Saved for sampling</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('journal')}
          className="px-4 py-4 text-left transition-colors hover:bg-[#CCFF00]/30 sm:px-5 sm:py-6"
        >
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#475569] sm:text-xs">
            <span>Wear Journal</span>
            <Clock className="h-4 w-4 text-black" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-semibold text-black sm:mt-3 sm:text-3xl">
            {totalWears}
          </p>
          <p className="mt-1 text-[11px] font-normal text-[#475569] sm:text-xs">Logged wear entries</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="px-4 py-4 text-left transition-colors hover:bg-[#CCFF00]/30 sm:px-5 sm:py-6"
        >
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#475569] sm:text-xs">
            <span>Dominant Accord</span>
            <Compass className="h-4 w-4 text-black" aria-hidden="true" />
          </div>
          <p className="mt-2 truncate font-display text-xl uppercase text-black sm:mt-3 sm:text-2xl">
            {topSignature || 'Uncharted'}
          </p>
          <p className="mt-1 text-[11px] font-normal text-[#475569] sm:text-xs">
            {compare.length} staged in comparison
          </p>
        </button>
      </div>

      {shelf.length > 0 && (
        <div className="mt-8 pt-2 sm:mt-10">
          <div className="flex items-center justify-between gap-4 border-b-2 border-[#2E2E2E] pb-3.5 sm:pb-4">
            <h2 className="font-display text-2xl uppercase text-white">
              Recent Shelf Additions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('shelf')}
              className="lg-btn inline-flex min-h-[32px] items-center gap-1.5 px-3 text-[10px] sm:min-h-[36px] sm:px-3.5 sm:text-xs"
            >
              <span>Open My Shelf</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-4 sm:gap-5 lg:grid-cols-6">
            {shelf.slice(0, 6).map((entry) => (
              <button
                key={entry.fragrance.id}
                type="button"
                onClick={() => onSelectFragrance(entry.fragrance)}
                className="group flex h-full flex-col rounded-[6px] border-2 border-black bg-white p-2 text-left text-black shadow-[3px_3px_0_0_#000] transition-transform hover:-translate-y-0.5 sm:rounded-[8px] sm:border-4 sm:p-2.5 sm:shadow-[4px_4px_0_0_#000]"
              >
                <FragranceImageFrame
                  name={entry.fragrance.name}
                  brandName={entry.fragrance.brandName}
                  image={entry.fragrance.image}
                  size="card"
                />
                <p className="mt-2 truncate font-mono-tabular text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                  {entry.fragrance.brandName}
                </p>
                <p className="mt-0.5 truncate font-display text-base uppercase text-black group-hover:underline">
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
    <div className="mx-auto max-w-[1320px] px-3.5 py-5 text-white sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-3 border-b-2 border-[#2E2E2E] pb-4 sm:mb-8 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
        <div>
          <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
            Olfactory Diary
          </p>
          <h1 className="mt-1 font-display text-3xl uppercase leading-[0.9] text-white [text-shadow:4px_4px_0_#000] sm:mt-1.5 sm:text-5xl">
            Wear Journal
          </h1>
          <p className="mt-1.5 max-w-[60ch] text-xs font-normal text-[#E4E4E7] sm:mt-2 sm:text-sm">
            A chronological record of the fragrances you wear across seasons and occasions.
          </p>
        </div>
        <span className="font-mono-tabular text-xs font-medium text-[#CCFF00]">
          {events.length} logged {events.length === 1 ? 'wear' : 'wears'}
        </span>
      </div>

      {shelf.length === 0 ? (
        <div className="lg-panel rounded-[8px] px-6 py-12 text-center text-black sm:py-16">
          <Clock className="mx-auto h-7 w-7 text-black" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl uppercase text-black">
            Add bottles to begin logging wears
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-xs font-normal text-[#475569] sm:text-sm">
            Once fragrances are on your shelf, log wears directly here or from My Shelf.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="lg-btn-primary mt-5 inline-flex min-h-[36px] items-center gap-2 px-4 text-[11px] sm:mt-6 sm:min-h-[42px] sm:px-6 sm:text-xs"
          >
            <span>Explore Archive</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-8">
          <div className="lg-panel p-4 sm:p-6 lg:col-span-5">
            <h2 className="font-display text-2xl uppercase text-black">
              Quick Log from Shelf
            </h2>
            <p className="mt-1 text-xs font-normal text-[#475569]">
              Record today&apos;s wear in one tap.
            </p>
            <div className="mt-4 divide-y-2 divide-black border-y-2 border-black">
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
                    <p className="truncate font-display text-base uppercase text-black hover:underline">
                      {entry.fragrance.name}
                    </p>
                    <p className="truncate font-mono-tabular text-[11px] font-normal text-[#475569]">
                      {entry.fragrance.brandName} · {entry.wearCount || 0} wears
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLogWear(entry.fragrance.id)}
                    className="lg-btn inline-flex h-7 shrink-0 items-center gap-1 px-2.5 text-[10px] sm:h-8 sm:px-3 sm:text-xs"
                  >
                    <Plus className="h-3 w-3 text-black sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    <span>Log</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg-panel p-4 sm:p-6 lg:col-span-7">
            <h2 className="font-display text-2xl uppercase text-black">
              Wear Timeline
            </h2>
            {events.length === 0 ? (
              <p className="mt-4 text-xs font-normal text-[#475569] sm:text-sm">
                No wears logged yet. Select any bottle on the left to record your first entry.
              </p>
            ) : (
              <ul className="mt-4 divide-y-2 divide-black border-y-2 border-black">
                {events.slice(0, 25).map((ev, idx) => (
                  <li
                    key={`${ev.fragrance.id}-${ev.timestamp}-${idx}`}
                    className="flex items-center justify-between gap-4 py-3 text-xs"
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
    <div className="mx-auto max-w-[1320px] px-3.5 py-5 text-white sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-3 border-b-2 border-[#2E2E2E] pb-4 sm:mb-8 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
        <div>
          <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
            Olfactory Identity
          </p>
          <h1 className="mt-1 font-display text-3xl uppercase leading-[0.9] text-white [text-shadow:4px_4px_0_#000] sm:mt-1.5 sm:text-5xl">
            Scent Profile
          </h1>
          <p className="mt-1.5 max-w-[60ch] text-xs font-normal text-[#E4E4E7] sm:mt-2 sm:text-sm">
            Derived from your collected bottles and sampling wishlist to reveal recurring accords, notes, and preferred houses.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('finder')}
          className="lg-btn-primary inline-flex min-h-[34px] self-start items-center gap-1.5 px-3.5 text-[10px] sm:min-h-[40px] sm:self-auto sm:gap-2 sm:px-5 sm:text-xs"
        >
          <NotePyramidIcon className="h-3.5 w-3.5 shrink-0" />
          <span>Refine with Finder</span>
        </button>
      </div>

      {topAccords.length === 0 ? (
        <div className="lg-panel rounded-[8px] px-6 py-12 text-center text-black sm:py-16">
          <Compass className="mx-auto h-7 w-7 text-black" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl uppercase text-black">
            Your olfactory profile is uncharted
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-xs font-normal text-[#475569] sm:text-sm">
            Save or collect at least one fragrance to generate your personal accord &amp; ingredient signature.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
          <div className="lg-panel p-4 sm:p-5">
            <h2 className="font-mono-tabular text-xs font-medium uppercase tracking-wider text-[#475569]">
              Signature Accords
            </h2>
            <ul className="mt-3 divide-y-2 divide-black text-sm">
              {topAccords.map(([acc, count]) => (
                <li key={acc} className="flex items-center justify-between py-2.5">
                  <button
                    type="button"
                    onClick={() => onExploreAccord(acc)}
                    className="font-medium capitalize text-black hover:underline"
                  >
                    {acc}
                  </button>
                  <span className="font-mono-tabular text-xs font-normal text-[#475569]">{count}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg-panel p-4 sm:p-5">
            <h2 className="font-mono-tabular text-xs font-medium uppercase tracking-wider text-[#475569]">
              Recurring Ingredients
            </h2>
            <ul className="mt-3 divide-y-2 divide-black text-sm">
              {topNotes.map(([note, count]) => (
                <li key={note} className="flex items-center justify-between py-2.5">
                  <span className="font-normal capitalize text-black">{note}</span>
                  <span className="font-mono-tabular text-xs font-normal text-[#475569]">{count}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg-panel p-4 sm:p-5">
            <h2 className="font-mono-tabular text-xs font-medium uppercase tracking-wider text-[#475569]">
              Preferred Houses
            </h2>
            <ul className="mt-3 divide-y-2 divide-black text-sm">
              {topHouses.map(([house, count]) => (
                <li key={house} className="flex items-center justify-between py-2.5">
                  <span className="truncate font-normal text-black">{house}</span>
                  <span className="font-mono-tabular text-xs font-normal text-[#475569]">{count}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
