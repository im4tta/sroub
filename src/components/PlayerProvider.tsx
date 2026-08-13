"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ChevronDown,
  ChevronUp,
  ListMusic,
  Loader2,
  Music2,
  Pause,
  Play,
  Quote,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import { activeIndexFor, parseLyrics, type LyricLine } from "@/lib/lrc";

export interface PlayerTrack {
  videoId: string;
  title: string;
  artworkUrl?: string | null;
}

interface PlayerCtx {
  track: PlayerTrack | null;
  queue: PlayerTrack[];
  currentIndex: number;
  playing: boolean;
  time: number;
  duration: number;
  playTrack: (track: PlayerTrack, autoplay?: boolean) => void;
  playQueue: (queue: PlayerTrack[], index?: number, autoplay?: boolean) => void;
  ensureTrack: (track: PlayerTrack, autoplay?: boolean) => void;
  playAt: (index: number, autoplay?: boolean) => void;
  playNext: () => void;
  playPrevious: () => void;
  enqueue: (track: PlayerTrack) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  togglePlay: () => void;
  seekTo: (time: number) => void;
  close: () => void;
  mediaRef: React.RefObject<HTMLAudioElement | null>;
}

const Ctx = createContext<PlayerCtx | null>(null);
const AUDIO_URL = (videoId: string) => `/api/videos/${videoId}/stream`;

export function usePlayer(): PlayerCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}

