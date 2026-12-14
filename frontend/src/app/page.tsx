"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { IntelligenceMark } from "@/components/artwork/BrandMark";
import { ContentShelf } from "@/components/movies/ContentShelf";
import { GenreFilter } from "@/components/movies/GenreFilter";
import { HeroBanner } from "@/components/movies/HeroBanner";
import { shelfItem } from "@/components/movies/MovieCarousel";
import { MovieLandscapeCard } from "@/components/movies/MovieLandscapeCard";
import { MoviePosterCard } from "@/components/movies/MoviePosterCard";
import { useCineMatch } from "@/context/CineMatchContext";
import { cinematchApi } from "@/lib/api";
import {
  fromCollaborative,
  fromHistory,
  fromHybrid,
  fromListItem,
  fromPopular,
  fromSimilar,
  likedGenres,
  type MovieSummary,
} from "@/lib/normalize";

export default function HomePage() {
  const { userId, alpha } = useCineMatch();

  const [hybrid, setHybrid] = useState<MovieSummary[]>([]);
  const [isColdStart, setIsColdStart] = useState(false);
  const [collab, setCollab] = useState<MovieSummary[]>([]);
  const [popular, setPopular] = useState<MovieSummary[]>([]);
  const [history, setHistory] = useState<MovieSummary[]>([]);
  const [liked, setLiked] = useState<string[]>([]);
  const [becauseAnchor, setBecauseAnchor] = useState<MovieSummary | null>(null);
  const [becauseList, setBecauseList] = useState<MovieSummary[]>([]);

  const [selectedGenre, setSelectedGenre] = useState<string | null>("Sci-Fi");
  const [genreMovies, setGenreMovies] = useState<MovieSummary[]>([]);
  const [genreLoading, setGenreLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHome = async () => {
    setLoading(true);
    setError(null);
    try {
      const [hRes, cRes, pRes, uRes] = await Promise.all([
        cinematchApi.getHybridRecommendations(userId, 20, alpha),
        cinematchApi.getCollaborativeRecommendations(userId, 16),
        cinematchApi.getPopular(24),
        cinematchApi.getUserHistory(userId, 30),
      ]);

      setIsColdStart(hRes.is_cold_start);
      setHybrid(hRes.recommendations.map(fromHybrid));
      setCollab(cRes.recommendations.map(fromCollaborative));
      setPopular(pRes.recommendations.map(fromPopular));
      setHistory(uRes.history.map(fromHistory));
      setLiked(likedGenres(uRes.history));

      if (uRes.is_known_user && uRes.history.length > 0) {
        const anchor = fromHistory(uRes.history[0]);
        setBecauseAnchor(anchor);
        const simRes = await cinematchApi.getSimilarMovies(anchor.movieId, 12);
        setBecauseList(simRes.similar_movies.map(fromSimilar));
      } else {
        setBecauseAnchor(null);
        setBecauseList([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to connect to CineMatch API");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHome();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, alpha]);

  useEffect(() => {
    let cancelled = false;
    setGenreLoading(true);
    cinematchApi
      .getMovies({ genre: selectedGenre ?? undefined, pageSize: 14, page: 1 })
      .then((res) => {
        if (!cancelled) setGenreMovies(res.movies.map(fromListItem));
      })
      .catch(() => {
        if (!cancelled) setGenreMovies([]);
      })
      .finally(() => {
        if (!cancelled) setGenreLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGenre]);

  const featured = useMemo(
    () => (hybrid.length > 0 ? hybrid.slice(0, 5) : popular.slice(0, 5)),
    [hybrid, popular]
  );
  const topRated = useMemo(
    () => [...popular].sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0)).slice(0, 14),
    [popular]
  );

  return (
    <div className="ambient-bg pb-16">
      <HeroBanner
        featured={featured}
        liked={liked}
        loading={loading}
        eyebrow={isColdStart ? "Popular Classic · Cold-Start" : `CineMatch Hybrid · User #${userId}`}
      />

      {error && (
        <div className="mx-auto mt-6 max-w-[1600px] px-4 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-danger/10 p-4 ring-1 ring-danger/30 text-sm">
            <div>
              <p className="font-semibold text-text">Could not load recommendations</p>
              <p className="text-text-muted">{error}</p>
            </div>
            <button
              type="button"
              onClick={loadHome}
              className="inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1600px] space-y-12 pt-8 sm:space-y-14">
        {/* 1. Picked for You */}
        <ContentShelf
          eyebrow={
            <>
              <IntelligenceMark />
              {isColdStart ? "Popularity Fallback" : `Hybrid Intelligence · α = ${alpha.toFixed(2)}`}
            </>
          }
          title="Picked for You"
          subtitle={
            isColdStart
              ? "Bayesian-weighted classics while we learn your taste."
              : "Ranked by combining your nearest-neighbour ratings with TF-IDF genre & title affinity."
          }
          href="/discover"
          loading={loading}
        >
          {hybrid.slice(0, 14).map((m, i) => (
            <MoviePosterCard key={m.movieId} movie={m} liked={liked} priority={i < 5} className={shelfItem.poster} />
          ))}
        </ContentShelf>

        {/* 2. Trending Now (Top 10 Ranked) */}
        <ContentShelf
          eyebrow="Top 10 on CineMatch"
          title="Trending Now"
          subtitle="Highest Bayesian-weighted films across 800,167 training ratings."
          href="/trending"
          loading={loading}
        >
          {popular.slice(0, 10).map((m, i) => (
            <MoviePosterCard key={m.movieId} movie={m} bigRank={i + 1} className={shelfItem.ranked} />
          ))}
        </ContentShelf>

        {/* 3. CineMatch Recommendations (16:9 Editorial Landscape Shelf) */}
        {hybrid.length > 0 && (
          <ContentShelf
            eyebrow={
              <>
                <IntelligenceMark />
                Editorial Spotlight
              </>
            }
            title="CineMatch Recommendations"
            subtitle="Widescreen picks with real collaborative and semantic explanations."
            variant="landscape"
            loading={loading}
          >
            {hybrid.slice(0, 8).map((m) => (
              <MovieLandscapeCard key={m.movieId} movie={m} liked={liked} className={shelfItem.landscape} />
            ))}
          </ContentShelf>
        )}

        {/* 4. Because You Watched */}
        {becauseAnchor && becauseList.length > 0 && (
          <ContentShelf
            eyebrow="Semantic TF-IDF Match"
            title={
              <>
                Because You Watched{" "}
                <span className="text-accent">{becauseAnchor.title}</span>
              </>
            }
            subtitle="Closest films in CineMatch's 11,703-term title & genre vector space."
            href={`/movies/${becauseAnchor.movieId}`}
          >
            {becauseList.map((m) => (
              <MoviePosterCard key={m.movieId} movie={m} className={shelfItem.poster} />
            ))}
          </ContentShelf>
        )}

        {/* 5. Hidden Gems (Pure Collaborative Filtering) */}
        {!isColdStart && collab.length > 0 && (
          <ContentShelf
            eyebrow="KNNWithMeans · Pure Neighbour Taste"
            title="Hidden Gems"
            subtitle="High predicted ratings from viewers who share your exact rating profile."
            loading={loading}
          >
            {collab.slice(0, 14).map((m) => (
              <MoviePosterCard key={m.movieId} movie={m} className={shelfItem.poster} />
            ))}
          </ContentShelf>
        )}

        {/* 6. Popular Movies */}
        <ContentShelf
          eyebrow="Audience Favourites"
          title="Popular Movies"
          subtitle="Most-acclaimed films with at least 100 training ratings."
          href="/movies"
          loading={loading}
        >
          {popular.slice(10, 24).map((m) => (
            <MoviePosterCard key={m.movieId} movie={m} className={shelfItem.poster} />
          ))}
        </ContentShelf>

        {/* 7. Top Rated */}
        <ContentShelf
          eyebrow="Highest Average Score"
          title="Top Rated"
          subtitle="Ordered by raw average training rating among qualifying classics."
          href="/trending"
          loading={loading}
        >
          {topRated.map((m) => (
            <MoviePosterCard key={m.movieId} movie={m} className={shelfItem.poster} />
          ))}
        </ContentShelf>

        {/* 8. Explore by Genre */}
        <section aria-label="Explore by Genre" className="space-y-4">
          <div className="px-4 sm:px-8 lg:px-12">
            <p className="mb-1 font-meta text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
              Browse by Mood
            </p>
            <h2 className="font-display text-xl font-semibold text-text sm:text-2xl mb-3">
              Explore by Genre
            </h2>
            <GenreFilter value={selectedGenre} onChange={setSelectedGenre} />
          </div>
          <ContentShelf
            title={selectedGenre ? `${selectedGenre} Picks` : "All Genres"}
            href={selectedGenre ? `/discover?genre=${encodeURIComponent(selectedGenre)}` : "/discover"}
            loading={genreLoading}
          >
            {genreMovies.map((m) => (
              <MoviePosterCard key={m.movieId} movie={m} className={shelfItem.poster} />
            ))}
          </ContentShelf>
        </section>

        {/* 9. Recently Discovered (User's Real Training History) */}
        {history.length > 0 && (
          <ContentShelf
            eyebrow={`User #${userId} Training History`}
            title="Recently Discovered"
            subtitle="Films you have already rated in the MovieLens 1M training set."
            href="/profile"
          >
            {history.slice(0, 14).map((m) => (
              <MoviePosterCard key={m.movieId} movie={m} className={shelfItem.poster} />
            ))}
          </ContentShelf>
        )}
      </div>
    </div>
  );
}
