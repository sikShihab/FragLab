import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ARCHIVE_PAGE_SIZE_OPTIONS } from '../hooks/useCatalogController';

interface PaginationBarProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
  pageSizeOptions?: readonly number[];
}

export function PaginationBar({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = ARCHIVE_PAGE_SIZE_OPTIONS,
}: PaginationBarProps) {
  if (total === 0) return null;

  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(total, page * pageSize);

  const windowPages: (number | 'ellipsis')[] = [];
  for (let p = 1; p <= totalPages; p += 1) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) {
      windowPages.push(p);
    } else if (windowPages[windowPages.length - 1] !== 'ellipsis') {
      windowPages.push('ellipsis');
    }
  }

  return (
    <nav
      aria-label="Catalog pagination"
      className="mt-10 flex flex-col items-center justify-between gap-4 border-t-4 border-black pt-6 sm:flex-row"
    >
      <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[var(--text-secondary)] sm:justify-start">
        <p>
          Showing{' '}
          <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
            {startItem.toLocaleString()}–{endItem.toLocaleString()}
          </span>{' '}
          of{' '}
          <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
            {total.toLocaleString()}
          </span>{' '}
          fragrances
        </p>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <label htmlFor="pagination-page-size-select" className="sr-only">
              Results per page
            </label>
            <select
              id="pagination-page-size-select"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number.parseInt(e.target.value, 10))}
              className="lg-input h-10 px-2.5 font-mono-tabular text-xs font-bold sm:h-9"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-2 sm:gap-1.5">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
            className="lg-btn inline-flex h-11 items-center gap-1 px-4 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:h-9 sm:px-3.5"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <div className="hidden items-center gap-1 sm:flex">
            {windowPages.map((entry, idx) =>
              entry === 'ellipsis' ? (
                <span key={`e-${idx}`} className="px-2 text-xs text-[var(--text-muted)]">
                  …
                </span>
              ) : (
                <button
                  key={entry}
                  type="button"
                  onClick={() => onPageChange(entry)}
                  aria-current={entry === page ? 'page' : undefined}
                  className={`h-9 min-w-[36px] px-3 font-mono-tabular text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                    entry === page
                      ? 'lg-btn-primary'
                      : 'lg-btn text-[var(--text-secondary)]'
                  }`}
                >
                  {entry.toLocaleString()}
                </button>
              )
            )}
          </div>

          <span className="px-2 font-mono-tabular text-xs font-bold text-[var(--text-secondary)] sm:hidden">
            {page} / {totalPages}
          </span>

          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Next page"
            className="lg-btn inline-flex h-11 items-center gap-1 px-4 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:h-9 sm:px-3.5"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  );
}
