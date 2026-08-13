"use client";

import { useState } from "react";
import { Heart, ListPlus, Check } from "lucide-react";

export default function SaveButtons({
  videoId,
  isFavorite,
}: {
  videoId: string;
  isFavorite: boolean;
}) {
  const [fav, setFav] = useState(isFavorite);
  const [added, setAdded] = useState(false);

  const toggleFav = async () => {
    const res = await fetch(`/api/videos/${videoId}/favorite`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorite: !fav }),
    });
    if (res.ok) setFav((f) => !f);
  };

  const addToPlaylist = async () => {
    const res = await fetch("/api/playlist/quick", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoId }),
    });
    if (res.ok) {
      setAdded(true);
      setTimeout(() => setAdded(false), 1600);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={addToPlaylist}
        className={`btn-secondary inline-flex items-center gap-1.5 text-xs h-8 px-3 rounded-lg ${
          added ? "!text-ok !border-ok/60" : ""
        }`}
        title="Add to quick playlist"
      >
        {added ? <Check size={13} /> : <ListPlus size={13} />}
        {added ? "Added" : "Quick playlist"}
      </button>
      <button
        type="button"
        onClick={toggleFav}
        className={`btn-secondary inline-flex items-center gap-1.5 text-xs h-8 px-3 rounded-lg ${
          fav ? "!text-err !border-err/40" : ""
        }`}
        title={fav ? "Remove from favourites" : "Save to favourites"}
      >
        <Heart size={13} className={fav ? "fill-current" : ""} />
        {fav ? "Favourited" : "Favourite"}
      </button>
    </>
  );
}