import { ArrowRight, Bookmark, Check, Trash2, User } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AuthUser,
  Fragrance,
  NextBuyPriority,
  WishlistEntry,
} from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { CompareBottlesIcon, FragAskDropIcon } from './icons/FragranceIcons';

interface WishlistViewProps {
  entries: WishlistEntry[];
  authUser?: AuthUser | null;
  onOpenAuth?: () => void;
  onOpenAccount?: () => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onUpdateNote: (id: string, note: string) => void;
  onUpdateEntry?: (
    id: string,
    patch: Partial<Pick<WishlistEntry, 'note' | 'priority' | 'targetFormat'>>
  ) => void;
  onMoveToShelf: (fragrance: Fragrance) => void;
  onRemove: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
  isCompared: (id: string) => boolean;
  onBrowseCatalog: () => void;
  onConsultNextBuy?: () => void;
  embedded?: boolean;
}

const PRIORITY_OPTIONS: NextBuyPriority[] = ['Must Buy Next', 'Shortlist', 'Sample First'];
const FORMAT_OPTIONS: Array<'Full Bottle' | 'Decant' | 'Sample'> = [
  'Full Bottle',
  'Decant',
  'Sample',
];

export function WishlistView({
  entries,
  authUser = null,
  onOpenAuth,
  onOpenAccount,
  onSelectFragrance,
  onUpdateNote,
  onUpdateEntry,
  onMoveToShelf,
  onRemove,
  onToggleCompare,
  isCompared,
  onBrowseCatalog,
  onConsultNextBuy,
  embedded = false,
}: WishlistViewProps) {
  const [priorityFilter, setPriorityFilter] = useState<'All' | NextBuyPriority>('All');

  const priorityCounts = useMemo(() => {
    const counts: Record<NextBuyPriority, number> = {
      'Must Buy Next': 0,
      Shortlist: 0,
      'Sample First': 0,
    };
    for (const entry of entries) {
      const p = entry.priority || 'Must Buy Next';
      counts[p] = (counts[p] || 0) + 1;
    }
    return counts;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const list =
      priorityFilter === 'All'
        ? entries
        : entries.filter((e) => (e.priority || 'Must Buy Next') === priorityFilter);

    const rank: Record<NextBuyPriority, number> = {
      'Must Buy Next': 0,
      Shortlist: 1,
      'Sample First': 2,
    };
    return [...list].sort(
      (a, b) =>
        rank[a.priority || 'Must Buy Next'] - rank[b.priority || 'Must Buy Next']
    );
  }, [entries, priorityFilter]);

  return (
    <section
      aria-labelledby={embedded ? undefined : 'next-buy-heading'}
      className="text-white"
    >
      {!embedded && (
        <div className="mb-4 flex flex-col justify-between gap-3 border-b-2 border-[#2E2E2E] pb-4 sm:mb-8 sm:gap-5 sm:border-b-4 sm:border-black sm:pb-6 lg:flex-row lg:items-end">
          <div>
            <span className="inline-block -rotate-1 rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-black sm:px-2.5 sm:text-[11px]">
              Acquisition Queue
            </span>
            <h1
              id="next-buy-heading"
              className="mt-1.5 font-display text-3xl uppercase leading-none text-white [text-shadow:4px_4px_0_#000] sm:mt-2 sm:text-6xl"
            >
              Next Buy List
            </h1>
            <p className="mt-1 hidden max-w-[46ch] text-sm font-normal text-[#E4E4E7] sm:block">
              Rank upcoming bottles and let FragAsk pick your next buy.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-[4px] border-2 border-black bg-white px-2.5 py-1 font-mono-tabular text-[10px] font-medium uppercase text-black shadow-[2px_2px_0_0_#000] sm:px-3 sm:py-1.5 sm:text-xs sm:shadow-[4px_4px_0_0_#000]">
              {entries.length} {entries.length === 1 ? 'Bottle' : 'Bottles'}
            </span>

            {onConsultNextBuy && (
              <button
                type="button"
                onClick={onConsultNextBuy}
                className="lg-btn-primary inline-flex min-h-[32px] items-center gap-1.5 px-2.5 text-[10px] sm:min-h-[40px] sm:px-4 sm:text-xs"
              >
                <FragAskDropIcon className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Ask FragAsk<span className="hidden sm:inline"> Next Pick</span>
                </span>
              </button>
            )}

            {!authUser && onOpenAuth ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="lg-btn inline-flex min-h-[32px] items-center gap-1.5 px-2.5 text-[10px] sm:min-h-[40px] sm:px-3.5 sm:text-xs"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            ) : authUser && onOpenAccount ? (
              <button
                type="button"
                onClick={onOpenAccount}
                className="lg-btn inline-flex min-h-[32px] items-center gap-1.5 px-2.5 text-[10px] sm:min-h-[40px] sm:px-3.5 sm:text-xs"
              >
                <span>Synced</span>
              </button>
            ) : null}
          </div>
        </div>
      )}

      {entries.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 sm:mb-6 sm:gap-3">
          <div
            role="tablist"
            aria-label="Filter Next Buy priority"
            className="lg-pill-track no-scrollbar inline-flex max-w-full items-center gap-1 overflow-x-auto p-1"
          >
            {(['All', ...PRIORITY_OPTIONS] as const).map((tier) => {
              const active = priorityFilter === tier;
              const count = tier === 'All' ? entries.length : priorityCounts[tier];
              return (
                <button
                  key={tier}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPriorityFilter(tier)}
                  className={`lg-pill min-h-[28px] shrink-0 px-2.5 py-1 text-[10px] whitespace-nowrap sm:min-h-0 sm:px-3.5 sm:py-1.5 sm:text-xs ${
                    active ? 'lg-pill-active' : 'text-[#475569] hover:text-black'
                  }`}
                >
                  {tier} ({count})
                </button>
              );
            })}
          </div>

          {embedded && onConsultNextBuy && (
            <button
              type="button"
              onClick={onConsultNextBuy}
              className="lg-btn-primary inline-flex min-h-[32px] items-center gap-1.5 px-3 text-[10px] sm:min-h-[38px] sm:px-4 sm:text-xs"
            >
              <FragAskDropIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Ask FragAsk Next Pick</span>
            </button>
          )}
        </div>
      )}

      {entries.length === 0 ? (
        <div className="lg-panel py-12 px-6 text-center text-black">
          <Bookmark className="mx-auto h-8 w-8 text-black" aria-hidden="true" />
          <h2 className="mt-3 font-display text-3xl uppercase text-black">
            Your Next Buy list is empty
          </h2>
          <p className="mx-auto mt-2 max-w-[42ch] text-xs font-medium text-[#475569] sm:text-sm">
            Tap Buy on any bottle, Finder result, or FragAsk pick to queue it here.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="lg-btn-primary mt-6 inline-flex min-h-[44px] items-center gap-2 px-6 py-2 text-xs"
          >
            <span>Explore Archive</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="lg-panel py-10 px-6 text-center text-black">
          <p className="font-display text-2xl uppercase text-black">
            No fragrances tagged “{priorityFilter}”
          </p>
          <button
            type="button"
            onClick={() => setPriorityFilter('All')}
            className="lg-btn-primary mt-4 inline-flex min-h-[38px] items-center px-5 text-xs"
          >
            Show All ({entries.length})
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
          {filteredEntries.map(({ fragrance, note, priority = 'Must Buy Next', targetFormat = 'Full Bottle' }, idx) => (
            <article
              key={fragrance.id}
              className="grid h-full grid-cols-[80px_minmax(0,1fr)] gap-x-3 gap-y-2.5 rounded-[6px] border-2 border-black bg-white p-3 text-black shadow-[4px_4px_0_0_#000] sm:grid-cols-[112px_minmax(0,1fr)] sm:gap-x-5 sm:gap-y-3 sm:rounded-[8px] sm:border-4 sm:p-4 sm:shadow-[8px_8px_0_0_#000]"
            >
              <button
                type="button"
                onClick={() => onSelectFragrance(fragrance)}
                className="col-start-1 row-start-1 w-full self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black sm:row-span-2"
              >
                <FragranceImageFrame
                  name={fragrance.name}
                  brandName={fragrance.brandName}
                  image={fragrance.image}
                  size="card"
                  priority={idx < 4}
                />
              </button>

              <div className="col-start-2 row-start-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.08em] text-[#475569] sm:text-[11px]">
                    {fragrance.brandName}
                  </p>
                  <span
                    className={`rounded-[4px] border-2 border-black px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase sm:px-2 sm:text-[10px] ${
                      priority === 'Must Buy Next'
                        ? 'bg-[#CCFF00] text-black'
                        : priority === 'Shortlist'
                        ? 'bg-black text-[#CCFF00]'
                        : 'bg-[#F4F4F5] text-black'
                    }`}
                  >
                    {priority}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectFragrance(fragrance)}
                  className="mt-1 line-clamp-2 text-left font-display text-xl uppercase leading-tight text-black hover:underline sm:text-2xl sm:leading-none"
                >
                  {fragrance.name}
                </button>

                <p className="mt-1 line-clamp-1 font-mono-tabular text-[10px] font-normal text-[#475569] sm:mt-1.5 sm:text-[11px]">
                  {[
                    fragrance.releaseYear,
                    fragrance.gender,
                    fragrance.mainAccords.slice(0, 3).join(', '),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>

              <div className="col-span-2 flex min-w-0 flex-col justify-between sm:col-span-1 sm:col-start-2">
                <div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-3">
                    <label className="block font-mono-tabular text-[10px] font-medium uppercase text-[#475569]">
                      Priority
                      <select
                        value={priority}
                        onChange={(e) =>
                          onUpdateEntry?.(fragrance.id, {
                            priority: e.target.value as NextBuyPriority,
                          })
                        }
                        disabled={!onUpdateEntry}
                        className="mt-1 h-9 w-full rounded-[4px] border-2 border-black bg-white px-2 font-mono-tabular text-[11px] font-medium text-black focus:bg-[#CCFF00] focus:outline-none sm:h-8"
                      >
                        {PRIORITY_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block font-mono-tabular text-[10px] font-medium uppercase text-[#475569]">
                      Target Size
                      <select
                        value={targetFormat}
                        onChange={(e) =>
                          onUpdateEntry?.(fragrance.id, {
                            targetFormat: e.target.value as 'Full Bottle' | 'Decant' | 'Sample',
                          })
                        }
                        disabled={!onUpdateEntry}
                        className="mt-1 h-9 w-full rounded-[4px] border-2 border-black bg-white px-2 font-mono-tabular text-[11px] font-medium text-black focus:bg-[#CCFF00] focus:outline-none sm:h-8"
                      >
                        {FORMAT_OPTIONS.map((fmt) => (
                          <option key={fmt} value={fmt}>
                            {fmt}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="mt-2 block sm:mt-2.5">
                    <span className="sr-only">Next Buy note for {fragrance.name}</span>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => onUpdateNote(fragrance.id, e.target.value)}
                      placeholder="Target price, season gap, or decant reminder..."
                      className="h-9 w-full rounded-[4px] border-2 border-black bg-[#F4F4F5] px-3 text-xs font-normal text-black placeholder:text-[#475569] focus:bg-white focus:outline-none"
                    />
                  </label>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t-2 border-black pt-2.5 text-xs sm:mt-4 sm:gap-2 sm:pt-3">
                  <button
                    type="button"
                    onClick={() => onMoveToShelf(fragrance)}
                    className="lg-btn-primary inline-flex min-h-[32px] items-center gap-1 px-2.5 text-[10px] sm:min-h-[34px] sm:gap-1.5 sm:px-3.5 sm:text-[11px]"
                  >
                    <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    <span>Bought → Shelf</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCompare(fragrance)}
                    className={`inline-flex min-h-[32px] items-center gap-1 px-2.5 text-[10px] sm:min-h-[34px] sm:gap-1.5 sm:px-3 sm:text-[11px] ${
                      isCompared(fragrance.id) ? 'lg-btn bg-black text-[#CCFF00]' : 'lg-btn'
                    }`}
                  >
                    <CompareBottlesIcon className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                    <span>{isCompared(fragrance.id) ? 'Paired' : 'Compare'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(fragrance)}
                    aria-label={`Remove ${fragrance.name} from Next Buy list`}
                    className="ml-auto inline-flex min-h-[32px] items-center gap-1 rounded-[4px] border-2 border-transparent px-2 font-mono-tabular text-[10px] font-medium uppercase text-[#475569] hover:border-black hover:bg-black hover:text-white sm:min-h-[34px] sm:text-[11px]"
                  >
                    <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
