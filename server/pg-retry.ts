import pg from 'pg';

const { Pool } = pg;

const TRANSIENT_PG_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
  'ENOTFOUND',
  'EAI_AGAIN',
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
  '08000', // connection_exception
  '08001', // sqlclient_unable_to_establish_sqlconnection
  '08003', // connection_does_not_exist
  '08004', // sqlserver_rejected_establishment_of_sqlconnection
  '08006', // connection_failure
  '40001', // serialization_failure
]);

const TRANSIENT_MSG_PATTERN =
  /connection terminated unexpectedly|timeout expired|client has encountered a connection error|terminating connection due to administrator command|sorry, too many clients already|econnreset|econnrefused|etimedout/i;

export function isTransientPgError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; message?: unknown; cause?: unknown };
  if (typeof record.code === 'string' && TRANSIENT_PG_CODES.has(record.code)) {
    return true;
  }
  if (typeof record.message === 'string' && TRANSIENT_MSG_PATTERN.test(record.message)) {
    return true;
  }
  if (record.cause && record.cause !== err) {
    return isTransientPgError(record.cause);
  }
  return false;
}

export function createConfiguredPool(
  connectionString: string,
  maxConnections: number,
  label: string
): pg.Pool {
  const isLocal =
    connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

  const pool = new Pool({
    connectionString,
    max: maxConnections,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
    allowExitOnIdle: false,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  pool.on('error', (err) => {
    console.error(`[db:${label}] Unexpected idle pool client error:`, err.message || err);
  });

  return pool;
}

export async function withPgRetry<T>(
  operation: () => Promise<T>,
  options?: {
    retries?: number;
    baseDelayMs?: number;
    maxDelayMs?: number;
    label?: string;
    onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
  }
): Promise<T> {
  const retries = options?.retries ?? 3;
  const baseDelayMs = options?.baseDelayMs ?? 250;
  const maxDelayMs = options?.maxDelayMs ?? 3_000;
  const label = options?.label || 'pg-query';

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const canRetry = attempt < retries && isTransientPgError(err);
      if (!canRetry) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 60);
      const delayMs = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt) + jitter);
      if (options?.onRetry) {
        options.onRetry(attempt + 1, delayMs, err);
      } else {
        console.warn(
          `[db:${label}] Transient database error (attempt ${attempt + 1}/${retries + 1}), retrying in ${delayMs}ms:`,
          err instanceof Error ? err.message : err
        );
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}
