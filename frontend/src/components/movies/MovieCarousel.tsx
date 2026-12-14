"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface MovieCarouselProps {
  children: React.ReactNode;
  ariaLabel: string;
}

/** Horizontal shelf: native touch scroll + snap on mobile, arrow paging on desktop. */
export function MovieCarousel({ children, ariaLabel }: MovieCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, children]);

  const page = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  const arrow =
    "absolute top-0 bottom-10 z-30 hidden w-12 items-center justify-center text-text transition-opacity duration-200 md:flex cursor-pointer";

  return (
    <div className="group/carousel relative">
      <div
        ref={trackRef}
        onScroll={update}
        role="region"
        aria-label={ariaLabel}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 pt-2 sm:gap-4 sm:scroll-px-8 sm:px-8 lg:scroll-px-12 lg:px-12"
      >
        {children}
      </div>

      <button
        type="button"
        aria-label={`Scroll ${ariaLabel} left`}
        onClick={() => page(-1)}
        className={`${arrow} left-0 bg-gradient-to-r from-bg via-bg/80 to-transparent ${
          canPrev ? "opacity-0 group-hover/carousel:opacity-100 focus-visible:opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-elevated/90 ring-1 ring-border shadow-lg">
          <ChevronLeft className="h-5 w-5" />
        </span>
      </button>
      <button
        type="button"
        aria-label={`Scroll ${ariaLabel} right`}
        onClick={() => page(1)}
        className={`${arrow} right-0 bg-gradient-to-l from-bg via-bg/80 to-transparent ${
          canNext ? "opacity-0 group-hover/carousel:opacity-100 focus-visible:opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-elevated/90 ring-1 ring-border shadow-lg">
          <ChevronRight className="h-5 w-5" />
        </span>
      </button>
    </div>
  );
}

/** Width presets so every shelf has consistent, responsive card sizes. */
export const shelfItem = {
  poster: "snap-start shrink-0 w-[38vw] max-w-[180px] sm:w-[165px] sm:max-w-none lg:w-[185px]",
  ranked: "snap-start shrink-0 w-[58vw] max-w-[250px] sm:w-[235px] sm:max-w-none lg:w-[255px]",
  landscape: "snap-start shrink-0 w-[78vw] max-w-[360px] sm:w-[320px] sm:max-w-none lg:w-[360px]",
};
