import React from "react";

export function PosterSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`shrink-0 ${className}`}>
      <div className="aspect-[2/3] w-full rounded-xl skeleton" />
      <div className="mt-2.5 h-3.5 w-4/5 rounded skeleton" />
      <div className="mt-1.5 h-3 w-1/2 rounded skeleton" />
    </div>
  );
}

export function LandscapeSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`shrink-0 ${className}`}>
      <div className="aspect-video w-full rounded-xl skeleton" />
      <div className="mt-2.5 h-3.5 w-3/4 rounded skeleton" />
      <div className="mt-1.5 h-3 w-2/5 rounded skeleton" />
    </div>
  );
}

export function ShelfSkeleton({ variant = "poster", count = 7 }: { variant?: "poster" | "landscape"; count?: number }) {
  return (
    <div className="px-4 sm:px-8 lg:px-12" aria-hidden="true">
      <div className="mb-4 h-6 w-48 rounded skeleton" />
      <div className="flex gap-3 overflow-hidden sm:gap-4">
        {Array.from({ length: count }).map((_, i) =>
          variant === "poster" ? (
            <PosterSkeleton key={i} className="w-[38vw] sm:w-[170px] lg:w-[190px]" />
          ) : (
            <LandscapeSkeleton key={i} className="w-[78vw] sm:w-[320px] lg:w-[360px]" />
          )
        )}
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="relative h-[78vh] min-h-[520px] w-full overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 skeleton opacity-60" />
      <div className="absolute bottom-[18%] left-4 right-4 space-y-4 sm:left-8 lg:left-12 max-w-xl">
        <div className="h-4 w-40 rounded skeleton" />
        <div className="h-12 w-4/5 rounded-lg skeleton" />
        <div className="h-4 w-full rounded skeleton" />
        <div className="h-4 w-3/4 rounded skeleton" />
        <div className="flex gap-3 pt-2">
          <div className="h-12 w-36 rounded-full skeleton" />
          <div className="h-12 w-32 rounded-full skeleton" />
        </div>
      </div>
    </div>
  );
}
