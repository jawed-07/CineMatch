# CineMatch AI

**CineMatch AI** is a personalized movie recommendation system built on the **MovieLens 1M** dataset, combining user-based collaborative filtering (`KNNWithMeans`) with TF-IDF content-based filtering in a hybrid ranking pipeline.

---

## 1. Project Overview

CineMatch AI provides:
- **Reproducible ML pipeline** (`scripts/train_models.py`, `scripts/evaluate_models.py`, and `notebooks/01_data_inspection.ipynb`)
- **Pre-trained model artifacts** in `models/`
- **FastAPI backend** (`app/main.py`) ready for endpoint alignment and frontend integration

---

## 2. Dataset Description

Built on **MovieLens 1M** (`data/ml-1m/`):
- **Ratings**: `1,000,209` ratings (`1` to `5`, integer scale)
- **Users**: `6,040` unique users (minimum 20 ratings per user)
- **Movies**: `3,883` catalog movies (`3,706` with at least one rating)
- **Data Integrity**: Zero missing values, zero duplicate `(userId, movieId)` pairs, and all rated `movieId` values present in `movies.csv`.

---

## 3. ML Architecture

```text
MovieLens 1M (ratings.csv, movies.csv)
        │
        ├── Reproducible 80/20 Split (random_state=42)
        │       ├── train_ratings (800,167)
        │       └── test_ratings  (200,042)
        │
        ├── Collaborative Filtering (Surprise KNNWithMeans)
        │       └── User-based cosine similarity (k=20, min_k=3) -> cf_score in [1, 5]
        │
        ├── Content-Based Filtering (TF-IDF + Cosine Similarity)
        │       └── Title (year stripped) + Genres -> (3883, 11703) matrix
        │       └── User profile from liked movies (rating >= 4.0) -> content_score in [0, 1]
        │
        └── Hybrid Scorer
                └── hybrid_score = alpha * ((clip(cf_score, 1, 5) - 1) / 4) + (1 - alpha) * content_score
```

### Collaborative Filtering (`KNNWithMeans`)
Uses `scikit-surprise` `KNNWithMeans` with `k=20`, `min_k=3`, `name="cosine"`, and `user_based=True` trained exclusively on `train_ratings`. Each prediction adjusts for the target user's mean rating plus a similarity-weighted average of neighbor deviations.

### Content-Based Filtering (`TfidfVectorizer`)
Constructs a TF-IDF feature matrix (`stop_words="english"`, `ngram_range=(1, 2)`, shape `(3883, 11703)`) from movie titles (with release years removed) and pipe-separated genres. For a given user, a content preference vector is computed as the mean TF-IDF vector of their positively rated training movies (`rating >= 4.0`, falling back to top-5 rated movies if none). Candidate unseen movies are scored by cosine similarity to this profile.

### Hybrid Recommendation
Normalizes `KNNWithMeans` predictions to `[0, 1]` via `(clip(cf_score, 1, 5) - 1) / 4` and blends them with `content_score`:

$$\text{hybrid\_score} = \alpha \cdot \text{cf\_norm} + (1 - \alpha) \cdot \text{content\_score}$$

Validation on a disjoint set of 200 users across $\alpha \in \{0.0, 0.3, 0.5, 0.7, 0.9, 1.0\}$ selected **$\alpha = 0.5$** as optimal for top-10 ranking (`NDCG@10 = 0.0755`). Cold-start users with no training history gracefully fall back to a Bayesian-weighted popularity ranking computed from `train_ratings`.

---

## 4. Evaluation Methodology

- **Train/Test Split**: `sklearn.model_selection.train_test_split(ratings, test_size=0.20, random_state=42)` (`800,167` train / `200,042` test). No test ratings are used in training, popularity baselines, or user content profiles.
- **Rating Prediction (MAE, RMSE)**: Evaluated on all `200,042` held-out test ratings.
- **Top-10 Ranking (Precision@10, Recall@10, NDCG@10)**:
  - Relevance threshold: `rating >= 4.0` in held-out `test_ratings`.
  - Candidate set: all catalog movies present in training data and TF-IDF index, excluding movies already seen by the user in `train_ratings`.
  - Eligible test users are split 50/50 (`seed=42`) into **validation users** (for tuning $\alpha$) and **held-out test users** (for unbiased final comparison).

---

## 5. Evaluation Results

### Historical vs. Newly Reproduced Rating Prediction (Full Test Set, `n = 200,042`)

| Model | Historical MAE | Historical RMSE | Reproduced MAE | Reproduced RMSE |
| :--- | :---: | :---: | :---: | :---: |
| Global Mean Baseline | — | — | `0.9360` | `1.1197` |
| Movie Mean Baseline | — | — | `0.7852` | `0.9824` |
| **Collaborative (`KNNWithMeans`)** | `0.7648` | `0.9594` | **`0.7648`** | **`0.9594`** |
| Hybrid (`alpha=0.5`, projected `1 + 4*score`) | — | — | `1.2925` | `1.4937` |