function uniqueTracks(tracks: PlayerTrack[]) {
  const seen = new Set<string>();
  return tracks.filter((track) => {
    if (seen.has(track.videoId)) return false;
    seen.add(track.videoId);
    return true;
  });
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const mediaRef = useRef<HTMLAudioElement>(null);
  const trackRef = useRef<PlayerTrack | null>(null);
  const queueRef = useRef<PlayerTrack[]>([]);
  const indexRef = useRef(0);
  const lastPlayedPost = useRef(0);
  const [track, setTrack] = useState<PlayerTrack | null>(null);
  const [queue, setQueue] = useState<PlayerTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const setQueueState = useCallback((nextQueue: PlayerTrack[], nextIndex: number) => {
    queueRef.current = nextQueue;
    indexRef.current = nextIndex;
    setQueue(nextQueue);
    setCurrentIndex(nextIndex);
  }, []);

  const updateMediaSession = useCallback((nextTrack: PlayerTrack) => {
    try {
      if (!("mediaSession" in navigator)) return;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: nextTrack.title,
        artist: "Sroub",
        artwork: nextTrack.artworkUrl
          ? [{ src: nextTrack.artworkUrl, sizes: "512x512" }]
          : [],
      });
    } catch {}
  }, []);

  const loadTrack = useCallback(
    (nextQueue: PlayerTrack[], nextIndex: number, autoplay: boolean) => {
      const nextTrack = nextQueue[nextIndex];
      if (!nextTrack) return;

      const el = mediaRef.current;
      const sameTrack = trackRef.current?.videoId === nextTrack.videoId;
      trackRef.current = nextTrack;
      setTrack(nextTrack);
      setQueueState(nextQueue, nextIndex);
      updateMediaSession(nextTrack);

      if (el && !sameTrack) {
        lastPlayedPost.current = 0;
        el.pause();
        el.src = AUDIO_URL(nextTrack.videoId);
        el.load();
        setTime(0);
        setDuration(0);
        setPlaying(false);
      }

      if (el && autoplay && (sameTrack ? el.paused : true)) {
        el.play().catch(() => setPlaying(false));
      }
    },
    [setQueueState, updateMediaSession]
  );

  const playTrack = useCallback(
    (nextTrack: PlayerTrack, autoplay = false) => {
      loadTrack([nextTrack], 0, autoplay);
    },
    [loadTrack]
  );

  const playQueue = useCallback(
    (nextQueue: PlayerTrack[], index = 0, autoplay = false) => {
      const cleanQueue = uniqueTracks(nextQueue);
      if (cleanQueue.length === 0) return;
      const safeIndex = Math.max(0, Math.min(index, cleanQueue.length - 1));
      loadTrack(cleanQueue, safeIndex, autoplay);
    },
    [loadTrack]
  );

  const ensureTrack = useCallback(
    (nextTrack: PlayerTrack, autoplay = false) => {
      if (trackRef.current?.videoId === nextTrack.videoId) {
        updateMediaSession(nextTrack);
        if (autoplay && mediaRef.current?.paused) {
          mediaRef.current.play().catch(() => setPlaying(false));
        }
        return;
      }
      loadTrack([nextTrack], 0, autoplay);
    },
    [loadTrack, updateMediaSession]
  );

  const playAt = useCallback(
    (index: number, autoplay = true) => {
      const nextQueue = queueRef.current;
      if (index < 0 || index >= nextQueue.length) return;
      loadTrack(nextQueue, index, autoplay);
    },
    [loadTrack]
  );

  const playNext = useCallback(() => {
    const nextIndex = indexRef.current + 1;
    if (nextIndex < queueRef.current.length) playAt(nextIndex, true);
  }, [playAt]);

  const playPrevious = useCallback(() => {
    const el = mediaRef.current;
    if (el && el.currentTime > 3) {
      el.currentTime = 0;
      return;
    }
    const previousIndex = indexRef.current - 1;
    if (previousIndex >= 0) playAt(previousIndex, true);
  }, [playAt]);

  const enqueue = useCallback((nextTrack: PlayerTrack) => {
    if (queueRef.current.some((item) => item.videoId === nextTrack.videoId)) return;
    const nextQueue = [...queueRef.current, nextTrack];
    setQueueState(nextQueue, indexRef.current);
  }, [setQueueState]);

  const removeFromQueue = useCallback(
    (index: number) => {
      if (index === indexRef.current || index < 0 || index >= queueRef.current.length) return;
      const nextQueue = queueRef.current.filter((_, itemIndex) => itemIndex !== index);
      const nextIndex = index < indexRef.current ? indexRef.current - 1 : indexRef.current;
      setQueueState(nextQueue, nextIndex);
    },
    [setQueueState]
  );

  const clearQueue = useCallback(() => {
    const current = trackRef.current;
    if (current) setQueueState([current], 0);
    else setQueueState([], 0);
  }, [setQueueState]);

  const togglePlay = useCallback(() => {
    const el = mediaRef.current;
    if (!el || !trackRef.current) return;
    if (el.paused) el.play().catch(() => setPlaying(false));
    else el.pause();
  }, []);

  const seekTo = useCallback((nextTime: number) => {
    const el = mediaRef.current;
    if (el && Number.isFinite(nextTime)) el.currentTime = nextTime;
  }, []);

  const close = useCallback(() => {
    const el = mediaRef.current;
    if (el) {
      el.pause();
      el.removeAttribute("src");
      el.load();
    }
    trackRef.current = null;
    queueRef.current = [];
    indexRef.current = 0;
    setTrack(null);
    setQueue([]);
    setCurrentIndex(0);
    setPlaying(false);
    setTime(0);
    setDuration(0);
  }, []);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;

    const onLoadedMetadata = () => setDuration(el.duration || 0);
    const onTime = () => {
      setTime(el.currentTime);
      setDuration(el.duration || 0);
      window.dispatchEvent(
        new CustomEvent("sroub-time", {
          detail: { time: el.currentTime, duration: el.duration },
        })
      );
    };
    const onPlay = () => {
      setPlaying(true);
      const activeTrack = trackRef.current;
      if (activeTrack && Date.now() - lastPlayedPost.current > 15000) {
        lastPlayedPost.current = Date.now();
        fetch(`/api/videos/${activeTrack.videoId}/played`, { method: "POST" }).catch(() => {});
      }
    };
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      const nextIndex = indexRef.current + 1;
      if (nextIndex < queueRef.current.length) {
        loadTrack(queueRef.current, nextIndex, true);
      } else {
        setPlaying(false);
      }
    };
    const onSeek = (event: Event) => {
      const nextTime = Number((event as CustomEvent).detail);
      if (Number.isFinite(nextTime)) el.currentTime = nextTime;
    };

    el.addEventListener("loadedmetadata", onLoadedMetadata);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onEnded);
    window.addEventListener("sroub-seek", onSeek);
    return () => {
      el.removeEventListener("loadedmetadata", onLoadedMetadata);
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onEnded);
      window.removeEventListener("sroub-seek", onSeek);
    };
  }, [loadTrack]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ["play", () => mediaRef.current?.play().catch(() => {})],
      ["pause", () => mediaRef.current?.pause()],
      ["nexttrack", playNext],
      ["previoustrack", playPrevious],
      ["seekbackward", () => seekTo(Math.max(0, (mediaRef.current?.currentTime || 0) - 10))],
      ["seekforward", () => seekTo(Math.min(mediaRef.current?.duration || 0, (mediaRef.current?.currentTime || 0) + 10))],
    ];
    for (const [action, handler] of handlers) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {}
    }
    return () => {
      for (const [action] of handlers) {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {}
      }
    };
  }, [playNext, playPrevious, seekTo]);

  const value: PlayerCtx = {
    track,
    queue,
    currentIndex,
    playing,
    time,
    duration,
    playTrack,
    playQueue,
    ensureTrack,
    playAt,
    playNext,
    playPrevious,
    enqueue,
    removeFromQueue,
    clearQueue,
    togglePlay,
    seekTo,
    close,
    mediaRef,
  };

  return (
    <Ctx.Provider value={value}>
      <audio ref={mediaRef} className="hidden" preload="metadata" />
      {children}
      <NowPlayingPopup />
    </Ctx.Provider>
  );
}

