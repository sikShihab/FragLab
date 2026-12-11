import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type pg from 'pg';
import { createConfiguredPool, withPgRetry } from './pg-retry.js';
import {
  classifyBrandTier,
  enrichFragranceClassification,
  getKnownDesignerHouseNames,
  getKnownDupeHouseNames,
  getKnownNicheHouseNames,
  getMappedLineageIds,
  invalidateIntelCaches,
} from './services/fragrance-intel.js';
import type {
  CatalogCategory,
  CatalogFacets,
  CatalogPageResponse,
  CatalogSearchParams,
  CatalogStatus,
  DirectoryFragrancePreview,
  DiscoverSectionsResponse,
  FragranceImageRef,
  FragranceSummary,
  HouseDirectoryItem,
  HouseDirectoryResponse,
  PerfumerDirectoryItem,
  PerfumerDirectoryResponse,
  ScentoPortrait,
} from './types.js';

let pgPool: pg.Pool | null = null;
let supabaseServer: SupabaseClient | null = null;
let sqliteDb: DatabaseSync | null = null;
let localCatalogIndexing = false;
let facetsCache: { data: CatalogFacets; expiresAt: number } | null = null;
let sectionsCache: { data: DiscoverSectionsResponse; expiresAt: number } | null = null;
let perfumersDirCache: { data: PerfumerDirectoryItem[]; expiresAt: number } | null = null;
let housesDirCache: { data: HouseDirectoryItem[]; expiresAt: number } | null = null;

export function setLocalCatalogIndexing(active: boolean): void {
  localCatalogIndexing = active;
  if (!active) {
    invalidateCatalogCaches();
  }
}

export function invalidateCatalogCaches(): void {
  facetsCache = null;
  sectionsCache = null;
  perfumersDirCache = null;
  housesDirCache = null;
  if (sqliteDb) {
    try {
      sqliteDb.close();
    } catch {
      // ignore close error
    }
    sqliteDb = null;
  }
  invalidateIntelCaches();
}

const SQLITE_DB_PATH = path.resolve(process.cwd(), 'data', 'fragrancelab.db');

function isDevReferenceImagesAllowed(): boolean {
  if (process.env.ALLOW_DEV_REFERENCE_IMAGES === 'false') return false;
  return true;
}

export function getProvider(): 'postgres' | 'supabase' | 'sqlite' | 'none' {
  if (process.env.DATABASE_URL) return 'postgres';
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) return 'supabase';
  if (fs.existsSync(SQLITE_DB_PATH)) return 'sqlite';
  return 'none';
}

function getPool(): pg.Pool | null {
  if (!process.env.DATABASE_URL) return null;
  if (!pgPool) {
    pgPool = createConfiguredPool(process.env.DATABASE_URL, 10, 'catalog');
  }
  return pgPool;
}

async function queryPg<R extends pg.QueryResultRow = pg.QueryResultRow>(
  sql: string,
  values?: unknown[],
  label = 'catalog-query'
): Promise<pg.QueryResult<R>> {
  const pool = getPool();
  if (!pool) {
    throw new Error('PostgreSQL connection pool is not configured.');
  }
  return withPgRetry(() => pool.query<R>(sql, values), { label });
}

export async function verifyDatabaseStartup(options?: {
  retries?: number;
  baseDelayMs?: number;
}): Promise<{
  provider: 'postgres' | 'supabase' | 'sqlite' | 'none';
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const provider = getProvider();
  const startedAt = Date.now();
  const retries = options?.retries ?? 4;
  const baseDelayMs = options?.baseDelayMs ?? 350;

  if (provider === 'postgres') {
    try {
      const pool = getPool()!;
      await withPgRetry(() => pool.query('SELECT 1'), {
        retries,
        baseDelayMs,
        label: 'startup-ping',
      });
      const latencyMs = Date.now() - startedAt;
      console.log(`[db:startup] PostgreSQL connection pool verified in ${latencyMs}ms.`);
      return { provider, ok: true, latencyMs };
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      console.error(`[db:startup] PostgreSQL startup verification failed after retries:`, error);
      return { provider, ok: false, latencyMs: Date.now() - startedAt, error };
    }
  }

  if (provider === 'sqlite') {
    for (let attempt = 0; attempt <= 2; attempt++) {
      try {
        const db = getSqliteDb();
        if (db) {
          db.prepare('SELECT 1').get();
        }
        const latencyMs = Date.now() - startedAt;
        console.log(`[db:startup] SQLite catalog verified in ${latencyMs}ms.`);
        return { provider, ok: true, latencyMs };
      } catch (err) {
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
          continue;
        }
        const error = err instanceof Error ? err.message : String(err);
        console.warn(`[db:startup] SQLite verification warning:`, error);
        return { provider, ok: false, latencyMs: Date.now() - startedAt, error };
      }
    }
  }

  return { provider, ok: provider !== 'none', latencyMs: Date.now() - startedAt };
}

function getSupabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  if (!supabaseServer) {
    supabaseServer = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseServer;
}

function getSqliteDb(): DatabaseSync | null {
  if (!fs.existsSync(SQLITE_DB_PATH)) return null;
  if (!sqliteDb) {
    sqliteDb = new DatabaseSync(SQLITE_DB_PATH, { readOnly: true });
    sqliteDb.exec('PRAGMA busy_timeout = 5000;');
  }
  return sqliteDb;
}

function safeParseJsonArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String);
  if (typeof val !== 'string' || !val) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function safeParseScentoPortrait(val: unknown): ScentoPortrait | null {
  if (!val) return null;
  try {
    const parsed = typeof val === 'string' ? JSON.parse(val) : val;
    if (
      parsed &&
      typeof parsed === 'object' &&
      (parsed as Record<string, unknown>).folio === 'perfume-portrait' &&
      (parsed as Record<string, unknown>).detail &&
      typeof (parsed as Record<string, unknown>).detail === 'object'
    ) {
      return parsed as ScentoPortrait;
    }
    return null;
  } catch {
    return null;
  }
}

function mapPgRowToFragrance(row: Record<string, unknown>): FragranceSummary {
  const image: FragranceImageRef | null = row.image_url
    ? {
        id: Number(row.image_id),
        imageUrl: String(row.image_url),
        sourceType: (row.image_source_type as FragranceImageRef['sourceType']) || 'development_reference',
        licenseStatus: (row.image_license_status as FragranceImageRef['licenseStatus']) || 'reference_only',
        isDevOnly: Boolean(row.image_is_dev_only),
        attribution: row.image_attribution ? String(row.image_attribution) : null,
      }
    : null;

  return {
    id: String(row.id),
    externalId: Number(row.external_id),
    sourceUrl: String(row.source_url),
    slug: String(row.slug),
    name: String(row.name),
    brandId: row.brand_id ? String(row.brand_id) : null,
    brandName: String(row.brand_name),
    country: row.country ? String(row.country) : null,
    gender: row.gender ? String(row.gender) : 'unisex',
    releaseYear:
      row.release_year !== null && row.release_year !== undefined ? Number(row.release_year) : null,
    ratingValue:
      row.rating_value !== null && row.rating_value !== undefined ? Number(row.rating_value) : null,
    ratingCount: Number(row.rating_count || 0),
    perfumers: Array.isArray(row.perfumers) ? row.perfumers.map(String) : [],
    mainAccords: Array.isArray(row.main_accords) ? row.main_accords.map(String) : [],
    topNotes: Array.isArray(row.top_notes) ? row.top_notes.map(String) : [],
    middleNotes: Array.isArray(row.middle_notes) ? row.middle_notes.map(String) : [],
    baseNotes: Array.isArray(row.base_notes) ? row.base_notes.map(String) : [],
    allNotes: Array.isArray(row.all_notes) ? row.all_notes.map(String) : [],
    description: row.description ? String(row.description) : null,
    sourceDatasets: Array.isArray(row.source_datasets) ? row.source_datasets.map(String) : [],
    image,
    scento: safeParseScentoPortrait(row.scento_json),
  };
}

function mapSqliteRowToFragrance(row: Record<string, unknown>): FragranceSummary {
  const image: FragranceImageRef | null = row.image_url
    ? {
        id: Number(row.image_id),
        imageUrl: String(row.image_url),
        sourceType: (row.image_source_type as FragranceImageRef['sourceType']) || 'development_reference',
        licenseStatus: (row.image_license_status as FragranceImageRef['licenseStatus']) || 'reference_only',
        isDevOnly: Boolean(row.image_is_dev_only),
        attribution: row.image_attribution ? String(row.image_attribution) : null,
      }
    : null;

  return {
    id: String(row.id),
    externalId: Number(row.external_id),
    sourceUrl: String(row.source_url),
    slug: String(row.slug),
    name: String(row.name),
    brandId: row.brand_id ? String(row.brand_id) : null,
    brandName: String(row.brand_name),
    country: row.country ? String(row.country) : null,
    gender: row.gender ? String(row.gender) : 'unisex',
    releaseYear:
      row.release_year !== null && row.release_year !== undefined ? Number(row.release_year) : null,
    ratingValue:
      row.rating_value !== null && row.rating_value !== undefined ? Number(row.rating_value) : null,
    ratingCount: Number(row.rating_count || 0),
    perfumers: safeParseJsonArray(row.perfumers_json),
    mainAccords: safeParseJsonArray(row.main_accords_json),
    topNotes: safeParseJsonArray(row.top_notes_json),
    middleNotes: safeParseJsonArray(row.middle_notes_json),
    baseNotes: safeParseJsonArray(row.base_notes_json),
    allNotes: safeParseJsonArray(row.all_notes_json),
    description: row.description ? String(row.description) : null,
    sourceDatasets: safeParseJsonArray(row.source_datasets_json),
    image,
    scento: safeParseScentoPortrait(row.scento_json),
  };
}

