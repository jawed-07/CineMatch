"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Film, Star, Users } from "lucide-react";
import { ArtworkImage } from "@/components/artwork/ArtworkImage";
import { IntelligenceMark } from "@/components/artwork/BrandMark";
import { ContentShelf } from "@/components/movies/ContentShelf";
import { shelfItem } from "@/components/movies/MovieCarousel";
import { MoviePosterCard } from "@/components/movies/MoviePosterCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { HeroSkeleton } from "@/components/ui/LoadingSkeleton";
import { WatchlistButton } from "@/components/ui/WatchlistButton";
import { useCineMatch } from "@/context/CineMatchContext";
import { cinematchApi } from "@/lib/api";
import { useArtwork } from "@/lib/artwork";
import { fromHybrid, fromListItem, fromSimilar, type MovieSummary } from "@/lib/normalize";

function MovieDetailInner() {
  const params = useParams<{ id: string }>();
  const movieId = Number.parseInt(params.id, 10);
  const { userId, alpha } = useCineMatch();

  const [movie, setMovie] = useState<MovieSummary | null>(null);
  const [similar, setSimilar] = useState<MovieSummary[]>([]);
  const [personalized, setPersonalized] = useState<MovieSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const art = useArtwork(Number.isFinite(movieId) && movieId > 0 ? movieId : 0);

  useEffect(() => {
    if (!Number.isFinite(movieId) || movieId < 1) {
      setError("Invalid movie ID");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      cinematchApi.getMovieDetail(movieId),
      cinematchApi.getSimilarMovies(movieId, 12),
      cinematchApi.getHybridRecommendations(userId, 12, alpha),
    ])
      .then(([detail, simRes, hybRes]) => {
        if (!cancelled) {
          setMovie(fromListItem(detail));
          setSimilar(simRes.similar_movies.map(fromSimilar));
          setPersonalized(hybRes.recommendations.map(fromHybrid).filter((m) => m.movieId !== movieId));
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Movie not found");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [movieId, userId, alpha]);

  if (loading) return <HeroSkeleton />;

  if (error || !movie) {
    return (
      <EmptyState
        icon={Film}
        title="Film not found"
        description={error ?? "This movie ID is not in the MovieLens 1M catalog."}
        action={
          <Link href="/discover" className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white">
            Back to Discover
          </Link>
        }
      />
    );
  }

  return (
    <div className="pb-16">
      {/* Full-width cinematic backdrop */}
      <section className="relative -mt-16 overflow-hidden border-b border-border pt-24 pb-12 sm:pt-28 sm:pb-16">
        <div className="absolute inset-0">
          <ArtworkImage movie={movie} kind="backdrop" priority sizes="100vw" />
        </div>
        <div className="pointer-events-none absolute inset-0" style={{ background: "var(--hero-fade-x)" }} />
        <div className="pointer-events-none absolute inset-0" style={{ background: "var(--hero-fade-y)" }} />

        <div className="relative z-20 mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
          <Link
            href="/discover"
            className="mb-6 inline-flex items-center gap-1.5 rounded-full bg-surface-2/80 px-3.5 py-1.5 font-meta text-xs font-semibold text-text ring-1 ring-border backdrop-blur-md hover:ring-border-strong"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Discover
          </Link>

          <div className="grid grid-cols-1 items-end gap-8 md:grid-cols-12">
            {/* Large 2:3 Poster */}
            <div className="md:col-span-4 lg:col-span-3 max-w-[260px] w-full">
              <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-surface-2 ring-1 ring-border-strong shadow-[var(--shadow-pop)]">
                <ArtworkImage movie={movie} kind="poster" priority />
              </div>
            </div>

            {/* Metadata & Actions */}
            <div className="md:col-span-8 lg:col-span-9 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                {movie.year && (
                  <span className="rounded-full bg-brand/20 px-3 py-1 font-meta text-xs font-bold text-accent ring-1 ring-border-strong">
                    {movie.year}
                  </span>
                )}
                {movie.genres.map((g) => (
                  <Link
                    key={g}
                    href={`/discover?genre=${encodeURIComponent(g)}`}
                    className="rounded-full bg-surface-2/80 px-3 py-1 font-meta text-xs font-semibold text-text ring-1 ring-border backdrop-blur-md hover:ring-border-strong"
                  >
                    {g}
                  </Link>
                ))}
              </div>

              <h1 className="font-display text-4xl font-bold leading-tight text-text sm:text-5xl">
                {movie.title}
              </h1>

              <div className="flex flex-wrap items-center gap-5 font-meta text-sm text-text-muted">
                {movie.avgRating !== null && (
                  <span className="inline-flex items-center gap-1.5 text-text font-semibold">
                    <Star className="h-4 w-4 fill-current text-amber-400" />
                    {movie.avgRating.toFixed(2)} / 5.0
                  </span>
                )}
                {movie.ratingCount !== null && (
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-accent" />
                    {movie.ratingCount.toLocaleString()} training ratings
                  </span>
                )}
                <span>MovieLens #{movie.movieId}</span>
              </div>

              <p className="max-w-2xl text-sm leading-relaxed text-text-muted sm:text-base">
                {art?.overview ??
                  `Indexed in CineMatch AI's 11,703-term TF-IDF vector space under ${movie.genres.join(", ")}. MovieLens 1M stores title, release year, and genre metadata; add a server-side TMDB_API_KEY in frontend/.env.local to enrich with verified synopses and theatrical posters.`}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <WatchlistButton movie={movie} variant="full" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Shelves */}
      <div className="mx-auto max-w-[1600px] space-y-12 pt-10">
        {similar.length > 0 && (
          <ContentShelf
            eyebrow="TF-IDF Cosine Similarity"
            title={`Similar to ${movie.title}`}
            subtitle="Closest films by title and genre vector similarity (excluding this film)."
          >
            {similar.map((m) => (
              <MoviePosterCard key={m.movieId} movie={m} className={shelfItem.poster} />
            ))}
          </ContentShelf>
        )}

        {personalized.length > 0 && (
          <ContentShelf
            eyebrow={
              <>
                <IntelligenceMark />
                Personalized for User #{userId}
              </>
            }
            title="Picked for You"
            subtitle={`Hybrid recommendations (α = ${alpha.toFixed(2)}).`}
            href="/"
          >
            {personalized.map((m) => (
              <MoviePosterCard key={m.movieId} movie={m} className={shelfItem.poster} />
            ))}
          </ContentShelf>
        )}
      </div>
    </div>
  );
}

export default function MovieDetailPage() {
  return (
    <Suspense fallback={<HeroSkeleton />}>
      <MovieDetailInner />
    </Suspense>
  );
}
