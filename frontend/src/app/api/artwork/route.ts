/**
 * Server-side artwork lookup (Backend-for-Frontend).
 *
 * MovieLens 1M ships without poster URLs or external IDs, so artwork is
 * resolved by searching TMDB with the MovieLens title + release year.
 * A result is only accepted when BOTH the release year (±1) and the
 * normalised title match — otherwise we return `null` and the UI shows a
 * designed placeholder. We never guess, so an unrelated poster is never shown.
 *
 * The TMDB credential stays on the server (TMDB_API_KEY or
 * TMDB_READ_ACCESS_TOKEN in frontend/.env.local) and is never sent to the browser.
 */

import { normalizeForMatch, parseTitle } from "@/lib/titles";
import type { Artwork } from "@/types/cinematch";

interface TmdbResult {
  id: number;
  title: string;
  original_title: string;
  release_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview?: string;
  vote_average?: number;
  vote_count?: number;
}

const BACKEND_URL = (
  process.env.CINEMATCH_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/$/, "");

const TMDB_API_KEY = process.env.TMDB_API_KEY?.trim() || "";
const TMDB_TOKEN = process.env.TMDB_READ_ACCESS_TOKEN?.trim() || "";
const MAX_IDS = 40;

// Process-level cache: movieId -> artwork or null (= confirmed no reliable match)
const artworkCache = new Map<number, Artwork | null>();
const inflight = new Map<number, Promise<Artwork | null>>();

function isConfigured() {
  return Boolean(TMDB_API_KEY || TMDB_TOKEN);
}

async function tmdbSearch(query: string, year: number | null): Promise<TmdbResult[]> {
  const url = new URL("https://api.themoviedb.org/3/search/movie");
  url.searchParams.set("query", query);
  url.searchParams.set("include_adult", "false");
  if (year) url.searchParams.set("year", String(year));
  if (TMDB_API_KEY && !TMDB_TOKEN) url.searchParams.set("api_key", TMDB_API_KEY);

  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      ...(TMDB_TOKEN ? { Authorization: `Bearer ${TMDB_TOKEN}` } : {}),
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  const body = (await res.json()) as { results?: TmdbResult[] };
  return body.results ?? [];
}

function releaseYear(r: TmdbResult): number | null {
  const y = r.release_date?.slice(0, 4);
  return y ? Number.parseInt(y, 10) : null;
}

function pickReliableMatch(results: TmdbResult[], titles: string[], year: number | null) {
  const wanted = new Set(titles.map(normalizeForMatch).filter(Boolean));
  return (
    results.find((r) => {
      const ry = releaseYear(r);
      if (year && (!ry || Math.abs(ry - year) > 1)) return false;
      return (
        wanted.has(normalizeForMatch(r.title)) ||
        wanted.has(normalizeForMatch(r.original_title))
      );
    }) ?? null
  );
}

async function fetchMovieTitle(movieId: number): Promise<string | null> {
  try {
    const res = await fetch(`${BACKEND_URL}/movies/${movieId}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { title?: string };
    return body.title ?? null;
  } catch {
    return null;
  }
}

async function resolveArtwork(movieId: number): Promise<Artwork | null> {
  const rawTitle = await fetchMovieTitle(movieId);
  if (!rawTitle) return null;

  const { display, alternate, year } = parseTitle(rawTitle);
  const titles = [display, alternate].filter((t): t is string => Boolean(t));

  for (const query of titles) {
    let match = pickReliableMatch(await tmdbSearch(query, year), titles, year);
    if (!match && year) {
      // Regional release dates sometimes differ; retry without the year filter (still ±1 checked)
      match = pickReliableMatch(await tmdbSearch(query, null), titles, year);
    }
    if (match) {
      return {
        tmdbId: match.id,
        posterPath: match.poster_path,
        backdropPath: match.backdrop_path,
        overview: match.overview?.trim() || null,
        tmdbRating: typeof match.vote_average === "number" && match.vote_count ? match.vote_average : null,
        tmdbVotes: match.vote_count ?? null,
      };
    }
  }
  return null;
}

function getArtwork(movieId: number): Promise<Artwork | null> {
  if (artworkCache.has(movieId)) return Promise.resolve(artworkCache.get(movieId) ?? null);
  const existing = inflight.get(movieId);
  if (existing) return existing;

  const job = resolveArtwork(movieId)
    .then((art) => {
      artworkCache.set(movieId, art);
      return art;
    })
    .catch(() => null) // transient failure: not cached, may retry later
    .finally(() => inflight.delete(movieId));

  inflight.set(movieId, job);
  return job;
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const ids = Array.from(
    new Set(
      (searchParams.get("ids") || "")
        .split(",")
        .map((v) => Number.parseInt(v, 10))
        .filter((n) => Number.isFinite(n) && n > 0)
    )
  ).slice(0, MAX_IDS);

  if (!isConfigured()) {
    return Response.json({ configured: false, items: {} });
  }

  const results = await mapWithConcurrency(ids, 6, getArtwork);
  const items: Record<number, Artwork | null> = {};
  ids.forEach((id, i) => {
    items[id] = results[i];
  });

  return Response.json(
    { configured: true, items },
    { headers: { "Cache-Control": "private, max-age=3600" } }
  );
}
