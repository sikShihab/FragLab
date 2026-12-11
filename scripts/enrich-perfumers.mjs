import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DB_PATH = path.resolve(process.cwd(), 'data', 'fragrancelab.db');

export function extractPerfumersFromDescription(description) {
  if (!description || typeof description !== 'string') return [];
  const patterns = [
    /was created by\s+([^.;]+?)(?:\.|;|\s+Top notes?|\s+middle notes?|\s+base notes?|\s+This perfume|$)/i,
    /(?:The\s+)?noses?\s+behind\s+this\s+fragrance\s+(?:is|are)\s+([^.;]+?)(?:\.|;|\s+Top notes?|$)/i,
  ];
  for (const re of patterns) {
    const match = description.match(re);
    if (match && match[1]) {
      const cleaned = match[1]
        .replace(/\s+and\s+/gi, ', ')
        .split(',')
        .map((s) => s.replace(/\s+/g, ' ').trim())
        .filter(
          (s) =>
            s &&
            s.length >= 3 &&
            s.length <= 60 &&
            !/^(unknown|none|various|in-house|house)$/i.test(s) &&
            !/\bnotes?\b/i.test(s)
        );
      if (cleaned.length > 0) return Array.from(new Set(cleaned));
    }
  }
  return [];
}

function enrichSqliteDatabase() {
  if (!fs.existsSync(DB_PATH)) {
    console.log('SQLite catalog not found at', DB_PATH);
    return;
  }

  const db = new DatabaseSync(DB_PATH);
  const rows = db
    .prepare(
      `SELECT id, description, scento_json FROM fragrances WHERE perfumers_text = '' OR perfumers_json = '[]'`
    )
    .all();

  const updateStmt = db.prepare(
    `UPDATE fragrances
     SET perfumers_json = ?,
         perfumers_text = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  );

  let updated = 0;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const row of rows) {
      let perfumers = extractPerfumersFromDescription(row.description);
      if (perfumers.length === 0 && row.scento_json) {
        try {
          const parsed = JSON.parse(String(row.scento_json));
          const p = parsed?.detail?.perfumer;
          if (typeof p === 'string' && p.trim() && !/^(unknown|none)$/i.test(p.trim())) {
            perfumers = [p.trim()];
          }
        } catch {
          // ignore malformed scento json
        }
      }

      if (perfumers.length > 0) {
        updateStmt.run(JSON.stringify(perfumers), perfumers.join(' | '), String(row.id));
        updated += 1;
      }
    }

    if (updated > 0) {
      db.exec(`
        DELETE FROM fragrances_fts;
        INSERT INTO fragrances_fts (fragrance_id, name, brand_name, accords_text, notes_text, perfumers_text)
        SELECT id, name, brand_name, accords_text, notes_text, perfumers_text FROM fragrances;
      `);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.close();
  }

  console.log(`Enriched ${updated} fragrances with perfumer attributions.`);
}

enrichSqliteDatabase();
