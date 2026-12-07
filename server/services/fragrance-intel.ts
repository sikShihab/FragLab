import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { FragranceClassification, FragranceRelationLink, FragranceSummary } from '../types.js';

const SQLITE_DB_PATH = path.resolve(process.cwd(), 'data', 'fragrancelab.db');

export const NICHE_HOUSES = new Set([
  'creed',
  'parfums de marly',
  'maison francis kurkdjian',
  'xerjoff',
  'amouage',
  'byredo',
  'diptyque',
  'le labo',
  'initio parfums prives',
  'by kilian',
  'kilian',
  'nishane',
  'frederic malle',
  'editions de parfums frederic malle',
  'serge lutens',
  'penhaligon s',
  'penhaligons',
  'mancera',
  'montale',
  'maison crivelli',
  'marc antoine barrois',
  'memo paris',
  'acqua di parma',
  'zoologist perfumes',
  'tiziana terenzi',
  'orto parisi',
  'nasomatto',
  'roja dove',
  'roja parfums',
  'clive christian',
  'ex nihilo',
  'bdk parfums',
  'juliette has a gun',
  'giardini di toscana',
  'stephane humbert lucas 777',
  'pineward perfumes',
  'imaginary authors',
  'zaharoff',
  'atelier cologne',
  'bond no 9',
  'etats libres d orange',
  'etat libre d orange',
  'hermann a mes cotes',
  'histoires de parfums',
  'l artisan parfumeur',
  'lartisans parfumeur',
  'matiere premiere',
  'mfk',
  'molton brown',
  'ormonde jayne',
  'profumum roma',
  'sospiro perfumes',
  'the harmonist',
  'vilhelm parfumerie',
  'mind games',
  'kayali fragrances',
  'dedcool',
  'snif',
  'commoditiy',
  'commodity',
  'd s and durga',
  'ds and durga',
  'the maker',
  'ellis brooklyn',
  'boy smells',
  'fugazzi',
  'electimuss',
  'thameen',
  'floraiku',
  'maison mataha',
  'new notes',
  'bortnikoff',
  'areeJ le dore',
  'areej le dore',
  'francesca bianchi',
  'olympic orchids',
  'alkemia perfumes',
  'solstice scents',
  'kajal',
  'attar collection',
  'widian',
  'the spirit of dubai',
  'navitus parfums',
]);

export const DUPE_HOUSES = new Set([
  'armaf',
  'lattafa perfumes',
  'lattafa',
  'afnan',
  'maison alhambra',
  'french avenue',
  'fragrance world',
  'paris corner',
  'khadlaj perfumes',
  'khadlaj',
  'rayhaan',
  'rasasi',
  'al haramain perfumes',
  'al haramain',
  'arabiyat prestige',
  'zimaya',
  'alexandria fragrances',
  'dumont',
  'ard al zaafaran',
  'orientica premium',
  'orientica',
  'dua fragrances',
  'the dua brand',
  'oakcha',
  'dossier',
  'montagne parfums',
  'al wataniah',
  'asdaaf',
  'emir',
  'pendora scents',
  'north stag',
  'la rive',
  'reyane tradition',
  'emper',
  'rue broca',
  'lorenzzo',
  'just jack',
  'riiffs',
  'riiffs perfumes',
  'sapil',
  'swiss arabian',
  'ajmal',
]);

