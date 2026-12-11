import { Router } from 'express';
import {
  createRateLimiter,
  requireAdminSecret,
  requireClientAndOrigin,
  verifyAdminSecret,
} from '../security.js';
import {
  getSyncStatus,
  runAutoBrowserRefreshSync,
  runReleaseSync,
} from '../services/release-sync.js';

export const syncRouter = Router();

const autoRefreshLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 6,
  message: 'Too many release refresh requests. Please wait a few minutes.',
});

const manualSyncLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  message: 'Too many manual sync requests. Please wait before retrying.',
});

function buildPublicSyncStatus() {
  const full = getSyncStatus();
  return {
    autoSyncEnabled: full.autoSyncEnabled,
    intervalHours: full.intervalHours,
    running: full.running,
    lastSyncAt: full.lastSyncAt,
    lastAttemptAt: full.lastAttemptAt,
    lastError: null,
    lastResult: full.lastResult
      ? {
          ...full.lastResult,
          sourceErrors: [],
        }
      : null,
    recent2025PlusCount: full.recent2025PlusCount,
  };
}

syncRouter.get('/sync/status', (req, res) => {
  try {
    if (verifyAdminSecret(req)) {
      res.json(getSyncStatus());
      return;
    }
    res.json(buildPublicSyncStatus());
  } catch (err) {
    console.error('[syncRouter] /sync/status failed:', err instanceof Error ? err.message : err);
    res.status(500).json({
      error: 'Unable to check release sync status.',
    });
  }
});

syncRouter.post('/sync/auto-refresh', requireClientAndOrigin, autoRefreshLimiter, async (_req, res) => {
  try {
    const outcome = await runAutoBrowserRefreshSync();
    res.json({
      skipped: outcome.skipped,
      reason: outcome.reason,
      result: outcome.result
        ? { ...outcome.result, sourceErrors: [] }
        : null,
      status: buildPublicSyncStatus(),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown error';
    console.error('[syncRouter] /sync/auto-refresh failed:', detail);
    res.status(500).json({
      error: 'Automatic release check failed.',
      status: buildPublicSyncStatus(),
    });
  }
});

syncRouter.post('/sync/releases', requireAdminSecret, manualSyncLimiter, async (req, res) => {
  try {
    const body = (req.body || {}) as { mode?: string; query?: string };
    const allowedModes = new Set(['auto', 'houses', 'scento', 'rss', 'query']);
    const mode =
      typeof body.mode === 'string' && allowedModes.has(body.mode)
        ? (body.mode as 'auto' | 'houses' | 'scento' | 'rss' | 'query')
        : 'auto';
    const query =
      typeof body.query === 'string' ? body.query.trim().slice(0, 100) : undefined;

    const result = await runReleaseSync({ mode, query });
    res.json({
      result,
      status: getSyncStatus(),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown error';
    console.error('[syncRouter] /sync/releases failed:', detail);
    res.status(500).json({
      error: 'Release sync failed.',
      status: getSyncStatus(),
    });
  }
});
