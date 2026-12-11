import { useEffect, useState } from 'react';
import { fetchEntityMediaBatch, isSafeExternalUrl } from './api';

export type EntityMediaKind = 'perfumer' | 'house';

function normalizeKey(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCacheId(type: EntityMediaKind, name: string): string {
  return `${type}::${normalizeKey(name)}`;
}

const resolvedMediaMap = new Map<string, string | null>();
const pendingQueue = new Map<string, { type: EntityMediaKind; name: string }>();
const subscribers = new Map<string, Set<() => void>>();
let flushTimer: number | null = null;

function notifySubscribers(cacheId: string) {
  const subs = subscribers.get(cacheId);
  if (!subs) return;
  for (const cb of subs) cb();
}

async function flushPendingEntityMedia() {
  flushTimer = null;
  if (pendingQueue.size === 0) return;

  const batch = Array.from(pendingQueue.entries()).slice(0, 24);
  for (const [id] of batch) {
    pendingQueue.delete(id);
  }
  if (pendingQueue.size > 0 && typeof window !== 'undefined') {
    flushTimer = window.setTimeout(() => {
      void flushPendingEntityMedia();
    }, 60);
  }

  try {
    const media = await fetchEntityMediaBatch(batch.map(([, item]) => item));
    for (const [id] of batch) {
      const hit = media[id];
      const safeUrl = hit?.imageUrl && isSafeExternalUrl(hit.imageUrl) ? hit.imageUrl : null;
      resolvedMediaMap.set(id, safeUrl);
      notifySubscribers(id);
    }
  } catch {
    for (const [id] of batch) {
      if (!resolvedMediaMap.has(id)) {
        resolvedMediaMap.set(id, null);
        notifySubscribers(id);
      }
    }
  }
}

export function seedEntityMedia(type: EntityMediaKind, name: string, imageUrl: string | null | undefined) {
  const key = normalizeKey(name);
  if (!key || !imageUrl || !isSafeExternalUrl(imageUrl)) return;
  const id = `${type}::${key}`;
  if (resolvedMediaMap.get(id) !== imageUrl) {
    resolvedMediaMap.set(id, imageUrl);
    notifySubscribers(id);
  }
}

export function useEntityMedia(
  type: EntityMediaKind,
  name: string,
  initialUrl?: string | null
): string | null {
  const safeInitial = initialUrl && isSafeExternalUrl(initialUrl) ? initialUrl : null;
  const cacheId = getCacheId(type, name);
  const [, setVersion] = useState(0);

  useEffect(() => {
    if (safeInitial) {
      resolvedMediaMap.set(cacheId, safeInitial);
    }
  }, [cacheId, safeInitial]);

  useEffect(() => {
    const key = normalizeKey(name);
    if (!key) return;

    let set = subscribers.get(cacheId);
    if (!set) {
      set = new Set();
      subscribers.set(cacheId, set);
    }
    const listener = () => setVersion((v) => v + 1);
    set.add(listener);

    if (!safeInitial && !resolvedMediaMap.has(cacheId) && !pendingQueue.has(cacheId)) {
      pendingQueue.set(cacheId, { type, name: name.trim() });
      if (flushTimer === null && typeof window !== 'undefined') {
        flushTimer = window.setTimeout(() => {
          void flushPendingEntityMedia();
        }, 35);
      }
    }

    return () => {
      set?.delete(listener);
      if (set && set.size === 0) {
        subscribers.delete(cacheId);
      }
    };
  }, [cacheId, name, safeInitial, type]);

  if (safeInitial) return safeInitial;
  return resolvedMediaMap.get(cacheId) ?? null;
}
