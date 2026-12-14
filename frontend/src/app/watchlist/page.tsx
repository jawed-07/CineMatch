"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Trash2 } from "lucide-react";
import { MovieGrid } from "@/components/movies/MovieGrid";
import { EmptyState } from "@/components/ui/EmptyState";
import { useCineMatch } from "@/context/CineMatchContext";
import { fromWatchlist } from "@/lib/normalize";

type WatchlistSort = "recent" | "title";

export default function WatchlistPage() {
  const { watchlist, clearWatchlist } = useCineMatch();
  const [sortBy, setSortBy] = useState<WatchlistSort>("recent");

  const movies = useMemo(() => {
    const items = [...watchlist];
    if (sortBy === "title") items.sort((a, b) => a.title.localeCompare(b.title));
    else items.sort((a, b) => b.added_at - a.added_at);
    return items.map(fromWatchlist);
  }, [watchlist, sortBy]);

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-10 sm:px-8 lg:px-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-meta text-[11px] font-bold uppercase tracking-[0.2em] text-accent">
            Saved Collection
          </p>
          <h1 className="font-display text-3xl font-bold text-text sm:text-4xl mt-1">
            My Watchlist
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {watchlist.length} {watchlist.length === 1 ? "film" : "films"} saved locally.
          </p>
        </div>

        {watchlist.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              aria-label="Sort watchlist"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as WatchlistSort)}
              className="rounded-full bg-surface-2 px-3.5 py-2 font-meta text-xs font-semibold text-text ring-1 ring-border cursor-pointer"
            >
              <option value="recent">Recently Added</option>
              <option value="title">Title (A–Z)</option>
            </select>
            <button
              type="button"
              onClick={clearWatchlist}
              className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-2 font-meta text-xs font-semibold text-text-muted ring-1 ring-border hover:text-danger cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        )}
      </div>

      {movies.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Your watchlist is empty"
          description="Tap the + button on any movie poster to build your personal screening queue."
          action={
            <Link
              href="/discover"
              className="rounded-full bg-brand px-6 py-3 text-sm font-semibold text-white hover:bg-accent transition-colors"
            >
              Discover Films
            </Link>
          }
        />
      ) : (
        <MovieGrid movies={movies} variant="poster" />
      )}
    </div>
  );
}
