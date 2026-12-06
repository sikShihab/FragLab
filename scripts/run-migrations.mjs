import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: '.env.local' });
dotenv.config();

const { Pool } = pg;

export async function runMigrations() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      'Missing DATABASE_URL environment variable. Configure DATABASE_URL in .env.local or environment secrets before running migrations.'
    );
  }

  const migrationPath = path.resolve(process.cwd(), 'supabase/migrations/001_fragrancelab_schema.sql');
  const sql = await fs.readFile(migrationPath, 'utf8');

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1') ? false : { rejectUnauthorized: false },
  });

  try {
    await pool.query(sql);
    console.log('Applied migration: supabase/migrations/001_fragrancelab_schema.sql');
  } finally {
    await pool.end();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  runMigrations().catch((err) => {
    console.error('Migration failed:', err.message);
    process.exit(1);
  });
}
