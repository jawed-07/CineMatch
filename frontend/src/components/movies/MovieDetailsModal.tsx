"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Star, X } from "lucide-react";
import { ArtworkImage } from "@/components/artwork/ArtworkImage";
import { RecommendationBadge } from "@/components/ui/RecommendationBadge";
import { WatchlistButton } from "@/components/ui/WatchlistButton";
import { cinematchApi } from "@/lib/api";
import { useArtwork } from "@/lib/artwork";
import { explainSignal, fromSimilar, type MovieSummary } from "@/lib/normalize";

interface MovieModalContextValue {
  openMovie: (movie: MovieSummary) => void;
  closeMovie: () => void;
}

const MovieModalContext = createContext<MovieModalContextValue>({
  openMovie: () => {},
  closeMovie: () => {},
});

export function useMovieModal() {
  return useContext(MovieModalContext);
}

export function MovieModalProvider({ children }: { children: React.ReactNode }) {
  const [movie, setMovie] = useState<MovieSummary | null>(null);

  const openMovie = useCallback((m: MovieSummary) => setMovie(m), []);
  const closeMovie = useCallback(() => setMovie(null), []);

  useEffect(() => {
    if (!movie) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMovie(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [movie]);

  return (
    <MovieModalContext.Provider value={{ openMovie, closeMovie }}>
      {children}
      <AnimatePresence>
        {movie && <MovieDetailsModal movie={movie} onClose={closeMovie} onSelect={openMovie} />}
      </AnimatePresence>
    </MovieModalContext.Provider>
  );
}

function MovieDetailsModal({
  movie,
  onClose,
  onSelect,
}: {
  movie: MovieSummary;
  onClose: () => void;
  onSelect: (m: MovieSummary) => void;
}) {
  const art = useArtwork(movie.movieId);
  const [similar, setSimilar] = useState<MovieSummary[]>([]);
  const reason = explainSignal(movie);

  useEffect(() => {
    let cancelled = false;
    cinematchApi
      .getSimilarMovies(movie.movieId, 4)
      .then((res) => {
        if (!cancelled) setSimilar(res.similar_movies.map(fromSimilar));
      })
      .catch(() => {
        if (!cancelled) setSimilar([]);
      });
    return () => {
      cancelled = true;
    };
  }, [movie.movieId]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={movie.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-surface ring-1 ring-border shadow-[var(--shadow-pop)]"
      >
        <div className="relative aspect-video w-full overflow-hidden">
          <ArtworkImage movie={movie} kind="backdrop" priority />
          <div className="absolute inset-0" style={{ background: "var(--card-overlay)" }} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="absolute bottom-4 left-6 right-6 z-20">
            <RecommendationBadge signal={movie.signal} size="md" className="mb-2" />
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">{movie.title}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 font-meta text-xs text-white/75">
              {movie.year && <span>{movie.year}</span>}
              <span>·</span>
              <span>{movie.genres.join(" · ")}</span>
              {movie.avgRating !== null && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-current text-amber-400" />
                    {movie.avgRating.toFixed(2)}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="space-y-5 p-6">
          {reason && (
            <p className="rounded-xl bg-surface-2 px-4 py-3 font-meta text-xs text-text ring-1 ring-border">
              {reason}
            </p>
          )}
          <p className="text-sm leading-relaxed text-text-muted">
            {art?.overview ??
              `Indexed in CineMatch AI under ${movie.genres.join(", ")}. Open the full film page to explore complete metadata and TF-IDF similarity insights.`}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={`/movies/${movie.movieId}`}
              onClick={onClose}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-accent transition-colors"
            >
              Open Full Page
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <WatchlistButton movie={movie} variant="pill" />
          </div>

          {similar.length > 0 && (
            <div className="border-t border-border pt-4">
              <p className="mb-3 font-meta text-xs font-bold uppercase tracking-[0.16em] text-text-muted">
                Similar Films
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {similar.map((s) => (
                  <button
                    key={s.movieId}
                    type="button"
                    onClick={() => onSelect(s)}
                    className="group text-left cursor-pointer"
                  >
                    <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-surface-2 ring-1 ring-border">
                      <ArtworkImage movie={s} kind="poster" imgClassName="group-hover:scale-105 transition-transform duration-500" />
                    </div>
                    <p className="mt-1.5 font-title text-xs font-semibold text-text line-clamp-1 group-hover:text-accent">
                      {s.title}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
