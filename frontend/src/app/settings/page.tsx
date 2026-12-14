"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, Moon, RotateCcw, Sliders, Sun, UserCheck } from "lucide-react";
import { useCineMatch } from "@/context/CineMatchContext";
import { cinematchApi } from "@/lib/api";
import { pageVariants } from "@/lib/motion";
import type { HealthResponse } from "@/types/cinematch";

export default function SettingsPage() {
  const { theme, setTheme, userId, setUserId, alpha, setAlpha } = useCineMatch();
  const [userInput, setUserInput] = useState(String(userId));
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  useEffect(() => {
    setUserInput(String(userId));
  }, [userId]);

  useEffect(() => {
    cinematchApi
      .getHealth()
      .then(setHealth)
      .catch((err) =>
        setHealthError(err instanceof Error ? err.message : "Backend unreachable")
      );
  }, []);

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(userInput, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      setUserId(parsed);
    }
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="hidden"
      animate="visible"
      className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-8"
    >
      <div>
        <span className="font-meta text-xs uppercase tracking-[0.22em] text-accent">
          Appearance &amp; Engine
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-text mt-1">
          Settings
        </h1>
        <p className="text-sm text-text-muted mt-1">
          Customize your visual theme, active MovieLens profile, and hybrid recommendation weighting.
        </p>
      </div>

      {/* Theme Appearance */}
      <section className="rounded-3xl border border-border bg-surface p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-text">Theme Appearance</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
              theme === "dark"
                ? "border-accent bg-surface-elevated"
                : "border-border bg-bg/50 hover:border-accent/40"
            }`}
          >
            <Moon className="h-5 w-5 text-accent shrink-0" />
            <div>
              <p className="font-display font-semibold text-text">Obsidian Cinema (Dark)</p>
              <p className="font-meta text-xs text-text-muted">#09080F obsidian + violet depth</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
              theme === "light"
                ? "border-accent bg-surface-elevated"
                : "border-border bg-bg/50 hover:border-accent/40"
            }`}
          >
            <Sun className="h-5 w-5 text-accent shrink-0" />
            <div>
              <p className="font-display font-semibold text-text">Warm Editorial (Light)</p>
              <p className="font-meta text-xs text-text-muted">#F7F5F2 warm ivory + royal violet</p>
            </div>
          </button>
        </div>
      </section>

      {/* Active Profile */}
      <section className="rounded-3xl border border-border bg-surface p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-accent" />
          Account &amp; Profile ID
        </h2>
        <form onSubmit={handleSaveUser} className="flex flex-wrap items-center gap-3">
          <input
            type="number"
            min={1}
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            className="w-36 rounded-xl border border-border bg-bg px-3.5 py-2 text-sm font-meta text-text"
          />
          <button
            type="submit"
            className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-accent transition-colors cursor-pointer"
          >
            Apply User ID
          </button>
          <button
            type="button"
            onClick={() => setUserId(1841)}
            className="rounded-xl border border-border px-3 py-2 text-xs font-meta text-text-muted hover:text-text cursor-pointer"
          >
            Sample #1841
          </button>
          <button
            type="button"
            onClick={() => setUserId(999999)}
            className="rounded-xl border border-border px-3 py-2 text-xs font-meta text-text-muted hover:text-text cursor-pointer"
          >
            Cold-Start #999999
          </button>
        </form>
      </section>

      {/* Hybrid Alpha Tuning */}
      <section className="rounded-3xl border border-border bg-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <Sliders className="h-5 w-5 text-accent" />
            Hybrid Blending Weight (α)
          </h2>
          <button
            type="button"
            onClick={() => setAlpha(0.5)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs font-meta text-text-muted hover:text-text cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Validated (0.50)
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={alpha}
          onChange={(e) => setAlpha(Number.parseFloat(e.target.value))}
          aria-label="Hybrid alpha weight"
          className="w-full accent-brand cursor-pointer"
        />

        <div className="flex items-center justify-between text-xs font-meta text-text-muted">
          <span>0.00 (100% TF-IDF Content)</span>
          <span className="font-semibold text-text">
            Current α = {alpha.toFixed(2)} ({Math.round(alpha * 100)}% CF /{" "}
            {Math.round((1 - alpha) * 100)}% Content)
          </span>
          <span>1.00 (100% KNNWithMeans CF)</span>
        </div>
      </section>

      {/* Backend Health */}
      <section className="rounded-3xl border border-border bg-surface p-6 space-y-3">
        <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
          <Activity className="h-5 w-5 text-accent" />
          Backend Connection
        </h2>
        <p className="font-meta text-xs text-text-muted">
          Endpoint: <code className="text-text">{cinematchApi.baseUrl}</code>
        </p>
        {health ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs font-meta">
            <div className="rounded-xl border border-border bg-bg/60 p-3">
              <span className="text-text-muted block">Status</span>
              <span className="font-semibold text-emerald-400 uppercase">{health.status}</span>
            </div>
            <div className="rounded-xl border border-border bg-bg/60 p-3">
              <span className="text-text-muted block">API Version</span>
              <span className="font-semibold text-text">v{health.version}</span>
            </div>
            <div className="rounded-xl border border-border bg-bg/60 p-3">
              <span className="text-text-muted block">Movies</span>
              <span className="font-semibold text-text">{health.movie_count.toLocaleString()}</span>
            </div>
            <div className="rounded-xl border border-border bg-bg/60 p-3">
              <span className="text-text-muted block">Users</span>
              <span className="font-semibold text-text">{health.user_count.toLocaleString()}</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-red-400">{healthError ?? "Checking backend health..."}</p>
        )}
      </section>
    </motion.div>
  );
}