> `KNNWithMeans` reproduces the exact historical MAE (`0.7648`) and RMSE (`0.9594`) and outperforms both the Global Mean and Movie Mean baselines on rating prediction.

### Validation Alpha Sweep (`200` Disjoint Validation Users)

| `alpha` | Precision@10 | Recall@10 | NDCG@10 |
| :---: | :---: | :---: | :---: |
| `0.0` (Content-only) | `0.0310` | `0.0216` | `0.0382` |
| `0.3` | `0.0580` | `0.0384` | `0.0683` |
| **`0.5` (Selected)** | **`0.0690`** | **`0.0439`** | **`0.0755`** |
| `0.7` (Historical default) | `0.0440` | `0.0254` | `0.0422` |
| `0.9` | `0.0265` | `0.0146` | `0.0237` |
| `1.0` (Collaborative-only) | `0.0180` | `0.0096` | `0.0153` |

### Held-Out Test Top-10 Ranking Comparison (`200` Disjoint Test Users, `rating >= 4.0`)

| Model | Precision@10 | Recall@10 | NDCG@10 |
| :--- | :---: | :---: | :---: |
| Popularity Baseline (Bayesian) | `0.0885` | `0.0540` | `0.1027` |
| Content-Based (`alpha=0.0`) | `0.0290` | `0.0254` | `0.0368` |
| Collaborative (`alpha=1.0`) | `0.0145` | `0.0061` | `0.0110` |
| **Hybrid (`alpha=0.5`)** | **`0.0580`** | **`0.0526`** | **`0.0726`** |
| Hybrid (`alpha=0.7`) | `0.0365` | `0.0257` | `0.0404` |

> **Key takeaway**: Hybrid (`alpha=0.5`) delivers **4.0x higher Precision@10** and **6.6x higher NDCG@10** than Collaborative-only, and **2.0x higher Precision@10 / NDCG@10** than Content-only, while providing personalized recommendations. The Popularity Baseline remains strong on raw hit rate due to popularity bias in MovieLens 1M.

---

## 6. Installation & Usage

### Setup
```powershell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### Training & Artifact Verification
Reuses valid `models/collaborative_model.pkl` (or pass `--retrain` to retrain from scratch), rebuilds/verifies TF-IDF artifacts, and updates `models/metadata.json`:
```powershell
python scripts/train_models.py
# To force retraining of KNNWithMeans:
python scripts/train_models.py --retrain
```

### Evaluation
Runs full test-set MAE/RMSE, validation `alpha` sweep, held-out ranking comparison, and sample recommendations:
```powershell
python scripts/evaluate_models.py
```

---

## 7. Example Recommendations (User `1841`, `alpha=0.5`)

| Rank | Movie ID | Title | Genres | CF Score | Content Score | Hybrid Score |
| :---: | :---: | :--- | :--- | :---: | :---: | :---: |
| 1 | `1251` | 8 1/2 (1963) | Drama | `3.1263` | `0.3166` | `0.4241` |
| 2 | `2285` | If.... (1968) | Drama | `3.0864` | `0.3166` | `0.4191` |
| 3 | `3245` | I Am Cuba (Soy Cuba/Ya Kuba) (1964) | Drama | `4.1288` | `0.0201` | `0.4011` |
| 4 | `3200` | Last Detail, The (1973) | Comedy\|Drama | `2.8987` | `0.3109` | `0.3928` |
| 5 | `946` | To Be or Not to Be (1942) | Comedy\|Drama\|War | `2.8813` | `0.3117` | `0.3910` |

---

## 8. FastAPI Backend

### Backend Architecture
- `app/recommender.py`: Singleton `RecommenderService` that loads all ML artifacts once at startup, precomputes `train_by_user`, `seen_by_user`, `movie_lookup`, and Bayesian popularity rankings (`min_ratings=100`, training data only), and implements collaborative, validated hybrid (`alpha=0.5`, `liked >= 4.0` profile, `cf_norm`), content-similarity, and cold-start fallback logic.
- `app/main.py`: FastAPI `0.4.0` application with `lifespan` startup loading, request validation, and CORS middleware configured for `http://localhost:3000` and `http://127.0.0.1:3000` (override via `CORS_ORIGINS` environment variable).

### Startup & Frontend Integration
```powershell
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- **Frontend integration base URL**: `http://127.0.0.1:8000` (interactive docs at `http://127.0.0.1:8000/docs`).

