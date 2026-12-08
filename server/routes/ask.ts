import { GoogleGenAI, Type } from '@google/genai';
import { Router } from 'express';
import { queryCatalogPage } from '../db.js';
import type { FragranceSummary } from '../types.js';

export const askRouter = Router();

interface AskHistoryTurn {
  role: 'user' | 'advisor';
  text: string;
}

interface AskRequestBody {
  question?: string;
  limit?: number | null;
  occasion?: string;
  weather?: string;
  gender?: string;
  excludedNotes?: string[];
  history?: AskHistoryTurn[];
  shelfNames?: string[];
  wishlistNames?: string[];
  compareNames?: string[];
}

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
};

const STOP_WORDS = new Set([
  'find',
  'recommend',
  'recommendation',
  'recommendations',
  'suggest',
  'suggestions',
  'suggestion',
  'give',
  'show',
  'list',
  'tell',
  'want',
  'need',
  'looking',
  'something',
  'anything',
  'perfume',
  'perfumes',
  'fragrance',
  'fragrances',
  'scent',
  'scents',
  'bottle',
  'bottles',
  'cologne',
  'with',
  'without',
  'avoid',
  'exclude',
  'like',
  'similar',
  'best',
  'good',
  'great',
  'nice',
  'please',
  'could',
  'would',
  'should',
  'that',
  'this',
  'what',
  'which',
  'wear',
  'wearing',
  'climate',
  'weather',
  'occasion',
  'limit',
  'only',
  'maximum',
  'under',
  'below',
  'around',
  'about',
  'budget',
  'price',
  'affordable',
  'cheap',
  'inexpensive',
  'expensive',
  'luxury',
  'niche',
  'designer',
  'options',
  'picks',
  'choices',
  'notes',
  'note',
  'accord',
  'accords',
  'instead',
  'more',
  'most',
  'popular',
  'make',
  'them',
  'from',
  'into',
  'your',
  'have',
  'shelf',
  'collection',
  'cabinet',
  'wishlist',
  'taka',
  'dollars',
  'dollar',
  'less',
  'but',
  'not',
]);

const KNOWN_ACCORDS = [
  'woody',
  'citrus',
  'fresh',
  'amber',
  'vanilla',
  'sweet',
  'floral',
  'aromatic',
  'warm spicy',
  'fresh spicy',
  'aquatic',
  'oud',
  'leather',
  'powdery',
  'fruity',
  'earthy',
  'musky',
  'smoky',
  'green',
  'rose',
  'coffee',
  'tobacco',
  'gourmand',
  'marine',
];

const KNOWN_NOTES = [
  'bergamot',
  'vanilla',
  'oud',
  'agarwood',
  'amber',
  'ambergris',
  'ambroxan',
  'musk',
  'white musk',
  'rose',
  'jasmine',
  'iris',
  'violet',
  'lavender',
  'cardamom',
  'saffron',
  'cinnamon',
  'ginger',
  'pink pepper',
  'black pepper',
  'pepper',
  'cedar',
  'sandalwood',
  'vetiver',
  'patchouli',
  'guaiac wood',
  'tonka bean',
  'tonka',
  'praline',
  'coffee',
  'cacao',
  'tobacco',
  'leather',
  'suede',
  'incense',
  'frankincense',
  'myrrh',
  'benzoin',
  'labdanum',
  'neroli',
  'orange blossom',
  'lemon',
  'lime',
  'grapefruit',
  'mandarin',
  'yuzu',
  'apple',
  'fig',
  'pear',
  'plum',
  'cherry',
  'coconut',
  'mint',
  'sage',
  'clary sage',
  'rosemary',
  'tea',
  'green tea',
  'sea salt',
  'cypress',
  'oakmoss',
  'rum',
  'cognac',
  'honey',
  'almond',
];

const VALUE_HOUSES = [
  'Lattafa Perfumes',
  'Armaf',
  'Afnan',
  'French Avenue',
  'Rasasi',
  'Al Haramain Perfumes',
  'Paris Corner',
  'Zara',
  'Lalique',
  'Bentley',
  'Davidoff',
  'Calvin Klein',
  'Versace',
];

function clampLimit(val: number): number {
  return Math.min(15, Math.max(1, Math.round(val)));
}

