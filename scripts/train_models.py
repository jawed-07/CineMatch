"""
CineMatch AI — Reusable Model Training & Artifact Verification Script.

Loads MovieLens 1M data, validates data integrity, creates a reproducible
80/20 train/test split (random_state=42), trains or reuses the Surprise
KNNWithMeans collaborative filtering model, builds the TF-IDF content model,
and saves/verifies all artifacts in models/.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

os.environ.setdefault(
    "SURPRISE_DATA_FOLDER",
    os.path.join(tempfile.gettempdir(), "surprise_data"),
)

import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import train_test_split
from surprise import Dataset, KNNWithMeans, Reader

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data" / "ml-1m"
MODEL_DIR = PROJECT_ROOT / "models"

RANDOM_SEED = 42
TEST_SIZE = 0.20
CF_CONFIG = {
    "k": 20,
    "min_k": 3,
    "sim_options": {"name": "cosine", "user_based": True},
}


def load_and_validate_data(data_dir: Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Load ratings.csv and movies.csv and run integrity checks."""
    ratings_path = data_dir / "ratings.csv"
    movies_path = data_dir / "movies.csv"

    if not ratings_path.exists() or not movies_path.exists():
        raise FileNotFoundError(
            f"Dataset files not found in {data_dir}. "
            "Expected ratings.csv and movies.csv."
        )

    ratings = pd.read_csv(ratings_path)
    movies = pd.read_csv(movies_path)

    if ratings.isnull().any().any():
        raise ValueError("Missing values detected in ratings.csv")
    if movies.isnull().any().any():
        raise ValueError("Missing values detected in movies.csv")
    if ratings.duplicated(subset=["userId", "movieId"]).any():
        raise ValueError("Duplicate (userId, movieId) pairs detected in ratings.csv")
    if movies["movieId"].duplicated().any():
        raise ValueError("Duplicate movieId values detected in movies.csv")
    if not ratings["rating"].between(1, 5).all():
        raise ValueError("Ratings outside valid [1, 5] range detected")

    missing_movies = set(ratings["movieId"].unique()) - set(movies["movieId"].unique())
    if missing_movies:
        raise ValueError(f"{len(missing_movies)} rated movieIds missing from movies.csv")

    print(
        f"Validated dataset: {len(ratings):,} ratings, "
        f"{ratings['userId'].nunique():,} users, "
        f"{len(movies):,} catalog movies "
        f"({ratings['movieId'].nunique():,} rated)."
    )
    return ratings, movies


def build_content_model(movies: pd.DataFrame):
    """Build TF-IDF content matrix and movieId -> row index mapping."""
    movies = movies.copy()
    movies["content"] = (
        movies["title"].fillna("").str.replace(r"\(\d{4}\)", "", regex=True)
        + " "
        + movies["genres"].fillna("").str.replace("|", " ", regex=False)
    )

    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
    tfidf_matrix = vectorizer.fit_transform(movies["content"])

    movie_to_idx = {
        int(movie_id): int(idx)
        for idx, movie_id in enumerate(movies["movieId"])
    }
    return movies, tfidf_matrix, movie_to_idx


def is_existing_cf_valid(model_path: Path, expected_ratings: int) -> bool:
    """Check whether an existing collaborative_model.pkl matches config and split."""
    if not model_path.exists():
        return False
    try:
        model = joblib.load(model_path)
    except Exception as exc:
        print(f"Existing collaborative model could not be loaded ({exc}); will retrain.")
        return False

    if not isinstance(model, KNNWithMeans):
        return False
    if model.k != CF_CONFIG["k"] or model.min_k != CF_CONFIG["min_k"]:
        return False
    if model.sim_options.get("name") != CF_CONFIG["sim_options"]["name"]:
        return False
    if model.sim_options.get("user_based") != CF_CONFIG["sim_options"]["user_based"]:
        return False
    if model.trainset.n_ratings != expected_ratings:
        return False
    return True


