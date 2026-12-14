"use client";

import { useSyncExternalStore } from "react";
import type { Artwork } from "@/types/cinematch";

export type { Artwork };

/**
 * Client artwork store: batches lookups from every visible card into a single
 * request to /api/artwork, deduplicates, and caches for the session.
 *   undefined -> still loading
 *   null      -> no reliable artwork (placeholder is shown)
 */

const cache = new Map<number, Artwork | null>();
const listeners = new Map<number, Set<() => void>>();
const queued = new Set<number>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let providerDisabled = false;

const TMDB_IMG = "https://image.tmdb.org/t/p";

export function posterUrl(path: string | null | undefined, size: "w185" | "w342" | "w500" | "w780" = "w342") {
  return path ? `${TMDB_IMG}/${size}${path}` : null;
}

export function backdropUrl(path: string | null | undefined, size: "w780" | "w1280" | "original" = "w1280") {
  return path ? `${TMDB_IMG}/${size}${path}` : null;
}

function emit(id: number) {
  listeners.get(id)?.forEach((fn) => fn());
}

function settle(id: number, value: Artwork | null) {
  cache.set(id, value);
  emit(id);
}

async function flush() {
  flushTimer = null;
  const ids = Array.from(queued);
  queued.clear();

  for (let i = 0; i < ids.length; i += 40) {
    const chunk = ids.slice(i, i + 40);
    try {
      const res = await fetch(`/api/artwork?ids=${chunk.join(",")}`);
      const body = (await res.json()) as { configured: boolean; items: Record<string, Artwork | null> };
      if (!body.configured) {
        providerDisabled = true;
        chunk.forEach((id) => settle(id, null));
        continue;
      }
      chunk.forEach((id) => settle(id, body.items[String(id)] ?? null));
    } catch {
      chunk.forEach((id) => settle(id, null));
    }
  }
}

function request(id: number) {
  if (cache.has(id) || queued.has(id)) return;
  if (providerDisabled) {
    cache.set(id, null);
    return;
  }
  queued.add(id);
  if (!flushTimer) flushTimer = setTimeout(flush, 30);
}

function subscribe(id: number, fn: () => void) {
  let set = listeners.get(id);
  if (!set) {
    set = new Set();
    listeners.set(id, set);
  }
  set.add(fn);
  request(id);
  return () => {
    set?.delete(fn);
  };
}

export function useArtwork(movieId: number): Artwork | null | undefined {
  return useSyncExternalStore(
    (fn) => subscribe(movieId, fn),
    () => cache.get(movieId),
    () => undefined
  );
}

export function isArtworkProviderDisabled() {
  return providerDisabled;
}
