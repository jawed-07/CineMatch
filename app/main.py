"""
CineMatch AI — FastAPI Backend Application.

Provides personalized collaborative, hybrid, content-similar, and popularity-based
movie recommendation endpoints backed by the verified MovieLens 1M ML pipeline.
"""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Path as ApiPath, Query
from fastapi.middleware.cors import CORSMiddleware

from app.recommender import DEFAULT_HYBRID_ALPHA, RecommenderService

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = PROJECT_ROOT / "models"
API_VERSION = "0.4.0"

_service: RecommenderService | None = None


def get_recommender() -> RecommenderService:
    """Return the singleton RecommenderService, loading it once if needed."""
    global _service
    if _service is None:
        logger.info("Loading CineMatch AI model artifacts from %s", MODEL_DIR)
        _service = RecommenderService(MODEL_DIR)
        logger.info(
            "Model artifacts loaded: %d movies, %d users",
            len(_service.movie_lookup),
            len(_service.train_by_user),
        )
    return _service


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Load ML artifacts once at application startup."""
    get_recommender()
    yield


app = FastAPI(
    title="CineMatch AI",
    description="Personalized movie recommendation API",
    version=API_VERSION,
    lifespan=lifespan,
)

# CORS configuration for local frontend development (override via CORS_ORIGINS env var)
_default_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
_env_origins = os.getenv("CORS_ORIGINS", "")
_allow_origins = (
    [origin.strip() for origin in _env_origins.split(",") if origin.strip()]
    if _env_origins.strip()
    else _default_origins
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allow_origins,
    allow_credentials="*" not in _allow_origins,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)


# --------------------------------------------------
# System endpoints
# --------------------------------------------------


@app.get("/")
def home():
    return {
        "project": "CineMatch AI",
        "status": "running",
        "version": API_VERSION,
    }


@app.get("/health")
def health_check():
    service = get_recommender()
    return {
        "status": "healthy",
        "version": API_VERSION,
        "collaborative_model_loaded": service.cf_model is not None,
        "content_model_loaded": service.tfidf_matrix is not None,
        "movie_count": len(service.movie_lookup),
        "user_count": len(service.train_by_user),
        "default_hybrid_alpha": DEFAULT_HYBRID_ALPHA,
    }


# --------------------------------------------------
# Recommendation endpoints
# --------------------------------------------------


@app.get("/recommendations/{user_id}")
def get_recommendations(
    user_id: int = ApiPath(..., ge=1, description="MovieLens user ID"),
    top_n: int = Query(default=10, ge=1, le=50),
):
    service = get_recommender()
    return service.get_collaborative_recommendations(user_id=user_id, top_n=top_n)


@app.get("/hybrid-recommendations/{user_id}")
def get_hybrid_recommendations(
    user_id: int = ApiPath(..., ge=1, description="MovieLens user ID"),
    top_n: int = Query(default=10, ge=1, le=50),
    alpha: float = Query(default=DEFAULT_HYBRID_ALPHA, ge=0.0, le=1.0),
):
    service = get_recommender()
    return service.get_hybrid_recommendations(
        user_id=user_id, top_n=top_n, alpha=alpha
    )


@app.get("/popular")
def get_popular_movies(
    top_n: int = Query(default=10, ge=1, le=50),
):
    service = get_recommender()
    movies_list = service.get_popular(top_n=top_n)
    return {
        "count": len(movies_list),
        "source": "popularity_training_only",
        "recommendations": movies_list,
    }


# --------------------------------------------------
# Movie catalog & similarity endpoints
# --------------------------------------------------


@app.get("/movies")
def list_movies(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, description="Case-insensitive title search"),
    genre: str | None = Query(default=None, description="Exact genre name filter"),
):
    service = get_recommender()
    return service.list_movies(
        page=page, page_size=page_size, search=search, genre=genre
    )


@app.get("/movies/{movie_id}")
def get_movie_details(
    movie_id: int = ApiPath(..., ge=1, description="MovieLens movie ID"),
):
    service = get_recommender()
    movie = service.get_movie(movie_id)
    if movie is None:
        raise HTTPException(status_code=404, detail=f"Movie {movie_id} not found")
    return movie


@app.get("/movies/{movie_id}/similar")
def get_similar_movies(
    movie_id: int = ApiPath(..., ge=1, description="MovieLens movie ID"),
    top_n: int = Query(default=10, ge=1, le=50),
):
    service = get_recommender()
    result = service.get_similar_movies(movie_id=movie_id, top_n=top_n)
    if result is None:
        raise HTTPException(status_code=404, detail=f"Movie {movie_id} not found")
    return result


# --------------------------------------------------
# User history endpoint
# --------------------------------------------------


@app.get("/users/{user_id}/history")
def get_user_history(
    user_id: int = ApiPath(..., ge=1, description="MovieLens user ID"),
    limit: int = Query(default=50, ge=1, le=500),
):
    service = get_recommender()
    return service.get_user_history(user_id=user_id, limit=limit)
