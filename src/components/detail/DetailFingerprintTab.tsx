import { ShieldCheck } from 'lucide-react';
import type { Fragrance, ScentoPortrait } from '../../types/fragrance';
import { FragranceFingerprint } from '../FragranceFingerprint';

export interface WardrobeContext {
  hasCabinet: boolean;
  wishlistCount: number;
  sharedWithShelf: string[];
  sharedAccords: string[];
  noveltyRatio: number | null;
  confidenceLabel: string;
}

interface DetailFingerprintTabProps {
  detail: Fragrance;
  scentoPortrait: ScentoPortrait | null;
  wardrobeContext: WardrobeContext | null;
}

export function DetailFingerprintTab({
  detail,
  scentoPortrait,
  wardrobeContext,
}: DetailFingerprintTabProps) {
  return (
    <div className="mt-5 space-y-5">
      <FragranceFingerprint
        fragrance={detail}
        scento={scentoPortrait}
        accentHex="#8C5A32"
        tone="light"
      />

      {wardrobeContext && (
        <div className="border-b border-[var(--border-hairline)] pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">
              <ShieldCheck
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>Skin &amp; Shelf Fit</span>
            </h3>
            <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              {wardrobeContext.confidenceLabel}
            </span>
          </div>

          <div className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {wardrobeContext.hasCabinet ? (
              <>
                <p>
                  {wardrobeContext.sharedWithShelf.length > 0 ? (
                    <>
                      Shares{' '}
                      <span className="font-medium text-[var(--text-primary)]">
                        {wardrobeContext.sharedWithShelf.join(', ')}
                      </span>{' '}
                      with bottles already on your shelf
                      {wardrobeContext.noveltyRatio !== null
                        ? ` (${wardrobeContext.noveltyRatio}% distinct note contrast).`
                        : '.'}
                    </>
                  ) : (
                    <>
                      Minimal note overlap with your current shelf — introduces a distinct register.
                    </>
                  )}
                </p>
                {wardrobeContext.sharedAccords.length > 0 && (
                  <p className="text-[var(--text-muted)]">
                    Familiar accord footing:{' '}
                    <span className="capitalize text-[var(--accent-primary)]">
                      {wardrobeContext.sharedAccords.join(' · ')}
                    </span>
                  </p>
                )}
              </>
            ) : (
              <p>
                Add bottles to your shelf to compare note overlap before sampling or collecting.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
