import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';

const { Pool } = pg;

const SQLITE_DB_PATH = path.resolve(process.cwd(), 'data', 'fragrancelab.db');

export interface StoredUserProfile {
  id: string;
  email: string;
  username: string | null;
  displayName: string | null;
  bio: string | null;
  preferredClimate: string | null;
  favoriteFamilies: string[];
  avatarUrl: string | null;
  updatedAt: string;
}

export interface StoredUserFragranceEntry {
  id: string;
  userId: string;
  fragranceId: string;
  category: 'owned' | 'decant' | 'wishlist';
  format: 'Full Bottle' | 'Decant' | 'Sample';
  shelfName: string;
  batchCode: string | null;
  wearNotes: string | null;
  personalRating: number | null;
  wearCount: number;
  wearLog: string[];
  createdAt: string;
  updatedAt: string;
}

let pgPool: pg.Pool | null = null;
let pgInitialized = false;
let sqliteWriteDb: DatabaseSync | null = null;
let sqliteInitialized = false;

function getStorageBackend(): 'postgres' | 'sqlite' {
  if (process.env.DATABASE_URL) return 'postgres';
  return 'sqlite';
}

function getPgPool(): pg.Pool {
  if (!pgPool) {
    const conn = process.env.DATABASE_URL!;
    pgPool = new Pool({
      connectionString: conn,
      max: 6,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 8000,
      ssl:
        conn.includes('localhost') || conn.includes('127.0.0.1')
          ? false
          : { rejectUnauthorized: false },
    });
  }
  return pgPool;
}

function getSqliteWriteDb(): DatabaseSync {
  if (!sqliteWriteDb) {
    fs.mkdirSync(path.dirname(SQLITE_DB_PATH), { recursive: true });
    sqliteWriteDb = new DatabaseSync(SQLITE_DB_PATH);
    sqliteWriteDb.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
  }
  return sqliteWriteDb;
}

