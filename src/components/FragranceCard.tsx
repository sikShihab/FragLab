import { Bookmark, Check, Plus, Scale } from 'lucide-react';
import type { Fragrance, ScentoPortrait } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';

interface FragranceCardProps {
  fragrance: Fragrance;
  scento?: ScentoPortrait | null;
  onSelect: (fragrance: Fragrance) => void;
  isWishlisted: boolean;
  isOnShelf: boolean;
  isCompared: boolean;
  onToggleWishlist: (fragrance: Fragrance) => void;
  onToggleShelf: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
}

export function FragranceCard({
  fragrance,
  scento,
  onSelect,
  isWishlisted,
  isOnShelf,
  isCompared,
  onToggleWishlist,
  onToggleShelf,
  onToggleCompare,
}: FragranceCardProps) {
  const previewNotes = (() => {
    if (fragrance.topNotes.length > 0 && fragrance.baseNotes.length > 0) {
      return [...fragrance.topNotes.slice(0, 2), ...fragrance.baseNotes.slice(0, 1)].join(' · ');
    }
    if (fragrance.allNotes.length > 0) {
      return fragrance.allNotes.slice(0, 3).join(' · ');
    }
    if (fragrance.mainAccords.length > 0) {
      return fragrance.mainAccords.slice(0, 2).join(' · ');
    }
    if (scento?.detail.signature_materials?.length) {
      return scento.detail.signature_materials.slice(0, 2).join(' · ');
    }
    return '';
  })();

  const primaryMood = fragrance.mainAccords[0]
    ? `${fragrance.mainAccords[0]}${fragrance.mainAccords[1] ? ` · ${fragrance.mainAccords[1]}` : ''}`
    : scento?.detail.family || null;

  const cls = fragrance.classification;
  const lineageLine = (() => {
    if (cls?.inspiredBy) {
      return `Dupe of ${cls.inspiredBy.brandName} ${cls.inspiredBy.name}`;
    }
    if (cls?.dupes && cls.dupes.length > 0) {
      return `OG · ${cls.dupes.length} ${cls.dupes.length === 1 ? 'dupe' : 'dupes'}`;
    }
    if (cls?.tier === 'niche') return 'Niche';
    if (cls?.tier === 'dupe') return 'Inspired House';
    return null;
  })();

  const hasActiveState = isOnShelf || isWishlisted || isCompared;

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(fragrance)}
        className="text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
      >
        <FragranceImageFrame
          name={fragrance.name}
          brandName={fragrance.brandName}
          image={fragrance.image}
          size="card"
          interactiveTilt
          cornerNote={primaryMood}
        />

        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              {fragrance.brandName}
            </p>
            {fragrance.releaseYear && (
              <span className="shrink-0 font-mono-tabular text-[10px] text-[var(--text-muted)]">
                {fragrance.releaseYear}
              </span>
            )}
          </div>

          <h3 className="mt-0.5 line-clamp-2 font-display text-[1.08rem] font-semibold leading-[1.2] text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-primary)]">
            {fragrance.name}
          </h3>

          {previewNotes && (
            <p className="mt-1 line-clamp-1 text-xs text-[var(--text-secondary)]">
              {previewNotes}
            </p>
          )}

          {lineageLine && (
            <p className="mt-1 line-clamp-1 font-mono-tabular text-[10px] uppercase tracking-[0.1em] text-[var(--accent-secondary)]">
              {lineageLine}
            </p>
          )}
        </div>
      </button>

      <div
        className={`mt-2 flex items-center gap-1.5 pt-1 text-[11px] transition-opacity duration-200 ${
          hasActiveState
            ? 'opacity-100'
            : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={() => onToggleShelf(fragrance)}
          aria-pressed={isOnShelf}
          className={`inline-flex min-h-[28px] items-center gap-1 px-2.5 font-medium whitespace-nowrap ${
            isOnShelf ? 'lg-btn-primary' : 'lg-btn text-[var(--text-secondary)]'
          }`}
        >
          {isOnShelf ? (
            <Check className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Plus className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
          )}
          <span>{isOnShelf ? 'On Shelf' : 'Shelf'}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlist(fragrance)}
          aria-pressed={isWishlisted}
          className={`inline-flex min-h-[28px] items-center gap-1 px-2.5 font-medium whitespace-nowrap ${
            isWishlisted ? 'lg-btn-primary' : 'lg-btn text-[var(--text-secondary)]'
          }`}
        >
          <Bookmark className="h-3 w-3" aria-hidden="true" />
          <span>{isWishlisted ? 'Saved' : 'Save'}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleCompare(fragrance)}
          aria-pressed={isCompared}
          className={`ml-auto inline-flex min-h-[28px] items-center gap-1 px-2.5 font-medium whitespace-nowrap ${
            isCompared ? 'lg-btn-primary' : 'lg-btn text-[var(--text-secondary)]'
          }`}
        >
          <Scale className="h-3 w-3" aria-hidden="true" />
          <span>{isCompared ? 'Paired' : 'Compare'}</span>
        </button>
      </div>
    </article>
  );
}
