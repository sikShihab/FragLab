import { ArrowRight, Bookmark, Scale, Trash2, User } from 'lucide-react';
import type { AuthUser, Fragrance, WishlistEntry } from '../types/fragrance';
import { FragranceImageFrame } from './FragranceImageFrame';

interface WishlistViewProps {
  entries: WishlistEntry[];
  authUser?: AuthUser | null;
  onOpenAuth?: () => void;
  onOpenAccount?: () => void;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onUpdateNote: (id: string, note: string) => void;
  onMoveToShelf: (fragrance: Fragrance) => void;
  onRemove: (fragrance: Fragrance) => void;
  onToggleCompare: (fragrance: Fragrance) => void;
  isCompared: (id: string) => boolean;
  onBrowseCatalog: () => void;
  embedded?: boolean;
}

export function WishlistView({
  entries,
  authUser = null,
  onOpenAuth,
  onOpenAccount,
  onSelectFragrance,
  onUpdateNote,
  onMoveToShelf,
  onRemove,
  onToggleCompare,
  isCompared,
  onBrowseCatalog,
  embedded = false,
}: WishlistViewProps) {
  return (
    <section aria-labelledby={embedded ? undefined : 'wishlist-heading'} className="text-[#1C1A17]">
      {!embedded && (
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[rgba(28,26,23,0.12)] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C5A32]">
              Sampling Archive
            </p>
            <h1
              id="wishlist-heading"
              className="mt-1.5 font-display text-4xl font-semibold text-[#1C1A17] sm:text-5xl"
            >
              Sampling Wishlist
            </h1>
            <p className="mt-2 max-w-[60ch] text-sm text-[#635D54]">
              Fragrances saved for future decants, skin testing, or bottle acquisition.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <p className="font-mono-tabular text-xs font-medium text-[#8C5A32]">
              {entries.length} {entries.length === 1 ? 'entry' : 'entries'} saved
            </p>
            {!authUser && onOpenAuth ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#8C5A32] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#8C5A32] hover:bg-[#8C5A32] hover:text-[#FAF8F5]"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In to Sync</span>
              </button>
            ) : authUser && onOpenAccount ? (
              <button
                type="button"
                onClick={onOpenAccount}
                className="text-xs font-semibold text-[#8C5A32] hover:underline"
              >
                Account Synced
              </button>
            ) : null}
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="border-y border-[rgba(28,26,23,0.12)] py-14 text-center">
          <Bookmark className="mx-auto h-7 w-7 text-[#8C5A32]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[#1C1A17]">
            Your sampling wishlist is empty
          </h2>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-[#635D54]">
            Browse the Archive or use the Scent Finder to save creations you want to sample next.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-[2px] bg-[#8C5A32] px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF8F5] transition-colors hover:bg-[#734826]"
          >
            <span>Explore Archive</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
          {entries.map(({ fragrance, note }) => (
            <article
              key={fragrance.id}
              className="flex flex-col gap-5 border-t border-[rgba(28,26,23,0.12)] pt-5 sm:flex-row"
            >
              <button
                type="button"
                onClick={() => onSelectFragrance(fragrance)}
                className="w-28 shrink-0 self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C5A32]"
              >
                <FragranceImageFrame
                  name={fragrance.name}
                  brandName={fragrance.brandName}
                  image={fragrance.image}
                  size="card"
                  interactiveTilt
                />
              </button>

              <div className="flex flex-1 flex-col justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8C5A32]">
                    {fragrance.brandName}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectFragrance(fragrance)}
                    className="mt-0.5 text-left font-display text-2xl font-semibold text-[#1C1A17] transition-colors hover:text-[#8C5A32]"
                  >
                    {fragrance.name}
                  </button>
                  <p className="mt-1 font-mono-tabular text-xs text-[#635D54]">
                    {[
                      fragrance.releaseYear,
                      fragrance.gender,
                      fragrance.mainAccords.slice(0, 3).join(', '),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>

                  <label className="mt-3 block">
                    <span className="sr-only">Sampling note for {fragrance.name}</span>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => onUpdateNote(fragrance.id, e.target.value)}
                      placeholder="Add a sampling note or blotter reminder..."
                      className="h-9 w-full border-b border-[rgba(28,26,23,0.18)] bg-transparent px-1 text-xs text-[#1C1A17] placeholder:text-[#8E867B] focus:border-[#8C5A32] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3 pt-2 text-xs">
                  <button
                    type="button"
                    onClick={() => onMoveToShelf(fragrance)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] bg-[#8C5A32] px-3.5 text-xs font-semibold text-[#FAF8F5] transition-colors hover:bg-[#734826]"
                  >
                    Move to Shelf
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCompare(fragrance)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border px-3 text-xs font-medium transition-colors ${
                      isCompared(fragrance.id)
                        ? 'border-[#8C5A32] bg-[#EFECE4] text-[#8C5A32]'
                        : 'border-[rgba(28,26,23,0.18)] bg-[#FAF8F5] text-[#635D54] hover:border-[#8C5A32] hover:text-[#1C1A17]'
                    }`}
                  >
                    <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isCompared(fragrance.id) ? 'Compared' : 'Compare'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(fragrance)}
                    aria-label={`Remove ${fragrance.name} from wishlist`}
                    className="ml-auto inline-flex min-h-[34px] items-center gap-1 text-xs text-[#8E867B] transition-colors hover:text-[#1C1A17]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
