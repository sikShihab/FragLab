import { GoogleGenAI, type Part } from '@google/genai';
import { queryCatalogPage } from '../db.js';
import type { FragranceSummary } from '../types.js';

export interface SemanticMatchItem {
  fragrance: FragranceSummary;
  similarity: number;
  matchPercent: number;
}

export interface SemanticSearchResult {
  status: 'ok' | 'unavailable' | 'error';
  configured: boolean;
  query: string | null;
  mediaIncluded: boolean;
  message: string | null;
  matches: SemanticMatchItem[];
}

const EMBEDDING_MODEL = 'gemini-embedding-2';
const MAX_CACHE_ENTRIES = 600;
const EMBED_TIMEOUT_MS = 22_000;
const ALLOWED_MEDIA_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/webm',
  'audio/aac',
  'audio/mp4',
  'audio/flac',
]);

const embeddingCache = new Map<string, number[]>();

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    if (!Number.isFinite(va) || !Number.isFinite(vb)) return 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA <= 0 || normB <= 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function setCachedEmbedding(id: string, vector: number[]): void {
  if (embeddingCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = embeddingCache.keys().next().value;
    if (firstKey) embeddingCache.delete(firstKey);
  }
  embeddingCache.set(id, vector);
}

function formatFragranceProfile(f: FragranceSummary): string {
  const parts = [
    `${f.name} by ${f.brandName}`,
    f.gender ? `Gender: ${f.gender}` : '',
    f.releaseYear ? `Year: ${f.releaseYear}` : '',
    f.mainAccords.length > 0 ? `Accords: ${f.mainAccords.slice(0, 6).join(', ')}` : '',
    f.topNotes.length > 0 ? `Top notes: ${f.topNotes.slice(0, 6).join(', ')}` : '',
    f.middleNotes.length > 0 ? `Heart notes: ${f.middleNotes.slice(0, 6).join(', ')}` : '',
    f.baseNotes.length > 0 ? `Base notes: ${f.baseNotes.slice(0, 6).join(', ')}` : '',
    f.allNotes.length > 0 && f.topNotes.length === 0
      ? `Notes: ${f.allNotes.slice(0, 10).join(', ')}`
      : '',
  ];
  return parts.filter(Boolean).join('. ');
}

export function sanitizeBase64Media(
  rawData?: string,
  rawMimeType?: string
): { data: string; mimeType: string } | null {
  if (!rawData || typeof rawData !== 'string') return null;
  let mimeType = typeof rawMimeType === 'string' ? rawMimeType.trim().toLowerCase() : '';
  let base64 = rawData.trim();

  const dataUriMatch = base64.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUriMatch) {
    if (!mimeType) mimeType = dataUriMatch[1].trim().toLowerCase();
    base64 = dataUriMatch[2];
  }

  mimeType = mimeType.split(';')[0].trim();
  if (!mimeType || !ALLOWED_MEDIA_MIMES.has(mimeType)) {
    return null;
  }
  if (!base64 || base64.length > 5_500_000) {
    return null;
  }
  return { data: base64, mimeType };
}