export function escapeLikePattern(raw: string): string {
  return String(raw || '').replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function sanitizePostgrestSearchTerm(raw: string): string {
  return String(raw || '')
    .replace(/[(),*%;\\'"`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

function buildFtsQuery(raw: string): string {
  const tokens = raw
    .trim()
    .replace(/["'*()[\]{}:^~]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 0);
  if (tokens.length === 0) return '';
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}

export async function getCatalogStatus(): Promise<CatalogStatus> {
  const provider = getProvider();
  const allowDevReferenceImages = isDevReferenceImagesAllowed();

  if (provider === 'none') {
    return {
      configured: false,
      connected: false,
      schemaReady: false,
      ready: false,
      status: 'database_unconfigured',
      message:
        'Database connection is not configured. Add DATABASE_URL in .env.local or run "npm run setup:catalog" to index the supplied CSV files.',
      provider: 'none',
      totalFragrances: 0,
      totalBrands: 0,
      totalImageReferences: 0,
      allowDevReferenceImages,
      lastImportRun: null,
    };
  }

  if (provider === 'sqlite') {
    if (localCatalogIndexing) {
      return {
        configured: true,
        connected: true,
        schemaReady: false,
        ready: false,
        status: 'catalog_empty',
        message: 'Indexing fragrance catalog into local SQLite database...',
        provider: 'sqlite',
        totalFragrances: 0,
        totalBrands: 0,
        totalImageReferences: 0,
        allowDevReferenceImages,
        lastImportRun: null,
      };
    }

    const db = getSqliteDb();
    if (!db) {
      return {
        configured: false,
        connected: false,
        schemaReady: false,
        ready: false,
        status: 'database_unconfigured',
        message: 'Local SQLite database file was not found.',
        provider: 'none',
        totalFragrances: 0,
        totalBrands: 0,
        totalImageReferences: 0,
        allowDevReferenceImages,
        lastImportRun: null,
      };
    }

    try {
      const fRow = db.prepare('SELECT COUNT(*) AS cnt FROM fragrances').get() as { cnt: number };
      const bRow = db.prepare('SELECT COUNT(*) AS cnt FROM brands WHERE fragrance_count > 0').get() as {
        cnt: number;
      };
      const iRow = db.prepare('SELECT COUNT(*) AS cnt FROM fragrance_images').get() as { cnt: number };
      const latestRun = db
        .prepare(
          `SELECT id, completed_at, source_files_json, source_rows, imported_fragrances, updated_records,
                  skipped_rows, duplicate_ids, invalid_urls, image_references, status
           FROM catalog_import_runs ORDER BY id DESC LIMIT 1`
        )
        .get() as Record<string, unknown> | undefined;

      const totalFragrances = Number(fRow?.cnt || 0);
      const totalBrands = Number(bRow?.cnt || 0);
      const totalImageReferences = Number(iRow?.cnt || 0);

      return {
        configured: true,
        connected: true,
        schemaReady: true,
        ready: totalFragrances > 0,
        status: totalFragrances > 0 ? 'ready' : 'catalog_empty',
        message:
          totalFragrances > 0
            ? `${totalFragrances.toLocaleString()} fragrances indexed in catalog database.`
            : 'Catalog schema is ready, but 0 fragrances are imported yet.',
        provider: 'sqlite',
        totalFragrances,
        totalBrands,
        totalImageReferences,
        allowDevReferenceImages,
        lastImportRun: latestRun
          ? {
              id: Number(latestRun.id),
              completedAt: latestRun.completed_at ? String(latestRun.completed_at) : null,
              sourceFiles: safeParseJsonArray(latestRun.source_files_json),
              sourceRows: Number(latestRun.source_rows || 0),
              importedFragrances: Number(latestRun.imported_fragrances || 0),
              updatedRecords: Number(latestRun.updated_records || 0),
              skippedRows: Number(latestRun.skipped_rows || 0),
              duplicateIds: Number(latestRun.duplicate_ids || 0),
              invalidUrls: Number(latestRun.invalid_urls || 0),
              imageReferences: Number(latestRun.image_references || 0),
              status: String(latestRun.status),
            }
          : null,
      };
    } catch {
      return {
        configured: true,
        connected: false,
        schemaReady: false,
        ready: false,
        status: 'connection_error',
        message: 'Unable to read local catalog database.',
        provider: 'sqlite',
        totalFragrances: 0,
        totalBrands: 0,
        totalImageReferences: 0,
        allowDevReferenceImages,
        lastImportRun: null,
      };
    }
  }

  if (provider === 'postgres') {
    try {
      const tableCheck = await queryPg<{ exists: boolean }>(
        `SELECT EXISTS (
           SELECT 1 FROM information_schema.tables
           WHERE table_schema = 'public' AND table_name = 'fragrances'
         ) AS exists`,
        undefined,
        'status-schema-check'
      );
      if (!tableCheck.rows[0]?.exists) {
        return {
          configured: true,
          connected: true,
          schemaReady: false,
          ready: false,
          status: 'schema_missing',
          message:
            'PostgreSQL connected, but catalog tables are missing. Run "npm run setup:catalog" to apply migrations and import the CSV catalog.',
          provider: 'postgres',
          totalFragrances: 0,
          totalBrands: 0,
          totalImageReferences: 0,
          allowDevReferenceImages,
          lastImportRun: null,
        };
      }

      const [countsRes, runRes] = await Promise.all([
        queryPg<{ fragrances_cnt: number; brands_cnt: number; images_cnt: number }>(
          `SELECT
             (SELECT COUNT(*)::int FROM fragrances) AS fragrances_cnt,
             (SELECT COUNT(*)::int FROM brands) AS brands_cnt,
             (SELECT COUNT(*)::int FROM fragrance_images) AS images_cnt`,
          undefined,
          'status-counts'
        ),
        queryPg(
          `SELECT id, completed_at, source_files, source_rows, imported_fragrances, updated_records,
                  skipped_rows, duplicate_ids, invalid_urls, image_references, status
           FROM catalog_import_runs
           ORDER BY id DESC
           LIMIT 1`,
          undefined,
          'status-last-run'
        ),
      ]);

      const totalFragrances = countsRes.rows[0]?.fragrances_cnt ?? 0;
      const totalBrands = countsRes.rows[0]?.brands_cnt ?? 0;
      const totalImageReferences = countsRes.rows[0]?.images_cnt ?? 0;
      const latestRun = runRes.rows[0] || null;

      let status: CatalogStatus['status'] = 'ready';
      let ready = true;
      let message = `${totalFragrances.toLocaleString()} fragrances indexed in PostgreSQL.`;

      if (totalFragrances === 0) {
        status = 'catalog_empty';
        ready = false;
        message =
          'Database schema is ready, but 0 fragrances have been imported yet. Run "npm run setup:catalog".';
      } else if (latestRun && latestRun.status !== 'completed') {
        status = 'incomplete_import';
        ready = false;
        message =
          'The most recent catalog import did not complete cleanly. Re-run "npm run db:import".';
      }

      return {
        configured: true,
        connected: true,
        schemaReady: true,
        ready,
        status,
        message,
        provider: 'postgres',
        totalFragrances,
        totalBrands,
        totalImageReferences,
        allowDevReferenceImages,
        lastImportRun: latestRun
          ? {
              id: Number(latestRun.id),
              completedAt: latestRun.completed_at ? new Date(latestRun.completed_at).toISOString() : null,
              sourceFiles: Array.isArray(latestRun.source_files) ? latestRun.source_files : [],
              sourceRows: Number(latestRun.source_rows || 0),
              importedFragrances: Number(latestRun.imported_fragrances || 0),
              updatedRecords: Number(latestRun.updated_records || 0),
              skippedRows: Number(latestRun.skipped_rows || 0),
              duplicateIds: Number(latestRun.duplicate_ids || 0),
              invalidUrls: Number(latestRun.invalid_urls || 0),
              imageReferences: Number(latestRun.image_references || 0),
              status: String(latestRun.status),
            }
          : null,
      };
    } catch {
      return {
        configured: true,
        connected: false,
        schemaReady: false,
        ready: false,
        status: 'connection_error',
        message: 'Unable to reach PostgreSQL with the configured connection string.',
        provider: 'postgres',
        totalFragrances: 0,
        totalBrands: 0,
        totalImageReferences: 0,
        allowDevReferenceImages,
        lastImportRun: null,
      };
    }
  }

  // Supabase REST path
  const supabase = getSupabase()!;
  try {
    const [{ count: fCount, error: fErr }, { count: bCount }, { count: iCount }] = await Promise.all([
      supabase.from('fragrances').select('id', { count: 'exact', head: true }),
      supabase.from('brands').select('id', { count: 'exact', head: true }),
      supabase.from('fragrance_images').select('id', { count: 'exact', head: true }),
    ]);

    if (fErr) {
      return {
        configured: true,
        connected: false,
        schemaReady: false,
        ready: false,
        status: 'schema_missing',
        message: 'Supabase connected, but catalog schema is missing.',
        provider: 'supabase',
        totalFragrances: 0,
        totalBrands: 0,
        totalImageReferences: 0,
        allowDevReferenceImages,
        lastImportRun: null,
      };
    }

    const totalFragrances = fCount ?? 0;
    return {
      configured: true,
      connected: true,
      schemaReady: true,
      ready: totalFragrances > 0,
      status: totalFragrances > 0 ? 'ready' : 'catalog_empty',
      message: `${totalFragrances.toLocaleString()} fragrances indexed in Supabase.`,
      provider: 'supabase',
      totalFragrances,
      totalBrands: bCount ?? 0,
      totalImageReferences: iCount ?? 0,
      allowDevReferenceImages,
      lastImportRun: null,
    };
  } catch {
    return {
      configured: true,
      connected: false,
      schemaReady: false,
      ready: false,
      status: 'connection_error',
      message: 'Unable to reach Supabase with the configured credentials.',
      provider: 'supabase',
      totalFragrances: 0,
      totalBrands: 0,
      totalImageReferences: 0,
      allowDevReferenceImages,
      lastImportRun: null,
    };
  }
}

export async function queryCatalogPage(params: CatalogSearchParams): Promise<CatalogPageResponse> {
  const status = await getCatalogStatus();
  const page = Math.min(5000, Math.max(1, params.page || 1));
  const pageSize = Math.min(120, Math.max(1, params.pageSize || 24));

  if (!status.connected || !status.schemaReady || status.totalFragrances === 0) {
    return {
      items: [],
      total: 0,
      page,
      pageSize,
      totalPages: 0,
      status,
    };
  }

  const allowDevImages = isDevReferenceImagesAllowed();
  const provider = getProvider();

  if (provider === 'sqlite') {
    const db = getSqliteDb()!;
    const conditions: string[] = [];
    const values: (string | number)[] = [];

    if (params.q && params.q.trim()) {
      const fts = buildFtsQuery(params.q);
      if (fts) {
        conditions.push(
          `f.id IN (SELECT fragrance_id FROM fragrances_fts WHERE fragrances_fts MATCH ?)`
        );
        values.push(fts);
      }
    }

    if (params.brand && params.brand.trim()) {
      conditions.push(`lower(f.brand_name) = lower(?)`);
      values.push(params.brand.trim());
    }

    if (params.perfumer && params.perfumer.trim()) {
      conditions.push(`lower(f.perfumers_text) LIKE ? ESCAPE '\\'`);
      values.push(`%${escapeLikePattern(params.perfumer.trim().toLowerCase())}%`);
    }

    if (params.country && params.country.trim()) {
      conditions.push(`lower(f.country) = lower(?)`);
      values.push(params.country.trim());
    }

    if (params.gender && params.gender.trim() && params.gender !== 'all') {
      conditions.push(`lower(f.gender) = lower(?)`);
      values.push(params.gender.trim());
    }

    if (params.accord && params.accord.trim()) {
      conditions.push(`lower(f.accords_text) LIKE ? ESCAPE '\\'`);
      values.push(`%${escapeLikePattern(params.accord.trim().toLowerCase())}%`);
    }

    const combinedNotes = Array.from(
      new Set(
        [
          ...(Array.isArray(params.notes) ? params.notes : []),
          ...(params.note ? [params.note] : []),
        ]
          .map((n) => n.trim())
          .filter(Boolean)
      )
    );
    for (const noteTerm of combinedNotes) {
      conditions.push(`lower(f.notes_text) LIKE ? ESCAPE '\\'`);
      values.push(`%${escapeLikePattern(noteTerm.toLowerCase())}%`);
    }

    const addTierNoteConditions = (terms: string[] | undefined, col: string) => {
      if (!Array.isArray(terms)) return;
      const cleanTerms = Array.from(new Set(terms.map((n) => n.trim()).filter(Boolean)));
      for (const term of cleanTerms) {
        conditions.push(`lower(f.${col}) LIKE ? ESCAPE '\\'`);
        values.push(`%${escapeLikePattern(term.toLowerCase())}%`);
      }
    };
    addTierNoteConditions(params.topNotes, 'top_notes_json');
    addTierNoteConditions(params.middleNotes, 'middle_notes_json');
    addTierNoteConditions(params.baseNotes, 'base_notes_json');

    if (typeof params.yearMin === 'number' && Number.isFinite(params.yearMin)) {
      conditions.push(`f.release_year >= ?`);
      values.push(params.yearMin);
    }

    if (typeof params.yearMax === 'number' && Number.isFinite(params.yearMax)) {
      conditions.push(`f.release_year <= ?`);
      values.push(params.yearMax);
    }

    if (typeof params.minRating === 'number' && Number.isFinite(params.minRating) && params.minRating > 0) {
      conditions.push(`f.rating_value >= ?`);
      values.push(params.minRating);
    }

    if (typeof params.minVotes === 'number' && Number.isFinite(params.minVotes) && params.minVotes > 0) {
      conditions.push(`f.rating_count >= ?`);
      values.push(params.minVotes);
    }

    const imageEligibility = allowDevImages
      ? `(img.license_status = 'permitted' OR img.is_dev_only = 1)`
      : `img.license_status = 'permitted'`;

    if (params.hasImage) {
      conditions.push(
        `EXISTS (SELECT 1 FROM fragrance_images img WHERE img.fragrance_id = f.id AND ${imageEligibility})`
      );
    }

    if (params.category && params.category !== 'all') {
      const dupeBrands = getKnownDupeHouseNames();
      const nicheBrands = getKnownNicheHouseNames();
      const designerBrands = getKnownDesignerHouseNames();
      const { ogIds, dupeIds } = getMappedLineageIds();

      const normBrandExpr = `lower(replace(replace(f.brand_name, '''', ' '), '&', 'and'))`;

      if (params.category === 'trending') {
        conditions.push(
          `((f.release_year >= 2022 AND f.rating_count >= 50) OR f.release_year >= 2024 OR lower(f.source_datasets_json) LIKE '%official_house_feed%' OR lower(f.source_datasets_json) LIKE '%launch_rss%' OR lower(f.source_datasets_json) LIKE '%trending_snapshot%')`
        );
      } else if (params.category === 'popular') {
        conditions.push(`f.rating_count >= 3000`);
      } else if (params.category === 'og') {
        const ogPlaceholders = ogIds.length > 0 ? ogIds.map(() => '?').join(',') : "''";
        const dupePlaceholders = dupeBrands.map(() => '?').join(',');
        conditions.push(
          `(f.id IN (${ogPlaceholders}) OR (f.rating_count >= 7500 AND ${normBrandExpr} NOT IN (${dupePlaceholders})))`
        );
        if (ogIds.length > 0) values.push(...ogIds);
        values.push(...dupeBrands);
      } else if (params.category === 'dupe') {
        const idPlaceholders = dupeIds.length > 0 ? dupeIds.map(() => '?').join(',') : "''";
        const brandPlaceholders = dupeBrands.map(() => '?').join(',');
        conditions.push(
          `(f.id IN (${idPlaceholders}) OR ${normBrandExpr} IN (${brandPlaceholders}) OR f.country IN ('UAE', 'United Arab Emirates'))`
        );
        if (dupeIds.length > 0) values.push(...dupeIds);
        values.push(...dupeBrands);
      } else if (params.category === 'niche') {
        const brandPlaceholders = nicheBrands.map(() => '?').join(',');
        conditions.push(`${normBrandExpr} IN (${brandPlaceholders})`);
        values.push(...nicheBrands);
      } else if (params.category === 'designer') {
        const brandPlaceholders = designerBrands.map(() => '?').join(',');
        conditions.push(`${normBrandExpr} IN (${brandPlaceholders})`);
        values.push(...designerBrands);
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'f.rating_count DESC, COALESCE(f.rating_value, -1) DESC, f.name ASC';
    switch (params.sort) {
      case 'trending':
        orderBy =
          '(CASE WHEN COALESCE(f.release_year, 0) >= 2024 AND f.rating_count >= 50 THEN 4000 WHEN COALESCE(f.release_year, 0) >= 2022 AND f.rating_count >= 400 THEN 2800 WHEN COALESCE(f.release_year, 0) >= 2025 THEN 900 ELSE 0 END) + f.rating_count + (COALESCE(f.rating_value, 3.8) * 160) DESC, f.rating_count DESC, f.name ASC';
        break;
      case 'rating_desc':
        orderBy =
          '((COALESCE(f.rating_value, 0) * f.rating_count) + (3.85 * 50.0)) / (f.rating_count + 50.0) DESC, f.rating_count DESC, f.name ASC';
        break;
      case 'year_desc':
        orderBy = 'COALESCE(f.release_year, -1) DESC, f.rating_count DESC, f.name ASC';
        break;
      case 'year_asc':
        orderBy = 'COALESCE(f.release_year, 9999) ASC, f.rating_count DESC, f.name ASC';
        break;
      case 'name_asc':
        orderBy = 'lower(f.name) ASC, f.rating_count DESC';
        break;
      case 'rating_count_desc':
      default:
        orderBy = 'f.rating_count DESC, COALESCE(f.rating_value, -1) DESC, f.name ASC';
        break;
    }

    const offset = (page - 1) * pageSize;

    const countRow = db
      .prepare(`SELECT COUNT(*) AS total FROM fragrances f ${whereClause}`)
      .get(...values) as { total: number };

    const rows = db
      .prepare(
        `SELECT
           f.*,
           img.id AS image_id,
           img.image_url AS image_url,
           img.source_type AS image_source_type,
           img.license_status AS image_license_status,
           img.is_dev_only AS image_is_dev_only,
           img.attribution AS image_attribution
         FROM fragrances f
         LEFT JOIN fragrance_images img
           ON img.id = (
             SELECT i2.id FROM fragrance_images i2
             WHERE i2.fragrance_id = f.id AND ${imageEligibility.replace(/img\./g, 'i2.')}
             ORDER BY (i2.license_status = 'permitted') DESC, i2.is_primary DESC, i2.id ASC
             LIMIT 1
           )
         ${whereClause}
         ORDER BY ${orderBy}
         LIMIT ? OFFSET ?`
      )
      .all(...values, pageSize, offset) as Record<string, unknown>[];

    const total = Number(countRow?.total || 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize);

    return {
      items: rows.map(mapSqliteRowToFragrance).map(enrichFragranceClassification),
      total,
      page,
      pageSize,
      totalPages,
      status,
    };
  }

  if (provider === 'postgres') {
    const pool = getPool()!;
    const conditions: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (params.q && params.q.trim()) {
      const q = params.q.trim();
      conditions.push(
        `(f.search_vector @@ plainto_tsquery('simple', $${idx}) OR f.name ILIKE $${idx + 1} ESCAPE '\\' OR f.brand_name ILIKE $${idx + 1} ESCAPE '\\')`
      );
      values.push(q, `%${escapeLikePattern(q)}%`);
      idx += 2;
    }

    if (params.brand && params.brand.trim()) {
      conditions.push(`lower(f.brand_name) = lower($${idx})`);
      values.push(params.brand.trim());
      idx += 1;
    }

    if (params.perfumer && params.perfumer.trim()) {
      conditions.push(`EXISTS (SELECT 1 FROM unnest(f.perfumers) p WHERE lower(p) LIKE lower($${idx}) ESCAPE '\\')`);
      values.push(`%${escapeLikePattern(params.perfumer.trim())}%`);
      idx += 1;
    }

    if (params.country && params.country.trim()) {
      conditions.push(`lower(f.country) = lower($${idx})`);
      values.push(params.country.trim());
      idx += 1;
    }

    if (params.gender && params.gender.trim() && params.gender !== 'all') {
      conditions.push(`lower(f.gender) = lower($${idx})`);
      values.push(params.gender.trim());
      idx += 1;
    }

    if (params.accord && params.accord.trim()) {
      conditions.push(`EXISTS (SELECT 1 FROM unnest(f.main_accords) a WHERE lower(a) = lower($${idx}))`);
      values.push(params.accord.trim());
      idx += 1;
    }

    const pgNotes = Array.from(
      new Set(
        [
          ...(Array.isArray(params.notes) ? params.notes : []),
          ...(params.note ? [params.note] : []),
        ]
          .map((n) => n.trim())
          .filter(Boolean)
      )
    );
    for (const noteTerm of pgNotes) {
      conditions.push(`EXISTS (SELECT 1 FROM unnest(f.all_notes) n WHERE lower(n) LIKE lower($${idx}) ESCAPE '\\')`);
      values.push(`%${escapeLikePattern(noteTerm)}%`);
      idx += 1;
    }

    const addPgTierNoteConditions = (terms: string[] | undefined, col: 'top_notes' | 'middle_notes' | 'base_notes') => {
      if (!Array.isArray(terms)) return;
      const cleanTerms = Array.from(new Set(terms.map((n) => n.trim()).filter(Boolean)));
      for (const term of cleanTerms) {
        conditions.push(`EXISTS (SELECT 1 FROM unnest(f.${col}) n WHERE lower(n) LIKE lower($${idx}) ESCAPE '\\')`);
        values.push(`%${escapeLikePattern(term)}%`);
        idx += 1;
      }
    };
    addPgTierNoteConditions(params.topNotes, 'top_notes');
    addPgTierNoteConditions(params.middleNotes, 'middle_notes');
    addPgTierNoteConditions(params.baseNotes, 'base_notes');

    if (typeof params.yearMin === 'number' && Number.isFinite(params.yearMin)) {
      conditions.push(`f.release_year >= $${idx}`);
      values.push(params.yearMin);
      idx += 1;
    }

    if (typeof params.yearMax === 'number' && Number.isFinite(params.yearMax)) {
      conditions.push(`f.release_year <= $${idx}`);
      values.push(params.yearMax);
      idx += 1;
    }

    if (typeof params.minRating === 'number' && Number.isFinite(params.minRating) && params.minRating > 0) {
      conditions.push(`f.rating_value >= $${idx}`);
      values.push(params.minRating);
      idx += 1;
    }

    if (typeof params.minVotes === 'number' && Number.isFinite(params.minVotes) && params.minVotes > 0) {
      conditions.push(`f.rating_count >= $${idx}`);
      values.push(params.minVotes);
      idx += 1;
    }

    const imageEligibility = allowDevImages
      ? `(img.license_status = 'permitted' OR img.is_dev_only = true)`
      : `img.license_status = 'permitted'`;

    if (params.hasImage) {
      conditions.push(
        `EXISTS (SELECT 1 FROM fragrance_images img WHERE img.fragrance_id = f.id AND ${imageEligibility})`
      );
    }

    if (params.category && params.category !== 'all') {
      const dupeBrands = getKnownDupeHouseNames();
      const nicheBrands = getKnownNicheHouseNames();
      const designerBrands = getKnownDesignerHouseNames();
      const { ogIds, dupeIds } = getMappedLineageIds();
      const normBrandExpr = `lower(replace(replace(f.brand_name, '''', ' '), '&', ' and '))`;

      if (params.category === 'trending') {
        conditions.push(
          `((f.release_year >= 2022 AND f.rating_count >= 50) OR f.release_year >= 2024 OR 'official_house_feed' = ANY(f.source_datasets) OR 'launch_rss' = ANY(f.source_datasets) OR 'trending_snapshot' = ANY(f.source_datasets))`
        );
      } else if (params.category === 'popular') {
        conditions.push(`f.rating_count >= 3000`);
      } else if (params.category === 'og') {
        conditions.push(
          `(f.id = ANY($${idx}::text[]) OR (f.rating_count >= 7500 AND NOT (${normBrandExpr} = ANY($${idx + 1}::text[]))))`
        );
        values.push(ogIds, dupeBrands);
        idx += 2;
      } else if (params.category === 'dupe') {
        conditions.push(
          `(f.id = ANY($${idx}::text[]) OR ${normBrandExpr} = ANY($${idx + 1}::text[]) OR f.country IN ('UAE', 'United Arab Emirates'))`
        );
        values.push(dupeIds, dupeBrands);
        idx += 2;
      } else if (params.category === 'niche') {
        conditions.push(`${normBrandExpr} = ANY($${idx}::text[])`);
        values.push(nicheBrands);
        idx += 1;
      } else if (params.category === 'designer') {
        conditions.push(`${normBrandExpr} = ANY($${idx}::text[])`);
        values.push(designerBrands);
        idx += 1;
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'f.rating_count DESC, f.rating_value DESC NULLS LAST, f.name ASC';
    switch (params.sort) {
      case 'trending':
        orderBy =
          '(CASE WHEN COALESCE(f.release_year, 0) >= 2024 AND f.rating_count >= 50 THEN 4000 WHEN COALESCE(f.release_year, 0) >= 2022 AND f.rating_count >= 400 THEN 2800 WHEN COALESCE(f.release_year, 0) >= 2025 THEN 900 ELSE 0 END) + f.rating_count + (COALESCE(f.rating_value, 3.8) * 160) DESC, f.rating_count DESC, f.name ASC';
        break;
      case 'rating_desc':
        orderBy =
          '((COALESCE(f.rating_value, 0) * f.rating_count) + (3.85 * 50.0)) / (f.rating_count + 50.0) DESC, f.rating_count DESC, f.name ASC';
        break;
      case 'year_desc':
        orderBy = 'f.release_year DESC NULLS LAST, f.rating_count DESC, f.name ASC';
        break;
      case 'year_asc':
        orderBy = 'f.release_year ASC NULLS LAST, f.rating_count DESC, f.name ASC';
        break;
      case 'name_asc':
        orderBy = 'lower(f.name) ASC, f.rating_count DESC';
        break;
      case 'rating_count_desc':
      default:
        orderBy = 'f.rating_count DESC, f.rating_value DESC NULLS LAST, f.name ASC';
        break;
    }

    const offset = (page - 1) * pageSize;
    const limitIdx = idx++;
    const offsetIdx = idx++;

    const countQuery = `SELECT COUNT(*)::int AS total FROM fragrances f ${whereClause}`;
    const dataQuery = `
      SELECT
        f.id, f.external_id, f.source_url, f.slug, f.name, f.brand_id, f.brand_name,
        f.country, f.gender, f.release_year, f.rating_value, f.rating_count,
        f.perfumers, f.main_accords, f.top_notes, f.middle_notes, f.base_notes, f.all_notes,
        f.description, f.source_datasets,
        img.id AS image_id,
        img.image_url AS image_url,
        img.source_type AS image_source_type,
        img.license_status AS image_license_status,
        img.is_dev_only AS image_is_dev_only,
        img.attribution AS image_attribution
      FROM fragrances f
      LEFT JOIN LATERAL (
        SELECT id, image_url, source_type, license_status, is_dev_only, attribution
        FROM fragrance_images img
        WHERE img.fragrance_id = f.id AND ${imageEligibility}
        ORDER BY (img.license_status = 'permitted') DESC, img.is_primary DESC, img.id ASC
        LIMIT 1
      ) img ON true
      ${whereClause}
      ORDER BY ${orderBy}
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `;

    const [countRes, rowsRes] = await Promise.all([
      queryPg<{ total: number }>(countQuery, values, 'catalog-count'),
      queryPg(dataQuery, [...values, pageSize, offset], 'catalog-page'),
    ]);

    const total = countRes.rows[0]?.total ?? 0;
    const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize);

    return {
      items: rowsRes.rows.map(mapPgRowToFragrance).map(enrichFragranceClassification),
      total,
      page,
      pageSize,
      totalPages,
      status,
    };
  }

  // Supabase REST fallback
  const supabase = getSupabase()!;
  let query = supabase.from('fragrances').select('*', { count: 'exact' });
  if (params.q && params.q.trim()) {
    const safeQ = sanitizePostgrestSearchTerm(params.q);
    if (safeQ) {
      query = query.or(`name.ilike.%${safeQ}%,brand_name.ilike.%${safeQ}%`);
    }
  }
  if (params.brand && params.brand.trim()) query = query.ilike('brand_name', escapeLikePattern(params.brand.trim()));
  if (params.perfumer && params.perfumer.trim()) {
    query = query.ilike('perfumers_text', `%${escapeLikePattern(params.perfumer.trim())}%`);
  }
  if (params.country && params.country.trim()) query = query.ilike('country', escapeLikePattern(params.country.trim()));
  if (params.gender && params.gender !== 'all') query = query.ilike('gender', escapeLikePattern(params.gender.trim()));
  if (params.accord && params.accord.trim()) query = query.contains('main_accords', [params.accord.trim()]);
  const sbNotes = Array.from(
    new Set(
      [
        ...(Array.isArray(params.notes) ? params.notes : []),
        ...(params.note ? [params.note] : []),
      ]
        .map((n) => n.trim())
        .filter(Boolean)
    )
  );
  if (sbNotes.length > 0) query = query.contains('all_notes', sbNotes);
  if (Array.isArray(params.topNotes) && params.topNotes.length > 0) {
    query = query.contains('top_notes', params.topNotes);
  }
  if (Array.isArray(params.middleNotes) && params.middleNotes.length > 0) {
    query = query.contains('middle_notes', params.middleNotes);
  }
  if (Array.isArray(params.baseNotes) && params.baseNotes.length > 0) {
    query = query.contains('base_notes', params.baseNotes);
  }
  if (typeof params.yearMin === 'number') query = query.gte('release_year', params.yearMin);
  if (typeof params.yearMax === 'number') query = query.lte('release_year', params.yearMax);
  if (typeof params.minRating === 'number' && params.minRating > 0) {
    query = query.gte('rating_value', params.minRating);
  }
  if (typeof params.minVotes === 'number' && params.minVotes > 0) {
    query = query.gte('rating_count', params.minVotes);
  }

  if (params.category && params.category !== 'all') {
    if (params.category === 'trending') {
      query = query.gte('release_year', 2024);
    } else if (params.category === 'popular') {
      query = query.gte('rating_count', 3000);
    } else if (params.category === 'og') {
      query = query.gte('rating_count', 7500);
    } else if (params.category === 'dupe') {
      query = query.in('country', ['UAE', 'United Arab Emirates']);
    }
  }

  switch (params.sort) {
    case 'trending':
      query = query.order('release_year', { ascending: false, nullsFirst: false }).order('rating_count', { ascending: false });
      break;
    case 'rating_desc':
      query = query.order('rating_value', { ascending: false, nullsFirst: false });
      break;
    case 'year_desc':
      query = query.order('release_year', { ascending: false, nullsFirst: false });
      break;
    case 'year_asc':
      query = query.order('release_year', { ascending: true, nullsFirst: false });
      break;
    case 'name_asc':
      query = query.order('name', { ascending: true });
      break;
    default:
      query = query.order('rating_count', { ascending: false });
      break;
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data, count, error } = await query.range(from, to);

  if (error || !data) {
    return { items: [], total: 0, page, pageSize, totalPages: 0, status };
  }

  const ids = data.map((row) => String(row.id));
  const imageMap = new Map<string, Record<string, unknown>>();
  if (ids.length > 0) {
    let imgQuery = supabase
      .from('fragrance_images')
      .select('id, fragrance_id, image_url, source_type, license_status, is_dev_only, attribution')
      .in('fragrance_id', ids);
    if (!allowDevImages) imgQuery = imgQuery.eq('license_status', 'permitted');
    const { data: imgs } = await imgQuery;
    for (const img of imgs || []) {
      const fId = String(img.fragrance_id);
      if (!imageMap.has(fId)) imageMap.set(fId, img);
    }
  }

  const items = data.map((row) => {
    const img = imageMap.get(String(row.id));
    return enrichFragranceClassification(
      mapPgRowToFragrance({
        ...row,
        image_id: img?.id,
        image_url: img?.image_url,
        image_source_type: img?.source_type,
        image_license_status: img?.license_status,
        image_is_dev_only: img?.is_dev_only,
        image_attribution: img?.attribution,
      })
    );
  });

  const total = count ?? items.length;
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
    status,
  };
}

export async function getCatalogFacets(): Promise<CatalogFacets> {
  if (facetsCache && facetsCache.expiresAt > Date.now()) {
    return facetsCache.data;
  }

  const empty: CatalogFacets = {
    brands: [],
    perfumers: [],
    countries: [],
    genders: [],
    accords: [],
    notes: [],
    yearRange: { min: null, max: null },
  };

  const provider = getProvider();

  if (provider === 'sqlite') {
    if (localCatalogIndexing) return empty;
    const db = getSqliteDb()!;
    try {
      const brands = db
        .prepare(
          `SELECT name, fragrance_count AS count FROM brands WHERE fragrance_count > 0 ORDER BY fragrance_count DESC, name ASC LIMIT 2500`
        )
        .all() as { name: string; count: number }[];
      const countries = db
        .prepare(
          `SELECT country AS name, COUNT(*) AS count FROM fragrances WHERE country IS NOT NULL AND country <> '' GROUP BY country ORDER BY count DESC, name ASC`
        )
        .all() as { name: string; count: number }[];
      const genders = db
        .prepare(
          `SELECT lower(gender) AS name, COUNT(*) AS count FROM fragrances GROUP BY 1 ORDER BY 2 DESC`
        )
        .all() as { name: string; count: number }[];
      const years = db
        .prepare(
          `SELECT MIN(release_year) AS min_year, MAX(release_year) AS max_year FROM fragrances WHERE release_year IS NOT NULL`
        )
        .get() as { min_year: number | null; max_year: number | null };

      const perfumerRows = db
        .prepare(`SELECT perfumers_json FROM fragrances WHERE perfumers_json <> '[]'`)
        .all() as { perfumers_json: string }[];

      const perfumerCounts = new Map<string, { label: string; count: number }>();
      for (const row of perfumerRows) {
        for (const p of safeParseJsonArray(row.perfumers_json)) {
          const clean = p.trim();
          if (!clean) continue;
          const key = clean.toLowerCase();
          const prev = perfumerCounts.get(key);
          if (prev) prev.count += 1;
          else perfumerCounts.set(key, { label: clean, count: 1 });
        }
      }

      const perfumers = Array.from(perfumerCounts.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 300)
        .map((x) => ({ name: x.label, count: x.count }));

      const sampleRows = db
        .prepare(
          `SELECT main_accords_json, all_notes_json, top_notes_json, middle_notes_json, base_notes_json FROM fragrances ORDER BY rating_count DESC LIMIT 15000`
        )
        .all() as {
        main_accords_json: string;
        all_notes_json: string;
        top_notes_json: string;
        middle_notes_json: string;
        base_notes_json: string;
      }[];

      const accordCounts = new Map<string, number>();
      const noteCounts = new Map<string, { label: string; count: number }>();
      const topNoteCounts = new Map<string, { label: string; count: number }>();
      const heartNoteCounts = new Map<string, { label: string; count: number }>();
      const baseNoteCounts = new Map<string, { label: string; count: number }>();

      const bumpMap = (map: Map<string, { label: string; count: number }>, rawList: string[]) => {
        for (const n of rawList) {
          const clean = n.trim();
          if (!clean) continue;
          const key = clean.toLowerCase();
          const prev = map.get(key);
          if (prev) prev.count += 1;
          else map.set(key, { label: clean, count: 1 });
        }
      };

      for (const row of sampleRows) {
        for (const a of safeParseJsonArray(row.main_accords_json)) {
          const key = a.toLowerCase();
          accordCounts.set(key, (accordCounts.get(key) || 0) + 1);
        }
        bumpMap(noteCounts, safeParseJsonArray(row.all_notes_json));
        bumpMap(topNoteCounts, safeParseJsonArray(row.top_notes_json));
        bumpMap(heartNoteCounts, safeParseJsonArray(row.middle_notes_json));
        bumpMap(baseNoteCounts, safeParseJsonArray(row.base_notes_json));
      }

      const accords = Array.from(accordCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 60)
        .map(([name, count]) => ({ name, count }));

      const sortMapTop = (map: Map<string, { label: string; count: number }>, limit: number) =>
        Array.from(map.values())
          .sort((a, b) => b.count - a.count)
          .slice(0, limit)
          .map((x) => ({ name: x.label, count: x.count }));

      const notes = sortMapTop(noteCounts, 200);
      const pyramidNotes = {
        top: sortMapTop(topNoteCounts, 30),
        heart: sortMapTop(heartNoteCounts, 30),
        base: sortMapTop(baseNoteCounts, 30),
      };

      const data: CatalogFacets = {
        brands,
        perfumers,
        countries,
        genders,
        accords,
        notes,
        pyramidNotes,
        yearRange: {
          min: years?.min_year ?? null,
          max: years?.max_year ?? null,
        },
      };
      facetsCache = { data, expiresAt: Date.now() + 5 * 60 * 1000 };
      return data;
    } catch {
      return empty;
    }
  }

  if (provider !== 'postgres') return empty;

  try {
    const [brandsRes, perfumersRes, countriesRes, gendersRes, accordsRes, notesRes, topRes, heartRes, baseRes, yearsRes] =
      await Promise.all([
        queryPg<{ name: string; count: number }>(
          `SELECT name, fragrance_count AS count FROM brands WHERE fragrance_count > 0 ORDER BY fragrance_count DESC, name ASC LIMIT 250`,
          undefined,
          'facets-brands'
        ),
        queryPg<{ name: string; count: number }>(
          `SELECT p AS name, COUNT(*)::int AS count
           FROM (SELECT unnest(perfumers) AS p FROM fragrances LIMIT 50000) sub
           GROUP BY 1 ORDER BY 2 DESC LIMIT 200`,
          undefined,
          'facets-perfumers'
        ),
        queryPg<{ name: string; count: number }>(
          `SELECT country AS name, COUNT(*)::int AS count FROM fragrances WHERE country IS NOT NULL AND country <> '' GROUP BY 1 ORDER BY 2 DESC`,
          undefined,
          'facets-countries'
        ),
        queryPg<{ name: string; count: number }>(
          `SELECT lower(coalesce(gender, 'unisex')) AS name, COUNT(*)::int AS count FROM fragrances GROUP BY 1 ORDER BY 2 DESC`,
          undefined,
          'facets-genders'
        ),
        queryPg<{ name: string; count: number }>(
          `SELECT lower(a) AS name, COUNT(*)::int AS count
           FROM (SELECT unnest(main_accords) AS a FROM fragrances LIMIT 50000) sub
           GROUP BY 1 ORDER BY 2 DESC LIMIT 60`,
          undefined,
          'facets-accords'
        ),
        queryPg<{ name: string; count: number }>(
          `SELECT n AS name, COUNT(*)::int AS count
           FROM (SELECT unnest(all_notes) AS n FROM fragrances LIMIT 50000) sub
           GROUP BY 1 ORDER BY 2 DESC LIMIT 150`,
          undefined,
          'facets-notes'
        ),
        queryPg<{ name: string; count: number }>(
          `SELECT n AS name, COUNT(*)::int AS count
           FROM (SELECT unnest(top_notes) AS n FROM fragrances LIMIT 30000) sub
           GROUP BY 1 ORDER BY 2 DESC LIMIT 30`,
          undefined,
          'facets-top-notes'
        ),
        queryPg<{ name: string; count: number }>(
          `SELECT n AS name, COUNT(*)::int AS count
           FROM (SELECT unnest(middle_notes) AS n FROM fragrances LIMIT 30000) sub
           GROUP BY 1 ORDER BY 2 DESC LIMIT 30`,
          undefined,
          'facets-heart-notes'
        ),
        queryPg<{ name: string; count: number }>(
          `SELECT n AS name, COUNT(*)::int AS count
           FROM (SELECT unnest(base_notes) AS n FROM fragrances LIMIT 30000) sub
           GROUP BY 1 ORDER BY 2 DESC LIMIT 30`,
          undefined,
          'facets-base-notes'
        ),
        queryPg<{ min_year: number | null; max_year: number | null }>(
          `SELECT MIN(release_year) AS min_year, MAX(release_year) AS max_year FROM fragrances WHERE release_year IS NOT NULL`,
          undefined,
          'facets-years'
        ),
      ]);

    const data: CatalogFacets = {
      brands: brandsRes.rows,
      perfumers: perfumersRes.rows,
      countries: countriesRes.rows,
      genders: gendersRes.rows,
      accords: accordsRes.rows,
      notes: notesRes.rows,
      pyramidNotes: {
        top: topRes.rows,
        heart: heartRes.rows,
        base: baseRes.rows,
      },
      yearRange: {
        min: yearsRes.rows[0]?.min_year ?? null,
        max: yearsRes.rows[0]?.max_year ?? null,
      },
    };
    facetsCache = { data, expiresAt: Date.now() + 5 * 60 * 1000 };
    return data;
  } catch {
    return empty;
  }
}

export async function getFragranceDetailById(idOrExternalId: string): Promise<{
  fragrance: FragranceSummary | null;
  similar: FragranceSummary[];
}> {
  const provider = getProvider();
  if (provider === 'none') return { fragrance: null, similar: [] };

  const allowDevImages = isDevReferenceImagesAllowed();
  const trimmed = idOrExternalId.trim();
  const numericId = /^\d+$/.test(trimmed) ? Number.parseInt(trimmed, 10) : null;

  if (provider === 'sqlite') {
    const db = getSqliteDb()!;
    const imageEligibility = allowDevImages
      ? `(i2.license_status = 'permitted' OR i2.is_dev_only = 1)`
      : `i2.license_status = 'permitted'`;

    const row = db
      .prepare(
        `SELECT
           f.*,
           img.id AS image_id,
           img.image_url AS image_url,
           img.source_type AS image_source_type,
           img.license_status AS image_license_status,
           img.is_dev_only AS image_is_dev_only,
           img.attribution AS image_attribution
         FROM fragrances f
         LEFT JOIN fragrance_images img
           ON img.id = (
             SELECT i2.id FROM fragrance_images i2
             WHERE i2.fragrance_id = f.id AND ${imageEligibility}
             ORDER BY (i2.license_status = 'permitted') DESC, i2.is_primary DESC, i2.id ASC
             LIMIT 1
           )
         WHERE f.id = ? OR (? IS NOT NULL AND f.external_id = ?)
         LIMIT 1`
      )
      .get(trimmed, numericId, numericId) as Record<string, unknown> | undefined;

    if (!row) return { fragrance: null, similar: [] };
    const fragrance = enrichFragranceClassification(mapSqliteRowToFragrance(row));

    let similar: FragranceSummary[] = [];
    if (fragrance.mainAccords.length > 0) {
      const topAccord = fragrance.mainAccords[0];
      const simRows = db
        .prepare(
          `SELECT
             f.*,
             img.id AS image_id,
             img.image_url AS image_url,
             img.source_type AS image_source_type,
             img.license_status AS image_license_status,
             img.is_dev_only AS image_is_dev_only,
             img.attribution AS image_attribution
           FROM fragrances f
           LEFT JOIN fragrance_images img
             ON img.id = (
               SELECT i2.id FROM fragrance_images i2
               WHERE i2.fragrance_id = f.id AND ${imageEligibility}
               ORDER BY (i2.license_status = 'permitted') DESC, i2.is_primary DESC, i2.id ASC
               LIMIT 1
             )
           WHERE f.id <> ? AND lower(f.accords_text) LIKE ? ESCAPE '\\'
           ORDER BY f.rating_count DESC, COALESCE(f.rating_value, -1) DESC
           LIMIT 4`
        )
        .all(fragrance.id, `%${escapeLikePattern(topAccord.toLowerCase())}%`) as Record<string, unknown>[];
      similar = simRows.map(mapSqliteRowToFragrance).map(enrichFragranceClassification);
    }

    return { fragrance, similar };
  }

  if (provider === 'postgres') {
    const imageEligibility = allowDevImages
      ? `(img.license_status = 'permitted' OR img.is_dev_only = true)`
      : `img.license_status = 'permitted'`;

    const res = await queryPg(
      `SELECT
         f.id, f.external_id, f.source_url, f.slug, f.name, f.brand_id, f.brand_name,
         f.country, f.gender, f.release_year, f.rating_value, f.rating_count,
         f.perfumers, f.main_accords, f.top_notes, f.middle_notes, f.base_notes, f.all_notes,
         f.description, f.source_datasets,
         img.id AS image_id,
         img.image_url AS image_url,
         img.source_type AS image_source_type,
         img.license_status AS image_license_status,
         img.is_dev_only AS image_is_dev_only,
         img.attribution AS image_attribution
       FROM fragrances f
       LEFT JOIN LATERAL (
         SELECT id, image_url, source_type, license_status, is_dev_only, attribution
         FROM fragrance_images img
         WHERE img.fragrance_id = f.id AND ${imageEligibility}
         ORDER BY (img.license_status = 'permitted') DESC, img.is_primary DESC, img.id ASC
         LIMIT 1
       ) img ON true
       WHERE f.id = $1 OR ($2::bigint IS NOT NULL AND f.external_id = $2)
       LIMIT 1`,
      [trimmed, numericId],
      'detail-by-id'
    );

    if (res.rows.length === 0) return { fragrance: null, similar: [] };
    const fragrance = enrichFragranceClassification(mapPgRowToFragrance(res.rows[0]));

    let similar: FragranceSummary[] = [];
    if (fragrance.mainAccords.length > 0) {
      const simRes = await queryPg(
        `SELECT
           f.id, f.external_id, f.source_url, f.slug, f.name, f.brand_id, f.brand_name,
           f.country, f.gender, f.release_year, f.rating_value, f.rating_count,
           f.perfumers, f.main_accords, f.top_notes, f.middle_notes, f.base_notes, f.all_notes,
           f.description, f.source_datasets,
           img.id AS image_id,
           img.image_url AS image_url,
           img.source_type AS image_source_type,
           img.license_status AS image_license_status,
           img.is_dev_only AS image_is_dev_only,
           img.attribution AS image_attribution
         FROM fragrances f
         LEFT JOIN LATERAL (
           SELECT id, image_url, source_type, license_status, is_dev_only, attribution
           FROM fragrance_images img
           WHERE img.fragrance_id = f.id AND ${imageEligibility}
           ORDER BY (img.license_status = 'permitted') DESC, img.is_primary DESC, img.id ASC
           LIMIT 1
         ) img ON true
         WHERE f.id <> $1 AND f.main_accords && $2::text[]
         ORDER BY f.rating_count DESC, f.rating_value DESC NULLS LAST
         LIMIT 4`,
        [fragrance.id, fragrance.mainAccords.slice(0, 3)],
        'detail-similar'
      );
      similar = simRes.rows.map(mapPgRowToFragrance).map(enrichFragranceClassification);
    }

    return { fragrance, similar };
  }

  return { fragrance: null, similar: [] };
}

export async function getFragrancesByIds(rawIds: string[]): Promise<FragranceSummary[]> {
  const ids = Array.from(new Set(rawIds.map((id) => id.trim()).filter(Boolean))).slice(0, 200);
  if (ids.length === 0) return [];

  const provider = getProvider();
  if (provider === 'none') return [];

  const allowDevImages = isDevReferenceImagesAllowed();

  if (provider === 'sqlite') {
    const db = getSqliteDb()!;
    const imageEligibility = allowDevImages
      ? `(i2.license_status = 'permitted' OR i2.is_dev_only = 1)`
      : `i2.license_status = 'permitted'`;
    const placeholders = ids.map(() => '?').join(', ');
    const rows = db
      .prepare(
        `SELECT
           f.*,
           img.id AS image_id,
           img.image_url AS image_url,
           img.source_type AS image_source_type,
           img.license_status AS image_license_status,
           img.is_dev_only AS image_is_dev_only,
           img.attribution AS image_attribution
         FROM fragrances f
         LEFT JOIN fragrance_images img
           ON img.id = (
             SELECT i2.id FROM fragrance_images i2
             WHERE i2.fragrance_id = f.id AND ${imageEligibility}
             ORDER BY (i2.license_status = 'permitted') DESC, i2.is_primary DESC, i2.id ASC
             LIMIT 1
           )
         WHERE f.id IN (${placeholders})`
      )
      .all(...ids) as Record<string, unknown>[];
    return rows.map(mapSqliteRowToFragrance).map(enrichFragranceClassification);
  }

  if (provider === 'postgres') {
    const imageEligibility = allowDevImages
      ? `(img.license_status = 'permitted' OR img.is_dev_only = true)`
      : `img.license_status = 'permitted'`;
    const res = await queryPg(
      `SELECT
         f.id, f.external_id, f.source_url, f.slug, f.name, f.brand_id, f.brand_name,
         f.country, f.gender, f.release_year, f.rating_value, f.rating_count,
         f.perfumers, f.main_accords, f.top_notes, f.middle_notes, f.base_notes, f.all_notes,
         f.description, f.source_datasets,
         img.id AS image_id,
         img.image_url AS image_url,
         img.source_type AS image_source_type,
         img.license_status AS image_license_status,
         img.is_dev_only AS image_is_dev_only,
         img.attribution AS image_attribution
       FROM fragrances f
       LEFT JOIN LATERAL (
         SELECT id, image_url, source_type, license_status, is_dev_only, attribution
         FROM fragrance_images img
         WHERE img.fragrance_id = f.id AND ${imageEligibility}
         ORDER BY (img.license_status = 'permitted') DESC, img.is_primary DESC, img.id ASC
         LIMIT 1
       ) img ON true
       WHERE f.id = ANY($1::text[])`,
      [ids],
      'batch-by-ids'
    );
    return res.rows.map(mapPgRowToFragrance).map(enrichFragranceClassification);
  }

  const supabase = getSupabase()!;
  const { data } = await supabase.from('fragrances').select('*').in('id', ids);
  if (!data) return [];
  const imageMap = new Map<string, Record<string, unknown>>();
  let imgQuery = supabase
    .from('fragrance_images')
    .select('id, fragrance_id, image_url, source_type, license_status, is_dev_only, attribution')
    .in('fragrance_id', ids);
  if (!allowDevImages) imgQuery = imgQuery.eq('license_status', 'permitted');
  const { data: imgs } = await imgQuery;
  for (const img of imgs || []) {
    const fId = String(img.fragrance_id);
    if (!imageMap.has(fId)) imageMap.set(fId, img);
  }
  return data.map((row) => {
    const img = imageMap.get(String(row.id));
    return enrichFragranceClassification(
      mapPgRowToFragrance({
        ...row,
        image_id: img?.id,
        image_url: img?.image_url,
        image_source_type: img?.source_type,
        image_license_status: img?.license_status,
        image_is_dev_only: img?.is_dev_only,
        image_attribution: img?.attribution,
      })
    );
  });
}

export async function getDiscoverSections(): Promise<DiscoverSectionsResponse> {
  if (sectionsCache && sectionsCache.expiresAt > Date.now()) {
    return sectionsCache.data;
  }

  const querySection = async (
    category: CatalogCategory,
    sort: CatalogSearchParams['sort']
  ): Promise<FragranceSummary[]> => {
    const res = await queryCatalogPage({
      category,
      sort,
      hasImage: true,
      page: 1,
      pageSize: 8,
    });
    return res.items;
  };

  const [trending, popular, og, dupe, niche, designer] = await Promise.all([
    querySection('trending', 'trending'),
    querySection('popular', 'rating_count_desc'),
    querySection('og', 'rating_count_desc'),
    querySection('dupe', 'rating_count_desc'),
    querySection('niche', 'rating_count_desc'),
    querySection('designer', 'rating_count_desc'),
  ]);

  const data: DiscoverSectionsResponse = {
    trending,
    popular,
    og,
    dupe,
    niche,
    designer,
  };
  if (
    !localCatalogIndexing &&
    (trending.length > 0 || popular.length > 0 || niche.length > 0 || designer.length > 0)
  ) {
    sectionsCache = { data, expiresAt: Date.now() + 5 * 60 * 1000 };
  }
  return data;
}

export async function listTopFragrancesForSitemap(
  limit = 200
): Promise<Array<{ id: string; name: string; brandName: string }>> {
  const safeLimit = Math.min(500, Math.max(1, limit));
  const provider = getProvider();
  if (provider === 'none') return [];

  try {
    if (provider === 'sqlite') {
      if (localCatalogIndexing) return [];
      const db = getSqliteDb();
      if (!db) return [];
      const rows = db
        .prepare(
          `SELECT id, name, brand_name AS brandName
           FROM fragrances
           ORDER BY rating_count DESC, COALESCE(rating_value, -1) DESC
           LIMIT ?`
        )
        .all(safeLimit) as Array<{ id: string; name: string; brandName: string }>;
      return rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        brandName: String(r.brandName),
      }));
    }

    if (provider === 'postgres') {
      const res = await queryPg<{ id: string; name: string; brand_name: string }>(
        `SELECT id, name, brand_name
         FROM fragrances
         ORDER BY rating_count DESC, rating_value DESC NULLS LAST
         LIMIT $1`,
        [safeLimit],
        'sitemap-fragrances'
      );
      return res.rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        brandName: String(r.brand_name),
      }));
    }

    const supabase = getSupabase();
    if (!supabase) return [];
    const { data } = await supabase
      .from('fragrances')
      .select('id, name, brand_name')
      .order('rating_count', { ascending: false })
      .limit(safeLimit);
    return (data || []).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      brandName: String(r.brand_name),
    }));
  } catch {
    return [];
  }
}