function NowPlayingPopup() {
  const {
    track,
    queue,
    currentIndex,
    playing,
    time,
    duration,
    playAt,
    playNext,
    playPrevious,
    togglePlay,
    seekTo,
    close,
  } = usePlayer();
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [lyrics, setLyrics] = useState<{ lines: LyricLine[]; synced: boolean } | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [currentLyric, setCurrentLyric] = useState(-1);
  const lyricsScrollRef = useRef<HTMLDivElement>(null);
  const lyricRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (!track) return;
    setCurrentLyric(-1);
    setLyrics(null);
    setLyricsLoading(true);
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/lyrics?videoId=${encodeURIComponent(track.videoId)}`);
        const data = await res.json();
        if (cancelled || !data.lyrics) return;
        setLyrics({ lines: parseLyrics(data.lyrics), synced: !!data.synced });
      } catch {
      } finally {
        if (!cancelled) setLyricsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [track?.videoId]);

  useEffect(() => {
    if (!lyrics?.synced) return;
    const onTime = (event: Event) => {
      const nextTime = (event as CustomEvent).detail?.time;
      if (typeof nextTime === "number") {
        setCurrentLyric(activeIndexFor(lyrics.lines, nextTime));
      }
    };
    window.addEventListener("sroub-time", onTime);
    return () => window.removeEventListener("sroub-time", onTime);
  }, [lyrics]);

  useEffect(() => {
    if (currentLyric < 0 || !lyrics?.synced) return;
    const box = lyricsScrollRef.current;
    const line = lyricRefs.current[currentLyric];
    if (!box || !line) return;
    box.scrollTo({
      top: Math.max(0, line.offsetTop - box.clientHeight / 2 + line.clientHeight / 2),
      behavior: "smooth",
    });
  }, [currentLyric, lyrics]);

  if (!track) return null;

  const showLyrics = lyricsOpen && lyrics && lyrics.lines.length > 0;
  const nextTracks = queue.slice(currentIndex + 1);
  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  return (
    <div className="fixed bottom-4 right-4 z-30 md:z-40 w-[min(24rem,calc(100vw-2rem))]">
      {queueOpen && (
        <div className="card mb-2 overflow-hidden border-accent/20 shadow-glow">
          <div className="px-3 py-2.5 border-b border-base-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ListMusic size={14} className="text-accent" />
              <span className="text-xs font-semibold">Next up</span>
              <span className="text-[10px] text-gray-600">{nextTracks.length} tracks</span>
            </div>
            <button
              type="button"
              onClick={() => setQueueOpen(false)}
              className="text-gray-600 hover:text-white"
              aria-label="Close queue"
            >
              <X size={13} />
            </button>
          </div>
          <div className="max-h-64 overflow-y-auto p-1.5">
            <div className="px-2 py-2 flex items-center gap-2 text-xs text-accent bg-accent/10 rounded-lg">
              <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
              <span className="truncate">Playing: {track.title}</span>
            </div>
            {nextTracks.length === 0 ? (
              <p className="px-2 py-4 text-xs text-gray-600 text-center">The queue is empty.</p>
            ) : (
              nextTracks.map((item, offset) => {
                const itemIndex = currentIndex + 1 + offset;
                return (
                  <button
                    key={item.videoId}
                    type="button"
                    onClick={() => playAt(itemIndex, true)}
                    className="w-full text-left flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-base-raised transition-colors"
                  >
                    <span className="text-[10px] text-gray-600 w-3 text-center">{offset + 1}</span>
                    <div className="w-7 h-7 rounded-md overflow-hidden bg-base-raised shrink-0 flex items-center justify-center text-accent">
                      {item.artworkUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.artworkUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Music2 size={13} />
                      )}
                    </div>
                    <span className="text-xs text-gray-300 truncate">{item.title}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {showLyrics && (
        <div className="card mb-2 p-3 max-h-60 flex flex-col border-accent/20 shadow-glow">
          <div ref={lyricsScrollRef} className="overflow-y-auto flex-1 space-y-1.5 pr-1 pl-1 text-sm">
            {lyrics.lines.map((line, index) => (
              <div
                key={index}
                ref={(element) => {
                  lyricRefs.current[index] = element;
                }}
                className={`rounded px-1 transition-colors duration-200 ${
                  lyrics.synced && index === currentLyric
                    ? "text-accent font-semibold"
                    : "text-gray-400"
                }`}
              >
                {line.text}
              </div>
            ))}
          </div>
        </div>
      )}

      {lyricsOpen && lyricsLoading && (
        <div className="card mb-2 p-3 flex items-center gap-2 text-xs text-gray-500">
          <Loader2 size={12} className="animate-spin text-accent" /> Fetching lyrics...
        </div>
      )}

      <div className="card p-3 shadow-glow border-accent/20">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-accent/25 to-base-raised border border-accent/20 flex items-center justify-center text-accent shrink-0 overflow-hidden">
            {track.artworkUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={track.artworkUrl}
                alt=""
                className="w-full h-full object-cover"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ) : (
              <Music2 size={20} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] tracking-[0.22em] uppercase text-accent mb-0.5">Now playing</p>
            <p className="text-sm font-medium truncate">{track.title}</p>
          </div>
          <button
            type="button"
            onClick={togglePlay}
            className="w-9 h-9 rounded-full bg-accent text-black flex items-center justify-center hover:bg-amber-400 transition-colors shadow-glow shrink-0"
            title={playing ? "Pause" : "Play"}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
          </button>
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <span className="text-[10px] text-gray-500 tabular-nums w-8">
            {Math.floor(time / 60)}:{String(Math.floor(time % 60)).padStart(2, "0")}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(time, duration || 0)}
            onChange={(event) => seekTo(Number(event.target.value))}
            className="flex-1 accent-amber-500 h-1"
            aria-label="Seek"
            style={{ backgroundSize: `${progress}% 100%` }}
          />
          <span className="text-[10px] text-gray-500 tabular-nums w-8 text-right">
            {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, "0")}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={playPrevious}
              className="p-1.5 text-gray-500 hover:text-white transition-colors"
              title="Previous"
              aria-label="Previous"
            >
              <SkipBack size={13} />
            </button>
            <button
              type="button"
              onClick={playNext}
              disabled={currentIndex >= queue.length - 1}
              className="p-1.5 text-gray-500 hover:text-white transition-colors disabled:opacity-30"
              title="Next"
              aria-label="Next"
            >
              <SkipForward size={13} />
            </button>
            {lyricsLoading ? (
              <Loader2 size={11} className="ml-1 animate-spin text-accent" />
            ) : lyrics && lyrics.lines.length > 0 ? (
              <button
                type="button"
                onClick={() => setLyricsOpen((open) => !open)}
                className={`ml-1 inline-flex items-center gap-1 text-[10px] hover:text-accent transition-colors ${
                  lyricsOpen ? "text-accent" : "text-gray-500"
                }`}
                title={lyricsOpen ? "Hide lyrics" : "Show live lyrics"}
              >
                <Quote size={10} />
                {lyrics.synced ? "Live lyrics" : "Lyrics"}
                {lyricsOpen ? <ChevronDown size={10} /> : <ChevronUp size={10} />}
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setQueueOpen((open) => !open)}
              className={`inline-flex items-center gap-1 text-[10px] transition-colors ${
                queueOpen ? "text-accent" : "text-gray-500 hover:text-white"
              }`}
              title="Show next up"
            >
              <ListMusic size={12} />
              Next up
            </button>
            <button
              type="button"
              onClick={close}
              className="p-1.5 text-gray-500 hover:text-white transition-colors"
              title="Close player"
              aria-label="Close player"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
