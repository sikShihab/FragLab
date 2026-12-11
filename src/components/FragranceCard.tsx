import { Bookmark, Check, Plus } from 'lucide-react';
import type { Fragrance, ScentoPortrait } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';
import { CompareBottlesIcon } from './icons/FragranceIcons';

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
  priority?: boolean;
  compact?: boolean;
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
  priority = false,
  compact = false,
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

  const perfumerList =
    fragrance.perfumers.length > 0
      ? fragrance.perfumers
      : scento?.detail.perfumer
      ? [scento.detail.perfumer]
      : [];
  const perfumerLine =
    perfumerList.length > 0
      ? `By ${perfumerList.slice(0, 2).join(', ')}${perfumerList.length > 2 ? ` +${perfumerList.length - 2}` : ''}`
      : null;

  const labelVisibilityClass = compact ? 'hidden min-[440px]:inline' : 'inline';

  return (
    <article
      className={`group flex h-full min-w-0 flex-col justify-between rounded-[6px] border-2 border-black bg-white text-black shadow-[4px_4px_0_0_#000] transition-transform hover:-translate-y-1 sm:rounded-[8px] sm:border-4 sm:shadow-[6px_6px_0_0_#000] ${
        compact ? 'p-1.5 sm:p-2.5' : 'p-2 sm:p-2.5'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(fragrance)}
        className="min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black"
      >
        <FragranceImageFrame
          name={fragrance.name}
          brandName={fragrance.brandName}
          image={fragrance.image}
          size="card"
          interactiveTilt
          priority={priority}
          cornerNote={primaryMood}
        />

        <div className="mt-2 sm:mt-2.5">
          <div className="flex items-baseline justify-between gap-1.5">
            <p className="min-w-0 truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.06em] text-[#475569] sm:text-[11px]">
              {fragrance.brandName}
            </p>
            {fragrance.releaseYear && (
              <span className="shrink-0 font-mono-tabular text-[10px] font-normal text-[#475569] sm:text-[11px]">
                {fragrance.releaseYear}
              </span>
            )}
          </div>

          <h3
            className={`mt-1 line-clamp-2 break-words font-display uppercase leading-[0.98] text-black group-hover:underline ${
              compact ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'
            }`}
          >
            {fragrance.name}
          </h3>

          {perfumerLine && (
            <p className="mt-0.5 line-clamp-1 font-mono-tabular text-[10px] font-normal text-[#475569]">
              {perfumerLine}
            </p>
          )}

          {previewNotes && (
            <p className="mt-1 line-clamp-1 text-[11px] font-normal text-[#334155] sm:mt-1.5 sm:text-xs">
              {previewNotes}
            </p>
          )}

          {lineageLine && (
            <p className="mt-1.5 inline-block max-w-full truncate rounded-[4px] border-2 border-black bg-[#CCFF00] px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase text-black sm:px-2 sm:text-[10px]">
              {lineageLine}
            </p>
          )}
        </div>
      </button>

      <div className="mt-2.5 grid grid-cols-3 gap-1 border-t-2 border-black pt-1.5 sm:pt-2">
        <button
          type="button"
          onClick={() => onToggleShelf(fragrance)}
          aria-pressed={isOnShelf}
          aria-label={isOnShelf ? `Remove ${fragrance.name} from Shelf` : `Add ${fragrance.name} to Shelf`}
          title={isOnShelf ? 'On Shelf' : 'Add to Shelf'}
          className={`inline-flex min-h-[30px] flex-col items-center justify-center gap-0.5 rounded-[4px] border-2 border-black px-1 py-0.5 font-mono-tabular text-[8px] font-semibold uppercase leading-none tracking-tight sm:min-h-[36px] sm:py-1 sm:text-[9px] ${
            isOnShelf
              ? 'bg-[#CCFF00] text-black'
              : 'bg-white text-black shadow-[2px_2px_0_0_#000] hover:bg-[#CCFF00]'
          }`}
        >
          {isOnShelf ? (
            <Check className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          ) : (
            <Plus className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          )}
          <span className={labelVisibilityClass}>{isOnShelf ? 'Owned' : 'Shelf'}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlist(fragrance)}
          aria-pressed={isWishlisted}
          aria-label={
            isWishlisted
              ? `Remove ${fragrance.name} from Next Buy list`
              : `Add ${fragrance.name} to Next Buy list`
          }
          title={isWishlisted ? 'Remove from Next Buy list' : 'Add to Next Buy list'}
          className={`inline-flex min-h-[30px] flex-col items-center justify-center gap-0.5 rounded-[4px] border-2 border-black px-1 py-0.5 font-mono-tabular text-[8px] font-semibold uppercase leading-none tracking-tight sm:min-h-[36px] sm:py-1 sm:text-[9px] ${
            isWishlisted
              ? 'bg-[#CCFF00] text-black'
              : 'bg-white text-black shadow-[2px_2px_0_0_#000] hover:bg-[#CCFF00]'
          }`}
        >
          <Bookmark className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          <span className={labelVisibilityClass}>{isWishlisted ? 'Queued' : 'Buy'}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleCompare(fragrance)}
          aria-pressed={isCompared}
          aria-label={
            isCompared ? `Remove ${fragrance.name} from Compare` : `Add ${fragrance.name} to Compare`
          }
          title={isCompared ? 'Remove from Compare' : 'Compare fragrance'}
          className={`inline-flex min-h-[30px] flex-col items-center justify-center gap-0.5 rounded-[4px] border-2 border-black px-1 py-0.5 font-mono-tabular text-[8px] font-semibold uppercase leading-none tracking-tight sm:min-h-[36px] sm:py-1 sm:text-[9px] ${
            isCompared
              ? 'bg-black text-[#CCFF00]'
              : 'bg-white text-black shadow-[2px_2px_0_0_#000] hover:bg-[#CCFF00]'
          }`}
        >
          <CompareBottlesIcon className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
          <span className={labelVisibilityClass}>{isCompared ? 'Paired' : 'Compare'}</span>
        </button>
      </div>
    </article>
  );
}