interface DirectoryAccumulator {
  name: string;
  fragranceCount: number;
  countryCounts?: Map<string, number>;
  ratingSum: number;
  ratingWeight: number;
  accords: Map<string, number>;
  related: Map<string, number>;
  firstYear: number | null;
  lastYear: number | null;
  previewIds: string[];
  previewMeta: Map<string, { name: string; brandName: string; releaseYear: number | null; ratingValue: number | null }>;
}

async function hydrateDirectoryPreviews<T extends { previews: DirectoryFragrancePreview[] }>(
  items: T[],
  previewIdsByIdx: string[][]
): Promise<T[]> {
  const flatIds = Array.from(new Set(previewIdsByIdx.flat().filter(Boolean)));
  if (flatIds.length === 0) return items;
  const fetched = await getFragrancesByIds(flatIds.slice(0, 180));
  const byId = new Map<string, FragranceSummary>(fetched.map((f) => [f.id, f]));

  return items.map((item, idx) => {
    const ids = previewIdsByIdx[idx] || [];
    const hydrated = item.previews.map((prev, pIdx) => {
      const id = ids[pIdx] || prev.id;
      const found = byId.get(id);
      return found
        ? {
            id: found.id,
            name: found.name,
            brandName: found.brandName,
            releaseYear: found.releaseYear,
            ratingValue: found.ratingValue,
            image: found.image,
          }
        : prev;
    });
    return { ...item, previews: hydrated };
  });
}

