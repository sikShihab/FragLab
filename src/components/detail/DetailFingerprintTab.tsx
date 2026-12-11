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
        <div className="border-b border-black/15 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-black">
              <ShieldCheck
                className="h-4 w-4 text-black"
                aria-hidden="true"
              />
              <span>Skin &amp; Shelf Fit</span>
            </h3>
            <span className="font-mono-tabular text-[11px] font-normal text-[#475569]">
              {wardrobeContext.confidenceLabel}
            </span>
          </div>

          <div className="mt-3 space-y-2 text-xs font-normal leading-relaxed text-[#334155]">
            {wardrobeContext.hasCabinet ? (
              <>
                <p>
                  {wardrobeContext.sharedWithShelf.length > 0 ? (
                    <>
                      Shares{' '}
                      <span className="font-medium text-black">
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
                  <p className="text-[#475569]">
                    Familiar accord footing:{' '}
                    <span className="font-medium capitalize text-black">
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
