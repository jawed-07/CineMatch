
import logging
import traceback
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from sklearn.metrics.pairwise import cosine_similarity


logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


app = FastAPI(
    title="CineMatch AI",
    description="Personalized movie recommendation API",
    version="0.3.1",
)


# --------------------------------------------------
# 1. Load model artifacts
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = PROJECT_ROOT / "models"

model = joblib.load(MODEL_DIR / "collaborative_model.pkl")
movies = pd.read_pickle(MODEL_DIR / "movies.pkl")
train_ratings = pd.read_pickle(MODEL_DIR / "train_ratings.pkl")

tfidf_matrix = joblib.load(MODEL_DIR / "tfidf_matrix.pkl")
movie_to_idx_raw = joblib.load(MODEL_DIR / "movie_to_idx.pkl")


# --------------------------------------------------
# 2. Prepare catalog and lookup tables
# --------------------------------------------------

catalog_movie_ids = set(
    train_ratings["movieId"].astype(int).unique()
)

movie_lookup = movies.copy()
movie_lookup["movieId"] = movie_lookup["movieId"].astype(int)
movie_lookup = movie_lookup.set_index("movieId")

movie_to_idx = {
    int(movie_id): int(index)
    for movie_id, index in movie_to_idx_raw.items()
    if 0 <= int(index) < tfidf_matrix.shape[0]
}


# --------------------------------------------------
# 3. Shared helper: build content preference scores
# --------------------------------------------------

def calculate_content_scores(user_id: int):
    user_history = train_ratings[
        train_ratings["userId"] == user_id
    ]

    if user_history.empty:
        raise HTTPException(
            status_code=404,
            detail=f"No training history found for user {user_id}",
        )

    rated_movies = user_history[
        user_history["movieId"].isin(movie_to_idx)
    ]

    if rated_movies.empty:
        raise HTTPException(
            status_code=400,
            detail="No rated movies available for content recommendations",
        )

    rated_movie_ids = rated_movies["movieId"].astype(int).tolist()

    rated_indices = [
        movie_to_idx[movie_id]
        for movie_id in rated_movie_ids
    ]

    ratings = rated_movies["rating"].to_numpy(dtype=float)
    centered_ratings = ratings - ratings.mean()

    # Build a single 2D user profile: shape (1, number_of_features).
    user_profile = (
        tfidf_matrix[rated_indices].T @ centered_ratings
    ).reshape(1, -1)

    content_scores = cosine_similarity(
        user_profile, tfidf_matrix
    ).ravel()

    return user_history, content_scores


# --------------------------------------------------
# 4. Home and health endpoints
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "project": "CineMatch AI",
        "status": "running",
        "version": "0.3.1",
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "collaborative_model_loaded": model is not None,
        "content_model_loaded": tfidf_matrix is not None,
        "movie_count": len(movie_lookup),
    }


# --------------------------------------------------
# 5. Collaborative filtering recommendations
# --------------------------------------------------

@app.get("/recommendations/{user_id}")
def get_recommendations(
    user_id: int,
    top_n: int = Query(default=10, ge=1, le=50),
):
    user_history = train_ratings[
        train_ratings["userId"] == user_id
    ]

    if user_history.empty:
        raise HTTPException(
            status_code=404,
            detail=f"No training history found for user {user_id}",
        )

    seen_movies = set(
        user_history["movieId"].astype(int)
    )

    candidates = catalog_movie_ids - seen_movies
    scored_movies = []

    for movie_id in candidates:
        if movie_id not in movie_lookup.index:
            continue

        prediction = model.predict(user_id, int(movie_id))
        movie = movie_lookup.loc[movie_id]

        scored_movies.append({
            "movie_id": int(movie_id),
            "title": str(movie["title"]),
            "genres": str(movie["genres"]),
            "predicted_rating": round(float(prediction.est), 3),
        })

    scored_movies.sort(
        key=lambda item: item["predicted_rating"],
        reverse=True,
    )

    recommendations = scored_movies[:top_n]

    return {
        "user_id": user_id,
        "count": len(recommendations),
        "model": "KNNWithMeans",
        "recommendations": recommendations,
    }