async function getAllPerfumersDirectoryCached(): Promise<PerfumerDirectoryItem[]> {
  if (perfumersDirCache && perfumersDirCache.expiresAt > Date.now()) {
    return perfumersDirCache.data;
  }

  const provider = getProvider();
  if (provider === 'none' || (provider === 'sqlite' && localCatalogIndexing)) {
    return [];
  }

  const map = new Map<string, DirectoryAccumulator>();
  const ingestRow = (row: {
    id: string;
    name: string;
    brandName: string;
    releaseYear: number | null;
    ratingValue: number | null;
    ratingCount: number;
    perfumers: string[];
    mainAccords: string[];
  }) => {
    for (const rawP of row.perfumers) {
      const clean = rawP.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      let acc = map.get(key);
      if (!acc) {
        acc = {
          name: clean,
          fragranceCount: 0,
          ratingSum: 0,
          ratingWeight: 0,
          accords: new Map(),
          related: new Map(),
          firstYear: null,
          lastYear: null,
          previewIds: [],
          previewMeta: new Map(),
        };
        map.set(key, acc);
      }
      acc.fragranceCount += 1;
      if (row.ratingValue !== null && row.ratingValue > 0) {
        const w = Math.max(1, row.ratingCount || 1);
        acc.ratingSum += row.ratingValue * w;
        acc.ratingWeight += w;
      }
      if (row.releaseYear && row.releaseYear >= 1800 && row.releaseYear <= 2100) {
        acc.firstYear = acc.firstYear === null ? row.releaseYear : Math.min(acc.firstYear, row.releaseYear);
        acc.lastYear = acc.lastYear === null ? row.releaseYear : Math.max(acc.lastYear, row.releaseYear);
      }
      if (row.brandName) {
        acc.related.set(row.brandName, (acc.related.get(row.brandName) || 0) + 1);
      }
      for (const a of row.mainAccords.slice(0, 3)) {
        const normA = a.trim().toLowerCase();
        if (normA) acc.accords.set(normA, (acc.accords.get(normA) || 0) + 1);
      }
      if (acc.previewIds.length < 3 && !acc.previewMeta.has(row.id)) {
        acc.previewIds.push(row.id);
        acc.previewMeta.set(row.id, {
          name: row.name,
          brandName: row.brandName,
          releaseYear: row.releaseYear,
          ratingValue: row.ratingValue,
        });
      }
    }
  };

  if (provider === 'sqlite') {
    const db = getSqliteDb();
    if (!db) return [];
    const rows = db
      .prepare(
        `SELECT id, name, brand_name, release_year, rating_value, rating_count, perfumers_json, main_accords_json
         FROM fragrances
         WHERE perfumers_json <> '[]'
         ORDER BY rating_count DESC, COALESCE(rating_value, -1) DESC`
      )
      .all() as Array<{
      id: string;
      name: string;
      brand_name: string;
      release_year: number | null;
      rating_value: number | null;
      rating_count: number | null;
      perfumers_json: string;
      main_accords_json: string;
    }>;

    for (const r of rows) {
      ingestRow({
        id: String(r.id),
        name: String(r.name),
        brandName: String(r.brand_name || ''),
        releaseYear: r.release_year ?? null,
        ratingValue: r.rating_value ?? null,
        ratingCount: Number(r.rating_count || 0),
        perfumers: safeParseJsonArray(r.perfumers_json),
        mainAccords: safeParseJsonArray(r.main_accords_json),
      });
    }
  } else if (provider === 'postgres') {
    const res = await queryPg<{
      id: string;
      name: string;
      brand_name: string;
      release_year: number | null;
      rating_value: number | null;
      rating_count: number | null;
      perfumers: string[];
      main_accords: string[];
    }>(
      `SELECT id, name, brand_name, release_year, rating_value, rating_count, perfumers, main_accords
       FROM fragrances
       WHERE cardinality(perfumers) > 0
       ORDER BY rating_count DESC NULLS LAST
       LIMIT 35000`,
      undefined,
      'perfumers-directory'
    );
    for (const r of res.rows) {
      ingestRow({
        id: String(r.id),
        name: String(r.name),
        brandName: String(r.brand_name || ''),
        releaseYear: r.release_year ?? null,
        ratingValue: r.rating_value === null ? null : Number(r.rating_value),
        ratingCount: Number(r.rating_count || 0),
        perfumers: Array.isArray(r.perfumers) ? r.perfumers : [],
        mainAccords: Array.isArray(r.main_accords) ? r.main_accords : [],
      });
    }
  }

  const list: PerfumerDirectoryItem[] = Array.from(map.values()).map((acc) => ({
    name: acc.name,
    fragranceCount: acc.fragranceCount,
    avgRating:
      acc.ratingWeight > 0 ? Number((acc.ratingSum / acc.ratingWeight).toFixed(2)) : null,
    topAccords: Array.from(acc.accords.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k]) => k),
    topBrands: Array.from(acc.related.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k]) => k),
    firstYear: acc.firstYear,
    lastYear: acc.lastYear,
    previews: acc.previewIds.map((id) => {
      const m = acc.previewMeta.get(id)!;
      return {
        id,
        name: m.name,
        brandName: m.brandName,
        releaseYear: m.releaseYear,
        ratingValue: m.ratingValue,
        image: null,
      };
    }),
  }));

  list.sort((a, b) => b.fragranceCount - a.fragranceCount || a.name.localeCompare(b.name));
  perfumersDirCache = { data: list, expiresAt: Date.now() + 10 * 60 * 1000 };
  return list;
}

