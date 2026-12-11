import { ArrowRight, Bookmark, RotateCcw } from 'lucide-react';
import type { Fragrance } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';
import { CompareBottlesIcon, ShelfBottleIcon } from '../icons/FragranceIcons';
import { STYLE_OPTIONS, WEATHER_OPTIONS, type FinderMatch } from './finderConfig';

interface FinderResultsProps {
  selectedStyles: string[];
  weatherId: string;
  avoidNotes: string[];
  loadingResults: boolean;
  resultsError: string | null;
  matches: FinderMatch[] | null;
  onReset: () => void;
  onExploreDiscover: (accord: string) => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  isWishlisted: (id: string) => boolean;
  isOnShelf: (id: string) => boolean;
  isCompared: (id: string) => boolean;
  onToggleWishlist: (fragrance: Fragrance) => void;
  onToggleShelf: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
}

export function FinderResults({
  selectedStyles,
  weatherId,
  avoidNotes,
  loadingResults,
  resultsError,
  matches,
  onReset,
  onExploreDiscover,
  onSelectFragrance,
  isWishlisted,
  isOnShelf,
  isCompared,
  onToggleWishlist,
  onToggleShelf,
  onToggleCompare,
}: FinderResultsProps) {
  return (
    <div>
      <div className="flex flex-col justify-between gap-3 border-b-2 border-[#2E2E2E] pb-4 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
        <div>
          <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#CCFF00] sm:text-[11px]">
            Matched Shortlist
          </p>
          <h1 className="mt-1 font-display text-3xl uppercase text-white sm:mt-1.5 sm:text-5xl">
            Bottles Matched to Your Brief
          </h1>
          <p className="mt-1.5 text-xs font-normal text-[#E4E4E7] sm:mt-2 sm:text-sm">
            Selected for{' '}
            <span className="font-medium capitalize text-white">
              {selectedStyles.join(' & ')}
            </span>{' '}
            · {WEATHER_OPTIONS.find((w) => w.id === weatherId)?.label}
            {avoidNotes.length > 0 ? ` · Excluding ${avoidNotes.join(', ')}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onReset}
            className="lg-btn inline-flex min-h-[32px] items-center gap-1.5 px-2.5 py-1 text-[10px] sm:min-h-[40px] sm:px-4 sm:py-2 sm:text-xs"
          >
            <RotateCcw className="h-3 w-3 text-black sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span>Refine Brief</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onExploreDiscover(
                STYLE_OPTIONS.find((s) => s.id === selectedStyles[0])?.accord || ''
              )
            }
            className="lg-btn-primary inline-flex min-h-[32px] items-center gap-1.5 px-3 py-1 text-[10px] sm:min-h-[40px] sm:px-5 sm:py-2 sm:text-xs"
          >
            <span>Open in Archive</span>
            <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {resultsError && (
        <div
          role="alert"
          className="mt-4 rounded-[8px] border-2 border-black bg-[#CCFF00] p-3 text-xs font-bold text-black shadow-[4px_4px_0_0_#000] sm:mt-6 sm:border-4 sm:p-4 sm:text-sm"
        >
          {resultsError}
        </div>
      )}

      {loadingResults ? (
        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:mt-10 sm:gap-x-8 sm:gap-y-12 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n}>
              <div className="aspect-[4/5] w-full animate-pulse rounded-[8px] border-2 border-black bg-[var(--bg-surface)]" />
              <div className="mt-3 h-3 w-20 animate-pulse rounded bg-[var(--bg-surface)]" />
              <div className="mt-2 h-5 w-32 animate-pulse rounded bg-[var(--bg-surface)] sm:w-40" />
            </div>
          ))}
        </div>
      ) : matches && matches.length === 0 ? (
        <div className="lg-panel mt-6 rounded-[8px] py-12 px-5 text-center sm:mt-10 sm:py-14 sm:px-6">
          <p className="font-display text-2xl font-semibold text-[var(--text-primary)]">
            No catalog bottles matched every exclusion
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
            Relax one excluded note or broaden your scent families to pull matching bottles.
          </p>
          <button
            type="button"
            onClick={onReset}
            className="lg-btn-primary mt-6 inline-flex min-h-[40px] items-center gap-2 px-5 py-2 text-xs font-semibold uppercase tracking-wider"
          >
            Adjust Brief
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:mt-10 sm:gap-5 lg:grid-cols-4">
          {(matches || []).map(({ fragrance, reason, matchedTraits }, idx) => (
            <article
              key={fragrance.id}
              className="group flex h-full min-w-0 flex-col justify-between rounded-[6px] border-2 border-black bg-white p-2 text-black shadow-[4px_4px_0_0_#000] sm:rounded-[8px] sm:border-4 sm:p-2.5 sm:shadow-[6px_6px_0_0_#000]"
            >
              <div>
                <button
                  type="button"
                  onClick={() => onSelectFragrance(fragrance)}
                  className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black"
                >
                  <FragranceImageFrame
                    name={fragrance.name}
                    brandName={fragrance.brandName}
                    image={fragrance.image}
                    size="card"
                    priority={idx < 4}
                  />
                  <div className="mt-2 flex items-baseline justify-between gap-1.5 sm:mt-2.5 sm:gap-2">
                    <p className="truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.06em] text-[#475569] sm:text-[11px]">
                      {fragrance.brandName}
                    </p>
                    {fragrance.releaseYear && (
                      <span className="shrink-0 font-mono-tabular text-[10px] font-normal text-[#475569] sm:text-[11px]">
                        {fragrance.releaseYear}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1 line-clamp-2 font-display text-base uppercase leading-snug text-black group-hover:underline sm:text-lg">
                    {fragrance.name}
                  </h2>
                </button>

                <p className="mt-1 line-clamp-2 text-[11px] font-normal leading-snug text-[#334155] sm:mt-1.5 sm:text-xs sm:leading-relaxed">
                  {reason}
                </p>

                {(matchedTraits.length > 0 || fragrance.mainAccords.length > 0) && (
                  <p className="mt-1.5 truncate font-mono-tabular text-[10px] font-medium capitalize text-[#475569] sm:mt-2 sm:text-[11px]">
                    {(matchedTraits.length > 0
                      ? matchedTraits
                      : fragrance.mainAccords.slice(0, 3)
                    ).join(' · ')}
                  </p>
                )}
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1 border-t-2 border-black pt-1.5 sm:pt-2">
                <button
                  type="button"
                  onClick={() => onToggleShelf(fragrance)}
                  aria-label={isOnShelf(fragrance.id) ? `${fragrance.name} on Shelf` : `Add ${fragrance.name} to Shelf`}
                  className={`inline-flex min-h-[30px] items-center justify-center gap-1 rounded-[4px] border-2 border-black px-1 font-mono-tabular text-[9px] font-semibold uppercase sm:min-h-[34px] sm:px-2 ${
                    isOnShelf(fragrance.id)
                      ? 'bg-[#CCFF00] text-black'
                      : 'bg-white text-black hover:bg-[#CCFF00]'
                  }`}
                >
                  <ShelfBottleIcon className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span className="hidden min-[440px]:inline">{isOnShelf(fragrance.id) ? 'Owned' : 'Shelf'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(fragrance)}
                  aria-label={isWishlisted(fragrance.id) ? `${fragrance.name} in Next Buy` : `Add ${fragrance.name} to Next Buy`}
                  className={`inline-flex min-h-[30px] items-center justify-center gap-1 rounded-[4px] border-2 border-black px-1 font-mono-tabular text-[9px] font-semibold uppercase sm:min-h-[34px] sm:px-2 ${
                    isWishlisted(fragrance.id)
                      ? 'bg-[#CCFF00] text-black'
                      : 'bg-white text-black hover:bg-[#CCFF00]'
                  }`}
                >
                  <Bookmark className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="hidden min-[440px]:inline">{isWishlisted(fragrance.id) ? 'Queued' : 'Buy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleCompare(fragrance)}
                  aria-label={`Compare ${fragrance.name}`}
                  className={`inline-flex min-h-[30px] items-center justify-center gap-1 rounded-[4px] border-2 border-black px-1 font-mono-tabular text-[9px] font-semibold uppercase sm:min-h-[34px] sm:px-2 ${
                    isCompared(fragrance.id)
                      ? 'bg-black text-[#CCFF00]'
                      : 'bg-white text-black hover:bg-[#CCFF00]'
                  }`}
                >
                  <CompareBottlesIcon className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span className="hidden min-[440px]:inline">{isCompared(fragrance.id) ? 'Paired' : 'Compare'}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
