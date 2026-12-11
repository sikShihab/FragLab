import path from 'node:path';
import process from 'node:process';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { importCatalogToSqlite, isSqliteReady } from './scripts/lib/sqlite-catalog.mjs';
import { listTopFragrancesForSitemap, verifyDatabaseStartup } from './server/db.js';
import { askRouter } from './server/routes/ask.js';
import { authRouter } from './server/routes/auth.js';
import { catalogRouter } from './server/routes/catalog.js';
import { contactRouter } from './server/routes/contact.js';
import { scentoRouter } from './server/routes/scento.js';
import { syncRouter } from './server/routes/sync.js';
import { startAutoReleaseScheduler } from './server/services/release-sync.js';
import {
  DEFAULT_CANONICAL_ORIGIN,
  resolveSafeRequestOrigin,
  securityHeadersMiddleware,
} from './server/security.js';

dotenv.config({ path: '.env.local' });
dotenv.config();

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const TRUST_PROXY_HOPS = Math.max(
  0,
  Math.min(5, Number.parseInt(process.env.TRUST_PROXY_HOPS || '1', 10) || 1)
);

let sitemapCache: { origin: string; xml: string; expiresAt: number } | null = null;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function slugifyFragment(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

async function ensureLocalCatalogIfNeeded() {
  const hasRemoteDb = Boolean(
    process.env.DATABASE_URL || (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
  if (!hasRemoteDb && !isSqliteReady()) {
    console.log('No remote DATABASE_URL configured; indexing supplied CSV files into local SQLite...');
    const { setLocalCatalogIndexing } = await import('./server/db.js');
    setLocalCatalogIndexing(true);
    try {
      await importCatalogToSqlite();
    } catch (err) {
      console.warn('Automatic local CSV indexing skipped:', err instanceof Error ? err.message : err);
    } finally {
      setLocalCatalogIndexing(false);
    }
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', TRUST_PROXY_HOPS);
  app.use(securityHeadersMiddleware(process.env.NODE_ENV === 'production'));

  // Enforce HTTPS redirect on public hosts in production using validated canonical origin
  if (process.env.NODE_ENV === 'production') {
    app.use((req, res, next) => {
      const forwardedProto = req.get('x-forwarded-proto');
      const host = req.get('host') || '';
      const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
      if (forwardedProto === 'http' && !isLocal && req.path !== '/api/health') {
        const safeOrigin = resolveSafeRequestOrigin(req) || DEFAULT_CANONICAL_ORIGIN;
        res.redirect(301, `${safeOrigin}${req.originalUrl}`);
        return;
      }
      next();
    });
  }

  app.use('/api/semantic-search', express.json({ limit: '6mb' }));
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', authRouter);
  app.use('/api', catalogRouter);
  app.use('/api', askRouter);
  app.use('/api', scentoRouter);
  app.use('/api', syncRouter);
  app.use('/api', contactRouter);

  app.get('/robots.txt', (req, res) => {
    const origin = resolveSafeRequestOrigin(req);
    res
      .type('text/plain')
      .send(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', async (req, res) => {
    const origin = resolveSafeRequestOrigin(req);
    if (sitemapCache && sitemapCache.origin === origin && sitemapCache.expiresAt > Date.now()) {
      res.type('application/xml').send(sitemapCache.xml);
      return;
    }

    const staticRoutes: Array<{ path: string; changefreq: string; priority: string }> = [
      { path: '/', changefreq: 'daily', priority: '1.0' },
      { path: '/archive', changefreq: 'daily', priority: '0.9' },
      { path: '/finder', changefreq: 'weekly', priority: '0.8' },
      { path: '/fragai', changefreq: 'weekly', priority: '0.8' },
      { path: '/shelf', changefreq: 'weekly', priority: '0.7' },
      { path: '/next-buy', changefreq: 'weekly', priority: '0.7' },
      { path: '/compare', changefreq: 'weekly', priority: '0.7' },
      { path: '/accords', changefreq: 'weekly', priority: '0.8' },
      { path: '/perfumers', changefreq: 'weekly', priority: '0.8' },
      { path: '/houses', changefreq: 'weekly', priority: '0.8' },
      { path: '/about', changefreq: 'monthly', priority: '0.7' },
      { path: '/stories', changefreq: 'weekly', priority: '0.7' },
    ];

    const topFragrances = await listTopFragrancesForSitemap(200);
    const urlsXml = [
      ...staticRoutes.map(
        (r) =>
          `  <url>\n    <loc>${escapeXml(`${origin}${r.path}`)}</loc>\n    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`
      ),
      ...topFragrances.map((f) => {
        const slug = slugifyFragment(`${f.brandName}-${f.name}`) || 'fragrance';
        const loc = `${origin}/fragrance/${slug}--${encodeURIComponent(f.id)}`;
        return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.6</priority>\n  </url>`;
      }),
    ].join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
    sitemapCache = { origin, xml, expiresAt: Date.now() + 10 * 60 * 1000 };
    res.type('application/xml').send(xml);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FragranceLab server listening on http://0.0.0.0:${PORT}`);
    void (async () => {
      await ensureLocalCatalogIfNeeded();
      await verifyDatabaseStartup();
      startAutoReleaseScheduler();
    })().catch((err) => {
      console.error('Background startup initialization failed:', err);
    });
  });
}

startServer().catch((err) => {
  console.error('Failed to start FragranceLab server:', err);
  process.exit(1);
});
