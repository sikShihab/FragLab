import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';
import {
  mergeFragranceRecords,
  normalizeCatalogRow,
  normalizeImageUrl,
  parseCatalogBuffer,
} from './lib/csv-parser.mjs';
import { findCsvInputFiles, importCatalogToSqlite } from './lib/sqlite-catalog.mjs';

dotenv.config({ path: '.env.local' });
dotenv.config();

const { Pool } = pg;
const BATCH_SIZE = 500;

function parseCliArgs(argv) {
  const args = {
    perfumes: null,
    cleaned: null,
    imagesJson: null,
    allowDevImages: process.env.ALLOW_DEV_REFERENCE_IMAGES !== 'false',
    requireCleaned: true,
    forceSqlite: false,
  };
  for (const arg of argv) {
    if (arg.startsWith('--perfumes=')) args.perfumes = arg.slice('--perfumes='.length);
    else if (arg.startsWith('--cleaned=')) args.cleaned = arg.slice('--cleaned='.length);
    else if (arg.startsWith('--images-json=')) args.imagesJson = arg.slice('--images-json='.length);
    else if (arg === '--allow-dev-images') args.allowDevImages = true;
    else if (arg === '--optional-cleaned') args.requireCleaned = false;
    else if (arg === '--sqlite') args.forceSqlite = true;
  }
  return args;
}

async function upsertBatchSafe(client, records) {
  if (records.length === 0) return { inserted: 0, updated: 0, imagesUpserted: 0 };

  const brandMap = new Map();
  for (const r of records) {
    if (!brandMap.has(r.brandId)) {
      brandMap.set(r.brandId, {
        id: r.brandId,
        slug: r.brandId.replace(/^brand-/, ''),
        name: r.brandName,
        country: r.country || null,
      });
    }
  }
  const brands = Array.from(brandMap.values());

  await client.query(
    `INSERT INTO brands (id, slug, name, country)
     SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[])
     ON CONFLICT (id) DO UPDATE SET
       name = COALESCE(NULLIF(EXCLUDED.name, ''), brands.name),
       country = COALESCE(EXCLUDED.country, brands.country),
       updated_at = NOW()`,
    [
      brands.map((b) => b.id),
      brands.map((b) => b.slug),
      brands.map((b) => b.name),
      brands.map((b) => b.country),
    ]
  );

  const values = [];
  const placeholders = [];
  let idx = 1;
  for (const r of records) {
    const rowPlaceholders = [];
    for (let c = 0; c < 20; c += 1) {
      rowPlaceholders.push(`$${idx++}`);
    }
    placeholders.push(`(${rowPlaceholders.join(', ')})`);
    values.push(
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
      r.perfumers,
      r.mainAccords,
      r.topNotes,
      r.middleNotes,
      r.baseNotes,
      r.allNotes,
      r.description,
      r.sourceDatasets
    );
  }

  const res = await client.query(
    `INSERT INTO fragrances (
       id, external_id, source_url, slug, name, brand_id, brand_name, country, gender,
       release_year, rating_value, rating_count, perfumers, main_accords,
       top_notes, middle_notes, base_notes, all_notes, description, source_datasets
     ) VALUES ${placeholders.join(',\n')}
     ON CONFLICT (external_id) DO UPDATE SET
       source_url = EXCLUDED.source_url,
       name = COALESCE(NULLIF(EXCLUDED.name, ''), fragrances.name),
       brand_id = COALESCE(EXCLUDED.brand_id, fragrances.brand_id),
       brand_name = COALESCE(NULLIF(EXCLUDED.brand_name, ''), fragrances.brand_name),
       country = COALESCE(EXCLUDED.country, fragrances.country),
       gender = COALESCE(NULLIF(EXCLUDED.gender, ''), fragrances.gender),
       release_year = COALESCE(EXCLUDED.release_year, fragrances.release_year),
       rating_value = COALESCE(EXCLUDED.rating_value, fragrances.rating_value),
       rating_count = GREATEST(fragrances.rating_count, EXCLUDED.rating_count),
       perfumers = ARRAY(SELECT DISTINCT unnest(fragrances.perfumers || EXCLUDED.perfumers)),
       main_accords = ARRAY(SELECT DISTINCT unnest(fragrances.main_accords || EXCLUDED.main_accords)),
       top_notes = ARRAY(SELECT DISTINCT unnest(fragrances.top_notes || EXCLUDED.top_notes)),
       middle_notes = ARRAY(SELECT DISTINCT unnest(fragrances.middle_notes || EXCLUDED.middle_notes)),
       base_notes = ARRAY(SELECT DISTINCT unnest(fragrances.base_notes || EXCLUDED.base_notes)),
       all_notes = ARRAY(SELECT DISTINCT unnest(fragrances.all_notes || EXCLUDED.all_notes)),
       description = COALESCE(EXCLUDED.description, fragrances.description),
       source_datasets = ARRAY(SELECT DISTINCT unnest(fragrances.source_datasets || EXCLUDED.source_datasets)),
       updated_at = NOW()
     RETURNING (xmax = 0) AS inserted`,
    values
  );

  let inserted = 0;
  let updated = 0;
  for (const row of res.rows) {
    if (row.inserted) inserted += 1;
    else updated += 1;
  }

  const imageRecords = records.filter((r) => r.imageUrl);
  let imagesUpserted = 0;
  if (imageRecords.length > 0) {
    const imgValues = [];
    const imgPlaceholders = [];
    let imgIdx = 1;
    for (const r of imageRecords) {
      imgPlaceholders.push(
        `($${imgIdx++}, $${imgIdx++}, $${imgIdx++}, $${imgIdx++}, $${imgIdx++}, $${imgIdx++}, $${imgIdx++})`
      );
      imgValues.push(
        r.id,
        r.externalId,
        r.imageUrl,
        'development_reference',
        'reference_only',
        true,
        'Fragrantica archive bottle reference (portfolio / reference-only)'
      );
    }

    const imgRes = await client.query(
      `INSERT INTO fragrance_images (
         fragrance_id, external_id, image_url, source_type, license_status, is_dev_only, attribution
       ) VALUES ${imgPlaceholders.join(',\n')}
       ON CONFLICT (fragrance_id, image_url) DO UPDATE SET
         updated_at = NOW()
       RETURNING id`,
      imgValues
    );
    imagesUpserted = imgRes.rowCount || 0;
  }

  return { inserted, updated, imagesUpserted };
}

