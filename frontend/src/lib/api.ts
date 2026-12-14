import type {
  CollaborativeResponse,
  HealthResponse,
  HybridResponse,
  MovieDetail,
  MovieListResponse,
  PopularResponse,
  SimilarMoviesResponse,
  UserHistoryResponse,
} from "@/types/cinematch";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

async function fetchApi<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.headers || {}),
    },
  });

  if (!response.ok) {
    let detail = `API request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.detail) {
        detail = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // keep default status error
    }
    throw new Error(detail);
  }

  return response.json() as Promise<T>;
}

export const cinematchApi = {
  baseUrl: API_BASE_URL,

  getHealth: () => fetchApi<HealthResponse>("/health"),

  getHybridRecommendations: (userId: number, topN = 12, alpha = 0.5) =>
    fetchApi<HybridResponse>(
      `/hybrid-recommendations/${userId}?top_n=${topN}&alpha=${alpha}`
    ),

  getCollaborativeRecommendations: (userId: number, topN = 12) =>
    fetchApi<CollaborativeResponse>(
      `/recommendations/${userId}?top_n=${topN}`
    ),

  getPopular: (topN = 12) =>
    fetchApi<PopularResponse>(`/popular?top_n=${topN}`),

  getMovies: (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    genre?: string;
  }) => {
    const query = new URLSearchParams();
    query.set("page", String(params.page ?? 1));
    query.set("page_size", String(params.pageSize ?? 24));
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.genre?.trim()) query.set("genre", params.genre.trim());
    return fetchApi<MovieListResponse>(`/movies?${query.toString()}`);
  },

  getMovieDetail: (movieId: number) =>
    fetchApi<MovieDetail>(`/movies/${movieId}`),

  getSimilarMovies: (movieId: number, topN = 10) =>
    fetchApi<SimilarMoviesResponse>(`/movies/${movieId}/similar?top_n=${topN}`),

  getUserHistory: (userId: number, limit = 100) =>
    fetchApi<UserHistoryResponse>(`/users/${userId}/history?limit=${limit}`),
};
