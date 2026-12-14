"use client";

import React from "react";
import { motion } from "framer-motion";
import { MovieLandscapeCard } from "@/components/movies/MovieLandscapeCard";
import { MoviePosterCard } from "@/components/movies/MoviePosterCard";
import { LandscapeSkeleton, PosterSkeleton } from "@/components/ui/LoadingSkeleton";
import type { MovieSummary } from "@/lib/normalize";

interface MovieGridProps {
  movies: MovieSummary[];
  variant?: "poster" | "landscape";
  loading?: boolean;
  liked?: string[];
  skeletonCount?: number;
}

const GRID = {
  poster: "grid grid-cols-2 gap-x-3 gap-y-6 min-[480px]:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7",
  landscape: "grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4",
};

export function MovieGrid({ movies, variant = "poster", loading = false, liked = [], skeletonCount = 12 }: MovieGridProps) {
  if (loading) {
    return (
      <div className={GRID[variant]} aria-busy="true" aria-label="Loading films">
        {Array.from({ length: skeletonCount }).map((_, i) =>
          variant === "poster" ? <PosterSkeleton key={i} /> : <LandscapeSkeleton key={i} />
        )}
      </div>
    );
  }

  return (
    <motion.div
      className={GRID[variant]}
      initial="hidden"
      animate="visible"
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.035 } } }}
    >
      {movies.map((movie, i) => (
        <motion.div
          key={movie.movieId}
          variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0, transition: { duration: 0.35 } } }}
        >
          {variant === "poster" ? (
            <MoviePosterCard movie={movie} liked={liked} priority={i < 6} />
          ) : (
            <MovieLandscapeCard movie={movie} liked={liked} priority={i < 3} />
          )}
        </motion.div>
      ))}
    </motion.div>
  );
}
