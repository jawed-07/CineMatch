export interface HealthResponse {
  status: string;
  version: string;
  collaborative_model_loaded: boolean;
  content_model_loaded: boolean;
  movie_count: number;
  user_count: number;
  default_hybrid_alpha: number;
}

export interface HybridRecommendation {
  rank: number;
  movie_id: number;
  title: string;
  genres: string;
  collaborative_score?: number;
  content_score?: number;
  hybrid_score?: number;
  average_rating?: number;
  rating_count?: number;
  weighted_rating?: number;
}

export interface HybridResponse {
  user_id: number;
  count: number;
  model: string;
  source: "hybrid" | "popularity_fallback" | "collaborative_fallback";
  is_cold_start: boolean;
  weights: {
    collaborative: number;
    content: number;
  };
  recommendations: HybridRecommendation[];
}

export interface CollaborativeRecommendation {
  rank: number;
  movie_id: number;
  title: string;
  genres: string;
  predicted_rating?: number;
  average_rating?: number;
  rating_count?: number;
  weighted_rating?: number;
}

export interface CollaborativeResponse {
  user_id: number;
  count: number;
  model: string;
  source: "collaborative" | "popularity_fallback";
  is_cold_start: boolean;
  recommendations: CollaborativeRecommendation[];
}

export interface PopularMovie {
  rank: number;
  movie_id: number;
  title: string;
  genres: string;
  average_rating: number;
  rating_count: number;
  weighted_rating: number;
}

export interface PopularResponse {
  count: number;
  source: string;
  recommendations: PopularMovie[];
}

export interface MovieListItem {
  movie_id: number;
  title: string;
  genres: string;
  rating_count: number;
  average_rating: number | null;
}

export interface MovieListResponse {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  movies: MovieListItem[];
}

export interface MovieDetail {
  movie_id: number;
  title: string;
  genres: string;
  genres_list: string[];
  rating_count: number;
  average_rating: number | null;
}

export interface SimilarMovie {
  rank: number;
  movie_id: number;
  title: string;
  genres: string;
  similarity: number;
}

export interface SimilarMoviesResponse {
  movie_id: number;
  title: string;
  genres: string;
  count: number;
  similar_movies: SimilarMovie[];
}

export interface UserHistoryItem {
  movie_id: number;
  title: string;
  genres: string;
  rating: number;
  timestamp: number;
}

export interface UserHistoryResponse {
  user_id: number;
  is_known_user: boolean;
  total_ratings: number;
  count: number;
  history: UserHistoryItem[];
}

export interface WatchlistMovie {
  movie_id: number;
  title: string;
  genres: string;
  added_at: number;
  score?: number | null;
}

/** Artwork resolved server-side from TMDB (see app/api/artwork/route.ts). */
export interface Artwork {
  tmdbId: number;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string | null;
  tmdbRating: number | null;
  tmdbVotes: number | null;
}
