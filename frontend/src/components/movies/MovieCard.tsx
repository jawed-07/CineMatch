"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bookmark, Check, Sparkles, Star } from "lucide-react";
import { MoviePoster } from "@/components/artwork/MoviePoster";
import { useCineMatch } from "@/context/CineMatchContext";
import { cardItem } from "@/lib/motion";

export interface MovieCardProps {
  movieId: number;
  title: string;
  genres: string;
  rank?: number;
  hybridScore?: number;
  collaborativeScore?: number;
  contentScore?: number;
  predictedRating?: number;
  weightedRating?: number;
  averageRating?: number | null;
  ratingCount?: number;
  similarity?: number;
  explanation?: string;
}

export function MovieCard({
  movieId,
  title,
  genres,
  rank,
  hybridScore,
  collaborativeScore,
  contentScore,
  predictedRating,
  weightedRating,
  averageRating,
  ratingCount,
  similarity,
  explanation,
}: MovieCardProps) {
  const { isInWatchlist, toggleWatchlist } = useCineMatch();
  const saved = isInWatchlist(movieId);

  // Only display real backend scores — never fabricate percentages
  let badgeLabel: string | null = null;
  let badgeHighlight = false;
  if (typeof hybridScore === "number") {
    badgeLabel = `${Math.round(hybridScore * 100)}% Hybrid`;
    badgeHighlight = hybridScore >= 0.4;
  } else if (typeof similarity === "number") {
    badgeLabel = `${Math.round(similarity * 100)}% Match`;
    badgeHighlight = similarity >= 0.45;
  } else if (typeof predictedRating === "number") {
    badgeLabel = `${predictedRating.toFixed(2)} / 5 CF`;
    badgeHighlight = predictedRating >= 4.2;
  } else if (typeof weightedRating === "number") {
    badgeLabel = `${weightedRating.toFixed(2)} ★`;
  } else if (typeof averageRating === "number") {
    badgeLabel = `${averageRating.toFixed(2)} ★`;
  }

  const genreList = genres.split("|").slice(0, 3);

  return (
    <motion.article
      variants={cardItem}
      whileHover={{ y: -5 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm hover:border-accent/50 hover:shadow-xl hover:shadow-brand/10 transition-colors"
    >
      <Link href={`/movies/${movieId}`} className="relative block aspect-[3/4] overflow-hidden">
        <div className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105">
          <MoviePoster movieId={movieId} title={title} genres={genres} className="h-full w-full" />
        </div>

        {/* Top-left rank or score badge */}
        <div className="absolute top-3 left-3 right-12 flex flex-wrap items-center gap-1.5 z-20">
          {typeof rank === "number" && (
            <span className="rounded-full bg-black/60 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-meta font-semibold text-white border border-white/15">
              #{rank}
            </span>
          )}
          {badgeLabel && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-meta font-semibold backdrop-blur-md border ${
                badgeHighlight
                  ? "bg-acid-lime text-[#09080F] border-acid-lime/60"
                  : "bg-black/60 text-lavender border-white/15"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {badgeLabel}
            </span>
          )}
        </div>

        {/* Hover intelligence overlay */}
        {(typeof collaborativeScore === "number" ||
          typeof contentScore === "number" ||
          typeof ratingCount === "number") && (
          <div className="absolute inset-x-0 bottom-0 z-20 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 bg-gradient-to-t from-black/90 via-black/75 to-transparent p-3.5 pt-8">
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-meta text-white/90">
              {typeof collaborativeScore === "number" && (
                <span>CF Est: {collaborativeScore.toFixed(2)}/5</span>
              )}
              {typeof contentScore === "number" && (
                <span>Content Sim: {(contentScore * 100).toFixed(1)}%</span>
              )}
              {typeof ratingCount === "number" && ratingCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3 w-3 text-acid-lime" />
                  {ratingCount.toLocaleString()} ratings
                </span>
              )}
            </div>
          </div>
        )}
      </Link>

      {/* Watchlist quick button */}
      <button
        type="button"
        onClick={() =>
          toggleWatchlist({
            movie_id: movieId,
            title,
            genres,
            score: hybridScore ?? predictedRating ?? similarity ?? weightedRating ?? null,
          })
        }
        aria-label={saved ? `Remove ${title} from watchlist` : `Add ${title} to watchlist`}
        className={`absolute top-3 right-3 z-30 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md border transition-all cursor-pointer ${
          saved
            ? "bg-brand text-white border-accent shadow-md"
            : "bg-black/50 text-white/80 border-white/20 hover:bg-brand/80 hover:text-white"
        }`}
      >
        {saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
      </button>

      {/* Footer metadata */}
      <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
        <div className="flex flex-wrap gap-1">
          {genreList.map((g) => (
            <span
              key={g}
              className="rounded-md bg-surface-elevated px-2 py-0.5 text-[10px] font-meta font-medium text-text-muted"
            >
              {g}
            </span>
          ))}
        </div>
        {explanation && (
          <p className="text-xs text-text-muted line-clamp-2 leading-relaxed">{explanation}</p>
        )}
      </div>
    </motion.article>
  );
}
