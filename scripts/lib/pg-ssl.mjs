import fs from 'node:fs';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function isLocalDatabaseUrl(connectionString) {
  if (!connectionString || typeof connectionString !== 'string') return false;
  try {
    const normalized = connectionString.trim();
    const parsed = new URL(normalized);
    const hostname = parsed.hostname.toLowerCase();
    return LOCAL_HOSTNAMES.has(hostname);
  } catch {
    return false;
  }
}

export function resolvePgSslConfig(connectionString, env = process.env) {
  if (!connectionString || typeof connectionString !== 'string') {
    return false;
  }

  if (isLocalDatabaseUrl(connectionString) && env.DATABASE_SSL !== 'true') {
    return false;
  }

  if (env.DATABASE_SSL_REJECT_UNAUTHORIZED === 'false') {
    return { rejectUnauthorized: false };
  }

  const sslConfig = { rejectUnauthorized: true };
  const rawCa = typeof env.DATABASE_SSL_CA === 'string' ? env.DATABASE_SSL_CA.trim() : '';
  if (rawCa) {
    if (rawCa.includes('-----BEGIN')) {
      sslConfig.ca = rawCa.replace(/\\n/g, '\n');
    } else if (fs.existsSync(rawCa)) {
      sslConfig.ca = fs.readFileSync(rawCa, 'utf8');
    }
  }

  return sslConfig;
}
