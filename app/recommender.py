"""
CineMatch AI — Recommender Service.

Loads trained ML artifacts once at startup, precomputes fast lookup structures,
and implements collaborative, content-based, popularity-fallback, and validated
hybrid recommendations (alpha=0.5, liked>=4.0 profile, normalized CF scores).
"""

from __future__ import annotations

import json
import os
import tempfile
from pathlib import Path
from typing import Any

os.environ.setdefault(
    "SURPRISE_DATA_FOLDER",
    os.path.join(tempfile.gettempdir(), "surprise_data"),
)

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics.pairwise import cosine_similarity

RELEVANCE_THRESHOLD = 4.0
DEFAULT_HYBRID_ALPHA = 0.5
POPULARITY_MIN_RATINGS = 100


class RecommenderService:
    """In-memory recommendation engine backed by pre-trained MovieLens 1M artifacts."""

    def __init__(self, model_dir: Path) -> None:
        self.model_dir = model_dir
        self.cf_model = joblib.load(model_dir / "collaborative_model.pkl")
        self.movies_df: pd.DataFrame = pd.read_pickle(model_dir / "movies.pkl")
        self.train_ratings: pd.DataFrame = pd.read_pickle(model_dir / "train_ratings.pkl")
        self.tfidf_matrix = joblib.load(model_dir / "tfidf_matrix.pkl")
        movie_to_idx_raw: dict[Any, Any] = joblib.load(model_dir / "movie_to_idx.pkl")

        metadata_path = model_dir / "metadata.json"
        self.metadata: dict[str, Any] = (
            json.loads(metadata_path.read_text(encoding="utf-8"))
            if metadata_path.exists()
            else {}
        )

        # Normalize movies DataFrame and build O(1) lookup dict
        self.movies_df = self.movies_df.copy()
        self.movies_df["movieId"] = self.movies_df["movieId"].astype(int)
        self.movies_df["genres_list"] = (
            self.movies_df["genres"].fillna("").apply(lambda g: g.split("|") if g else [])
        )

        self.movie_lookup: dict[int, dict[str, Any]] = {
            int(row.movieId): {
                "movie_id": int(row.movieId),
                "title": str(row.title),
                "genres": str(row.genres),
                "genres_list": list(row.genres_list),
            }
            for row in self.movies_df.itertuples(index=False)
        }

        self.movie_to_idx: dict[int, int] = {
            int(mid): int(idx)
            for mid, idx in movie_to_idx_raw.items()
            if 0 <= int(idx) < self.tfidf_matrix.shape[0]
        }

        # Pre-index training history by userId for O(1) lookup
        self.train_ratings = self.train_ratings.copy()
        self.train_ratings["userId"] = self.train_ratings["userId"].astype(int)
        self.train_ratings["movieId"] = self.train_ratings["movieId"].astype(int)

        self.train_by_user: dict[int, pd.DataFrame] = {
            int(uid): grp for uid, grp in self.train_ratings.groupby("userId")
        }
        self.seen_by_user: dict[int, set[int]] = {
            uid: set(grp["movieId"].tolist()) for uid, grp in self.train_by_user.items()
        }

        train_movie_ids = {int(mid) for mid in self.train_ratings["movieId"].unique()}
        self.catalog_movie_ids: list[int] = sorted(
            train_movie_ids & set(self.movie_lookup.keys())
        )
        self.hybrid_catalog_ids: list[int] = sorted(
            train_movie_ids & set(self.movie_lookup.keys()) & set(self.movie_to_idx.keys())
        )

        # Precompute training-only movie statistics and Bayesian popularity ranking
        self.movie_stats: dict[int, dict[str, float | int]] = {}
        stats_df = (
            self.train_ratings.groupby("movieId")["rating"]
            .agg(average_rating="mean", rating_count="count")
            .reset_index()
        )
        global_mean = float(self.train_ratings["rating"].mean())
        stats_df["weighted_rating"] = (
            (stats_df["rating_count"] / (stats_df["rating_count"] + POPULARITY_MIN_RATINGS))
            * stats_df["average_rating"]
            + (POPULARITY_MIN_RATINGS / (stats_df["rating_count"] + POPULARITY_MIN_RATINGS))
            * global_mean
        )
        for row in stats_df.itertuples(index=False):
            self.movie_stats[int(row.movieId)] = {
                "rating_count": int(row.rating_count),
                "average_rating": round(float(row.average_rating), 4),
                "weighted_rating": round(float(row.weighted_rating), 4),
            }

        popular_df = (
            stats_df[stats_df["rating_count"] >= POPULARITY_MIN_RATINGS]
            .sort_values(["weighted_rating", "rating_count"], ascending=[False, False])
        )
        self.popular_movies: list[dict[str, Any]] = []
        for rank, row in enumerate(popular_df.itertuples(index=False), start=1):
            mid = int(row.movieId)
            info = self.movie_lookup.get(mid)
            if info is None:
                continue
            self.popular_movies.append(
                {
                    "rank": rank,
                    "movie_id": mid,
                    "title": info["title"],
                    "genres": info["genres"],
                    "average_rating": round(float(row.average_rating), 4),
                    "rating_count": int(row.rating_count),
                    "weighted_rating": round(float(row.weighted_rating), 4),
                }
            )

    def get_popular(self, top_n: int = 10) -> list[dict[str, Any]]:
        """Return top-N popular movies computed strictly from training data."""
        return [dict(item) for item in self.popular_movies[:top_n]]

    def _compute_liked_profile(self, user_history: pd.DataFrame) -> np.ndarray | None:
        """Build mean TF-IDF profile from positively rated movies (rating >= 4.0)."""
        liked = user_history[user_history["rating"] >= RELEVANCE_THRESHOLD]
        if liked.empty:
            liked = user_history.nlargest(5, "rating")

        liked_indices = [
            self.movie_to_idx[mid]
            for mid in liked["movieId"].tolist()
            if mid in self.movie_to_idx
        ]
        if not liked_indices:
            return None

        return np.asarray(self.tfidf_matrix[liked_indices].mean(axis=0))

    def get_collaborative_recommendations(
        self, user_id: int, top_n: int = 10
    ) -> dict[str, Any]:
        """Generate collaborative filtering recommendations with cold-start fallback."""
        if user_id not in self.train_by_user:
            return {
                "user_id": user_id,
                "count": min(top_n, len(self.popular_movies)),
                "model": "PopularityFallback",
                "source": "popularity_fallback",
                "is_cold_start": True,
                "recommendations": self.get_popular(top_n),
            }

        seen = self.seen_by_user[user_id]
        candidates = [mid for mid in self.catalog_movie_ids if mid not in seen]

        scored: list[dict[str, Any]] = []
        for mid in candidates:
            pred = self.cf_model.predict(user_id, mid)
            est = float(np.clip(pred.est, 1.0, 5.0))
            info = self.movie_lookup[mid]
            scored.append(
                {
                    "movie_id": mid,
                    "title": info["title"],
                    "genres": info["genres"],
                    "predicted_rating": round(est, 4),
                }
            )

        scored.sort(key=lambda item: item["predicted_rating"], reverse=True)
        top_recs = scored[:top_n]
        for rank, item in enumerate(top_recs, start=1):
            item["rank"] = rank

        return {
            "user_id": user_id,
            "count": len(top_recs),
            "model": "KNNWithMeans",
            "source": "collaborative",
            "is_cold_start": False,
            "recommendations": top_recs,
        }

    def get_hybrid_recommendations(
        self,
        user_id: int,
        top_n: int = 10,
        alpha: float = DEFAULT_HYBRID_ALPHA,
    ) -> dict[str, Any]:
        """Generate validated hybrid recommendations with graceful fallbacks."""
        user_history = self.train_by_user.get(user_id)
        if user_history is None or user_history.empty:
            fallback = self.get_popular(top_n)
            return {
                "user_id": user_id,
                "count": len(fallback),
                "model": "Hybrid KNNWithMeans + TF-IDF",
                "source": "popularity_fallback",
                "is_cold_start": True,
                "weights": {
                    "collaborative": round(alpha, 4),
                    "content": round(1.0 - alpha, 4),
                },
                "recommendations": fallback,
            }

        seen = self.seen_by_user[user_id]
        candidates = [mid for mid in self.hybrid_catalog_ids if mid not in seen]
        if not candidates:
            return {
                "user_id": user_id,
                "count": 0,
                "model": "Hybrid KNNWithMeans + TF-IDF",
                "source": "hybrid",
                "is_cold_start": False,
                "weights": {
                    "collaborative": round(alpha, 4),
                    "content": round(1.0 - alpha, 4),
                },
                "recommendations": [],
            }

        cf_scores = np.array(
            [float(self.cf_model.predict(user_id, mid).est) for mid in candidates],
            dtype=float,
        )
        cf_norm = (np.clip(cf_scores, 1.0, 5.0) - 1.0) / 4.0

        user_profile = self._compute_liked_profile(user_history)
        if user_profile is not None:
            cand_indices = [self.movie_to_idx[mid] for mid in candidates]
            content_scores = cosine_similarity(
                user_profile, self.tfidf_matrix[cand_indices]
            ).ravel()
            content_scores = np.nan_to_num(content_scores, nan=0.0, posinf=1.0, neginf=0.0)
            effective_alpha = alpha
            source = "hybrid"
        else:
            content_scores = np.zeros(len(candidates), dtype=float)
            effective_alpha = 1.0
            source = "collaborative_fallback"

        hybrid_scores = effective_alpha * cf_norm + (1.0 - effective_alpha) * content_scores
        hybrid_scores = np.nan_to_num(hybrid_scores, nan=0.0)

        top_indices = np.argsort(hybrid_scores)[::-1][:top_n]
        recommendations: list[dict[str, Any]] = []
        for rank, idx in enumerate(top_indices, start=1):
            mid = candidates[int(idx)]
            info = self.movie_lookup[mid]
            recommendations.append(
                {
                    "rank": rank,
                    "movie_id": mid,
                    "title": info["title"],
                    "genres": info["genres"],
                    "collaborative_score": round(float(cf_scores[idx]), 4),
                    "content_score": round(float(content_scores[idx]), 4),
                    "hybrid_score": round(float(hybrid_scores[idx]), 4),
                }
            )

        return {
            "user_id": user_id,
            "count": len(recommendations),
            "model": "Hybrid KNNWithMeans + TF-IDF",
            "source": source,
            "is_cold_start": False,
            "weights": {
                "collaborative": round(effective_alpha, 4),
                "content": round(1.0 - effective_alpha, 4),
            },
            "recommendations": recommendations,
        }

    def list_movies(
        self,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
        genre: str | None = None,
    ) -> dict[str, Any]:
        """Return paginated movie catalog with optional title search and genre filter."""
        filtered = self.movies_df

        if search and search.strip():
            q = search.strip()
            filtered = filtered[
                filtered["title"].str.contains(q, case=False, regex=False, na=False)
            ]

        if genre and genre.strip():
            g_lower = genre.strip().lower()
            filtered = filtered[
                filtered["genres_list"].apply(
                    lambda gs: any(item.lower() == g_lower for item in gs)
                )
            ]

        total = int(len(filtered))
        total_pages = max(1, (total + page_size - 1) // page_size)
        start = (page - 1) * page_size
        page_df = filtered.iloc[start : start + page_size]

        items = []
        for row in page_df.itertuples(index=False):
            mid = int(row.movieId)
            stats = self.movie_stats.get(mid, {"rating_count": 0, "average_rating": None})
            items.append(
                {
                    "movie_id": mid,
                    "title": str(row.title),
                    "genres": str(row.genres),
                    "rating_count": stats["rating_count"],
                    "average_rating": stats["average_rating"],
                }
            )

        return {
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": total_pages,
            "movies": items,
        }

    def get_movie(self, movie_id: int) -> dict[str, Any] | None:
        """Return details for a single movie, or None if not found."""
        info = self.movie_lookup.get(movie_id)
        if info is None:
            return None
        stats = self.movie_stats.get(movie_id, {"rating_count": 0, "average_rating": None})
        return {
            "movie_id": info["movie_id"],
            "title": info["title"],
            "genres": info["genres"],
            "genres_list": info["genres_list"],
            "rating_count": stats["rating_count"],
            "average_rating": stats["average_rating"],
        }

    def get_similar_movies(
        self, movie_id: int, top_n: int = 10
    ) -> dict[str, Any] | None:
        """Return top-N content-similar movies, excluding the source movie itself."""
        source_info = self.movie_lookup.get(movie_id)
        if source_info is None or movie_id not in self.movie_to_idx:
            return None

        source_idx = self.movie_to_idx[movie_id]
        similarities = cosine_similarity(
            self.tfidf_matrix[source_idx], self.tfidf_matrix
        ).ravel()
        similarities = np.nan_to_num(similarities, nan=0.0)
        similarities[source_idx] = -1.0  # Exclude the source movie itself

        top_indices = np.argsort(similarities)[::-1][:top_n]
        similar_items: list[dict[str, Any]] = []
        for rank, idx in enumerate(top_indices, start=1):
            row = self.movies_df.iloc[int(idx)]
            mid = int(row["movieId"])
            if mid == movie_id:
                continue
            similar_items.append(
                {
                    "rank": rank,
                    "movie_id": mid,
                    "title": str(row["title"]),
                    "genres": str(row["genres"]),
                    "similarity": round(float(similarities[idx]), 4),
                }
            )

        return {
            "movie_id": movie_id,
            "title": source_info["title"],
            "genres": source_info["genres"],
            "count": len(similar_items),
            "similar_movies": similar_items,
        }

    def get_user_history(self, user_id: int, limit: int = 50) -> dict[str, Any]:
        """Return training-only rating history for a user, handling unknown users gracefully."""
        user_history = self.train_by_user.get(user_id)
        if user_history is None or user_history.empty:
            return {
                "user_id": user_id,
                "is_known_user": False,
                "total_ratings": 0,
                "count": 0,
                "history": [],
            }

        sorted_hist = user_history.sort_values(
            ["rating", "timestamp"], ascending=[False, False]
        ).head(limit)

        items = []
        for row in sorted_hist.itertuples(index=False):
            mid = int(row.movieId)
            info = self.movie_lookup.get(mid)
            items.append(
                {
                    "movie_id": mid,
                    "title": info["title"] if info else "Unknown",
                    "genres": info["genres"] if info else "",
                    "rating": int(row.rating),
                    "timestamp": int(row.timestamp),
                }
            )

        return {
            "user_id": user_id,
            "is_known_user": True,
            "total_ratings": int(len(user_history)),
            "count": len(items),
            "history": items,
        }