export const DESIGNER_HOUSES = new Set([
  'dior',
  'christian dior',
  'chanel',
  'yves saint laurent',
  'ysl',
  'tom ford',
  'giorgio armani',
  'emporio armani',
  'jean paul gaultier',
  'prada',
  'valentino',
  'versace',
  'guerlain',
  'hermes',
  'givenchy',
  'lancome',
  'mugler',
  'thierry mugler',
  'paco rabanne',
  'rabanne',
  'burberry',
  'carolina herrera',
  'viktor and rolf',
  'dolce and gabbana',
  'narciso rodriguez',
  'chloe',
  'gucci',
  'calvin klein',
  'hugo boss',
  'issey miyake',
  'kenzo',
  'bvlgari',
  'bulgari',
  'jo malone london',
  'cartier',
  'louis vuitton',
  'montblanc',
  'ralph lauren',
  'yves rocher',
  'azzaro',
  'coach',
  'lacoste fragrances',
  'lacoste',
  'moschino',
  'nina ricci',
  'rochas',
  'lalique',
  'ferragamo',
  'salvatore ferragamo',
  'balenciaga',
  'bottega veneta',
  'celine',
  'loewe',
  'marni',
  'maison martin margiela',
  'maison margiela',
  'marc jacobs',
  'michael kors',
  'coach',
  'ariana grande',
  'billie eilish',
  'britney spears',
  'davidoff',
  'elizabeth arden',
  'lanvin',
  'lolita lempicka',
  'cacharel',
  'sol de janeiro',
  'zara',
  'donna karan',
  'dkny',
  'este lauder',
  'estee lauder',
  'clinique',
  'shiseido',
]);

interface LineageSeed {
  og: { brand: string; name: string; aliases?: string[] };
  dupes: Array<{ brand: string; name: string; aliases?: string[]; relation?: string }>;
}

