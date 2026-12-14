"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Search, X } from "lucide-react";
import { cinematchApi } from "@/lib/api";
import { fromListItem, type MovieSummary } from "@/lib/normalize";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: (value: string) => void;
  onSelectMovie?: (movie: MovieSummary) => void;
  autoFocus?: boolean;
  size?: "md" | "lg";
  placeholder?: string;
}

/** Search input with live title suggestions from GET /movies?search=… */
export function SearchBar({
  value,
  onChange,
  onSubmit,
  onSelectMovie,
  autoFocus = false,
  size = "lg",
  placeholder = "Search 3,883 films by title…",
}: SearchBarProps) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<MovieSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await cinematchApi.getMovies({ search: q, pageSize: 6 });
        if (!cancelled) setSuggestions(res.movies.map(fromListItem));
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [value]);

  const showList = open && value.trim().length >= 2 && (suggestions.length > 0 || loading);

  const choose = (m: MovieSummary) => {
    setOpen(false);
    setActive(-1);
    onSelectMovie?.(m);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(suggestions.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(-1, i - 1));
    } else if (e.key === "Enter") {
      if (active >= 0 && suggestions[active] && onSelectMovie) {
        e.preventDefault();
        choose(suggestions[active]);
      } else {
        setOpen(false);
        onSubmit?.(value);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="relative w-full">
      <div
        className={`flex items-center gap-3 rounded-full bg-surface ring-1 ring-border transition-shadow focus-within:ring-2 focus-within:ring-brand shadow-[var(--shadow-card)] ${
          size === "lg" ? "h-14 px-5" : "h-11 px-4"
        }`}
      >
        {loading ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-text-muted" /> : <Search className="h-5 w-5 shrink-0 text-text-muted" />}
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-label="Search films"
          autoFocus={autoFocus}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
          className={`w-full bg-transparent text-text placeholder:text-text-faint outline-none [&::-webkit-search-cancel-button]:hidden ${
            size === "lg" ? "text-base" : "text-sm"
          }`}
          style={{ outline: "none" }}
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onChange("");
              inputRef.current?.focus();
            }}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <AnimatePresence>
        {showList && (
          <motion.ul
            id={listId}
            role="listbox"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl bg-surface p-1.5 ring-1 ring-border shadow-[var(--shadow-pop)]"
          >
            {suggestions.map((m, i) => (
              <li
                key={m.movieId}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(m);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 ${
                  i === active ? "bg-surface-2" : ""
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Search className="h-4 w-4 shrink-0 text-text-faint" />
                  <span className="truncate font-title text-sm font-semibold text-text">{m.title}</span>
                </span>
                <span className="shrink-0 font-meta text-xs text-text-muted">
                  {[m.year, m.genres[0]].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
            {loading && suggestions.length === 0 && (
              <li className="px-3.5 py-3 font-meta text-xs text-text-muted">Searching…</li>
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
