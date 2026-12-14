"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import type { WatchlistMovie } from "@/types/cinematch";

export type ThemeMode = "dark" | "light";

interface CineMatchContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  userId: number;
  setUserId: (id: number) => void;
  alpha: number;
  setAlpha: (alpha: number) => void;
  watchlist: WatchlistMovie[];
  isInWatchlist: (movieId: number) => boolean;
  toggleWatchlist: (movie: Omit<WatchlistMovie, "added_at">) => void;
  removeFromWatchlist: (movieId: number) => void;
  clearWatchlist: () => void;
}

const CineMatchContext = createContext<CineMatchContextValue | undefined>(undefined);

const THEME_KEY = "cinematch-theme";
const USER_KEY = "cinematch-user-id";
const ALPHA_KEY = "cinematch-alpha";
const WATCHLIST_KEY = "cinematch-watchlist";

export function CineMatchProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("dark");
  const [userId, setUserIdState] = useState<number>(1841);
  const [alpha, setAlphaState] = useState<number>(0.5);
  const [watchlist, setWatchlist] = useState<WatchlistMovie[]>([]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        setThemeState(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      } else {
        document.documentElement.setAttribute("data-theme", "dark");
      }

      const savedUser = localStorage.getItem(USER_KEY);
      if (savedUser) {
        const parsed = Number.parseInt(savedUser, 10);
        if (Number.isFinite(parsed) && parsed >= 1) setUserIdState(parsed);
      }

      const savedAlpha = localStorage.getItem(ALPHA_KEY);
      if (savedAlpha) {
        const parsed = Number.parseFloat(savedAlpha);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) setAlphaState(parsed);
      }

      const savedWatchlist = localStorage.getItem(WATCHLIST_KEY);
      if (savedWatchlist) {
        const parsed = JSON.parse(savedWatchlist);
        if (Array.isArray(parsed)) setWatchlist(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    const root = document.documentElement;
    root.classList.add("theme-transition");
    root.setAttribute("data-theme", next);
    window.setTimeout(() => root.classList.remove("theme-transition"), 450);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const setUserId = useCallback((id: number) => {
    if (!Number.isFinite(id) || id < 1) return;
    setUserIdState(id);
    try {
      localStorage.setItem(USER_KEY, String(id));
    } catch {
      // ignore
    }
  }, []);

  const setAlpha = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, Math.round(next * 100) / 100));
    setAlphaState(clamped);
    try {
      localStorage.setItem(ALPHA_KEY, String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const isInWatchlist = useCallback(
    (movieId: number) => watchlist.some((m) => m.movie_id === movieId),
    [watchlist]
  );

  const toggleWatchlist = useCallback((movie: Omit<WatchlistMovie, "added_at">) => {
    setWatchlist((prev) => {
      const exists = prev.some((m) => m.movie_id === movie.movie_id);
      const next = exists
        ? prev.filter((m) => m.movie_id !== movie.movie_id)
        : [{ ...movie, added_at: Date.now() }, ...prev];
      try {
        localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const removeFromWatchlist = useCallback((movieId: number) => {
    setWatchlist((prev) => {
      const next = prev.filter((m) => m.movie_id !== movieId);
      try {
        localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearWatchlist = useCallback(() => {
    setWatchlist([]);
    try {
      localStorage.removeItem(WATCHLIST_KEY);
    } catch {
      // ignore
    }
  }, []);

  return (
    <CineMatchContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        userId,
        setUserId,
        alpha,
        setAlpha,
        watchlist,
        isInWatchlist,
        toggleWatchlist,
        removeFromWatchlist,
        clearWatchlist,
      }}
    >
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </CineMatchContext.Provider>
  );
}

export function useCineMatch() {
  const ctx = useContext(CineMatchContext);
  if (!ctx) {
    throw new Error("useCineMatch must be used inside CineMatchProvider");
  }
  return ctx;
}
