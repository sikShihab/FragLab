import type { Fragrance } from '../../types/fragrance';

export type PyramidTier = 'top' | 'heart' | 'base' | null;
export type DetailTab = 'dossier' | '3d' | 'fingerprint';

export function buildTastingObservation(
  detail: Fragrance,
  top: string[],
  base: string[]
): string {
  const accords = detail.mainAccords.slice(0, 3).map((a) => a.toLowerCase());
  const openingLead = top.slice(0, 2).join(' and ');
  const baseAnchor = base.slice(0, 2).join(' and ');

  const isSweetHeavy = accords.some((a) =>
    ['sweet', 'vanilla', 'gourmand', 'caramel', 'amber'].some((k) => a.includes(k))
  );
  const isFreshAiry = accords.some((a) =>
    ['citrus', 'aquatic', 'fresh', 'green', 'marine', 'ozonic'].some((k) =>
      a.includes(k)
    )
  );
  const isDryWood = accords.some((a) =>
    ['woody', 'earthy', 'mossy', 'aromatic'].some((k) => a.includes(k))
  );

  const parts: string[] = [];
  if (openingLead) {
    parts.push(`The opening leans on ${openingLead}`);
  } else if (accords[0]) {
    parts.push(`Opens directly into a ${accords[0]} register`);
  }

  if (baseAnchor) {
    parts.push(
      `before settling over ${baseAnchor} in the drydown${
        isDryWood && !isSweetHeavy ? ' with a dry, un-syrupy finish' : ''
      }.`
    );
  } else if (parts.length > 0) {
    parts.push('.');
  }

  if (isSweetHeavy && !isFreshAiry) {
    parts.push(
      'With noticeable warmth in the base, it fares best in cooler air or measured sprays.'
    );
  } else if (isFreshAiry && !isSweetHeavy) {
    parts.push(
      'Built for air and higher temperatures, offering clean lift rather than a heavy trail.'
    );
  }

  return parts.join(' ').replace(/\s+\./g, '.');
}

export function inferConcentrationLabel(
  name: string,
  scentoConcentration: string | null | undefined
): string | null {
  if (scentoConcentration) return scentoConcentration;
  const lower = name.toLowerCase();
  if (lower.includes('extrait')) return 'Extrait de Parfum';
  if (lower.includes('eau de parfum') || /\bedp\b/.test(lower)) return 'Eau de Parfum';
  if (lower.includes('eau de toilette') || /\bedt\b/.test(lower)) return 'Eau de Toilette';
  if (lower.includes('eau de cologne') || lower.includes('cologne')) return 'Eau de Cologne';
  if (lower.includes('parfum')) return 'Parfum';
  return null;
}
