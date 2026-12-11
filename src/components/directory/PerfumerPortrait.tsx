import { useEffect, useState } from 'react';
import { getSwatchHex } from '../../lib/atmosphere';
import { useEntityMedia } from '../../lib/entityMedia';

interface PerfumerPortraitProps {
  name: string;
  topAccord?: string | null;
  imageUrl?: string | null;
  disableAutoFetch?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function hashName(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/[\s.-]+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || 'FL';
}

const SIZE_CLASSES: Record<NonNullable<PerfumerPortraitProps['size']>, string> = {
  sm: 'h-14 w-14 rounded-[6px]',
  md: 'h-20 w-20 rounded-[8px]',
  lg: 'h-28 w-28 sm:h-32 sm:w-32 rounded-[8px]',
};

export function PerfumerPortrait({
  name,
  topAccord = null,
  imageUrl,
  disableAutoFetch = false,
  size = 'md',
  className = '',
}: PerfumerPortraitProps) {
  const hash = hashName(name.toLowerCase());
  const variant = hash % 6;
  const initials = getInitials(name);
  const accordColor = topAccord ? getSwatchHex(topAccord) : '#CCFF00';
  const fetchedUrl = useEntityMedia('perfumer', disableAutoFetch ? '' : name, imageUrl);
  const activePhotoUrl = disableAutoFetch ? imageUrl || null : fetchedUrl;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [activePhotoUrl]);

  // Light paper tint derived cleanly for studio woodcut background contrast
  const bgTints = ['#F4F4F5', '#FAF7F0', '#F1F5F9', '#F5F3EE', '#F4F4F6', '#F7F7F5'];
  const backdrop = bgTints[variant];

