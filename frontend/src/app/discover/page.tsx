"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Film, LayoutGrid, Rows3 } from "lucide-react";
import { GenreFilter } from "@/components/movies/GenreFilter";
import { MovieGrid } from "@/components/movies/MovieGrid";
import { SearchBar } from "@/components/movies/SearchBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { cinematchApi } from "@/lib/api";
import { fromListItem, type MovieSummary } from "@/lib/normalize";

type SortKey = "default" | "rating" | "popularity" | "title";

function DiscoverInner({ defaultVariant = "landscape" }: { defaultVariant?: "poster" | "landscape" }) {
  const router = useRouter();
  const params = useSearchParams();

  const [query, setQuery] = useState(params.get("q") || "");
  const [debounced, setDebounced] = useState(params.get("q") || "");
  const [genre, setGenre] = useState<string | null>(params.get("genre") || null);
  const [sort, setSort] = useState<SortKey>("default");
  const [view, setView] = useState<"poster" | "landscape">(defaultVariant);
  const [page, setPage] = useState(1);

  const [movies, setMovies] = useState<MovieSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(query.trim());
      setPage(1);
    }, 260);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    cinematchApi
      .getMovies({
        page,
        pageSize: view === "landscape" ? 18 : 28,
        search: debounced || undefined,
        genre: genre ?? undefined,
      })
      .then((res) => {
        if (!cancelled) {
          setMovies(res.movies.map(fromListItem));
          setTotal(res.total);
          setTotalPages(res.total_pages);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load films");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, debounced, genre, view]);

  const sorted = useMemo(() => {
    const list = [...movies];
    if (sort === "rating") list.sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0));
    else if (sort === "popularity") list.sort((a, b) => (b.ratingCount ?? 0) - (a.ratingCount ?? 0));
    else if (sort === "title") list.sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [movies, sort]);

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-8 lg:px-12 space-y-6">
      <div className="max-w-3xl space-y-4">
        <div>
          <p className="font-meta text-[11px] font-bold uppercase tracking-[0.2em] text-accent">
            MovieLens 1M · 3,883 Films
          </p>
          <h1 className="font-display text-3xl font-bold text-text sm:text-4xl mt-1">
            Discover Cinema
          </h1>
        </div>
        <SearchBar
          value={query}
          onChange={setQuery}
          onSelectMovie={(m) => router.push(`/movies/${m.movieId}`)}
        />
      </div>

      <GenreFilter
        value={genre}
        onChange={(g) => {
          setGenre(g);
          setPage(1);
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <p className="font-meta text-xs text-text-muted">
          {loading ? "Loading catalog…" : `${total.toLocaleString()} films · Page ${page} of ${totalPages}`}
        </p>
        <div className="flex items-center gap-2">
          <select
            aria-label="Sort films"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="rounded-full bg-surface-2 px-3.5 py-1.5 font-meta text-xs font-semibold text-text ring-1 ring-border cursor-pointer"
          >
            <option value="default">Catalog Order</option>
            <option value="rating">Highest Rated</option>
            <option value="popularity">Most Rated</option>
            <option value="title">Title (A–Z)</option>
          </select>

          <div className="flex rounded-full bg-surface-2 p-0.5 ring-1 ring-border">
            <button
              type="button"
              onClick={() => setView("poster")}
              aria-label="Poster grid view"
              className={`rounded-full p-1.5 cursor-pointer ${view === "poster" ? "bg-brand text-white" : "text-text-muted"}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setView("landscape")}
              aria-label="Landscape thumbnail view"
              className={`rounded-full p-1.5 cursor-pointer ${view === "landscape" ? "bg-brand text-white" : "text-text-muted"}`}
            >
              <Rows3 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-danger/10 p-4 text-sm text-text ring-1 ring-danger/30">
          {error}
        </div>
      )}

      {!loading && sorted.length === 0 ? (
        <EmptyState
          icon={Film}
          title="No matching films"
          description="Try a different title keyword or clear your genre filter."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setGenre(null);
              }}
              className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <MovieGrid movies={sorted} variant={view} loading={loading} skeletonCount={12} />
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-4 py-2 font-meta text-xs font-semibold text-text ring-1 ring-border disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>
          <span className="font-meta text-xs text-text-muted">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-4 py-2 font-meta text-xs font-semibold text-text ring-1 ring-border disabled:opacity-40 cursor-pointer"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-[1600px] px-4 py-12 text-sm text-text-muted">Loading Discover…</div>}>
      <DiscoverInner defaultVariant="landscape" />
    </Suspense>
  );
}
