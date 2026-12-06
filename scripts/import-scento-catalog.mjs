import path from 'node:path';
import process from 'node:process';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const DEFAULT_SQLITE_PATH = path.resolve(process.cwd(), 'data', 'fragrancelab.db');
const SITEMAP_INDEX_URL = 'https://www.scento.com/sitemap.xml';
const API_BASE = 'https://www.scento.com/api/perfume/v1';

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugify(value) {
  return (
    String(value || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'unknown'
  );
}

function deterministicNegativeId(slug) {
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i += 1) {
    hash ^= slug.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = (hash >>> 0) || 1;
  return -unsigned;
}

function pickBetterCasing(a, b) {
  if (!a) return b;
  if (!b) return a;
  const aUpper = /[A-ZÀ-Ý]/.test(a);
  const bUpper = /[A-ZÀ-Ý]/.test(b);
  if (aUpper && !bUpper) return a;
  if (bUpper && !aUpper) return b;
  return b.length > a.length ? b : a;
}

function unionCaseInsensitive(a, b) {
  const byLower = new Map();
  for (const item of [...(a || []), ...(b || [])]) {
    const trimmed = String(item || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    const prev = byLower.get(key);
    byLower.set(key, prev ? pickBetterCasing(prev, trimmed) : trimmed);
  }
  return Array.from(byLower.values());
}

function safeJsonParse(raw, fallback) {
  try {
    return JSON.parse(raw || '');
  } catch {
    return fallback;
  }
}

async function fetchTextWithRetry(url, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) {
        if (attempt < retries && res.status >= 500) continue;
        return null;
      }
      return await res.text();
    } catch {
      clearTimeout(timer);
      if (attempt === retries) return null;
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  return null;
}

async function fetchJsonWithRetry(url, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timer);
      if (!res.ok) {
        if (attempt < retries && (res.status === 429 || res.status >= 500)) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          continue;
        }
        return null;
      }
      return await res.json();
    } catch {
      clearTimeout(timer);
      if (attempt === retries) return null;
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  return null;
}

const PERFUME_DB_SITEMAP_URL = 'https://www.scento.com/sitemap/perfume-database.xml';

