import { fetchWithSafeRedirects } from '../security.js';
import { getCachedEntityMediaBatch, upsertEntityMediaCache } from '../user-store.js';

export type EntityMediaType = 'perfumer' | 'house';

export interface EntityMediaResult {
  type: EntityMediaType;
  name: string;
  key: string;
  imageUrl: string | null;
  source: string | null;
}

const WIKI_USER_AGENT = 'FragranceLabArchive/1.0 (https://fragrancelab.online; fragrancelab.online@gmail.com)';
const POSITIVE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const NEGATIVE_TTL_MS = 12 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 3800;
const MAX_HTML_BYTES = 280_000;
const MAX_MEM_CACHE = 2000;

export const ALLOWED_WIKI_MEDIA_HOSTS = new Set([
  'en.wikipedia.org',
  'fr.wikipedia.org',
  'www.wikidata.org',
  'commons.wikimedia.org',
  'upload.wikimedia.org',
]);

// Curated official fragrance house storefront hostnames for safe logo/icon extraction
// when Wikidata does not carry a P154 logo image.
export const OFFICIAL_HOUSE_HOMEPAGES: Record<string, string> = {
  'acqua di parma': 'https://www.acquadiparma.com',
  afnan: 'https://www.afnan.com',
  'alexandria fragrances': 'https://alexandriafragrances.com',
  amouage: 'https://www.amouage.com',
  armaf: 'https://armafperfume.com',
  byredo: 'https://www.byredo.com',
  chanel: 'https://www.chanel.com',
  creed: 'https://www.creedboutique.com',
  dedcool: 'https://dedcool.com',
  dior: 'https://www.dior.com',
  'christian dior': 'https://www.dior.com',
  diptyque: 'https://www.diptyqueparis.com',
  'french avenue': 'https://frenchavenue.com',
  'giorgio armani': 'https://www.armani.com',
  givenchy: 'https://www.givenchybeauty.com',
  guerlain: 'https://www.guerlain.com',
  'imaginary authors': 'https://imaginaryauthors.com',
  'initio parfums prives': 'https://initioparfums.com',
  'jean paul gaultier': 'https://www.jeanpaulgaultier.com',
  'jo malone london': 'https://www.jomalone.com',
  'jo malone': 'https://www.jomalone.com',
  'kayali fragrances': 'https://www.kayali.com',
  kayali: 'https://www.kayali.com',
  'khadlaj perfumes': 'https://khadlaj-perfumes.com',
  'lattafa perfumes': 'https://lattafa.com',
  lattafa: 'https://lattafa.com',
  'le labo': 'https://www.lelabofragrances.com',
  'maison francis kurkdjian': 'https://www.franciskurkdjian.com',
  'maison margiela': 'https://www.maisonmargiela.com',
  mancera: 'https://manceraparfums.com',
  montale: 'https://montaleparfums.com',
  mugler: 'https://www.mugler.com',
  'thierry mugler': 'https://www.mugler.com',
  nishane: 'https://nishane.com',
  'paris corner': 'https://pariscornerperfumes.com',
  'parfums de marly': 'https://parfums-de-marly.com',
  prada: 'https://www.prada.com',
  rasasi: 'https://www.rasasi.com',
  rayhaan: 'https://rayhaanperfumes.com',
  snif: 'https://snif.co',
  'the dua brand': 'https://theduabrand.com',
  'tom ford': 'https://www.tomford.com',
  valentino: 'https://www.valentino.com',
  versace: 'https://www.versace.com',
  xerjoff: 'https://www.xerjoff.com',
  'yves saint laurent': 'https://www.yslbeautyus.com',
  'zoologist perfumes': 'https://www.zoologistperfumes.com',
};

const ALLOWED_HOUSE_SCRAPE_HOSTS = new Set<string>(
  Object.values(OFFICIAL_HOUSE_HOMEPAGES).flatMap((raw) => {
    const h = new URL(raw).hostname.toLowerCase();
    return h.startsWith('www.') ? [h, h.slice(4)] : [h, `www.${h}`];
  })
);

const memCache = new Map<string, { result: EntityMediaResult; expiresAt: number }>();
const inFlight = new Map<string, Promise<EntityMediaResult>>();

