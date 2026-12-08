import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  mergeFragranceRecords,
  normalizeCatalogRow,
  parseCatalogBuffer,
} from './csv-parser.mjs';

const DEFAULT_SQLITE_PATH = path.resolve(process.cwd(), 'data', 'fragrancelab.db');

export async function findCsvInputFiles(explicitPerfumes, explicitCleaned) {
  const searchDirs = [
    path.resolve(process.cwd(), 'data', 'imports'),
    path.resolve(process.cwd(), 'data'),
    process.cwd(),
  ];

  async function locate(explicit, prefix) {
    if (explicit) {
      const resolved = path.resolve(process.cwd(), explicit);
      await fsPromises.access(resolved);
      return resolved;
    }
    for (const dir of searchDirs) {
      try {
        const entries = await fsPromises.readdir(dir);
        const exact = entries.find((f) => f === `${prefix}.csv`);
        if (exact) return path.join(dir, exact);
        const prefixed = entries.find((f) => f.startsWith(`${prefix}_`) && f.endsWith('.csv'));
        if (prefixed) return path.join(dir, prefixed);
      } catch {
        // directory may not exist
      }
    }
    return null;
  }

  const perfumesPath = await locate(explicitPerfumes, 'fra_perfumes');
  const cleanedPath = await locate(explicitCleaned, 'fra_cleaned');
  return { perfumesPath, cleanedPath };
}

