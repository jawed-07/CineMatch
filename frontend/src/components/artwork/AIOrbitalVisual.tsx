"use client";

import React from "react";
import { motion } from "framer-motion";

export function AIOrbitalVisual({ alpha = 0.5 }: { alpha?: number }) {
  const cfPct = Math.round(alpha * 100);
  const contentPct = 100 - cfPct;

  return (
    <div className="relative flex items-center justify-center w-full max-w-[360px] aspect-square mx-auto select-none">
      {/* Ambient violet backdrop */}
      <div
        className="absolute inset-6 rounded-full blur-3xl opacity-35 pointer-events-none"
        style={{ background: "radial-gradient(circle, var(--brand), transparent 70%)" }}
      />

      <svg viewBox="0 0 320 320" className="w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="orb-ring" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#7928CA" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#D8B4FE" stopOpacity="0.85" />
          </linearGradient>
        </defs>

        {/* Outer dashed orbit */}
        <motion.circle
          cx="160"
          cy="160"
          r="134"
          fill="none"
          stroke="url(#orb-ring)"
          strokeWidth="1.2"
          strokeDasharray="6 8"
          animate={{ rotate: 360 }}
          transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "160px 160px" }}
        />

        {/* Middle tilted ellipse */}
        <motion.ellipse
          cx="160"
          cy="160"
          rx="106"
          ry="64"
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="1.25"
          animate={{ rotate: -360 }}
          transition={{ duration: 32, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "160px 160px" }}
        />

        {/* Inner orbit */}
        <motion.circle
          cx="160"
          cy="160"
          r="72"
          fill="none"
          stroke="var(--accent)"
          strokeOpacity="0.4"
          strokeWidth="1.2"
          animate={{ scale: [1, 1.03, 1] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "160px 160px" }}
        />

        {/* Orbiting node 1: Collaborative */}
        <motion.g
          animate={{ rotate: 360 }}
          transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "160px 160px" }}
        >
          <circle cx="160" cy="26" r="6" fill="#A855F7" />
          <circle cx="160" cy="26" r="11" fill="#A855F7" fillOpacity="0.2" />
        </motion.g>

        {/* Orbiting node 2: Content TF-IDF */}
        <motion.g
          animate={{ rotate: -360 }}
          transition={{ duration: 24, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "160px 160px" }}
        >
          <circle cx="232" cy="160" r="5" fill="#C6FF6B" />
          <circle cx="232" cy="160" r="10" fill="#C6FF6B" fillOpacity="0.18" />
        </motion.g>

        {/* Core prism */}
        <circle cx="160" cy="160" r="38" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
        <path d="M153 147L174 160L153 173V147Z" fill="var(--accent)" />
      </svg>

      {/* Telemetry badges */}
      <div className="absolute top-3 left-2 glass-surface rounded-full px-3 py-1 text-[11px] font-meta tracking-wide">
        <span className="text-text-muted">CF</span>{" "}
        <span className="font-semibold text-accent">{cfPct}%</span>
      </div>
      <div className="absolute bottom-3 right-2 glass-surface rounded-full px-3 py-1 text-[11px] font-meta tracking-wide">
        <span className="text-text-muted">TF-IDF</span>{" "}
        <span className="font-semibold" style={{ color: "var(--acid-lime)" }}>
          {contentPct}%
        </span>
      </div>
    </div>
  );
}
