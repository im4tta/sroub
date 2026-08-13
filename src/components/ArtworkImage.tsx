"use client";

import { useState } from "react";

/**
 * Renders the local cover file via /api/artwork, falling back to the remote
 * thumbnail (or nothing) if the local file is missing or fails to load.
 */
export default function ArtworkImage({
  artworkPath,
  fallback,
  alt = "",
  className,
}: {
  artworkPath: string | null | undefined;
  fallback?: string | null;
  alt?: string;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(
    artworkPath ? `/api/artwork?p=${encodeURIComponent(artworkPath)}` : (fallback ?? null)
  );

  if (!src) return null;

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => {
        if (src !== fallback) setSrc(fallback ?? null);
      }}
    />
  );
}
