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
      return [...fragrance.topNotes.slice(0, 2), ...fragrance.baseNotes.slice(0, 2)].join(' · ');
    }
    if (fragrance.allNotes.length > 0) {
      return fragrance.allNotes.slice(0, 4).join(' · ');
    }
    if (fragrance.mainAccords.length > 0) {
      return fragrance.mainAccords.slice(0, 3).join(' · ');
    }
    if (scento?.detail.signature_materials?.length) {
      return scento.detail.signature_materials.slice(0, 3).join(' · ');
    }
    return '';
  })();

  const primaryMood = fragrance.mainAccords[0]
    ? `${fragrance.mainAccords[0]}${fragrance.mainAccords[1] ? ` · ${fragrance.mainAccords[1]}` : ''}`
    : scento?.detail.family || null;

  const hasActiveState = isOnShelf || isWishlisted || isCompared;

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(fragrance)}
        className="text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C5A32]"
      >
        <FragranceImageFrame
          name={fragrance.name}
          brandName={fragrance.brandName}
          image={fragrance.image}
          size="card"
          interactiveTilt
          cornerNote={primaryMood}
        />

        <div className="mt-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-[#635D54]">
              {fragrance.brandName}
            </p>
            {fragrance.releaseYear && (
              <span className="shrink-0 font-mono-tabular text-[11px] text-[#8E867B]">
                {fragrance.releaseYear}
              </span>
            )}
          </div>

          <h3 className="mt-1 line-clamp-2 font-display text-[1.22rem] font-semibold leading-[1.2] text-[#1C1A17] transition-colors group-hover:text-[#8C5A32]">
            {fragrance.name}
          </h3>

          {previewNotes && (
            <p className="mt-1.5 line-clamp-1 text-[13px] leading-snug text-[#635D54]">
              {previewNotes}
            </p>
          )}
        </div>
      </button>

      {/* Quiet hover-reveal actions (remain visible when active or on touch screens) */}
      <div
        className={`mt-2.5 flex items-center gap-3 border-t border-[rgba(28,26,23,0.08)] pt-2 text-[11px] transition-opacity duration-200 ${
          hasActiveState
            ? 'opacity-100'
            : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={() => onToggleShelf(fragrance)}
          aria-pressed={isOnShelf}
          className={`inline-flex min-h-[28px] items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5A32] ${
            isOnShelf
              ? 'font-semibold text-[#8C5A32]'
              : 'text-[#635D54] hover:text-[#1C1A17]'
          }`}
        >
          {isOnShelf ? (
            <Check className="h-3 w-3 text-[#8C5A32]" aria-hidden="true" />
          ) : (
            <Plus className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{isOnShelf ? 'On Shelf' : 'Shelf'}</span>
        </button>

        <span className="text-[rgba(28,26,23,0.18)]" aria-hidden="true">
          ·
        </span>

        <button
          type="button"
          onClick={() => onToggleWishlist(fragrance)}
          aria-pressed={isWishlisted}
          className={`inline-flex min-h-[28px] items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5A32] ${
            isWishlisted
              ? 'font-semibold text-[#8C5A32]'
              : 'text-[#635D54] hover:text-[#1C1A17]'
          }`}
        >
          <Bookmark className="h-3 w-3" aria-hidden="true" />
          <span>{isWishlisted ? 'Saved' : 'Save'}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleCompare(fragrance)}
          aria-pressed={isCompared}
          className={`ml-auto inline-flex min-h-[28px] items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5A32] ${
            isCompared
              ? 'font-semibold text-[#8C5A32]'
              : 'text-[#635D54] hover:text-[#1C1A17]'
          }`}
        >
          <Scale className="h-3 w-3" aria-hidden="true" />
          <span>{isCompared ? 'Paired' : 'Compare'}</span>
        </button>
      </div>
    </article>
  );
}
