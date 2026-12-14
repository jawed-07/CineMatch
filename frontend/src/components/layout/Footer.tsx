"use client";

import React from "react";
import Link from "next/link";
import { BrandMark } from "@/components/artwork/BrandMark";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border bg-surface/50">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-center gap-3">
          <BrandMark className="h-8 w-8" />
          <div>
            <p className="font-display text-sm font-semibold text-text">
              CineMatch AI
            </p>
            <p className="font-meta text-xs text-text-muted">
              Discover movies. Find your next obsession.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-meta text-text-muted">
          <span>MovieLens 1M · 3,883 Films · 6,040 Profiles</span>
          <span>KNNWithMeans + TF-IDF Hybrid (α = 0.5)</span>
          <Link href="/settings" className="hover:text-accent transition-colors">
            Preferences
          </Link>
        </div>
      </div>
    </footer>
  );
}
