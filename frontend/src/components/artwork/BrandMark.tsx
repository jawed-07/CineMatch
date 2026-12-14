"use client";

import React from "react";

// export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
//   return (
//     <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
//       <defs>
//         <linearGradient id="cm-brand" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
//           <stop offset="0%" stopColor="#C4B5FD" />
//           <stop offset="45%" stopColor="#A855F7" />
//           <stop offset="100%" stopColor="#7C3AED" />
//         </linearGradient>
//       </defs>
//       {/* Aperture frame */}
//       <rect x="3" y="3" width="34" height="34" rx="11" fill="url(#cm-brand)" />
//       {/* Lens ring */}
//       <circle cx="20" cy="20" r="9.5" stroke="#0B0A10" strokeOpacity="0.85" strokeWidth="2" />
//       {/* Match spark: two overlapping frames = "match" */}
//       <path d="M17.2 15.5L25 20L17.2 24.5V15.5Z" fill="#0B0A10" />
//       <circle cx="30.5" cy="9.5" r="2.4" fill="#F7F4FC" />
//     </svg>
//   );
// }

export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <img
      src="/logoPNG.png"
      alt="CineMatch AI"
      className={`${className} rounded-lg object-contain`}
    />
  );
}

/** Signature CineMatch Intelligence motif — an orbiting spark around a core. */
export function IntelligenceMark({ className = "h-3.5 w-3.5", animated = true }: { className?: string; animated?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="2 1.6" />
      <circle cx="8" cy="8" r="2.3" fill="currentColor" />
      <g style={animated ? { transformOrigin: "8px 8px", animation: "cm-orbit 3.2s linear infinite" } : undefined}>
        <circle cx="8" cy="1.8" r="1.4" fill="currentColor" />
      </g>
      <style>{`@keyframes cm-orbit{to{transform:rotate(360deg)}}@media (prefers-reduced-motion: reduce){g{animation:none!important}}`}</style>
    </svg>
  );
}
