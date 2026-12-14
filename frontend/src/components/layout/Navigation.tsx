"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Bookmark, Compass, Film, Flame, Home } from "lucide-react";
import { useCineMatch } from "@/context/CineMatchContext";

export const PRIMARY_NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/movies", label: "Movies", icon: Film },
  { href: "/trending", label: "Trending", icon: Flame },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/watchlist", label: "My Watchlist", icon: Bookmark },
];

export function Navigation() {
  const pathname = usePathname();
  const { watchlist } = useCineMatch();

  return (
    <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
      {PRIMARY_NAV.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`relative rounded-full px-3.5 py-2 font-meta text-[13.5px] font-semibold transition-colors ${
              active ? "text-text" : "text-text-muted hover:text-text"
            }`}
          >
            {active && (
              <motion.span
                layoutId="ott-nav-pill"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-full bg-surface-2 ring-1 ring-border-strong"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.label}
              {item.href === "/watchlist" && watchlist.length > 0 && (
                <span className="rounded-full bg-brand px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {watchlist.length}
                </span>
              )}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
