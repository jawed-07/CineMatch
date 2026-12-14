"use client";

/* eslint-disable @next/next/no-img-element -- TMDB images are served by TMDB's own CDN with sized variants */
import React, { useState } from "react";
import { ArtworkPlaceholder } from "@/components/artwork/ArtworkPlaceholder";
import { backdropUrl, posterUrl, useArtwork } from "@/lib/artwork";
import type { MovieSummary } from "@/lib/normalize";

interface ArtworkImageProps {
  movie: Pick<MovieSummary, "movieId" | "title" | "year" | "genres">;
  kind: "poster" | "backdrop";
  /** Above-the-fold images load eagerly; everything else is lazy. */
  priority?: boolean;
  sizes?: string;
  className?: string;
  imgClassName?: string;
  placeholderLabel?: string;
}

/**
 * Renders verified artwork with a designed placeholder underneath, so there is
 * never a broken-image icon or a layout shift. Portrait posters are never
 * stretched into landscape frames: when only a poster exists for a 16:9 slot,
 * we show it at its true 2:3 ratio over a blurred ambient copy.
 */
export function ArtworkImage({
  movie,
  kind,
  priority = false,
  sizes,
  className = "",
  imgClassName = "",
  placeholderLabel,
}: ArtworkImageProps) {
  const art = useArtwork(movie.movieId);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const loading = art === undefined;
  const alt = `${movie.title}${movie.year ? ` (${movie.year})` : ""} ${kind === "poster" ? "poster" : "still"}`;

  let mode: "poster" | "backdrop" | "poster-in-landscape" | "none" = "none";
  if (art && !failed) {
    if (kind === "poster" && art.posterPath) mode = "poster";
    else if (kind === "backdrop" && art.backdropPath) mode = "backdrop";
    else if (kind === "backdrop" && art.posterPath) mode = "poster-in-landscape";
  }

  const fade = `transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`;
  const eager = priority ? "eager" : "lazy";

  return (
    <div className={`absolute inset-0 overflow-hidden ${className}`}>
      {loading ? (
        <div className="absolute inset-0 skeleton" />
      ) : (
        <ArtworkPlaceholder
          movieId={movie.movieId}
          title={movie.title}
          year={movie.year}
          genres={movie.genres}
          orientation={kind === "poster" ? "portrait" : "landscape"}
          label={placeholderLabel}
        />
      )}

      {mode === "poster" && art?.posterPath && (
        <img
          src={posterUrl(art.posterPath, "w342")!}
          srcSet={`${posterUrl(art.posterPath, "w185")} 185w, ${posterUrl(art.posterPath, "w342")} 342w, ${posterUrl(art.posterPath, "w500")} 500w`}
          sizes={sizes ?? "(max-width: 640px) 40vw, 200px"}
          alt={alt}
          loading={eager}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover ${fade} ${imgClassName}`}
        />
      )}

      {mode === "backdrop" && art?.backdropPath && (
        <img
          src={backdropUrl(art.backdropPath, "w780")!}
          srcSet={`${backdropUrl(art.backdropPath, "w780")} 780w, ${backdropUrl(art.backdropPath, "w1280")} 1280w`}
          sizes={sizes ?? "(max-width: 640px) 90vw, 400px"}
          alt={alt}
          loading={eager}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover ${fade} ${imgClassName}`}
        />
      )}

      {mode === "poster-in-landscape" && art?.posterPath && (
        <>
          <img
            src={posterUrl(art.posterPath, "w185")!}
            alt=""
            aria-hidden="true"
            loading={eager}
            decoding="async"
            className="absolute inset-0 h-full w-full scale-125 object-cover blur-2xl opacity-60"
          />
          <div className="absolute inset-0 bg-black/30" />
          <img
            src={posterUrl(art.posterPath, "w342")!}
            alt={alt}
            loading={eager}
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`absolute right-[6%] top-1/2 h-[82%] aspect-[2/3] -translate-y-1/2 rounded-lg object-cover shadow-2xl ${fade}`}
          />
        </>
      )}
    </div>
  );
}
