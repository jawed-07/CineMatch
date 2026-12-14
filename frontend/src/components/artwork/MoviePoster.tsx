"use client";

import React from "react";

export function parseMovieTitle(rawTitle: string): { cleanTitle: string; year: string | null } {
  const match = rawTitle.match(/^(.*)\((\d{4})\)\s*$/);
  if (!match) return { cleanTitle: rawTitle, year: null };
  return { cleanTitle: match[1].trim(), year: match[2] };
}

interface GenrePalette {
  bg: string;
  accent: string;
  secondary: string;
  motif: "orbital" | "noir" | "prism" | "slash" | "wave";
}

const GENRE_PALETTES: Record<string, GenrePalette> = {
  "Sci-Fi": {
    bg: "linear-gradient(155deg, #120B24 0%, #24124A 52%, #09080F 100%)",
    accent: "#A855F7",
    secondary: "#C6FF6B",
    motif: "orbital",
  },
  "Film-Noir": {
    bg: "linear-gradient(155deg, #0D0C12 0%, #231D30 50%, #07060B 100%)",
    accent: "#D8B4FE",
    secondary: "#F5F1FA",
    motif: "noir",
  },
  Drama: {
    bg: "linear-gradient(155deg, #191026 0%, #3A195E 55%, #0D0914 100%)",
    accent: "#D8B4FE",
    secondary: "#A855F7",
    motif: "wave",
  },
  Comedy: {
    bg: "linear-gradient(155deg, #1A102B 0%, #4C1D95 52%, #130B20 100%)",
    accent: "#C6FF6B",
    secondary: "#D8B4FE",
    motif: "prism",
  },
  Action: {
    bg: "linear-gradient(155deg, #1C0D24 0%, #581C87 50%, #09080F 100%)",
    accent: "#A855F7",
    secondary: "#C6FF6B",
    motif: "slash",
  },
  Thriller: {
    bg: "linear-gradient(155deg, #0D0916 0%, #311052 55%, #08060C 100%)",
    accent: "#A855F7",
    secondary: "#D8B4FE",
    motif: "noir",
  },
  Animation: {
    bg: "linear-gradient(155deg, #1B1235 0%, #6D28D9 52%, #120B24 100%)",
    accent: "#C6FF6B",
    secondary: "#F5F1FA",
    motif: "prism",
  },
  Documentary: {
    bg: "linear-gradient(155deg, #12101A 0%, #2B2142 52%, #09080F 100%)",
    accent: "#D8B4FE",
    secondary: "#C6FF6B",
    motif: "wave",
  },
};

const DEFAULT_PALETTE: GenrePalette = {
  bg: "linear-gradient(155deg, #171222 0%, #3B1868 55%, #09080F 100%)",
  accent: "#A855F7",
  secondary: "#D8B4FE",
  motif: "orbital",
};

interface MoviePosterProps {
  movieId: number;
  title: string;
  genres: string;
  compact?: boolean;
  className?: string;
}

export function MoviePoster({
  movieId,
  title,
  genres,
  compact = false,
  className = "",
}: MoviePosterProps) {
  const { cleanTitle, year } = parseMovieTitle(title);
  const primaryGenre = genres.split("|")[0]?.trim() || "Cinema";
  const palette = GENRE_PALETTES[primaryGenre] ?? DEFAULT_PALETTE;
  const rotation = (movieId * 37) % 360;

  return (
    <div
      className={`relative overflow-hidden select-none flex flex-col justify-between ${
        compact ? "p-3.5" : "p-5"
      } ${className}`}
      style={{ background: palette.bg }}
    >
      {/* Subtle geometric SVG artwork */}
      <svg
        viewBox="0 0 240 340"
        className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {palette.motif === "orbital" && (
          <g transform={`rotate(${rotation} 120 150)`}>
            <circle cx="120" cy="150" r="82" fill="none" stroke={palette.accent} strokeWidth="1.2" strokeDasharray="4 6" />
            <circle cx="120" cy="150" r="52" fill="none" stroke={palette.secondary} strokeWidth="0.9" />
            <circle cx="188" cy="108" r="5" fill={palette.secondary} />
          </g>
        )}
        {palette.motif === "noir" && (
          <g>
            <line x1="-20" y1="60" x2="260" y2="240" stroke={palette.accent} strokeWidth="1.5" />
            <line x1="-20" y1="110" x2="260" y2="290" stroke={palette.secondary} strokeWidth="0.8" strokeOpacity="0.6" />
            <rect x="130" y="30" width="90" height="140" fill={palette.accent} fillOpacity="0.1" transform={`rotate(${(movieId % 25) - 12} 175 100)`} />
          </g>
        )}
        {palette.motif === "prism" && (
          <g transform={`rotate(${rotation % 90} 120 150)`}>
            <polygon points="120,45 205,195 35,195" fill="none" stroke={palette.accent} strokeWidth="1.4" />
            <polygon points="120,78 180,180 60,180" fill={palette.secondary} fillOpacity="0.1" stroke={palette.secondary} strokeWidth="0.9" />
          </g>
        )}
        {palette.motif === "slash" && (
          <g>
            <path d="M-10 260 L220 20 L255 20 L25 260 Z" fill={palette.accent} fillOpacity="0.16" />
            <path d="M40 310 L260 90" stroke={palette.secondary} strokeWidth="1.4" />
          </g>
        )}
        {palette.motif === "wave" && (
          <g>
            <path d="M0 140 Q 80 90 160 140 T 260 140" fill="none" stroke={palette.accent} strokeWidth="1.3" />
            <path d="M0 165 Q 80 115 160 165 T 260 165" fill="none" stroke={palette.secondary} strokeWidth="0.9" strokeOpacity="0.7" />
          </g>
        )}
      </svg>

      {/* Top editorial metadata */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="font-meta text-[10px] uppercase tracking-[0.2em] text-white/75 px-2 py-0.5 rounded-full border border-white/15 bg-black/25 backdrop-blur-sm">
          {primaryGenre}
        </span>
        {year && (
          <span className="font-meta text-[11px] font-medium tracking-widest text-white/70">
            {year}
          </span>
        )}
      </div>

      {/* Bottom typographic film plate */}
      <div className="relative z-10 mt-auto">
        <div className="h-px w-8 mb-2.5" style={{ backgroundColor: palette.accent }} />
        <h3
          className={`font-display font-semibold text-white leading-tight tracking-tight line-clamp-3 ${
            compact ? "text-sm" : "text-lg"
          }`}
        >
          {cleanTitle}
        </h3>
        <p className="font-meta text-[10px] tracking-[0.16em] uppercase text-white/55 mt-1.5">
          Catalog #{movieId}
        </p>
      </div>
    </div>
  );
}
