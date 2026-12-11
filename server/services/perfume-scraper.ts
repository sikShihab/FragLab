import { queryCatalogPage } from '../db.js';
import { fetchWithSafeRedirects } from '../security.js';
import type { LiveGroundingSource, LivePerfumeEntry, LivePerfumeNewsItem } from './live-perfume-search.js';

export interface PublicScrapeResult {
  fetchedAt: string;
  query: string | null;
  trendingNow: LivePerfumeEntry[];
  newReleases: LivePerfumeEntry[];
  news: LivePerfumeNewsItem[];
  sources: LiveGroundingSource[];
}

interface HouseCatalogSource {
  brandName: string;
  url: string;
  tier: 'niche' | 'designer' | 'dupe';
  currencyHint: string;
  defaultDupeOf?: string;
}

interface NewsFeedSource {
  name: string;
  url: string;
}

// Strict SSRF-safe allowlist of public perfume databases and retail product JSON catalogs
const HOUSE_CATALOG_SOURCES: HouseCatalogSource[] = [
  {
    brandName: 'ScentSplit',
    url: 'https://www.scentsplit.com/products.json?limit=30',
    tier: 'niche',
    currencyHint: 'USD',
  },
  {
    brandName: 'French Avenue',
    url: 'https://frenchavenue.com/products.json?limit=24',
    tier: 'dupe',
    currencyHint: 'AED',
  },
  {
    brandName: 'Afnan',
    url: 'https://www.afnan.com/products.json?limit=24',
    tier: 'dupe',
    currencyHint: 'AED',
  },
  {
    brandName: 'Initio Parfums Prives',
    url: 'https://initioparfums.com/products.json?limit=20',
    tier: 'niche',
    currencyHint: 'EUR',
  },
  {
    brandName: 'Zoologist Perfumes',
    url: 'https://www.zoologistperfumes.com/products.json?limit=20',
    tier: 'niche',
    currencyHint: 'USD',
  },
  {
    brandName: 'Armaf',
    url: 'https://armafperfume.com/products.json?limit=20',
    tier: 'dupe',
    currencyHint: 'INR',
  },
  {
    brandName: 'Khadlaj Perfumes',
    url: 'https://khadlaj-perfumes.com/products.json?limit=20',
    tier: 'dupe',
    currencyHint: 'AED',
  },
  {
    brandName: 'Rayhaan',
    url: 'https://rayhaanperfumes.com/products.json?limit=20',
    tier: 'dupe',
    currencyHint: 'AED',
  },
  {
    brandName: 'Paris Corner',
    url: 'https://pariscornerperfumes.com/products.json?limit=20',
    tier: 'dupe',
    currencyHint: 'AED',
  },
  {
    brandName: 'Kayali Fragrances',
    url: 'https://www.kayali.com/products.json?limit=20',
    tier: 'designer',
    currencyHint: 'AED',
  },
  {
    brandName: 'Imaginary Authors',
    url: 'https://imaginaryauthors.com/products.json?limit=16',
    tier: 'niche',
    currencyHint: 'USD',
  },
  {
    brandName: 'Snif',
    url: 'https://snif.co/products.json?limit=16',
    tier: 'designer',
    currencyHint: 'USD',
  },
  {
    brandName: 'DedCool',
    url: 'https://dedcool.com/products.json?limit=16',
    tier: 'designer',
    currencyHint: 'USD',
  },
];

const NEWS_RSS_SOURCES: NewsFeedSource[] = [
  { name: 'Now Smell This', url: 'https://nstperfume.com/feed/' },
  { name: 'CaFleureBon', url: 'https://cafleurebon.com/feed/' },
  { name: 'Bois de Jasmin', url: 'https://boisdejasmin.com/feed' },
  { name: 'Fragrance Today', url: 'https://fragrancetoday.com/feed/' },
];