async function getAllHousesDirectoryCached(): Promise<HouseDirectoryItem[]> {
  if (housesDirCache && housesDirCache.expiresAt > Date.now()) {
    return housesDirCache.data;
  }

  const provider = getProvider();
  if (provider === 'none' || (provider === 'sqlite' && localCatalogIndexing)) {
    return [];
  }

  const map = new Map<string, DirectoryAccumulator>();
  const ingestRow = (row: {
    id: string;
    name: string;
    brandName: string;
    country: string | null;
    releaseYear: number | null;
    ratingValue: number | null;
    ratingCount: number;
    perfumers: string[];
    mainAccords: string[];
  }) => {
    const clean = row.brandName.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    let acc = map.get(key);
    if (!acc) {
      acc = {
        name: clean,
        fragranceCount: 0,
        countryCounts: new Map(),
        ratingSum: 0,
        ratingWeight: 0,
        accords: new Map(),
        related: new Map(),
        firstYear: null,
        lastYear: null,
        previewIds: [],
        previewMeta: new Map(),
      };
      map.set(key, acc);
    }
    acc.fragranceCount += 1;
    if (row.country) {
      acc.countryCounts!.set(row.country, (acc.countryCounts!.get(row.country) || 0) + 1);
    }
    if (row.ratingValue !== null && row.ratingValue > 0) {
      const w = Math.max(1, row.ratingCount || 1);
      acc.ratingSum += row.ratingValue * w;
      acc.ratingWeight += w;
    }
    if (row.releaseYear && row.releaseYear >= 1800 && row.releaseYear <= 2100) {
      acc.firstYear = acc.firstYear === null ? row.releaseYear : Math.min(acc.firstYear, row.releaseYear);
      acc.lastYear = acc.lastYear === null ? row.releaseYear : Math.max(acc.lastYear, row.releaseYear);
    }
    for (const p of row.perfumers.slice(0, 3)) {
      const cleanP = p.trim();
      if (cleanP) acc.related.set(cleanP, (acc.related.get(cleanP) || 0) + 1);
    }
    for (const a of row.mainAccords.slice(0, 3)) {
      const normA = a.trim().toLowerCase();
      if (normA) acc.accords.set(normA, (acc.accords.get(normA) || 0) + 1);
    }
    if (acc.previewIds.length < 3 && !acc.previewMeta.has(row.id)) {
      acc.previewIds.push(row.id);
      acc.previewMeta.set(row.id, {
        name: row.name,
        brandName: clean,
        releaseYear: row.releaseYear,
        ratingValue: row.ratingValue,
      });
    }
  };

  if (provider === 'sqlite') {
    const db = getSqliteDb();
    if (!db) return [];
    const rows = db
      .prepare(
        `SELECT id, name, brand_name, country, release_year, rating_value, rating_count, perfumers_json, main_accords_json
         FROM fragrances
         ORDER BY rating_count DESC, COALESCE(rating_value, -1) DESC`
      )
      .all() as Array<{
      id: string;
      name: string;
      brand_name: string;
      country: string | null;
      release_year: number | null;
      rating_value: number | null;
      rating_count: number | null;
      perfumers_json: string;
      main_accords_json: string;
    }>;

    for (const r of rows) {
      ingestRow({
        id: String(r.id),
        name: String(r.name),
        brandName: String(r.brand_name || ''),
        country: r.country ? String(r.country) : null,
        releaseYear: r.release_year ?? null,
        ratingValue: r.rating_value ?? null,
        ratingCount: Number(r.rating_count || 0),
        perfumers: safeParseJsonArray(r.perfumers_json),
        mainAccords: safeParseJsonArray(r.main_accords_json),
      });
    }
  } else if (provider === 'postgres') {
    const res = await queryPg<{
      id: string;
      name: string;
      brand_name: string;
      country: string | null;
      release_year: number | null;
      rating_value: number | null;
      rating_count: number | null;
      perfumers: string[];
      main_accords: string[];
    }>(
      `SELECT id, name, brand_name, country, release_year, rating_value, rating_count, perfumers, main_accords
       FROM fragrances
       ORDER BY rating_count DESC NULLS LAST
       LIMIT 65000`,
      undefined,
      'houses-directory'
    );
    for (const r of res.rows) {
      ingestRow({
        id: String(r.id),
        name: String(r.name),
        brandName: String(r.brand_name || ''),
        country: r.country ? String(r.country) : null,
        releaseYear: r.release_year ?? null,
        ratingValue: r.rating_value === null ? null : Number(r.rating_value),
        ratingCount: Number(r.rating_count || 0),
        perfumers: Array.isArray(r.perfumers) ? r.perfumers : [],
        mainAccords: Array.isArray(r.main_accords) ? r.main_accords : [],
      });
    }
  }

  const list: HouseDirectoryItem[] = Array.from(map.values()).map((acc) => {
    const primaryCountry =
      Array.from(acc.countryCounts?.entries() || []).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      null;
    return {
      name: acc.name,
      fragranceCount: acc.fragranceCount,
      country: primaryCountry,
      tier: classifyBrandTier(acc.name, primaryCountry),
      avgRating:
        acc.ratingWeight > 0 ? Number((acc.ratingSum / acc.ratingWeight).toFixed(2)) : null,
      topAccords: Array.from(acc.accords.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k]) => k),
      topPerfumers: Array.from(acc.related.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k]) => k),
      firstYear: acc.firstYear,
      lastYear: acc.lastYear,
      previews: acc.previewIds.map((id) => {
        const m = acc.previewMeta.get(id)!;
        return {
          id,
          name: m.name,
          brandName: m.brandName,
          releaseYear: m.releaseYear,
          ratingValue: m.ratingValue,
          image: null,
        };
      }),
    };
  });

  list.sort((a, b) => b.fragranceCount - a.fragranceCount || a.name.localeCompare(b.name));
  housesDirCache = { data: list, expiresAt: Date.now() + 10 * 60 * 1000 };
  return list;
}