// Verified real-world OG <-> Dupe / Inspired lineage pairs resolved dynamically against the database
const LINEAGE_SEEDS: LineageSeed[] = [
  {
    og: { brand: 'Creed', name: 'Aventus' },
    dupes: [
      { brand: 'Armaf', name: 'Club de Nuit Intense Man', relation: 'Birch-smoke pineapple DNA' },
      { brand: 'Afnan', name: 'Supremacy Not Only Intense', relation: 'Darker oakmoss-cassis take' },
      { brand: 'Afnan', name: "Supremacy Collector's Edition", aliases: ['Supremacy Collectors Edition'], relation: 'White-floral & smoked pineapple riff' },
      { brand: 'Al Haramain Perfumes', name: "L'Aventure", aliases: ['LAventure'], relation: 'Bright lemon-woods interpretation' },
      { brand: 'Montblanc', name: 'Explorer', relation: 'Bergamot-ambroxan designer sibling' },
    ],
  },
  {
    og: { brand: 'Maison Francis Kurkdjian', name: 'Baccarat Rouge 540' },
    dupes: [
      { brand: 'Armaf', name: 'Club de Nuit Untold', relation: 'Saffron-amberwood crystal match' },
      { brand: 'Lattafa Perfumes', name: 'Ana Abiyedh Rouge', relation: 'Airy saffron-musk alternative' },
      { brand: 'Ariana Grande', name: 'Cloud', relation: 'Creamy coconut-praline sibling' },
    ],
  },
  {
    og: { brand: 'By Kilian', name: "Angels' Share", aliases: ['Angels Share'] },
    dupes: [
      { brand: 'Lattafa Perfumes', name: 'Khamrah', relation: 'Cinnamon-date gourmand twist' },
      { brand: 'Lattafa Perfumes', name: 'Khamrah Qahwa', relation: 'Roasted coffee-cardamom twist' },
      { brand: 'French Avenue', name: 'Royal Blend Vintage', aliases: ['Royal Blend'], relation: 'Cognac-plum resinous match' },
    ],
  },
  {
    og: { brand: 'Parfums de Marly', name: 'Layton' },
    dupes: [
      { brand: 'Al Haramain Perfumes', name: 'Detour Noir Intense', aliases: ['Detour Noir Exclusif', 'Detour Noir'], relation: 'Spiced apple-vanilla cardamom match' },
    ],
  },
  {
    og: { brand: 'Parfums de Marly', name: 'Delina' },
    dupes: [
      { brand: 'Armaf', name: 'Club de Nuit White Imperiale', aliases: ['Club de Nuit Imperiale'], relation: 'Lychee-rose-incense interpretation' },
    ],
  },
  {
    og: { brand: 'Parfums de Marly', name: 'Althair' },
    dupes: [
      { brand: 'French Avenue', name: 'Liquid Brun Limited Edition', aliases: ['Liquid Brun'], relation: 'Orange-blossom bourbon vanilla match' },
    ],
  },
  {
    og: { brand: 'Tom Ford', name: 'Tobacco Vanille' },
    dupes: [
      { brand: 'Al Haramain Perfumes', name: 'Amber Oud Tobacco Edition', relation: 'Clove-leaf tobacco & vanilla match' },
    ],
  },
  {
    og: { brand: 'Tom Ford', name: 'Oud Wood' },
    dupes: [
      { brand: 'Maison Alhambra', name: 'Woody Oud', relation: 'Rosewood-cardamom dry oud match' },
    ],
  },
  {
    og: { brand: 'Initio Parfums Prives', name: 'Oud for Greatness' },
    dupes: [
      { brand: 'Lattafa Perfumes', name: "Bade'e Al Oud Oud for Glory", relation: 'Saffron-nutmeg agarwood match' },
      { brand: 'Afnan', name: 'Supremacy in Oud', relation: 'Sweetened saffron-oud interpretation' },
    ],
  },
  {
    og: { brand: 'Xerjoff', name: 'Erba Pura' },
    dupes: [
      { brand: 'Al Haramain Perfumes', name: 'Amber Oud Gold Edition', relation: 'Tropical fruit-white musk powerhouse' },
      { brand: 'Lattafa Perfumes', name: 'Ana Abiyedh', relation: 'Musky pear-amber alternative' },
    ],
  },
  {
    og: { brand: 'Dior', name: 'Sauvage Elixir' },
    dupes: [
      { brand: 'Lattafa Perfumes', name: 'Asad', relation: 'Black pepper-licorice-amber elixir match' },
    ],
  },
  {
    og: { brand: 'Jean Paul Gaultier', name: 'Ultra Male' },
    dupes: [
      { brand: 'Afnan', name: '9pm', relation: 'Pear-cinnamon-vanilla club DNA' },
      { brand: 'Rayhaan', name: 'Rayhaan Lion', aliases: ['Lion'], relation: 'Spiced lavender-vanilla alternative' },
    ],
  },
  {
    og: { brand: 'Jean Paul Gaultier', name: 'Le Male Elixir' },
    dupes: [
      { brand: 'Rayhaan', name: 'Rayhaan Elixir', aliases: ['Nocturno Elixir', 'Elixir'], relation: 'Honeyed mint-tobacco-tonka match' },
    ],
  },
  {
    og: { brand: 'Louis Vuitton', name: 'Pacific Chill' },
    dupes: [
      { brand: 'Rayhaan', name: 'Pacific Aura', relation: 'Mint-citron-fig summer match' },
    ],
  },
  {
    og: { brand: 'Louis Vuitton', name: 'Imagination' },
    dupes: [
      { brand: 'Zara', name: 'Sunrise on the Red Sand Dunes', relation: 'Ginger-neroli black tea interpretation' },
    ],
  },
  {
    og: { brand: 'Giardini Di Toscana', name: 'Bianco Latte' },
    dupes: [
      { brand: 'Lattafa Perfumes', name: 'Eclaire', relation: 'Caramel-milk-coumarin lactonic match' },
    ],
  },
  {
    og: { brand: 'Bvlgari', name: 'Tygar' },
    dupes: [
      { brand: 'Afnan', name: 'Turathi Blue', relation: 'Grapefruit-ambroxan woody match' },
    ],
  },
  {
    og: { brand: 'Yves Saint Laurent', name: 'Babycat' },
    dupes: [
      { brand: 'PARIS CORNER', name: 'Rifaaqat', aliases: ['Rifaaqat Adorn'], relation: 'Saffron-suede-vanilla incense match' },
    ],
  },
  {
    og: { brand: 'Tom Ford', name: 'Tuscan Leather' },
    dupes: [
      { brand: 'Rasasi', name: 'La Yuqawam Homme', relation: 'Raspberry-thyme saffron leather match' },
    ],
  },
  {
    og: { brand: 'Creed', name: 'Green Irish Tweed' },
    dupes: [
      { brand: 'Armaf', name: 'Tres Nuit', relation: 'Verbena-violet leaf-ambergris match' },
      { brand: 'Al Haramain Perfumes', name: "L'Aventure Knight", relation: 'Green tea-iris fougere match' },
    ],
  },
  {
    og: { brand: 'Creed', name: 'Silver Mountain Water' },
    dupes: [
      { brand: 'Armaf', name: 'Club de Nuit Sillage', relation: 'Metallic ink-blackcurrant tea match' },
    ],
  },
  {
    og: { brand: 'Creed', name: 'Millesime Imperial' },
    dupes: [
      { brand: 'Armaf', name: 'Club de Nuit Milestone', relation: 'Sea-salt watermelon iris match' },
    ],
  },
  {
    og: { brand: 'Giorgio Armani', name: 'Acqua di Gio' },
    dupes: [
      { brand: 'Lattafa Perfumes', name: 'Suqraat', relation: 'Bergamot-incense marine match' },
    ],
  },
  {
    og: { brand: 'Tom Ford', name: 'Lost Cherry' },
    dupes: [
      { brand: 'Maison Alhambra', name: 'Lovely Cherie', relation: 'Bitter almond-sour cherry match' },
    ],
  },
  {
    og: { brand: 'Dior', name: 'Sauvage' },
    dupes: [
      { brand: 'Armaf', name: 'Ventana Pour Homme', relation: 'Calabrian bergamot-ambroxan match' },
      { brand: 'Afnan', name: 'Modest Pour Homme Une', relation: 'Peppery lavender-ambroxan match' },
    ],
  },
  {
    og: { brand: 'Chanel', name: 'Bleu de Chanel' },
    dupes: [
      { brand: 'Armaf', name: 'Club de Nuit Iconic', aliases: ['Tag-Him'], relation: 'Grapefruit-incense woody amber match' },
    ],
  },
];

