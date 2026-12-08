import type { Fragrance } from '../../types/fragrance';

export interface StyleOption {
  id: string;
  label: string;
  accord: string;
  description: string;
}

export const STYLE_OPTIONS: StyleOption[] = [
  { id: 'fresh', label: 'Fresh', accord: 'fresh', description: 'Crisp herbs, green leaves & airy lift' },
  { id: 'citrus', label: 'Citrus', accord: 'citrus', description: 'Sunlit bergamot, neroli & bright peel' },
  { id: 'woody', label: 'Woody', accord: 'woody', description: 'Dry cedar, vetiver & creamy sandalwood' },
  { id: 'amber', label: 'Amber', accord: 'amber', description: 'Resinous labdanum, incense & warm depth' },
  { id: 'gourmand', label: 'Gourmand', accord: 'sweet', description: 'Madagascar vanilla, tonka & roasted cacao' },
  { id: 'floral', label: 'Floral', accord: 'floral', description: 'Velvet rose, iris butter & jasmine petals' },
  { id: 'spicy', label: 'Spicy', accord: 'warm spicy', description: 'Crushed cardamom, saffron & pink pepper' },
  { id: 'aquatic', label: 'Aquatic', accord: 'aquatic', description: 'Sea mineral spray, ozonic breeze & salt' },
];

export const PROFILE_OPTIONS = [
  { id: 'all', label: 'Open to All', description: 'Consider feminine, masculine & unisex creations' },
  { id: 'unisex', label: 'Shared & Unisex', description: 'Balanced compositions worn without gender bounds' },
  { id: 'women', label: 'Feminine-Leaning', description: 'Classically composed women’s & luminous florals' },
  { id: 'men', label: 'Masculine-Leaning', description: 'Structured fougères, woods & tailored spices' },
];

export const OCCASION_OPTIONS = [
  {
    id: 'office',
    label: 'Daily & Office',
    description: 'Polished, breathable composure suited for close quarters',
    boostNotes: ['bergamot', 'cedar', 'vetiver', 'iris', 'white musk', 'lavender'],
    preferAccord: 'aromatic',
  },
  {
    id: 'evening',
    label: 'Evening & Black Tie',
    description: 'Structured presence tailored for night air and formal settings',
    boostNotes: ['amber', 'vanilla', 'oud', 'leather', 'rose', 'tonka', 'incense'],
    preferAccord: 'amber',
  },
  {
    id: 'leisure',
    label: 'Weekend & Casual',
    description: 'Effortless texture you can wear outdoors or on sunlit afternoons',
    boostNotes: ['mandarin', 'fig', 'neroli', 'sage', 'sandalwood', 'cardamom'],
    preferAccord: 'fresh',
  },
  {
    id: 'signature',
    label: 'Distinctive Signature',
    description: 'Layered compositions with recognisable character and versatility',
    boostNotes: ['cardamom', 'sandalwood', 'bergamot', 'ambroxan', 'patchouli'],
    preferAccord: 'woody',
  },
];

export const WEATHER_OPTIONS = [
  {
    id: 'hot',
    label: 'Warm & Humid',
    description: 'Crisp citrus, marine mineral & transparent greens',
    boostNotes: ['lemon', 'bergamot', 'sea salt', 'neroli', 'mint', 'ginger', 'grapefruit'],
  },
  {
    id: 'mild',
    label: 'Spring & Mild Days',
    description: 'Blooming florals, tea leaves & supple soft woods',
    boostNotes: ['jasmine', 'rose', 'iris', 'violet', 'tea', 'musk', 'cedar'],
  },
  {
    id: 'autumn',
    label: 'Crisp Autumn',
    description: 'Dry roots, warm spice, roasted woods & soft leather',
    boostNotes: ['vetiver', 'cardamom', 'cinnamon', 'patchouli', 'cypress', 'guaiac wood'],
  },
  {
    id: 'winter',
    label: 'Cold Winter Nights',
    description: 'Resins, smoked woods, bourbon vanilla & spiced warmth',
    boostNotes: ['vanilla', 'amber', 'benzoin', 'tobacco', 'oud', 'praline', 'tonka bean'],
  },
];

