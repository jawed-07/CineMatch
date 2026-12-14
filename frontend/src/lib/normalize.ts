import { parseTitle, splitGenres } from "@/lib/titles";
import type {
  CollaborativeRecommendation,
  HybridRecommendation,
  MovieDetail,
  MovieListItem,
  PopularMovie,
  SimilarMovie,
  UserHistoryItem,
  WatchlistMovie,
} from "@/types/cinematch";

/**
 * The recommendation signal attached to a movie. Every value here comes
 * straight from the FastAPI response — nothing is derived or invented.
 */
export type RecSignal =
  | { kind: "hybrid"; hybrid: number; cf: number; content: number }
  | { kind: "collaborative"; predicted: number }
  | { kind: "similar"; similarity: number }
  | { kind: "popular"; weighted: number }
  | { kind: "history"; userRating: number };

export interface MovieSummary {
  movieId: number;
  rawTitle: string;
  title: string;
  alternate: string | null;
  year: number | null;
  genres: string[];
  genresRaw: string;
  avgRating: number | null;
  ratingCount: number | null;
  signal: RecSignal | null;
  rank: number | null;
}

function base(movieId: number, rawTitle: string, genresRaw: string): MovieSummary {
  const parsed = parseTitle(rawTitle);
  return {
    movieId,
    rawTitle,
    title: parsed.display,
    alternate: parsed.alternate,
    year: parsed.year,
    genres: splitGenres(genresRaw),
    genresRaw,
    avgRating: null,
    ratingCount: null,
    signal: null,
    rank: null,
  };
}

export function fromHybrid(r: HybridRecommendation): MovieSummary {
  const m = base(r.movie_id, r.title, r.genres);
  m.rank = r.rank ?? null;
  if (typeof r.hybrid_score === "number") {
    m.signal = {
      kind: "hybrid",
      hybrid: r.hybrid_score,
      cf: r.collaborative_score ?? 0,
      content: r.content_score ?? 0,
    };
  } else if (typeof r.weighted_rating === "number") {
    // Cold-start: backend returned the popularity fallback inside the hybrid response
    m.signal = { kind: "popular", weighted: r.weighted_rating };
    m.avgRating = r.average_rating ?? null;
    m.ratingCount = r.rating_count ?? null;
  }
  return m;
}

export function fromCollaborative(r: CollaborativeRecommendation): MovieSummary {
  const m = base(r.movie_id, r.title, r.genres);
  m.rank = r.rank ?? null;
  if (typeof r.predicted_rating === "number") {
    m.signal = { kind: "collaborative", predicted: r.predicted_rating };
  } else if (typeof r.weighted_rating === "number") {
    m.signal = { kind: "popular", weighted: r.weighted_rating };
    m.avgRating = r.average_rating ?? null;
    m.ratingCount = r.rating_count ?? null;
  }
  return m;
}

export function fromPopular(r: PopularMovie): MovieSummary {
  const m = base(r.movie_id, r.title, r.genres);
  m.rank = r.rank;
  m.avgRating = r.average_rating;
  m.ratingCount = r.rating_count;
  m.signal = { kind: "popular", weighted: r.weighted_rating };
  return m;
}

export function fromSimilar(r: SimilarMovie): MovieSummary {
  const m = base(r.movie_id, r.title, r.genres);
  m.rank = r.rank;
  m.signal = { kind: "similar", similarity: r.similarity };
  return m;
}

export function fromListItem(r: MovieListItem | MovieDetail): MovieSummary {
  const m = base(r.movie_id, r.title, r.genres);
  m.avgRating = r.average_rating;
  m.ratingCount = r.rating_count;
  return m;
}

export function fromHistory(r: UserHistoryItem): MovieSummary {
  const m = base(r.movie_id, r.title, r.genres);
  m.signal = { kind: "history", userRating: r.rating };
  return m;
}

export function fromWatchlist(r: WatchlistMovie): MovieSummary {
  return base(r.movie_id, r.title, r.genres);
}

/** Top genres among a user's positively rated (>= 4) training films. */
export function likedGenres(history: UserHistoryItem[], limit = 4): string[] {
  const counts = new Map<string, number>();
  for (const item of history) {
    if (item.rating < 4) continue;
    for (const g of splitGenres(item.genres)) counts.set(g, (counts.get(g) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([g]) => g);
}

/** Human-readable reason built only from real backend scores and real history. */
export function explainSignal(movie: MovieSummary, liked: string[] = []): string | null {
  const s = movie.signal;
  if (!s) return null;
  const overlap = movie.genres.filter((g) => liked.includes(g));
  switch (s.kind) {
    case "hybrid":
      return overlap.length
        ? `Shares ${overlap.slice(0, 2).join(" & ")} with films you rated 4★+ · viewers like you est. ${s.cf.toFixed(1)}★`
        : `Viewers with similar taste est. ${s.cf.toFixed(1)}★ · content similarity ${(s.content * 100).toFixed(0)}%`;
    case "collaborative":
      return `Predicted ${s.predicted.toFixed(2)}★ from your nearest-neighbour viewers`;
    case "similar":
      return `${(s.similarity * 100).toFixed(0)}% title & genre similarity (TF-IDF cosine)`;
    case "popular":
      return movie.ratingCount
        ? `${movie.ratingCount.toLocaleString()} ratings · Bayesian score ${s.weighted.toFixed(2)}★`
        : `Bayesian score ${s.weighted.toFixed(2)}★`;
    case "history":
      return `You rated this ${s.userRating}★`;
  }
}