### Backend Tests
```powershell
python -m unittest discover -s tests -v
```

### API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Service info and API version |
| `GET` | `/health` | Health check and loaded model/catalog counts |
| `GET` | `/recommendations/{user_id}?top_n=10` | Collaborative filtering (`KNNWithMeans`) with cold-start fallback |
| `GET` | `/hybrid-recommendations/{user_id}?top_n=10&alpha=0.5` | Validated hybrid recommendations with cold-start fallback |
| `GET` | `/popular?top_n=10` | Bayesian-weighted popular movies (training data only) |
| `GET` | `/movies?page=1&page_size=20&search=&genre=` | Paginated movie catalog with optional title search and genre filter |
| `GET` | `/movies/{movie_id}` | Movie details and training rating statistics (`404` if not found) |
| `GET` | `/movies/{movie_id}/similar?top_n=10` | TF-IDF content-similar movies, excluding the source movie (`404` if not found) |
| `GET` | `/users/{user_id}/history?limit=50` | User's training rating history with movie metadata |

### Example Request & Response
```bash
curl "http://127.0.0.1:8000/hybrid-recommendations/1841?top_n=2&alpha=0.5"
```
```json
{
  "user_id": 1841,
  "count": 2,
  "model": "Hybrid KNNWithMeans + TF-IDF",
  "source": "hybrid",
  "is_cold_start": false,
  "weights": {
    "collaborative": 0.5,
    "content": 0.5
  },
  "recommendations": [
    {
      "rank": 1,
      "movie_id": 1251,
      "title": "8 1/2 (1963)",
      "genres": "Drama",
      "collaborative_score": 3.1263,
      "content_score": 0.3166,
      "hybrid_score": 0.4241
    },
    {
      "rank": 2,
      "movie_id": 2285,
      "title": "If.... (1968)",
      "genres": "Drama",
      "collaborative_score": 3.0864,
      "content_score": 0.3166,
      "hybrid_score": 0.4191
    }
  ]
}
```

---

## 9. OTT Streaming Frontend (`frontend/`)

### Tech Stack
- **Next.js 16 (App Router)** + **TypeScript** + **Tailwind CSS v4**
- **Framer Motion** (cinematic hero transitions, hover zoom, modals, reduced-motion support)
- **Lucide React** + self-hosted variable fonts (`Space Grotesk`, `Manrope`, `DM Sans`)
- **Dual Themes**: Obsidian Dark (`#0B0A10` + `#8B5CF6`) and Daylight Light (`#F7F5FA` + `#7C3AED`) with persistence and no initial theme flash.

### Pages & Features
- **`/` (Home)**: Full-width cinematic `HeroBanner` + 9 horizontal content shelves (*Picked for You*, *Trending Now* Top 10, *CineMatch Recommendations* 16:9 shelf, *Because You Watched*, *Hidden Gems*, *Popular Movies*, *Top Rated*, *Explore by Genre*, *Recently Discovered*).
- **`/discover` & `/movies`**: Live-suggestion search bar, genre chips, sorting, `2:3` poster / `16:9` landscape view toggle, and pagination.
- **`/trending`**: Top 10 ranked shelf and Top 40 Bayesian-weighted classics.
- **`/movies/[id]`**: Full-width backdrop, `2:3` poster, metadata, watchlist action, TF-IDF *Similar Films*, and *Picked for You*.
- **`/watchlist`**: Local saved-movie collection with sorting and empty state.
- **`/profile`**: *Your Taste DNA* — favourite genres, rating distribution (`1★`–`5★`), and training history.
- **`/settings`**: Theme toggle, active User ID switcher (including cold-start testing), hybrid $\alpha$ slider, and live `/health` monitor.

### Running Backend + Frontend Together
Open two terminals in the project root:

**Terminal 1 — FastAPI Backend (`http://127.0.0.1:8000`)**
```powershell
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal 2 — Next.js Frontend (`http://localhost:3000`)**
```powershell
cd frontend
npm install
npm run dev
```

### Optional: Real Movie Posters via TMDB
Add a free TMDB API key to `frontend/.env.local` (kept server-side in `/api/artwork`, never exposed to the browser):
```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
TMDB_API_KEY=your_tmdb_api_key_here
```

---

## 10. Current Project Status

- **Phase 1 (ML Pipeline)**: Complete, reproducible, and verified (`scripts/train_models.py`, `scripts/evaluate_models.py`, `notebooks/01_data_inspection.ipynb`, `models/metadata.json`).
- **Phase 2 (FastAPI Backend)**: Complete and verified (`app/recommender.py`, `app/main.py`, `tests/test_api.py`).
- **Phase 3 (OTT Frontend)**: Complete and verified (`frontend/`, `npm run build` passing across all 13 routes).
