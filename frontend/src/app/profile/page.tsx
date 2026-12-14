"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { BarChart3, Dna, Film, Sparkles, Star, UserX } from "lucide-react";
import { useCineMatch } from "@/context/CineMatchContext";
import { cinematchApi } from "@/lib/api";
import { pageVariants } from "@/lib/motion";
import type { UserHistoryResponse } from "@/types/cinematch";

export default function ProfilePage() {
  const { userId, setUserId } = useCineMatch();
  const [userInput, setUserInput] = useState(String(userId));
  const [data, setData] = useState<UserHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setUserInput(String(userId));
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await cinematchApi.getUserHistory(userId, 200);
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load user profile");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const dna = useMemo(() => {
    if (!data?.is_known_user || data.history.length === 0) return null;
    const items = data.history;
    const avg = items.reduce((acc, it) => acc + it.rating, 0) / items.length;
    const liked = items.filter((it) => it.rating >= 4);

    const ratingCounts = [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: items.filter((it) => it.rating === star).length,
    }));
    const maxRatingCount = Math.max(1, ...ratingCounts.map((r) => r.count));

    const genreMap = new Map<string, { count: number; sum: number }>();
    for (const item of items) {
      for (const g of item.genres.split("|")) {
        if (!g) continue;
        const prev = genreMap.get(g) ?? { count: 0, sum: 0 };
        genreMap.set(g, { count: prev.count + 1, sum: prev.sum + item.rating });
      }
    }
    const topGenres = Array.from(genreMap.entries())
      .map(([genre, val]) => ({
        genre,
        count: val.count,
        avg: val.sum / val.count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);
    const maxGenreCount = Math.max(1, ...topGenres.map((g) => g.count));

    return {
      avg,
      likedCount: liked.length,
      ratingCounts,
      maxRatingCount,
      topGenres,
      maxGenreCount,
    };
  }, [data]);

  const handleSwitch = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(userInput, 10);
    if (Number.isFinite(parsed) && parsed >= 1) setUserId(parsed);
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="hidden"
      animate="visible"
      className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
        <div>
          <span className="font-meta text-xs uppercase tracking-[0.22em] text-accent inline-flex items-center gap-1.5">
            <Dna className="h-3.5 w-3.5" />
            Real Training History Analysis
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-text mt-1">
            Your Taste DNA · User #{userId}
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Computed strictly from MovieLens 1M training ratings (no test-set leakage).
          </p>
        </div>

        <form onSubmit={handleSwitch} className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            aria-label="User ID"
            className="w-28 rounded-xl border border-border bg-surface px-3 py-2 text-sm font-meta text-text"
          />
          <button
            type="submit"
            className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-accent transition-colors cursor-pointer"
          >
            Load Profile
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-text mb-6">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="h-64 rounded-3xl border border-border bg-surface animate-pulse" />
          <div className="h-64 rounded-3xl border border-border bg-surface animate-pulse" />
        </div>
      ) : !data?.is_known_user || !dna ? (
        <div className="rounded-3xl border border-border bg-surface/65 p-14 text-center max-w-xl mx-auto">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-elevated text-accent">
            <UserX className="h-7 w-7" />
          </div>
          <h2 className="font-display text-2xl font-bold text-text">
            No Training History for User #{userId}
          </h2>
          <p className="text-sm text-text-muted mt-2">
            This profile is in cold-start mode. CineMatch AI automatically falls back to Bayesian-weighted
            popular classics on the Discover page.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setUserId(1841)}
              className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white cursor-pointer hover:bg-accent"
            >
              Load Sample User #1841
            </button>
            <button
              type="button"
              onClick={() => setUserId(1)}
              className="rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-text cursor-pointer hover:border-accent"
            >
              Load User #1
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-10">
          {/* Summary Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-surface p-6">
              <span className="font-meta text-xs uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <Film className="h-4 w-4 text-accent" />
                Total Training Ratings
              </span>
              <p className="font-display text-3xl font-bold text-text mt-2">
                {data.total_ratings.toLocaleString()}
              </p>
              <p className="text-xs font-meta text-text-muted mt-1">
                Showing top {data.count} in DNA sample
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-6">
              <span className="font-meta text-xs uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <Star className="h-4 w-4 text-acid-lime" />
                Mean Sample Rating
              </span>
              <p className="font-display text-3xl font-bold text-text mt-2">
                {dna.avg.toFixed(2)} / 5
              </p>
              <p className="text-xs font-meta text-text-muted mt-1">
                {dna.likedCount} films rated 4★ or 5★
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-6">
              <span className="font-meta text-xs uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-accent" />
                Dominant Genre
              </span>
              <p className="font-display text-3xl font-bold text-text mt-2">
                {dna.topGenres[0]?.genre ?? "Mixed"}
              </p>
              <p className="text-xs font-meta text-text-muted mt-1">
                {dna.topGenres[0]?.count ?? 0} rated films · avg{" "}
                {dna.topGenres[0]?.avg.toFixed(2) ?? "—"}★
              </p>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Genre Affinity */}
            <div className="rounded-3xl border border-border bg-surface p-6">
              <h2 className="font-display text-xl font-bold text-text flex items-center gap-2 mb-5">
                <BarChart3 className="h-5 w-5 text-accent" />
                Favourite Genres
              </h2>
              <div className="space-y-3.5">
                {dna.topGenres.map((g) => (
                  <div key={g.genre}>
                    <div className="flex items-center justify-between text-xs font-meta mb-1">
                      <span className="font-medium text-text">{g.genre}</span>
                      <span className="text-text-muted">
                        {g.count} films · {g.avg.toFixed(2)}★
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(g.count / dna.maxGenreCount) * 100}%` }}
                        transition={{ duration: 0.6, ease: "easeOut" }}
                        className="h-full rounded-full bg-gradient-to-r from-brand to-accent"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Rating Distribution */}
            <div className="rounded-3xl border border-border bg-surface p-6">
              <h2 className="font-display text-xl font-bold text-text flex items-center gap-2 mb-5">
                <Star className="h-5 w-5 text-acid-lime" />
                Rating Distribution
              </h2>
              <div className="space-y-3.5">
                {dna.ratingCounts.map((r) => (
                  <div key={r.star}>
                    <div className="flex items-center justify-between text-xs font-meta mb-1">
                      <span className="font-medium text-text">{r.star} Stars</span>
                      <span className="text-text-muted">{r.count} films</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(r.count / dna.maxRatingCount) * 100}%` }}
                        transition={{ duration: 0.6, ease: "easeOut" }}
                        className="h-full rounded-full"
                        style={{
                          backgroundColor: r.star >= 4 ? "var(--acid-lime)" : "var(--accent)",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Top Rated Films Table */}
          <div className="rounded-3xl border border-border bg-surface p-6">
            <h2 className="font-display text-xl font-bold text-text mb-4">
              Highest-Rated Films in Training History
            </h2>
            <div className="divide-y divide-border">
              {data.history.slice(0, 15).map((item) => (
                <div
                  key={item.movie_id}
                  className="flex items-center justify-between gap-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/movies/${item.movie_id}`}
                      className="font-medium text-text hover:text-accent transition-colors truncate block"
                    >
                      {item.title}
                    </Link>
                    <p className="font-meta text-xs text-text-muted">
                      {item.genres.replaceAll("|", " · ")}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-surface-elevated px-3 py-1 font-meta text-xs font-semibold text-accent">
                    {item.rating} / 5 ★
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
