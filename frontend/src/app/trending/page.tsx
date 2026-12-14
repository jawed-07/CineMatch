"use client";

import React, { useEffect, useState } from "react";
import { ContentShelf } from "@/components/movies/ContentShelf";
import { shelfItem } from "@/components/movies/MovieCarousel";
import { MovieGrid } from "@/components/movies/MovieGrid";
import { MoviePosterCard } from "@/components/movies/MoviePosterCard";
import { cinematchApi } from "@/lib/api";
import { fromPopular, type MovieSummary } from "@/lib/normalize";

export default function TrendingPage() {
  const [movies, setMovies] = useState<MovieSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    cinematchApi
      .getPopular(40)
      .then((res) => setMovies(res.recommendations.map(fromPopular)))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load trending films"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-12 pb-16 pt-8">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
        <p className="font-meta text-[11px] font-bold uppercase tracking-[0.2em] text-accent">
          Bayesian Weighted Ranking · Training Data Only
        </p>
        <h1 className="font-display text-3xl font-bold text-text sm:text-4xl mt-1">
          Trending &amp; Top Rated
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Films with at least 100 training ratings, ranked by Bayesian weighted score.
        </p>
      </div>

      {error && (
        <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
          <div className="rounded-2xl bg-danger/10 p-4 text-sm ring-1 ring-danger/30">{error}</div>
        </div>
      )}

      <div className="mx-auto max-w-[1600px]">
        <ContentShelf title="Top 10 Overall" loading={loading}>
          {movies.slice(0, 10).map((m, i) => (
            <MoviePosterCard key={m.movieId} movie={m} bigRank={i + 1} className={shelfItem.ranked} />
          ))}
        </ContentShelf>
      </div>

      <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12 space-y-5">
        <h2 className="font-display text-2xl font-semibold text-text">Full Top 40</h2>
        <MovieGrid movies={movies} variant="poster" loading={loading} skeletonCount={14} />
      </div>
    </div>
  );
}
