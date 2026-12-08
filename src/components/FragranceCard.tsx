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
    if (cls?.tier === 'dupe') return 'Inspired';
    return null;
  })();

  return (
    <article className="group flex flex-col justify-between rounded-[8px] border-4 border-black bg-white p-3 text-black shadow-[8px_8px_0_0_#000] transition-transform hover:-translate-y-1">
      <button
        type="button"
        onClick={() => onSelect(fragrance)}
        className="text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black"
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
            <p className="truncate font-mono-tabular text-[11px] font-bold uppercase tracking-[0.1em] text-[#475569]">
              {fragrance.brandName}
            </p>
            {fragrance.releaseYear && (
              <span className="shrink-0 font-mono-tabular text-[11px] font-bold text-[#475569]">
                {fragrance.releaseYear}
              </span>
            )}
          </div>

          <h3 className="mt-1 line-clamp-2 font-display text-2xl uppercase leading-[0.96] text-black group-hover:underline">
            {fragrance.name}
          </h3>

          {previewNotes && (
            <p className="mt-2 line-clamp-1 text-xs font-medium text-[#475569]">
              {previewNotes}
            </p>
          )}

          {lineageLine && (
            <p className="mt-2 inline-block rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-black">
              {lineageLine}
            </p>
          )}
        </div>
      </button>

      <div className="mt-3 flex items-center gap-1.5 border-t-2 border-black pt-2.5 text-[11px]">
        <button
          type="button"
          onClick={() => onToggleShelf(fragrance)}
          aria-pressed={isOnShelf}
          className={`inline-flex min-h-[30px] items-center gap-1 rounded-[4px] border-2 border-black px-2 font-mono-tabular text-[10px] font-bold uppercase whitespace-nowrap ${
            isOnShelf
              ? 'bg-[#CCFF00] text-black'
              : 'bg-white text-black shadow-[2px_2px_0_0_#000] hover:bg-[#CCFF00]'
          }`}
        >
          {isOnShelf ? (
            <Check className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Plus className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{isOnShelf ? 'Owned' : 'Shelf'}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlist(fragrance)}
          aria-pressed={isWishlisted}
          className={`inline-flex min-h-[30px] items-center gap-1 rounded-[4px] border-2 border-black px-2 font-mono-tabular text-[10px] font-bold uppercase whitespace-nowrap ${
            isWishlisted
              ? 'bg-[#CCFF00] text-black'
              : 'bg-white text-black shadow-[2px_2px_0_0_#000] hover:bg-[#CCFF00]'
          }`}
        >
          <Bookmark className="h-3 w-3" aria-hidden="true" />
          <span>{isWishlisted ? 'Saved' : 'Save'}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleCompare(fragrance)}
          aria-pressed={isCompared}
          className={`ml-auto inline-flex min-h-[30px] items-center gap-1 rounded-[4px] border-2 border-black px-2 font-mono-tabular text-[10px] font-bold uppercase whitespace-nowrap ${
            isCompared
              ? 'bg-black text-[#CCFF00]'
              : 'bg-white text-black shadow-[2px_2px_0_0_#000] hover:bg-[#CCFF00]'
          }`}
        >
          <Scale className="h-3 w-3" aria-hidden="true" />
          <span>{isCompared ? 'Paired' : 'Compare'}</span>
        </button>
      </div>
    </article>
  );
}
