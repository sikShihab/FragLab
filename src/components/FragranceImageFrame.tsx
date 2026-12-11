import { useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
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
  priority?: boolean;
  cornerNote?: string | null;
}

function getMonogram(brandName: string, name: string): string {
  const b = brandName.trim()[0] || 'F';
  const n = name.trim()[0] || 'L';
  return `${b}${n}`.toUpperCase();
}

function buildCandidateUrls(
  primaryUrl: string | null,
  size: 'card' | 'detail' | 'thumb'
): string[] {
  if (!primaryUrl) return [];
  const match = primaryUrl.match(
    /^https:\/\/fimgs\.net\/mdimg\/(?:perfume\/375x500\.|perfume-thumbs\/[sm]\.)(\d+)(?:\.2x)?\.jpg$/i
  );
  if (!match) return [primaryUrl];

  const id = match[1];
  const fullUrl = `https://fimgs.net/mdimg/perfume/375x500.${id}.jpg`;
  const mediumUrl = `https://fimgs.net/mdimg/perfume-thumbs/m.${id}.2x.jpg`;
  const smallUrl = `https://fimgs.net/mdimg/perfume-thumbs/s.${id}.2x.jpg`;

  if (size === 'thumb') {
    return Array.from(new Set([smallUrl, mediumUrl, fullUrl, primaryUrl]));
  }
  if (size === 'card') {
    return Array.from(new Set([mediumUrl, fullUrl, smallUrl, primaryUrl]));
  }
  return Array.from(new Set([fullUrl, primaryUrl, mediumUrl, smallUrl]));
}

export function FragranceImageFrame({
  name,
  brandName,
  image,
  size = 'card',
  interactiveTilt = false,
  priority = false,
  cornerNote = null,
}: FragranceImageFrameProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; active: boolean }>({
    rx: 0,
    ry: 0,
    active: false,
  });

  const validUrl = image && isSafeExternalUrl(image.imageUrl) ? image.imageUrl : null;
  const candidateUrls = useMemo(() => buildCandidateUrls(validUrl, size), [validUrl, size]);
  const [urlIndex, setUrlIndex] = useState(0);
  const [loadState, setLoadState] = useState<'loading' | 'loaded' | 'error'>(
    candidateUrls.length > 0 ? 'loading' : 'error'
  );

  useEffect(() => {
    setUrlIndex(0);
    setLoadState(candidateUrls.length > 0 ? 'loading' : 'error');
  }, [validUrl, size, candidateUrls.length]);

  const activeUrl = candidateUrls[urlIndex] || null;
  const showImage = Boolean(activeUrl) && loadState !== 'error';

  useEffect(() => {
    const imgEl = imgRef.current;
    if (!imgEl || !activeUrl) return;
    if (imgEl.complete && imgEl.naturalWidth > 0) {
      setLoadState('loaded');
    }
  }, [activeUrl]);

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

  const shouldLoadEager = priority || size === 'detail';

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
          ref={imgRef}
          src={activeUrl}
          alt={`${name} by ${brandName}`}
          width={size === 'thumb' ? 160 : 375}
          height={size === 'thumb' ? 160 : 500}
          referrerPolicy="no-referrer"
          loading={shouldLoadEager ? 'eager' : 'lazy'}
          fetchPriority={shouldLoadEager ? 'high' : 'auto'}
          decoding="async"
          onLoad={() => setLoadState('loaded')}
          onError={handleImageError}
          className={`h-full w-full object-contain mix-blend-multiply transition-opacity duration-150 ease-out motion-reduce:transform-none ${
            size === 'thumb'
              ? 'p-1.5'
              : size === 'detail'
              ? 'p-6 sm:p-8'
              : 'p-2.5 sm:p-3.5 group-hover:scale-[1.03]'
          } ${loadState === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      {!showImage && (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#F4F4F5] px-3 text-center"
          aria-label={`Image unavailable for ${name} by ${brandName}`}
        >
          <span
            aria-hidden="true"
            className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 font-mono-tabular text-sm font-bold text-black shadow-[2px_2px_0_0_#000]"
          >
            {getMonogram(brandName, name)}
          </span>
          {size !== 'thumb' && (
            <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              No photo
            </span>
          )}
        </div>
      )}

      {cornerNote && size === 'card' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 left-1.5 right-1.5 hidden items-center justify-between rounded-[4px] border-2 border-black bg-[#CCFF00] px-2 py-0.5 opacity-0 shadow-[2px_2px_0_0_#000] transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 sm:flex"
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
