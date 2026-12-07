import type { Fragrance } from '../types/fragrance';

export interface OlfactoryAtmosphere {
  key: 'oud' | 'citrus' | 'amber' | 'aquatic' | 'woody' | 'floral' | 'spicy' | 'gourmand' | 'fresh';
  label: string;
  descriptor: string;
  backdropClass: string;
  accentHex: string;
  rimClass: string;
}

const ATMOSPHERES: Record<OlfactoryAtmosphere['key'], OlfactoryAtmosphere> = {
  oud: {
    key: 'oud',
    label: 'Smoky & Resinous Woods',
    descriptor: 'Dark agarwood heartwood, temple smoke, and dry cured resin.',
    backdropClass: 'bg-[var(--bg-surface)]',
    accentHex: '#8C5A32',
    rimClass: 'border-[var(--border-hairline)]',
  },
  amber: {
    key: 'amber',
    label: 'Golden Amber & Balsam',
    descriptor: 'Sun-warmed labdanum, tear benzoin, and slow, honeyed resin.',
    backdropClass: 'bg-[var(--bg-surface)]',
    accentHex: '#A66E3E',
    rimClass: 'border-[var(--border-hairline)]',
  },
  citrus: {
    key: 'citrus',
    label: 'Cold-Pressed Citrus Peel',
    descriptor: 'Bitter Calabrian rind, pith oil, and fleeting Mediterranean air.',
    backdropClass: 'bg-[var(--bg-surface)]',
    accentHex: '#B5894C',
    rimClass: 'border-[var(--border-hairline)]',
  },
  aquatic: {
    key: 'aquatic',
    label: 'Mineral Sea & Rain Slate',
    descriptor: 'Dried sea kelp, wet stone, and crisp coastal salt air.',
    backdropClass: 'bg-[var(--bg-surface)]',
    accentHex: '#677A82',
    rimClass: 'border-[var(--border-hairline)]',
  },
  woody: {
    key: 'woody',
    label: 'Dry Timber & Root',
    descriptor: 'Freshly planed cedar, earthy vetiver root, and matte sandalwood.',
    backdropClass: 'bg-[var(--bg-surface)]',
    accentHex: '#8C5A32',
    rimClass: 'border-[var(--border-hairline)]',
  },
  floral: {
    key: 'floral',
    label: 'Pressed Petals & Orris',
    descriptor: 'Crushed Damascus rose, pale orris butter, and night-blooming jasmine.',
    backdropClass: 'bg-[var(--bg-surface)]',
    accentHex: '#9E7370',
    rimClass: 'border-[var(--border-hairline)]',
  },
  spicy: {
    key: 'spicy',
    label: 'Crushed Pod & Dry Bark',
    descriptor: 'Broken green cardamom, dry saffron threads, and warm clove bark.',
    backdropClass: 'bg-[var(--bg-surface)]',
    accentHex: '#A46249',
    rimClass: 'border-[var(--border-hairline)]',
  },
  gourmand: {
    key: 'gourmand',
    label: 'Cured Vanilla & Roasted Bean',
    descriptor: 'Dark tonka husk, raw cacao nibs, and unsweetened vanilla bean.',
    backdropClass: 'bg-[var(--bg-surface)]',
    accentHex: '#8C5A32',
    rimClass: 'border-[var(--border-hairline)]',
  },
  fresh: {
    key: 'fresh',
    label: 'Crushed Leaf & Clean Linen',
    descriptor: 'Snapped fig stem, steeped green tea, and dry skin musk.',
    backdropClass: 'bg-[var(--bg-surface)]',
    accentHex: '#6C8070',
    rimClass: 'border-[var(--border-hairline)]',
  },
};

export function getFragranceAtmosphere(fragrance: Fragrance): OlfactoryAtmosphere {
  const joinedAccords = fragrance.mainAccords.slice(0, 4).join(' ').toLowerCase();
  const joinedNotes = fragrance.allNotes.slice(0, 12).join(' ').toLowerCase();
  const combined = `${joinedAccords} ${joinedNotes}`;

  if (joinedAccords.includes('oud') || joinedNotes.includes('agarwood') || joinedNotes.includes('oud')) {
    return ATMOSPHERES.oud;
  }
  if (joinedAccords.includes('aquatic') || joinedAccords.includes('marine') || joinedAccords.includes('ozonic')) {
    return ATMOSPHERES.aquatic;
  }
  if (joinedAccords.includes('citrus')) {
    return ATMOSPHERES.citrus;
  }
  if (joinedAccords.includes('amber') || joinedAccords.includes('balsamic')) {
    return ATMOSPHERES.amber;
  }
  if (joinedAccords.includes('warm spicy') || joinedAccords.includes('fresh spicy') || joinedAccords.includes('spicy')) {
    return ATMOSPHERES.spicy;
  }
  if (joinedAccords.includes('sweet') || joinedAccords.includes('vanilla') || joinedAccords.includes('caramel')) {
    return ATMOSPHERES.gourmand;
  }
  if (joinedAccords.includes('floral') || joinedAccords.includes('rose')) {
    return ATMOSPHERES.floral;
  }
  if (joinedAccords.includes('woody') || combined.includes('sandalwood') || combined.includes('vetiver')) {
    return ATMOSPHERES.woody;
  }
  return ATMOSPHERES.fresh;
}

export function getSwatchHex(accord: string): string {
  const a = accord.toLowerCase();
  if (a.includes('citrus')) return '#B5894C';
  if (a.includes('aquatic') || a.includes('marine') || a.includes('ozonic')) return '#677A82';
  if (a.includes('green') || a.includes('aromatic') || a.includes('fresh')) return '#6C8070';
  if (a.includes('floral') || a.includes('rose')) return '#9E7370';
  if (a.includes('spicy') || a.includes('leather')) return '#A46249';
  if (a.includes('amber') || a.includes('balsamic') || a.includes('oud')) return '#A66E3E';
  if (a.includes('sweet') || a.includes('vanilla') || a.includes('gourmand')) return '#8E715B';
  return '#8C5A32';
}