const KNOWN_DUPE_LINEAGE: Array<{ match: RegExp; og: string }> = [
  { match: /\bliquid\s+brun\b/i, og: 'Parfums de Marly Althair' },
  { match: /\bvulcan\s+feu\b/i, og: 'Stephane Humbert Lucas God of Fire' },
  { match: /\b9\s*pm\s+rebel\b/i, og: 'Creed Aventus / BR540 Hybrid' },
  { match: /\b9\s*pm\b/i, og: 'Jean Paul Gaultier Ultra Male' },
  { match: /\bsupremacy\s+collector/i, og: 'Creed Aventus Absolu' },
  { match: /\bsupremacy\s+not\s+only\s+intense\b/i, og: 'Nishane Hacivat' },
  { match: /\bclub\s+de\s+nuit\s+intense\b/i, og: 'Creed Aventus' },
  { match: /\bisland\b/i, og: 'Jean Paul Gaultier Le Beau Le Parfum' },
  { match: /\bpacific\s+aura\b/i, og: 'Louis Vuitton Pacific Chill' },
  { match: /\baether\b/i, og: 'Parfums de Marly Greenley' },
  { match: /\bturathi\s+blue\b/i, og: 'Bvlgari Tygar' },
  { match: /\bkhair\s+pistachio\b/i, og: 'Kayali Yum Pistachio Gelato' },
  { match: /\bkhair\s+confection\b/i, og: 'Kayali Vanilla Candy Rock Sugar' },
];

function expandHostVariants(hostname: string): string[] {
  const clean = hostname.toLowerCase();
  return clean.startsWith('www.') ? [clean, clean.slice(4)] : [clean, `www.${clean}`];
}

const ALLOWED_SCRAPE_HOSTS = new Set<string>([
  ...HOUSE_CATALOG_SOURCES.flatMap((s) => expandHostVariants(new URL(s.url).hostname)),
  ...NEWS_RSS_SOURCES.flatMap((s) => expandHostVariants(new URL(s.url).hostname)),
  'www.scento.com',
  'scento.com',
]);

const SCRAPE_CACHE_TTL_MS = 25 * 60 * 1000;
const FETCH_TIMEOUT_MS = 6000;

let defaultScrapeCache: { data: PublicScrapeResult; expiresAt: number } | null = null;
const queryScrapeCache = new Map<string, { data: PublicScrapeResult; expiresAt: number }>();