export async function ensureUserTables(): Promise<void> {
  const backend = getStorageBackend();
  if (backend === 'postgres') {
    if (pgInitialized) return;
    const pool = getPgPool();
    await pool.query(`
      CREATE TABLE IF NOT EXISTS fl_user_accounts (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS fl_user_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES fl_user_accounts(id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS fl_user_profiles (
        id TEXT PRIMARY KEY REFERENCES fl_user_accounts(id) ON DELETE CASCADE,
        username TEXT UNIQUE,
        display_name TEXT,
        bio TEXT,
        preferred_climate TEXT,
        favorite_families TEXT[] NOT NULL DEFAULT '{}',
        avatar_url TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS fl_user_fragrance_entries (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES fl_user_accounts(id) ON DELETE CASCADE,
        fragrance_id TEXT NOT NULL,
        category TEXT NOT NULL CHECK (category IN ('owned', 'decant', 'wishlist')),
        format TEXT NOT NULL DEFAULT 'Full Bottle'
          CHECK (format IN ('Full Bottle', 'Decant', 'Sample')),
        shelf_name TEXT NOT NULL DEFAULT 'Signature Tier',
        batch_code TEXT,
        wear_notes TEXT,
        personal_rating NUMERIC(3, 1),
        wear_count INTEGER NOT NULL DEFAULT 0,
        wear_log JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (user_id, fragrance_id, category)
      );

      CREATE INDEX IF NOT EXISTS idx_fl_user_entries_user ON fl_user_fragrance_entries (user_id, updated_at DESC);
    `);
    pgInitialized = true;
    return;
  }

  if (sqliteInitialized) return;
  const db = getSqliteWriteDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS fl_user_accounts (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fl_user_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES fl_user_accounts(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fl_user_profiles (
      id TEXT PRIMARY KEY REFERENCES fl_user_accounts(id) ON DELETE CASCADE,
      username TEXT UNIQUE,
      display_name TEXT,
      bio TEXT,
      preferred_climate TEXT,
      favorite_families_json TEXT NOT NULL DEFAULT '[]',
      avatar_url TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fl_user_fragrance_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES fl_user_accounts(id) ON DELETE CASCADE,
      fragrance_id TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('owned', 'decant', 'wishlist')),
      format TEXT NOT NULL DEFAULT 'Full Bottle'
        CHECK (format IN ('Full Bottle', 'Decant', 'Sample')),
      shelf_name TEXT NOT NULL DEFAULT 'Signature Tier',
      batch_code TEXT,
      wear_notes TEXT,
      personal_rating REAL,
      wear_count INTEGER NOT NULL DEFAULT 0,
      wear_log_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, fragrance_id, category)
    );

    CREATE INDEX IF NOT EXISTS idx_fl_sq_user_entries ON fl_user_fragrance_entries (user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_fl_sq_sessions_expires ON fl_user_sessions (expires_at);
  `);
  sqliteInitialized = true;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hexHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function parseJsonArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String);
  if (typeof val !== 'string' || !val) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export async function createAccount(params: {
  email: string;
  password: string;
  displayName?: string | null;
  username?: string | null;
}): Promise<{ userId: string; email: string }> {
  await ensureUserTables();
  const normalizedEmail = params.email.trim().toLowerCase();
  const userId = crypto.randomUUID();
  const pwHash = hashPassword(params.password);
  const displayName =
    params.displayName?.trim() || normalizedEmail.split('@')[0] || 'Collector';
  const username = params.username?.trim().toLowerCase() || null;

  if (getStorageBackend() === 'postgres') {
    const pool = getPgPool();
    await pool.query(
      `INSERT INTO fl_user_accounts (id, email, password_hash) VALUES ($1, $2, $3)`,
      [userId, normalizedEmail, pwHash]
    );
    await pool.query(
      `INSERT INTO fl_user_profiles (id, username, display_name) VALUES ($1, $2, $3)`,
      [userId, username, displayName]
    );
    return { userId, email: normalizedEmail };
  }

  const db = getSqliteWriteDb();
  db.prepare(
    `INSERT INTO fl_user_accounts (id, email, password_hash) VALUES (?, ?, ?)`
  ).run(userId, normalizedEmail, pwHash);
  db.prepare(
    `INSERT INTO fl_user_profiles (id, username, display_name) VALUES (?, ?, ?)`
  ).run(userId, username, displayName);
  return { userId, email: normalizedEmail };
}

export async function findAccountByEmail(
  email: string
): Promise<{ id: string; email: string; passwordHash: string } | null> {
  await ensureUserTables();
  const normalized = email.trim().toLowerCase();
  if (getStorageBackend() === 'postgres') {
    const res = await getPgPool().query<{ id: string; email: string; password_hash: string }>(
      `SELECT id, email, password_hash FROM fl_user_accounts WHERE email = $1 LIMIT 1`,
      [normalized]
    );
    const row = res.rows[0];
    return row ? { id: row.id, email: row.email, passwordHash: row.password_hash } : null;
  }

  const row = getSqliteWriteDb()
    .prepare(`SELECT id, email, password_hash FROM fl_user_accounts WHERE email = ? LIMIT 1`)
    .get(normalized) as { id: string; email: string; password_hash: string } | undefined;
  return row ? { id: row.id, email: row.email, passwordHash: row.password_hash } : null;
}

export async function updateAccountPassword(userId: string, newPassword: string): Promise<void> {
  await ensureUserTables();
  const pwHash = hashPassword(newPassword);
  if (getStorageBackend() === 'postgres') {
    await getPgPool().query(
      `UPDATE fl_user_accounts SET password_hash = $1 WHERE id = $2`,
      [pwHash, userId]
    );
    return;
  }
  getSqliteWriteDb()
    .prepare(`UPDATE fl_user_accounts SET password_hash = ? WHERE id = ?`)
    .run(pwHash, userId);
}

export async function createSession(userId: string): Promise<string> {
  await ensureUserTables();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  if (getStorageBackend() === 'postgres') {
    await getPgPool().query(
      `INSERT INTO fl_user_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`,
      [tokenHash, userId, expiresAt]
    );
    return rawToken;
  }

  getSqliteWriteDb()
    .prepare(`INSERT INTO fl_user_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`)
    .run(tokenHash, userId, expiresAt);
  return rawToken;
}

export async function resolveSession(
  rawToken: string | null | undefined
): Promise<{ userId: string; email: string } | null> {
  if (!rawToken || rawToken.length < 32) return null;
  await ensureUserTables();
  const tokenHash = hashSessionToken(rawToken);
  const nowIso = new Date().toISOString();

  if (getStorageBackend() === 'postgres') {
    const res = await getPgPool().query<{ user_id: string; email: string; expires_at: string }>(
      `SELECT s.user_id, a.email, s.expires_at
       FROM fl_user_sessions s
       JOIN fl_user_accounts a ON a.id = s.user_id
       WHERE s.token_hash = $1
       LIMIT 1`,
      [tokenHash]
    );
    const row = res.rows[0];
    if (!row) return null;
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await getPgPool().query(`DELETE FROM fl_user_sessions WHERE token_hash = $1`, [tokenHash]);
      return null;
    }
    return { userId: row.user_id, email: row.email };
  }

  const db = getSqliteWriteDb();
  const row = db
    .prepare(
      `SELECT s.user_id, a.email, s.expires_at
       FROM fl_user_sessions s
       JOIN fl_user_accounts a ON a.id = s.user_id
       WHERE s.token_hash = ?
       LIMIT 1`
    )
    .get(tokenHash) as { user_id: string; email: string; expires_at: string } | undefined;

  if (!row) return null;
  if (row.expires_at <= nowIso) {
    db.prepare(`DELETE FROM fl_user_sessions WHERE token_hash = ?`).run(tokenHash);
    return null;
  }
  return { userId: row.user_id, email: row.email };
}

export async function deleteSession(rawToken: string | null | undefined): Promise<void> {
  if (!rawToken) return;
  await ensureUserTables();
  const tokenHash = hashSessionToken(rawToken);
  if (getStorageBackend() === 'postgres') {
    await getPgPool().query(`DELETE FROM fl_user_sessions WHERE token_hash = $1`, [tokenHash]);
    return;
  }
  getSqliteWriteDb().prepare(`DELETE FROM fl_user_sessions WHERE token_hash = ?`).run(tokenHash);
}

export async function getUserProfile(userId: string): Promise<StoredUserProfile | null> {
  await ensureUserTables();
  if (getStorageBackend() === 'postgres') {
    const res = await getPgPool().query<Record<string, unknown>>(
      `SELECT p.id, a.email, p.username, p.display_name, p.bio, p.preferred_climate,
              p.favorite_families, p.avatar_url, p.updated_at
       FROM fl_user_profiles p
       JOIN fl_user_accounts a ON a.id = p.id
       WHERE p.id = $1
       LIMIT 1`,
      [userId]
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      id: String(row.id),
      email: String(row.email),
      username: row.username ? String(row.username) : null,
      displayName: row.display_name ? String(row.display_name) : null,
      bio: row.bio ? String(row.bio) : null,
      preferredClimate: row.preferred_climate ? String(row.preferred_climate) : null,
      favoriteFamilies: Array.isArray(row.favorite_families) ? row.favorite_families.map(String) : [],
      avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      updatedAt: new Date(String(row.updated_at)).toISOString(),
    };
  }

  const row = getSqliteWriteDb()
    .prepare(
      `SELECT p.id, a.email, p.username, p.display_name, p.bio, p.preferred_climate,
              p.favorite_families_json, p.avatar_url, p.updated_at
       FROM fl_user_profiles p
       JOIN fl_user_accounts a ON a.id = p.id
       WHERE p.id = ?
       LIMIT 1`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    username: row.username ? String(row.username) : null,
    displayName: row.display_name ? String(row.display_name) : null,
    bio: row.bio ? String(row.bio) : null,
    preferredClimate: row.preferred_climate ? String(row.preferred_climate) : null,
    favoriteFamilies: parseJsonArray(row.favorite_families_json),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    updatedAt: String(row.updated_at),
  };
}

export async function upsertUserProfile(
  userId: string,
  patch: {
    username?: string | null;
    displayName?: string | null;
    bio?: string | null;
    preferredClimate?: string | null;
    favoriteFamilies?: string[];
    avatarUrl?: string | null;
  }
): Promise<StoredUserProfile | null> {
  await ensureUserTables();
  const existing = await getUserProfile(userId);
  if (!existing) return null;

  const username = patch.username !== undefined ? patch.username : existing.username;
  const displayName = patch.displayName !== undefined ? patch.displayName : existing.displayName;
  const bio = patch.bio !== undefined ? patch.bio : existing.bio;
  const preferredClimate =
    patch.preferredClimate !== undefined ? patch.preferredClimate : existing.preferredClimate;
  const favoriteFamilies =
    patch.favoriteFamilies !== undefined ? patch.favoriteFamilies : existing.favoriteFamilies;
  const avatarUrl = patch.avatarUrl !== undefined ? patch.avatarUrl : existing.avatarUrl;

  if (getStorageBackend() === 'postgres') {
    await getPgPool().query(
      `UPDATE fl_user_profiles
       SET username = $1,
           display_name = $2,
           bio = $3,
           preferred_climate = $4,
           favorite_families = $5::text[],
           avatar_url = $6,
           updated_at = NOW()
       WHERE id = $7`,
      [username, displayName, bio, preferredClimate, favoriteFamilies, avatarUrl, userId]
    );
    return getUserProfile(userId);
  }

  getSqliteWriteDb()
    .prepare(
      `UPDATE fl_user_profiles
       SET username = ?,
           display_name = ?,
           bio = ?,
           preferred_climate = ?,
           favorite_families_json = ?,
           avatar_url = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      username,
      displayName,
      bio,
      preferredClimate,
      JSON.stringify(favoriteFamilies),
      avatarUrl,
      userId
    );
  return getUserProfile(userId);
}