async function importAdminImagesJson(client, jsonPath) {
  const resolved = path.resolve(process.cwd(), jsonPath);
  const raw = await fs.readFile(resolved, 'utf8');
  const payload = JSON.parse(raw);
  const entries = Array.isArray(payload)
    ? payload
    : Object.entries(payload).map(([k, v]) => ({
        external_id: k,
        ...(typeof v === 'string' ? { image_url: v } : v),
      }));

  let count = 0;
  for (const entry of entries) {
    const externalId = Number.parseInt(String(entry.external_id || entry.id || ''), 10);
    const imageUrl = normalizeImageUrl(entry.image_url || entry.url);
    if (!Number.isSafeInteger(externalId) || !imageUrl) continue;

    const sourceType = entry.license_status === 'permitted' ? 'authorized_url' : 'admin_import';
    const licenseStatus = entry.license_status === 'permitted' ? 'permitted' : 'reference_only';
    const isDevOnly = licenseStatus !== 'permitted';

    const res = await client.query(
      `INSERT INTO fragrance_images (
         fragrance_id, external_id, image_url, source_type, license_status, is_dev_only, attribution
       )
       SELECT id, external_id, $2, $3, $4, $5, $6
       FROM fragrances
       WHERE external_id = $1
       ON CONFLICT (fragrance_id, image_url) DO UPDATE SET
         source_type = EXCLUDED.source_type,
         license_status = EXCLUDED.license_status,
         is_dev_only = EXCLUDED.is_dev_only,
         attribution = EXCLUDED.attribution,
         updated_at = NOW()`,
      [
        externalId,
        imageUrl,
        sourceType,
        licenseStatus,
        isDevOnly,
        entry.attribution ||
          (isDevOnly
            ? 'Admin reference import (development/reference-only)'
            : 'Authorized image reference'),
      ]
    );
    count += res.rowCount || 0;
  }
  return count;
}