export function normalizeEntityKey(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function makeEntityCacheId(type: EntityMediaType, name: string): string {
  return `${type}::${normalizeEntityKey(name)}`;
}

function isBlockedPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = ipv4.slice(1).map((n) => Number.parseInt(n, 10));
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  if (
    host.includes(':') &&
    (host === '::' || host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd'))
  ) {
    return true;
  }
  return false;
}

export function sanitizeScrapedMediaUrl(rawUrl: unknown, baseHref?: string): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) {
    return null;
  }
  try {
    const resolved = baseHref
      ? new URL(trimmed, baseHref)
      : trimmed.startsWith('//')
      ? new URL(`https:${trimmed}`)
      : new URL(trimmed);

    if (resolved.protocol === 'http:') {
      resolved.protocol = 'https:';
    }
    if (resolved.protocol !== 'https:') return null;
    if (resolved.username || resolved.password) return null;
    if (isBlockedPrivateHost(resolved.hostname)) return null;
    if (resolved.toString().length > 600) return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

async function fetchJsonSafe<T>(url: string, allowedHosts: Set<string>): Promise<T | null> {
  try {
    const res = await fetchWithSafeRedirects(url, {
      allowedHosts,
      headers: {
        'User-Agent': WIKI_USER_AGENT,
        Accept: 'application/json',
      },
      timeoutMs: FETCH_TIMEOUT_MS,
      maxRedirects: 2,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function resolveCommonsFileThumb(fileTitleOrName: string, width = 480): Promise<string | null> {
  const cleanTitle = fileTitleOrName.replace(/^File:/i, '').trim();
  if (!cleanTitle) return null;
  const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    `File:${cleanTitle}`
  )}&prop=imageinfo&iiprop=url&iiurlwidth=${width}&format=json`;
  const data = await fetchJsonSafe<{
    query?: {
      pages?: Record<
        string,
        {
          imageinfo?: Array<{ thumburl?: string; url?: string }>;
        }
      >;
    };
  }>(apiUrl, ALLOWED_WIKI_MEDIA_HOSTS);

  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  const info = pages[0]?.imageinfo?.[0];
  if (!info) return null;
  return sanitizeScrapedMediaUrl(info.thumburl || info.url || null);
}

function isPerfumerTextMatch(text: string): boolean {
  return /\b(perfumer|parfumeur|parfumeuse|perfumery|parfumerie|fragrance|perfume|olfact|scent|nose|givaudan|firmenich|symrise|iff|mane|robertet|roure|chanel|guerlain|dior|coty|patou|hermes|hermès|creed)\b/i.test(
    text
  );
}

function isHouseTextMatch(text: string): boolean {
  return /\b(perfum|parfum|fragrance|fashion|couture|luxury|cosmetic|maison|house|brand|designer|company|retailer|jewelry|jewellery|watch|apparel|beauty|atelier)\b/i.test(
    text
  );
}

interface WikiSummaryPayload {
  type?: string;
  title?: string;
  description?: string;
  extract?: string;
  thumbnail?: { source?: string };
  originalimage?: { source?: string };
}

async function fetchWikiSummary(lang: 'en' | 'fr', title: string): Promise<WikiSummaryPayload | null> {
  const host = lang === 'fr' ? 'fr.wikipedia.org' : 'en.wikipedia.org';
  const slug = encodeURIComponent(title.trim().replace(/\s+/g, '_'));
  return fetchJsonSafe<WikiSummaryPayload>(
    `https://${host}/api/rest_v1/page/summary/${slug}`,
    ALLOWED_WIKI_MEDIA_HOSTS
  );
}

function nameTokensPresent(candidateTitle: string, targetName: string): boolean {
  const normCandidate = normalizeEntityKey(candidateTitle);
  const tokens = normalizeEntityKey(targetName)
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return false;
  return tokens.every((tok) => normCandidate.includes(tok));
}

async function scrapePerfumerPortrait(name: string): Promise<{ imageUrl: string | null; source: string | null }> {
  const trimmed = name.trim();
  if (!trimmed || /^(uncredited|unknown|n\/a|various)$/i.test(trimmed)) {
    return { imageUrl: null, source: null };
  }

  // 1. Direct English Wikipedia summary
  const enDirect = await fetchWikiSummary('en', trimmed);
  if (
    enDirect &&
    enDirect.type === 'standard' &&
    enDirect.thumbnail?.source &&
    isPerfumerTextMatch(`${enDirect.description || ''} ${enDirect.extract || ''}`)
  ) {
    const url = sanitizeScrapedMediaUrl(enDirect.thumbnail.source);
    if (url) return { imageUrl: url, source: 'Wikipedia' };
  }

  // 2. English Wikipedia search scoped to perfumery
  const enSearch = await fetchJsonSafe<{
    query?: { search?: Array<{ title?: string; snippet?: string }> };
  }>(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `"${trimmed}" (perfumer OR perfume OR fragrance)`
    )}&srlimit=3&format=json`,
    ALLOWED_WIKI_MEDIA_HOSTS
  );

  for (const hit of enSearch?.query?.search || []) {
    if (!hit.title || !nameTokensPresent(hit.title, trimmed)) continue;
    const summary = await fetchWikiSummary('en', hit.title);
    if (
      summary &&
      summary.type === 'standard' &&
      summary.thumbnail?.source &&
      isPerfumerTextMatch(`${summary.description || ''} ${summary.extract || ''} ${hit.snippet || ''}`)
    ) {
      const url = sanitizeScrapedMediaUrl(summary.thumbnail.source);
      if (url) return { imageUrl: url, source: 'Wikipedia' };
    }
  }

  // 3. French Wikipedia summary (strong coverage for heritage French noses)
  const frDirect = await fetchWikiSummary('fr', trimmed);
  if (
    frDirect &&
    frDirect.type === 'standard' &&
    frDirect.thumbnail?.source &&
    isPerfumerTextMatch(`${frDirect.description || ''} ${frDirect.extract || ''}`)
  ) {
    const url = sanitizeScrapedMediaUrl(frDirect.thumbnail.source);
    if (url) return { imageUrl: url, source: 'Wikipedia FR' };
  }

  // 4. Wikidata entity lookup checking occupation perfumer (Q2429211) or perfumer description + P18 image
  const wdSearch = await fetchJsonSafe<{
    search?: Array<{ id?: string; label?: string; description?: string }>;
  }>(
    `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      trimmed
    )}&language=en&limit=4&format=json`,
    ALLOWED_WIKI_MEDIA_HOSTS
  );

  const wdCandidates = (wdSearch?.search || []).filter(
    (c) => c.id && c.label && nameTokensPresent(c.label, trimmed)
  );
  if (wdCandidates.length > 0) {
    const ids = wdCandidates.map((c) => c.id!).slice(0, 4).join('|');
    const entitiesData = await fetchJsonSafe<{
      entities?: Record<
        string,
        {
          descriptions?: { en?: { value?: string }; fr?: { value?: string } };
          claims?: Record<
            string,
            Array<{
              mainsnak?: {
                datavalue?: { value?: unknown };
              };
            }>
          >;
        }
      >;
    }>(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
        ids
      )}&props=claims|descriptions&format=json`,
      ALLOWED_WIKI_MEDIA_HOSTS
    );

    for (const candidate of wdCandidates) {
      const entity = entitiesData?.entities?.[candidate.id!];
      if (!entity?.claims) continue;
      const desc = `${candidate.description || ''} ${entity.descriptions?.en?.value || ''} ${
        entity.descriptions?.fr?.value || ''
      }`;
      const occupations = (entity.claims.P106 || []).map((c) => {
        const val = c.mainsnak?.datavalue?.value as { id?: string } | undefined;
        return val?.id || '';
      });
      const isPerfumer = occupations.includes('Q2429211') || isPerfumerTextMatch(desc);
      if (!isPerfumer) continue;

      const p18 = entity.claims.P18?.[0]?.mainsnak?.datavalue?.value;
      if (typeof p18 === 'string' && p18.trim()) {
        const url = await resolveCommonsFileThumb(p18, 420);
        if (url) return { imageUrl: url, source: 'Wikidata' };
      }
    }
  }

  return { imageUrl: null, source: null };
}

