"""
CineMatch AI — Reusable Model Evaluation & Validation Script.

Evaluates:
1. Rating prediction accuracy (MAE, RMSE) on the full held-out test set
   for Global Mean, Movie Mean, Collaborative Filtering (KNNWithMeans),
   and Hybrid models.
2. Hyperparameter validation for hybrid alpha in [0.0, 0.3, 0.5, 0.7, 0.9, 1.0]
   on a validation user split (disjoint from the final ranking test users).
3. Top-10 ranking metrics (Precision@10, Recall@10, NDCG@10) with relevance
   threshold rating >= 4.0 on held-out test users.
4. Sample recommendations and edge-case checks (e.g., User 1841, cold-start user).
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
import time
from pathlib import Path

os.environ.setdefault(
    "SURPRISE_DATA_FOLDER",
    os.path.join(tempfile.gettempdir(), "surprise_data"),
)

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.model_selection import train_test_split
from surprise import accuracy

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data" / "ml-1m"
MODEL_DIR = PROJECT_ROOT / "models"

RANDOM_SEED = 42
TEST_SIZE = 0.20
RELEVANCE_THRESHOLD = 4.0
TOP_K = 10
ALPHA_GRID = [0.0, 0.3, 0.5, 0.7, 0.9, 1.0]


def compute_content_profile(
    user_history: pd.DataFrame,
    tfidf_matrix,
    movie_to_idx: dict[int, int],
) -> np.ndarray | None:
    """Build a normalized TF-IDF user profile from positively rated movies."""
    if user_history.empty:
        return None

    liked = user_history[user_history["rating"] >= RELEVANCE_THRESHOLD]
    if liked.empty:
        liked = user_history.nlargest(5, "rating")

    liked_indices = [
        movie_to_idx[int(mid)]
        for mid in liked["movieId"]
        if int(mid) in movie_to_idx
    ]
    if not liked_indices:
        return None

    return np.asarray(tfidf_matrix[liked_indices].mean(axis=0))


def recommend_hybrid(
    user_id: int,
    train_ratings: pd.DataFrame,
    movies: pd.DataFrame,
    cf_model,
    tfidf_matrix,
    movie_to_idx: dict[int, int],
    popular_fallback: pd.DataFrame,
    top_n: int = TOP_K,
    alpha: float = 0.5,
) -> pd.DataFrame:
    """Generate top-N hybrid recommendations with graceful cold-start fallbacks."""
    user_history = train_ratings[train_ratings["userId"] == user_id]
    if user_history.empty:
        return popular_fallback.head(top_n).copy()

    seen_movies = set(user_history["movieId"].astype(int))
    catalog = sorted(set(train_ratings["movieId"].astype(int).unique()) & set(movie_to_idx.keys()))
    candidates = [mid for mid in catalog if mid not in seen_movies]
    if not candidates:
        return pd.DataFrame()

    cf_scores = np.array(
        [float(cf_model.predict(int(user_id), int(mid)).est) for mid in candidates],
        dtype=float,
    )
    cf_norm = (np.clip(cf_scores, 1.0, 5.0) - 1.0) / 4.0

    user_profile = compute_content_profile(user_history, tfidf_matrix, movie_to_idx)
    if user_profile is not None:
        cand_indices = [movie_to_idx[mid] for mid in candidates]
        content_scores = cosine_similarity(user_profile, tfidf_matrix[cand_indices]).ravel()
        content_scores = np.nan_to_num(content_scores, nan=0.0, posinf=1.0, neginf=0.0)
        effective_alpha = alpha
    else:
        content_scores = np.zeros(len(candidates), dtype=float)
        effective_alpha = 1.0

    hybrid_scores = effective_alpha * cf_norm + (1.0 - effective_alpha) * content_scores
    hybrid_scores = np.nan_to_num(hybrid_scores, nan=0.0)

    df = pd.DataFrame(
        {
            "movieId": candidates,
            "cf_score": cf_scores,
            "content_score": content_scores,
            "hybrid_score": hybrid_scores,
        }
    )
    df = df.nlargest(top_n, "hybrid_score").merge(
        movies[["movieId", "title", "genres"]],
        on="movieId",
        how="left",
    )
    df.insert(0, "rank", range(1, len(df) + 1))
    return df.reset_index(drop=True)


def build_popular_fallback(
    train_ratings: pd.DataFrame,
    movies: pd.DataFrame,
    min_ratings: int = 100,
) -> pd.DataFrame:
    """Compute Bayesian weighted popularity ranking from training data only."""
    stats = (
        train_ratings.groupby("movieId")["rating"]
        .agg(average_rating="mean", rating_count="count")
        .reset_index()
    )
    global_mean = float(train_ratings["rating"].mean())
    stats["weighted_rating"] = (
        (stats["rating_count"] / (stats["rating_count"] + min_ratings)) * stats["average_rating"]
        + (min_ratings / (stats["rating_count"] + min_ratings)) * global_mean
    )
    pop = (
        stats[stats["rating_count"] >= min_ratings]
        .merge(movies[["movieId", "title", "genres"]], on="movieId", how="left")
        .sort_values("weighted_rating", ascending=False)
        .reset_index(drop=True)
    )
    pop.insert(0, "rank", range(1, len(pop) + 1))
    return pop


def precompute_user_scores(
    user_ids: list[int],
    train_by_user: dict[int, pd.DataFrame],
    relevant_by_user: dict[int, set[int]],
    catalog: list[int],
    cf_model,
    tfidf_matrix,
    movie_to_idx: dict[int, int],
) -> list[tuple[int, list[int], set[int], np.ndarray, np.ndarray]]:
    """Precompute CF and content scores once per user for fast evaluation."""
    precomputed = []
    for uid in user_ids:
        hist = train_by_user.get(uid)
        if hist is None or hist.empty:
            continue
        seen = set(hist["movieId"].astype(int))
        candidates = [m for m in catalog if m not in seen]
        relevant = relevant_by_user.get(uid, set()) & set(candidates)
        if not relevant or not candidates:
            continue

        cf_scores = np.array(
            [float(cf_model.predict(int(uid), int(m)).est) for m in candidates],
            dtype=float,
        )
        profile = compute_content_profile(hist, tfidf_matrix, movie_to_idx)
        if profile is not None:
            cand_idx = [movie_to_idx[m] for m in candidates]
            content_scores = cosine_similarity(profile, tfidf_matrix[cand_idx]).ravel()
            content_scores = np.nan_to_num(content_scores, nan=0.0)
        else:
            content_scores = np.zeros(len(candidates), dtype=float)

        precomputed.append((uid, candidates, relevant, cf_scores, content_scores))
    return precomputed


def score_ranking_metrics(
    precomputed: list[tuple[int, list[int], set[int], np.ndarray, np.ndarray]],
    alpha: float,
    k: int = TOP_K,
) -> dict[str, float]:
    """Compute Precision@K, Recall@K, and NDCG@K for a given alpha."""
    precisions, recalls, ndcgs = [], [], []
    for _, candidates, relevant, cf_scores, content_scores in precomputed:
        cf_norm = (np.clip(cf_scores, 1.0, 5.0) - 1.0) / 4.0
        scores = alpha * cf_norm + (1.0 - alpha) * content_scores
        top_idx = np.argsort(scores)[::-1][:k]
        top_movies = [candidates[i] for i in top_idx]

        hits = np.array([1 if m in relevant else 0 for m in top_movies], dtype=float)
        precisions.append(hits.sum() / k)
        recalls.append(hits.sum() / len(relevant))

        dcg = float(np.sum(hits / np.log2(np.arange(2, len(hits) + 2))))
        ideal = min(len(relevant), k)
        idcg = float(np.sum(1.0 / np.log2(np.arange(2, ideal + 2))))
        ndcgs.append(dcg / idcg if idcg > 0 else 0.0)

    return {
        f"Precision@{k}": float(np.mean(precisions)),
        f"Recall@{k}": float(np.mean(recalls)),
        f"NDCG@{k}": float(np.mean(ndcgs)),
        "Evaluated Users": len(precisions),
    }


def score_popularity_ranking(
    precomputed: list[tuple[int, list[int], set[int], np.ndarray, np.ndarray]],
    popular_order: list[int],
    k: int = TOP_K,
) -> dict[str, float]:
    """Evaluate popularity baseline ranking on the exact same user set."""
    precisions, recalls, ndcgs = [], [], []
    for _, candidates, relevant, _, _ in precomputed:
        cand_set = set(candidates)
        top_movies = [m for m in popular_order if m in cand_set][:k]

        hits = np.array([1 if m in relevant else 0 for m in top_movies], dtype=float)
        precisions.append(hits.sum() / k)
        recalls.append(hits.sum() / len(relevant))

        dcg = float(np.sum(hits / np.log2(np.arange(2, len(hits) + 2))))
        ideal = min(len(relevant), k)
        idcg = float(np.sum(1.0 / np.log2(np.arange(2, ideal + 2))))
        ndcgs.append(dcg / idcg if idcg > 0 else 0.0)

    return {
        f"Precision@{k}": float(np.mean(precisions)),
        f"Recall@{k}": float(np.mean(recalls)),
        f"NDCG@{k}": float(np.mean(ndcgs)),
        "Evaluated Users": len(precisions),
    }


def evaluate_rating_predictions(
    train_ratings: pd.DataFrame,
    test_ratings: pd.DataFrame,
    cf_model,
    tfidf_matrix,
    movie_to_idx: dict[int, int],
    best_alpha: float,
) -> dict[str, dict[str, float]]:
    """Evaluate MAE and RMSE on the full held-out test set."""
    y_true = test_ratings["rating"].to_numpy(dtype=float)

    # 1. Global Mean Baseline
    global_mean = float(train_ratings["rating"].mean())
    gm_pred = np.full(len(y_true), global_mean)

    # 2. Movie Mean Baseline
    movie_means = train_ratings.groupby("movieId")["rating"].mean()
    mm_pred = test_ratings["movieId"].map(movie_means).fillna(global_mean).clip(1.0, 5.0).to_numpy()

    # 3. Collaborative Filtering (KNNWithMeans)
    testset = list(test_ratings[["userId", "movieId", "rating"]].itertuples(index=False, name=None))
    cf_preds_obj = cf_model.test(testset)
    cf_mae = float(accuracy.mae(cf_preds_obj, verbose=False))
    cf_rmse = float(accuracy.rmse(cf_preds_obj, verbose=False))
    cf_est = np.array([p.est for p in cf_preds_obj], dtype=float)

    # 4. Hybrid rating-scale projection: 1.0 + 4.0 * hybrid_score
    train_by_user = {uid: grp for uid, grp in train_ratings.groupby("userId")}
    user_profiles = {}
    for uid, grp in train_by_user.items():
        prof = compute_content_profile(grp, tfidf_matrix, movie_to_idx)
        if prof is not None:
            user_profiles[int(uid)] = prof

    content_test_scores = np.zeros(len(test_ratings), dtype=float)
    test_uids = test_ratings["userId"].to_numpy(dtype=int)
    test_mids = test_ratings["movieId"].to_numpy(dtype=int)

    # Group test indices by user for fast vectorized cosine similarity
    user_to_positions: dict[int, list[int]] = {}
    for pos, uid in enumerate(test_uids):
        user_to_positions.setdefault(int(uid), []).append(pos)

    for uid, positions in user_to_positions.items():
        prof = user_profiles.get(uid)
        if prof is None:
            continue
        mids = [test_mids[p] for p in positions]
        valid_pos = [p for p, m in zip(positions, mids) if m in movie_to_idx]
        valid_idx = [movie_to_idx[test_mids[p]] for p in valid_pos]
        if valid_idx:
            sims = cosine_similarity(prof, tfidf_matrix[valid_idx]).ravel()
            for p, s in zip(valid_pos, sims):
                content_test_scores[p] = float(s)

    cf_norm = (np.clip(cf_est, 1.0, 5.0) - 1.0) / 4.0
    hybrid_norm = best_alpha * cf_norm + (1.0 - best_alpha) * content_test_scores
    hybrid_rating_pred = np.clip(1.0 + 4.0 * hybrid_norm, 1.0, 5.0)

    return {
        "Global Mean Baseline": {
            "MAE": float(mean_absolute_error(y_true, gm_pred)),
            "RMSE": float(np.sqrt(mean_squared_error(y_true, gm_pred))),
        },
        "Movie Mean Baseline": {
            "MAE": float(mean_absolute_error(y_true, mm_pred)),
            "RMSE": float(np.sqrt(mean_squared_error(y_true, mm_pred))),
        },
        "Collaborative (KNNWithMeans)": {
            "MAE": cf_mae,
            "RMSE": cf_rmse,
        },
        f"Hybrid (alpha={best_alpha})": {
            "MAE": float(mean_absolute_error(y_true, hybrid_rating_pred)),
            "RMSE": float(np.sqrt(mean_squared_error(y_true, hybrid_rating_pred))),
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate CineMatch AI models.")
    parser.add_argument(
        "--max-users",
        type=int,
        default=200,
        help="Number of users per split (validation and test) for ranking evaluation.",
    )
    args = parser.parse_args()

    t_start = time.time()
    ratings = pd.read_csv(DATA_DIR / "ratings.csv")
    train_ratings, test_ratings = train_test_split(
        ratings,
        test_size=TEST_SIZE,
        random_state=RANDOM_SEED,
    )

    saved_train = pd.read_pickle(MODEL_DIR / "train_ratings.pkl")
    if not saved_train.index.equals(train_ratings.index):
        raise RuntimeError(
            "models/train_ratings.pkl does not match reproducible split! "
            "Run scripts/train_models.py first."
        )

    cf_model = joblib.load(MODEL_DIR / "collaborative_model.pkl")
    movies = pd.read_pickle(MODEL_DIR / "movies.pkl")
    tfidf_matrix = joblib.load(MODEL_DIR / "tfidf_matrix.pkl")
    movie_to_idx = joblib.load(MODEL_DIR / "movie_to_idx.pkl")

    train_by_user = {int(uid): grp for uid, grp in train_ratings.groupby("userId")}
    relevant_by_user = (
        test_ratings[test_ratings["rating"] >= RELEVANCE_THRESHOLD]
        .groupby("userId")["movieId"]
        .apply(lambda s: set(s.astype(int)))
        .to_dict()
    )

    eligible_users = sorted(set(relevant_by_user.keys()) & set(train_by_user.keys()))
    rng = np.random.default_rng(RANDOM_SEED)
    shuffled = rng.permutation(eligible_users)
    mid_point = len(shuffled) // 2
    val_users = [int(u) for u in shuffled[:mid_point][: args.max_users]]
    eval_users = [int(u) for u in shuffled[mid_point:][: args.max_users]]

    catalog = sorted(set(train_ratings["movieId"].astype(int).unique()) & set(movie_to_idx.keys()))

    print(f"Precomputing validation scores ({len(val_users)} users)...")
    val_pre = precompute_user_scores(
        val_users, train_by_user, relevant_by_user, catalog, cf_model, tfidf_matrix, movie_to_idx
    )

    val_rows = []
    for alpha in ALPHA_GRID:
        metrics = score_ranking_metrics(val_pre, alpha=alpha, k=TOP_K)
        val_rows.append({"alpha": alpha, **metrics})
    val_df = pd.DataFrame(val_rows)
    print("\n=== Validation Alpha Sweep (Disjoint Validation Users) ===")
    print(val_df.round(4).to_string(index=False))

    best_row = val_df.sort_values("NDCG@10", ascending=False).iloc[0]
    best_alpha = float(best_row["alpha"])
    print(f"\nSelected best alpha from validation: {best_alpha:.1f} (NDCG@10={best_row['NDCG@10']:.4f})")

    print(f"\nPrecomputing test ranking scores ({len(eval_users)} held-out users)...")
    eval_pre = precompute_user_scores(
        eval_users, train_by_user, relevant_by_user, catalog, cf_model, tfidf_matrix, movie_to_idx
    )

    popular_df = build_popular_fallback(train_ratings, movies, min_ratings=100)
    popular_order = popular_df["movieId"].astype(int).tolist()

    ranking_rows = [
        {"Model": "Popularity Baseline", **score_popularity_ranking(eval_pre, popular_order, TOP_K)},
        {"Model": "Content-Based (alpha=0.0)", **score_ranking_metrics(eval_pre, alpha=0.0, k=TOP_K)},
        {"Model": "Collaborative (alpha=1.0)", **score_ranking_metrics(eval_pre, alpha=1.0, k=TOP_K)},
        {"Model": f"Hybrid (alpha={best_alpha})", **score_ranking_metrics(eval_pre, alpha=best_alpha, k=TOP_K)},
    ]
    if best_alpha != 0.7:
        ranking_rows.append(
            {"Model": "Hybrid (alpha=0.7)", **score_ranking_metrics(eval_pre, alpha=0.7, k=TOP_K)}
        )
    ranking_df = pd.DataFrame(ranking_rows)
    print("\n=== Final Top-10 Ranking Evaluation (Held-Out Test Users, rating >= 4.0) ===")
    print(ranking_df.round(4).to_string(index=False))

    print("\nEvaluating rating prediction accuracy on full test set (n=200,042)...")
    rating_metrics = evaluate_rating_predictions(
        train_ratings, test_ratings, cf_model, tfidf_matrix, movie_to_idx, best_alpha
    )
    rating_df = pd.DataFrame(
        [{"Model": name, **vals} for name, vals in rating_metrics.items()]
    )
    print("\n=== Full Test Set Rating Prediction Accuracy ===")
    print(rating_df.round(4).to_string(index=False))

    # Sample user verification & edge case test
    print("\n=== Sample Recommendations for User 1841 ===")
    recs_1841 = recommend_hybrid(
        1841, train_ratings, movies, cf_model, tfidf_matrix, movie_to_idx, popular_df,
        top_n=10, alpha=best_alpha
    )
    seen_1841 = set(train_ratings.loc[train_ratings["userId"] == 1841, "movieId"].astype(int))
    overlap = set(recs_1841["movieId"].astype(int)) & seen_1841
    assert not overlap, f"Leakage: already-rated movies recommended: {overlap}"
    assert not recs_1841[["movieId", "title", "genres", "hybrid_score"]].isnull().any().any()
    print(recs_1841[["rank", "movieId", "title", "genres", "cf_score", "content_score", "hybrid_score"]].round(4).to_string(index=False))

    # Cold-start user edge case
    cold_recs = recommend_hybrid(
        999999, train_ratings, movies, cf_model, tfidf_matrix, movie_to_idx, popular_df,
        top_n=5, alpha=best_alpha
    )
    assert len(cold_recs) == 5, "Cold-start fallback failed"
    print(f"\nCold-start fallback (user 999999): returned {len(cold_recs)} popular movies.")

    # Update metadata.json with verified metrics
    metadata_path = MODEL_DIR / "metadata.json"
    metadata = json.loads(metadata_path.read_text(encoding="utf-8")) if metadata_path.exists() else {}
    metadata["hybrid_alpha"] = best_alpha
    metadata["relevance_threshold"] = RELEVANCE_THRESHOLD
    metadata["evaluation"] = {
        "full_test_ratings": int(len(test_ratings)),
        "rating_prediction": {
            k: {m: round(v, 4) for m, v in vals.items()}
            for k, vals in rating_metrics.items()
        },
        "ranking_top_10": {
            row["Model"]: {
                "Precision@10": round(float(row["Precision@10"]), 4),
                "Recall@10": round(float(row["Recall@10"]), 4),
                "NDCG@10": round(float(row["NDCG@10"]), 4),
                "evaluated_users": int(row["Evaluated Users"]),
            }
            for _, row in ranking_df.iterrows()
        },
        "validation_alpha_sweep": [
            {
                "alpha": float(row["alpha"]),
                "Precision@10": round(float(row["Precision@10"]), 4),
                "Recall@10": round(float(row["Recall@10"]), 4),
                "NDCG@10": round(float(row["NDCG@10"]), 4),
                "evaluated_users": int(row["Evaluated Users"]),
            }
            for _, row in val_df.iterrows()
        ],
    }
    metadata_path.write_text(json.dumps(metadata, indent=4), encoding="utf-8")
    print(f"\nUpdated {metadata_path} in {time.time() - t_start:.1f}s.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