  return (
    <div
      className={`relative shrink-0 overflow-hidden border-2 border-black bg-white shadow-[2px_2px_0_0_#000] ${SIZE_CLASSES[size]} ${className}`}
      aria-label={`Portrait of ${name}`}
    >
      {activePhotoUrl && !imgFailed ? (
        <img
          src={activePhotoUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <svg
        viewBox="0 0 120 120"
        className="h-full w-full"
        role="img"
        aria-hidden="true"
      >
        {/* Studio Paper Backdrop */}
        <rect x="0" y="0" width="120" height="120" fill={backdrop} />

        {/* Subtle Architectural Archival Grid */}
        <line x1="0" y1="24" x2="120" y2="24" stroke="#000000" strokeOpacity="0.08" strokeWidth="1" />
        <line x1="0" y1="60" x2="120" y2="60" stroke="#000000" strokeOpacity="0.08" strokeWidth="1" />
        <line x1="60" y1="0" x2="60" y2="120" stroke="#000000" strokeOpacity="0.06" strokeWidth="1" />

        {/* Olfactory Halo / Accord Signature Ring */}
        <circle
          cx={variant % 2 === 0 ? 60 : 58}
          cy="52"
          r="33"
          fill={accordColor}
          fillOpacity="0.28"
          stroke="#000000"
          strokeWidth="1.5"
        />

        {/* Bespoke Atelier Portrait Bust Variants */}
        {variant === 0 && (
          <g fill="#121212" stroke="#000000" strokeWidth="1.5" strokeLinejoin="round">
            {/* Classic Bespoke Blazer & Collar Silhouette */}
            <path d="M22 120 C24 92 40 84 60 84 C80 84 96 92 98 120 Z" />
            <path d="M48 84 L60 100 L72 84" fill="#FFFFFF" />
            <rect x="53" y="68" width="14" height="18" rx="4" fill="#FFFFFF" />
            <circle cx="60" cy="49" r="19" fill="#FFFFFF" />
            <path d="M42 44 C42 30 53 26 64 27 C74 28 79 35 79 44 C73 39 62 38 42 44 Z" fill="#121212" />
            {/* Studio Eyewear */}
            <rect x="47" y="45" width="11" height="7" rx="2" fill="none" stroke="#121212" strokeWidth="1.6" />
            <rect x="62" y="45" width="11" height="7" rx="2" fill="none" stroke="#121212" strokeWidth="1.6" />
            <line x1="58" y1="48" x2="62" y2="48" stroke="#121212" strokeWidth="1.6" />
          </g>
        )}

        {variant === 1 && (
          <g fill="#121212" stroke="#000000" strokeWidth="1.5" strokeLinejoin="round">
            {/* Side Profile Master Nose + Scent Blotter Strip */}
            <path d="M24 120 C28 93 42 84 62 84 C82 84 94 94 96 120 Z" />
            <path d="M52 70 L66 70 L66 86 L50 86 Z" fill="#FFFFFF" />
            <path
              d="M44 48 C44 33 56 26 68 29 C77 32 80 41 78 51 L82 56 L77 59 C77 65 71 71 62 71 C51 71 44 61 44 48 Z"
              fill="#FFFFFF"
            />
            <path d="M44 45 C44 31 57 25 71 29 C75 30 77 33 78 36 C67 35 55 38 44 45 Z" fill="#121212" />
            {/* Mouillette (scent strip) detail */}
            <line x1="88" y1="52" x2="77" y2="96" stroke="#000000" strokeWidth="3" strokeLinecap="round" />
            <line x1="88" y1="52" x2="77" y2="96" stroke="#CCFF00" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        )}

        {variant === 2 && (
          <g fill="#121212" stroke="#000000" strokeWidth="1.5" strokeLinejoin="round">
            {/* Parisian Atelier Turtleneck Silhouette */}
            <path d="M20 120 C25 91 40 82 60 82 C80 82 95 91 100 120 Z" />
            <rect x="49" y="73" width="22" height="14" rx="3" fill="#121212" />
            <ellipse cx="60" cy="49" rx="18" ry="21" fill="#FFFFFF" />
            <path d="M41 47 C39 30 51 24 61 24 C73 24 81 32 79 48 C76 38 69 34 60 34 C51 34 45 38 41 47 Z" fill="#121212" />
            <circle cx="53" cy="49" r="1.4" fill="#121212" />
            <circle cx="67" cy="49" r="1.4" fill="#121212" />
            <path d="M55 58 Q60 61 65 58" fill="none" stroke="#121212" strokeWidth="1.5" />
          </g>
        )}

        {variant === 3 && (
          <g fill="#121212" stroke="#000000" strokeWidth="1.5" strokeLinejoin="round">
            {/* Botanical Naturalist with Foulard */}
            <path d="M22 120 C25 90 42 84 60 84 C78 84 95 90 98 120 Z" />
            <path d="M48 82 L60 102 L72 82 Z" fill={accordColor} />
            <circle cx="60" cy="49" r="19" fill="#FFFFFF" />
            <path d="M39 50 C38 30 49 23 60 23 C72 23 82 31 81 50 C76 41 68 37 60 37 C52 37 44 41 39 50 Z" fill="#121212" />
            <circle cx="54" cy="49" r="1.4" fill="#121212" />
            <circle cx="66" cy="49" r="1.4" fill="#121212" />
            <path d="M56 58 Q60 60 64 58" fill="none" stroke="#121212" strokeWidth="1.5" />
          </g>
        )}

        {variant === 4 && (
          <g fill="#121212" stroke="#000000" strokeWidth="1.5" strokeLinejoin="round">
            {/* Molecule Chemist Silhouette + Flask Accent */}
            <path d="M22 120 C24 91 40 83 60 83 C80 83 96 91 98 120 Z" fill="#27272A" />
            <path d="M47 83 L60 99 L73 83" fill="#FFFFFF" />
            <circle cx="60" cy="48" r="18.5" fill="#FFFFFF" />
            <path d="M42 42 C44 28 56 24 68 27 C75 29 79 35 78 43 C70 36 53 35 42 42 Z" fill="#121212" />
            <circle cx="53" cy="48" r="4.5" fill="none" stroke="#121212" strokeWidth="1.5" />
            <circle cx="67" cy="48" r="4.5" fill="none" stroke="#121212" strokeWidth="1.5" />
            <line x1="57.5" y1="48" x2="62.5" y2="48" stroke="#121212" strokeWidth="1.5" />
          </g>
        )}

        {variant === 5 && (
          <g fill="#121212" stroke="#000000" strokeWidth="1.5" strokeLinejoin="round">
            {/* Contemporary Atelier Founder */}
            <path d="M22 120 C26 92 42 84 60 84 C78 84 94 92 98 120 Z" />
            <rect x="52" y="70" width="16" height="16" fill="#FFFFFF" />
            <ellipse cx="60" cy="48" rx="18" ry="20" fill="#FFFFFF" />
            <path d="M41 43 C43 27 56 23 68 26 C77 29 80 37 78 47 C72 39 58 37 41 43 Z" fill="#121212" />
            <circle cx="54" cy="49" r="1.4" fill="#121212" />
            <circle cx="66" cy="49" r="1.4" fill="#121212" />
            <line x1="55" y1="58" x2="65" y2="58" stroke="#121212" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        )}

        {/* Crisp Initials Seal in Bottom-Right Corner */}
        <rect
          x="84"
          y="88"
          width="30"
          height="26"
          rx="4"
          fill="#CCFF00"
          stroke="#000000"
          strokeWidth="2"
        />
        <text
          x="99"
          y="105"
          textAnchor="middle"
          fontFamily="Space Mono, monospace"
          fontSize="12"
          fontWeight="700"
          fill="#000000"
        >
          {initials}
        </text>
      </svg>
      )}
    </div>
  );
}
