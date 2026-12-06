import { useEffect, useState } from 'react';
import { isSafeExternalUrl } from '../lib/api';
import type { FragranceImageRef } from '../types/fragrance';

interface FragranceImageFrameProps {
  name: string;
  brandName: string;
  image: FragranceImageRef | null;
  size?: 'card' | 'detail' | 'thumb';
  tone?: 'light' | 'dark';
  variant?: 'frame' | 'spotlight';
}

function getMonogram(brandName: string, name: string): string {
  const b = brandName.trim()[0] || 'F';
  const n = name.trim()[0] || 'L';
  return `${b}${n}`.toUpperCase();
}

function buildCandidateUrls(primaryUrl: string | null): string[] {
  if (!primaryUrl) return [];
  const candidates = [primaryUrl];
  const match = primaryUrl.match(/^https:\/\/fimgs\.net\/mdimg\/perfume\/375x500\.(\d+)\.jpg$/i);
  if (match) {
    const id = match[1];
    candidates.push(`https://fimgs.net/mdimg/perfume-thumbs/s.${id}.2x.jpg`);
    candidates.push(`https://fimgs.net/mdimg/perfume-thumbs/m.${id}.2x.jpg`);
  }
  return candidates;
}

export function FragranceImageFrame({
  name,
  brandName,
  image,
  size = 'card',
}: FragranceImageFrameProps) {
  const validUrl = image && isSafeExternalUrl(image.imageUrl) ? image.imageUrl : null;
  const candidateUrls = buildCandidateUrls(validUrl);
  const [urlIndex, setUrlIndex] = useState(0);
  const [loadState, setLoadState] = useState<'loading' | 'loaded' | 'error'>(
    candidateUrls.length > 0 ? 'loading' : 'error'
  );

  useEffect(() => {
    setUrlIndex(0);
    setLoadState(validUrl ? 'loading' : 'error');
  }, [validUrl]);

  const activeUrl = candidateUrls[urlIndex] || null;
  const showImage = Boolean(activeUrl) && loadState !== 'error';

  const handleImageError = () => {
    if (urlIndex + 1 < candidateUrls.length) {
      setUrlIndex((idx) => idx + 1);
      setLoadState('loading');
    } else {
      setLoadState('error');
    }
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[2px] bg-[#EFECE4] ${
        size === 'thumb' ? 'aspect-square' : 'aspect-[4/5]'
      }`}
    >
      {showImage && loadState === 'loading' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-[#E7E2D8] motion-reduce:animate-none"
        />
      )}

      {showImage && activeUrl && (
        <img
          src={activeUrl}
          alt={`${name} by ${brandName} bottle`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onLoad={() => setLoadState('loaded')}
          onError={handleImageError}
          className={`h-full w-full object-contain mix-blend-multiply transition-transform duration-300 ease-out motion-reduce:transform-none ${
            size === 'thumb'
              ? 'p-1.5'
              : size === 'detail'
              ? 'p-6 sm:p-8'
              : 'p-5 sm:p-6 group-hover:scale-[1.03]'
          } ${loadState === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      {!showImage && (
        <div
          className="flex h-full w-full flex-col items-center justify-center bg-[#EFECE4] px-4 text-center"
          aria-label={`Image unavailable for ${name} by ${brandName}`}
        >
          {size !== 'thumb' && (
            <svg
              viewBox="0 0 80 104"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="mb-3 h-16 w-12 text-[#8C5A32]/75"
              aria-hidden="true"
            >
              <rect x="30" y="6" width="20" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.25" />
              <path d="M34 18V25H46V18" stroke="currentColor" strokeWidth="1.25" />
              <path
                d="M21 31C21 27.6863 23.6863 25 27 25H53C56.3137 25 59 27.6863 59 31V88C59 92.4183 55.4183 96 51 96H29C24.5817 96 21 92.4183 21 88V31Z"
                stroke="currentColor"
                strokeWidth="1.25"
              />
              <rect x="27" y="42" width="26" height="34" rx="1" stroke="currentColor" strokeWidth="1" strokeOpacity="0.55" />
              <text
                x="40"
                y="63"
                textAnchor="middle"
                fill="currentColor"
                fontSize="11"
                fontFamily="Cormorant Garamond, Georgia, serif"
                fontWeight="600"
              >
                {getMonogram(brandName, name)}
              </text>
            </svg>
          )}
          <span className="font-display text-sm font-medium tracking-wide text-[#635D54]">
            {size === 'thumb' ? getMonogram(brandName, name) : 'No bottle photograph'}
          </span>
          {size === 'detail' && (
            <span className="mt-1 max-w-[22ch] text-xs leading-relaxed text-[#8E867B]">
              Indexed without bottle imagery.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
