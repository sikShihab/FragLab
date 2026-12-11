import { RotateCcw, X } from 'lucide-react';
import type { CatalogQueryFilters } from '../../types/fragrance';

interface ActiveFilterBarProps {
  filters: CatalogQueryFilters;
  activeNotes: string[];
  onChange: (patch: Partial<CatalogQueryFilters>) => void;
  onRemoveNote: (note: string) => void;
  onReset: () => void;
}

export function ActiveFilterBar({
  filters,
  activeNotes,
  onChange,
  onRemoveNote,
  onReset,
}: ActiveFilterBarProps) {
  return (
    <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
      <span className="mr-1 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
        Active
      </span>

      {filters.category !== 'all' && (
        <button
          type="button"
          onClick={() => onChange({ category: 'all', page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 capitalize text-[var(--text-primary)]"
        >
          <span>{filters.category === 'og' ? 'OGs' : filters.category}</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      {filters.q && (
        <button
          type="button"
          onClick={() => onChange({ q: '', page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
        >
          <span>“{filters.q}”</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      {filters.gender !== 'all' && (
        <button
          type="button"
          onClick={() => onChange({ gender: 'all', page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 capitalize text-[var(--text-primary)]"
        >
          <span>{filters.gender}</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      {filters.brand && (
        <button
          type="button"
          onClick={() => onChange({ brand: '', page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
        >
          <span>House: {filters.brand}</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      {filters.perfumer && (
        <button
          type="button"
          onClick={() => onChange({ perfumer: '', page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
        >
          <span>Nose: {filters.perfumer}</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      {filters.country && (
        <button
          type="button"
          onClick={() => onChange({ country: '', page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
        >
          <span>{filters.country}</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      {filters.accord && (
        <button
          type="button"
          onClick={() => onChange({ accord: '', page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 capitalize text-[var(--text-primary)]"
        >
          <span>Family: {filters.accord}</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      {activeNotes.map((noteName) => (
        <button
          key={`all-${noteName}`}
          type="button"
          onClick={() => onRemoveNote(noteName)}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
        >
          <span>Note: {noteName}</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      ))}

      {(filters.topNotes || []).map((noteName) => (
        <button
          key={`top-${noteName}`}
          type="button"
          onClick={() =>
            onChange({
              topNotes: (filters.topNotes || []).filter((n) => n !== noteName),
              page: 1,
            })
          }
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
        >
          <span>Top: {noteName}</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      ))}

      {(filters.middleNotes || []).map((noteName) => (
        <button
          key={`heart-${noteName}`}
          type="button"
          onClick={() =>
            onChange({
              middleNotes: (filters.middleNotes || []).filter((n) => n !== noteName),
              page: 1,
            })
          }
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
        >
          <span>Heart: {noteName}</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      ))}

      {(filters.baseNotes || []).map((noteName) => (
        <button
          key={`base-${noteName}`}
          type="button"
          onClick={() =>
            onChange({
              baseNotes: (filters.baseNotes || []).filter((n) => n !== noteName),
              page: 1,
            })
          }
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
        >
          <span>Base: {noteName}</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      ))}

      {filters.minVotes && (
        <button
          type="button"
          onClick={() => onChange({ minVotes: '', page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 font-mono-tabular text-[var(--text-primary)]"
        >
          <span>{Number(filters.minVotes).toLocaleString()}+ votes</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      {filters.minRating && (
        <button
          type="button"
          onClick={() => onChange({ minRating: '', page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 font-mono-tabular text-[var(--text-primary)]"
        >
          <span>{filters.minRating}+ rating</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      {(filters.yearMin || filters.yearMax) && (
        <button
          type="button"
          onClick={() => onChange({ yearMin: '', yearMax: '', page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 font-mono-tabular text-[var(--text-primary)]"
        >
          <span>
            {filters.yearMin || '…'}–{filters.yearMax || '…'}
          </span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      {filters.hasImage && (
        <button
          type="button"
          onClick={() => onChange({ hasImage: false, page: 1 })}
          className="lg-pill lg-pill-idle inline-flex items-center gap-1.5 px-3 py-1 text-[var(--text-primary)]"
        >
          <span>With imagery</span>
          <X className="h-3 w-3 text-black" aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        onClick={onReset}
        className="lg-btn ml-auto inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-[var(--text-secondary)]"
      >
        <RotateCcw className="h-3 w-3" aria-hidden="true" />
        <span>Clear all</span>
      </button>
    </div>
  );
}