export const AVOIDABLE_NOTES = ['Oud', 'Vanilla', 'Rose', 'Leather', 'Patchouli', 'Lavender', 'Jasmine', 'Coconut'];
export const PREFERRED_NOTE_PICKS = ['Bergamot', 'Sandalwood', 'Cardamom', 'Iris', 'Fig', 'Cedar', 'Vetiver', 'Sea Salt'];

export const STEP_LABELS = [
  'Climate & Families',
  'Materials & Audience',
  'Setting & Exclusions',
];

export interface FinderMatch {
  fragrance: Fragrance;
  reason: string;
  matchedTraits: string[];
}

export function scoreFinderCandidates(
  candidates: Fragrance[],
  params: {
    selectedStyles: string[];
    preferredNotes: string[];
    avoidNotes: string[];
    occasionId: string;
    weatherId: string;
  }
): FinderMatch[] {
  const styleConfigs = STYLE_OPTIONS.filter((s) => params.selectedStyles.includes(s.id));
  const occasion = OCCASION_OPTIONS.find((o) => o.id === params.occasionId) || OCCASION_OPTIONS[3];
  const weather = WEATHER_OPTIONS.find((w) => w.id === params.weatherId) || WEATHER_OPTIONS[2];

  const avoidLower = params.avoidNotes.map((n) => n.toLowerCase());
  const desiredAccords = styleConfigs.map((s) => s.accord.toLowerCase());
  const climateNotes = weather.boostNotes;
  const occasionNotes = occasion.boostNotes;

  const scored: FinderMatch[] = [];

  for (const f of candidates) {
    const lowerNotes = f.allNotes.map((n) => n.toLowerCase());
    const lowerAccords = f.mainAccords.map((a) => a.toLowerCase());

    if (avoidLower.some((bad) => lowerNotes.some((n) => n.includes(bad)))) {
      continue;
    }

    const matchedTraits: string[] = [];

    for (const acc of desiredAccords) {
      if (lowerAccords.some((a) => a.includes(acc))) {
        matchedTraits.push(`${acc} accord`);
      }
    }

    const preferredHits = params.preferredNotes.filter((pn) =>
      lowerNotes.some((n) => n.includes(pn.toLowerCase()))
    );
    if (preferredHits.length > 0) {
      matchedTraits.push(...preferredHits);
    }

    const weatherNoteHits = climateNotes.filter((wn) => lowerNotes.some((n) => n.includes(wn)));
    if (weatherNoteHits.length > 0) {
      matchedTraits.push(...weatherNoteHits.slice(0, 2));
    }

    const occasionHits = occasionNotes.filter((on) => lowerNotes.some((n) => n.includes(on)));
    if (occasionHits.length > 0) {
      matchedTraits.push(...occasionHits.slice(0, 1));
    }

    const uniqueTraits = Array.from(new Set(matchedTraits)).slice(0, 4);
    const reasonParts: string[] = [];
    if (f.mainAccords.length > 0) {
      reasonParts.push(`Built on ${f.mainAccords.slice(0, 3).join(', ')} accords`);
    }
    if (weatherNoteHits.length > 0) {
      reasonParts.push(
        `featuring ${weatherNoteHits.slice(0, 2).join(' and ')} suited to ${weather.label.toLowerCase()}`
      );
    } else if (f.allNotes.length > 0) {
      reasonParts.push(`highlighting ${f.allNotes.slice(0, 3).join(', ')}`);
    }
    if (params.avoidNotes.length > 0) {
      reasonParts.push('free of your excluded notes');
    }

    scored.push({
      fragrance: f,
      reason: `${reasonParts.join(', ')}.`,
      matchedTraits: uniqueTraits,
    });
  }

  scored.sort((a, b) => {
    const scoreDiff = b.matchedTraits.length - a.matchedTraits.length;
    if (scoreDiff !== 0) return scoreDiff;
    return b.fragrance.ratingCount - a.fragrance.ratingCount;
  });

  return scored.slice(0, 8);
}
