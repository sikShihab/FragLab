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
      rx: Number((-py * 7).toFixed(2)),
      ry: Number((px * 7).toFixed(2)),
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
                : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
            }
          : undefined
      }
      className={`relative w-full overflow-hidden bg-[#EFEBE0] will-change-transform ${
        size === 'thumb' ? 'aspect-square rounded-xl' : 'aspect-[4/5] rounded-2xl'
      }`}
    >
      {showImage && loadState === 'loading' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-[#E6E0D2] motion-reduce:animate-none"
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
          className="flex h-full w-full flex-col items-center justify-center bg-[#EFEBE0] px-4 text-center"
          aria-label={`Image unavailable for ${name} by ${brandName}`}
        >
          {size !== 'thumb' && (
            <svg
              viewBox="0 0 80 104"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="mb-3 h-14 w-11 text-[#D15B1D]/70"
              aria-hidden="true"
            >
              <circle cx="40" cy="14" r="7" stroke="currentColor" strokeWidth="1.25" />
              <path d="M34 21V27H46V21" stroke="currentColor" strokeWidth="1.25" />
              <path
                d="M22 33C22 29.6863 24.6863 27 28 27H52C55.3137 27 58 29.6863 58 33V88C58 92.4183 54.4183 96 50 96H30C25.5817 96 22 92.4183 22 88V33Z"
                stroke="currentColor"
                strokeWidth="1.25"
              />
              <text
                x="40"
                y="63"
                textAnchor="middle"
                fill="currentColor"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="500"
              >
                {getMonogram(brandName, name)}
              </text>
            </svg>
          )}
          <span className="font-mono-tabular text-xs font-medium tracking-wider text-[#57524A]">
            {size === 'thumb' ? getMonogram(brandName, name) : 'No photo'}
          </span>
        </div>
      )}

      {cornerNote && size === 'card' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between rounded-full bg-[rgba(250,247,240,0.9)] px-3 py-1 opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100"
        >
          <span className="truncate font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#D15B1D]">
            {cornerNote}
          </span>
          <span className="shrink-0 font-mono-tabular text-[10px] text-[#57524A]">→</span>
        </div>
      )}
    </div>
  );
}
