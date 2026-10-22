
from pathlib import Path
import pandas as pd

data_dir = Path("data/ml-1m")

ratings = pd.read_csv(
    data_dir / "ratings.dat",
    sep="::",
    engine="python",
    names=["userId", "movieId", "rating", "timestamp"],
    encoding="latin-1"
)

movies = pd.read_csv(
    data_dir / "movies.dat",
    sep="::",
    engine="python",
    names=["movieId", "title", "genres"],
    encoding="latin-1"
)

ratings.to_csv(data_dir / "ratings.csv", index=False)
movies.to_csv(data_dir / "movies.csv", index=False)

print("Ratings shape:", ratings.shape)
print("Movies shape:", movies.shape)

print("\nRatings preview:")
print(ratings.head())

print("\nMovies preview:")
print(movies.head())

print("\nMissing values in ratings:")
print(ratings.isnull().sum())

print("\nMissing values in movies:")
print(movies.isnull().sum())

print("\nRating distribution:")
print(ratings["rating"].value_counts().sort_index())

print("\nUnique users:", ratings["userId"].nunique())
print("Unique rated movies:", ratings["movieId"].nunique())
