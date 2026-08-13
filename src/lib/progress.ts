export interface DownloadProgress {
  videoId: string;
  videoTitle: string;
  sourceName: string;
  sourceId: string;
  mediaType: "VIDEO_AUDIO" | "AUDIO_ONLY";
  percent: number;
  speed: string;
  eta: string;
  downloadedBytes: number;
  totalBytes: number;
  stage: "downloading" | "compressing" | "uploading" | "done";
  startedAt: number;
  doneAt?: number;
}

const DONE_TTL = 15000;

const store = new Map<string, DownloadProgress>();
const doneStore = new Map<string, DownloadProgress>();

export function setProgress(videoId: string, data: Partial<DownloadProgress>) {
  const prev = store.get(videoId);
  store.set(videoId, {
    ...prev,
    ...data,
    startedAt: data.startedAt ?? prev?.startedAt ?? Date.now(),
  } as DownloadProgress);
}

export function markDone(videoId: string, data: Partial<DownloadProgress>) {
  const prev = store.get(videoId);
  store.delete(videoId);
  doneStore.set(videoId, {
    ...prev,
    ...data,
    percent: 100,
    stage: "done",
    doneAt: Date.now(),
  } as DownloadProgress);
}

export function getProgress(videoId: string): DownloadProgress | null {
  return store.get(videoId) ?? null;
}

export function getAllProgress(): DownloadProgress[] {
  const now = Date.now();
  for (const [id, p] of doneStore) {
    if ((p.doneAt ?? 0) + DONE_TTL < now) doneStore.delete(id);
  }
  return [...Array.from(store.values()), ...Array.from(doneStore.values())];
}

export function clearProgress(videoId: string) {
  store.delete(videoId);
  doneStore.delete(videoId);
}