export async function listUserEntries(userId: string): Promise<StoredUserFragranceEntry[]> {
  await ensureUserTables();
  if (getStorageBackend() === 'postgres') {
    const res = await getPgPool().query<Record<string, unknown>>(
      `SELECT id, user_id, fragrance_id, category, format, shelf_name, batch_code, wear_notes,
              personal_rating, wear_count, wear_log, created_at, updated_at
       FROM fl_user_fragrance_entries
       WHERE user_id = $1
       ORDER BY updated_at DESC`,
      [userId]
    );
    return res.rows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      fragranceId: String(row.fragrance_id),
      category: row.category as StoredUserFragranceEntry['category'],
      format: (row.format as StoredUserFragranceEntry['format']) || 'Full Bottle',
      shelfName: String(row.shelf_name || 'Signature Tier'),
      batchCode: row.batch_code ? String(row.batch_code) : null,
      wearNotes: row.wear_notes ? String(row.wear_notes) : null,
      personalRating:
        row.personal_rating !== null && row.personal_rating !== undefined
          ? Number(row.personal_rating)
          : null,
      wearCount: Number(row.wear_count || 0),
      wearLog: Array.isArray(row.wear_log) ? row.wear_log.map(String) : [],
      createdAt: new Date(String(row.created_at)).toISOString(),
      updatedAt: new Date(String(row.updated_at)).toISOString(),
    }));
  }

  const rows = getSqliteWriteDb()
    .prepare(
      `SELECT id, user_id, fragrance_id, category, format, shelf_name, batch_code, wear_notes,
              personal_rating, wear_count, wear_log_json, created_at, updated_at
       FROM fl_user_fragrance_entries
       WHERE user_id = ?
       ORDER BY updated_at DESC`
    )
    .all(userId) as Record<string, unknown>[];

  return rows.map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    fragranceId: String(row.fragrance_id),
    category: row.category as StoredUserFragranceEntry['category'],
    format: (row.format as StoredUserFragranceEntry['format']) || 'Full Bottle',
    shelfName: String(row.shelf_name || 'Signature Tier'),
    batchCode: row.batch_code ? String(row.batch_code) : null,
    wearNotes: row.wear_notes ? String(row.wear_notes) : null,
    personalRating:
      row.personal_rating !== null && row.personal_rating !== undefined
        ? Number(row.personal_rating)
        : null,
    wearCount: Number(row.wear_count || 0),
    wearLog: parseJsonArray(row.wear_log_json),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));
}