function assertAllowedHost(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!ALLOWED_SCRAPE_HOSTS.has(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function isSafePublicUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function decodeHtmlEntities(text: string): string {
  return String(text || '')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCharCode(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCharCode(code) : '';
    })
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

export function stripHtmlToText(html: string, maxLen = 300): string {
  const withoutScripts = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const stripped = decodeHtmlEntities(
    withoutScripts
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(?:p|div|li|tr|h\d)>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.length > maxLen ? `${stripped.slice(0, maxLen - 1).trimEnd()}…` : stripped;
}

function cleanProductName(rawTitle: string, brandName: string): string {
  let title = decodeHtmlEntities(rawTitle)
    .replace(/\s*[-|–]\s*\d+\s*(?:ml|mL|fl\.?\s*oz|oz)\b.*$/i, '')
    .replace(/\s*\(\s*\d+\s*(?:ml|mL|fl\.?\s*oz)\s*\)/gi, '')
    .replace(/\s+\b\d+\s*(?:ml|mL)\b/gi, '')
    .replace(/\s*\b(?:Perfume Spray|Perfumed Spray|Luxury Fragrance|Eau de Parfum|Eau de Toilette|Extrait de Parfum)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const escaped = brandName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const prefixed = title.match(new RegExp(`^${escaped}\\s*[-–:]\\s*(.+)$`, 'i'));
  if (prefixed?.[1]) title = prefixed[1].trim();
  return title;
}

function isNonFragranceItem(title: string, productType: string, tags: string[]): boolean {
  const hay = `${title} ${productType} ${tags.join(' ')}`.toLowerCase();
  return /\b(bundle|duo|trio|combo|gift\s*set|gift\s*card|voucher|discovery\s*set|discovery\s*kit|sample\s*set|sample\s*pack|travel\s*set|pack\s*of|set\s*of\s*\d|pcs\s*gift|bakhoor|muattar|air\s*freshener|room\s*spray|candle|diffuser|deodorant|body\s*lotion|body\s*mist|body\s*spray|hair\s*mist|hair\s*and\s*body|hand\s*cream|shower\s*gel|soap|accessories|tote|merch|shirt)\b/.test(
    hay
  );
}

function extractCompactNotes(plainText: string): string | null {
  const topMatch = plainText.match(/(?:top\s*notes?|opening)\s*[:\-–]\s*([^.;\n]+)/i);
  const midMatch = plainText.match(/(?:middle\s*notes?|heart\s*notes?)\s*[:\-–]\s*([^.;\n]+)/i);
  const baseMatch = plainText.match(/(?:base\s*notes?|drydown)\s*[:\-–]\s*([^.;\n]+)/i);
  const collected = [topMatch?.[1], midMatch?.[1], baseMatch?.[1]]
    .filter((s): s is string => Boolean(s))
    .join(', ')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 28);

  if (collected.length > 0) {
    const uniq = Array.from(new Set(collected)).slice(0, 5);
    return uniq.join(', ');
  }
  const genericNotesMatch = plainText.match(/(?:notes|key\s*notes|fragrance\s*notes)\s*[:\-–]\s*([^.;\n]+)/i);
  if (genericNotesMatch?.[1]) {
    const parts = genericNotesMatch[1]
      .split(/,|&|\band\b/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 28)
      .slice(0, 5);
    if (parts.length > 0) return parts.join(', ');
  }
  return null;
}

export function formatVariantPriceRange(
  variants: Array<{ title?: string; price?: string | number }> | undefined,
  currency = 'USD'
): string | null {
  if (!Array.isArray(variants) || variants.length === 0) return null;
  const maxPriceCap = currency === 'INR' ? 100_000 : 3000;
  const nums = variants
    .map((v) => Number.parseFloat(String(v?.price ?? '')))
    .filter((n) => Number.isFinite(n) && n > 0 && n < maxPriceCap);

  if (nums.length === 0) return null;
  const min = Math.min(...nums);
  const max = Math.max(...nums);

  const fmt = (n: number) => {
    const rounded = Number.isInteger(n) ? String(n) : n.toFixed(0);
    if (currency === 'EUR') return `€${rounded}`;
    if (currency === 'INR') return `₹${rounded}`;
    if (currency === 'AED') return `${rounded} AED`;
    return `$${rounded}`;
  };

  const sizeMatch = String(variants[0]?.title || '').match(/(\d+\s*ml)/i);
  const sizeSuffix = sizeMatch ? ` / ${sizeMatch[1].toLowerCase()}` : '';

  if (Math.abs(max - min) < 1) {
    return `${fmt(min)}${sizeSuffix}`;
  }
  const sym = currency === 'EUR' ? '€' : currency === 'INR' ? '₹' : currency === 'AED' ? '' : '$';
  const suffix = currency === 'AED' ? ' AED' : ` ${currency}`;
  return `${sym}${Math.round(min)}–${sym}${Math.round(max)}${suffix}`;
}

function detectDupeParent(name: string, bodyText: string): string | null {
  for (const rule of KNOWN_DUPE_LINEAGE) {
    if (rule.match.test(name)) return rule.og;
  }
  const inspired = bodyText.match(/\b(?:inspired\s+by|alternative\s+to|reminiscent\s+of)\s+([A-Z][A-Za-z0-9'’\-\s]{3,36}?)(?:[.,;\n]|$)/);
  if (inspired?.[1]) return inspired[1].trim();
  return null;
}

async function fetchAllowlistedJson<T>(rawUrl: string): Promise<T | null> {
  const url = assertAllowedHost(rawUrl);
  if (!url) return null;
  try {
    const res = await fetchWithSafeRedirects(url, {
      allowedHosts: ALLOWED_SCRAPE_HOSTS,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FragranceLabScraper/1.0)',
        Accept: 'application/json',
      },
      timeoutMs: FETCH_TIMEOUT_MS,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchAllowlistedText(rawUrl: string): Promise<string | null> {
  const url = assertAllowedHost(rawUrl);
  if (!url) return null;
  try {
    const res = await fetchWithSafeRedirects(url, {
      allowedHosts: ALLOWED_SCRAPE_HOSTS,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FragranceLabScraper/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml, text/html',
      },
      timeoutMs: FETCH_TIMEOUT_MS,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function formatPublishedHint(rawDate: string): string | null {
  if (!rawDate) return null;
  const dt = new Date(rawDate);
  if (Number.isNaN(dt.getTime())) {
    const m = rawDate.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}\b/i);
    return m ? m[0] : null;
  }
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function parseRssItems(xml: string, sourceName: string): LivePerfumeNewsItem[] {
  const items: LivePerfumeNewsItem[] = [];
  const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];

  for (const m of itemMatches.slice(0, 8)) {
    const block = m[1];
    const titleRaw =
      block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)?.[1] || '';
    const linkRaw =
      block.match(/<link>([^<]+)<\/link>/)?.[1] ||
      block.match(/<guid[^>]*>(https?:\/\/[^<]+)<\/guid>/)?.[1] ||
      '';
    const pubDateRaw =
      block.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1] ||
      block.match(/<dc:date>([^<]+)<\/dc:date>/)?.[1] ||
      '';
    const descRaw =
      block.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/)?.[1] || '';

    const headline = stripHtmlToText(titleRaw, 140);
    const summary = stripHtmlToText(descRaw, 220);
    if (!headline || headline.length < 6) continue;
    if (/open thread|weekend poll|giveaway winners/i.test(headline)) continue;

    items.push({
      headline,
      sourceName,
      publishedHint: formatPublishedHint(pubDateRaw),
      summary: summary || `${sourceName} fragrance editorial update.`,
      url: isSafePublicUrl(linkRaw) ? linkRaw.trim() : null,
    });
  }

  return items;
}

async function scrapeNewsFeeds(query: string | null): Promise<{
  news: LivePerfumeNewsItem[];
  launchHeadlines: Array<{ name: string; brandName: string; year: number | null; url: string | null; summary: string }>;
  sources: LiveGroundingSource[];
}> {
  const news: LivePerfumeNewsItem[] = [];
  const launchHeadlines: Array<{
    name: string;
    brandName: string;
    year: number | null;
    url: string | null;
    summary: string;
  }> = [];
  const sources: LiveGroundingSource[] = [];

  const xmlList = await Promise.all(
    NEWS_RSS_SOURCES.map(async (src) => ({
      src,
      xml: await fetchAllowlistedText(src.url),
    }))
  );

  for (const { src, xml } of xmlList) {
    if (!xml) continue;
    sources.push({
      title: src.name,
      uri: new URL(src.url).origin,
    });

    const parsed = parseRssItems(xml, src.name);
    for (const item of parsed) {
      news.push(item);

      const nstLaunch = item.headline.match(/^(.+?)\s*~\s*new fragrances?$/i);
      if (nstLaunch?.[1]) {
        const subject = nstLaunch[1].replace(/\s*&\s*more$/i, '').trim();
        const words = subject.split(/\s+/);
        if (words.length >= 2) {
          const yearMatch = item.publishedHint?.match(/\b(202[4-9])\b/);
          launchHeadlines.push({
            brandName: words[0],
            name: words.slice(1).join(' '),
            year: yearMatch ? Number.parseInt(yearMatch[1], 10) : new Date().getFullYear(),
            url: item.url,
            summary: item.summary,
          });
        }
      }
    }
  }

  const qLower = query?.toLowerCase() || '';
  const filteredNews = qLower
    ? news.filter(
        (n) =>
          n.headline.toLowerCase().includes(qLower) ||
          n.summary.toLowerCase().includes(qLower) ||
          n.sourceName.toLowerCase().includes(qLower)
      )
    : news;

  return {
    news: (filteredNews.length > 0 ? filteredNews : news).slice(0, 8),
    launchHeadlines,
    sources,
  };
}

async function scrapeScentoPublicDatabase(query: string | null): Promise<{
  entries: LivePerfumeEntry[];
  sources: LiveGroundingSource[];
}> {
  const entries: LivePerfumeEntry[] = [];
  const sources: LiveGroundingSource[] = [];

  if (query) {
    const res = await fetchAllowlistedJson<{
      detail?: { matches?: Array<{ kind?: string; name?: string; house?: string; subfamily?: string; page?: string }> };
    }>(`https://www.scento.com/api/perfume/v1/perfumes?q=${encodeURIComponent(query)}`);

    if (res?.detail?.matches && res.detail.matches.length > 0) {
      sources.push({ title: 'Scento Perfume Database', uri: 'https://www.scento.com' });
      for (const m of res.detail.matches.slice(0, 6)) {
        if (m.kind && m.kind !== 'perfume') continue;
        if (!m.name || !m.house) continue;
        entries.push({
          name: m.name.trim(),
          brandName: m.house.trim(),
          category: 'popular',
          releaseYear: null,
          priceRange: null,
          notesSummary: m.subfamily ? m.subfamily.trim() : null,
          reason: 'Indexed on public perfume archive Scento.',
          dupeOf: null,
          catalogId: null,
          sourceUrl: isSafePublicUrl(m.page) ? m.page : 'https://www.scento.com',
          imageUrl: null,
        });
      }
    }
    return { entries, sources };
  }

  const xml = await fetchAllowlistedText('https://www.scento.com/sitemap/recent.xml');
  if (!xml) return { entries, sources };

  sources.push({ title: 'Scento Recent Database', uri: 'https://www.scento.com' });
  const slugs = [...xml.matchAll(/<loc>https:\/\/www\.scento\.com\/perfumes\/([^<]+)<\/loc>/g)]
    .map((m) => decodeURIComponent(m[1]).trim())
    .slice(0, 6);

  const portraits = await Promise.all(
    slugs.map((slug) =>
      fetchAllowlistedJson<{
        detail?: {
          name?: string;
          house?: string;
          year?: number | null;
          family?: string | null;
          notes?: string[] | null;
          pyramid?: { top?: string[]; heart?: string[]; base?: string[] } | null;
        };
        lede?: string;
        scento_page?: { url?: string };
      }>(`https://www.scento.com/api/perfume/v1/perfumes/${encodeURIComponent(slug)}`)
    )
  );

  for (const p of portraits) {
    const d = p?.detail;
    if (!d?.name || !d?.house) continue;
    const notesList = [
      ...(d.pyramid?.top || []),
      ...(d.pyramid?.heart || []),
      ...(d.notes || []),
    ]
      .filter(Boolean)
      .slice(0, 5);
    entries.push({
      name: d.name.trim(),
      brandName: d.house.trim(),
      category: d.year && d.year >= 2025 ? 'new_release' : 'popular',
      releaseYear: typeof d.year === 'number' ? d.year : null,
      priceRange: null,
      notesSummary: notesList.length > 0 ? notesList.join(', ') : d.family || null,
      reason: stripHtmlToText(p?.lede || '', 130) || 'Recent public database entry.',
      dupeOf: null,
      catalogId: null,
      sourceUrl: isSafePublicUrl(p?.scento_page?.url) ? p!.scento_page!.url! : 'https://www.scento.com',
      imageUrl: null,
    });
  }

  return { entries, sources };
}

async function scrapeHouseCatalogPricing(query: string | null): Promise<{
  products: Array<LivePerfumeEntry & { _sourceKey?: string }>;
  sources: LiveGroundingSource[];
}> {
  const qLower = query?.toLowerCase() || '';
  const selectedSources = HOUSE_CATALOG_SOURCES;

  const products: Array<LivePerfumeEntry & { _sourceKey?: string }> = [];
  const sources: LiveGroundingSource[] = [];

  const responses = await Promise.all(
    selectedSources.map(async (src) => ({
      src,
      payload: await fetchAllowlistedJson<{ products?: Array<Record<string, unknown>> }>(src.url),
    }))
  );

  for (const { src, payload } of responses) {
    const list = payload?.products;
    if (!Array.isArray(list) || list.length === 0) continue;

    const origin = new URL(src.url).origin;
    sources.push({
      title: src.brandName,
      uri: origin,
    });

    for (const p of list) {
      const rawTitle = String(p.title || '').trim();
      const handle = String(p.handle || '').trim();
      const productType = String(p.product_type || '').trim();
      const tags = Array.isArray(p.tags) ? p.tags.map(String) : [];
      if (!rawTitle || !handle) continue;
      if (isNonFragranceItem(rawTitle, productType, tags)) continue;

      const resolvedBrand =
        src.brandName === 'ScentSplit' && typeof p.vendor === 'string' && p.vendor.trim()
          ? p.vendor.trim()
          : src.brandName;

      const name = cleanProductName(rawTitle, resolvedBrand);
      if (!name || name.length < 2) continue;

      const bodyText = stripHtmlToText(String(p.body_html || ''), 480);
      if (qLower) {
        const hay = `${resolvedBrand} ${name} ${bodyText} ${tags.join(' ')}`.toLowerCase();
        if (!hay.includes(qLower)) continue;
      }

      const variants = Array.isArray(p.variants)
        ? (p.variants as Array<{ title?: string; price?: string | number }>)
        : [];
      const priceRange = formatVariantPriceRange(variants, src.currencyHint);

      const pubStr = String(p.published_at || p.created_at || '');
      const pubYearMatch = pubStr.match(/^(\d{4})/);
      const pubYear = pubYearMatch ? Number.parseInt(pubYearMatch[1], 10) : null;
      const clampedYear =
        pubYear && pubYear >= 2000 && pubYear <= new Date().getFullYear() ? pubYear : null;

      const dupeOf = src.tier === 'dupe' ? detectDupeParent(name, bodyText) : null;
      const images = Array.isArray(p.images) ? (p.images as Array<{ src?: string }>) : [];
      const imageUrl = isSafePublicUrl(images[0]?.src) ? images[0]!.src!.trim() : null;
      const notesSummary = extractCompactNotes(bodyText);

      const category: LivePerfumeEntry['category'] =
        dupeOf || src.tier === 'dupe'
          ? 'dupe'
          : clampedYear && clampedYear >= 2025
          ? 'new_release'
          : 'trending';

      products.push({
        name,
        brandName: resolvedBrand,
        category,
        releaseYear: clampedYear,
        priceRange,
        notesSummary,
        reason:
          src.brandName === 'ScentSplit'
            ? 'Live decant & bottle pricing from ScentSplit storefront.'
            : dupeOf
            ? `Trending ${resolvedBrand} release inspired by ${dupeOf}.`
            : `Live catalog pricing and release feed from ${resolvedBrand}.`,
        dupeOf,
        catalogId: null,
        sourceUrl: `${origin}/products/${handle}`,
        imageUrl,
        _sourceKey: src.brandName,
      });
    }
  }

  return { products, sources };
}

async function attachCatalogId(entry: LivePerfumeEntry): Promise<void> {
  try {
    const exact = await queryCatalogPage({
      q: `${entry.brandName} ${entry.name}`.trim(),
      sort: 'rating_count_desc',
      page: 1,
      pageSize: 2,
    });
    if (exact.items[0]?.id) {
      entry.catalogId = exact.items[0].id;
      if (!entry.notesSummary && exact.items[0].allNotes.length > 0) {
        entry.notesSummary = exact.items[0].allNotes.slice(0, 4).join(', ');
      }
      return;
    }
    const byName = await queryCatalogPage({
      q: entry.name,
      sort: 'rating_count_desc',
      page: 1,
      pageSize: 2,
    });
    if (byName.items[0]?.id) {
      entry.catalogId = byName.items[0].id;
      if (!entry.notesSummary && byName.items[0].allNotes.length > 0) {
        entry.notesSummary = byName.items[0].allNotes.slice(0, 4).join(', ');
      }
    }
  } catch {
    // Non-fatal
  }
}

export async function scrapePublicPerfumeDatabases(options?: {
  query?: string;
  forceRefresh?: boolean;
}): Promise<PublicScrapeResult> {
  const rawQuery = options?.query?.trim() || '';
  const query = rawQuery ? rawQuery.slice(0, 100) : null;
  const forceRefresh = Boolean(options?.forceRefresh);
  const cacheKey = query ? query.toLowerCase() : '__default__';

  if (!forceRefresh) {
    if (!query && defaultScrapeCache && defaultScrapeCache.expiresAt > Date.now()) {
      return defaultScrapeCache.data;
    }
    if (query) {
      const hit = queryScrapeCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        return hit.data;
      }
    }
  }

  const fetchedAt = new Date().toISOString();

  const [newsRes, pricingRes, scentoRes] = await Promise.all([
    scrapeNewsFeeds(query),
    scrapeHouseCatalogPricing(query),
    scrapeScentoPublicDatabase(query),
  ]);

  // Deduplicate and pick balanced mix across dupes, niche/designer, new releases, and live priced bottles
  const seenKeys = new Set<string>();
  const dedupePush = (list: LivePerfumeEntry[], item: LivePerfumeEntry) => {
    const key = `${item.brandName.toLowerCase()}::${item.name.toLowerCase()}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    list.push(item);
  };

  // Interleave across storefronts/houses so Trending shows niche, designer, and dupe pricing together
  const bySource = new Map<string, LivePerfumeEntry[]>();
  for (const prod of pricingRes.products) {
    if (!prod.priceRange) continue;
    const { _sourceKey, ...cleanProd } = prod;
    const bucket = _sourceKey || cleanProd.brandName;
    const arr = bySource.get(bucket) || [];
    arr.push(cleanProd);
    bySource.set(bucket, arr);
  }

  const trendingNow: LivePerfumeEntry[] = [];
  const sourceQueues = Array.from(bySource.values());
  let round = 0;
  while (trendingNow.length < 8 && round < 4) {
    let addedInRound = false;
    for (const q of sourceQueues) {
      if (q[round] && trendingNow.length < 8) {
        dedupePush(trendingNow, q[round]);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  // Supplement trendingNow with scento matches if query filtered out house pricing
  for (const s of scentoRes.entries) {
    if (trendingNow.length >= 8) break;
    dedupePush(trendingNow, s);
  }

  const newReleases: LivePerfumeEntry[] = [];
  const seenRelease = new Set<string>();

  for (const lh of newsRes.launchHeadlines) {
    const key = `${lh.brandName.toLowerCase()}::${lh.name.toLowerCase()}`;
    if (seenRelease.has(key)) continue;
    if (query && !key.includes(query.toLowerCase()) && !lh.summary.toLowerCase().includes(query.toLowerCase())) {
      continue;
    }
    seenRelease.add(key);
    newReleases.push({
      name: lh.name,
      brandName: lh.brandName,
      category: 'new_release',
      releaseYear: lh.year,
      priceRange: null,
      notesSummary: null,
      reason: lh.summary || 'Announced in fragrance launch press.',
      dupeOf: null,
      catalogId: null,
      sourceUrl: lh.url,
      imageUrl: null,
    });
    if (newReleases.length >= 4) break;
  }

  for (const prod of pricingRes.products) {
    if (newReleases.length >= 8) break;
    if (prod.releaseYear && prod.releaseYear >= 2025) {
      const key = `${prod.brandName.toLowerCase()}::${prod.name.toLowerCase()}`;
      if (seenRelease.has(key)) continue;
      seenRelease.add(key);
      const { _sourceKey: _discard, ...cleanProd } = prod;
      newReleases.push({ ...cleanProd, category: 'new_release' });
    }
  }

  for (const s of scentoRes.entries) {
    if (newReleases.length >= 8) break;
    const key = `${s.brandName.toLowerCase()}::${s.name.toLowerCase()}`;
    if (seenRelease.has(key)) continue;
    seenRelease.add(key);
    newReleases.push({ ...s, category: 'new_release' });
  }

  await Promise.all([
    ...trendingNow.map(attachCatalogId),
    ...newReleases.map(attachCatalogId),
  ]);

  const sourceMap = new Map<string, LiveGroundingSource>();
  for (const s of [...newsRes.sources, ...scentoRes.sources, ...pricingRes.sources]) {
    if (!sourceMap.has(s.uri)) {
      sourceMap.set(s.uri, s);
    }
  }

  const result: PublicScrapeResult = {
    fetchedAt,
    query,
    trendingNow,
    newReleases,
    news: newsRes.news,
    sources: Array.from(sourceMap.values()).slice(0, 12),
  };

  if (!query && (trendingNow.length > 0 || newReleases.length > 0 || newsRes.news.length > 0)) {
    defaultScrapeCache = { data: result, expiresAt: Date.now() + SCRAPE_CACHE_TTL_MS };
  } else if (query) {
    if (queryScrapeCache.size > 50) {
      const firstKey = queryScrapeCache.keys().next().value;
      if (firstKey) queryScrapeCache.delete(firstKey);
    }
    queryScrapeCache.set(cacheKey, { data: result, expiresAt: Date.now() + SCRAPE_CACHE_TTL_MS });
  }

  return result;
}

export function clearPublicScrapeCache(): void {
  defaultScrapeCache = null;
  queryScrapeCache.clear();
}
