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
      className="mb-6 rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#EFECE4] px-4 py-3.5 sm:px-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          {status.status === 'database_unconfigured' || status.status === 'connection_error' ? (
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#8C5A32]" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8C5A32]" aria-hidden="true" />
          )}
          <div className="text-xs">
            <p className="font-semibold text-[#1C1A17]">
              {status.status === 'database_unconfigured' && 'Catalog Database Not Configured'}
              {status.status === 'connection_error' && 'Database Connection Unavailable'}
              {status.status === 'schema_missing' && 'Catalog Schema Pending Migration'}
              {status.status === 'catalog_empty' && 'Catalog Ready for Import'}
              {status.status === 'incomplete_import' && 'Catalog Import Incomplete'}
            </p>
            <p className="mt-0.5 text-[#635D54]">{status.message}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={isRefreshing}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] px-3 text-xs font-medium text-[#1C1A17] whitespace-nowrap transition-colors hover:border-[#8C5A32] hover:text-[#8C5A32] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Recheck</span>
        </button>
      </div>
    </section>
  );
}