async function discoverScentoPerfumeIdentifiers() {
  const [indexXml, perfumeDbXml] = await Promise.all([
    fetchTextWithRetry(SITEMAP_INDEX_URL),
    fetchTextWithRetry(PERFUME_DB_SITEMAP_URL),
  ]);

  if (!indexXml && !perfumeDbXml) {
    throw new Error('Failed to fetch Scento sitemaps.');
  }

  const productSitemapUrls = indexXml
    ? Array.from(
        new Set(indexXml.match(/https:\/\/www\.scento\.com\/sitemap\/products-\d+\.xml/g) || [])
      ).sort((a, b) => {
        const na = Number.parseInt(a.match(/products-(\d+)/)?.[1] || '0', 10);
        const nb = Number.parseInt(b.match(/products-(\d+)/)?.[1] || '0', 10);
        return na - nb;
      })
    : [];

  console.log(`Found ${productSitemapUrls.length} Scento product sitemaps + perfume-database.xml...`);

  const slugs = new Set();

  // Extract official Perfume Database IDs (e.g. "abercrombie-and-fitch-fierce-cologne")
  if (perfumeDbXml) {
    const locs = Array.from(perfumeDbXml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]);
    for (const loc of locs) {
      const m = loc.match(/\/perfume-database\/perfumes\/([^/?#<]+)/);
      if (m?.[1]) slugs.add(decodeURIComponent(m[1]).trim());
    }
  }

  const CONCURRENCY = 12;
  for (let i = 0; i < productSitemapUrls.length; i += CONCURRENCY) {
    const batch = productSitemapUrls.slice(i, i + CONCURRENCY);
    const xmls = await Promise.all(batch.map((u) => fetchTextWithRetry(u)));
    for (const xml of xmls) {
      if (!xml) continue;
      const matches = xml.match(/\/perfumes\/[^<"\s]+/g) || [];
      for (const m of matches) {
        const slug = m.replace(/^\/perfumes\//, '').split(/[?#]/)[0].trim();
        if (slug) slugs.add(slug);
      }
    }
  }

  return Array.from(slugs).sort();
}

function inferGenderFromText(name, slug, lede) {
  const hay = `${name} ${slug} ${lede}`.toLowerCase();
  if (/\b(pour femme|for women|for her|woman)\b/.test(hay)) return 'women';
  if (/\b(pour homme|for men|for him|man|masculine)\b/.test(hay)) return 'men';
  return 'unisex';
}

export async function syncScentoToSqlite(dbPath = DEFAULT_SQLITE_PATH) {
  const initialIds = await discoverScentoPerfumeIdentifiers();
  console.log(`Discovered ${initialIds.length} Scento identifiers. Fetching portraits...`);

  const triedIds = new Set(initialIds);
  const discoveredSuggestionIds = new Set();
  const portraitsByCanonicalKey = new Map();
  const CONCURRENCY = 24;

  function recordPortrait(slug, data) {
    const key = `${normalizeKey(data.detail.house)}::${normalizeKey(data.detail.name)}`;
    const existing = portraitsByCanonicalKey.get(key);
    const hasDirectPerfumeUrl = String(data.scento_page?.url || '').includes('/perfumes/');
    if (!existing || (hasDirectPerfumeUrl && !String(existing.data.scento_page?.url || '').includes('/perfumes/'))) {
      portraitsByCanonicalKey.set(key, { slug, data });
    }
  }

  async function fetchBatchList(idList, collectSuggestions) {
    for (let i = 0; i < idList.length; i += CONCURRENCY) {
      const batch = idList.slice(i, i + CONCURRENCY);
      const results = await Promise.all(
        batch.map(async (slug) => {
          const data = await fetchJsonWithRetry(`${API_BASE}/perfumes/${encodeURIComponent(slug)}`);
          return { slug, data };
        })
      );
      for (const { slug, data } of results) {
        if (!data || data.folio !== 'perfume-portrait') continue;
        if (data.detail?.found !== false && data.detail?.name && data.detail?.house) {
          recordPortrait(slug, data);
        } else if (collectSuggestions && Array.isArray(data.detail?.suggestions)) {
          for (const s of data.detail.suggestions) {
            if (typeof s?.id === 'string' && s.id.trim() && !triedIds.has(s.id.trim())) {
              discoveredSuggestionIds.add(s.id.trim());
            }
          }
        }
      }
      if ((i / CONCURRENCY) % 10 === 0 && i > 0) {
        console.log(
          `  Fetched ${Math.min(i + CONCURRENCY, idList.length)}/${idList.length} (${portraitsByCanonicalKey.size} unique portraits)...`
        );
      }
    }
  }

  await fetchBatchList(initialIds, true);

  if (discoveredSuggestionIds.size > 0) {
    const extraIds = Array.from(discoveredSuggestionIds).sort();
    for (const id of extraIds) triedIds.add(id);
    console.log(`Fetching ${extraIds.length} additional Scento suggestion IDs...`);
    await fetchBatchList(extraIds, false);
  }

  const portraits = Array.from(portraitsByCanonicalKey.values());
  console.log(`Fetched ${portraits.length} unique valid Scento portraits. Matching against SQLite catalog...`);

  const db = new DatabaseSync(dbPath);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;`);

  // Ensure scento_json column exists cleanly without touching existing rows
  const cols = db.prepare(`PRAGMA table_info(fragrances)`).all();
  if (!cols.some((c) => c.name === 'scento_json')) {
    db.exec(`ALTER TABLE fragrances ADD COLUMN scento_json TEXT;`);
  }

  // Build in-memory lookup indexes from existing database rows for instant matching
  const existingRows = db
    .prepare(
      `SELECT id, external_id, name, brand_name, slug, release_year,
              perfumers_json, main_accords_json, top_notes_json, middle_notes_json, base_notes_json, all_notes_json,
              description, source_datasets_json
       FROM fragrances`
    )
    .all();

  const firstDbByBrandAndName = new Map();
  const firstDbByNameOnly = new Map();
  const scentoByBrandAndName = new Map();
  const byId = new Map();

  for (const row of existingRows) {
    byId.set(row.id, row);
    const bNorm = normalizeKey(row.brand_name);
    const nNorm = normalizeKey(row.name);
    const key = `${bNorm}::${nNorm}`;

    if (String(row.id).startsWith('scento-')) {
      if (!scentoByBrandAndName.has(key)) scentoByBrandAndName.set(key, row);
    } else {
      if (!firstDbByBrandAndName.has(key)) firstDbByBrandAndName.set(key, row);
      if (!firstDbByNameOnly.has(nNorm)) firstDbByNameOnly.set(nNorm, []);
      firstDbByNameOnly.get(nNorm).push(row);
    }
  }

  // Also load existing brand IDs/names to normalize matching
  const existingBrands = db.prepare(`SELECT id, name FROM brands`).all();
  const brandIdByNorm = new Map();
  for (const b of existingBrands) {
    brandIdByNorm.set(normalizeKey(b.name), b);
  }

  let matchedEnriched = 0;
  let insertedMissing = 0;
  let updatedScentoExisting = 0;

  const upsertBrandStmt = db.prepare(`
    INSERT INTO brands (id, slug, name, country, updated_at)
    VALUES (?, ?, ?, NULL, datetime('now'))
    ON CONFLICT (id) DO UPDATE SET
      updated_at = datetime('now')
  `);

  const updateMatchedStmt = db.prepare(`
    UPDATE fragrances
    SET release_year = COALESCE(release_year, ?),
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
        scento_json = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `);

  const upsertScentoOnlyStmt = db.prepare(`
    INSERT INTO fragrances (
      id, external_id, source_url, slug, name, brand_id, brand_name, country, gender,
      release_year, rating_value, rating_count,
      perfumers_json, main_accords_json, top_notes_json, middle_notes_json, base_notes_json, all_notes_json,
      perfumers_text, accords_text, notes_text, description, source_datasets_json, scento_json, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT (id) DO UPDATE SET
      source_url = excluded.source_url,
      name = excluded.name,
      brand_id = excluded.brand_id,
      brand_name = excluded.brand_name,
      gender = excluded.gender,
      release_year = COALESCE(fragrances.release_year, excluded.release_year),
      perfumers_json = excluded.perfumers_json,
      main_accords_json = excluded.main_accords_json,
      top_notes_json = excluded.top_notes_json,
      middle_notes_json = excluded.middle_notes_json,
      base_notes_json = excluded.base_notes_json,
      all_notes_json = excluded.all_notes_json,
      perfumers_text = excluded.perfumers_text,
      accords_text = excluded.accords_text,
      notes_text = excluded.notes_text,
      description = excluded.description,
      source_datasets_json = excluded.source_datasets_json,
      scento_json = excluded.scento_json,
      updated_at = datetime('now')
  `);

  db.exec('BEGIN IMMEDIATE');

  try {
    const usedNegIds = new Set(
      existingRows.filter((r) => r.external_id < 0).map((r) => Number(r.external_id))
    );

    for (const { slug, data } of portraits) {
      const d = data.detail;
      const scentoName = String(d.name).trim();
      const scentoHouse = String(d.house).trim();
      const nNorm = normalizeKey(scentoName);
      const bNorm = normalizeKey(scentoHouse);

      const scentoTop = Array.isArray(d.pyramid?.top) ? d.pyramid.top.map(String) : [];
      const scentoHeart = Array.isArray(d.pyramid?.heart) ? d.pyramid.heart.map(String) : [];
      const scentoBase = Array.isArray(d.pyramid?.base) ? d.pyramid.base.map(String) : [];
      const scentoFlatNotes = Array.isArray(d.notes) ? d.notes.map(String) : [];
      const scentoAllNotes = unionCaseInsensitive(
        [...scentoTop, ...scentoHeart, ...scentoBase],
        scentoFlatNotes
      );
      const scentoPerfumers = d.perfumer ? [String(d.perfumer).trim()] : [];
      const scentoAccords = unionCaseInsensitive(
        Array.isArray(d.character_words) ? d.character_words.map(String) : [],
        [d.subfamily, d.family].filter(Boolean).map(String)
      );

      // Look for an existing match in first database
      let match = firstDbByBrandAndName.get(`${bNorm}::${nNorm}`);
      if (!match) {
        const candidates = firstDbByNameOnly.get(nNorm) || [];
        match = candidates.find((c) => {
          const cb = normalizeKey(c.brand_name);
          return cb && bNorm && (cb.includes(bNorm) || bNorm.includes(cb));
        });
      }

      if (match) {
        const existingPerfumers = safeJsonParse(match.perfumers_json, []);
        const existingAccords = safeJsonParse(match.main_accords_json, []);
        const existingTop = safeJsonParse(match.top_notes_json, []);
        const existingMid = safeJsonParse(match.middle_notes_json, []);
        const existingBase = safeJsonParse(match.base_notes_json, []);
        const existingAll = safeJsonParse(match.all_notes_json, []);
        const existingDatasets = safeJsonParse(match.source_datasets_json, []);

        const mergedPerfumers = unionCaseInsensitive(existingPerfumers, scentoPerfumers);
        const mergedTop = existingTop.length > 0 ? existingTop : scentoTop;
        const mergedMid = existingMid.length > 0 ? existingMid : scentoHeart;
        const mergedBase = existingBase.length > 0 ? existingBase : scentoBase;
        const mergedAll = unionCaseInsensitive(existingAll, scentoAllNotes);
        const mergedDatasets = Array.from(new Set([...existingDatasets, 'scento']));

        updateMatchedStmt.run(
          typeof d.year === 'number' ? d.year : null,
          JSON.stringify(mergedPerfumers),
          JSON.stringify(existingAccords),
          JSON.stringify(mergedTop),
          JSON.stringify(mergedMid),
          JSON.stringify(mergedBase),
          JSON.stringify(mergedAll),
          mergedPerfumers.join(' | '),
          existingAccords.join(' | '),
          mergedAll.join(' | '),
          data.lede || null,
          JSON.stringify(mergedDatasets),
          JSON.stringify(data),
          match.id
        );
        matchedEnriched += 1;
        continue;
      }

      // Missing from first database -> insert or update cleanly
      const existingScentoByKey = scentoByBrandAndName.get(`${bNorm}::${nNorm}`);
      const scentoId = existingScentoByKey ? existingScentoByKey.id : `scento-${slug}`;
      const existingScentoRow = existingScentoByKey || byId.get(scentoId);

      const matchedBrand = brandIdByNorm.get(bNorm);
      const brandId = matchedBrand ? matchedBrand.id : `brand-${slugify(scentoHouse)}`;
      const brandName = matchedBrand ? matchedBrand.name : scentoHouse;

      if (!matchedBrand) {
        upsertBrandStmt.run(brandId, brandId.replace(/^brand-/, ''), brandName);
        brandIdByNorm.set(bNorm, { id: brandId, name: brandName });
      }

      let negId = existingScentoRow ? Number(existingScentoRow.external_id) : deterministicNegativeId(slug);
      while (!existingScentoRow && usedNegIds.has(negId)) {
        negId -= 1;
      }
      usedNegIds.add(negId);

      const sourceUrl = data.scento_page?.url || `https://www.scento.com/perfumes/${slug}`;
      const gender = inferGenderFromText(scentoName, slug, data.lede || '');
      const description = [data.lede, d.character].filter(Boolean).join(' ') || null;

      upsertScentoOnlyStmt.run(
        scentoId,
        negId,
        sourceUrl,
        slug,
        scentoName,
        brandId,
        brandName,
        gender,
        typeof d.year === 'number' ? d.year : null,
        JSON.stringify(scentoPerfumers),
        JSON.stringify(scentoAccords),
        JSON.stringify(scentoTop),
        JSON.stringify(scentoHeart),
        JSON.stringify(scentoBase),
        JSON.stringify(scentoAllNotes),
        scentoPerfumers.join(' | '),
        scentoAccords.join(' | '),
        scentoAllNotes.join(' | '),
        description,
        JSON.stringify(['scento']),
        JSON.stringify(data)
      );

      if (existingScentoRow) updatedScentoExisting += 1;
      else insertedMissing += 1;
    }

    // Refresh brand counts & rebuild FTS5 index
    db.exec(`
      UPDATE brands
      SET fragrance_count = (
        SELECT COUNT(*) FROM fragrances WHERE fragrances.brand_id = brands.id
      );

      DELETE FROM fragrances_fts;
      INSERT INTO fragrances_fts (fragrance_id, name, brand_name, accords_text, notes_text, perfumers_text)
      SELECT id, name, brand_name, accords_text, notes_text, perfumers_text FROM fragrances;
    `);

    const totalRow = db.prepare('SELECT COUNT(*) AS cnt FROM fragrances').get();
    const totalBrandsRow = db.prepare('SELECT COUNT(*) AS cnt FROM brands WHERE fragrance_count > 0').get();

    db.prepare(
      `INSERT INTO catalog_import_runs (
         completed_at, source_files_json, source_rows, imported_fragrances, updated_records,
         skipped_rows, duplicate_ids, invalid_urls, image_references, status
       ) VALUES (datetime('now'), ?, ?, ?, ?, 0, ?, 0, 0, 'completed')`
    ).run(
      JSON.stringify(['scento-perfume-api']),
      portraits.length,
      insertedMissing,
      matchedEnriched + updatedScentoExisting,
      matchedEnriched
    );

    db.exec('COMMIT');

    const summary = {
      scentoSlugsDiscovered: triedIds.size,
      scentoPortraitsFetched: portraits.length,
      matchedAndEnrichedExisting: matchedEnriched,
      insertedMissingFromFirstDb: insertedMissing,
      updatedExistingScentoEntries: updatedScentoExisting,
      totalDatabaseFragrances: Number(totalRow.cnt),
      totalDatabaseBrands: Number(totalBrandsRow.cnt),
    };

    console.log('\n=== FragranceLab Scento Catalog Sync Summary ===');
    console.log(`Scento slugs discovered:       ${summary.scentoSlugsDiscovered}`);
    console.log(`Scento portraits fetched:      ${summary.scentoPortraitsFetched}`);
    console.log(`Matched & enriched existing:   ${summary.matchedAndEnrichedExisting}`);
    console.log(`Inserted missing from 1st DB:  ${summary.insertedMissingFromFirstDb}`);
    console.log(`Updated existing Scento rows:  ${summary.updatedExistingScentoEntries}`);
    console.log(`Total DB fragrances:           ${summary.totalDatabaseFragrances}`);
    console.log(`Total DB brands:               ${summary.totalDatabaseBrands}`);
    console.log('================================================\n');

    return summary;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  } finally {
    db.close();
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  syncScentoToSqlite().catch((err) => {
    console.error('Scento sync failed:', err);
    process.exit(1);
  });
}