async function gatherSemanticCandidates(query: string): Promise<FragranceSummary[]> {
  const pool = new Map<string, FragranceSummary>();
  const add = (items?: FragranceSummary[]) => {
    if (!items) return;
    for (const item of items) {
      if (!pool.has(item.id) && pool.size < 36) {
        pool.set(item.id, item);
      }
    }
  };

  const trimmed = query.trim();
  const tasks: Promise<{ items: FragranceSummary[] } | null>[] = [
    queryCatalogPage({ sort: 'rating_count_desc', hasImage: true, page: 1, pageSize: 10 }).catch(() => null),
    queryCatalogPage({ category: 'trending', sort: 'trending', page: 1, pageSize: 6 }).catch(() => null),
  ];

  if (trimmed) {
    tasks.unshift(
      queryCatalogPage({ q: trimmed, sort: 'rating_count_desc', page: 1, pageSize: 10 }).catch(() => null)
    );
  }

  const diverseAccords = ['citrus', 'woody', 'floral', 'amber', 'oud', 'aquatic'];
  for (const accord of diverseAccords) {
    tasks.push(
      queryCatalogPage({ accord, sort: 'rating_count_desc', hasImage: true, page: 1, pageSize: 3 }).catch(() => null)
    );
  }

  const results = await Promise.all(tasks);
  for (const r of results) {
    add(r?.items);
  }

  return Array.from(pool.values());
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out.`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function formatSemanticError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown error');
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return 'Gemini embedding quota is temporarily reached. Standard text and note filters in the archive remain available.';
  }
  if (/401|403|API_KEY_INVALID|permission/i.test(raw)) {
    return 'Gemini API authentication failed for semantic matching.';
  }
  if (/timed out|timeout|aborted/i.test(raw)) {
    return 'Semantic matching request timed out. Try a shorter prompt or retry shortly.';
  }
  return 'Semantic matching is temporarily unavailable.';
}

export async function runSemanticFragranceSearch(input: {
  query?: string;
  mediaData?: string;
  mediaMimeType?: string;
  limit?: number;
}): Promise<SemanticSearchResult> {
  const queryText = typeof input.query === 'string' ? input.query.trim().slice(0, 600) : '';
  const media = sanitizeBase64Media(input.mediaData, input.mediaMimeType);
  const limit = Math.max(1, Math.min(12, Number(input.limit) || 8));

  if (!queryText && !media) {
    return {
      status: 'error',
      configured: Boolean(process.env.GEMINI_API_KEY),
      query: null,
      mediaIncluded: false,
      message: 'Enter a scent description or upload a reference image or audio clip.',
      matches: [],
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      status: 'unavailable',
      configured: false,
      query: queryText || null,
      mediaIncluded: Boolean(media),
      message: 'GEMINI_API_KEY is not configured in this environment.',
      matches: [],
    };
  }

  const candidates = await gatherSemanticCandidates(queryText);
  if (candidates.length === 0) {
    return {
      status: 'error',
      configured: true,
      query: queryText || null,
      mediaIncluded: Boolean(media),
      message: 'No indexed catalog fragrances available to compare.',
      matches: [],
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  try {
    const queryParts: Part[] = [];
    if (queryText) {
      queryParts.push({ text: `Perfume preference query: ${queryText}` });
    } else {
      queryParts.push({
        text: 'Match the mood, environment, and tactile aesthetic of this media to a fragrance profile.',
      });
    }
    if (media) {
      queryParts.push({
        inlineData: {
          data: media.data,
          mimeType: media.mimeType,
        },
      });
    }

    const queryEmbedRes = await withTimeout(
      ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: { role: 'user', parts: queryParts },
      }),
      EMBED_TIMEOUT_MS,
      'Query embedding'
    );

    const queryVector = queryEmbedRes.embeddings?.[0]?.values;
    if (!queryVector || queryVector.length === 0) {
      return {
        status: 'error',
        configured: true,
        query: queryText || null,
        mediaIncluded: Boolean(media),
        message: 'Embedding model returned an empty query vector.',
        matches: [],
      };
    }

    const uncached = candidates.filter((c) => !embeddingCache.has(c.id));
    if (uncached.length > 0) {
      const BATCH_SIZE = 18;
      for (let i = 0; i < uncached.length; i += BATCH_SIZE) {
        const chunk = uncached.slice(i, i + BATCH_SIZE);
        const batchRes = await withTimeout(
          ai.models.embedContent({
            model: EMBEDDING_MODEL,
            contents: chunk.map(formatFragranceProfile),
          }),
          EMBED_TIMEOUT_MS,
          'Catalog embedding batch'
        );
        const vectors = batchRes.embeddings || [];
        for (let idx = 0; idx < chunk.length; idx++) {
          const vals = vectors[idx]?.values;
          if (vals && vals.length > 0) {
            setCachedEmbedding(chunk[idx].id, vals);
          }
        }
      }
    }

    const ranked: SemanticMatchItem[] = [];
    for (const candidate of candidates) {
      const vec = embeddingCache.get(candidate.id);
      if (!vec) continue;
      const sim = cosineSimilarity(queryVector, vec);
      ranked.push({
        fragrance: candidate,
        similarity: Number(sim.toFixed(4)),
        matchPercent: Math.max(0, Math.min(100, Math.round(sim * 100))),
      });
    }

    ranked.sort((a, b) => b.similarity - a.similarity);

    return {
      status: 'ok',
      configured: true,
      query: queryText || null,
      mediaIncluded: Boolean(media),
      message: null,
      matches: ranked.slice(0, limit),
    };
  } catch (err) {
    console.warn('[semantic-search] Gemini embedding failed:', err instanceof Error ? err.message : err);
    return {
      status: 'error',
      configured: true,
      query: queryText || null,
      mediaIncluded: Boolean(media),
      message: formatSemanticError(err),
      matches: [],
    };
  }
}