# --------------------------------------------------
# 6. Hybrid recommendation engine
# --------------------------------------------------

@app.get("/hybrid-recommendations/{user_id}")
def get_hybrid_recommendations(
    user_id: int,
    top_n: int = Query(default=10, ge=1, le=50),
    alpha: float = Query(default=0.7, ge=0.0, le=1.0),
):
    user_history, content_scores = calculate_content_scores(user_id)

    seen_movies = set(
        user_history["movieId"].astype(int)
    )

    candidates = catalog_movie_ids - seen_movies
    scored_movies = []

    for movie_id in candidates:
        if movie_id not in movie_to_idx:
            continue

        if movie_id not in movie_lookup.index:
            continue

        prediction = model.predict(user_id, int(movie_id))
        collaborative_score = float(prediction.est)

        content_score = float(
            content_scores[movie_to_idx[movie_id]]
        )

        # Initial heuristic to blend CF and content scores.
        content_rating = max(
            1.0,
            min(5.0, 3.0 + 2.0 * content_score),
        )

        hybrid_score = (
            alpha * collaborative_score
            + (1.0 - alpha) * content_rating
        )

        movie = movie_lookup.loc[movie_id]

        scored_movies.append({
            "movie_id": int(movie_id),
            "title": str(movie["title"]),
            "genres": str(movie["genres"]),
            "collaborative_score": round(collaborative_score, 3),
            "content_score": round(content_score, 3),
            "hybrid_score": round(hybrid_score, 3),
        })

    scored_movies.sort(
        key=lambda item: item["hybrid_score"],
        reverse=True,
    )

    recommendations = scored_movies[:top_n]

    return {
        "user_id": user_id,
        "count": len(recommendations),
        "model": "Hybrid KNNWithMeans + TF-IDF",
        "weights": {
            "collaborative": alpha,
            "content": round(1.0 - alpha, 2),
        },
        "recommendations": recommendations,
    }


# --------------------------------------------------
# 7. Temporary diagnostic endpoints
# --------------------------------------------------

@app.get("/debug/hybrid")
def debug_hybrid():
    return {
        "tfidf_shape": list(tfidf_matrix.shape),
        "mapping_count": len(movie_to_idx),
        "ratings_columns": list(train_ratings.columns),
        "movies_columns": list(movies.columns),
        "user_1841_ratings": int(
            (train_ratings["userId"] == 1841).sum()
        ),
        "mapped_rated_movies": int(
            train_ratings[
                (train_ratings["userId"] == 1841)
                & train_ratings["movieId"].isin(movie_to_idx)
            ].shape[0]
        ),
    }


@app.get("/debug/hybrid-calculation")
def debug_hybrid_calculation():
    try:
        user_id = 1841
        user_history, content_scores = calculate_content_scores(user_id)

        rated_movies = user_history[
            user_history["movieId"].isin(movie_to_idx)
        ]

        rated_indices = [
            movie_to_idx[int(movie_id)]
            for movie_id in rated_movies["movieId"]
        ]

        user_profile = (
            tfidf_matrix[rated_indices].T
            @ (
                rated_movies["rating"].to_numpy(dtype=float)
                - rated_movies["rating"].mean()
            )
        ).reshape(1, -1)

        return {
            "status": "success",
            "rated_movies": len(rated_indices),
            "user_profile_shape": list(user_profile.shape),
            "content_scores_shape": list(content_scores.shape),
            "sample_scores": content_scores[:5].tolist(),
        }

    except Exception as exc:
        logger.exception("Hybrid calculation diagnostic failed")
        return {
            "status": "error",
            "error_type": type(exc).__name__,
            "error": str(exc),
            "traceback": traceback.format_exc(),
        }