export function initSqliteSchema(db) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 10000;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS brands (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      country TEXT,
      fragrance_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fragrances (
      id TEXT PRIMARY KEY,
      external_id INTEGER NOT NULL UNIQUE,
      source_url TEXT NOT NULL,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      brand_id TEXT REFERENCES brands(id) ON DELETE SET NULL,
      brand_name TEXT NOT NULL,
      country TEXT,
      gender TEXT NOT NULL DEFAULT 'unisex',
      release_year INTEGER,
      rating_value REAL,
      rating_count INTEGER NOT NULL DEFAULT 0,
      perfumers_json TEXT NOT NULL DEFAULT '[]',
      main_accords_json TEXT NOT NULL DEFAULT '[]',
      top_notes_json TEXT NOT NULL DEFAULT '[]',
      middle_notes_json TEXT NOT NULL DEFAULT '[]',
      base_notes_json TEXT NOT NULL DEFAULT '[]',
      all_notes_json TEXT NOT NULL DEFAULT '[]',
      perfumers_text TEXT NOT NULL DEFAULT '',
      accords_text TEXT NOT NULL DEFAULT '',
      notes_text TEXT NOT NULL DEFAULT '',
      description TEXT,
      source_datasets_json TEXT NOT NULL DEFAULT '[]',
      scento_json TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fragrance_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fragrance_id TEXT NOT NULL REFERENCES fragrances(id) ON DELETE CASCADE,
      external_id INTEGER NOT NULL,
      image_url TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'development_reference',
      license_status TEXT NOT NULL DEFAULT 'reference_only',
      is_dev_only INTEGER NOT NULL DEFAULT 1,
      attribution TEXT,
      is_primary INTEGER NOT NULL DEFAULT 1,
      UNIQUE (fragrance_id, image_url)
    );

    CREATE TABLE IF NOT EXISTS catalog_import_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT,
      source_files_json TEXT NOT NULL DEFAULT '[]',
      source_rows INTEGER NOT NULL DEFAULT 0,
      imported_fragrances INTEGER NOT NULL DEFAULT 0,
      updated_records INTEGER NOT NULL DEFAULT 0,
      skipped_rows INTEGER NOT NULL DEFAULT 0,
      duplicate_ids INTEGER NOT NULL DEFAULT 0,
      invalid_urls INTEGER NOT NULL DEFAULT 0,
      image_references INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'running',
      error_message TEXT
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS fragrances_fts USING fts5(
      fragrance_id UNINDEXED,
      name,
      brand_name,
      accords_text,
      notes_text,
      perfumers_text
    );

    CREATE INDEX IF NOT EXISTS idx_sq_fragrances_brand_name ON fragrances (brand_name COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_sq_fragrances_gender ON fragrances (gender COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_sq_fragrances_year ON fragrances (release_year);
    CREATE INDEX IF NOT EXISTS idx_sq_fragrances_rating ON fragrances (rating_value DESC, rating_count DESC);
    CREATE INDEX IF NOT EXISTS idx_sq_fragrances_rating_count ON fragrances (rating_count DESC);
    CREATE INDEX IF NOT EXISTS idx_sq_fragrances_name ON fragrances (name COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_sq_images_fragrance_id ON fragrance_images (fragrance_id);
    CREATE INDEX IF NOT EXISTS idx_sq_brands_count ON brands (fragrance_count DESC, name COLLATE NOCASE);
  `);
}

export async function importCatalogToSqlite(options = {}) {
  const dbPath = options.dbPath || DEFAULT_SQLITE_PATH;
  await fsPromises.mkdir(path.dirname(dbPath), { recursive: true });

  const { perfumesPath, cleanedPath } = await findCsvInputFiles(options.perfumes, options.cleaned);
  if (!perfumesPath) {
    throw new Error('Required fra_perfumes CSV file was not found.');
  }

  const mergedByExternalId = new Map();
  let sourceRows = 0;
  let skippedRows = 0;
  let duplicateIds = 0;
  let invalidUrls = 0;
  const sourceFiles = [];

  const filesToProcess = [{ filePath: perfumesPath, dataset: 'fra_perfumes' }];
  if (cleanedPath) {
    filesToProcess.push({ filePath: cleanedPath, dataset: 'fra_cleaned' });
  }

  for (const { filePath, dataset } of filesToProcess) {
    sourceFiles.push(path.basename(filePath));
    const buffer = await fsPromises.readFile(filePath);
    const parsed = parseCatalogBuffer(buffer);
    console.log(
      `[SQLite Import] Parsed ${path.basename(filePath)}: ${parsed.rows.length} rows (${parsed.format}, encoding: ${parsed.encoding})`
    );

    for (const rawRow of parsed.rows) {
      sourceRows += 1;
      const result = normalizeCatalogRow(rawRow, dataset);
      if (result.error) {
        skippedRows += 1;
        if (result.error === 'invalid_url') invalidUrls += 1;
        continue;
      }
      const rec = result.record;
      const existing = mergedByExternalId.get(rec.externalId);
      if (existing) {
        duplicateIds += 1;
        mergedByExternalId.set(rec.externalId, mergeFragranceRecords(existing, rec));
      } else {
        mergedByExternalId.set(rec.externalId, rec);
      }
    }
  }

  const db = new DatabaseSync(dbPath);
  initSqliteSchema(db);

  const insertRunStmt = db.prepare(
    `INSERT INTO catalog_import_runs (source_files_json, source_rows, skipped_rows, duplicate_ids, invalid_urls, status)
     VALUES (?, ?, ?, ?, ?, 'running')`
  );
  const runResult = insertRunStmt.run(
    JSON.stringify(sourceFiles),
    sourceRows,
    skippedRows,
    duplicateIds,
    invalidUrls
  );
  const runId = Number(runResult.lastInsertRowid);

  let importedFragrances = 0;
  let updatedRecords = 0;
  let imageReferences = 0;

  try {
    db.exec('BEGIN IMMEDIATE');

    const existingExternalIds = new Set(
      db
        .prepare('SELECT external_id FROM fragrances')
        .all()
        .map((row) => Number(row.external_id))
    );
    const upsertBrandStmt = db.prepare(`
      INSERT INTO brands (id, slug, name, country, updated_at)
      VALUES (?, ?, ?, ?, datetime('now'))
      ON CONFLICT (id) DO UPDATE SET
        name = COALESCE(NULLIF(excluded.name, ''), brands.name),
        country = COALESCE(excluded.country, brands.country),
        updated_at = datetime('now')
    `);

    const upsertFragranceStmt = db.prepare(`
      INSERT INTO fragrances (
        id, external_id, source_url, slug, name, brand_id, brand_name, country, gender,
        release_year, rating_value, rating_count,
        perfumers_json, main_accords_json, top_notes_json, middle_notes_json, base_notes_json, all_notes_json,
        perfumers_text, accords_text, notes_text, description, source_datasets_json, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT (external_id) DO UPDATE SET
        source_url = excluded.source_url,
        name = COALESCE(NULLIF(excluded.name, ''), fragrances.name),
        brand_id = COALESCE(excluded.brand_id, fragrances.brand_id),
        brand_name = COALESCE(NULLIF(excluded.brand_name, ''), fragrances.brand_name),
        country = COALESCE(excluded.country, fragrances.country),
        gender = COALESCE(NULLIF(excluded.gender, ''), fragrances.gender),
        release_year = COALESCE(excluded.release_year, fragrances.release_year),
        rating_value = COALESCE(excluded.rating_value, fragrances.rating_value),
        rating_count = MAX(fragrances.rating_count, excluded.rating_count),
        perfumers_json = excluded.perfumers_json,
        main_accords_json = excluded.main_accords_json,
        top_notes_json = excluded.top_notes_json,
        middle_notes_json = excluded.middle_notes_json,
        base_notes_json = excluded.base_notes_json,
        all_notes_json = excluded.all_notes_json,
        perfumers_text = excluded.perfumers_text,
        accords_text = excluded.accords_text,
        notes_text = excluded.notes_text,
        description = COALESCE(excluded.description, fragrances.description),
        source_datasets_json = excluded.source_datasets_json,
        updated_at = datetime('now')
    `);

    const upsertImageStmt = db.prepare(`
      INSERT INTO fragrance_images (
        fragrance_id, external_id, image_url, source_type, license_status, is_dev_only, attribution, is_primary
      )
      VALUES (?, ?, ?, 'development_reference', 'reference_only', 1, ?, 1)
      ON CONFLICT (fragrance_id, image_url) DO NOTHING
    `);

    const seenBrands = new Set();

    for (const r of mergedByExternalId.values()) {
      if (!seenBrands.has(r.brandId)) {
        seenBrands.add(r.brandId);
        upsertBrandStmt.run(r.brandId, r.brandId.replace(/^brand-/, ''), r.brandName, r.country || null);
      }

      if (existingExternalIds.has(r.externalId)) updatedRecords += 1;
      else importedFragrances += 1;

      upsertFragranceStmt.run(
        r.id,
        r.externalId,
        r.sourceUrl,
        r.slug,
        r.name,
        r.brandId,
        r.brandName,
        r.country,
        r.gender,
        r.releaseYear,
        r.ratingValue,
        r.ratingCount,
        JSON.stringify(r.perfumers),
        JSON.stringify(r.mainAccords),
        JSON.stringify(r.topNotes),
        JSON.stringify(r.middleNotes),
        JSON.stringify(r.baseNotes),
        JSON.stringify(r.allNotes),
        r.perfumers.join(' | '),
        r.mainAccords.join(' | '),
        r.allNotes.join(' | '),
        r.description,
        JSON.stringify(r.sourceDatasets)
      );

      if (r.imageUrl) {
        const imgRes = upsertImageStmt.run(
          r.id,
          r.externalId,
          r.imageUrl,
          'Fragrantica archive bottle reference (portfolio / reference-only)'
        );
        if (imgRes.changes > 0) imageReferences += 1;
      }
    }

    // Refresh brand counts and rebuild FTS5 full-text index cleanly
    db.exec(`
      UPDATE brands
      SET fragrance_count = (
        SELECT COUNT(*) FROM fragrances WHERE fragrances.brand_id = brands.id
      );

      DELETE FROM fragrances_fts;
      INSERT INTO fragrances_fts (fragrance_id, name, brand_name, accords_text, notes_text, perfumers_text)
      SELECT id, name, brand_name, accords_text, notes_text, perfumers_text FROM fragrances;
    `);

    const totalImagesRow = db.prepare('SELECT COUNT(*) AS cnt FROM fragrance_images').get();
    const totalFragrancesRow = db.prepare('SELECT COUNT(*) AS cnt FROM fragrances').get();

    db.prepare(`
      UPDATE catalog_import_runs
      SET completed_at = datetime('now'),
          imported_fragrances = ?,
          updated_records = ?,
          image_references = ?,
          status = 'completed'
      WHERE id = ?
    `).run(importedFragrances, updatedRecords, Number(totalImagesRow.cnt), runId);

    db.exec('COMMIT');
    try {
      db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      // checkpoint best-effort
    }

    const summary = {
      dbPath,
      sourceRows,
      uniqueRecordsPrepared: mergedByExternalId.size,
      importedFragrances,
      updatedRecords,
      skippedRows,
      duplicateIds,
      invalidUrls,
      imageReferences: Number(totalImagesRow.cnt),
      databaseTotalFragrances: Number(totalFragrancesRow.cnt),
    };

    console.log('\n=== FragranceLab Local SQLite Catalog Import Summary ===');
    console.log(`SQLite DB Path:         ${summary.dbPath}`);
    console.log(`Source rows:            ${summary.sourceRows}`);
    console.log(`Imported fragrances:    ${summary.importedFragrances}`);
    console.log(`Updated records:        ${summary.updatedRecords}`);
    console.log(`Skipped rows:           ${summary.skippedRows}`);
    console.log(`Duplicate IDs merged:   ${summary.duplicateIds}`);
    console.log(`Invalid URLs:           ${summary.invalidUrls}`);
    console.log(`Image references:       ${summary.imageReferences}`);
    console.log(`Total DB fragrances:    ${summary.databaseTotalFragrances}`);
    console.log('========================================================\n');

    return summary;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    db.prepare(
      `UPDATE catalog_import_runs SET completed_at = datetime('now'), status = 'failed', error_message = ? WHERE id = ?`
    ).run(err instanceof Error ? err.message : String(err), runId);
    throw err;
  } finally {
    db.close();
  }
}

export function isSqliteReady(dbPath = DEFAULT_SQLITE_PATH) {
  if (!fs.existsSync(dbPath)) return false;
  try {
    const db = new DatabaseSync(dbPath, { readOnly: true });
    db.exec('PRAGMA busy_timeout = 5000;');
    const row = db.prepare('SELECT COUNT(*) AS cnt FROM fragrances').get();
    db.close();
    return Number(row?.cnt || 0) > 0;
  } catch {
    return false;
  }
}
