import { ArrowRight, Bookmark, Layers, RotateCcw, Scale } from 'lucide-react';
import type { Fragrance } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';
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
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Matched Shortlist
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold text-[var(--text-primary)] sm:text-5xl">
            Bottles Matched to Your Brief
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Selected for{' '}
            <span className="font-medium capitalize text-[var(--text-primary)]">
              {selectedStyles.join(' & ')}
            </span>{' '}
            · {WEATHER_OPTIONS.find((w) => w.id === weatherId)?.label}
            {avoidNotes.length > 0 ? ` · Excluding ${avoidNotes.join(', ')}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onReset}
            className="lg-btn inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs font-medium"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Refine Brief</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onExploreDiscover(
                STYLE_OPTIONS.find((s) => s.id === selectedStyles[0])?.accord || ''
              )
            }
            className="lg-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-5 py-2 text-xs font-semibold uppercase tracking-[0.1em]"
          >
            <span>Open in Archive</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {resultsError && (
        <div
          role="alert"
          className="mt-6 rounded-[8px] border-4 border-black bg-[#CCFF00] p-4 text-sm font-bold text-black shadow-[4px_4px_0_0_#000]"
        >
          {resultsError}
        </div>
      )}

      {loadingResults ? (
        <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n}>
              <div className="aspect-[4/5] w-full animate-pulse rounded-[8px] border-2 border-black bg-[var(--bg-surface)]" />
              <div className="mt-3 h-3 w-20 animate-pulse rounded bg-[var(--bg-surface)]" />
              <div className="mt-2 h-5 w-40 animate-pulse rounded bg-[var(--bg-surface)]" />
            </div>
          ))}
        </div>
      ) : matches && matches.length === 0 ? (
        <div className="lg-panel mt-10 rounded-[8px] py-14 px-6 text-center">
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
        <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {(matches || []).map(({ fragrance, reason, matchedTraits }) => (
            <article key={fragrance.id} className="group flex flex-col">
              <button
                type="button"
                onClick={() => onSelectFragrance(fragrance)}
                className="text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
              >
                <FragranceImageFrame
                  name={fragrance.name}
                  brandName={fragrance.brandName}
                  image={fragrance.image}
                  size="card"
                />
                <div className="mt-3.5 flex items-baseline justify-between gap-2">
                  <p className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                    {fragrance.brandName}
                  </p>
                  {fragrance.releaseYear && (
                    <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {fragrance.releaseYear}
                    </span>
                  )}
                </div>
                <h2 className="mt-1 line-clamp-2 font-display text-[1.25rem] font-semibold leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-primary)]">
                  {fragrance.name}
                </h2>
              </button>

              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{reason}</p>

              {(matchedTraits.length > 0 || fragrance.mainAccords.length > 0) && (
                <p className="mt-2 truncate font-mono-tabular text-[11px] capitalize text-[var(--accent-primary)]">
                  {(matchedTraits.length > 0
                    ? matchedTraits
                    : fragrance.mainAccords.slice(0, 3)
                  ).join(' · ')}
                </p>
              )}

              <div className="mt-auto flex items-center gap-2 border-t border-[var(--border-hairline)] pt-3 text-[11px]">
                <button
                  type="button"
                  onClick={() => onToggleShelf(fragrance)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
                    isOnShelf(fragrance.id)
                      ? 'lg-btn-primary'
                      : 'lg-btn text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Layers className="h-3 w-3" aria-hidden="true" />
                  <span>{isOnShelf(fragrance.id) ? 'On Shelf' : 'Shelf'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(fragrance)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
                    isWishlisted(fragrance.id)
                      ? 'lg-btn-primary'
                      : 'lg-btn text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Bookmark className="h-3 w-3" aria-hidden="true" />
                  <span>{isWishlisted(fragrance.id) ? 'Saved' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleCompare(fragrance)}
                  aria-label={`Compare ${fragrance.name}`}
                  className={`ml-auto inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
                    isCompared(fragrance.id)
                      ? 'lg-btn-primary'
                      : 'lg-btn text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Scale className="h-3 w-3" aria-hidden="true" />
                  <span>{isCompared(fragrance.id) ? 'Compared' : 'Compare'}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
