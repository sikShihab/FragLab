import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type pg from 'pg';
import { createConfiguredPool, withPgRetry } from './pg-retry.js';

const SQLITE_DB_PATH = path.resolve(process.cwd(), 'data', 'fragrancelab.db');

export class UnverifiedAccountConflictError extends Error {
  constructor(
    message = 'An unverified account already exists for this email. Sign in with your password instead.'
  ) {
    super(message);
    this.name = 'UnverifiedAccountConflictError';
  }
}

export interface StoredUserProfile {
  id: string;
  email: string;
  phone: string | null;
  username: string | null;
  displayName: string | null;
  bio: string | null;
  preferredClimate: string | null;
  favoriteFamilies: string[];
  avatarUrl: string | null;
  updatedAt: string;
}

export function normalizePhoneNumber(raw: string | null | undefined): string | null {
  const str = String(raw || '').trim();
  if (!str) return null;
  const hasPlus = str.startsWith('+');
  const digits = str.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return hasPlus ? `+${digits}` : `+${digits}`;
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
    pgPool = createConfiguredPool(process.env.DATABASE_URL!, 6, 'user-store');
  }
  return pgPool;
}

async function pgQuery<R extends pg.QueryResultRow = pg.QueryResultRow>(
  sql: string,
  values?: unknown[],
  label = 'user-query'
): Promise<pg.QueryResult<R>> {
  return withPgRetry(() => getPgPool().query<R>(sql, values), { label });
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
    await pgQuery(`
      CREATE TABLE IF NOT EXISTS fl_user_accounts (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        phone TEXT UNIQUE,
        password_hash TEXT NOT NULL,
        auth_provider TEXT NOT NULL DEFAULT 'password',
        google_sub TEXT,
        email_verified BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      ALTER TABLE fl_user_accounts ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'password';
      ALTER TABLE fl_user_accounts ADD COLUMN IF NOT EXISTS google_sub TEXT;
      ALTER TABLE fl_user_accounts ADD COLUMN IF NOT EXISTS phone TEXT;
      ALTER TABLE fl_user_accounts ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
      UPDATE fl_user_accounts SET email_verified = TRUE WHERE auth_provider = 'google' AND email_verified = FALSE;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_fl_user_accounts_phone ON fl_user_accounts (phone) WHERE phone IS NOT NULL;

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

      WITH ranked_usernames AS (
        SELECT
          id,
          LOWER(TRIM(username)) AS normalized_username,
          ROW_NUMBER() OVER (
            PARTITION BY LOWER(TRIM(username))
            ORDER BY updated_at ASC, id ASC
          ) AS rn
        FROM fl_user_profiles
        WHERE username IS NOT NULL AND TRIM(username) <> ''
      )
      UPDATE fl_user_profiles p
      SET username = CASE
        WHEN r.rn = 1 THEN r.normalized_username
        ELSE LEFT(r.normalized_username, 27) || '_' || SUBSTR(REPLACE(p.id, '-', ''), 1, 4)
      END
      FROM ranked_usernames r
      WHERE p.id = r.id
        AND p.username IS DISTINCT FROM CASE
          WHEN r.rn = 1 THEN r.normalized_username
          ELSE LEFT(r.normalized_username, 27) || '_' || SUBSTR(REPLACE(p.id, '-', ''), 1, 4)
        END;

      CREATE UNIQUE INDEX IF NOT EXISTS uidx_fl_user_profiles_username_lower
        ON fl_user_profiles (LOWER(username))
        WHERE username IS NOT NULL;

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

      CREATE TABLE IF NOT EXISTS fl_contact_messages (
        id TEXT PRIMARY KEY,
        sender_name TEXT NOT NULL,
        sender_email TEXT NOT NULL,
        topic TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS fl_entity_media_cache (
        entity_type TEXT NOT NULL CHECK (entity_type IN ('perfumer', 'house')),
        entity_key TEXT NOT NULL,
        display_name TEXT NOT NULL,
        image_url TEXT,
        source_label TEXT,
        expires_at TIMESTAMPTZ NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (entity_type, entity_key)
      );
    `, undefined, 'user-init');
    pgInitialized = true;
    return;
  }

  if (sqliteInitialized) return;
  const db = getSqliteWriteDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS fl_user_accounts (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      phone TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      auth_provider TEXT NOT NULL DEFAULT 'password',
      google_sub TEXT,
      email_verified INTEGER NOT NULL DEFAULT 0,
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

    CREATE TABLE IF NOT EXISTS fl_contact_messages (
      id TEXT PRIMARY KEY,
      sender_name TEXT NOT NULL,
      sender_email TEXT NOT NULL,
      topic TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fl_entity_media_cache (
      entity_type TEXT NOT NULL CHECK (entity_type IN ('perfumer', 'house')),
      entity_key TEXT NOT NULL,
      display_name TEXT NOT NULL,
      image_url TEXT,
      source_label TEXT,
      expires_at TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (entity_type, entity_key)
    );
  `);
  const existingCols = (
    db.prepare(`PRAGMA table_info(fl_user_accounts)`).all() as Array<{ name: string }>
  ).map((c) => c.name);
  if (!existingCols.includes('auth_provider')) {
    db.exec(`ALTER TABLE fl_user_accounts ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'password'`);
  }
  if (!existingCols.includes('google_sub')) {
    db.exec(`ALTER TABLE fl_user_accounts ADD COLUMN google_sub TEXT`);
  }
  if (!existingCols.includes('phone')) {
    db.exec(`ALTER TABLE fl_user_accounts ADD COLUMN phone TEXT`);
  }
  if (!existingCols.includes('email_verified')) {
    db.exec(`ALTER TABLE fl_user_accounts ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0`);
    db.exec(`UPDATE fl_user_accounts SET email_verified = 1 WHERE auth_provider = 'google'`);
  }
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_fl_sq_accounts_phone ON fl_user_accounts (phone) WHERE phone IS NOT NULL`);

  // Normalize and deduplicate any existing case-variant usernames before adding case-insensitive unique index
  const existingProfiles = db
    .prepare(
      `SELECT id, username FROM fl_user_profiles WHERE username IS NOT NULL AND TRIM(username) <> '' ORDER BY updated_at ASC, id ASC`
    )
    .all() as Array<{ id: string; username: string }>;
  const seenUsernames = new Set<string>();
  const updateUsernameStmt = db.prepare(`UPDATE fl_user_profiles SET username = ? WHERE id = ?`);
  for (const row of existingProfiles) {
    const clean = row.username.trim().toLowerCase();
    let target = clean;
    if (seenUsernames.has(clean)) {
      const suffix = row.id.replace(/[^a-z0-9]/gi, '').slice(0, 4).toLowerCase() || 'dup';
      target = `${clean.slice(0, 27)}_${suffix}`;
    }
    seenUsernames.add(target);
    if (target !== row.username) {
      updateUsernameStmt.run(target, row.id);
    }
  }
  db.exec(
    `CREATE UNIQUE INDEX IF NOT EXISTS uidx_fl_sq_user_profiles_username_lower ON fl_user_profiles (LOWER(username)) WHERE username IS NOT NULL`
  );
  sqliteInitialized = true;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || storedHash.startsWith('!oauth:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash || salt.length !== 32 || hexHash.length !== 128) return false;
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
  phone?: string | null;
  password: string;
  displayName?: string | null;
  username?: string | null;
}): Promise<{ userId: string; email: string; phone: string | null }> {
  await ensureUserTables();
  const normalizedEmail = params.email.trim().toLowerCase();
  const normalizedPhone = normalizePhoneNumber(params.phone);
  const userId = crypto.randomUUID();
  const pwHash = hashPassword(params.password);
  const fallbackName = normalizedPhone || normalizedEmail.split('@')[0] || 'Member';
  const displayName = params.displayName?.trim() || fallbackName;
  const username = params.username?.trim().toLowerCase() || null;

  if (getStorageBackend() === 'postgres') {
    await pgQuery(
      `INSERT INTO fl_user_accounts (id, email, phone, password_hash, auth_provider, email_verified)
       VALUES ($1, $2, $3, $4, 'password', FALSE)`,
      [userId, normalizedEmail, normalizedPhone, pwHash],
      'create-account'
    );
    await pgQuery(
      `INSERT INTO fl_user_profiles (id, username, display_name) VALUES ($1, $2, $3)`,
      [userId, username, displayName],
      'create-profile'
    );
    return { userId, email: normalizedEmail, phone: normalizedPhone };
  }

  const db = getSqliteWriteDb();
  db.prepare(
    `INSERT INTO fl_user_accounts (id, email, phone, password_hash, auth_provider, email_verified)
     VALUES (?, ?, ?, ?, 'password', 0)`
  ).run(userId, normalizedEmail, normalizedPhone, pwHash);
  db.prepare(
    `INSERT INTO fl_user_profiles (id, username, display_name) VALUES (?, ?, ?)`
  ).run(userId, username, displayName);
  return { userId, email: normalizedEmail, phone: normalizedPhone };
}

