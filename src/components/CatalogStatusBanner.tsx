import { AlertTriangle, Database, RefreshCw } from 'lucide-react';
import type { CatalogStatus } from '../types/fragrance';

interface CatalogStatusBannerProps {
  status: CatalogStatus | null;
  onRetry: () => void;
  isRefreshing: boolean;
}

export function CatalogStatusBanner({
  status,
  onRetry,
  isRefreshing,
}: CatalogStatusBannerProps) {
  if (!status || status.ready) return null;

  return (
    <section
      role="status"
      aria-live="polite"
      className="lg-panel mb-6 px-4 py-3.5 sm:px-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          {status.status === 'database_unconfigured' || status.status === 'connection_error' ? (
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-black" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-black" aria-hidden="true" />
          )}
          <div className="text-xs">
            <p className="font-mono-tabular font-bold uppercase text-black">
              {status.status === 'database_unconfigured' && 'Catalog Unavailable'}
              {status.status === 'connection_error' && 'Catalog Temporarily Unavailable'}
              {status.status === 'schema_missing' && 'Preparing Catalog'}
              {status.status === 'catalog_empty' && 'Catalog Empty'}
              {status.status === 'incomplete_import' && 'Catalog Updating'}
            </p>
            <p className="mt-0.5 text-[#475569]">
              Please try rechecking in a moment.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={isRefreshing}
          className="lg-btn-primary inline-flex h-9 shrink-0 items-center justify-center gap-1.5 px-3.5 text-xs whitespace-nowrap disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Recheck</span>
        </button>
      </div>
    </section>
  );
}
