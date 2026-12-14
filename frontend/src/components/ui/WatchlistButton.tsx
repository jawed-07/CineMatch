"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Plus } from "lucide-react";
import { useCineMatch } from "@/context/CineMatchContext";
import type { MovieSummary } from "@/lib/normalize";

interface WatchlistButtonProps {
  movie: Pick<MovieSummary, "movieId" | "rawTitle" | "title" | "genresRaw" | "avgRating">;
  variant?: "icon" | "full" | "pill";
  className?: string;
}

export function WatchlistButton({ movie, variant = "icon", className = "" }: WatchlistButtonProps) {
  const { isInWatchlist, toggleWatchlist } = useCineMatch();
  const saved = isInWatchlist(movie.movieId);

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWatchlist({
      movie_id: movie.movieId,
      title: movie.rawTitle,
      genres: movie.genresRaw,
      score: movie.avgRating,
    });
  };

  const icon = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={saved ? "saved" : "add"}
        initial={{ scale: 0.4, rotate: -45, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        exit={{ scale: 0.4, rotate: 45, opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="flex"
      >
        {saved ? <Check className="h-4 w-4" strokeWidth={2.6} /> : <Plus className="h-4 w-4" strokeWidth={2.6} />}
      </motion.span>
    </AnimatePresence>
  );

  const label = saved ? `Remove ${movie.title} from My Watchlist` : `Add ${movie.title} to My Watchlist`;

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={saved}
        title={saved ? "In My Watchlist" : "Add to My Watchlist"}
        className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
          saved
            ? "border-[#a855f7] bg-[#8b5cf6] text-white"
            : "border-white/40 bg-black/45 text-white hover:border-white hover:bg-black/70"
        } ${className}`}
      >
        {icon}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={saved}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors cursor-pointer ${
        variant === "full" ? "h-12 px-6 text-sm" : "h-10 px-4 text-sm"
      } ${
        saved
          ? "bg-surface-elevated text-text ring-1 ring-border-strong"
          : "bg-surface-2/80 text-text ring-1 ring-border hover:ring-border-strong backdrop-blur-md"
      } ${className}`}
    >
      {icon}
      {saved ? "In Watchlist" : "Watchlist"}
    </button>
  );
}