export async function runImport(rawArgs = process.argv.slice(2)) {
  const args = parseCliArgs(rawArgs);
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl || args.forceSqlite) {
    return importCatalogToSqlite({
      perfumes: args.perfumes,
      cleaned: args.cleaned,
    });
  }

  const { perfumesPath, cleanedPath } = await findCsvInputFiles(args.perfumes, args.cleaned);
  if (!perfumesPath) {
    throw new Error(
      'Required file fra_perfumes.csv was not found in workspace root, ./data, ./public/data, or ./public/assets/aistudio.'
    );
  }
  if (!cleanedPath && args.requireCleaned) {
    throw new Error(
      'Required file fra_cleaned.csv was not found. Place fra_cleaned.csv or pass --optional-cleaned.'
    );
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
    const buffer = await fs.readFile(filePath);
    const parsed = parseCatalogBuffer(buffer);
    console.log(
      `Parsed ${path.basename(filePath)}: ${parsed.rows.length} rows (${parsed.format}, encoding: ${parsed.encoding})`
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

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl:
      databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
  });

  const client = await pool.connect();
  let runId = null;
  let importedFragrances = 0;
  let updatedRecords = 0;
  let imageReferences = 0;

  try {
    const runRes = await client.query(
      `INSERT INTO catalog_import_runs (source_files, source_rows, skipped_rows, duplicate_ids, invalid_urls, status)
       VALUES ($1, $2, $3, $4, $5, 'running')
       RETURNING id`,
      [sourceFiles, sourceRows, skippedRows, duplicateIds, invalidUrls]
    );
    runId = runRes.rows[0].id;

    const allRecords = Array.from(mergedByExternalId.values());
    await client.query('BEGIN');

    for (let i = 0; i < allRecords.length; i += BATCH_SIZE) {
      const batch = allRecords.slice(i, i + BATCH_SIZE);
      const { inserted, updated, imagesUpserted } = await upsertBatchSafe(client, batch);
      importedFragrances += inserted;
      updatedRecords += updated;
      imageReferences += imagesUpserted;
    }

    if (args.imagesJson) {
      imageReferences += await importAdminImagesJson(client, args.imagesJson);
    }

    await client.query(`
      UPDATE brands b
      SET fragrance_count = sub.cnt, updated_at = NOW()
      FROM (
        SELECT brand_id, COUNT(*)::int AS cnt
        FROM fragrances
        WHERE brand_id IS NOT NULL
        GROUP BY brand_id
      ) sub
      WHERE b.id = sub.brand_id
    `);

    await client.query(
      `UPDATE catalog_import_runs
       SET completed_at = NOW(),
           imported_fragrances = $2,
           updated_records = $3,
           image_references = $4,
           status = 'completed'
       WHERE id = $1`,
      [runId, importedFragrances, updatedRecords, imageReferences]
    );

    await client.query('COMMIT');

    const countRes = await client.query('SELECT COUNT(*)::int AS total FROM fragrances');
    const imgCountRes = await client.query('SELECT COUNT(*)::int AS total FROM fragrance_images');

    const summary = {
      sourceRows,
      uniqueRecordsPrepared: allRecords.length,
      importedFragrances,
      updatedRecords,
      skippedRows,
      duplicateIds,
      invalidUrls,
      imageReferences,
      databaseTotalFragrances: countRes.rows[0].total,
      databaseTotalImages: imgCountRes.rows[0].total,
    };

    console.log('\n=== FragranceLab Catalog Import Summary ===');
    console.log(`Source rows:            ${summary.sourceRows}`);
    console.log(`Imported fragrances:    ${summary.importedFragrances}`);
    console.log(`Updated records:        ${summary.updatedRecords}`);
    console.log(`Skipped rows:           ${summary.skippedRows}`);
    console.log(`Duplicate IDs merged:   ${summary.duplicateIds}`);
    console.log(`Invalid URLs:           ${summary.invalidUrls}`);
    console.log(`Image references:       ${summary.imageReferences}`);
    console.log(`Total DB fragrances:    ${summary.databaseTotalFragrances}`);
    console.log(`Total DB image refs:    ${summary.databaseTotalImages}`);
    console.log('===========================================\n');

    return summary;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (runId) {
      await client
        .query(
          `UPDATE catalog_import_runs SET completed_at = NOW(), status = 'failed', error_message = $2 WHERE id = $1`,
          [runId, err.message]
        )
        .catch(() => {});
    }
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  runImport().catch((err) => {
    console.error('Catalog import failed:', err.message);
    process.exit(1);
  });
}
