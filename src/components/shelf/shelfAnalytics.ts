import { getFragranceAtmosphere } from '../../lib/atmosphere';
import type { Fragrance, ShelfEntry } from '../../types/fragrance';

export const CORE_FAMILY_TARGETS = [
  { id: 'citrus', label: 'Citrus' },
  { id: 'fresh', label: 'Fresh' },
  { id: 'aquatic', label: 'Aquatic' },
  { id: 'floral', label: 'Floral' },
  { id: 'woody', label: 'Woody' },
  { id: 'amber', label: 'Amber' },
  { id: 'spicy', label: 'Spicy' },
  { id: 'gourmand', label: 'Gourmand' },
];

const FRESH_ACCORDS = new Set([
  'citrus',
  'fresh',
  'aquatic',
  'green',
  'aromatic',
  'marine',
  'ozonic',
  'floral',
  'white floral',
  'fresh spicy',
]);

const WARM_ACCORDS = new Set([
  'amber',
  'vanilla',
  'sweet',
  'woody',
  'warm spicy',
  'oud',
  'leather',
  'tobacco',
  'balsamic',
  'smoky',
  'gourmand',
]);

export const BOTANICAL_BAR_COLORS = [
  '#8C5A32',
  '#6C8070',
  '#B5894C',
  '#677A82',
  '#A66E3E',
  '#9E7370',
];

export interface ShelfDiagnostics {
  accordAnalytics: Array<{ accord: string; count: number }>;
  balanceInsight: string;
  topHouse: string;
  mostWorn: string;
  avgRating: string;
  missingFamilies: string[];
  recentWearJournal: Array<{ fragrance: Fragrance; timestamp: string }>;
}

export function computeShelfDiagnostics(entries: ShelfEntry[]): ShelfDiagnostics {
  const counts = new Map<string, number>();
  const houseCounts = new Map<string, number>();
  const atmosphereKeys = new Set<string>();
  let freshHits = 0;
  let warmHits = 0;

  for (const e of entries) {
    houseCounts.set(
      e.fragrance.brandName,
      (houseCounts.get(e.fragrance.brandName) || 0) + 1
    );
    atmosphereKeys.add(getFragranceAtmosphere(e.fragrance).key);
    for (const acc of e.fragrance.mainAccords.slice(0, 3)) {
      const key = acc.toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
      if (FRESH_ACCORDS.has(key)) freshHits += 1;
      if (WARM_ACCORDS.has(key)) warmHits += 1;
    }
  }

  const accordAnalytics = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([accord, count]) => ({
      accord: accord.charAt(0).toUpperCase() + accord.slice(1),
      count,
    }));

  const totalProfile = freshHits + warmHits;
  const warmPct = totalProfile > 0 ? Math.round((warmHits / totalProfile) * 100) : 50;
  const freshPct = totalProfile > 0 ? 100 - warmPct : 50;

  let balanceInsight =
    'Add a few bottles to inspect seasonal accord coverage across your shelf.';
  if (entries.length > 0) {
    if (warmPct >= 70) {
      balanceInsight = `Leans ${warmPct}% warm and resinous. A dry citrus, green, or mineral composition would balance humid-weather wear.`;
    } else if (freshPct >= 70) {
      balanceInsight = `Leans ${freshPct}% fresh and luminous. Consider an amber, dry spice, or resinous extrait for cold evenings.`;
    } else {
      balanceInsight = `Balanced wardrobe profile (${freshPct}% fresh/luminous · ${warmPct}% warm/woody) across seasonal conditions.`;
    }
  }

  const sortedHouses = Array.from(houseCounts.entries()).sort((a, b) => b[1] - a[1]);
  const topHouse = sortedHouses[0] ? `${sortedHouses[0][0]} (${sortedHouses[0][1]})` : '—';

  const mostWornEntry = [...entries]
    .filter((e) => (e.wearCount || 0) > 0)
    .sort((a, b) => (b.wearCount || 0) - (a.wearCount || 0))[0];

  const ratedEntries = entries.filter((e) => typeof e.personalRating === 'number');
  const avgRating =
    ratedEntries.length > 0
      ? (
          ratedEntries.reduce((s, e) => s + (e.personalRating || 0), 0) /
          ratedEntries.length
        ).toFixed(1)
      : '—';

  const missingFamilies = CORE_FAMILY_TARGETS.filter(
    (fam) =>
      !atmosphereKeys.has(fam.id) &&
      !Array.from(counts.keys()).some((acc) => acc.includes(fam.id))
  ).map((f) => f.label);

  const recentWearJournal: Array<{ fragrance: Fragrance; timestamp: string }> = [];
  for (const e of entries) {
    for (const ts of e.wearLog || []) {
      recentWearJournal.push({ fragrance: e.fragrance, timestamp: ts });
    }
  }
  recentWearJournal.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return {
    accordAnalytics,
    balanceInsight,
    topHouse,
    mostWorn: mostWornEntry
      ? `${mostWornEntry.fragrance.name} (${mostWornEntry.wearCount})`
      : 'None logged yet',
    avgRating,
    missingFamilies,
    recentWearJournal,
  };
}
