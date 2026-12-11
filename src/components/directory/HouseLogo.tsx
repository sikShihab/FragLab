import { useEffect, useState } from 'react';
import { getSwatchHex } from '../../lib/atmosphere';
import { useEntityMedia } from '../../lib/entityMedia';

interface HouseLogoProps {
  name: string;
  tier?: 'niche' | 'designer' | 'dupe' | 'atelier';
  topAccord?: string | null;
  imageUrl?: string | null;
  disableAutoFetch?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function normalizeHouseKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function hashHouse(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getHouseMonogram(name: string): string {
  const cleaned = name
    .replace(/^(the|maison|parfums|atelier|house of|editions de parfums)\s+/i, '')
    .trim();
  const words = (cleaned || name).split(/[\s&-]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (cleaned || name).slice(0, 2).toUpperCase() || 'FL';
}

const SIZE_CLASSES: Record<NonNullable<HouseLogoProps['size']>, string> = {
  sm: 'h-11 w-16 rounded-[6px]',
  md: 'h-16 w-24 rounded-[8px]',
  lg: 'h-24 w-36 sm:h-28 sm:w-44 rounded-[8px]',
};

export function HouseLogo({
  name,
  tier = 'atelier',
  topAccord = null,
  imageUrl,
  disableAutoFetch = false,
  size = 'md',
  className = '',
}: HouseLogoProps) {
  const key = normalizeHouseKey(name);
  const monogram = getHouseMonogram(name);
  const hash = hashHouse(key);
  const accordColor = topAccord ? getSwatchHex(topAccord) : '#CCFF00';
  const fetchedUrl = useEntityMedia('house', disableAutoFetch ? '' : name, imageUrl);
  const activeLogoUrl = disableAutoFetch ? imageUrl || null : fetchedUrl;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [activeLogoUrl]);

  const renderBrandSvg = () => {
    if (key === 'chanel') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <circle cx="62" cy="34" r="14" fill="none" stroke="#000000" strokeWidth="4" />
          <circle cx="78" cy="34" r="14" fill="none" stroke="#000000" strokeWidth="4" />
          <rect x="65" y="29" width="10" height="10" fill="#FFFFFF" opacity="0.2" />
          <text x="70" y="68" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="800" letterSpacing="4" fill="#000000">
            CHANEL
          </text>
        </svg>
      );
    }

    if (key === 'dior' || key === 'christian dior') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <ellipse cx="70" cy="42" rx="52" ry="28" fill="none" stroke="#000000" strokeWidth="2.5" />
          <ellipse cx="70" cy="42" rx="46" ry="23" fill="none" stroke="#000000" strokeWidth="1" />
          <text x="70" y="49" textAnchor="middle" fontFamily="Georgia, serif" fontSize="24" fontWeight="700" letterSpacing="4" fill="#000000">
            DIOR
          </text>
        </svg>
      );
    }

    if (key === 'guerlain') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FAF7F0" />
          <circle cx="70" cy="27" r="11" fill="#CCFF00" stroke="#000000" strokeWidth="2" />
          <path d="M52 27 L88 27 M70 11 L70 43 M58 17 L82 37 M82 17 L58 37" stroke="#000000" strokeWidth="1.5" />
          <circle cx="70" cy="27" r="5" fill="#000000" />
          <text x="70" y="61" textAnchor="middle" fontFamily="Georgia, serif" fontSize="15" fontWeight="700" letterSpacing="2.5" fill="#000000">
            GUERLAIN
          </text>
          <text x="70" y="73" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="7" fill="#475569">
            PARIS · 1828
          </text>
        </svg>
      );
    }

    if (key === 'creed') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <path d="M58 29 C54 16 61 10 64 21 C68 8 73 8 76 21 C79 10 86 16 82 29 Z" fill="#000000" />
          <rect x="52" y="31" width="36" height="4" fill="#CCFF00" stroke="#000000" strokeWidth="1" />
          <text x="70" y="57" textAnchor="middle" fontFamily="Georgia, serif" fontSize="20" fontWeight="700" letterSpacing="3" fill="#000000">
            CREED
          </text>
          <text x="70" y="71" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="8" fill="#475569">
            1760
          </text>
        </svg>
      );
    }

    if (key === 'tom ford') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#121212" />
          <rect x="8" y="8" width="124" height="68" fill="none" stroke="#FFFFFF" strokeWidth="2" />
          <text x="70" y="38" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="17" fontWeight="800" letterSpacing="3" fill="#FFFFFF">
            TOM FORD
          </text>
          <line x1="34" y1="47" x2="106" y2="47" stroke="#CCFF00" strokeWidth="2" />
          <text x="70" y="63" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="9" letterSpacing="2" fill="#E4E4E7">
            PRIVATE BLEND
          </text>
        </svg>
      );
    }

    if (key === 'yves saint laurent' || key === 'ysl') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#121212" />
          <text x="70" y="45" textAnchor="middle" fontFamily="Georgia, serif" fontSize="30" fontWeight="700" letterSpacing="2" fill="#FFFFFF">
            YSL
          </text>
          <text x="70" y="67" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="8" letterSpacing="1.8" fill="#CCFF00">
            SAINT LAURENT
          </text>
        </svg>
      );
    }

    if (key === 'giorgio armani' || key === 'emporio armani') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <path d="M36 27 L58 27 L66 36 L74 36 L82 27 L104 27 L94 37 L46 37 Z" fill="#000000" />
          <text x="70" y="58" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="14" fontWeight="800" letterSpacing="3" fill="#000000">
            ARMANI
          </text>
          <text x="70" y="71" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="7.5" fill="#475569">
            MILANO
          </text>
        </svg>
      );
    }

    if (key === 'maison francis kurkdjian' || key === 'mfk') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <polygon points="70,10 120,42 70,74 20,42" fill="#FAF7F0" stroke="#000000" strokeWidth="2.5" />
          <text x="70" y="47" textAnchor="middle" fontFamily="Georgia, serif" fontSize="19" fontWeight="700" letterSpacing="2" fill="#000000">
            MFK
          </text>
          <text x="70" y="60" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="7" fill="#475569">
            PARIS
          </text>
        </svg>
      );
    }

    if (key === 'diptyque') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <ellipse cx="70" cy="42" rx="32" ry="34" fill="#FFFFFF" stroke="#000000" strokeWidth="3" />
          <ellipse cx="70" cy="42" rx="26" ry="28" fill="none" stroke="#000000" strokeWidth="1" strokeDasharray="3 2" />
          <text x="70" y="46" textAnchor="middle" fontFamily="Georgia, serif" fontSize="12" fontWeight="700" letterSpacing="1" fill="#000000">
            diptyque
          </text>
        </svg>
      );
    }

    if (key === 'byredo') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <rect x="14" y="18" width="112" height="48" fill="none" stroke="#000000" strokeWidth="2" />
          <text x="70" y="48" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="20" fontWeight="800" letterSpacing="4" fill="#000000">
            BYREDO
          </text>
        </svg>
      );
    }

    if (key === 'le labo') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#F5F3EE" />
          <rect x="12" y="12" width="116" height="60" fill="#FFFFFF" stroke="#000000" strokeWidth="2" />
          <line x1="12" y1="28" x2="128" y2="28" stroke="#000000" strokeWidth="1" />
          <text x="70" y="23" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="8" fill="#475569">
            GRASSE · NEW YORK
          </text>
          <text x="70" y="53" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="17" fontWeight="700" letterSpacing="2" fill="#000000">
            LE LABO
          </text>
        </svg>
      );
    }

    if (key === 'parfums de marly') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#18181B" />
          <polygon points="70,12 96,26 90,54 70,66 50,54 44,26" fill="#FFFFFF" stroke="#CCFF00" strokeWidth="2" />
          <text x="70" y="44" textAnchor="middle" fontFamily="Georgia, serif" fontSize="16" fontWeight="700" letterSpacing="1" fill="#000000">
            PDM
          </text>
          <text x="70" y="77" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="7" letterSpacing="1.5" fill="#E4E4E7">
            DE MARLY · 1743
          </text>
        </svg>
      );
    }

    if (key === 'acqua di parma') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#CCFF00" />
          <path d="M55 14 L85 14 L85 30 C85 40 70 46 70 46 C70 46 55 40 55 30 Z" fill="#000000" />
          <text x="70" y="31" textAnchor="middle" fontFamily="Georgia, serif" fontSize="12" fontWeight="700" fill="#CCFF00">
            ADP
          </text>
          <text x="70" y="64" textAnchor="middle" fontFamily="Georgia, serif" fontSize="11" fontWeight="700" letterSpacing="1.2" fill="#000000">
            ACQUA DI PARMA
          </text>
        </svg>
      );
    }

    if (key === 'xerjoff') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#121212" />
          <polygon points="70,10 82,28 100,40 82,52 70,70 58,52 40,40 58,28" fill="none" stroke="#CCFF00" strokeWidth="2" />
          <text x="70" y="45" textAnchor="middle" fontFamily="Georgia, serif" fontSize="14" fontWeight="700" letterSpacing="3" fill="#FFFFFF">
            XERJOFF
          </text>
        </svg>
      );
    }

    if (key === 'amouage') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <path d="M54 34 L70 12 L86 34 L78 44 L62 44 Z" fill="#CCFF00" stroke="#000000" strokeWidth="2" />
          <text x="70" y="64" textAnchor="middle" fontFamily="Georgia, serif" fontSize="15" fontWeight="700" letterSpacing="3" fill="#000000">
            AMOUAGE
          </text>
        </svg>
      );
    }

    if (key === 'nishane') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#121212" />
          <circle cx="70" cy="30" r="14" fill="none" stroke="#CCFF00" strokeWidth="2.5" />
          <rect x="64" y="24" width="12" height="12" transform="rotate(45 70 30)" fill="#CCFF00" />
          <text x="70" y="66" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="14" fontWeight="800" letterSpacing="3.5" fill="#FFFFFF">
            NISHANE
          </text>
        </svg>
      );
    }

    if (key === 'jo malone london' || key === 'jo malone') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FAF7F0" />
          <rect x="10" y="10" width="120" height="64" fill="none" stroke="#000000" strokeWidth="3" />
          <rect x="16" y="16" width="108" height="52" fill="none" stroke="#000000" strokeWidth="1" />
          <text x="70" y="42" textAnchor="middle" fontFamily="Georgia, serif" fontSize="13" fontWeight="700" letterSpacing="1.5" fill="#000000">
            JO MALONE
          </text>
          <text x="70" y="57" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="8" letterSpacing="2" fill="#475569">
            LONDON
          </text>
        </svg>
      );
    }

    if (key === 'prada') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <polygon points="34,14 106,14 70,74" fill="#121212" stroke="#000000" strokeWidth="2" />
          <text x="70" y="38" textAnchor="middle" fontFamily="Georgia, serif" fontSize="15" fontWeight="700" letterSpacing="2" fill="#FFFFFF">
            PRADA
          </text>
          <text x="70" y="50" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="7" fill="#CCFF00">
            MILANO
          </text>
        </svg>
      );
    }

    if (key === 'valentino') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <ellipse cx="70" cy="30" rx="22" ry="15" fill="none" stroke="#000000" strokeWidth="3" />
          <text x="70" y="37" textAnchor="middle" fontFamily="Georgia, serif" fontSize="20" fontWeight="700" fill="#000000">
            V
          </text>
          <text x="70" y="66" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="800" letterSpacing="3" fill="#000000">
            VALENTINO
          </text>
        </svg>
      );
    }

    if (key === 'givenchy') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <rect x="52" y="12" width="36" height="36" fill="none" stroke="#000000" strokeWidth="2.5" />
          <line x1="70" y1="12" x2="70" y2="48" stroke="#000000" strokeWidth="2" />
          <line x1="52" y1="30" x2="88" y2="30" stroke="#000000" strokeWidth="2" />
          <text x="70" y="68" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="800" letterSpacing="3" fill="#000000">
            GIVENCHY
          </text>
        </svg>
      );
    }

    if (key === 'jean paul gaultier') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#FFFFFF" />
          <line x1="0" y1="18" x2="140" y2="18" stroke="#000000" strokeWidth="4" />
          <line x1="0" y1="32" x2="140" y2="32" stroke="#000000" strokeWidth="4" />
          <line x1="0" y1="46" x2="140" y2="46" stroke="#000000" strokeWidth="4" />
          <line x1="0" y1="60" x2="140" y2="60" stroke="#000000" strokeWidth="4" />
          <rect x="34" y="20" width="72" height="44" fill="#CCFF00" stroke="#000000" strokeWidth="2.5" />
          <text x="70" y="48" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="20" fontWeight="800" letterSpacing="2" fill="#000000">
            JPG
          </text>
        </svg>
      );
    }

    if (key === 'mugler' || key === 'thierry mugler') {
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#121212" />
          <polygon points="70,8 77,26 98,26 81,37 88,54 70,43 52,54 59,37 42,26 63,26" fill="#CCFF00" />
          <text x="70" y="72" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="14" fontWeight="800" letterSpacing="4" fill="#FFFFFF">
            MUGLER
          </text>
        </svg>
      );
    }

    if (key.includes('lattafa') || key === 'armaf' || key.includes('al haramain') || key === 'rasasi' || key === 'afnan') {
      const shortWord = name.split(/\s+/)[0].toUpperCase().slice(0, 10);
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#18181B" />
          <rect x="48" y="14" width="44" height="44" transform="rotate(45 70 36)" fill="none" stroke="#CCFF00" strokeWidth="2" />
          <rect x="52" y="18" width="36" height="36" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <text x="70" y="41" textAnchor="middle" fontFamily="Georgia, serif" fontSize="14" fontWeight="700" letterSpacing="1.5" fill="#FFFFFF">
            {monogram}
          </text>
          <text x="70" y="74" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="9" fontWeight="700" letterSpacing="1.5" fill="#CCFF00">
            {shortWord}
          </text>
        </svg>
      );
    }

    if (key === 'the dua brand' || key === 'alexandria fragrances') {
      const tag = key === 'the dua brand' ? 'DUA' : 'ALEXANDRIA';
      return (
        <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
          <rect width="140" height="84" fill="#CCFF00" />
          <rect x="10" y="10" width="120" height="64" fill="#FFFFFF" stroke="#000000" strokeWidth="3" />
          <text x="70" y="45" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize={tag.length > 5 ? '13' : '22'} fontWeight="700" letterSpacing="2" fill="#000000">
            {tag}
          </text>
          <text x="70" y="61" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="7.5" fill="#475569">
            EXTRAIT LAB
          </text>
        </svg>
      );
    }

    // Deterministic bespoke geometric maison emblem for every single house in the 2,280+ catalog
    const emblemVariant = hash % 5;
    const isDarkPlate = emblemVariant === 1 || emblemVariant === 4;
    const plateBg = isDarkPlate ? '#141414' : '#FFFFFF';
    const ink = isDarkPlate ? '#FFFFFF' : '#000000';
    const badgeFill = tier === 'dupe' ? '#CCFF00' : tier === 'niche' ? accordColor : '#CCFF00';
    const cleanWord = name.replace(/\s+(Perfumes|Fragrances|Parfums|London|Paris)$/i, '').trim().slice(0, 14).toUpperCase();

    return (
      <svg viewBox="0 0 140 84" className="h-full w-full" aria-hidden="true">
        <rect width="140" height="84" fill={plateBg} />

        {emblemVariant === 0 && (
          <>
            <ellipse cx="70" cy="30" rx="22" ry="18" fill={badgeFill} fillOpacity="0.3" stroke={ink} strokeWidth="2" />
            <text x="70" y="36" textAnchor="middle" fontFamily="Georgia, serif" fontSize="16" fontWeight="700" fill={ink}>
              {monogram}
            </text>
          </>
        )}

        {emblemVariant === 1 && (
          <>
            <polygon points="70,10 92,22 92,42 70,54 48,42 48,22" fill="none" stroke="#CCFF00" strokeWidth="2" />
            <text x="70" y="38" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="15" fontWeight="700" fill="#FFFFFF">
              {monogram}
            </text>
          </>
        )}

        {emblemVariant === 2 && (
          <>
            <rect x="44" y="12" width="52" height="36" rx="4" fill={badgeFill} stroke="#000000" strokeWidth="2" />
            <text x="70" y="36" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="16" fontWeight="800" fill="#000000">
              {monogram}
            </text>
          </>
        )}

        {emblemVariant === 3 && (
          <>
            <circle cx="70" cy="30" r="18" fill="none" stroke="#000000" strokeWidth="2.5" />
            <circle cx="70" cy="30" r="13" fill={badgeFill} fillOpacity="0.45" />
            <text x="70" y="35" textAnchor="middle" fontFamily="Georgia, serif" fontSize="14" fontWeight="700" fill="#000000">
              {monogram}
            </text>
          </>
        )}

        {emblemVariant === 4 && (
          <>
            <rect x="14" y="12" width="112" height="40" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
            <rect x="52" y="18" width="36" height="28" fill="#CCFF00" />
            <text x="70" y="38" textAnchor="middle" fontFamily="Space Mono, monospace" fontSize="15" fontWeight="700" fill="#000000">
              {monogram}
            </text>
          </>
        )}

        <text
          x="70"
          y="70"
          textAnchor="middle"
          fontFamily="Space Mono, monospace"
          fontSize="9"
          fontWeight="700"
          letterSpacing="1.2"
          fill={ink}
        >
          {cleanWord}
        </text>
      </svg>
    );
  };

  return (
    <div
      className={`relative shrink-0 overflow-hidden border-2 border-black bg-white shadow-[2px_2px_0_0_#000] ${SIZE_CLASSES[size]} ${className}`}
      aria-label={`${name} house logo`}
    >
      {activeLogoUrl && !imgFailed ? (
        <img
          src={activeLogoUrl}
          alt={`${name} logo`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full bg-white object-contain p-1.5"
        />
      ) : (
        renderBrandSvg()
      )}
    </div>
  );
}