export async function upsertGoogleAccount(params: {
  email: string;
  googleSub: string;
  displayName?: string | null;
  avatarUrl?: string | null;
}): Promise<{ userId: string; email: string; created: boolean }> {
  await ensureUserTables();
  const normalizedEmail = params.email.trim().toLowerCase();
  const googleSub = params.googleSub.trim();
  const fallbackName = params.displayName?.trim() || normalizedEmail.split('@')[0] || 'Collector';
  const avatarUrl = params.avatarUrl?.trim() || null;

  if (getStorageBackend() === 'postgres') {
    const bySubRes = await pgQuery<{
      id: string;
      email: string;
      google_sub: string | null;
      email_verified: boolean;
    }>(
      `SELECT id, email, google_sub, email_verified
       FROM fl_user_accounts
       WHERE google_sub = $1
       LIMIT 1`,
      [googleSub],
      'google-lookup-sub'
    );
    const byEmailRes =
      bySubRes.rows.length > 0
        ? null
        : await pgQuery<{
            id: string;
            email: string;
            google_sub: string | null;
            email_verified: boolean;
          }>(
            `SELECT id, email, google_sub, email_verified
             FROM fl_user_accounts
             WHERE email = $1
             LIMIT 1`,
            [normalizedEmail],
            'google-lookup-email'
          );

    const existing = bySubRes.rows[0] || byEmailRes?.rows[0];
    if (existing) {
      if (!existing.google_sub && !existing.email_verified) {
        throw new UnverifiedAccountConflictError();
      }
      if (!existing.google_sub || !existing.email_verified) {
        await pgQuery(
          `UPDATE fl_user_accounts SET google_sub = $1, email_verified = TRUE WHERE id = $2`,
          [googleSub, existing.id],
          'google-link'
        );
      }
      await pgQuery(
        `UPDATE fl_user_profiles
         SET display_name = COALESCE(NULLIF(display_name, ''), $1),
             avatar_url = COALESCE(avatar_url, $2),
             updated_at = NOW()
         WHERE id = $3`,
        [fallbackName, avatarUrl, existing.id],
        'google-profile-enrich'
      );
      return { userId: existing.id, email: existing.email, created: false };
    }

    const userId = crypto.randomUUID();
    const unguessableHash = `!oauth:${crypto.randomBytes(24).toString('hex')}`;
    await pgQuery(
      `INSERT INTO fl_user_accounts (id, email, password_hash, auth_provider, google_sub, email_verified)
       VALUES ($1, $2, $3, 'google', $4, TRUE)`,
      [userId, normalizedEmail, unguessableHash, googleSub],
      'google-create-account'
    );
    await pgQuery(
      `INSERT INTO fl_user_profiles (id, display_name, avatar_url) VALUES ($1, $2, $3)`,
      [userId, fallbackName, avatarUrl],
      'google-create-profile'
    );
    return { userId, email: normalizedEmail, created: true };
  }

  const db = getSqliteWriteDb();
  const bySub = db
    .prepare(
      `SELECT id, email, google_sub, email_verified FROM fl_user_accounts WHERE google_sub = ? LIMIT 1`
    )
    .get(googleSub) as
    | { id: string; email: string; google_sub: string | null; email_verified: number }
    | undefined;

  const existing =
    bySub ||
    (db
      .prepare(
        `SELECT id, email, google_sub, email_verified FROM fl_user_accounts WHERE email = ? LIMIT 1`
      )
      .get(normalizedEmail) as
      | { id: string; email: string; google_sub: string | null; email_verified: number }
      | undefined);

  if (existing) {
    if (!existing.google_sub && !existing.email_verified) {
      throw new UnverifiedAccountConflictError();
    }
    if (!existing.google_sub || !existing.email_verified) {
      db.prepare(`UPDATE fl_user_accounts SET google_sub = ?, email_verified = 1 WHERE id = ?`).run(
        googleSub,
        existing.id
      );
    }
    db.prepare(
      `UPDATE fl_user_profiles
       SET display_name = COALESCE(NULLIF(display_name, ''), ?),
           avatar_url = COALESCE(avatar_url, ?),
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(fallbackName, avatarUrl, existing.id);
    return { userId: existing.id, email: existing.email, created: false };
  }

  const userId = crypto.randomUUID();
  const unguessableHash = `!oauth:${crypto.randomBytes(24).toString('hex')}`;
  db.prepare(
    `INSERT INTO fl_user_accounts (id, email, password_hash, auth_provider, google_sub, email_verified)
     VALUES (?, ?, ?, 'google', ?, 1)`
  ).run(userId, normalizedEmail, unguessableHash, googleSub);
  db.prepare(
    `INSERT INTO fl_user_profiles (id, display_name, avatar_url) VALUES (?, ?, ?)`
  ).run(userId, fallbackName, avatarUrl);
  return { userId, email: normalizedEmail, created: true };
}

export async function findAccountByEmail(
  email: string
): Promise<{ id: string; email: string; phone: string | null; passwordHash: string } | null> {
  await ensureUserTables();
  const normalized = email.trim().toLowerCase();
  if (getStorageBackend() === 'postgres') {
    const res = await pgQuery<{ id: string; email: string; phone: string | null; password_hash: string }>(
      `SELECT id, email, phone, password_hash FROM fl_user_accounts WHERE email = $1 LIMIT 1`,
      [normalized],
      'find-account'
    );
    const row = res.rows[0];
    return row
      ? { id: row.id, email: row.email, phone: row.phone ?? null, passwordHash: row.password_hash }
      : null;
  }

  const row = getSqliteWriteDb()
    .prepare(`SELECT id, email, phone, password_hash FROM fl_user_accounts WHERE email = ? LIMIT 1`)
    .get(normalized) as { id: string; email: string; phone: string | null; password_hash: string } | undefined;
  return row
    ? { id: row.id, email: row.email, phone: row.phone ?? null, passwordHash: row.password_hash }
    : null;
}

export async function findAccountByPhone(
  phone: string
): Promise<{ id: string; email: string; phone: string | null; passwordHash: string } | null> {
  await ensureUserTables();
  const normalized = normalizePhoneNumber(phone);
  if (!normalized) return null;
  const digits = normalized.replace(/\D/g, '');
  if (getStorageBackend() === 'postgres') {
    const res = await pgQuery<{ id: string; email: string; phone: string | null; password_hash: string }>(
      `SELECT id, email, phone, password_hash
       FROM fl_user_accounts
       WHERE phone = $1 OR regexp_replace(coalesce(phone, ''), '\D', '', 'g') = $2
       LIMIT 1`,
      [normalized, digits],
      'find-account-phone'
    );
    const row = res.rows[0];
    return row
      ? { id: row.id, email: row.email, phone: row.phone ?? null, passwordHash: row.password_hash }
      : null;
  }

  const row = getSqliteWriteDb()
    .prepare(
      `SELECT id, email, phone, password_hash FROM fl_user_accounts WHERE phone = ? OR replace(phone, '+', '') = ? LIMIT 1`
    )
    .get(normalized, digits) as
    | { id: string; email: string; phone: string | null; password_hash: string }
    | undefined;
  return row
    ? { id: row.id, email: row.email, phone: row.phone ?? null, passwordHash: row.password_hash }
    : null;
}

export async function findAccountByIdentifier(
  identifier: string
): Promise<{ id: string; email: string; phone: string | null; passwordHash: string } | null> {
  const trimmed = identifier.trim();
  if (!trimmed) return null;
  if (trimmed.includes('@')) {
    return findAccountByEmail(trimmed);
  }
  return findAccountByPhone(trimmed);
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await ensureUserTables();
  if (getStorageBackend() === 'postgres') {
    await pgQuery(`DELETE FROM fl_user_sessions WHERE user_id = $1`, [userId], 'revoke-user-sessions');
    return;
  }
  getSqliteWriteDb().prepare(`DELETE FROM fl_user_sessions WHERE user_id = ?`).run(userId);
}

export async function updateAccountPassword(userId: string, newPassword: string): Promise<void> {
  await ensureUserTables();
  const pwHash = hashPassword(newPassword);
  if (getStorageBackend() === 'postgres') {
    await pgQuery(
      `UPDATE fl_user_accounts SET password_hash = $1 WHERE id = $2`,
      [pwHash, userId],
      'update-password'
    );
    await revokeAllUserSessions(userId);
    return;
  }
  getSqliteWriteDb()
    .prepare(`UPDATE fl_user_accounts SET password_hash = ? WHERE id = ?`)
    .run(pwHash, userId);
  await revokeAllUserSessions(userId);
}

export async function createSession(userId: string): Promise<string> {
  await ensureUserTables();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  if (getStorageBackend() === 'postgres') {
    await pgQuery(
      `INSERT INTO fl_user_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`,
      [tokenHash, userId, expiresAt],
      'create-session'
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
): Promise<{ userId: string; email: string; phone: string | null } | null> {
  if (!rawToken || rawToken.length < 32) return null;
  await ensureUserTables();
  const tokenHash = hashSessionToken(rawToken);
  const nowIso = new Date().toISOString();

  if (getStorageBackend() === 'postgres') {
    const res = await pgQuery<{
      user_id: string;
      email: string;
      phone: string | null;
      expires_at: string;
    }>(
      `SELECT s.user_id, a.email, a.phone, s.expires_at
       FROM fl_user_sessions s
       JOIN fl_user_accounts a ON a.id = s.user_id
       WHERE s.token_hash = $1
       LIMIT 1`,
      [tokenHash],
      'resolve-session'
    );
    const row = res.rows[0];
    if (!row) return null;
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await pgQuery(`DELETE FROM fl_user_sessions WHERE token_hash = $1`, [tokenHash], 'purge-session');
      return null;
    }
    return { userId: row.user_id, email: row.email, phone: row.phone ?? null };
  }

  const db = getSqliteWriteDb();
  const row = db
    .prepare(
      `SELECT s.user_id, a.email, a.phone, s.expires_at
       FROM fl_user_sessions s
       JOIN fl_user_accounts a ON a.id = s.user_id
       WHERE s.token_hash = ?
       LIMIT 1`
    )
    .get(tokenHash) as
    | { user_id: string; email: string; phone: string | null; expires_at: string }
    | undefined;

  if (!row) return null;
  if (row.expires_at <= nowIso) {
    db.prepare(`DELETE FROM fl_user_sessions WHERE token_hash = ?`).run(tokenHash);
    return null;
  }
  return { userId: row.user_id, email: row.email, phone: row.phone ?? null };
}

export async function deleteSession(rawToken: string | null | undefined): Promise<void> {
  if (!rawToken) return;
  await ensureUserTables();
  const tokenHash = hashSessionToken(rawToken);
  if (getStorageBackend() === 'postgres') {
    await pgQuery(`DELETE FROM fl_user_sessions WHERE token_hash = $1`, [tokenHash], 'delete-session');
    return;
  }
  getSqliteWriteDb().prepare(`DELETE FROM fl_user_sessions WHERE token_hash = ?`).run(tokenHash);
}

export async function findUserProfileByUsername(
  username: string
): Promise<{ id: string; username: string } | null> {
  await ensureUserTables();
  const normalized = username.trim().toLowerCase();
  if (!normalized) return null;

  if (getStorageBackend() === 'postgres') {
    const res = await pgQuery<{ id: string; username: string }>(
      `SELECT id, username
       FROM fl_user_profiles
       WHERE LOWER(username) = $1
       LIMIT 1`,
      [normalized],
      'find-profile-username'
    );
    const row = res.rows[0];
    return row ? { id: String(row.id), username: String(row.username) } : null;
  }

  const row = getSqliteWriteDb()
    .prepare(`SELECT id, username FROM fl_user_profiles WHERE LOWER(username) = ? LIMIT 1`)
    .get(normalized) as { id: string; username: string } | undefined;
  return row ? { id: String(row.id), username: String(row.username) } : null;
}

export async function getUserProfile(userId: string): Promise<StoredUserProfile | null> {
  await ensureUserTables();
  if (getStorageBackend() === 'postgres') {
    const res = await pgQuery<Record<string, unknown>>(
      `SELECT p.id, a.email, a.phone, p.username, p.display_name, p.bio, p.preferred_climate,
              p.favorite_families, p.avatar_url, p.updated_at
       FROM fl_user_profiles p
       JOIN fl_user_accounts a ON a.id = p.id
       WHERE p.id = $1
       LIMIT 1`,
      [userId],
      'get-profile'
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      id: String(row.id),
      email: String(row.email),
      phone: row.phone ? String(row.phone) : null,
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
      `SELECT p.id, a.email, a.phone, p.username, p.display_name, p.bio, p.preferred_climate,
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
    phone: row.phone ? String(row.phone) : null,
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
    phone?: string | null;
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

  const phone =
    patch.phone !== undefined ? normalizePhoneNumber(patch.phone) : existing.phone;
  const username =
    patch.username !== undefined
      ? patch.username
        ? patch.username.trim().toLowerCase()
        : null
      : existing.username;
  const displayName = patch.displayName !== undefined ? patch.displayName : existing.displayName;
  const bio = patch.bio !== undefined ? patch.bio : existing.bio;
  const preferredClimate =
    patch.preferredClimate !== undefined ? patch.preferredClimate : existing.preferredClimate;
  const favoriteFamilies =
    patch.favoriteFamilies !== undefined ? patch.favoriteFamilies : existing.favoriteFamilies;
  const avatarUrl = patch.avatarUrl !== undefined ? patch.avatarUrl : existing.avatarUrl;

  if (getStorageBackend() === 'postgres') {
    if (patch.phone !== undefined) {
      await pgQuery(
        `UPDATE fl_user_accounts SET phone = $1 WHERE id = $2`,
        [phone, userId],
        'upsert-account-phone'
      );
    }
    await pgQuery(
      `UPDATE fl_user_profiles
       SET username = $1,
           display_name = $2,
           bio = $3,
           preferred_climate = $4,
           favorite_families = $5::text[],
           avatar_url = $6,
           updated_at = NOW()
       WHERE id = $7`,
      [username, displayName, bio, preferredClimate, favoriteFamilies, avatarUrl, userId],
      'upsert-profile'
    );
    return getUserProfile(userId);
  }

  const db = getSqliteWriteDb();
  if (patch.phone !== undefined) {
    db.prepare(`UPDATE fl_user_accounts SET phone = ? WHERE id = ?`).run(phone, userId);
  }
  db.prepare(
    `UPDATE fl_user_profiles
     SET username = ?,
         display_name = ?,
         bio = ?,
         preferred_climate = ?,
         favorite_families_json = ?,
         avatar_url = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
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
    const res = await pgQuery<Record<string, unknown>>(
      `SELECT id, user_id, fragrance_id, category, format, shelf_name, batch_code, wear_notes,
              personal_rating, wear_count, wear_log, created_at, updated_at
       FROM fl_user_fragrance_entries
       WHERE user_id = $1
       ORDER BY updated_at DESC`,
      [userId],
      'list-entries'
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
    await pgQuery(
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
      ],
      'upsert-entry'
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
      await pgQuery(
        `DELETE FROM fl_user_fragrance_entries
         WHERE user_id = $1 AND fragrance_id = $2 AND category = $3`,
        [userId, fragranceId, category],
        'delete-entry'
      );
    } else {
      await pgQuery(
        `DELETE FROM fl_user_fragrance_entries
         WHERE user_id = $1 AND fragrance_id = $2`,
        [userId, fragranceId],
        'delete-entry-all'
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

export async function saveContactMessage(input: {
  senderName: string;
  senderEmail: string;
  topic: string;
  message: string;
}): Promise<{ id: string; receivedAt: string }> {
  await ensureUserTables();
  const id = `msg-${crypto.randomUUID()}`;
  const receivedAt = new Date().toISOString();

  if (getStorageBackend() === 'postgres') {
    await pgQuery(
      `INSERT INTO fl_contact_messages (id, sender_name, sender_email, topic, message, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, input.senderName, input.senderEmail, input.topic, input.message, receivedAt],
      'save-contact-message'
    );
    return { id, receivedAt };
  }

  getSqliteWriteDb()
    .prepare(
      `INSERT INTO fl_contact_messages (id, sender_name, sender_email, topic, message, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(id, input.senderName, input.senderEmail, input.topic, input.message, receivedAt);
  return { id, receivedAt };
}

export interface EntityMediaCacheRecord {
  entityType: 'perfumer' | 'house';
  entityKey: string;
  displayName: string;
  imageUrl: string | null;
  sourceLabel: string | null;
  expiresAt: string;
  expired: boolean;
}

export async function getCachedEntityMediaBatch(
  entries: Array<{ type: 'perfumer' | 'house'; key: string }>
): Promise<Map<string, EntityMediaCacheRecord>> {
  const result = new Map<string, EntityMediaCacheRecord>();
  if (entries.length === 0) return result;
  await ensureUserTables();

  const deduped = Array.from(
    new Map(entries.map((e) => [`${e.type}::${e.key}`, e])).values()
  ).slice(0, 80);
  const nowMs = Date.now();

  if (getStorageBackend() === 'postgres') {
    const perfumerKeys = deduped.filter((e) => e.type === 'perfumer').map((e) => e.key);
    const houseKeys = deduped.filter((e) => e.type === 'house').map((e) => e.key);
    const runTypeQuery = async (type: 'perfumer' | 'house', keys: string[]) => {
      if (keys.length === 0) return;
      const res = await pgQuery<{
        entity_type: 'perfumer' | 'house';
        entity_key: string;
        display_name: string;
        image_url: string | null;
        source_label: string | null;
        expires_at: Date | string;
      }>(
        `SELECT entity_type, entity_key, display_name, image_url, source_label, expires_at
         FROM fl_entity_media_cache
         WHERE entity_type = $1 AND entity_key = ANY($2::text[])`,
        [type, keys],
        'get-entity-media-batch'
      );
      for (const row of res.rows) {
        const expIso =
          row.expires_at instanceof Date ? row.expires_at.toISOString() : String(row.expires_at);
        const expMs = Date.parse(expIso);
        result.set(`${row.entity_type}::${row.entity_key}`, {
          entityType: row.entity_type,
          entityKey: row.entity_key,
          displayName: row.display_name,
          imageUrl: row.image_url,
          sourceLabel: row.source_label,
          expiresAt: expIso,
          expired: !Number.isFinite(expMs) || expMs <= nowMs,
        });
      }
    };
    await Promise.all([
      runTypeQuery('perfumer', perfumerKeys),
      runTypeQuery('house', houseKeys),
    ]);
    return result;
  }

  const db = getSqliteWriteDb();
  const stmt = db.prepare(
    `SELECT entity_type, entity_key, display_name, image_url, source_label, expires_at
     FROM fl_entity_media_cache
     WHERE entity_type = ? AND entity_key = ?
     LIMIT 1`
  );
  for (const item of deduped) {
    const row = stmt.get(item.type, item.key) as
      | {
          entity_type: 'perfumer' | 'house';
          entity_key: string;
          display_name: string;
          image_url: string | null;
          source_label: string | null;
          expires_at: string;
        }
      | undefined;
    if (row) {
      const expMs = Date.parse(String(row.expires_at));
      result.set(`${row.entity_type}::${row.entity_key}`, {
        entityType: row.entity_type,
        entityKey: row.entity_key,
        displayName: String(row.display_name),
        imageUrl: row.image_url ? String(row.image_url) : null,
        sourceLabel: row.source_label ? String(row.source_label) : null,
        expiresAt: String(row.expires_at),
        expired: !Number.isFinite(expMs) || expMs <= nowMs,
      });
    }
  }
  return result;
}

export async function upsertEntityMediaCache(input: {
  type: 'perfumer' | 'house';
  key: string;
  displayName: string;
  imageUrl: string | null;
  sourceLabel: string | null;
  ttlMs: number;
}): Promise<void> {
  await ensureUserTables();
  const expiresAt = new Date(Date.now() + Math.max(60_000, input.ttlMs)).toISOString();

  if (getStorageBackend() === 'postgres') {
    await pgQuery(
      `INSERT INTO fl_entity_media_cache (
         entity_type, entity_key, display_name, image_url, source_label, expires_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (entity_type, entity_key) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         image_url = EXCLUDED.image_url,
         source_label = EXCLUDED.source_label,
         expires_at = EXCLUDED.expires_at,
         updated_at = NOW()`,
      [input.type, input.key, input.displayName, input.imageUrl, input.sourceLabel, expiresAt],
      'upsert-entity-media'
    );
    return;
  }

  getSqliteWriteDb()
    .prepare(
      `INSERT INTO fl_entity_media_cache (
         entity_type, entity_key, display_name, image_url, source_label, expires_at, updated_at
       )
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT (entity_type, entity_key) DO UPDATE SET
         display_name = excluded.display_name,
         image_url = excluded.image_url,
         source_label = excluded.source_label,
         expires_at = excluded.expires_at,
         updated_at = datetime('now')`
    )
    .run(input.type, input.key, input.displayName, input.imageUrl, input.sourceLabel, expiresAt);
}


