export interface DownloadProgress {
  videoId: string;
  videoTitle: string;
  sourceName: string;
  sourceId: string;
  percent: number;
  speed: string;
  eta: string;
  downloadedBytes: number;
  totalBytes: number;
  stage: "downloading" | "compressing" | "uploading";
}

const store = new Map<string, DownloadProgress>();

export function setProgress(videoId: string, data: DownloadProgress) {
  store.set(videoId, data);
}

export function getProgress(videoId: string): DownloadProgress | null {
  return store.get(videoId) ?? null;
}

export function getAllProgress(): DownloadProgress[] {
  return Array.from(store.values());
}

export function clearProgress(videoId: string) {
  store.delete(videoId);
}