function parseLimitFromText(text: string): number | null {
  const lower = text.toLowerCase();

  const numericPatterns = [
    /\b(?:top|limit(?:\s+of|\s+to)?|up\s+to|at\s+most|max(?:imum)?(?:\s+of)?|only|just|suggest|recommend|give\s+me|show(?:\s+me)?|list|pick|choose|need|want|find(?:\s+me)?)\s+(\d{1,2})\b/i,
    /\b(\d{1,2})\s+(?:perfumes?|fragrances?|scents?|bottles?|colognes?|options?|suggestions?|recommendations?|picks?|choices?|matches?|results?|ones?)\b/i,
    /\b(\d{1,2})\s+(?:fresh|woody|sweet|warm|citrus|floral|amber|spicy|aquatic|oud|summer|winter|spring|autumn|fall|evening|office|daily|new|affordable|budget|luxury|niche|designer|mens|womens|unisex)\b/i,
  ];

  for (const regex of numericPatterns) {
    const match = lower.match(regex);
    if (match && match[1]) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n >= 1 && n <= 50) {
        return clampLimit(n);
      }
    }
  }

  const wordKeys = Object.keys(WORD_NUMBERS).join('|');
  const wordRegexA = new RegExp(
    `\\b(?:top|limit(?:\\s+of|\\s+to)?|up\\s+to|at\\s+most|only|just|suggest|recommend|give\\s+me|show(?:\\s+me)?|list|find(?:\\s+me)?)\\s+(${wordKeys})\\b`,
    'i'
  );
  const wordRegexB = new RegExp(
    `\\b(${wordKeys})\\s+(?:perfumes?|fragrances?|scents?|bottles?|colognes?|options?|suggestions?|recommendations?|picks?|choices?)\\b`,
    'i'
  );
  const matchA = lower.match(wordRegexA);
  if (matchA && matchA[1] && WORD_NUMBERS[matchA[1].toLowerCase()]) {
    return clampLimit(WORD_NUMBERS[matchA[1].toLowerCase()]);
  }
  const matchB = lower.match(wordRegexB);
  if (matchB && matchB[1] && WORD_NUMBERS[matchB[1].toLowerCase()]) {
    return clampLimit(WORD_NUMBERS[matchB[1].toLowerCase()]);
  }

  return null;
}

