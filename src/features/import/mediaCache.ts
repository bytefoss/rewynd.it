/**
 * Lazy media: zip paths → object URLs, extracted on demand from the worker.
 * Reference-counted with an LRU of unreferenced URLs; evicted URLs are revoked.
 */
import { useEffect, useState } from 'react';
import { getWorker } from './workerClient';

interface Entry {
  url: string | null;
  refs: number;
  promise: Promise<string | null>;
  lastUsed: number;
}

const MAX_IDLE = 120;
const cache = new Map<string, Entry>();

function evict() {
  const idle = [...cache.entries()].filter(([, e]) => e.refs <= 0 && e.url);
  if (idle.length <= MAX_IDLE) return;
  idle.sort((a, b) => a[1].lastUsed - b[1].lastUsed);
  for (const [k, e] of idle.slice(0, idle.length - MAX_IDLE)) {
    if (e.url) URL.revokeObjectURL(e.url);
    cache.delete(k);
  }
}

export function acquireMedia(uri: string): Promise<string | null> {
  let e = cache.get(uri);
  if (!e) {
    const entry: Entry = { url: null, refs: 0, lastUsed: Date.now(), promise: Promise.resolve(null) };
    entry.promise = getWorker()
      .getMedia(uri)
      .then((blob) => {
        if (!blob || !cache.has(uri)) return null;
        entry.url = URL.createObjectURL(blob);
        return entry.url;
      })
      .catch(() => null);
    cache.set(uri, entry);
    e = entry;
  }
  e.refs++;
  e.lastUsed = Date.now();
  return e.promise;
}

export function releaseMedia(uri: string) {
  const e = cache.get(uri);
  if (!e) return;
  e.refs--;
  e.lastUsed = Date.now();
  if (e.refs <= 0) evict();
}

export function clearMediaCache() {
  for (const e of cache.values()) if (e.url) URL.revokeObjectURL(e.url);
  cache.clear();
}

/** Object URL for a media path inside the export, or null while loading / unavailable. */
export function useZipMedia(uri: string | null | undefined, enabled = true): { url: string | null; loading: boolean; failed: boolean } {
  // State is keyed by the uri it belongs to, so "loading" is derived instead of set in the effect.
  const [state, setState] = useState<{ key: string | null; url: string | null; failed: boolean }>({ key: null, url: null, failed: false });
  useEffect(() => {
    if (!uri || !enabled) return;
    let alive = true;
    acquireMedia(uri).then((url) => {
      if (alive) setState({ key: uri, url, failed: !url });
    });
    return () => {
      alive = false;
      releaseMedia(uri);
    };
  }, [uri, enabled]);
  if (!uri || !enabled) return { url: null, loading: false, failed: false };
  if (state.key !== uri) return { url: null, loading: true, failed: false };
  return { url: state.url, loading: false, failed: state.failed };
}