export async function getPerfumersDirectory(params: {
  q?: string;
  sort?: 'count_desc' | 'rating_desc' | 'name_asc';
  page?: number;
  pageSize?: number;
}): Promise<PerfumerDirectoryResponse> {
  const all = await getAllPerfumersDirectoryCached();
  const q = params.q?.trim().toLowerCase() || '';
  const filtered = q
    ? all.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.topBrands.some((b) => b.toLowerCase().includes(q)) ||
          item.topAccords.some((a) => a.toLowerCase().includes(q))
      )
    : all;

  const sorted = [...filtered];
  if (params.sort === 'rating_desc') {
    sorted.sort((a, b) => (b.avgRating ?? -1) - (a.avgRating ?? -1) || b.fragranceCount - a.fragranceCount);
  } else if (params.sort === 'name_asc') {
    sorted.sort((a, b) => a.name.localeCompare(b.name));
  }

  const pageSize = Math.min(60, Math.max(1, params.pageSize || 24));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(totalPages, Math.max(1, params.page || 1));
  const slice = sorted.slice((page - 1) * pageSize, page * pageSize);

  const hydrated = await hydrateDirectoryPreviews(
    slice,
    slice.map((item) => item.previews.map((p) => p.id))
  );

  return {
    items: hydrated,
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function getHousesDirectory(params: {
  q?: string;
  tier?: 'all' | 'niche' | 'designer' | 'dupe' | 'atelier';
  country?: string;
  sort?: 'count_desc' | 'rating_desc' | 'name_asc';
  page?: number;
  pageSize?: number;
}): Promise<HouseDirectoryResponse> {
  const all = await getAllHousesDirectoryCached();
  const q = params.q?.trim().toLowerCase() || '';
  const tier = params.tier && params.tier !== 'all' ? params.tier : null;
  const country = params.country?.trim().toLowerCase() || '';

  const filtered = all.filter((item) => {
    if (tier && item.tier !== tier) return false;
    if (country && (item.country || '').toLowerCase() !== country) return false;
    if (q) {
      return (
        item.name.toLowerCase().includes(q) ||
        (item.country || '').toLowerCase().includes(q) ||
        item.topPerfumers.some((p) => p.toLowerCase().includes(q)) ||
        item.topAccords.some((a) => a.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const sorted = [...filtered];
  if (params.sort === 'rating_desc') {
    sorted.sort((a, b) => (b.avgRating ?? -1) - (a.avgRating ?? -1) || b.fragranceCount - a.fragranceCount);
  } else if (params.sort === 'name_asc') {
    sorted.sort((a, b) => a.name.localeCompare(b.name));
  }

  const pageSize = Math.min(60, Math.max(1, params.pageSize || 24));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(totalPages, Math.max(1, params.page || 1));
  const slice = sorted.slice((page - 1) * pageSize, page * pageSize);

  const hydrated = await hydrateDirectoryPreviews(
    slice,
    slice.map((item) => item.previews.map((p) => p.id))
  );

  return {
    items: hydrated,
    total,
    page,
    pageSize,
    totalPages,
  };
}



