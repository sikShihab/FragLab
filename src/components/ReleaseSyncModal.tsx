import { RefreshCw, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchReleaseSyncStatus, triggerReleaseSync } from '../lib/api';
import type { ReleaseSyncResult, ReleaseSyncStatus } from '../types/fragrance';

interface ReleaseSyncModalProps {
  open: boolean;
  onClose: () => void;
  onSynced: (queryHint?: string) => void;
}

export function ReleaseSyncModal({ open, onClose, onSynced }: ReleaseSyncModalProps) {
  const [status, setStatus] = useState<ReleaseSyncStatus | null>(null);
  const [queryInput, setQueryInput] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<ReleaseSyncResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const controller = new AbortController();
    fetchReleaseSyncStatus(controller.signal)
      .then((res) => {
        setStatus(res);
        if (res.lastResult) setLastRun(res.lastResult);
      })
      .catch(() => {});

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      controller.abort();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleRunAutoSync = async () => {
    setSyncing(true);
    setError(null);
    try {
      const res = await triggerReleaseSync({ mode: 'auto' });
      setLastRun(res.result);
      setStatus(res.status);
      onSynced();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sync new releases.');
    } finally {
      setSyncing(false);
    }
  };

  const handleQuerySync = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = queryInput.trim();
    if (!q) return;
    setSyncing(true);
    setError(null);
    try {
      const res = await triggerReleaseSync({ mode: 'query', query: q });
      setLastRun(res.result);
      setStatus(res.status);
      onSynced(q);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to discover that release.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="release-sync-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1A17]/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#FAF8F5] p-6 text-[#1C1A17] sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close release sync dialog"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] text-[#635D54] transition-colors hover:border-[#8C5A32] hover:text-[#1C1A17]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#8C5A32]">
          Archive Synchronization
        </p>
        <h2
          id="release-sync-title"
          className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#1C1A17]"
        >
          New Releases &amp; Catalog Updates
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#635D54]">
          FragranceLab periodically checks official launch feeds and olfactory journals every{' '}
          <span className="font-mono-tabular font-semibold text-[#1C1A17]">
            {status?.intervalHours ?? 12} hours
          </span>
          .
        </p>

        {status && (
          <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-[rgba(28,26,23,0.12)] bg-[#EFECE4] px-4 py-3 text-xs">
            <div>
              <dt className="text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
                2025–2026 Releases
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-base font-semibold text-[#1C1A17]">
                {status.recent2025PlusCount.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[0.14em] text-[#8E867B]">
                Last Checked
              </dt>
              <dd className="mt-0.5 truncate font-mono-tabular text-xs font-medium text-[#1C1A17]">
                {status.lastSyncAt
                  ? new Date(status.lastSyncAt).toLocaleString()
                  : 'Scheduled automatically'}
              </dd>
            </div>
          </dl>
        )}

        <div className="mt-5 flex flex-col gap-3">
          <button
            type="button"
            disabled={syncing}
            onClick={handleRunAutoSync}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[2px] bg-[#8C5A32] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF8F5] transition-colors hover:bg-[#734826] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{syncing ? 'Checking release feeds…' : 'Check for New Releases Now'}</span>
          </button>

          <form onSubmit={handleQuerySync} className="border-t border-[rgba(28,26,23,0.12)] pt-4">
            <label htmlFor="specific-release-sync" className="block text-xs font-medium text-[#635D54]">
              Pull a specific missing house or fragrance
            </label>
            <div className="mt-1.5 flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E867B]"
                  aria-hidden="true"
                />
                <input
                  id="specific-release-sync"
                  type="text"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder="e.g. Vulcan Feu, Khadlaj, Amouage Decision..."
                  className="h-10 w-full rounded-[2px] border border-[rgba(28,26,23,0.14)] bg-[#F7F4EF] pl-8 pr-3 text-xs text-[#1C1A17] placeholder:text-[#8E867B] focus:border-[#8C5A32] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={syncing || !queryInput.trim()}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[2px] border border-[rgba(28,26,23,0.16)] bg-[#F7F4EF] px-3.5 text-xs font-semibold text-[#1C1A17] transition-colors hover:border-[#8C5A32] hover:text-[#8C5A32] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#8C5A32]" aria-hidden="true" />
                <span>Find &amp; Add</span>
              </button>
            </div>
          </form>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-[2px] border border-[#8E3A2B]/30 bg-[#F7ECE8] px-3.5 py-2.5 text-xs text-[#8E3A2B]">
            {error}
          </div>
        )}

        {lastRun && (
          <div className="mt-4 border-t border-[rgba(28,26,23,0.12)] pt-3.5 text-xs">
            <p className="font-medium text-[#1C1A17]">
              Sync summary:{' '}
              <span className="font-mono-tabular text-[#8C5A32]">
                +{lastRun.imported} new
              </span>
              ,{' '}
              <span className="font-mono-tabular">{lastRun.enriched} enriched</span>,{' '}
              <span className="font-mono-tabular">{lastRun.imagesAdded} images added</span>.
            </p>
            {lastRun.addedSamples.length > 0 && (
              <ul className="mt-2 space-y-1 text-[11px] text-[#635D54]">
                {lastRun.addedSamples.slice(0, 6).map((s) => (
                  <li key={`${s.brandName}-${s.name}`} className="truncate">
                    · <span className="font-medium text-[#1C1A17]">{s.name}</span> — {s.brandName}
                    {s.releaseYear ? ` (${s.releaseYear})` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
