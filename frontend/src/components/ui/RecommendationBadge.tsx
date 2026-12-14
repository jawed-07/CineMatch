"use client";

import React from "react";
import { IntelligenceMark } from "@/components/artwork/BrandMark";
import type { RecSignal } from "@/lib/normalize";

interface RecommendationBadgeProps {
  signal: RecSignal | null;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Displays the real backend score with its true meaning — no invented
 * "match %". Each variant states what the number is.
 */
export function RecommendationBadge({ signal, size = "sm", className = "" }: RecommendationBadgeProps) {
  if (!signal) return null;

  let label = "";
  let title = "";
  let strong = false;

  switch (signal.kind) {
    case "hybrid":
      label = `Hybrid ${signal.hybrid.toFixed(2)}`;
      title = `CineMatch hybrid score ${signal.hybrid.toFixed(3)} (0–1) = 0.5 × normalised collaborative estimate (${signal.cf.toFixed(2)}★) + 0.5 × TF-IDF content similarity (${(signal.content * 100).toFixed(1)}%)`;
      strong = signal.hybrid >= 0.4;
      break;
    case "collaborative":
      label = `Pred ${signal.predicted.toFixed(1)}★`;
      title = `KNNWithMeans predicted rating ${signal.predicted.toFixed(2)} / 5 from similar viewers`;
      strong = signal.predicted >= 4.3;
      break;
    case "similar":
      label = `${Math.round(signal.similarity * 100)}% similar`;
      title = `TF-IDF cosine similarity of title and genres: ${(signal.similarity * 100).toFixed(1)}%`;
      strong = signal.similarity >= 0.5;
      break;
    case "popular":
      label = `${signal.weighted.toFixed(2)}★`;
      title = `Bayesian weighted rating from MovieLens training ratings: ${signal.weighted.toFixed(3)} / 5`;
      break;
    case "history":
      label = `You: ${signal.userRating}★`;
      title = `Your rating in the MovieLens training history`;
      break;
  }

  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full font-meta font-bold tracking-wide backdrop-blur-md ${
        size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"
      } ${
        strong
          ? "bg-[#8b5cf6] text-white shadow-[0_0_0_1px_rgba(196,181,253,0.4)]"
          : "bg-black/60 text-white/90 ring-1 ring-white/15"
      } ${className}`}
    >
      {(signal.kind === "hybrid" || signal.kind === "collaborative") && (
        <IntelligenceMark className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />
      )}
      {label}
    </span>
  );
}
