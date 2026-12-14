"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Info, Star } from "lucide-react";
import { ArtworkImage } from "@/components/artwork/ArtworkImage";
import { useMovieModal } from "@/components/movies/MovieDetailsModal";
import { RecommendationBadge } from "@/components/ui/RecommendationBadge";
import { WatchlistButton } from "@/components/ui/WatchlistButton";
import { explainSignal, type MovieSummary } from "@/lib/normalize";

interface MoviePosterCardProps {
  movie: MovieSummary;
  liked?: string[];
  priority?: boolean;
  /** Netflix-style oversized rank numeral (Top 10 rows). */
  bigRank?: number;
  className?: string;
}

export function MoviePosterCard({ movie, liked = [], priority = false, bigRank, className = "" }: MoviePosterCardProps) {
  const { openMovie } = useMovieModal();
  const reason = explainSignal(movie, liked);

  const card = (
    <motion.article
      whileHover="hover"
      initial="rest"
      animate="rest"
      className="group/card relative w-full"
    >
      <motion.div
        variants={{ rest: { y: 0 }, hover: { y: -6 } }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
        className="relative aspect-[2/3] overflow-hidden rounded-xl bg-surface-2 shadow-[var(--shadow-card)] ring-1 ring-border transition-shadow duration-300 group-hover/card:shadow-[var(--shadow-pop)]"
      >
        <Link
          href={`/movies/${movie.movieId}`}
          className="absolute inset-0 z-10 rounded-xl"
          aria-label={`${movie.title}${movie.year ? ` (${movie.year})` : ""} — view details`}
        />
        <ArtworkImage
          movie={movie}
          kind="poster"
          priority={priority}
          imgClassName="transition-transform duration-700 ease-out group-hover/card:scale-110"
        />

        {/* Top badges */}
        <div className="pointer-events-none absolute left-2 top-2 z-20 flex flex-wrap gap-1">
          <RecommendationBadge signal={movie.signal} />
        </div>

        {/* Hover layer */}
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-end p-3 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100 group-focus-within/card:opacity-100" style={{ background: "var(--card-overlay)" }}>
          <p className="font-meta text-[10px] font-semibold uppercase tracking-[0.14em] text-white/70">
            {movie.genres.slice(0, 2).join(" · ")}
          </p>
          {reason && <p className="mt-1 text-[11px] leading-snug text-white/90 line-clamp-3">{reason}</p>}
          <div className="pointer-events-auto mt-2.5 flex items-center gap-2">
            <WatchlistButton movie={movie} />
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                openMovie(movie);
              }}
              aria-label={`Quick view ${movie.title}`}
              title="Quick view"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/40 bg-black/45 text-white hover:border-white hover:bg-black/70 transition-colors cursor-pointer"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>
        </div>
      </motion.div>

      <div className="mt-2.5 px-0.5">
        <h3 className="font-title text-[13.5px] font-semibold leading-snug text-text line-clamp-2">
          <Link href={`/movies/${movie.movieId}`} className="hover:text-accent transition-colors">
            {movie.title}
          </Link>
        </h3>
        <p className="mt-0.5 flex items-center gap-1.5 font-meta text-[11.5px] text-text-muted">
          {movie.year && <span>{movie.year}</span>}
          {movie.year && movie.avgRating !== null && <span aria-hidden="true">·</span>}
          {movie.avgRating !== null && (
            <span className="inline-flex items-center gap-0.5" title="Average MovieLens training rating">
              <Star className="h-3 w-3 fill-current text-amber-400" />
              {movie.avgRating.toFixed(1)}
            </span>
          )}
        </p>
      </div>
    </motion.article>
  );

  if (typeof bigRank === "number") {
    return (
      <div className={`flex items-end ${className}`}>
        <span
          aria-hidden="true"
          className="font-display -mr-3 select-none text-[96px] font-bold leading-[0.78] sm:text-[124px]"
          style={{ WebkitTextStroke: "2px var(--brand)", color: "transparent" }}
        >
          {bigRank}
        </span>
        <div className="relative w-full">{card}</div>
      </div>
    );
  }

  return <div className={className}>{card}</div>;
}
