import {
  ArrowLeft,
  ArrowRight,
  Check,
  GripVertical,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { Fragrance, ShelfEntry } from '../../types/fragrance';
import { FragranceImageFrame } from '../FragranceImageFrame';

interface ShelfGalleryGridProps {
  shelves: Array<[string, ShelfEntry[]]>;
  allowCustomReorder: boolean;
  onSelectFragrance: (fragrance: Fragrance) => void;
  onRenameShelfTier: (fromName: string, toName: string) => void;
  onReorderShelf: (fromId: string, toId: string) => void;
  onMoveRelative: (id: string, delta: -1 | 1) => void;
  onLogWear: (id: string) => void;
}

export function ShelfGalleryGrid({
  shelves,
  allowCustomReorder,
  onSelectFragrance,
  onRenameShelfTier,
  onReorderShelf,
  onMoveRelative,
  onLogWear,
}: ShelfGalleryGridProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [editingShelf, setEditingShelf] = useState<string | null>(null);
  const [shelfDraft, setShelfDraft] = useState('');

  return (
    <div className="space-y-8 sm:space-y-12">
      {shelves.map(([shelfTitle, shelfItems]) => {
        const isRenaming = editingShelf === shelfTitle;
        return (
          <div key={shelfTitle}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#2E2E2E] pb-3 sm:mb-6 sm:pb-3.5">
              {isRenaming ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onRenameShelfTier(shelfTitle, shelfDraft);
                    setEditingShelf(null);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    autoFocus
                    value={shelfDraft}
                    onChange={(e) => setShelfDraft(e.target.value)}
                    aria-label="Custom shelf name"
                    className="lg-input h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
                  />
                  <button
                    type="submit"
                    aria-label="Save shelf name"
                    className="lg-btn-primary inline-flex h-8 w-8 items-center justify-center sm:h-9 sm:w-9"
                  >
                    <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancel rename"
                    onClick={() => setEditingShelf(null)}
                    className="lg-btn inline-flex h-8 w-8 items-center justify-center text-black sm:h-9 sm:w-9"
                  >
                    <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-xl font-normal text-white sm:text-2xl">
                    {shelfTitle}
                  </h2>
                  <button
                    type="button"
                    aria-label={`Rename ${shelfTitle}`}
                    onClick={() => {
                      setEditingShelf(shelfTitle);
                      setShelfDraft(shelfTitle);
                    }}
                    className="lg-btn inline-flex h-7 w-7 shrink-0 items-center justify-center text-black sm:h-8 sm:w-8"
                  >
                    <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <span className="font-mono-tabular text-xs font-normal text-[#A1A1AA]">
                {shelfItems.length} {shelfItems.length === 1 ? 'bottle' : 'bottles'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
              {shelfItems.map((entry) => (
                <article
                  key={entry.fragrance.id}
                  draggable={allowCustomReorder}
                  onDragStart={() => setDraggedId(entry.fragrance.id)}
                  onDragOver={(e) => {
                    if (allowCustomReorder) e.preventDefault();
                  }}
                  onDrop={() => {
                    if (allowCustomReorder && draggedId) {
                      onReorderShelf(draggedId, entry.fragrance.id);
                      setDraggedId(null);
                    }
                  }}
                  className="group flex h-full min-w-0 flex-col justify-between rounded-[6px] border-2 border-black bg-white p-2 text-black shadow-[3px_3px_0_0_#000] transition-transform hover:-translate-y-0.5 sm:rounded-[8px] sm:border-4 sm:p-2.5 sm:shadow-[6px_6px_0_0_#000]"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectFragrance(entry.fragrance)}
                      aria-label={`Inspect ${entry.fragrance.name} by ${entry.fragrance.brandName}`}
                      className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black"
                    >
                      <FragranceImageFrame
                        name={entry.fragrance.name}
                        brandName={entry.fragrance.brandName}
                        image={entry.fragrance.image}
                        size="card"
                        interactiveTilt
                      />
                      <p className="mt-2 truncate font-mono-tabular text-[10px] font-medium uppercase tracking-[0.08em] text-[#475569] sm:mt-2.5 sm:text-[11px]">
                        {entry.fragrance.brandName}
                      </p>
                      <p className="mt-0.5 line-clamp-2 font-display text-base font-normal leading-tight text-black group-hover:underline sm:text-lg">
                        {entry.fragrance.name}
                      </p>
                    </button>

                    <p className="mt-1 truncate font-mono-tabular text-[10px] font-normal text-[#475569] sm:text-[11px]">
                      {entry.format}
                      {entry.batchCode ? ` · #${entry.batchCode}` : ''}
                      {entry.personalRating ? ` · ${entry.personalRating}/5 ★` : ''}
                      {entry.wearCount ? ` · ${entry.wearCount} wears` : ''}
                    </p>
                    {(entry.wearNotes || entry.occasion) && (
                      <p className="mt-0.5 truncate text-[11px] italic font-normal text-[#64748B] sm:text-xs">
                        {entry.wearNotes || entry.occasion}
                      </p>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center gap-1.5 border-t-2 border-black pt-2">
                    {allowCustomReorder && (
                      <>
                        <button
                          type="button"
                          onClick={() => onMoveRelative(entry.fragrance.id, -1)}
                          aria-label={`Move ${entry.fragrance.name} left`}
                          className="lg-btn inline-flex h-7 w-7 shrink-0 items-center justify-center text-black sm:h-8 sm:w-8"
                        >
                          <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveRelative(entry.fragrance.id, 1)}
                          aria-label={`Move ${entry.fragrance.name} right`}
                          className="lg-btn inline-flex h-7 w-7 shrink-0 items-center justify-center text-black sm:h-8 sm:w-8"
                        >
                          <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onLogWear(entry.fragrance.id)}
                      className="lg-btn inline-flex h-7 flex-1 items-center justify-center gap-1 px-2 text-[10px] font-medium text-black sm:h-8 sm:flex-initial sm:px-3 sm:text-[11px]"
                    >
                      <Plus className="h-3 w-3 shrink-0 text-black" />
                      <span>Wear</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {allowCustomReorder && (
              <p className="mt-4 flex items-center gap-1.5 text-[11px] font-normal text-[#A1A1AA]">
                <GripVertical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Drag bottles or use arrow buttons to arrange shelf order; open Ledger &amp; Notes to edit formats, ratings, or wear notes.
                </span>
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