def train_collaborative_model(train_ratings: pd.DataFrame) -> KNNWithMeans:
    """Train Surprise KNNWithMeans on training ratings."""
    reader = Reader(rating_scale=(1, 5))
    train_data = Dataset.load_from_df(
        train_ratings[["userId", "movieId", "rating"]],
        reader,
    )
    trainset = train_data.build_full_trainset()

    model = KNNWithMeans(
        k=CF_CONFIG["k"],
        min_k=CF_CONFIG["min_k"],
        sim_options=CF_CONFIG["sim_options"],
        verbose=False,
    )
    model.fit(trainset)
    return model


def main() -> int:
    parser = argparse.ArgumentParser(description="Train/verify CineMatch AI models.")
    parser.add_argument(
        "--retrain",
        action="store_true",
        help="Force retraining of collaborative_model.pkl even if valid artifact exists.",
    )
    args = parser.parse_args()

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    ratings, movies = load_and_validate_data(DATA_DIR)

    train_ratings, test_ratings = train_test_split(
        ratings,
        test_size=TEST_SIZE,
        random_state=RANDOM_SEED,
    )
    print(
        f"Reproducible split (seed={RANDOM_SEED}): "
        f"{len(train_ratings):,} train, {len(test_ratings):,} test ratings."
    )

    cf_path = MODEL_DIR / "collaborative_model.pkl"
    if not args.retrain and is_existing_cf_valid(cf_path, len(train_ratings)):
        print(f"Reusing existing valid collaborative model: {cf_path}")
        cf_model = joblib.load(cf_path)
    else:
        print("Training KNNWithMeans collaborative filtering model...")
        cf_model = train_collaborative_model(train_ratings)
        joblib.dump(cf_model, cf_path)
        print(f"Saved collaborative model to {cf_path}")

    movies_enriched, tfidf_matrix, movie_to_idx = build_content_model(movies)
    print(f"Built TF-IDF content matrix with shape {tfidf_matrix.shape}")

    if tfidf_matrix.shape[0] != len(movies_enriched):
        raise AssertionError("TF-IDF row count does not match movie catalog length")
    if len(movie_to_idx) != len(movies_enriched):
        raise AssertionError("movie_to_idx length does not match movie catalog length")

    joblib.dump(tfidf_matrix, MODEL_DIR / "tfidf_matrix.pkl")
    movies_enriched.to_pickle(MODEL_DIR / "movies.pkl")
    joblib.dump(movie_to_idx, MODEL_DIR / "movie_to_idx.pkl")
    train_ratings.to_pickle(MODEL_DIR / "train_ratings.pkl")

    metadata_path = MODEL_DIR / "metadata.json"
    existing_meta = {}
    if metadata_path.exists():
        try:
            existing_meta = json.loads(metadata_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            existing_meta = {}

    metadata = {
        **existing_meta,
        "project": "CineMatch AI",
        "dataset": "MovieLens 1M",
        "dataset_stats": {
            "total_ratings": int(len(ratings)),
            "train_ratings": int(len(train_ratings)),
            "test_ratings": int(len(test_ratings)),
            "users": int(ratings["userId"].nunique()),
            "catalog_movies": int(len(movies_enriched)),
            "rated_movies": int(ratings["movieId"].nunique()),
        },
        "split": {
            "method": "sklearn.model_selection.train_test_split",
            "test_size": TEST_SIZE,
            "random_state": RANDOM_SEED,
        },
        "collaborative_model": {
            "type": "KNNWithMeans",
            "library": "scikit-surprise",
            "k": CF_CONFIG["k"],
            "min_k": CF_CONFIG["min_k"],
            "sim_options": CF_CONFIG["sim_options"],
            "trainset_users": int(cf_model.trainset.n_users),
            "trainset_items": int(cf_model.trainset.n_items),
            "trainset_ratings": int(cf_model.trainset.n_ratings),
        },
        "content_model": {
            "type": "TfidfVectorizer",
            "stop_words": "english",
            "ngram_range": [1, 2],
            "matrix_shape": list(tfidf_matrix.shape),
        },
        "version": "0.2.0",
    }

    metadata_path.write_text(json.dumps(metadata, indent=4), encoding="utf-8")
    print("All model artifacts verified and saved successfully.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
