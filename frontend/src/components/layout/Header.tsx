"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Search, Settings, User, X } from "lucide-react";
import { BrandMark } from "@/components/artwork/BrandMark";
import { Navigation } from "@/components/layout/Navigation";
import { SearchBar } from "@/components/movies/SearchBar";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useCineMatch } from "@/context/CineMatchContext";

export function Header() {
  const router = useRouter();
  const { userId } = useCineMatch();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-300 ${
        scrolled ? "glass border-b border-border" : "bg-gradient-to-b from-bg/90 to-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-12">
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <BrandMark className="h-9 w-9 transition-transform duration-300 group-hover:scale-105" />
          <div className="leading-none">
            <span className="font-display text-lg font-bold tracking-tight text-text">
              CineMatch<span className="text-accent">.AI</span>
            </span>
            <span className="hidden sm:block font-meta text-[9.5px] font-semibold uppercase tracking-[0.22em] text-text-muted mt-0.5">
              Intelligence Engine
            </span>
          </div>
        </Link>

        <Navigation />

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search movies"
            className="flex h-10 w-10 items-center justify-center rounded-full text-text hover:bg-surface-2 transition-colors cursor-pointer"
          >
            {searchOpen ? <X className="h-[18px] w-[18px]" /> : <Search className="h-[18px] w-[18px]" />}
          </button>

          <ThemeToggle />

          <Link
            href="/settings"
            aria-label="Settings"
            className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full text-text hover:bg-surface-2 transition-colors"
          >
            <Settings className="h-[18px] w-[18px]" />
          </Link>

          <Link
            href="/profile"
            className="flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1.5 ring-1 ring-border hover:ring-border-strong transition-colors"
            title="Your Taste DNA & Profile"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-white">
              <User className="h-3.5 w-3.5" />
            </span>
            <span className="hidden sm:inline font-meta text-xs font-semibold text-text">
              #{userId}
            </span>
          </Link>
        </div>
      </div>

      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-t border-border glass overflow-visible"
          >
            <div className="mx-auto max-w-2xl px-4 py-3 sm:px-8">
              <SearchBar
                value={query}
                onChange={setQuery}
                size="md"
                autoFocus
                onSubmit={(val) => {
                  setSearchOpen(false);
                  router.push(`/discover?q=${encodeURIComponent(val.trim())}`);
                }}
                onSelectMovie={(m) => {
                  setSearchOpen(false);
                  router.push(`/movies/${m.movieId}`);
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
