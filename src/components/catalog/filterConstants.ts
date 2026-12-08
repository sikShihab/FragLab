import type { CatalogCategory } from '../../types/fragrance';

export const CATEGORY_TABS: { value: CatalogCategory; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'trending', label: 'Trending' },
  { value: 'popular', label: 'Popular' },
  { value: 'og', label: 'OGs' },
  { value: 'dupe', label: 'Dupes' },
  { value: 'niche', label: 'Niche' },
  { value: 'designer', label: 'Designer' },
];

export const GENDER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'unisex', label: 'Unisex' },
  { value: 'women', label: 'Women' },
  { value: 'men', label: 'Men' },
];

export const FAMILY_OPTIONS = [
  { value: '', label: 'All Families' },
  { value: 'woody', label: 'Woody' },
  { value: 'amber', label: 'Amber & Resin' },
  { value: 'citrus', label: 'Citrus' },
  { value: 'floral', label: 'Floral' },
  { value: 'oud', label: 'Oud' },
  { value: 'fresh', label: 'Fresh' },
  { value: 'vanilla', label: 'Vanilla' },
  { value: 'warm spicy', label: 'Warm Spicy' },
  { value: 'aromatic', label: 'Aromatic' },
  { value: 'musky', label: 'Musky' },
];

export const CONCENTRATION_PRESETS = [
  { value: '', label: 'Any Strength' },
  { value: 'Extrait', label: 'Extrait de Parfum' },
  { value: 'Eau de Parfum', label: 'Eau de Parfum' },
  { value: 'Eau de Toilette', label: 'Eau de Toilette' },
  { value: 'Cologne', label: 'Eau de Cologne' },
];

export const SEASON_PRESETS = [
  { value: '', label: 'All Seasons', notes: [] as string[] },
  { value: 'humid', label: 'Warm & Humid', notes: ['Bergamot'] },
  { value: 'spring', label: 'Mild Spring', notes: ['Jasmine'] },
  { value: 'autumn', label: 'Crisp Autumn', notes: ['Cedar'] },
  { value: 'winter', label: 'Cold Winter', notes: ['Amber'] },
];

export const VOTE_OPTIONS = [
  { value: '', label: 'All' },
  { value: '10', label: '10+' },
  { value: '100', label: '100+' },
  { value: '500', label: '500+' },
  { value: '1000', label: '1,000+' },
];

export const QUICK_NOTES = [
  'Musk',
  'Vanilla',
  'Jasmine',
  'Bergamot',
  'Amber',
  'Sandalwood',
  'Rose',
];
