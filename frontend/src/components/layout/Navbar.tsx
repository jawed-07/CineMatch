"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  Compass,
  Menu,
  Moon,
  Settings,
  Sparkles,
  Sun,
  User,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/artwork/BrandMark";
import { useCineMatch } from "@/context/CineMatchContext";

const NAV_ITEMS = [
  { href: "/", label: "Discover", icon: Sparkles },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/profile", label: "Taste DNA", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme, userId, watchlist } = useCineMatch();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/80 glass-surface">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 group">
          <BrandMark className="h-9 w-9 transition-transform duration-300 group-hover:scale-105" />
          <div className="leading-none">
            <span className="font-display text-lg font-bold tracking-tight text-text block">
              CineMatch <span className="text-accent">AI</span>
            </span>
            <span className="font-meta text-[10px] uppercase tracking-[0.2em] text-text-muted hidden sm:block">
              Editorial Cinema Engine
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1 rounded-full border border-border bg-surface/60 p-1">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active ? "text-white" : "text-text-muted hover:text-text"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-brand shadow-sm"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{item.label}</span>
                {item.href === "/watchlist" && watchlist.length > 0 && (
                  <span
                    className={`relative z-10 ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-meta font-semibold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-brand/20 text-accent"
                    }`}
                  >
                    {watchlist.length}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/profile"
            className="hidden sm:flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1.5 text-xs font-meta text-text-muted hover:border-accent/50 hover:text-text transition-colors"
            title="Active MovieLens User Profile"
          >
            <span className="h-2 w-2 rounded-full bg-acid-lime" />
            <span>User #{userId}</span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface/80 text-text hover:border-accent/60 hover:text-accent transition-colors cursor-pointer"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="flex md:hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-surface/80 text-text cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="md:hidden border-t border-border bg-surface/95 backdrop-blur-xl overflow-hidden"
          >
            <nav className="flex flex-col gap-1 px-4 py-3">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-brand text-white"
                        : "text-text-muted hover:bg-surface-elevated hover:text-text"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.href === "/watchlist" && watchlist.length > 0 && (
                      <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs font-meta">
                        {watchlist.length}
                      </span>
                    )}
                  </Link>
                );
              })}
              <div className="mt-2 pt-2 border-t border-border flex items-center justify-between text-xs font-meta text-text-muted px-2">
                <span>Active Profile</span>
                <span className="text-text font-semibold">User #{userId}</span>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
