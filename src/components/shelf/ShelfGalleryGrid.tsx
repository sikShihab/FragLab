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
    <div className="space-y-12">
      {shelves.map(([shelfTitle, shelfItems]) => {
        const isRenaming = editingShelf === shelfTitle;
        return (
          <div key={shelfTitle}>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5">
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
                    className="lg-input h-9 px-3 text-sm"
                  />
                  <button
                    type="submit"
                    aria-label="Save shelf name"
                    className="lg-btn-primary inline-flex h-9 w-9 items-center justify-center"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancel rename"
                    onClick={() => setEditingShelf(null)}
                    className="lg-btn inline-flex h-9 w-9 items-center justify-center text-[var(--text-secondary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                    {shelfTitle}
                  </h2>
                  <button
                    type="button"
                    aria-label={`Rename ${shelfTitle}`}
                    onClick={() => {
                      setEditingShelf(shelfTitle);
                      setShelfDraft(shelfTitle);
                    }}
                    className="lg-btn inline-flex h-7 w-7 items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                {shelfItems.length} {shelfItems.length === 1 ? 'bottle' : 'bottles'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-8">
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
                  className="group flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onSelectFragrance(entry.fragrance)}
                    aria-label={`Inspect ${entry.fragrance.name} by ${entry.fragrance.brandName}`}
                    className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
                  >
                    <FragranceImageFrame
                      name={entry.fragrance.name}
                      brandName={entry.fragrance.brandName}
                      image={entry.fragrance.image}
                      size="card"
                      interactiveTilt
                    />
                    <p className="mt-3 truncate text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                      {entry.fragrance.brandName}
                    </p>
                    <p className="mt-0.5 truncate font-display text-lg font-semibold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-primary)]">
                      {entry.fragrance.name}
                    </p>
                  </button>

                  <p className="mt-1 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {entry.format}
                    {entry.batchCode ? ` · #${entry.batchCode}` : ''}
                    {entry.personalRating ? ` · ${entry.personalRating}/5 ★` : ''}
                    {entry.wearCount ? ` · ${entry.wearCount} wears` : ''}
                  </p>
                  {(entry.wearNotes || entry.occasion) && (
                    <p className="mt-1 truncate text-xs italic text-[var(--text-secondary)]">
                      {entry.wearNotes || entry.occasion}
                    </p>
                  )}

                  <div className="mt-2.5 flex items-center gap-1.5 border-t border-[var(--border-hairline)] pt-2.5">
                    {allowCustomReorder && (
                      <>
                        <button
                          type="button"
                          onClick={() => onMoveRelative(entry.fragrance.id, -1)}
                          aria-label={`Move ${entry.fragrance.name} left`}
                          className="lg-btn inline-flex h-7 w-7 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <ArrowLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveRelative(entry.fragrance.id, 1)}
                          aria-label={`Move ${entry.fragrance.name} right`}
                          className="lg-btn inline-flex h-7 w-7 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onLogWear(entry.fragrance.id)}
                      className="lg-btn inline-flex h-7 items-center gap-1 px-3 text-[11px] font-medium"
                    >
                      <Plus className="h-3 w-3 text-[var(--accent-primary)]" />
                      <span>Log Wear</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {allowCustomReorder && (
              <p className="mt-5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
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