// Notable OG benchmark fragrances even if a specific dupe isn't mapped yet
const EXTRA_OG_SIGNATURES = [
  ['dior', 'sauvage'],
  ['chanel', 'bleu de chanel'],
  ['creed', 'aventus'],
  ['maison francis kurkdjian', 'baccarat rouge 540'],
  ['tom ford', 'tobacco vanille'],
  ['tom ford', 'oud wood'],
  ['tom ford', 'lost cherry'],
  ['tom ford', 'ombre leather'],
  ['parfums de marly', 'layton'],
  ['parfums de marly', 'delina'],
  ['parfums de marly', 'herod'],
  ['by kilian', "angels' share"],
  ['xerjoff', 'xj 1861 naxos'],
  ['xerjoff', 'erba pura'],
  ['initio parfums prives', 'side effect'],
  ['initio parfums prives', 'oud for greatness'],
  ['nishane', 'hacivat'],
  ['nishane', 'ani'],
  ['le labo', 'santal 33'],
  ['maison martin margiela', 'by the fireplace'],
  ['maison martin margiela', 'jazz club'],
  ['yves saint laurent', 'libre'],
  ['yves saint laurent', 'la nuit de l\'homme'],
  ['yves saint laurent', 'y eau de parfum'],
  ['giorgio armani', 'acqua di gio'],
  ['giorgio armani', 'emporio armani stronger with you intensely'],
  ['jean paul gaultier', 'le male'],
  ['jean paul gaultier', 'ultra male'],
  ['jean paul gaultier', 'le male elixir'],
  ['louis vuitton', 'imagination'],
  ['louis vuitton', 'pacific chill'],
  ['louis vuitton', 'ombre nomade'],
  ['bvlgari', 'tygar'],
  ['giardini di toscana', 'bianco latte'],
  ['burberry', 'goddess'],
  ['amouage', 'interlude man'],
  ['amouage', 'reflection man'],
  ['viktor&rolf', 'spicebomb extreme'],
  ['prada', 'l\'homme'],
  ['guerlain', 'shalimar'],
  ['chanel', 'chanel no 5 parfum'],
  ['mugler', 'alien'],
  ['mugler', 'angel'],
];

