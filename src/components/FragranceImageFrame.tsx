import { useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { isSafeExternalUrl } from '../lib/api';
import type { FragranceImageRef } from '../types/fragrance';

interface FragranceImageFrameProps {
  name: string;
  brandName: string;
  image: FragranceImageRef | null;
  size?: 'card' | 'detail' | 'thumb';
  tone?: 'light' | 'dark';
  variant?: 'frame' | 'spotlight';
  interactiveTilt?: boolean;
  cornerNote?: string | null;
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
  interactiveTilt = false,
  cornerNote = null,
}: FragranceImageFrameProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; active: boolean }>({
    rx: 0,
    ry: 0,
    active: false,
  });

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

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!interactiveTilt || prefersReducedMotion || size !== 'card') return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 6).toFixed(2)),
      ry: Number((px * 6).toFixed(2)),
      active: true,
    });
  };

  const handleMouseLeave = () => {
    if (tilt.active || tilt.rx !== 0 || tilt.ry !== 0) {
      setTilt({ rx: 0, ry: 0, active: false });
    }
  };

  const tiltTransform =
    interactiveTilt && !prefersReducedMotion && size === 'card'
      ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
      : undefined;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={
        tiltTransform
          ? {
              transform: tiltTransform,
              transition: tilt.active
                ? 'transform 90ms ease-out'
                : 'transform 340ms cubic-bezier(0.16, 1, 0.3, 1)',
            }
          : undefined
      }
      className={`relative w-full overflow-hidden rounded-[2px] bg-[#EFECE4] will-change-transform ${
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
              : 'p-5 sm:p-6 group-hover:scale-[1.045]'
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

      {cornerNote && size === 'card' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between border border-[rgba(28,26,23,0.14)] bg-[#FAF8F5]/95 px-2.5 py-1.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100"
        >
          <span className="truncate font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#8C5A32]">
            {cornerNote}
          </span>
          <span className="shrink-0 font-mono-tabular text-[10px] text-[#635D54]">Inspect →</span>
        </div>
      )}
    </div>
  );
}
