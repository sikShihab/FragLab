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
                : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
            }
          : undefined
      }
      className={`relative w-full overflow-hidden border-2 border-black bg-[#F4F4F5] will-change-transform ${
        size === 'thumb'
          ? 'aspect-square rounded-[4px]'
          : 'aspect-[4/5] rounded-[4px]'
      }`}
    >
      {showImage && loadState === 'loading' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-[#E4E4E7] motion-reduce:animate-none"
        />
      )}

      {showImage && activeUrl && (
        <img
          src={activeUrl}
          alt={`${name} by ${brandName}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onLoad={() => setLoadState('loaded')}
          onError={handleImageError}
          className={`h-full w-full object-contain mix-blend-multiply transition-transform duration-200 ease-out motion-reduce:transform-none ${
            size === 'thumb'
              ? 'p-1.5'
              : size === 'detail'
              ? 'p-6 sm:p-8'
              : 'p-4 sm:p-5 group-hover:scale-[1.03]'
          } ${loadState === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      {!showImage && (
        <div
          className="flex h-full w-full flex-col items-center justify-center bg-[#F4F4F5] px-4 text-center"
          aria-label={`Image unavailable for ${name} by ${brandName}`}
        >
          {size !== 'thumb' && (
            <svg
              viewBox="0 0 80 104"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="mb-3 h-14 w-11 text-black"
              aria-hidden="true"
            >
              <circle cx="40" cy="14" r="7" stroke="currentColor" strokeWidth="2.5" />
              <path d="M34 21V27H46V21" stroke="currentColor" strokeWidth="2.5" />
              <rect
                x="22"
                y="27"
                width="36"
                height="69"
                rx="4"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <text
                x="40"
                y="65"
                textAnchor="middle"
                fill="currentColor"
                fontSize="12"
                fontFamily="Space Mono, monospace"
                fontWeight="700"
              >
                {getMonogram(brandName, name)}
              </text>
            </svg>
          )}
          <span className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#475569]">
            {size === 'thumb' ? getMonogram(brandName, name) : 'No photo'}
          </span>
        </div>
      )}

      {cornerNote && size === 'card' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between rounded-[4px] border-2 border-black bg-[#CCFF00] px-2.5 py-1 opacity-0 shadow-[2px_2px_0_0_#000] transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
        >
          <span className="truncate font-mono-tabular text-[10px] font-bold uppercase tracking-[0.1em] text-black">
            {cornerNote}
          </span>
          <span className="shrink-0 font-mono-tabular text-[10px] font-bold text-black">→</span>
        </div>
      )}
    </div>
  );
}
