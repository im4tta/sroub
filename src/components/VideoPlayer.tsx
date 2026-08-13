"use client";

import { useEffect, useRef, useState } from "react";
import { AudioWaveform, PictureInPicture2, Loader2, Pause, Play } from "lucide-react";
import { usePlayer } from "@/components/PlayerProvider";

function usePip(mediaRef: React.RefObject<HTMLMediaElement | null>) {
  const [active, setActive] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported(
      typeof document !== "undefined" &&
        "pictureInPictureEnabled" in document &&
        document.pictureInPictureEnabled === true
    );
  }, []);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    const onEnter = () => setActive(true);
    const onLeave = () => setActive(false);
    el.addEventListener("enterpictureinpicture", onEnter);
    el.addEventListener("leavepictureinpicture", onLeave);
    return () => {
      el.removeEventListener("enterpictureinpicture", onEnter);
      el.removeEventListener("leavepictureinpicture", onLeave);
    };
  }, [mediaRef]);

  const toggle = async () => {
    const el = mediaRef.current;
    if (!el || !supported) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await (el as HTMLVideoElement).requestPictureInPicture();
      }
    } catch {
      /* not allowed while element is hidden, etc. */
    }
  };

  return { active, supported, toggle };
}

export function PipToggle({
  mediaRef,
  compact,
}: {
  mediaRef: React.RefObject<HTMLMediaElement | null>;
  compact?: boolean;
}) {
  const { active, supported, toggle } = usePip(mediaRef);

  if (!supported) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      title="Picture in Picture — keep this playing in a small floating window"
      className={`inline-flex items-center gap-1.5 text-xs h-8 px-3 rounded-lg border transition-colors ${
        active
          ? "bg-accent-soft border-accent/40 text-accent"
          : "btn-secondary"
      } ${compact ? "w-fit" : "w-fit"}`}
    >
      {active ? <Loader2 size={13} className="animate-spin" /> : <PictureInPicture2 size={13} />}
      {active ? "In PiP…" : "Picture in Picture"}
    </button>
  );
}

function useSeekEvents(ref: React.RefObject<HTMLMediaElement | null>) {
  useEffect(() => {
    const handler = (e: Event) => {
      const el = ref.current;
      if (!el) return;
      const secs = Number((e as CustomEvent).detail);
      if (Number.isFinite(secs)) el.currentTime = secs;
    };
    window.addEventListener("sroub-seek", handler);
    return () => window.removeEventListener("sroub-seek", handler);
  }, [ref]);
}

function useTimeEvents(ref: React.RefObject<HTMLMediaElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handler = () => {
      window.dispatchEvent(
        new CustomEvent("sroub-time", { detail: { time: el.currentTime, duration: el.duration } })
      );
    };
    el.addEventListener("timeupdate", handler);
    return () => el.removeEventListener("timeupdate", handler);
  }, [ref]);
}

function usePlayerEvents(ref: React.RefObject<HTMLMediaElement | null>) {
  useSeekEvents(ref);
  useTimeEvents(ref);
}

export function VideoPlayer({ videoId }: { videoId: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  usePlayerEvents(ref);

  return (
    <div>
      <div className="rounded-2xl overflow-hidden bg-black ring-1 ring-base-border shadow-card relative">
        <video
          ref={ref}
          controls
          className="w-full max-h-[75vh] bg-black"
          playsInline
          controlsList="nodownload"
        >
          <source src={`/api/videos/${videoId}/stream`} />
        </video>
        <div className="absolute top-3 right-3">
          <PipToggle mediaRef={ref} compact />
        </div>
      </div>
    </div>
  );
}

export function AudioPlayer({ videoId, title, artwork }: { videoId: string; title: string; artwork?: string | null }) {
  const { track, playing, time, duration, ensureTrack, togglePlay, seekTo, mediaRef } = usePlayer();

  useEffect(() => {
    ensureTrack({ videoId, title, artworkUrl: artwork }, true);
  }, [videoId, title, artwork, ensureTrack]);

  const isCurrent = track?.videoId === videoId;

  return (
    <div className="rounded-2xl bg-base-surface ring-1 ring-base-border shadow-card p-5 sm:p-7 flex flex-col sm:flex-row items-center gap-5">
      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-accent/25 to-base-raised border border-accent/20 flex items-center justify-center text-accent shrink-0 overflow-hidden">
        {artwork ? (
          <img src={artwork} alt="" className="w-full h-full object-cover" />
        ) : (
          <AudioWaveform size={34} strokeWidth={2} />
        )}
      </div>
      <div className="flex-1 min-w-0 w-full">
        <p className="text-xs text-accent tracking-[0.2em] uppercase mb-1.5">Now playing</p>
        <h2 className="text-lg font-semibold truncate">{title}</h2>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!isCurrent}
            className="w-11 h-11 rounded-full bg-accent text-black flex items-center justify-center hover:bg-amber-400 transition-colors shadow-glow shrink-0 disabled:opacity-40 disabled:hover:bg-accent"
            title={playing ? "Pause" : "Play"}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(time, duration || 0)}
            onChange={(e) => seekTo(Number(e.target.value))}
            disabled={!isCurrent}
            className="flex-1 accent-amber-500 h-1 disabled:opacity-40"
            aria-label="Seek"
          />
          <span className="text-xs text-gray-500 tabular-nums shrink-0 w-16 text-right">
            {Math.floor(time / 60)}:{String(Math.floor(time % 60)).padStart(2, "0")} /{" "}
            {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, "0")}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <PipToggle mediaRef={mediaRef} />
          <span className="text-[11px] text-gray-600">
            Keeps playing in the floating popup while you browse other pages.
          </span>
        </div>
      </div>
    </div>
  );
}