function extractBenchmarkQuery(question: string): string | null {
  const match = question.match(
    /\b(?:similar\s+to|close\s+to|reminiscent\s+of|like|alternative(?:s)?\s+to)\s+([a-z0-9'’\-\s]{3,42}?)(?:\s+(?:but|without|with|for|that|except|minus)\b|[.,;!?]|$)/i
  );
  if (!match || !match[1]) return null;
  const candidate = match[1].trim();
  if (/^(?:what|my|your|this|that|it|them|something|anything)$/i.test(candidate)) {
    return null;
  }
  return candidate;
}

interface ParsedIntent {
  requestedLimit: number;
  limitSource: 'ui' | 'prompt' | 'default';
  gender: 'all' | 'men' | 'women' | 'unisex';
  accords: string[];
  notes: string[];
  excludedNotes: string[];
  keywords: string[];
  benchmarkQuery: string | null;
  softerRequested: boolean;
  yearMin?: number;
  yearMax?: number;
  budgetRequested: boolean;
  budgetText: string | null;
  referenceShelf: boolean;
}

function extractAdvisorIntent(body: AskRequestBody, question: string): ParsedIntent {
  const historyUserText = Array.isArray(body.history)
    ? body.history
        .filter((t) => t && t.role === 'user' && typeof t.text === 'string')
        .slice(-2)
        .map((t) => t.text)
        .join(' ')
    : '';

  const combinedText = `${question} ${body.weather || ''} ${body.occasion || ''}`.trim();
  const lowerQuestion = question.toLowerCase();
  const lowerCombined = `${combinedText} ${historyUserText}`.toLowerCase();

  // 1. Determine limit
  const promptLimit = parseLimitFromText(question);
  const uiLimit =
    typeof body.limit === 'number' && Number.isFinite(body.limit) && body.limit >= 1
      ? clampLimit(body.limit)
      : null;

  let requestedLimit = 5;
  let limitSource: 'ui' | 'prompt' | 'default' = 'default';
  if (promptLimit !== null) {
    requestedLimit = promptLimit;
    limitSource = 'prompt';
  } else if (uiLimit !== null) {
    requestedLimit = uiLimit;
    limitSource = 'ui';
  }

  // 2. Gender detection
  let gender: 'all' | 'men' | 'women' | 'unisex' = 'all';
  if (body.gender === 'men' || body.gender === 'women' || body.gender === 'unisex') {
    gender = body.gender;
  }
  if (/\b(for\s+men|men'?s|masculine|manly|pour\s+homme|male|groom|boyfriend|husband)\b/i.test(lowerQuestion)) {
    gender = 'men';
  } else if (/\b(for\s+women|women'?s|feminine|ladies|pour\s+femme|female|bride|girlfriend|wife)\b/i.test(lowerQuestion)) {
    gender = 'women';
  } else if (/\b(unisex|shared|genderless)\b/i.test(lowerQuestion)) {
    gender = 'unisex';
  }

  // 3. Excluded notes & stylistic softening modifiers from prompt + UI
  const excludedSet = new Set<string>(
    Array.isArray(body.excludedNotes)
      ? body.excludedNotes.map((n) => String(n).trim().toLowerCase()).filter(Boolean)
      : []
  );

  const exclusionMatch = lowerQuestion.match(
    /\b(?:without|no|avoid(?:ing)?|exclude|excluding|hate|dislike)\s+([a-z,\s&]+?)(?:[.!?;]|$|\bfor\b|\bin\b|\bunder\b)/i
  );
  if (exclusionMatch && exclusionMatch[1]) {
    for (const note of KNOWN_NOTES) {
      if (exclusionMatch[1].includes(note)) {
        excludedSet.add(note);
      }
    }
    const rawTokens = exclusionMatch[1]
      .split(/[,&]|\band\b|\bor\b/)
      .map((s) => s.trim())
      .filter((s) => s.length > 2 && !STOP_WORDS.has(s));
    for (const tok of rawTokens) {
      if (tok.split(/\s+/).length <= 2) excludedSet.add(tok);
    }
  }

  const softerRequested = /\b(less\s+sharp|softer|smoother|rounder|toned\s+down|not\s+as\s+sharp)\b/i.test(
    lowerQuestion
  );
  if (/\b(less\s+sweet|not\s+sweet|nothing\s+syrupy|no\s+sweetness)\b/i.test(lowerQuestion)) {
    excludedSet.add('vanilla');
    excludedSet.add('praline');
    excludedSet.add('caramel');
  }

  // 4. Desired accords & notes
  const accordSet = new Set<string>();
  const noteSet = new Set<string>();

  for (const acc of KNOWN_ACCORDS) {
    if (lowerCombined.includes(acc) && !excludedSet.has(acc)) {
      accordSet.add(acc === 'gourmand' ? 'sweet' : acc === 'marine' ? 'aquatic' : acc);
    }
  }
  for (const note of KNOWN_NOTES) {
    if (lowerCombined.includes(note) && !excludedSet.has(note)) {
      noteSet.add(note);
    }
  }

  if (softerRequested) {
    noteSet.add('sandalwood');
    noteSet.add('cedar');
  }

  if (/\b(summer|hot|humid|tropical|heat|beach|daytime|sun)\b/i.test(lowerCombined)) {
    if (accordSet.size === 0) {
      accordSet.add('citrus');
      accordSet.add('fresh');
      accordSet.add('aquatic');
    }
  }
  if (/\b(winter|cold|freezing|snow|cozy|night|evening|date|formal|black\s*tie)\b/i.test(lowerCombined)) {
    if (accordSet.size === 0) {
      accordSet.add('amber');
      accordSet.add('warm spicy');
      if (!excludedSet.has('vanilla')) accordSet.add('sweet');
    }
  }
  if (/\b(autumn|fall|crisp|rainy)\b/i.test(lowerCombined)) {
    if (accordSet.size === 0) {
      accordSet.add('woody');
      accordSet.add('warm spicy');
    }
  }
  if (/\b(spring|bloom|mild)\b/i.test(lowerCombined)) {
    if (accordSet.size === 0) {
      accordSet.add('floral');
      accordSet.add('fresh');
    }
  }
  if (/\b(office|work|daily|gym|clean|minimalist)\b/i.test(lowerCombined)) {
    if (accordSet.size === 0) {
      accordSet.add('fresh');
      accordSet.add('aromatic');
      accordSet.add('woody');
    }
  }

  // 5. Year filters
  let yearMin: number | undefined;
  let yearMax: number | undefined;
  if (/\b(2025|2026|new\s+releases?|latest\s+releases?|recent\s+releases?)\b/i.test(lowerQuestion)) {
    yearMin = 2025;
  } else if (/\b(vintage|classic|retro|90s|80s)\b/i.test(lowerQuestion)) {
    yearMax = 2005;
  }

  // 6. Budget detection
  const budgetMatch = question.match(
    /(?:under|below|less\s+than|max|within|around)\s*(?:[$€£৳]|bdt|tk|taka|usd)?\s*\d[\d,]*(?:\s*(?:tk|taka|bdt|dollars|usd))?|\b(?:budget|affordable|cheap|inexpensive|dupe|clone|clones|value)\b/i
  );
  const budgetRequested = Boolean(budgetMatch);
  const budgetText = budgetMatch ? budgetMatch[0].trim() : null;

  // 7. Residual keywords
  const benchmarkQuery = extractBenchmarkQuery(question);
  const rawWords = question
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(
      (w) =>
        w.length > 2 &&
        !/^\d+$/.test(w) &&
        !STOP_WORDS.has(w.toLowerCase()) &&
        !WORD_NUMBERS[w.toLowerCase()] &&
        !excludedSet.has(w.toLowerCase())
    );

  const referenceShelf = /\b(my\s+shelf|my\s+cabinet|my\s+collection|already\s+own|what\s+i\s+have)\b/i.test(
    lowerQuestion
  );

  return {
    requestedLimit,
    limitSource,
    gender,
    accords: Array.from(accordSet),
    notes: Array.from(noteSet),
    excludedNotes: Array.from(excludedSet),
    keywords: Array.from(new Set(rawWords)).slice(0, 4),
    benchmarkQuery,
    softerRequested,
    yearMin,
    yearMax,
    budgetRequested,
    budgetText,
    referenceShelf,
  };
}

async function gatherCatalogMatches(
  intent: ParsedIntent,
  shelfNames: string[]
): Promise<{ items: FragranceSummary[]; benchmarkName: string | null }> {
  const poolSize = Math.min(60, Math.max(24, intent.requestedLimit * 4));
  const poolMap = new Map<string, FragranceSummary>();
  let benchmarkId: string | null = null;
  let benchmarkName: string | null = null;

  const addItems = (list?: FragranceSummary[] | null) => {
    if (!list) return;
    for (const item of list) {
      if (benchmarkId && item.id === benchmarkId) continue;
      if (!poolMap.has(item.id)) {
        poolMap.set(item.id, item);
      }
    }
  };

  // Pass 0: Benchmark reference lookup (e.g. "similar to Terre d'Hermes but less sharp")
  if (intent.benchmarkQuery) {
    const refRes = await queryCatalogPage({
      q: intent.benchmarkQuery,
      sort: 'rating_count_desc',
      page: 1,
      pageSize: 3,
    }).catch(() => null);

    const ref = refRes?.items?.[0];
    if (ref) {
      benchmarkId = ref.id;
      benchmarkName = `${ref.name} (${ref.brandName})`;
      if (intent.accords.length === 0) {
        for (const acc of ref.mainAccords.slice(0, 2)) {
          const cleanAcc = acc.toLowerCase();
          if (!intent.excludedNotes.includes(cleanAcc)) {
            intent.accords.push(cleanAcc);
          }
        }
      }
      if (intent.notes.length === 0) {
        for (const note of ref.allNotes.slice(0, 4)) {
          const cleanNote = note.toLowerCase();
          if (
            !intent.excludedNotes.includes(cleanNote) &&
            !(intent.softerRequested && (cleanNote.includes('pepper') || cleanNote.includes('flint')))
          ) {
            intent.notes.push(cleanNote);
          }
        }
      }
      if (intent.gender === 'all' && (ref.gender === 'men' || ref.gender === 'women' || ref.gender === 'unisex')) {
        intent.gender = ref.gender;
      }
    }
  }

  // Pass 1: Specific fragrance / house search if keywords look like bottle/house lookup
  if (
    !benchmarkId &&
    intent.keywords.length > 0 &&
    intent.accords.length === 0 &&
    intent.notes.length === 0
  ) {
    const res = await queryCatalogPage({
      q: intent.keywords.join(' '),
      gender: intent.gender,
      yearMin: intent.yearMin,
      yearMax: intent.yearMax,
      sort: 'rating_count_desc',
      page: 1,
      pageSize: poolSize,
    }).catch(() => null);
    addItems(res?.items);
  }

  // Pass 2: Accord + Note multi-query
  const accordPromises = intent.accords.slice(0, 2).map((acc) =>
    queryCatalogPage({
      accord: acc,
      notes: intent.notes.slice(0, 2),
      gender: intent.gender,
      yearMin: intent.yearMin,
      yearMax: intent.yearMax,
      minVotes: intent.yearMin ? undefined : 25,
      hasImage: true,
      sort: intent.yearMin ? 'year_desc' : 'rating_count_desc',
      page: 1,
      pageSize: poolSize,
    }).catch(() => null)
  );

  const notePromises =
    intent.accords.length === 0 && intent.notes.length > 0
      ? [
          queryCatalogPage({
            notes: intent.notes.slice(0, 2),
            gender: intent.gender,
            yearMin: intent.yearMin,
            yearMax: intent.yearMax,
            hasImage: true,
            sort: intent.yearMin ? 'year_desc' : 'rating_count_desc',
            page: 1,
            pageSize: poolSize,
          }).catch(() => null),
        ]
      : [];

  const settled = await Promise.all([...accordPromises, ...notePromises]);
  for (const res of settled) {
    addItems(res?.items);
  }

  // Pass 3: Value houses blend when requested
  if (intent.budgetRequested) {
    const valueHouseBatches = await Promise.all(
      VALUE_HOUSES.slice(0, 4).map((brand) =>
        queryCatalogPage({
          brand,
          accord: intent.accords[0],
          gender: intent.gender,
          hasImage: true,
          sort: 'rating_count_desc',
          page: 1,
          pageSize: 8,
        }).catch(() => null)
      )
    );
    const valueItems: FragranceSummary[] = [];
    for (const r of valueHouseBatches) {
      if (r?.items) valueItems.push(...r.items);
    }
    if (valueItems.length > 0) {
      const existing = Array.from(poolMap.values());
      poolMap.clear();
      addItems(valueItems);
      addItems(existing);
    }
  }

  // Pass 4: Broad fallback
  if (poolMap.size < intent.requestedLimit && !benchmarkId) {
    for (const kw of intent.keywords.slice(0, 2)) {
      const res = await queryCatalogPage({
        q: kw,
        gender: intent.gender,
        yearMin: intent.yearMin,
        yearMax: intent.yearMax,
        hasImage: true,
        sort: 'rating_count_desc',
        page: 1,
        pageSize: poolSize,
      }).catch(() => null);
      addItems(res?.items);
    }
  }

  if (poolMap.size < intent.requestedLimit) {
    const fallbackPopular = await queryCatalogPage({
      accord: intent.accords[0],
      gender: intent.gender,
      yearMin: intent.yearMin,
      yearMax: intent.yearMax,
      minVotes: intent.yearMin ? undefined : 100,
      hasImage: true,
      sort: intent.yearMin ? 'year_desc' : 'rating_count_desc',
      page: 1,
      pageSize: poolSize,
    }).catch(() => null);
    addItems(fallbackPopular?.items);
  }

  const shelfLower = new Set(shelfNames.map((s) => s.toLowerCase()));
  const filtered: FragranceSummary[] = [];

  for (const item of poolMap.values()) {
    if (benchmarkId && item.id === benchmarkId) continue;

    const lowerNotes = item.allNotes.map((n) => n.toLowerCase());
    const lowerAccords = item.mainAccords.map((a) => a.toLowerCase());
    const hasExcluded = intent.excludedNotes.some(
      (bad) => lowerNotes.some((n) => n.includes(bad)) || lowerAccords.some((a) => a.includes(bad))
    );
    if (hasExcluded) continue;

    if (!intent.referenceShelf && shelfLower.has(`${item.name} (${item.brandName})`.toLowerCase())) {
      continue;
    }

    filtered.push(item);
  }

  filtered.sort((a, b) => {
    const scoreOf = (f: FragranceSummary) => {
      let score = 0;
      const fAccords = f.mainAccords.map((x) => x.toLowerCase());
      const fNotes = f.allNotes.map((x) => x.toLowerCase());
      for (const acc of intent.accords) {
        if (fAccords[0] && fAccords[0].includes(acc)) score += 9;
        else if (fAccords.slice(0, 3).some((x) => x.includes(acc))) score += 5;
        else if (fAccords.some((x) => x.includes(acc))) score += 2;
      }
      for (const nt of intent.notes) {
        if (fNotes.some((x) => x === nt)) score += 5;
        else if (fNotes.some((x) => x.includes(nt))) score += 2;
      }
      if (intent.softerRequested) {
        if (fNotes.some((n) => n.includes('sandalwood') || n.includes('tonka') || n.includes('iris'))) {
          score += 4;
        }
        if (fNotes.some((n) => n.includes('black pepper') || n.includes('flint'))) {
          score -= 4;
        }
      }
      if (intent.budgetRequested && VALUE_HOUSES.some((h) => h.toLowerCase() === f.brandName.toLowerCase())) {
        score += 4;
      }
      if (f.ratingValue && f.ratingValue >= 4.1) score += 2;
      return score;
    };
    const diff = scoreOf(b) - scoreOf(a);
    if (diff !== 0) return diff;
    return b.ratingCount - a.ratingCount;
  });

  return {
    items: filtered.slice(0, intent.requestedLimit),
    benchmarkName,
  };
}

function buildPerfumerBenchRationale(m: FragranceSummary, intent: ParsedIntent): string {
  const openingNotes =
    m.topNotes.length > 0 ? m.topNotes.slice(0, 3) : m.allNotes.slice(0, 2);
  const drydownNotes =
    m.baseNotes.length > 0
      ? m.baseNotes.slice(0, 3)
      : m.middleNotes.length > 0
      ? m.middleNotes.slice(0, 2)
      : m.allNotes.slice(2, 4);

  const lowerAccords = m.mainAccords.map((a) => a.toLowerCase());
  const isFresh = lowerAccords.some((a) =>
    ['citrus', 'aquatic', 'marine', 'fresh', 'green', 'ozonic'].some((k) => a.includes(k))
  );
  const isDense = lowerAccords.some((a) =>
    ['amber', 'oud', 'sweet', 'vanilla', 'warm spicy', 'leather', 'tobacco', 'honey'].some((k) =>
      a.includes(k)
    )
  );
  const isDryWoody = lowerAccords.some((a) =>
    ['woody', 'earthy', 'aromatic', 'mossy'].some((k) => a.includes(k))
  );

  let texture = 'balanced and textured';
  let tradeoff =
    'Sits composed through mid-day wear without crowding close quarters.';

  if (isFresh && !isDense) {
    texture = 'crisp and transparent';
    tradeoff =
      'Breathes cleanly in warm or humid air, though bright top notes naturally soften into a closer skin scent after a few hours.';
  } else if (isDense && !isFresh) {
    texture = 'resinous and enveloping';
    tradeoff =
      'Offers lingering depth and cold-weather projection, though heavy spraying in heat can quickly turn rich.';
  } else if (isDryWoody) {
    texture = 'dry and structured';
    tradeoff =
      'Stays disciplined rather than syrupy, making it dependable for close office wear and mild transitions.';
  }

  const openingClause =
    openingNotes.length > 0
      ? `The first ten minutes open ${texture} with ${openingNotes.join(', ')}`
      : `Built with a ${texture} ${m.mainAccords.slice(0, 2).join(' and ') || 'balanced'} frame`;

  const drydownClause =
    drydownNotes.length > 0
      ? ` before settling onto ${drydownNotes.join(', ')}`
      : '';

  const climateHook =
    intent.excludedNotes.length > 0
      ? ` Kept clear of ${intent.excludedNotes.join(', ')}.`
      : '';

  const ratingClause =
    m.ratingValue !== null
      ? ` Community record: ${m.ratingValue.toFixed(2)}/5 (${m.ratingCount.toLocaleString()} votes).`
      : '';

  return `${openingClause}${drydownClause}. ${tradeoff}${climateHook}${ratingClause}`.trim();
}

function buildArchiveFallbackResponse(
  question: string,
  intent: ParsedIntent,
  matches: FragranceSummary[],
  benchmarkName: string | null,
  noticeReason: string
) {
  const recommendedNotes = Array.from(
    new Set([
      ...intent.notes,
      ...intent.accords,
      ...matches.flatMap((m) => m.mainAccords.slice(0, 2)),
    ])
  ).slice(0, 6);

  const suggestions = matches
    .slice(0, intent.requestedLimit)
    .map((m) => ({
      name: m.name,
      brand: m.brandName,
      rationale: buildPerfumerBenchRationale(m, intent),
      searchQuery: `${m.name} ${m.brandName}`,
    }));

  const filterSummaryParts: string[] = [];
  if (benchmarkName) filterSummaryParts.push(`anchored near ${benchmarkName}`);
  if (intent.gender !== 'all') filterSummaryParts.push(`${intent.gender} wearing profile`);
  if (intent.accords.length > 0) filterSummaryParts.push(`${intent.accords.join(' and ')} structure`);
  if (intent.notes.length > 0) filterSummaryParts.push(`${intent.notes.join(', ')} at the core`);
  if (intent.yearMin) filterSummaryParts.push(`${intent.yearMin}+ releases`);
  if (intent.excludedNotes.length > 0) {
    filterSummaryParts.push(`holding out ${intent.excludedNotes.join(', ')}`);
  }

  const priceNote = intent.budgetRequested
    ? ' Live retail pricing is not tracked here, so accessible houses known for strong composition value were prioritized.'
    : '';

  const summary =
    matches.length > 0
      ? `Pulled ${matches.length} ${
          matches.length === 1 ? 'bottle' : 'bottles'
        } from the archive (respecting your limit of ${intent.requestedLimit}) for “${question}”${
          filterSummaryParts.length > 0 ? `, ${filterSummaryParts.join(', ')}` : ''
        }. Each pick notes how the opening settles and what to expect in wear—lighter, airier compositions trade raw projection for heat comfort, while denser resinous drydowns ask for restraint indoors.${priceNote}`
      : `Nothing in the indexed archive met every constraint for “${question}” cleanly. Try lifting one excluded note or loosening the year window so we can pull closer structural matches.`;

  return {
    source: 'archive' as const,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    notice: noticeReason,
    requestedLimit: intent.requestedLimit,
    appliedFilters: {
      gender: intent.gender,
      accords: intent.accords,
      notes: intent.notes,
      excludedNotes: intent.excludedNotes,
      yearMin: intent.yearMin ?? null,
    },
    priceNotice: intent.budgetRequested
      ? 'Live store prices are not indexed in FragranceLab yet — value-oriented houses are prioritized where applicable.'
      : null,
    answer: {
      summary,
      recommendedNotes,
      suggestions,
    },
    matchedCatalogItems: matches,
  };
}

askRouter.post('/ask', async (req, res) => {
  const body = (req.body || {}) as AskRequestBody;
  const question = typeof body.question === 'string' ? body.question.trim() : '';

  if (!question) {
    res.status(400).json({ error: 'Please enter an olfactory question or note preference.' });
    return;
  }

  if (question.length > 1000) {
    res.status(400).json({ error: 'Question must be under 1000 characters.' });
    return;
  }

  const shelfNames = Array.isArray(body.shelfNames)
    ? body.shelfNames.map(String).slice(0, 15)
    : [];
  const wishlistNames = Array.isArray(body.wishlistNames)
    ? body.wishlistNames.map(String).slice(0, 15)
    : [];
  const compareNames = Array.isArray(body.compareNames)
    ? body.compareNames.map(String).slice(0, 4)
    : [];

  const intent = extractAdvisorIntent(body, question);
  const { items: matchedCatalogItems, benchmarkName } = await gatherCatalogMatches(
    intent,
    shelfNames
  );

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.json(
      buildArchiveFallbackResponse(
        question,
        intent,
        matchedCatalogItems,
        benchmarkName,
        'Archive Consultation Mode — set GEMINI_API_KEY in Settings > Secrets to enable conversational AI perfumer prose alongside these live archive matches.'
      )
    );
    return;
  }

  try {
    const historyBlock =
      Array.isArray(body.history) && body.history.length > 0
        ? `Recent Consultation Turns:\n${body.history
            .slice(-6)
            .map((t) => `${t.role === 'user' ? 'Client' : 'Advisor'}: ${String(t.text).slice(0, 350)}`)
            .join('\n')}`
        : '';

    const shelfContext =
      shelfNames.length > 0 ? `Client's Shelf: ${shelfNames.join(', ')}` : 'Client Shelf: empty';
    const wishlistContext =
      wishlistNames.length > 0
        ? `Client's Wishlist: ${wishlistNames.join(', ')}`
        : 'Client Wishlist: empty';
    const compareContext =
      compareNames.length > 0 ? `Currently Comparing: ${compareNames.join(', ')}` : '';

    const constraintsContext = [
      `Exact suggestion limit requested: ${intent.requestedLimit} (return at most ${intent.requestedLimit} suggestions, ideally exactly ${intent.requestedLimit} unless the user is asking a purely conceptual question without perfume recommendations).`,
      benchmarkName ? `Benchmark scent referenced: ${benchmarkName}.` : '',
      intent.softerRequested
        ? 'Client explicitly asked for a smoother, less sharp variation—prioritize rounded woods, sandalwood, cedar, or warm resins over biting pepper/flint.'
        : '',
      intent.gender !== 'all' ? `Preferred gender profile: ${intent.gender}.` : '',
      body.weather && body.weather !== 'Any weather' ? `Climate: ${body.weather}.` : '',
      body.occasion && body.occasion !== 'Any occasion' ? `Occasion: ${body.occasion}.` : '',
      intent.excludedNotes.length > 0
        ? `STRICTLY EXCLUDED NOTES (do NOT suggest perfumes dominated by these): ${intent.excludedNotes.join(', ')}.`
        : '',
      intent.budgetRequested
        ? `Client mentioned a budget or price constraint (${intent.budgetText}). State clearly that FragranceLab does not track live retail pricing, avoid inventing exact price numbers, and highlight accessible / high-value houses where appropriate.`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const groundedRecords =
      matchedCatalogItems.length > 0
        ? `Verified Indexed Archive Matches (prioritize recommending from this exact grounded list):\n${matchedCatalogItems
            .map(
              (f) =>
                `- ${f.name} by ${f.brandName} (${f.releaseYear || 'n/a'}, ${f.gender}, accords: ${
                  f.mainAccords.slice(0, 4).join(', ') || 'n/a'
                }, notes: ${f.allNotes.slice(0, 8).join(', ')}, rating: ${
                  f.ratingValue ? `${f.ratingValue.toFixed(2)} (${f.ratingCount})` : 'n/a'
                })`
            )
            .join('\n')}`
        : 'No narrow catalog matches surfaced for these keywords.';

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        historyBlock,
        `Current Request: ${question}`,
        constraintsContext,
        shelfContext,
        wishlistContext,
        compareContext,
        groundedRecords,
      ]
        .filter(Boolean)
        .join('\n\n'),
      config: {
        systemInstruction:
          'You are FragranceLab’s Olfactory Advisor, a candid fragrance archivist. Speak with understated precision rather than marketing fluff: describe how a scent opens in the first ten minutes, its texture on skin (dry, powdery, brisk, resinous, or sweet), how it behaves in real heat or cold, and honest wear trade-offs (for instance, bright citruses trading longevity for lift, or dense amber/oud trails feeling heavy indoors). Whenever the client asks for fragrance suggestions and sets a numeric limit, ALWAYS respect that exact maximum count in suggestions. Ground every bottle and note strictly in the Verified Indexed Archive Matches provided, obey excluded notes strictly, and never invent retail prices, unlisted notes, release years, perfumers, or catalog counts.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          required: ['summary', 'recommendedNotes', 'suggestions'],
          properties: {
            summary: {
              type: Type.STRING,
              description:
                'Concise, factual guidance (2-4 sentences) noting texture, climate fit, and wear trade-offs.',
            },
            recommendedNotes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Key olfactory notes or accords to explore.',
            },
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ['name', 'brand', 'rationale', 'searchQuery'],
                properties: {
                  name: { type: Type.STRING },
                  brand: { type: Type.STRING },
                  rationale: {
                    type: Type.STRING,
                    description:
                      'Factual bench note: opening impression, drydown character, and climate/longevity trade-off.',
                  },
                  searchQuery: { type: Type.STRING },
                },
              },
              description: `Up to ${intent.requestedLimit} tailored fragrance suggestions matching the requested limit.`,
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim()) as {
      summary?: string;
      recommendedNotes?: string[];
      suggestions?: Array<{
        name: string;
        brand: string;
        rationale: string;
        searchQuery: string;
      }>;
    };

    const wantsSuggestions =
      /\b(suggest|recommend|give|show|list|find|top|pick|best|perfumes?|scents?|fragrances?|options?|similar|like)\b/i.test(
        question
      );
    const catalogLookup = new Map<string, FragranceSummary>();
    for (const item of matchedCatalogItems) {
      catalogLookup.set(`${item.name.toLowerCase()}::${item.brandName.toLowerCase()}`, item);
      catalogLookup.set(item.name.toLowerCase(), item);
    }

    let cappedSuggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions
          .filter((s) => {
            if (!s || typeof s.name !== 'string' || typeof s.brand !== 'string') return false;
            const hay = `${s.name} ${s.rationale || ''}`.toLowerCase();
            if (intent.excludedNotes.some((ex) => hay.includes(ex))) return false;
            if (matchedCatalogItems.length > 0) {
              const exact = catalogLookup.get(`${s.name.toLowerCase()}::${s.brand.toLowerCase()}`) ||
                catalogLookup.get(s.name.toLowerCase());
              return Boolean(exact);
            }
            return true;
          })
          .map((s) => {
            const matched =
              catalogLookup.get(`${s.name.toLowerCase()}::${s.brand.toLowerCase()}`) ||
              catalogLookup.get(s.name.toLowerCase());
            return {
              name: matched ? matched.name : s.name.trim(),
              brand: matched ? matched.brandName : s.brand.trim(),
              rationale: String(s.rationale || '').trim(),
              searchQuery: matched ? `${matched.name} ${matched.brandName}` : String(s.searchQuery || `${s.name} ${s.brand}`).trim(),
            };
          })
          .slice(0, intent.requestedLimit)
      : [];

    if (cappedSuggestions.length === 0 && wantsSuggestions && matchedCatalogItems.length > 0) {
      cappedSuggestions = matchedCatalogItems.slice(0, intent.requestedLimit).map((m) => ({
        name: m.name,
        brand: m.brandName,
        rationale: buildPerfumerBenchRationale(m, intent),
        searchQuery: `${m.name} ${m.brandName}`,
      }));
    }

    res.json({
      source: 'gemini' as const,
      aiConfigured: true,
      notice: null,
      requestedLimit: intent.requestedLimit,
      appliedFilters: {
        gender: intent.gender,
        accords: intent.accords,
        notes: intent.notes,
        excludedNotes: intent.excludedNotes,
        yearMin: intent.yearMin ?? null,
      },
      priceNotice: intent.budgetRequested
        ? 'Live retail prices are not indexed in FragranceLab — value-oriented houses are prioritized where applicable.'
        : null,
      answer: {
        summary:
          parsed.summary ||
          `Selected ${cappedSuggestions.length || matchedCatalogItems.length} matches from the indexed archive.`,
        recommendedNotes: Array.isArray(parsed.recommendedNotes) ? parsed.recommendedNotes : [],
        suggestions: cappedSuggestions,
      },
      matchedCatalogItems: matchedCatalogItems.slice(0, intent.requestedLimit),
    });
  } catch {
    res.json(
      buildArchiveFallbackResponse(
        question,
        intent,
        matchedCatalogItems,
        benchmarkName,
        'Live AI commentary is temporarily busy; showing verified archive matches tailored to your exact request and limit.'
      )
    );
  }
});
