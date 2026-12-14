"use client";

import React from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { ArtworkImage } from "@/components/artwork/ArtworkImage";
import { useMovieModal } from "@/components/movies/MovieDetailsModal";
import { RecommendationBadge } from "@/components/ui/RecommendationBadge";
import { WatchlistButton } from "@/components/ui/WatchlistButton";
import { useArtwork } from "@/lib/artwork";
import { explainSignal, type MovieSummary } from "@/lib/normalize";

interface MovieLandscapeCardProps {
  movie: MovieSummary;
  liked?: string[];
  description?: string | null;
  priority?: boolean;
  className?: string;
}

/** 16:9 thumbnail (YouTube / Prime style) for editorial rows and discovery grids. */
export function MovieLandscapeCard({ movie, liked = [], description, priority = false, className = "" }: MovieLandscapeCardProps) {
  const { openMovie } = useMovieModal();
  const art = useArtwork(movie.movieId);
  const text = description ?? explainSignal(movie, liked) ?? art?.overview ?? null;

  return (
    <article className={`group/land relative ${className}`}>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-2 ring-1 ring-border shadow-[var(--shadow-card)] transition-all duration-300 group-hover/land:-translate-y-1 group-hover/land:shadow-[var(--shadow-pop)]">
        <Link href={`/movies/${movie.movieId}`} className="absolute inset-0 z-10 rounded-xl" aria-label={`${movie.title} — view details`} />
        <ArtworkImage
          movie={movie}
          kind="backdrop"
          priority={priority}
          imgClassName="transition-transform duration-700 ease-out group-hover/land:scale-105"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-2/3" style={{ background: "var(--card-overlay)" }} />
        <div className="pointer-events-none absolute left-3 top-3 z-20">
          <RecommendationBadge signal={movie.signal} />
        </div>
        <div className="absolute right-3 top-3 z-30 flex gap-2 opacity-0 transition-opacity duration-300 group-hover/land:opacity-100 group-focus-within/land:opacity-100">
          <WatchlistButton movie={movie} />
          <button
            type="button"
            onClick={() => openMovie(movie)}
            aria-label={`Quick view ${movie.title}`}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/40 bg-black/45 text-white hover:border-white hover:bg-black/70 transition-colors cursor-pointer"
          >
            <Info className="h-4 w-4" />
          </button>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3.5">
          <h3 className="font-title text-base font-bold leading-tight text-white line-clamp-1 sm:text-lg">{movie.title}</h3>
          <p className="mt-0.5 font-meta text-[11px] font-medium text-white/70">
            {[movie.year, movie.genres.slice(0, 3).join(" · ")].filter(Boolean).join("  ·  ")}
          </p>
        </div>
      </div>
      {text && <p className="mt-2.5 px-0.5 text-[12.5px] leading-relaxed text-text-muted line-clamp-2">{text}</p>}
    </article>
  );
}
