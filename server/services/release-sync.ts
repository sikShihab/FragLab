import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { GoogleGenAI } from '@google/genai';
import { sanitizeEditorialText } from '../../src/lib/sanitizeCopy.js';
import { invalidateCatalogCaches } from '../db.js';
import { fetchWithSafeRedirects } from '../security.js';
import { invalidateIntelCaches } from './fragrance-intel.js';
import type { ScentoPortrait } from '../types.js';

const SQLITE_DB_PATH = path.resolve(process.cwd(), 'data', 'fragrancelab.db');
const AUTO_SYNC_INTERVAL_MS = 12 * 60 * 60 * 1000; // 12 hours
const AUTO_SYNC_SOURCE_TAG = 'auto-release-sync';
const SYNC_OVERALL_TIMEOUT_MS = 45_000;
const GEMINI_GROUNDING_TIMEOUT_MS = 18_000;

export interface SyncSourceError {
  source: string;
  message: string;
}

export interface SyncRunResult {
  startedAt: string;
  completedAt: string;
  durationMs: number;
  mode: string;
  imported: number;
  enriched: number;
  imagesAdded: number;
  checkedSources: string[];
  sourceErrors: SyncSourceError[];
  addedSamples: { name: string; brandName: string; releaseYear: number | null }[];
  totalFragrances: number;
  totalBrands: number;
}

export interface SyncStatusResponse {
  autoSyncEnabled: boolean;
  intervalHours: number;
  running: boolean;
  lastSyncAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
  lastResult: SyncRunResult | null;
  recent2025PlusCount: number;
}

interface HouseFeedConfig {
  brandName: string;
  aliases?: string[];
  country: string;
  storeUrl: string;
  defaultGender?: 'unisex' | 'women' | 'men';
}

const HOUSE_FEEDS: HouseFeedConfig[] = [
  {
    brandName: 'French Avenue',
    country: 'UAE',
    storeUrl: 'https://frenchavenue.com/products.json',
  },
  {
    brandName: 'Khadlaj Perfumes',
    aliases: ['Khadlaj'],
    country: 'UAE',
    storeUrl: 'https://khadlaj-perfumes.com/products.json',
  },
  {
    brandName: 'Rayhaan',
    country: 'UAE',
    storeUrl: 'https://rayhaanperfumes.com/products.json',
  },
  {
    brandName: 'PARIS CORNER',
    aliases: ['Paris Corner', 'Paris Corner Perfumes'],
    country: 'UAE',
    storeUrl: 'https://pariscornerperfumes.com/products.json',
  },
  {
    brandName: 'Afnan',
    country: 'UAE',
    storeUrl: 'https://www.afnan.com/products.json',
  },
  {
    brandName: 'Kayali Fragrances',
    aliases: ['Kayali'],
    country: 'UAE',
    storeUrl: 'https://www.kayali.com/products.json',
    defaultGender: 'women',
  },
  {
    brandName: 'Armaf',
    country: 'UAE',
    storeUrl: 'https://armafperfume.com/products.json',
  },
  {
    brandName: 'Arabiyat Prestige',
    country: 'UAE',
    storeUrl: 'https://arabiyatprestige.com/products.json',
  },
  {
    brandName: 'Initio Parfums Prives',
    aliases: ['Initio'],
    country: 'France',
    storeUrl: 'https://initioparfums.com/products.json',
  },
  {
    brandName: 'Zaharoff',
    country: 'USA',
    storeUrl: 'https://zaharoff.com/products.json',
  },
  {
    brandName: 'Zoologist Perfumes',
    aliases: ['Zoologist'],
    country: 'Canada',
    storeUrl: 'https://www.zoologistperfumes.com/products.json',
  },
  {
    brandName: 'Pineward Perfumes',
    aliases: ['Pineward'],
    country: 'USA',
    storeUrl: 'https://www.pinewardperfume.com/products.json',
  },
  {
    brandName: 'Imaginary Authors',
    country: 'USA',
    storeUrl: 'https://imaginaryauthors.com/products.json',
  },
  {
    brandName: 'DedCool',
    country: 'USA',
    storeUrl: 'https://dedcool.com/products.json',
  },
  {
    brandName: 'Snif',
    country: 'USA',
    storeUrl: 'https://snif.co/products.json',
  },
];

function expandSyncHostVariants(hostname: string): string[] {
  const clean = hostname.toLowerCase();
  return clean.startsWith('www.') ? [clean, clean.slice(4)] : [clean, `www.${clean}`];
}

const ALLOWED_SYNC_HOSTS = new Set<string>([
  ...HOUSE_FEEDS.flatMap((f) => expandSyncHostVariants(new URL(f.storeUrl).hostname)),
  'www.scento.com',
  'scento.com',
  'nstperfume.com',
  'www.nstperfume.com',
]);

// High-visibility 2024-2026 releases missing from the mid-2024 CSV cutoff
const KNOWN_RELEASE_YEAR_HINTS: Record<string, number> = {
  'afnan::supremacy collectors edition': 2024,
  'afnan::supremacy collectors edition pour homme': 2024,
  'afnan::9 pm rebel': 2024,
  'afnan::9pm rebel': 2024,
  'afnan::9 pm elixir': 2025,
  'afnan::9 pm night out': 2025,
  'french avenue::vulcan feu': 2025,
  'french avenue::vulcan baie': 2025,
  'french avenue::liquid brun': 2024,
  'french avenue::aromatix frostbite': 2026,
  'rayhaan::pacific aura': 2025,
  'rayhaan::rayhaan lion': 2024,
  'rayhaan::equinox': 2026,
  'khadlaj perfumes::island': 2024,
  'khadlaj perfumes::island dreams': 2025,
  'paris corner::khair confection': 2024,
  'dior::sauvage eau forte': 2024,
  'valentino::born in roma extradose': 2025,
  'parfums de marly::castley': 2025,
  'tom ford::black lacquer': 2024,
  'rabanne::1 million black': 2025,
  'amouage::purpose 50': 2025,
  'arabiyat prestige::mahd al dhahab': 2024,
};

const KNOWN_ACCORD_MAP: Array<[string, string[]]> = [
  ['vanilla', ['vanilla', 'tonka', 'marshmallow', 'praline', 'caramel', 'whipped cream', 'cacao']],
  ['sweet', ['caramel', 'praline', 'sugar', 'honey', 'marshmallow', 'mango', 'pear', 'peach', 'cherry', 'berry']],
  ['citrus', ['bergamot', 'lemon', 'lime', 'grapefruit', 'mandarin', 'orange', 'yuzu', 'citron']],
  ['fruity', ['pineapple', 'mango', 'apple', 'pear', 'peach', 'plum', 'berry', 'passionfruit', 'coconut']],
  ['woody', ['cedar', 'cedarwood', 'sandalwood', 'vetiver', 'guaiac', 'oakmoss', 'moss', 'cypress', 'pine']],
  ['amber', ['amber', 'ambergris', 'ambroxan', 'labdanum', 'benzoin', 'resin']],
  ['warm spicy', ['cinnamon', 'cardamom', 'ginger', 'nutmeg', 'clove', 'saffron', 'pink pepper', 'pepper']],
  ['white floral', ['jasmine', 'orange blossom', 'neroli', 'tuberose', 'gardenia', 'ylang']],
  ['floral', ['rose', 'violet', 'iris', 'lavender', 'peony', 'geranium', 'lily', 'magnolia']],
  ['oud', ['oud', 'agarwood']],
  ['musky', ['musk', 'cashmeran', 'white musk', 'ambrette']],
  ['aromatic', ['lavender', 'sage', 'rosemary', 'mint', 'basil', 'thyme', 'cypress']],
  ['leather', ['leather', 'suede', 'birch', 'smoke', 'tobacco']],
];

