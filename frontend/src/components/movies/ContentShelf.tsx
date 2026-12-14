"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { MovieCarousel } from "@/components/movies/MovieCarousel";
import { ShelfSkeleton } from "@/components/ui/LoadingSkeleton";

interface ContentShelfProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  eyebrow?: React.ReactNode;
  href?: string;
  loading?: boolean;
  variant?: "poster" | "landscape";
  children: React.ReactNode;
  id?: string;
}

export function ContentShelf({ title, subtitle, eyebrow, href, loading, variant = "poster", children, id }: ContentShelfProps) {
  if (loading) return <ShelfSkeleton variant={variant} />;

  const labelText = typeof title === "string" ? title : "Movie shelf";

  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      aria-label={labelText}
    >
      <div className="mb-2 flex items-end justify-between gap-4 px-4 sm:px-8 lg:px-12">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-1 flex items-center gap-1.5 font-meta text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
              {eyebrow}
            </p>
          )}
          <h2 className="font-display text-xl font-semibold text-text sm:text-2xl">
            {href ? (
              <Link href={href} className="group/title inline-flex items-center gap-1 hover:text-accent transition-colors">
                {title}
                <ChevronRight className="h-5 w-5 -translate-x-1 opacity-0 transition-all group-hover/title:translate-x-0 group-hover/title:opacity-100" />
              </Link>
            ) : (
              title
            )}
          </h2>
          {subtitle && <p className="mt-1 text-[13px] text-text-muted line-clamp-1">{subtitle}</p>}
        </div>
        {href && (
          <Link
            href={href}
            className="shrink-0 rounded-full px-3 py-1.5 font-meta text-xs font-semibold text-text-muted ring-1 ring-border hover:text-text hover:ring-border-strong transition-colors"
          >
            View all
          </Link>
        )}
      </div>
      <MovieCarousel ariaLabel={labelText}>{children}</MovieCarousel>
    </motion.section>
  );
}