function extractLogoFromHomepageHtml(html: string, baseUrl: string): string | null {
  const candidates: Array<{ score: number; raw: string }> = [];

  const metaRegex =
    /<meta\b[^>]*?(?:property|name)=["'](og:logo|twitter:image|og:image)["'][^>]*?content=["']([^"']+)["'][^>]*>/gi;
  for (const match of html.matchAll(metaRegex)) {
    const attr = (match[1] || '').toLowerCase();
    const val = match[2] || '';
    if (!val) continue;
    const score = attr === 'og:logo' ? 100 : /logo/i.test(val) ? 80 : 20;
    candidates.push({ score, raw: val });
  }

  const linkRegex = /<link\b[^>]*>/gi;
  for (const match of html.matchAll(linkRegex)) {
    const tag = match[0];
    const relMatch = tag.match(/\brel=["']([^"']+)["']/i);
    const hrefMatch = tag.match(/\bhref=["']([^"']+)["']/i);
    if (!relMatch || !hrefMatch) continue;
    const rel = relMatch[1].toLowerCase();
    const href = hrefMatch[1];
    if (!rel.includes('icon')) continue;
    let score = rel.includes('apple-touch-icon') ? 90 : 50;
    if (/\.svg(\?|$)/i.test(href)) score += 15;
    if (/\.png(\?|$)/i.test(href)) score += 10;
    if (/favicon\.ico$/i.test(href)) score -= 25;
    candidates.push({ score, raw: href });
  }

  const imgLogoRegex = /<img\b[^>]*>/gi;
  let inspectedImgs = 0;
  for (const match of html.matchAll(imgLogoRegex)) {
    if (inspectedImgs > 30) break;
    inspectedImgs += 1;
    const tag = match[0];
    if (!/logo/i.test(tag)) continue;
    const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
    if (!srcMatch?.[1]) continue;
    candidates.push({ score: 85, raw: srcMatch[1] });
  }

  candidates.sort((a, b) => b.score - a.score);
  for (const c of candidates) {
    const clean = sanitizeScrapedMediaUrl(c.raw, baseUrl);
    if (clean) return clean;
  }
  return null;
}

async function scrapeHouseLogo(name: string): Promise<{ imageUrl: string | null; source: string | null }> {
  const trimmed = name.trim();
  if (!trimmed) return { imageUrl: null, source: null };
  const normalizedKey = normalizeEntityKey(trimmed);

  // 1. Wikidata P154 (official brand logo) search
  const wdSearch = await fetchJsonSafe<{
    search?: Array<{ id?: string; label?: string; description?: string }>;
  }>(
    `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      trimmed
    )}&language=en&limit=5&format=json`,
    ALLOWED_WIKI_MEDIA_HOSTS
  );

  const wdCandidates = (wdSearch?.search || []).filter((c) => {
    if (!c.id || !c.label) return false;
    const desc = c.description || '';
    const exactLabel = normalizeEntityKey(c.label) === normalizedKey;
    return isHouseTextMatch(desc) || (exactLabel && !/\b(city|town|village|river|surname|given name|person|actor|film|album)\b/i.test(desc));
  });

  if (wdCandidates.length > 0) {
    const ids = wdCandidates.map((c) => c.id!).slice(0, 5).join('|');
    const entitiesData = await fetchJsonSafe<{
      entities?: Record<
        string,
        {
          descriptions?: { en?: { value?: string }; fr?: { value?: string } };
          claims?: Record<
            string,
            Array<{
              mainsnak?: {
                datavalue?: { value?: unknown };
              };
            }>
          >;
        }
      >;
    }>(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
        ids
      )}&props=claims|descriptions&format=json`,
      ALLOWED_WIKI_MEDIA_HOSTS
    );

    for (const candidate of wdCandidates) {
      const entity = entitiesData?.entities?.[candidate.id!];
      if (!entity?.claims) continue;
      const p154 = entity.claims.P154?.[0]?.mainsnak?.datavalue?.value;
      if (typeof p154 === 'string' && p154.trim()) {
        const logoUrl = await resolveCommonsFileThumb(p154, 420);
        if (logoUrl) return { imageUrl: logoUrl, source: 'Wikidata Logo' };
      }
    }
  }

  // 2. Wikipedia search for "<house> (fashion house OR perfume OR brand)" -> check P154 via pageprops wikibase_item
  const enSearch = await fetchJsonSafe<{
    query?: { search?: Array<{ title?: string; snippet?: string }> };
  }>(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `"${trimmed}" (perfume OR fragrance OR "fashion house" OR cosmetics)`
    )}&srlimit=3&format=json`,
    ALLOWED_WIKI_MEDIA_HOSTS
  );

  const wikiHitTitle = enSearch?.query?.search?.find(
    (h) => h.title && isHouseTextMatch(`${h.title} ${h.snippet || ''}`)
  )?.title;
  if (wikiHitTitle) {
    const pageProps = await fetchJsonSafe<{
      query?: {
        pages?: Record<
          string,
          { pageprops?: { wikibase_item?: string } }
        >;
      };
    }>(
      `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
        wikiHitTitle
      )}&prop=pageprops&format=json`,
      ALLOWED_WIKI_MEDIA_HOSTS
    );
    const qid = pageProps?.query?.pages
      ? Object.values(pageProps.query.pages)[0]?.pageprops?.wikibase_item
      : undefined;
    if (qid) {
      const wdItem = await fetchJsonSafe<{
        entities?: Record<
          string,
          {
            claims?: Record<string, Array<{ mainsnak?: { datavalue?: { value?: unknown } } }>>;
          }
        >;
      }>(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
          qid
        )}&props=claims&format=json`,
        ALLOWED_WIKI_MEDIA_HOSTS
      );
      const p154 = wdItem?.entities?.[qid]?.claims?.P154?.[0]?.mainsnak?.datavalue?.value;
      if (typeof p154 === 'string' && p154.trim()) {
        const logoUrl = await resolveCommonsFileThumb(p154, 420);
        if (logoUrl) return { imageUrl: logoUrl, source: 'Wikidata Logo' };
      }
    }
  }

  // 3. Curated official house storefront HTML logo/icon extraction via SSRF-safe allowlisted redirect fetcher
  const officialHomepage = OFFICIAL_HOUSE_HOMEPAGES[normalizedKey];
  if (officialHomepage) {
    try {
      const res = await fetchWithSafeRedirects(officialHomepage, {
        allowedHosts: ALLOWED_HOUSE_SCRAPE_HOSTS,
        headers: {
          'User-Agent': WIKI_USER_AGENT,
          Accept: 'text/html,application/xhtml+xml',
        },
        timeoutMs: FETCH_TIMEOUT_MS,
        maxRedirects: 2,
      });
      if (res.ok) {
        const rawHtml = (await res.text()).slice(0, MAX_HTML_BYTES);
        const extracted = extractLogoFromHomepageHtml(rawHtml, res.url || officialHomepage);
        if (extracted) {
          return { imageUrl: extracted, source: 'Official Maison Site' };
        }
      }
    } catch {
      // Ignore upstream errors gracefully and fall back to bespoke SVG emblem
    }
  }

  return { imageUrl: null, source: null };
}

function setMemCache(cacheId: string, result: EntityMediaResult, ttlMs: number): void {
  if (memCache.size >= MAX_MEM_CACHE) {
    const first = memCache.keys().next().value;
    if (first) memCache.delete(first);
  }
  memCache.set(cacheId, { result, expiresAt: Date.now() + ttlMs });
}

async function resolveAndCacheSingle(
  type: EntityMediaType,
  name: string,
  options?: { skipNetwork?: boolean }
): Promise<EntityMediaResult> {
  const trimmedName = name.trim();
  const key = normalizeEntityKey(trimmedName);
  const cacheId = `${type}::${key}`;

  if (!key) {
    return { type, name: trimmedName, key, imageUrl: null, source: null };
  }

  const mem = memCache.get(cacheId);
  if (mem && mem.expiresAt > Date.now()) {
    return mem.result;
  }

  const existingFlight = inFlight.get(cacheId);
  if (existingFlight) return existingFlight;

  const task = (async (): Promise<EntityMediaResult> => {
    try {
      const dbCached = await getCachedEntityMediaBatch([{ type, key }]);
      const hit = dbCached.get(cacheId);
      if (hit && !hit.expired) {
        const res: EntityMediaResult = {
          type,
          name: hit.displayName || trimmedName,
          key,
          imageUrl: hit.imageUrl,
          source: hit.sourceLabel,
        };
        setMemCache(cacheId, res, hit.imageUrl ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS);
        return res;
      }

      if (options?.skipNetwork) {
        return { type, name: trimmedName, key, imageUrl: hit?.imageUrl || null, source: hit?.sourceLabel || null };
      }

      const scraped =
        type === 'perfumer'
          ? await scrapePerfumerPortrait(trimmedName)
          : await scrapeHouseLogo(trimmedName);

      const ttlMs = scraped.imageUrl ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS;
      const result: EntityMediaResult = {
        type,
        name: trimmedName,
        key,
        imageUrl: scraped.imageUrl,
        source: scraped.source,
      };
      setMemCache(cacheId, result, ttlMs);
      await upsertEntityMediaCache({
        type,
        key,
        displayName: trimmedName,
        imageUrl: scraped.imageUrl,
        sourceLabel: scraped.source,
        ttlMs,
      }).catch(() => {});

      return result;
    } finally {
      inFlight.delete(cacheId);
    }
  })();

  inFlight.set(cacheId, task);
  return task;
}

export async function resolveSingleEntityMedia(
  type: EntityMediaType,
  name: string,
  options?: { skipNetwork?: boolean }
): Promise<EntityMediaResult> {
  return resolveAndCacheSingle(type, name, options);
}

export async function resolveEntityMediaBatch(
  items: Array<{ type: EntityMediaType; name: string }>,
  options?: { skipNetwork?: boolean; maxScrapeCount?: number }
): Promise<Record<string, EntityMediaResult>> {
  const normalized = Array.from(
    new Map(
      items
        .map((item) => {
          const cleanName = String(item.name || '').trim().slice(0, 120);
          const key = normalizeEntityKey(cleanName);
          return key
            ? [
                `${item.type}::${key}`,
                { type: item.type, name: cleanName, key, cacheId: `${item.type}::${key}` },
              ]
            : null;
        })
        .filter(
          (x): x is [string, { type: EntityMediaType; name: string; key: string; cacheId: string }] =>
            x !== null
        )
    ).values()
  ).slice(0, 36);

  const results: Record<string, EntityMediaResult> = {};
  if (normalized.length === 0) return results;

  const missingFromMem: typeof normalized = [];
  const now = Date.now();
  for (const item of normalized) {
    const mem = memCache.get(item.cacheId);
    if (mem && mem.expiresAt > now) {
      results[item.cacheId] = mem.result;
    } else {
      missingFromMem.push(item);
    }
  }

  if (missingFromMem.length === 0) return results;

  const dbHits = await getCachedEntityMediaBatch(
    missingFromMem.map((m) => ({ type: m.type, key: m.key }))
  ).catch(() => new Map());

  const needScrape: typeof normalized = [];
  for (const item of missingFromMem) {
    const dbHit = dbHits.get(item.cacheId);
    if (dbHit && !dbHit.expired) {
      const res: EntityMediaResult = {
        type: item.type,
        name: dbHit.displayName || item.name,
        key: item.key,
        imageUrl: dbHit.imageUrl,
        source: dbHit.sourceLabel,
      };
      setMemCache(item.cacheId, res, res.imageUrl ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS);
      results[item.cacheId] = res;
    } else if (options?.skipNetwork) {
      results[item.cacheId] = {
        type: item.type,
        name: item.name,
        key: item.key,
        imageUrl: dbHit?.imageUrl || null,
        source: dbHit?.sourceLabel || null,
      };
    } else {
      needScrape.push(item);
    }
  }

  if (needScrape.length === 0 || options?.skipNetwork) {
    return results;
  }

  const cap = Math.min(needScrape.length, options?.maxScrapeCount ?? 18);
  const toScrape = needScrape.slice(0, cap);
  const CONCURRENCY = 5;

  for (let i = 0; i < toScrape.length; i += CONCURRENCY) {
    const chunk = toScrape.slice(i, i + CONCURRENCY);
    const settled = await Promise.all(
      chunk.map((item) => resolveAndCacheSingle(item.type, item.name))
    );
    for (const res of settled) {
      results[`${res.type}::${res.key}`] = res;
    }
  }

  for (const skipped of needScrape.slice(cap)) {
    results[skipped.cacheId] = {
      type: skipped.type,
      name: skipped.name,
      key: skipped.key,
      imageUrl: null,
      source: null,
    };
  }

  return results;
}
