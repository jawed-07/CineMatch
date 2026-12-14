"use client";

import React from "react";

export const ALL_GENRES = [
  "Action",
  "Adventure",
  "Animation",
  "Children's",
  "Comedy",
  "Crime",
  "Documentary",
  "Drama",
  "Fantasy",
  "Film-Noir",
  "Horror",
  "Musical",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Thriller",
  "War",
  "Western",
];

interface GenreFilterProps {
  value: string | null;
  onChange: (genre: string | null) => void;
  genres?: string[];
}

/** YouTube-style chip rail. Horizontally scrollable on small screens. */
export function GenreFilter({ value, onChange, genres = ALL_GENRES }: GenreFilterProps) {
  const chip = (active: boolean) =>
    `shrink-0 rounded-lg px-3.5 py-1.5 font-meta text-[13px] font-semibold transition-colors cursor-pointer ${
      active ? "bg-text text-bg" : "bg-surface-2 text-text hover:bg-surface-elevated ring-1 ring-border"
    }`;

  return (
    <div role="group" aria-label="Filter by genre" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
      <button type="button" aria-pressed={value === null} onClick={() => onChange(null)} className={chip(value === null)}>
        All
      </button>
      {genres.map((g) => (
        <button key={g} type="button" aria-pressed={value === g} onClick={() => onChange(value === g ? null : g)} className={chip(value === g)}>
          {g}
        </button>
      ))}
    </div>
  );
}
