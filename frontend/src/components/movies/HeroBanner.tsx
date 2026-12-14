"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Info, Play, Star } from "lucide-react";
import { ArtworkImage } from "@/components/artwork/ArtworkImage";
import { useMovieModal } from "@/components/movies/MovieDetailsModal";
import { HeroSkeleton } from "@/components/ui/LoadingSkeleton";
import { RecommendationBadge } from "@/components/ui/RecommendationBadge";
import { WatchlistButton } from "@/components/ui/WatchlistButton";
import { useArtwork } from "@/lib/artwork";
import { explainSignal, type MovieSummary } from "@/lib/normalize";

interface HeroBannerProps {
  featured: MovieSummary[];
  liked?: string[];
  loading?: boolean;
  eyebrow?: string;
}

export function HeroBanner({ featured, liked = [], loading = false, eyebrow = "Featured Pick" }: HeroBannerProps) {
  const { openMovie } = useMovieModal();
  const [index, setIndex] = useState(0);

  const items = featured.slice(0, 5);
  const current = items[index] ?? items[0];
  const art = useArtwork(current?.movieId ?? 0);

  useEffect(() => {
    if (items.length <= 1) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % items.length), 9000);
    return () => clearInterval(t);
  }, [items.length]);

  if (loading || !current) return <HeroSkeleton />;

  const reason = explainSignal(current, liked);

  return (
    <section
      aria-label="Featured film"
      className="relative -mt-16 flex min-h-[560px] h-[78vh] max-h-[820px] w-full items-end overflow-hidden"
    >
      {/* Ambient violet aurora */}
      <div className="aurora pointer-events-none absolute -right-24 -top-24 h-[520px] w-[520px] rounded-full opacity-50" />

      {/* Backdrop transition */}
      <AnimatePresence mode="wait">
        <motion.div
          key={current.movieId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7 }}
          className="absolute inset-0"
        >
          <ArtworkImage
            movie={current}
            kind="backdrop"
            priority
            sizes="100vw"
            imgClassName="ken-burns"
            placeholderLabel="Featured Editorial"
          />
        </motion.div>
      </AnimatePresence>

      {/* Dual cinematic gradient masks */}
      <div className="pointer-events-none absolute inset-0" style={{ background: "var(--hero-fade-x)" }} />
      <div className="pointer-events-none absolute inset-0" style={{ background: "var(--hero-fade-y)" }} />

      {/* Foreground content */}
      <div className="relative z-20 mx-auto w-full max-w-[1600px] px-4 pb-14 pt-28 sm:px-8 sm:pb-20 lg:px-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.movieId}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-brand/20 px-3 py-1 font-meta text-[11px] font-bold uppercase tracking-[0.18em] text-accent ring-1 ring-border-strong">
                {eyebrow}
              </span>
              <RecommendationBadge signal={current.signal} size="md" />
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.04] text-text sm:text-5xl lg:text-6xl">
              {current.title}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-meta text-sm font-medium text-text-muted">
              {current.year && <span className="text-text">{current.year}</span>}
              {current.genres.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{current.genres.join(" · ")}</span>
                </>
              )}
              {current.avgRating !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-text">
                    <Star className="h-4 w-4 fill-current text-amber-400" />
                    {current.avgRating.toFixed(2)}
                  </span>
                </>
              )}
            </div>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-text-muted sm:text-base line-clamp-3">
              {art?.overview ??
                reason ??
                `Curated from MovieLens 1M (${current.genres.join(", ")}). Explore full ratings, semantic matches, and similar cinema.`}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={`/movies/${current.movieId}`}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-sm font-semibold text-white shadow-lg shadow-brand/30 hover:bg-accent transition-colors"
              >
                <Play className="h-4 w-4 fill-current" />
                Explore Film
              </Link>
              <button
                type="button"
                onClick={() => openMovie(current)}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-surface-2/80 px-6 text-sm font-semibold text-text ring-1 ring-border hover:ring-border-strong backdrop-blur-md transition-colors cursor-pointer"
              >
                <Info className="h-4 w-4" />
                More Info
              </button>
              <WatchlistButton movie={current} variant="full" />
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Slide indicators */}
        {items.length > 1 && (
          <div className="mt-8 flex items-center gap-2" role="tablist" aria-label="Featured slides">
            {items.map((item, i) => (
              <button
                key={item.movieId}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Show ${item.title}`}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  i === index ? "w-8 bg-brand" : "w-2 bg-text-muted/35 hover:bg-text-muted/60"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