export async function upsertUserEntry(
  userId: string,
  entry: {
    fragranceId: string;
    category: 'owned' | 'decant' | 'wishlist';
    format: 'Full Bottle' | 'Decant' | 'Sample';
    shelfName: string;
    batchCode: string | null;
    wearNotes: string | null;
    personalRating: number | null;
    wearCount: number;
    wearLog: string[];
    createdAt?: string;
  }
): Promise<void> {
  await ensureUserTables();
  const id = crypto.randomUUID();
  const createdAt = entry.createdAt || new Date().toISOString();

  if (getStorageBackend() === 'postgres') {
    await getPgPool().query(
      `INSERT INTO fl_user_fragrance_entries (
         id, user_id, fragrance_id, category, format, shelf_name, batch_code, wear_notes,
         personal_rating, wear_count, wear_log, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, NOW())
       ON CONFLICT (user_id, fragrance_id, category) DO UPDATE SET
         format = EXCLUDED.format,
         shelf_name = EXCLUDED.shelf_name,
         batch_code = EXCLUDED.batch_code,
         wear_notes = EXCLUDED.wear_notes,
         personal_rating = EXCLUDED.personal_rating,
         wear_count = EXCLUDED.wear_count,
         wear_log = EXCLUDED.wear_log,
         updated_at = NOW()`,
      [
        id,
        userId,
        entry.fragranceId,
        entry.category,
        entry.format,
        entry.shelfName,
        entry.batchCode,
        entry.wearNotes,
        entry.personalRating,
        entry.wearCount,
        JSON.stringify(entry.wearLog),
        createdAt,
      ]
    );
    return;
  }

  getSqliteWriteDb()
    .prepare(
      `INSERT INTO fl_user_fragrance_entries (
         id, user_id, fragrance_id, category, format, shelf_name, batch_code, wear_notes,
         personal_rating, wear_count, wear_log_json, created_at, updated_at
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT (user_id, fragrance_id, category) DO UPDATE SET
         format = excluded.format,
         shelf_name = excluded.shelf_name,
         batch_code = excluded.batch_code,
         wear_notes = excluded.wear_notes,
         personal_rating = excluded.personal_rating,
         wear_count = excluded.wear_count,
         wear_log_json = excluded.wear_log_json,
         updated_at = datetime('now')`
    )
    .run(
      id,
      userId,
      entry.fragranceId,
      entry.category,
      entry.format,
      entry.shelfName,
      entry.batchCode,
      entry.wearNotes,
      entry.personalRating,
      entry.wearCount,
      JSON.stringify(entry.wearLog),
      createdAt
    );
}

export async function deleteUserEntry(
  userId: string,
  fragranceId: string,
  category?: 'owned' | 'decant' | 'wishlist'
): Promise<void> {
  await ensureUserTables();
  if (getStorageBackend() === 'postgres') {
    if (category) {
      await getPgPool().query(
        `DELETE FROM fl_user_fragrance_entries
         WHERE user_id = $1 AND fragrance_id = $2 AND category = $3`,
        [userId, fragranceId, category]
      );
    } else {
      await getPgPool().query(
        `DELETE FROM fl_user_fragrance_entries
         WHERE user_id = $1 AND fragrance_id = $2`,
        [userId, fragranceId]
      );
    }
    return;
  }

  const db = getSqliteWriteDb();
  if (category) {
    db.prepare(
      `DELETE FROM fl_user_fragrance_entries WHERE user_id = ? AND fragrance_id = ? AND category = ?`
    ).run(userId, fragranceId, category);
  } else {
    db.prepare(
      `DELETE FROM fl_user_fragrance_entries WHERE user_id = ? AND fragrance_id = ?`
    ).run(userId, fragranceId);
  }
}
