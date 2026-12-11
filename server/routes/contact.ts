import { Router } from 'express';
import { createRateLimiter, requireClientAndOrigin } from '../security.js';
import { saveContactMessage } from '../user-store.js';

export const contactRouter = Router();

const contactLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  message: 'Too many messages sent recently. Please wait a few minutes before sending another.',
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PRESET_TOPICS = new Set([
  'General',
  'Catalog Addition',
  'Brand / Press',
  'Feedback / Bug',
]);

function sanitizeSubject(raw: unknown): string {
  if (typeof raw !== 'string') return 'General';
  const cleaned = raw.replace(/[\r\n\t\u0000-\u001f]+/g, ' ').trim();
  if (!cleaned) return 'General';
  if (PRESET_TOPICS.has(cleaned)) return cleaned;
  return cleaned.slice(0, 80);
}

contactRouter.post('/contact', requireClientAndOrigin, contactLimiter, async (req, res) => {
  // Subtle honeypot trap for automated spam bots
  if (typeof req.body?.website === 'string' && req.body.website.trim().length > 0) {
    res.status(400).json({ error: 'Unable to process submission.' });
    return;
  }

  const rawName = typeof req.body?.name === 'string'
    ? req.body.name.replace(/[\r\n\u0000-\u001f]+/g, ' ').trim()
    : '';
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const topic = sanitizeSubject(req.body?.topic);
  const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (rawName.length < 1 || rawName.length > 80) {
    res.status(400).json({ error: 'Please enter your name (up to 80 characters).' });
    return;
  }
  if (!EMAIL_RE.test(rawEmail) || rawEmail.length > 160) {
    res.status(400).json({ error: 'Please enter a valid reply email address.' });
    return;
  }
  if (rawMessage.length < 10 || rawMessage.length > 2000) {
    res.status(400).json({ error: 'Please write a message between 10 and 2,000 characters.' });
    return;
  }

  try {
    const saved = await saveContactMessage({
      senderName: rawName,
      senderEmail: rawEmail,
      topic,
      message: rawMessage,
    });
    res.status(201).json({
      ok: true,
      id: saved.id,
      receivedAt: saved.receivedAt,
    });
  } catch (err) {
    console.error('[contactRouter] /contact failed:', err instanceof Error ? err.message : err);
    res.status(500).json({ error: 'Unable to save your message right now. Please try again.' });
  }
});
