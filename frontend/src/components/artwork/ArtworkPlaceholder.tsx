"use client";

import React from "react";

/**
 * Designed fallback artwork used when no verified poster/backdrop exists.
 * It is deliberately typographic (title + year on a genre-coded plate) so it
 * reads as an editorial placeholder, never as a fake poster.
 */

const GENRE_TONES: Record<string, [string, string]> = {
  Action: ["#3b0764", "#7c2d12"],
  Adventure: ["#312e81", "#065f46"],
  Animation: ["#5b21b6", "#be185d"],
  "Children's": ["#6d28d9", "#0e7490"],
  Comedy: ["#6b21a8", "#b45309"],
  Crime: ["#1e1b4b", "#450a0a"],
  Documentary: ["#1f2937", "#3730a3"],
  Drama: ["#3b0764", "#1e1b4b"],
  Fantasy: ["#4c1d95", "#0f766e"],
  "Film-Noir": ["#18181b", "#3f3f46"],
  Horror: ["#1c1917", "#7f1d1d"],
  Musical: ["#86198f", "#4338ca"],
  Mystery: ["#1e1b4b", "#312e81"],
  Romance: ["#831843", "#4c1d95"],
  "Sci-Fi": ["#1e1b4b", "#5b21b6"],
  Thriller: ["#0f0a1e", "#4c1d95"],
  War: ["#292524", "#3f6212"],
  Western: ["#431407", "#78350f"],
};

interface ArtworkPlaceholderProps {
  movieId: number;
  title: string;
  year: number | null;
  genres: string[];
  orientation?: "portrait" | "landscape";
  label?: string;
  className?: string;
}

export function ArtworkPlaceholder({
  movieId,
  title,
  year,
  genres,
  orientation = "portrait",
  label,
  className = "",
}: ArtworkPlaceholderProps) {
  const primary = genres[0] ?? "Drama";
  const [from, to] = GENRE_TONES[primary] ?? ["#2e1065", "#1e1b4b"];
  const angle = 120 + ((movieId * 47) % 90);
  const ringX = orientation === "portrait" ? 70 : 78;

  return (
    <div
      className={`absolute inset-0 overflow-hidden select-none ${className}`}
      style={{ background: `linear-gradient(${angle}deg, ${from} 0%, #0b0a10 62%, ${to} 100%)` }}
      aria-hidden="true"
    >
      <svg className="absolute inset-0 h-full w-full opacity-40" preserveAspectRatio="xMidYMid slice" viewBox="0 0 100 100">
        <circle cx={ringX} cy="28" r="22" fill="none" stroke="#c4b5fd" strokeOpacity="0.35" strokeWidth="0.4" strokeDasharray="1.5 2" />
        <circle cx={ringX} cy="28" r="12" fill="none" stroke="#a855f7" strokeOpacity="0.45" strokeWidth="0.35" />
        <path d="M0 78 Q 30 66 60 78 T 120 78" fill="none" stroke="#a855f7" strokeOpacity="0.3" strokeWidth="0.35" />
      </svg>
      <div className={`absolute inset-0 flex flex-col justify-end ${orientation === "portrait" ? "p-3.5" : "p-5"}`}>
        <span className="font-meta text-[9px] uppercase tracking-[0.22em] text-white/55">
          {label ?? primary}
        </span>
        <span
          className={`font-display font-semibold leading-[1.1] text-white/95 line-clamp-3 mt-1 ${
            orientation === "portrait" ? "text-[15px]" : "text-xl"
          }`}
        >
          {title}
        </span>
        {year && <span className="font-meta text-[10px] tracking-widest text-white/50 mt-1">{year}</span>}
      </div>
    </div>
  );
}