export function normalizeBrandKey(raw: string): string {
  return String(raw || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeFragranceKey(raw: string): string {
  return normalizeBrandKey(raw);
}

interface LineageCache {
  ogById: Map<string, FragranceRelationLink[]>;
  dupeToOgById: Map<string, FragranceRelationLink>;
  ogIds: Set<string>;
  dupeIds: Set<string>;
  builtAt: number;
}

let lineageCache: LineageCache | null = null;

export function invalidateIntelCaches(): void {
  lineageCache = null;
}

function resolveRowMatch(
  db: DatabaseSync,
  brand: string,
  name: string,
  aliases: string[] = []
): { id: string; name: string; brandName: string } | null {
  const brandNorm = normalizeBrandKey(brand);
  const candidates = [name, ...aliases].map((n) => n.trim()).filter(Boolean);

  for (const candidate of candidates) {
    const cleanBrand = brand.replace(/['’]/g, '').trim();
    const row = db
      .prepare(
        `SELECT id, name, brand_name FROM fragrances
         WHERE (lower(brand_name) = lower(?) OR lower(brand_name) LIKE ?)
           AND lower(name) = lower(?)
         ORDER BY rating_count DESC LIMIT 1`
      )
      .get(brand, `%${cleanBrand.toLowerCase()}%`, candidate) as
      | { id: string; name: string; brand_name: string }
      | undefined;

    if (row) {
      return { id: row.id, name: row.name, brandName: row.brand_name };
    }
  }

  // Fallback LIKE search on name for accented/punctuation variants
  for (const candidate of candidates) {
    const firstWord = brandNorm.split(' ')[0] || brandNorm;
    const rows = db
      .prepare(
        `SELECT id, name, brand_name, rating_count FROM fragrances
         WHERE lower(brand_name) LIKE ? AND lower(name) LIKE ?
         ORDER BY rating_count DESC LIMIT 6`
      )
      .all(`%${firstWord}%`, `%${candidate.toLowerCase().replace(/['’]/g, '')}%`) as Array<{
      id: string;
      name: string;
      brand_name: string;
      rating_count: number;
    }>;

    const exactish = rows.find((r) => {
      const rb = normalizeBrandKey(r.brand_name);
      const rn = normalizeFragranceKey(r.name);
      return (
        (rb === brandNorm || rb.includes(brandNorm) || brandNorm.includes(rb)) &&
        (rn === normalizeFragranceKey(candidate) || rn.startsWith(normalizeFragranceKey(candidate)))
      );
    });
    if (exactish) {
      return { id: exactish.id, name: exactish.name, brandName: exactish.brand_name };
    }
  }

  return null;
}

function getLineageCache(): LineageCache {
  if (lineageCache && Date.now() - lineageCache.builtAt < 10 * 60 * 1000) {
    return lineageCache;
  }

  const ogById = new Map<string, FragranceRelationLink[]>();
  const dupeToOgById = new Map<string, FragranceRelationLink>();
  const ogIds = new Set<string>();
  const dupeIds = new Set<string>();

  if (fs.existsSync(SQLITE_DB_PATH)) {
    try {
      const db = new DatabaseSync(SQLITE_DB_PATH, { readOnly: true });
      for (const seed of LINEAGE_SEEDS) {
        const ogRow = resolveRowMatch(db, seed.og.brand, seed.og.name, seed.og.aliases);
        if (!ogRow) continue;
        ogIds.add(ogRow.id);

        const resolvedDupes: FragranceRelationLink[] = [];
        for (const d of seed.dupes) {
          const dupeRow = resolveRowMatch(db, d.brand, d.name, d.aliases);
          if (!dupeRow || dupeRow.id === ogRow.id) continue;
          dupeIds.add(dupeRow.id);
          resolvedDupes.push({
            id: dupeRow.id,
            name: dupeRow.name,
            brandName: dupeRow.brandName,
            relation: d.relation || 'Inspired alternative',
          });
          if (!dupeToOgById.has(dupeRow.id)) {
            dupeToOgById.set(dupeRow.id, {
              id: ogRow.id,
              name: ogRow.name,
              brandName: ogRow.brandName,
              relation: d.relation || 'Original blueprint',
            });
          }
        }
        if (resolvedDupes.length > 0) {
          ogById.set(ogRow.id, resolvedDupes);
        }
      }

      for (const [b, n] of EXTRA_OG_SIGNATURES) {
        const row = resolveRowMatch(db, b, n);
        if (row) ogIds.add(row.id);
      }

      db.close();
    } catch {
      // ignore lineage lookup error if DB not ready yet
    }
  }

  lineageCache = { ogById, dupeToOgById, ogIds, dupeIds, builtAt: Date.now() };
  return lineageCache;
}

export function classifyBrandTier(brandName: string, country?: string | null): 'niche' | 'designer' | 'dupe' | 'atelier' {
  const norm = normalizeBrandKey(brandName);
  if (DUPE_HOUSES.has(norm)) return 'dupe';
  if (NICHE_HOUSES.has(norm)) return 'niche';
  if (DESIGNER_HOUSES.has(norm)) return 'designer';

  // Partial check for multi-word / sub-brand variations (e.g. "maison alhambra", "lattafa", "french avenue")
  for (const d of DUPE_HOUSES) {
    if (norm === d || norm.startsWith(`${d} `)) return 'dupe';
  }
  for (const n of NICHE_HOUSES) {
    if (norm === n || norm.startsWith(`${n} `)) return 'niche';
  }
  for (const g of DESIGNER_HOUSES) {
    if (norm === g || norm.startsWith(`${g} `)) return 'designer';
  }

  if (country === 'UAE' || country === 'United Arab Emirates') {
    return 'dupe';
  }
  return 'atelier';
}

export function enrichFragranceClassification(fragrance: FragranceSummary): FragranceSummary {
  const cache = getLineageCache();
  const tier = classifyBrandTier(fragrance.brandName, fragrance.country);
  const dupes = cache.ogById.get(fragrance.id);
  const inspiredBy = cache.dupeToOgById.get(fragrance.id);

  const isDupe = tier === 'dupe' || Boolean(inspiredBy) || cache.dupeIds.has(fragrance.id);
  const isOg = Boolean(dupes && dupes.length > 0) || cache.ogIds.has(fragrance.id) || (!isDupe && fragrance.ratingCount >= 7500);
  const isPopular = fragrance.ratingCount >= 3000;
  const isTrending =
    (fragrance.releaseYear !== null && fragrance.releaseYear >= 2024) ||
    fragrance.sourceDatasets.includes('official_house_feed') ||
    fragrance.sourceDatasets.includes('trending_snapshot') ||
    fragrance.sourceDatasets.includes('launch_rss') ||
    Boolean(inspiredBy && fragrance.releaseYear && fragrance.releaseYear >= 2022);

  const classification: FragranceClassification = {
    tier: isDupe ? 'dupe' : tier,
    isPopular,
    isTrending,
    isOg,
    isDupe,
    ...(inspiredBy ? { inspiredBy } : {}),
    ...(dupes && dupes.length > 0 ? { dupes } : {}),
  };

  return {
    ...fragrance,
    classification,
  };
}

export function getMappedLineageIds(): { ogIds: string[]; dupeIds: string[] } {
  const cache = getLineageCache();
  return {
    ogIds: Array.from(cache.ogIds),
    dupeIds: Array.from(cache.dupeIds),
  };
}

export function getKnownDupeHouseNames(): string[] {
  return Array.from(DUPE_HOUSES);
}

export function getKnownNicheHouseNames(): string[] {
  return Array.from(NICHE_HOUSES);
}

export function getKnownDesignerHouseNames(): string[] {
  return Array.from(DESIGNER_HOUSES);
}