let activeSyncPromise: Promise<SyncRunResult> | null = null;
let lastResult: SyncRunResult | null = null;
let lastError: string | null = null;
let lastAttemptAt: string | null = null;
let lastAutoRefreshAttemptAt = 0;
let autoSyncTimer: ReturnType<typeof setInterval> | null = null;
const BROWSER_REFRESH_COOLDOWN_MS = 90 * 1000;

function formatErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const cause = (err as { cause?: { code?: string; message?: string } }).cause;
    if (cause?.code) return `${err.message} (${cause.code})`;
    return err.message;
  }
  return String(err);
}

function getSourceLabel(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url.slice(0, 60);
  }
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${label} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function normalizeKey(value: string): string {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugify(value: string): string {
  return (
    String(value || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'unknown'
  );
}

function deterministicNegativeId(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0 || 1;
  return -unsigned;
}

function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function decodeHtmlEntities(text: string): string {
  return String(text || '')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#039;/gi, "'")
    .replace(/&rsquo;/gi, '’')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&rdquo;/gi, '"')
    .replace(/&ldquo;/gi, '"')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(
    String(html || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|div|li|tr|h\d)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function smartTitleCase(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const letters = trimmed.replace(/[^a-zA-Z]/g, '');
  if (letters.length > 3 && letters === letters.toUpperCase()) {
    const keepUpper = new Set(['EDP', 'EDT', 'CPO', 'UAE', 'PM', 'AM', 'II', 'III', 'IV', 'VI', 'AKM']);
    return trimmed
      .split(/\s+/)
      .map((word) => {
        const clean = word.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        if (keepUpper.has(clean)) return word.toUpperCase();
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(' ');
  }
  return trimmed;
}

function cleanProductTitle(rawTitle: string, brandName: string): string {
  let title = decodeHtmlEntities(rawTitle)
    .replace(/\s*[-|–]\s*\d+\s*(?:ml|mL|fl\.?\s*oz|oz)\b.*$/i, '')
    .replace(/\s*\(\s*\d+\s*(?:ml|mL|fl\.?\s*oz)\s*\)/gi, '')
    .replace(/\s+\b\d+\s*(?:ml|mL)\b/gi, '')
    .replace(/\s*\b(?:Perfume Spray|Perfumed Spray|Luxury Fragrance)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Remove redundant leading brand prefix if duplicated (except intentional brand titles like "Rayhaan Lion")
  const brandEscaped = brandName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const prefixed = title.match(new RegExp(`^${brandEscaped}\\s*[-–:]\\s*(.+)$`, 'i'));
  if (prefixed?.[1]) title = prefixed[1].trim();

  return smartTitleCase(title);
}

function isNonFragranceProduct(title: string, productType: string, tags: string[]): boolean {
  const hay = `${title} ${productType} ${tags.join(' ')}`.toLowerCase();
  return /\b(bundle|duo|trio|combo|gift\s*set|gift\s*card|voucher|discovery\s*set|discovery\s*kit|sample\s*set|sample\s*pack|samples|travel\s*set|pack\s*of|set\s*of\s*\d|pcs\s*gift|piece\s*set|bakhoor|muattar|air\s*freshener|room\s*spray|candle|diffuser|body\s*mist|hair\s*and\s*body|deodorant|\bdeo\b|body\s*lotion|shower\s*gel|soap|accessories|gwp)\b/.test(
    hay
  );
}

function parseNotesSegment(segment: string): string[] {
  const truncated = segment
    .split(/\s+(?:creating|leaving|adding|making|evoking|bringing|giving|exuding|delivering|offering|ensuring|before|while|until|with\s+its|as\s+it|that\s+lingers|which\s+adds)\b/i)[0]
    .replace(/\.$/, '');

  const bannedPhrases =
    /\b(creating|leaving|adding|evoking|exuding|refined|allure|sophistication|introduction|confidence|impression|experience|character|depth|trail|finish|touch|burst|elegance|heart|opening|twist|fusion|blend|bouquet|vibrant|captivating|refreshing|sensual|zesty|juicy|creamy)\b/i;

  return truncated
    .split(/,|&|\band\b|\/|\|/i)
    .map((s) =>
      s
        .replace(/^[-:•\s]+|[-:•.\s]+$/g, '')
        .replace(/^(?:a|an|the|some|notes?\s+of|hints?\s+of|touches?\s+of)\s+/i, '')
        .replace(/\b(?:notes?|accord|essence|absolute|oil)\b$/i, '')
        .trim()
    )
    .filter(
      (s) =>
        s.length >= 2 &&
        s.length <= 28 &&
        s.split(/\s+/).length <= 3 &&
        !/\d{3}/.test(s) &&
        !bannedPhrases.test(s)
    )
    .slice(0, 12);
}

function extractPyramidFromText(text: string): {
  top: string[];
  middle: string[];
  base: string[];
  all: string[];
} {
  let top: string[] = [];
  let middle: string[] = [];
  let base: string[] = [];

  const topMatch = text.match(
    /(?:top\s*notes?|head\s*notes?|opening\s*notes?)\s*[:\-–]\s*([^\n.]+)/i
  );
  const midMatch = text.match(
    /(?:middle\s*notes?|heart\s*notes?)\s*[:\-–]\s*([^\n.]+)/i
  );
  const baseMatch = text.match(
    /(?:base\s*notes?|drydown\s*notes?|bottom\s*notes?)\s*[:\-–]\s*([^\n.]+)/i
  );

  if (topMatch?.[1]) top = parseNotesSegment(topMatch[1]);
  if (midMatch?.[1]) middle = parseNotesSegment(midMatch[1]);
  if (baseMatch?.[1]) base = parseNotesSegment(baseMatch[1]);

  if (top.length === 0) {
    const narrativeTop = text.match(
      /(?:opens?\s+with|opening\s+bursts?\s+with|begins?\s+with)\s+(?:a\s+[\w\s-]+\s+of\s+)?([^.;\n]+)/i
    );
    if (narrativeTop?.[1]) top = parseNotesSegment(narrativeTop[1]);
  }
  if (middle.length === 0) {
    const narrativeMid = text.match(
      /(?:heart\s+(?:unfolds?\s+with|rests?|reveals?|features?)|at\s+its\s+heart)\s+(?:an?\s+[\w\s-]+\s+of\s+)?([^.;\n]+)/i
    );
    if (narrativeMid?.[1]) middle = parseNotesSegment(narrativeMid[1]);
  }
  if (base.length === 0) {
    const narrativeBase = text.match(
      /(?:base\s+(?:settles?\s+into|rests?\s+on|features?)|dries?\s+down\s+to)\s+(?:a\s+[\w\s-]+\s+of\s+)?([^.;\n]+)/i
    );
    if (narrativeBase?.[1]) base = parseNotesSegment(narrativeBase[1]);
  }

  const deduped = unionCaseInsensitive([], [...top, ...middle, ...base]).map((n) =>
    smartTitleCase(n.toLowerCase() === n ? n.replace(/\b\w/g, (c) => c.toUpperCase()) : n)
  );
  return { top, middle, base, all: deduped };
}

function inferAccords(allNotes: string[], description: string): string[] {
  const hay = `${allNotes.join(' ')} ${description}`.toLowerCase();
  const out: string[] = [];
  for (const [accord, triggers] of KNOWN_ACCORD_MAP) {
    if (triggers.some((t) => hay.includes(t))) {
      out.push(accord);
    }
    if (out.length >= 6) break;
  }
  return out;
}

function inferGender(title: string, text: string, tags: string[], fallback: 'unisex' | 'women' | 'men' = 'unisex'): string {
  const hay = `${title} ${tags.join(' ')} ${text}`.toLowerCase();
  if (/\b(for women|pour femme|for her|feminine|womens|women's)\b/.test(hay)) return 'women';
  if (/\b(for men|pour homme|for him|masculine|mens|men's)\b/.test(hay)) return 'men';
  if (/\bunisex\b/.test(hay)) return 'unisex';
  return fallback;
}

function unionCaseInsensitive(a: string[], b: string[]): string[] {
  const byLower = new Map<string, string>();
  for (const item of [...(a || []), ...(b || [])]) {
    const trimmed = String(item || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    const prev = byLower.get(key);
    if (!prev || trimmed.length > prev.length) byLower.set(key, trimmed);
  }
  return Array.from(byLower.values());
}

async function fetchJsonSafe<T>(
  url: string,
  timeoutMs = 8000,
  errors?: SyncSourceError[]
): Promise<T | null> {
  const source = getSourceLabel(url);
  try {
    const res = await fetchWithSafeRedirects(url, {
      allowedHosts: ALLOWED_SYNC_HOSTS,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FragranceLabSync/1.0)',
        Accept: 'application/json',
      },
      timeoutMs,
    });
    if (!res.ok) {
      const msg = `HTTP ${res.status} ${res.statusText || ''}`.trim();
      console.warn(`[release-sync] JSON fetch skipped for ${source}: ${msg}`);
      errors?.push({ source, message: msg });
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    const msg = formatErrorMessage(err);
    console.warn(`[release-sync] JSON fetch failed for ${source}: ${msg}`);
    errors?.push({ source, message: msg });
    return null;
  }
}

async function fetchTextSafe(
  url: string,
  timeoutMs = 8000,
  errors?: SyncSourceError[]
): Promise<string | null> {
  const source = getSourceLabel(url);
  try {
    const res = await fetchWithSafeRedirects(url, {
      allowedHosts: ALLOWED_SYNC_HOSTS,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FragranceLabSync/1.0)',
      },
      timeoutMs,
    });
    if (!res.ok) {
      const msg = `HTTP ${res.status} ${res.statusText || ''}`.trim();
      console.warn(`[release-sync] Text fetch skipped for ${source}: ${msg}`);
      errors?.push({ source, message: msg });
      return null;
    }
    return await res.text();
  } catch (err) {
    const msg = formatErrorMessage(err);
    console.warn(`[release-sync] Text fetch failed for ${source}: ${msg}`);
    errors?.push({ source, message: msg });
    return null;
  }
}

interface CandidateRelease {
  externalId?: number;
  sourceUrl: string;
  slug: string;
  name: string;
  brandName: string;
  country?: string | null;
  gender?: string;
  releaseYear?: number | null;
  perfumers?: string[];
  mainAccords?: string[];
  topNotes?: string[];
  middleNotes?: string[];
  baseNotes?: string[];
  allNotes?: string[];
  description?: string | null;
  imageUrl?: string | null;
  imageAttribution?: string | null;
  datasetTag: string;
  scentoPortrait?: ScentoPortrait | null;
}

async function collectHouseFeedCandidates(
  specificQuery?: string,
  errors?: SyncSourceError[]
): Promise<{
  candidates: CandidateRelease[];
  sources: string[];
}> {
  const qNorm = specificQuery ? normalizeKey(specificQuery) : '';
  const selectedFeeds = qNorm
    ? HOUSE_FEEDS.filter(
        (h) =>
          normalizeKey(h.brandName).includes(qNorm) ||
          qNorm.includes(normalizeKey(h.brandName)) ||
          (h.aliases || []).some((a) => normalizeKey(a).includes(qNorm))
      )
    : HOUSE_FEEDS;

  const feedsToFetch = selectedFeeds.length > 0 ? selectedFeeds : qNorm ? [] : HOUSE_FEEDS;
  const candidates: CandidateRelease[] = [];
  const sources: string[] = [];

  const CONCURRENCY = 5;
  for (let i = 0; i < feedsToFetch.length; i += CONCURRENCY) {
    const batch = feedsToFetch.slice(i, i + CONCURRENCY);
    await Promise.allSettled(
      batch.map(async (feed) => {
        const data = await fetchJsonSafe<{ products?: Array<Record<string, unknown>> }>(
          `${feed.storeUrl}?limit=250`,
          8000,
          errors
        );
        if (!data || !Array.isArray(data.products) || data.products.length === 0) return;
        sources.push(new URL(feed.storeUrl).hostname);

        const storeOrigin = new URL(feed.storeUrl).origin;
        for (const p of data.products) {
          const rawTitle = String(p.title || '').trim();
          const handle = String(p.handle || '').trim();
          const productType = String(p.product_type || '').trim();
          const tags = Array.isArray(p.tags) ? p.tags.map(String) : [];
          if (!rawTitle || !handle) continue;
          if (isNonFragranceProduct(rawTitle, productType, tags)) continue;

          const name = cleanProductTitle(rawTitle, feed.brandName);
          if (!name || name.length < 2) continue;

          const bodyText = stripHtml(String(p.body_html || ''));
          const pyramid = extractPyramidFromText(bodyText);
          const accords = inferAccords(pyramid.all, bodyText);
          const gender = inferGender(rawTitle, bodyText, tags, feed.defaultGender || 'unisex');

          const publishedAt = String(p.published_at || p.created_at || '');
          const pubYearMatch = publishedAt.match(/^(\d{4})/);
          const textYearMatch = bodyText.match(/\b(202[0-7])\b/);
          const hintKey = `${normalizeKey(feed.brandName)}::${normalizeKey(name)}`;
          const releaseYear =
            KNOWN_RELEASE_YEAR_HINTS[hintKey] ??
            (textYearMatch
              ? Number.parseInt(textYearMatch[1], 10)
              : pubYearMatch
              ? Math.min(Number.parseInt(pubYearMatch[1], 10), new Date().getFullYear())
              : null);

          const images = Array.isArray(p.images) ? (p.images as Array<{ src?: string }>) : [];
          const imageUrl = isSafeHttpUrl(images[0]?.src) ? images[0]!.src!.trim() : null;

          candidates.push({
            sourceUrl: `${storeOrigin}/products/${handle}`,
            slug: `${slugify(feed.brandName)}-${slugify(name)}`,
            name,
            brandName: feed.brandName,
            country: feed.country,
            gender,
            releaseYear,
            mainAccords: accords,
            topNotes: pyramid.top,
            middleNotes: pyramid.middle,
            baseNotes: pyramid.base,
            allNotes: pyramid.all,
            description: bodyText ? bodyText.slice(0, 600) : null,
            imageUrl,
            imageAttribution: `Official ${feed.brandName} catalog image`,
            datasetTag: 'official_house_feed',
          });
        }
      })
    );
  }

  return { candidates, sources: Array.from(new Set(sources)) };
}

async function collectScentoDeltaCandidates(
  existingSlugs: Set<string>,
  existingKeys: Set<string>,
  specificQuery?: string,
  errors?: SyncSourceError[]
): Promise<{ candidates: CandidateRelease[]; sources: string[] }> {
  const candidates: CandidateRelease[] = [];
  const sources: string[] = [];
  const slugsToFetch: string[] = [];

  if (specificQuery && specificQuery.trim().length >= 2) {
    const searchRes = await fetchJsonSafe<{
      detail?: { matches?: Array<{ kind?: string; name?: string; house?: string; page?: string }> };
    }>(
      `https://www.scento.com/api/perfume/v1/perfumes?q=${encodeURIComponent(specificQuery.trim())}`,
      8000,
      errors
    );
    if (searchRes?.detail?.matches) {
      sources.push('scento-search');
      for (const m of searchRes.detail.matches) {
        if (m.kind && m.kind !== 'perfume') continue;
        const pageSlug = String(m.page || '').match(/\/perfumes\/([^/?#]+)/)?.[1];
        if (pageSlug) slugsToFetch.push(pageSlug);
        else if (m.name && m.house) slugsToFetch.push(`${slugify(m.name)}-${slugify(m.house)}`);
      }
    }
  } else {
    const [recentXml, dbXml] = await Promise.all([
      fetchTextSafe('https://www.scento.com/sitemap/recent.xml', 10000, errors),
      fetchTextSafe('https://www.scento.com/sitemap/perfume-database.xml', 10000, errors),
    ]);
    if (recentXml) {
      sources.push('scento-recent-sitemap');
      const enLocs = [...recentXml.matchAll(/<loc>https:\/\/www\.scento\.com\/perfumes\/([^<]+)<\/loc>/g)].map(
        (m) => decodeURIComponent(m[1]).trim()
      );
      for (const s of enLocs) {
        if (!existingSlugs.has(s) && !existingSlugs.has(`scento-${s}`)) {
          slugsToFetch.push(s);
        }
      }
    }
    if (dbXml) {
      sources.push('scento-db-sitemap');
      const dbLocs = [...dbXml.matchAll(/<loc>https:\/\/www\.scento\.com\/perfume-database\/perfumes\/([^<]+)<\/loc>/g)].map(
        (m) => decodeURIComponent(m[1]).trim()
      );
      for (const s of dbLocs) {
        if (!existingSlugs.has(s) && !existingSlugs.has(`scento-${s}`)) {
          slugsToFetch.push(s);
        }
      }
    }
  }

  const uniqueSlugs = Array.from(new Set(slugsToFetch)).slice(0, 40);
  const CONCURRENCY = 16;

  for (let i = 0; i < uniqueSlugs.length; i += CONCURRENCY) {
    const batch = uniqueSlugs.slice(i, i + CONCURRENCY);
    const settled = await Promise.allSettled(
      batch.map(async (slug) => {
        const data = await fetchJsonSafe<ScentoPortrait & { detail?: { found?: boolean } }>(
          `https://www.scento.com/api/perfume/v1/perfumes/${encodeURIComponent(slug)}`,
          4000,
          errors
        );
        return { slug, data };
      })
    );

    for (const item of settled) {
      if (item.status !== 'fulfilled') continue;
      const { slug, data } = item.value;
      if (!data || data.folio !== 'perfume-portrait' || data.detail?.found === false) continue;
      if (!data.detail?.name || !data.detail?.house) continue;

      const d = data.detail;
      const key = `${normalizeKey(d.house)}::${normalizeKey(d.name)}`;
      const top = Array.isArray(d.pyramid?.top) ? d.pyramid.top.map(String) : [];
      const middle = Array.isArray(d.pyramid?.heart) ? d.pyramid.heart.map(String) : [];
      const base = Array.isArray(d.pyramid?.base) ? d.pyramid.base.map(String) : [];
      const flat = Array.isArray(d.notes) ? d.notes.map(String) : [];
      const all = unionCaseInsensitive([...top, ...middle, ...base], flat);
      const accords = unionCaseInsensitive(
        Array.isArray(d.character_words) ? d.character_words.map(String) : [],
        [d.subfamily, d.family].filter(Boolean).map(String)
      );

      // Skip re-processing if already present unless it was explicitly requested
      if (!specificQuery && existingKeys.has(key)) continue;

      const cleanLede = sanitizeEditorialText(data.lede);
      const cleanChar = sanitizeEditorialText(d.character);
      const sanitizedPortrait: ScentoPortrait = {
        ...data,
        lede: cleanLede,
        detail: {
          ...data.detail,
          character: cleanChar || null,
        },
        cite: null,
      };

      candidates.push({
        sourceUrl: data.scento_page?.url || `https://www.scento.com/perfumes/${slug}`,
        slug,
        name: d.name.trim(),
        brandName: d.house.trim(),
        gender: inferGender(d.name, cleanLede, [], 'unisex'),
        releaseYear: typeof d.year === 'number' ? d.year : KNOWN_RELEASE_YEAR_HINTS[key] ?? null,
        perfumers: d.perfumer ? [d.perfumer.trim()] : [],
        mainAccords: accords,
        topNotes: top,
        middleNotes: middle,
        baseNotes: base,
        allNotes: all,
        description: [cleanLede, cleanChar].filter(Boolean).join(' ') || null,
        datasetTag: 'scento',
        scentoPortrait: sanitizedPortrait,
      });
    }
  }

  return { candidates, sources };
}

async function collectLaunchRssCandidates(
  errors?: SyncSourceError[]
): Promise<{
  candidates: CandidateRelease[];
  sources: string[];
}> {
  const candidates: CandidateRelease[] = [];
  const sources: string[] = [];

  const nstXml = await fetchTextSafe('https://nstperfume.com/feed/', 8000, errors);
  if (nstXml) {
    sources.push('nstperfume-rss');
    const items = [...nstXml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
    for (const itemXml of items) {
      const titleRaw =
        itemXml.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)?.[1] || '';
      const title = decodeHtmlEntities(titleRaw).trim();
      const launchMatch = title.match(/^(.+?)\s*~\s*new fragrances?$/i);
      if (!launchMatch) continue;

      const subject = launchMatch[1].replace(/\s*&\s*more$/i, '').trim();
      const link = itemXml.match(/<link>([^<]+)<\/link>/)?.[1]?.trim() || 'https://nstperfume.com';
      const pubDate = itemXml.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1] || '';
      const pubYear = pubDate.match(/\b(202[4-9])\b/)?.[1];
      const descRaw =
        itemXml.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/)?.[1] || '';
      const contentRaw =
        itemXml.match(/<content:encoded>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/content:encoded>/)?.[1] || '';
      const cleanDesc = stripHtml(contentRaw || descRaw);

      // Split "<House> <Perfume>" heuristically using known multi-word houses or first word(s)
      const knownMultiWordHouses = [
        'Tom Ford',
        'Maria Candida Gentile',
        'Dawn Spencer Hurwitz',
        'Parfums de Marly',
        'Maison Francis Kurkdjian',
        'Jean Paul Gaultier',
        'Yves Saint Laurent',
        'Giorgio Armani',
        'Dolce & Gabbana',
        'Jo Malone London',
        'Frederic Malle',
        'Van Cleef & Arpels',
        'Penhaligon’s',
        "Penhaligon's",
      ];
      let brandName = '';
      let perfumeName = '';
      for (const h of knownMultiWordHouses) {
        if (subject.toLowerCase().startsWith(h.toLowerCase() + ' ')) {
          brandName = h;
          perfumeName = subject.slice(h.length).trim();
          break;
        }
      }
      if (!brandName) {
        const parts = subject.split(/\s+/);
        if (parts.length >= 2) {
          brandName = parts[0];
          perfumeName = parts.slice(1).join(' ');
        }
      }
      if (!brandName || !perfumeName) continue;

      const pyramid = extractPyramidFromText(cleanDesc);
      const accords = inferAccords(pyramid.all, cleanDesc);
      const gender = inferGender(perfumeName, cleanDesc, [], 'unisex');

      candidates.push({
        sourceUrl: link,
        slug: `${slugify(brandName)}-${slugify(perfumeName)}`,
        name: perfumeName,
        brandName,
        gender,
        releaseYear: pubYear ? Number.parseInt(pubYear, 10) : new Date().getFullYear(),
        mainAccords: accords,
        topNotes: pyramid.top,
        middleNotes: pyramid.middle,
        baseNotes: pyramid.base,
        allNotes: pyramid.all,
        description: cleanDesc.slice(0, 500) || null,
        datasetTag: 'launch_rss',
      });
    }
  }

  return { candidates, sources };
}

async function collectGeminiGroundedCandidate(
  query: string,
  errors?: SyncSourceError[]
): Promise<CandidateRelease[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !query.trim()) return [];

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await withTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Find verified real-world perfume release details for "${query.trim()}" (especially 2024–2026 launches). Return a JSON array (max 5 items) where each object has: name, brandName, releaseYear (number or null), gender ("women" | "men" | "unisex"), perfumers (string[]), mainAccords (string[]), topNotes (string[]), middleNotes (string[]), baseNotes (string[]), description (short 1-2 sentence factual summary). Only include real, released fragrances verified by search; return [] if none found.`,
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: 'application/json',
        },
      }),
      GEMINI_GROUNDING_TIMEOUT_MS,
      'Gemini Google Search grounding'
    );

    const rawText = (response.text || '[]').trim();
    const parsed = safeJsonParse<Array<Record<string, unknown>>>(rawText, []);
    if (!Array.isArray(parsed)) return [];

    const chunkUri =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks?.find((c) => c.web?.uri)?.web?.uri ||
      'https://www.google.com';

    const results: CandidateRelease[] = [];
    for (const item of parsed.slice(0, 5)) {
      const name = String(item.name || '').trim();
      const brandName = String(item.brandName || '').trim();
      if (!name || !brandName) continue;

      const topNotes = Array.isArray(item.topNotes) ? item.topNotes.map(String).filter(Boolean) : [];
      const middleNotes = Array.isArray(item.middleNotes)
        ? item.middleNotes.map(String).filter(Boolean)
        : [];
      const baseNotes = Array.isArray(item.baseNotes) ? item.baseNotes.map(String).filter(Boolean) : [];
      const allNotes = unionCaseInsensitive([], [...topNotes, ...middleNotes, ...baseNotes]);
      const mainAccords = Array.isArray(item.mainAccords)
        ? item.mainAccords.map(String).filter(Boolean)
        : inferAccords(allNotes, String(item.description || ''));

      results.push({
        sourceUrl: chunkUri,
        slug: `${slugify(brandName)}-${slugify(name)}`,
        name,
        brandName,
        gender: inferGender(name, String(item.gender || ''), [], 'unisex'),
        releaseYear: typeof item.releaseYear === 'number' ? item.releaseYear : null,
        perfumers: Array.isArray(item.perfumers) ? item.perfumers.map(String).filter(Boolean) : [],
        mainAccords,
        topNotes,
        middleNotes,
        baseNotes,
        allNotes,
        description: item.description ? String(item.description).trim() : null,
        datasetTag: 'web_grounded',
      });
    }
    return results;
  } catch (err) {
    const msg = formatErrorMessage(err);
    console.warn(`[release-sync] Gemini grounded lookup failed for "${query}": ${msg}`);
    errors?.push({ source: 'google-search-grounding', message: msg });
    return [];
  }
}

export function getSyncStatus(): SyncStatusResponse {
  let recent2025PlusCount = 0;
  let lastDbSyncAt: string | null = lastResult?.completedAt ?? null;

  if (fs.existsSync(SQLITE_DB_PATH)) {
    let db: DatabaseSync | null = null;
    try {
      db = new DatabaseSync(SQLITE_DB_PATH, { readOnly: true });
      const row = db
        .prepare(`SELECT COUNT(*) AS cnt FROM fragrances WHERE release_year >= 2025`)
        .get() as { cnt: number };
      recent2025PlusCount = Number(row?.cnt || 0);

      if (!lastDbSyncAt) {
        const runRow = db
          .prepare(
            `SELECT completed_at FROM catalog_import_runs
             WHERE source_files_json LIKE ? AND status = 'completed'
             ORDER BY id DESC LIMIT 1`
          )
          .get(`%${AUTO_SYNC_SOURCE_TAG}%`) as { completed_at: string | null } | undefined;
        if (runRow?.completed_at) lastDbSyncAt = runRow.completed_at;
      }
    } catch (err) {
      console.warn('[release-sync] Unable to read sync status from SQLite:', formatErrorMessage(err));
    } finally {
      if (db) {
        try {
          db.close();
        } catch {
          // ignore close error
        }
      }
    }
  }

  return {
    autoSyncEnabled: true,
    intervalHours: AUTO_SYNC_INTERVAL_MS / (60 * 60 * 1000),
    running: Boolean(activeSyncPromise),
    lastSyncAt: lastDbSyncAt,
    lastAttemptAt,
    lastError,
    lastResult,
    recent2025PlusCount,
  };
}

export async function runReleaseSync(options?: {
  mode?: 'auto' | 'houses' | 'scento' | 'rss' | 'query';
  query?: string;
  includeSnapshotSeed?: boolean;
}): Promise<SyncRunResult> {
  if (activeSyncPromise) {
    console.info('[release-sync] Joining already-running release sync task.');
    return activeSyncPromise;
  }

  lastAttemptAt = new Date().toISOString();
  activeSyncPromise = executeReleaseSync(options)
    .then((res) => {
      lastError = null;
      return res;
    })
    .catch((err) => {
      const msg = formatErrorMessage(err);
      lastError = msg;
      console.error(`[release-sync] Sync failed (mode=${options?.mode || 'auto'}): ${msg}`);
      throw err;
    })
    .finally(() => {
      activeSyncPromise = null;
    });
  return activeSyncPromise;
}

async function executeReleaseSync(options?: {
  mode?: 'auto' | 'houses' | 'scento' | 'rss' | 'query';
  query?: string;
  includeSnapshotSeed?: boolean;
}): Promise<SyncRunResult> {
  const startMs = Date.now();
  const startedAt = new Date(startMs).toISOString();
  const mode = options?.mode || 'auto';
  const query = options?.query?.trim();
  const sourceErrors: SyncSourceError[] = [];

  console.info(
    `[release-sync] Starting release sync (mode=${mode}${query ? `, query="${query}"` : ''})...`
  );

  if (!fs.existsSync(SQLITE_DB_PATH)) {
    throw new Error('Local catalog database not found.');
  }

  let existingRows: Array<Record<string, unknown>> = [];
  let existingBrands: Array<{ id: string; name: string; slug: string }> = [];
  let existingImageFragranceIds = new Set<string>();

  const readDb = new DatabaseSync(SQLITE_DB_PATH, { readOnly: true });
  try {
    existingRows = readDb
      .prepare(
        `SELECT id, external_id, slug, name, brand_id, brand_name, country, gender, release_year,
                perfumers_json, main_accords_json, top_notes_json, middle_notes_json, base_notes_json,
                all_notes_json, description, source_datasets_json,
                (scento_json IS NOT NULL) AS has_scento
         FROM fragrances`
      )
      .all() as Array<Record<string, unknown>>;
    existingBrands = readDb.prepare(`SELECT id, name, slug FROM brands`).all() as Array<{
      id: string;
      name: string;
      slug: string;
    }>;
    existingImageFragranceIds = new Set(
      (
        readDb.prepare(`SELECT DISTINCT fragrance_id FROM fragrance_images`).all() as Array<{
          fragrance_id: string;
        }>
      ).map((r) => r.fragrance_id)
    );
  } finally {
    try {
      readDb.close();
    } catch {
      // ignore close error
    }
  }

  const existingSlugs = new Set<string>();
  const existingKeys = new Set<string>();
  const byExternalId = new Map<number, Record<string, unknown>>();
  const byBrandAndName = new Map<string, Record<string, unknown>>();
  const byNameOnly = new Map<string, Array<Record<string, unknown>>>();
  const usedNegIds = new Set<number>();

  for (const r of existingRows) {
    const extId = Number(r.external_id);
    if (extId < 0) usedNegIds.add(extId);
    else byExternalId.set(extId, r);

    const slug = String(r.slug || '');
    const id = String(r.id || '');
    if (slug) existingSlugs.add(slug);
    if (id) existingSlugs.add(id);

    const bNorm = normalizeKey(String(r.brand_name || ''));
    const nNorm = normalizeKey(String(r.name || ''));
    const key = `${bNorm}::${nNorm}`;
    existingKeys.add(key);
    if (!byBrandAndName.has(key)) byBrandAndName.set(key, r);
    if (!byNameOnly.has(nNorm)) byNameOnly.set(nNorm, []);
    byNameOnly.get(nNorm)!.push(r);
  }

  const brandByNorm = new Map<string, { id: string; name: string }>();
  for (const b of existingBrands) {
    brandByNorm.set(normalizeKey(b.name), { id: b.id, name: b.name });
  }
  // Alias popular houses cleanly so Scento + Store feeds + CSV merge without duplicate houses
  const brandAliasLookup = (rawBrand: string): { id: string; name: string } | null => {
    const norm = normalizeKey(rawBrand);
    if (brandByNorm.has(norm)) return brandByNorm.get(norm)!;
    if (norm === 'khadlaj') return brandByNorm.get('khadlaj perfumes') || null;
    if (norm === 'paris corner') return brandByNorm.get('paris corner') || null;
    if (norm === 'kayali') return brandByNorm.get('kayali fragrances') || null;
    if (norm === 'initio') return brandByNorm.get('initio parfums prives') || null;
    if (norm === 'zoologist') return brandByNorm.get('zoologist perfumes') || null;
    if (norm === 'pineward') return brandByNorm.get('pineward perfumes') || null;
    return null;
  };

  // Collect live candidates across feeds in parallel with bounded timeout + per-collector isolation
  const checkedSources: string[] = [];
  const allCandidates: CandidateRelease[] = [];

  const namedTasks: Array<{ label: string; promise: Promise<void> }> = [];

  if (mode === 'auto' || mode === 'houses' || mode === 'query') {
    namedTasks.push({
      label: 'house-feeds',
      promise: collectHouseFeedCandidates(query, sourceErrors).then((res) => {
        allCandidates.push(...res.candidates);
        checkedSources.push(...res.sources);
      }),
    });
  }

  if (mode === 'auto' || mode === 'scento' || mode === 'query') {
    namedTasks.push({
      label: 'scento-delta',
      promise: collectScentoDeltaCandidates(existingSlugs, existingKeys, query, sourceErrors).then((res) => {
        allCandidates.push(...res.candidates);
        checkedSources.push(...res.sources);
      }),
    });
  }

  if ((mode === 'auto' || mode === 'rss') && !query) {
    namedTasks.push({
      label: 'launch-rss',
      promise: collectLaunchRssCandidates(sourceErrors).then((res) => {
        allCandidates.push(...res.candidates);
        checkedSources.push(...res.sources);
      }),
    });
  }

  if (mode === 'query' && query && process.env.GEMINI_API_KEY) {
    namedTasks.push({
      label: 'gemini-grounding',
      promise: collectGeminiGroundedCandidate(query, sourceErrors).then((res) => {
        if (res.length > 0) {
          allCandidates.push(...res);
          checkedSources.push('google-search-grounding');
        }
      }),
    });
  }

  try {
    const settled = await withTimeout(
      Promise.allSettled(namedTasks.map((t) => t.promise)),
      SYNC_OVERALL_TIMEOUT_MS,
      'Release sync collector batch'
    );
    settled.forEach((outcome, index) => {
      if (outcome.status === 'rejected') {
        const label = namedTasks[index]?.label || 'unknown-collector';
        const msg = formatErrorMessage(outcome.reason);
        console.warn(`[release-sync] Collector "${label}" rejected: ${msg}`);
        sourceErrors.push({ source: label, message: msg });
      }
    });
  } catch (err) {
    const msg = formatErrorMessage(err);
    console.warn(`[release-sync] Collector batch watchdog triggered: ${msg}`);
    sourceErrors.push({ source: 'sync-watchdog', message: msg });
  }

  // Merge candidates targeting the same canonical brand+name before writing
  const mergedMap = new Map<string, CandidateRelease>();
  for (const c of allCandidates) {
    const canonicalBrand = brandAliasLookup(c.brandName)?.name || c.brandName;
    const cKey = c.externalId
      ? `ext:${c.externalId}`
      : `${normalizeKey(canonicalBrand)}::${normalizeKey(c.name)}`;
    const prev = mergedMap.get(cKey);
    if (!prev) {
      mergedMap.set(cKey, { ...c, brandName: canonicalBrand });
    } else {
      mergedMap.set(cKey, {
        ...prev,
        externalId: prev.externalId ?? c.externalId,
        releaseYear: prev.releaseYear ?? c.releaseYear,
        country: prev.country ?? c.country,
        perfumers: unionCaseInsensitive(prev.perfumers || [], c.perfumers || []),
        mainAccords: unionCaseInsensitive(prev.mainAccords || [], c.mainAccords || []),
        topNotes: (prev.topNotes || []).length > 0 ? prev.topNotes : c.topNotes,
        middleNotes: (prev.middleNotes || []).length > 0 ? prev.middleNotes : c.middleNotes,
        baseNotes: (prev.baseNotes || []).length > 0 ? prev.baseNotes : c.baseNotes,
        allNotes: unionCaseInsensitive(prev.allNotes || [], c.allNotes || []),
        description: prev.description || c.description,
        imageUrl: prev.imageUrl || c.imageUrl,
        imageAttribution: prev.imageAttribution || c.imageAttribution,
        scentoPortrait: prev.scentoPortrait || c.scentoPortrait,
      });
    }
  }

  // Also cross-enrich snapshot items matched by name against house feed entries
  const byNameMerged = new Map<string, CandidateRelease>();
  for (const [k, c] of mergedMap.entries()) {
    const nameKey = `${normalizeKey(c.brandName)}::${normalizeKey(c.name)}`;
    const dup = byNameMerged.get(nameKey);
    if (dup && k.startsWith('ext:')) {
      // Combine house feed rich notes + verified externalId/fimgs image
      dup.externalId = dup.externalId ?? c.externalId;
      dup.releaseYear = dup.releaseYear ?? c.releaseYear;
      if (!dup.imageUrl && c.imageUrl) dup.imageUrl = c.imageUrl;
      mergedMap.delete(k);
    } else if (!dup) {
      byNameMerged.set(nameKey, c);
    }
  }

  const db = new DatabaseSync(SQLITE_DB_PATH);
  let imported = 0;
  let enriched = 0;
  let imagesAdded = 0;
  const addedSamples: { name: string; brandName: string; releaseYear: number | null }[] = [];
  let inTx = false;

  try {
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 15000;
      CREATE INDEX IF NOT EXISTS idx_sq_fragrances_brand_id ON fragrances (brand_id);
    `);

    const upsertBrandStmt = db.prepare(`
      INSERT INTO brands (id, slug, name, country, updated_at)
      VALUES (?, ?, ?, ?, datetime('now'))
      ON CONFLICT (id) DO UPDATE SET
        country = COALESCE(brands.country, excluded.country),
        updated_at = datetime('now')
    `);

    const insertFragranceStmt = db.prepare(`
      INSERT INTO fragrances (
        id, external_id, source_url, slug, name, brand_id, brand_name, country, gender,
        release_year, rating_value, rating_count,
        perfumers_json, main_accords_json, top_notes_json, middle_notes_json, base_notes_json, all_notes_json,
        perfumers_text, accords_text, notes_text, description, source_datasets_json, scento_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `);

    const updateExistingStmt = db.prepare(`
      UPDATE fragrances
      SET release_year = COALESCE(release_year, ?),
          country = COALESCE(country, ?),
          perfumers_json = ?,
          main_accords_json = ?,
          top_notes_json = ?,
          middle_notes_json = ?,
          base_notes_json = ?,
          all_notes_json = ?,
          perfumers_text = ?,
          accords_text = ?,
          notes_text = ?,
          description = COALESCE(description, ?),
          source_datasets_json = ?,
          scento_json = COALESCE(scento_json, ?),
          updated_at = datetime('now')
      WHERE id = ?
    `);

    const insertImageStmt = db.prepare(`
      INSERT OR IGNORE INTO fragrance_images (
        fragrance_id, external_id, image_url, source_type, license_status, is_dev_only, attribution, is_primary
      ) VALUES (?, ?, ?, 'development_reference', 'reference_only', 1, ?, 1)
    `);

    const insertFtsStmt = db.prepare(`
      INSERT INTO fragrances_fts (fragrance_id, name, brand_name, accords_text, notes_text, perfumers_text)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN IMMEDIATE');
    inTx = true;
    for (const c of mergedMap.values()) {
      const bNorm = normalizeKey(c.brandName);
      const nNorm = normalizeKey(c.name);
      const key = `${bNorm}::${nNorm}`;

      // Match existing record by externalId -> exact brand+name -> fuzzy brand+name
      let existing =
        (c.externalId ? byExternalId.get(c.externalId) : undefined) || byBrandAndName.get(key);

      if (!existing) {
        const nameCandidates = byNameOnly.get(nNorm) || [];
        existing = nameCandidates.find((row) => {
          const rb = normalizeKey(String(row.brand_name || ''));
          return (
            rb === bNorm ||
            (rb && bNorm && (rb.includes(bNorm) || bNorm.includes(rb))) ||
            (bNorm === 'french avenue' && rb === 'fragrance world') ||
            (bNorm === 'rabanne' && rb === 'paco rabanne')
          );
        });
      }

      const matchedBrand = brandAliasLookup(c.brandName);
      const brandId = matchedBrand ? matchedBrand.id : `brand-${slugify(c.brandName)}`;
      const brandName = matchedBrand ? matchedBrand.name : c.brandName;

      if (!matchedBrand) {
        upsertBrandStmt.run(brandId, slugify(brandName), brandName, c.country || null);
        brandByNorm.set(normalizeKey(brandName), { id: brandId, name: brandName });
      }

      if (existing) {
        const exId = String(existing.id);
        const exPerf = safeJsonParse<string[]>(existing.perfumers_json, []);
        const exAcc = safeJsonParse<string[]>(existing.main_accords_json, []);
        const exTop = safeJsonParse<string[]>(existing.top_notes_json, []);
        const exMid = safeJsonParse<string[]>(existing.middle_notes_json, []);
        const exBase = safeJsonParse<string[]>(existing.base_notes_json, []);
        const exAll = safeJsonParse<string[]>(existing.all_notes_json, []);
        const exDatasets = safeJsonParse<string[]>(existing.source_datasets_json, []);

        const mergedPerf = unionCaseInsensitive(exPerf, c.perfumers || []);
        const mergedAcc = exAcc.length > 0 ? exAcc : c.mainAccords || [];
        const mergedTop = exTop.length > 0 ? exTop : c.topNotes || [];
        const mergedMid = exMid.length > 0 ? exMid : c.middleNotes || [];
        const mergedBase = exBase.length > 0 ? exBase : c.baseNotes || [];
        const mergedAll = unionCaseInsensitive(exAll, c.allNotes || []);
        const mergedDatasets = Array.from(new Set([...exDatasets, c.datasetTag]));

        const needsUpdate =
          (!existing.release_year && c.releaseYear) ||
          mergedAll.length > exAll.length ||
          mergedAcc.length > exAcc.length ||
          mergedPerf.length > exPerf.length ||
          (!existing.description && c.description) ||
          (!existing.has_scento && c.scentoPortrait);

        if (needsUpdate) {
          updateExistingStmt.run(
            c.releaseYear ?? null,
            c.country ?? null,
            JSON.stringify(mergedPerf),
            JSON.stringify(mergedAcc),
            JSON.stringify(mergedTop),
            JSON.stringify(mergedMid),
            JSON.stringify(mergedBase),
            JSON.stringify(mergedAll),
            mergedPerf.join(' | '),
            mergedAcc.join(' | '),
            mergedAll.join(' | '),
            c.description ?? null,
            JSON.stringify(mergedDatasets),
            c.scentoPortrait ? JSON.stringify(c.scentoPortrait) : null,
            exId
          );

          enriched += 1;
        }

        if (c.imageUrl && !existingImageFragranceIds.has(exId)) {
          insertImageStmt.run(
            exId,
            Number(existing.external_id),
            c.imageUrl,
            c.imageAttribution || 'Official house catalog reference'
          );
          existingImageFragranceIds.add(exId);
          imagesAdded += 1;
        }
        continue;
      }

      // Insert brand-new release
      const hintYear = KNOWN_RELEASE_YEAR_HINTS[`${normalizeKey(brandName)}::${nNorm}`] ?? null;
      const finalYear = c.releaseYear ?? hintYear;

      let extId = c.externalId && c.externalId > 0 ? c.externalId : deterministicNegativeId(`${brandName}::${c.name}`);
      if (extId < 0) {
        while (usedNegIds.has(extId)) extId -= 1;
        usedNegIds.add(extId);
      } else {
        // Ensure no external_id clash
        if (byExternalId.has(extId)) continue;
      }

      const newId = c.externalId
        ? `fragrantica-${c.externalId}`
        : `release-${slugify(brandName)}-${slugify(c.name)}`;

      // Skip if this deterministic ID already landed in this batch
      if (existingSlugs.has(newId)) continue;
      existingSlugs.add(newId);

      const perf = c.perfumers || [];
      const acc = c.mainAccords || [];
      const top = c.topNotes || [];
      const mid = c.middleNotes || [];
      const base = c.baseNotes || [];
      const all = unionCaseInsensitive([], [...top, ...mid, ...base, ...(c.allNotes || [])]);

      insertFragranceStmt.run(
        newId,
        extId,
        c.sourceUrl,
        c.slug,
        c.name,
        brandId,
        brandName,
        c.country || null,
        c.gender || 'unisex',
        finalYear,
        JSON.stringify(perf),
        JSON.stringify(acc),
        JSON.stringify(top),
        JSON.stringify(mid),
        JSON.stringify(base),
        JSON.stringify(all),
        perf.join(' | '),
        acc.join(' | '),
        all.join(' | '),
        c.description || null,
        JSON.stringify([c.datasetTag]),
        c.scentoPortrait ? JSON.stringify(c.scentoPortrait) : null
      );

      insertFtsStmt.run(
        newId,
        c.name,
        brandName,
        acc.join(' | '),
        all.join(' | '),
        perf.join(' | ')
      );

      if (c.imageUrl) {
        insertImageStmt.run(
          newId,
          extId,
          c.imageUrl,
          c.imageAttribution || 'Official house catalog reference'
        );
        existingImageFragranceIds.add(newId);
        imagesAdded += 1;
      }

      byBrandAndName.set(key, {
        id: newId,
        external_id: extId,
        name: c.name,
        brand_name: brandName,
      });
      imported += 1;
      if (addedSamples.length < 15) {
        addedSamples.push({ name: c.name, brandName, releaseYear: finalYear });
      }
    }

    // Backfill release_year on matching existing Scento/catalog records missing release_year
    const backfillYearStmt = db.prepare(
      `UPDATE fragrances SET release_year = ? WHERE id = ? AND release_year IS NULL`
    );
    for (const [hintKey, hintYear] of Object.entries(KNOWN_RELEASE_YEAR_HINTS)) {
      const matchedRow = byBrandAndName.get(hintKey);
      if (matchedRow && !matchedRow.release_year) {
        backfillYearStmt.run(hintYear, String(matchedRow.id));
      }
    }

    // Refresh brand counts & FTS index once if any rows changed
    if (enriched > 0) {
      db.exec(`
        DELETE FROM fragrances_fts;
        INSERT INTO fragrances_fts (fragrance_id, name, brand_name, accords_text, notes_text, perfumers_text)
        SELECT id, name, brand_name, accords_text, notes_text, perfumers_text FROM fragrances;
      `);
    }

    if (imported > 0 || enriched > 0) {
      db.exec(`
        UPDATE brands
        SET fragrance_count = (
          SELECT COUNT(*) FROM fragrances WHERE fragrances.brand_id = brands.id
        );
      `);
    }

    const totalRow = db.prepare(`SELECT COUNT(*) AS cnt FROM fragrances`).get() as { cnt: number };
    const brandsRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM brands WHERE fragrance_count > 0`)
      .get() as { cnt: number };

    db.prepare(
      `INSERT INTO catalog_import_runs (
         completed_at, source_files_json, source_rows, imported_fragrances, updated_records,
         skipped_rows, duplicate_ids, invalid_urls, image_references, status
       ) VALUES (datetime('now'), ?, ?, ?, ?, 0, 0, 0, ?, 'completed')`
    ).run(
      JSON.stringify([AUTO_SYNC_SOURCE_TAG, ...checkedSources]),
      mergedMap.size,
      imported,
      enriched,
      imagesAdded
    );

    db.exec('COMMIT');
    inTx = false;

    invalidateCatalogCaches();
    invalidateIntelCaches();

    const durationMs = Date.now() - startMs;
    const dedupErrors = sourceErrors.slice(0, 20);
    const result: SyncRunResult = {
      startedAt,
      completedAt: new Date().toISOString(),
      durationMs,
      mode,
      imported,
      enriched,
      imagesAdded,
      checkedSources: Array.from(new Set(checkedSources)),
      sourceErrors: dedupErrors,
      addedSamples,
      totalFragrances: Number(totalRow.cnt),
      totalBrands: Number(brandsRow.cnt),
    };
    lastResult = result;
    console.info(
      `[release-sync] Completed in ${durationMs}ms (mode=${mode}, sources=${result.checkedSources.length}, errors=${dedupErrors.length}, +${imported} imported, ${enriched} enriched, +${imagesAdded} images).`
    );
    return result;
  } catch (err) {
    if (inTx) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
    }
    console.error(
      `[release-sync] SQLite write phase failed after ${Date.now() - startMs}ms:`,
      formatErrorMessage(err)
    );
    throw err;
  } finally {
    try {
      db.close();
    } catch {
      // ignore close error
    }
  }
}

export async function runAutoBrowserRefreshSync(): Promise<{
  skipped: boolean;
  reason?: string;
  result: SyncRunResult | null;
}> {
  if (!fs.existsSync(SQLITE_DB_PATH)) {
    return { skipped: true, reason: 'sqlite_unconfigured', result: null };
  }
  if (activeSyncPromise) {
    const result = await activeSyncPromise;
    return { skipped: false, result };
  }
  const now = Date.now();
  if (now - lastAutoRefreshAttemptAt < BROWSER_REFRESH_COOLDOWN_MS && lastResult) {
    return { skipped: true, reason: 'cooldown', result: lastResult };
  }
  lastAutoRefreshAttemptAt = now;
  const result = await runReleaseSync({ mode: 'auto' });
  return { skipped: false, result };
}

export function startAutoReleaseScheduler(): void {
  if (autoSyncTimer) return;

  // Non-blocking startup delta check if last auto sync was > 12h ago
  setTimeout(() => {
    try {
      const status = getSyncStatus();
      const lastTs = status.lastSyncAt ? Date.parse(status.lastSyncAt) : 0;
      const stale = !Number.isFinite(lastTs) || Date.now() - lastTs > AUTO_SYNC_INTERVAL_MS;
      if (stale && fs.existsSync(SQLITE_DB_PATH)) {
        runReleaseSync({ mode: 'auto' })
          .then((res) => {
            if (res.imported > 0 || res.enriched > 0) {
              console.log(
                `[AutoReleaseSync] Added ${res.imported} new releases, enriched ${res.enriched} entries.`
              );
            }
          })
          .catch((err) => {
            console.warn('[AutoReleaseSync] Startup check skipped:', err instanceof Error ? err.message : err);
          });
      }
    } catch {
      // ignore startup check error
    }
  }, 15_000);

  autoSyncTimer = setInterval(() => {
    runReleaseSync({ mode: 'auto' })
      .then((res) => {
        console.log(
          `[AutoReleaseSync] Scheduled check complete: +${res.imported} imported, ${res.enriched} enriched.`
        );
      })
      .catch((err) => {
        console.warn('[AutoReleaseSync] Scheduled check error:', err instanceof Error ? err.message : err);
      });
  }, AUTO_SYNC_INTERVAL_MS);

  if (typeof autoSyncTimer.unref === 'function') {
    autoSyncTimer.unref();
  }
}
