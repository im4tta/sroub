"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import {
  Disc3,
  ImagePlus,
  UploadCloud,
  FileAudio,
  Loader2,
  Pencil,
  RefreshCw,
  FolderDown,
  HardDrive,
  Download,
  Search,
} from "lucide-react";
import { formatBytes } from "@/lib/format";

type TrackStatus = "pending" | "working" | "done" | "error" | "skipped";

interface MetaFields {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  track: string;
  disc: string;
}

interface ParsedFrame {
  id: string;
  data: Uint8Array;
}

interface ParsedTags {
  frames: ParsedFrame[];
  tagEnd: number;
  meta: MetaFields;
  apic: { mime: string; bytes: Uint8Array } | null;
}

interface Track {
  id: number;
  name: string;
  source: "local" | "server";
  serverName: string | null;
  bytes: Uint8Array;
  frames: ParsedFrame[];
  tagEnd: number;
  status: TrackStatus;
  coverBytes: Uint8Array | null;
  coverMime: string | null;
  coverUrl: string | null;
  noCover: boolean;
  meta: MetaFields;
  applyMeta: boolean;
  resultBlob: Blob | null;
  error: string | null;
}

interface DownloadFile {
  name: string;
  size: number;
  modified: number;
  isMp3: boolean;
  ext: string;
}

interface DownloadGroup {
  folder: string;
  sourceName: string | null;
  files: DownloadFile[];
}

interface SourceFiles {
  id: string;
  name: string;
  type: string;
  files: { name: string; size: number }[];
}

const STATUS_LABEL: Record<TrackStatus, string> = {
  pending: "Queued",
  working: "Pressing",
  done: "Done",
  error: "Error",
  skipped: "Skipped",
};

const META_IDS = new Set(["TIT2", "TPE1", "TALB", "TYER", "TDRC", "TRCK", "TPOS", "TCON"]);

const EMPTY_META: MetaFields = { title: "", artist: "", album: "", year: "", genre: "", track: "", disc: "" };

// ---------- low-level ID3 helpers ----------

function readUint32BE(buf: Uint8Array, pos: number): number {
  return ((buf[pos] << 24) | (buf[pos + 1] << 16) | (buf[pos + 2] << 8) | buf[pos + 3]) >>> 0;
}

function readSyncSafe(buf: Uint8Array, pos: number): number {
  return (
    ((buf[pos] & 0x7f) << 21) |
    ((buf[pos + 1] & 0x7f) << 14) |
    ((buf[pos + 2] & 0x7f) << 7) |
    (buf[pos + 3] & 0x7f)
  );
}

function writeSyncSafe(size: number): number[] {
  return [(size >>> 21) & 0x7f, (size >>> 14) & 0x7f, (size >>> 7) & 0x7f, size & 0x7f];
}

function writeUint32BE(size: number): number[] {
  return [(size >>> 24) & 0xff, (size >>> 16) & 0xff, (size >>> 8) & 0xff, size & 0xff];
}

function decodeText(data: Uint8Array, enc: number): string {
  try {
    if (enc === 3) return new TextDecoder("utf-8").decode(data);
    if (enc === 0) return new TextDecoder("latin1").decode(data);
    if (enc === 2) return new TextDecoder("utf-16be").decode(data);
    try {
      return new TextDecoder("utf-16").decode(data);
    } catch {
      return new TextDecoder("utf-16le").decode(data);
    }
  } catch {
    return "";
  }
}

function encodeText(str: string): Uint8Array {
  const bytes = new Uint8Array(4 + str.length * 2);
  bytes[0] = 0xff;
  bytes[1] = 0xfe;
  let off = 2;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    bytes[off++] = code & 0xff;
    bytes[off++] = (code >> 8) & 0xff;
  }
  bytes[off++] = 0x00;
  bytes[off] = 0x00;
  return bytes;
}

function parseTextFrame(data: Uint8Array): string {
  if (data.length < 2) return "";
  const enc = data[0];
  return decodeText(data.slice(1), enc).replace(/\0+$/g, "").trim();
}

function parseApic(data: Uint8Array): { mime: string; bytes: Uint8Array } | null {
  if (data.length < 4) return null;
  const enc = data[0];
  let pos = 1;
  let mime = "";
  while (pos < data.length && data[pos] !== 0) {
    mime += String.fromCharCode(data[pos]);
    pos++;
  }
  if (pos >= data.length) return null;
  pos++; // null terminator
  pos++; // picture type byte
  if (enc === 0 || enc === 3) {
    while (pos < data.length && data[pos] !== 0) pos++;
    pos++;
  } else {
    while (pos + 1 < data.length && !(data[pos] === 0 && data[pos + 1] === 0)) pos++;
    pos += 2;
  }
  if (pos >= data.length) return null;
  return { mime, bytes: data.slice(pos) };
}

function parseExistingTag(bytes: Uint8Array): ParsedTags {
  const empty: ParsedTags = { frames: [], tagEnd: 0, meta: { ...EMPTY_META }, apic: null };
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return empty;
  const major = bytes[3];
  const flags = bytes[5];
  const tagSize = readSyncSafe(bytes, 6);
  let pos = 10;
  const tagEnd = 10 + tagSize;

  const hasExtHeader = (flags & 0x40) !== 0;
  if (hasExtHeader) {
    if (major === 4) {
      const extSize = readSyncSafe(bytes, pos);
      pos += extSize;
    } else {
      const extSize = readUint32BE(bytes, pos);
      pos += 4 + extSize;
    }
  }

  const frames: ParsedFrame[] = [];
  const meta: MetaFields = { ...EMPTY_META };
  let apic: { mime: string; bytes: Uint8Array } | null = null;

  while (pos + 10 <= tagEnd) {
    if (bytes[pos] === 0x00) break;
    const id = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]);
    pos += 4;
    let size: number;
    if (major === 4) size = readSyncSafe(bytes, pos);
    else size = readUint32BE(bytes, pos);
    pos += 4;
    pos += 2;
    if (size < 0 || pos + size > tagEnd) break;
    const data = bytes.slice(pos, pos + size);
    pos += size;
    frames.push({ id, data });

    if (id === "TIT2") meta.title = parseTextFrame(data);
    else if (id === "TPE1") meta.artist = parseTextFrame(data);
    else if (id === "TALB") meta.album = parseTextFrame(data);
    else if (id === "TYER" || id === "TDRC") meta.year = parseTextFrame(data).slice(0, 4);
    else if (id === "TRCK") meta.track = parseTextFrame(data);
    else if (id === "TPOS") meta.disc = parseTextFrame(data);
    else if (id === "TCON") meta.genre = parseTextFrame(data);
    else if (id === "APIC") apic = parseApic(data);
  }

  return { frames, tagEnd, meta, apic };
}

function buildTextFrame(id: string, value: string): ParsedFrame {
  const textBytes = encodeText(value);
  const data = new Uint8Array(1 + textBytes.length);
  data[0] = 0x01; // UTF-16 with BOM
  data.set(textBytes, 1);
  return { id, data };
}

function buildApicData(mime: string, imageBytes: Uint8Array): Uint8Array {
  const mimeBytes = Array.from(mime).map((c) => c.charCodeAt(0));
  const dataArr = [0x00, ...mimeBytes, 0x00, 0x03, 0x00, ...imageBytes];
  return new Uint8Array(dataArr);
}

function serializeFrame(f: ParsedFrame): Uint8Array {
  const idBytes = Array.from(f.id).map((c) => c.charCodeAt(0));
  const header = new Uint8Array([...idBytes, ...writeUint32BE(f.data.length), 0x00, 0x00]);
  const out = new Uint8Array(header.length + f.data.length);
  out.set(header, 0);
  out.set(f.data, header.length);
  return out;
}

function assembleTag(frames: ParsedFrame[], tail: Uint8Array): Blob {
  const chunks = frames.map(serializeFrame);
  let framesTotalLen = 0;
  chunks.forEach((c) => (framesTotalLen += c.length));
  const headerArr = new Uint8Array([
    0x49, 0x44, 0x33,
    0x03, 0x00,
    0x00,
    ...writeSyncSafe(framesTotalLen),
  ]);
  const out = new Uint8Array(headerArr.length + framesTotalLen + tail.length);
  let off = 0;
  out.set(headerArr, off);
  off += headerArr.length;
  chunks.forEach((c) => {
    out.set(c, off);
    off += c.length;
  });
  out.set(tail, off);
  return new Blob([out], { type: "audio/mpeg" });
}

function pressTrack(t: Track, defaultCover: { bytes: Uint8Array; mime: string } | null): Blob {
  let frames = t.frames.filter((f) => f.id !== "APIC" && !META_IDS.has(f.id));

  if (t.applyMeta) {
    const metaFrames: ParsedFrame[] = [];
    if (t.meta.title) metaFrames.push(buildTextFrame("TIT2", t.meta.title));
    if (t.meta.artist) metaFrames.push(buildTextFrame("TPE1", t.meta.artist));
    if (t.meta.album) metaFrames.push(buildTextFrame("TALB", t.meta.album));
    if (t.meta.year) metaFrames.push(buildTextFrame("TYER", t.meta.year));
    if (t.meta.track) metaFrames.push(buildTextFrame("TRCK", t.meta.track));
    if (t.meta.disc) metaFrames.push(buildTextFrame("TPOS", t.meta.disc));
    if (t.meta.genre) metaFrames.push(buildTextFrame("TCON", t.meta.genre));
    frames = [...metaFrames, ...frames];
  }

  if (!t.noCover) {
    const mime = t.coverMime || defaultCover?.mime || null;
    const bytes = t.coverBytes || defaultCover?.bytes || null;
    if (mime && bytes) {
      frames = [...frames, { id: "APIC", data: buildApicData(mime, bytes) }];
    }
  }

  return assembleTag(frames, t.bytes.slice(t.tagEnd));
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function CoverPress() {
  const [defaultCover, setDefaultCover] = useState<{ bytes: Uint8Array; mime: string; name: string; url: string } | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [pressing, setPressing] = useState(false);
  const [overwriting, setOverwriting] = useState(false);
  const [log, setLog] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [files, setFiles] = useState<DownloadGroup[]>([]);
  const [fileSort, setFileSort] = useState<"name" | "size" | "date" | "type">("name");
  const [selFiles, setSelFiles] = useState<Set<string>>(new Set());
  const [fileQuery, setFileQuery] = useState("");
  const [sources, setSources] = useState<SourceFiles[]>([]);
  const [selSourceId, setSelSourceId] = useState("");
  const [selSourceFiles, setSelSourceFiles] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<"downloads" | "source">("downloads");
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const nextId = useRef(1);
  const thumbInputs = useRef(new Map<number, HTMLInputElement>());
  const tracksRef = useRef(new Set<string>());

  const defaultInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  const refreshList = useCallback(async () => {
    try {
      const [res, sres] = await Promise.all([
        fetch(`/api/downloads?sort=${fileSort}`),
        fetch("/api/downloads/sources"),
      ]);
      if (res.ok) {
        const data = await res.json();
        setFiles(data.groups ?? []);
      }
      if (sres.ok) {
        const data = await sres.json();
        const list: SourceFiles[] = data.sources ?? [];
        setSources(list);
        setSelSourceId((prev) =>
          prev && list.some((s) => s.id === prev) ? prev : (list[0]?.id ?? "")
        );
      }
    } catch {}
  }, [fileSort]);

  useEffect(() => {
    refreshList();
  }, [refreshList]);

  const readImage = async (file: File): Promise<{ bytes: Uint8Array; mime: string }> => ({
    bytes: new Uint8Array(await file.arrayBuffer()),
    mime: file.type,
  });

  const pickDefaultCover = async (file: File | undefined) => {
    if (!file) return;
    if (!/image\/(jpeg|png)/.test(file.type)) {
      setLog("Cover must be a JPG or PNG image.");
      return;
    }
    const { bytes, mime } = await readImage(file);
    if (defaultCover) URL.revokeObjectURL(defaultCover.url);
    setDefaultCover({ bytes, mime, name: file.name, url: URL.createObjectURL(file) });
    setLog("");
  };

  const clearDefaultCover = () => {
    if (defaultCover) URL.revokeObjectURL(defaultCover.url);
    setDefaultCover(null);
    setLog("");
  };

  const makeTrack = (
    name: string,
    bytes: Uint8Array,
    source: "local" | "server",
    serverName: string | null,
    cover?: { bytes: Uint8Array; mime: string } | null
): Track => {
    const parsed = parseExistingTag(bytes);
    let coverUrl: string | null = null;
    if (cover?.bytes) {
      coverUrl = URL.createObjectURL(new Blob([cover.bytes as Uint8Array<ArrayBuffer>], { type: cover.mime }));
    } else if (parsed.apic) {
      coverUrl = URL.createObjectURL(new Blob([parsed.apic.bytes as Uint8Array<ArrayBuffer>], { type: parsed.apic.mime }));
    }
    return {
      id: nextId.current++,
      name,
      source,
      serverName,
      bytes,
      frames: parsed.frames,
      tagEnd: parsed.tagEnd,
      status: "pending",
      coverBytes: cover?.bytes ?? parsed.apic?.bytes ?? null,
      coverMime: cover?.mime ?? parsed.apic?.mime ?? null,
      coverUrl,
      noCover: false,
      meta: parsed.meta,
      applyMeta: true,
      resultBlob: null,
      error: null,
    };
  };

  const addTracks = (newTracks: Track[]) => {
    if (newTracks.length === 0) return;
    const seen = new Set<string>();
    const unique: Track[] = [];
    for (const t of newTracks) {
      const key = (t.serverName ?? t.name).toLowerCase();
      if (tracksRef.current.has(key) || seen.has(key)) continue;
      seen.add(key);
      unique.push(t);
    }
    if (unique.length === 0) {
      setLog("All selected files are already loaded.");
      return;
    }
    unique.forEach((t) => tracksRef.current.add((t.serverName ?? t.name).toLowerCase()));
    setTracks((prev) => [...prev, ...unique]);
    const skipped = newTracks.length - unique.length;
    setLog(
      skipped
        ? `Loaded ${unique.length} track(s), skipped ${skipped} already loaded.`
        : `Loaded ${unique.length} track(s).`
    );
  };

  const onLocalFiles = async (fileList: FileList | File[]) => {
    const newOnes = Array.from(fileList).filter((f) => /\.mp3$/i.test(f.name));
    if (newOnes.length === 0) return;
    const built: Track[] = [];
    for (const f of newOnes) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      built.push(makeTrack(f.name, bytes, "local", null));
    }
    addTracks(built);
  };

  const loadServerFiles = async (names: string[]) => {
    const mp3Names = names.filter((n) => n.toLowerCase().endsWith(".mp3"));
    if (mp3Names.length === 0) {
      setLog("Only MP3 files can be loaded.");
      return;
    }
    setLoadingFiles(true);
    setLog(`Loading ${mp3Names.length} file(s)…`);
    const built: Track[] = [];
    try {
      for (const name of mp3Names) {
        const res = await fetch(`/api/downloads/file?name=${encodeURIComponent(name)}`);
        if (!res.ok) continue;
        const bytes = new Uint8Array(await res.arrayBuffer());

        let cover: { bytes: Uint8Array; mime: string } | null = null;
        const stem = name.replace(/\.mp3$/i, "");
        for (const [suffix, mime] of [
          [".cover.jpg", "image/jpeg"],
          [".cover.jpeg", "image/jpeg"],
          [".cover.png", "image/png"],
          [".cover.webp", "image/webp"],
        ] as const) {
          try {
            const cres = await fetch(`/api/downloads/file?name=${encodeURIComponent(stem + suffix)}`);
            if (cres.ok) {
              cover = { bytes: new Uint8Array(await cres.arrayBuffer()), mime };
              break;
            }
          } catch {}
        }

        built.push(makeTrack(name.split("/").pop() ?? name, bytes, "server", name, cover));
      }
    } catch {
      setLog("Failed to load files from downloads.");
      setLoadingFiles(false);
      return;
    }
    setLoadingFiles(false);
    if (built.length === 0) {
      setLog("Failed to load files from downloads.");
      return;
    }
    addTracks(built);
  };

  const toggleFile = (name: string) =>
    setSelFiles((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const toggleSourceFile = (name: string) =>
    setSelSourceFiles((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const allFiles = files.flatMap((g) => g.files);
  const mp3Count = allFiles.filter((f) => f.isMp3).length;
  const q = fileQuery.toLowerCase();
  const filteredGroups = files
    .map((g) => ({
      ...g,
      files: g.files.filter((f) => f.isMp3 && f.name.toLowerCase().includes(q)),
    }))
    .filter((g) => g.files.length > 0);
  const filteredFiles = filteredGroups.flatMap((g) => g.files);
  const currentSource = sources.find((s) => s.id === selSourceId) ?? null;

  const pickTrackCover = async (id: number, file: File | undefined) => {
    if (!file) return;
    if (!/image\/(jpeg|png)/.test(file.type)) {
      setLog("Cover must be a JPG or PNG image.");
      return;
    }
    const { bytes, mime } = await readImage(file);
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        if (t.coverUrl) URL.revokeObjectURL(t.coverUrl);
        return { ...t, coverBytes: bytes, coverMime: mime, coverUrl: URL.createObjectURL(file), noCover: false };
      })
    );
    setLog("");
  };

  const setMetaField = (id: number, field: keyof MetaFields, value: string) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, meta: { ...t.meta, [field]: value } } : t)));
  };

  const missingCount = tracks.filter((t) => !t.coverBytes && !defaultCover).length;
  const doneCount = tracks.filter((t) => t.status === "done").length;
  const doneServer = tracks.filter((t) => t.status === "done" && t.source === "server").length;

  const pressAll = async () => {
    setPressing(true);
    setLog("");
    const next = [...tracks];
    for (let i = 0; i < next.length; i++) {
      const t = next[i];
      if (!t.coverBytes && !t.noCover && !defaultCover) {
        t.status = "skipped";
        setTracks([...next]);
        continue;
      }
      t.status = "working";
      setTracks([...next]);
      try {
        t.resultBlob = pressTrack(t, defaultCover);
        t.status = "done";
      } catch (err) {
        t.status = "error";
        t.error = err instanceof Error ? err.message : String(err);
      }
      setTracks([...next]);
      await new Promise((r) => setTimeout(r, 0));
    }
    setPressing(false);
    const errCount = next.filter((t) => t.status === "error").length;
    const skipCount = next.filter((t) => t.status === "skipped").length;
    setLog(
      `${doneCount} track(s) updated` +
        (errCount ? `, ${errCount} failed` : "") +
        (skipCount ? `, ${skipCount} skipped (no cover)` : "") +
        "."
    );
  };

  const overwriteAll = async () => {
    const targets = tracks.filter((t) => t.status === "done" && t.source === "server" && t.serverName && t.resultBlob);
    if (targets.length === 0) return;
    setOverwriting(true);
    let ok = 0;
    let fail = 0;
    for (const t of targets) {
      try {
        const bytes = new Uint8Array(await t.resultBlob!.arrayBuffer());
        const res = await fetch("/api/downloads/file", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: t.serverName, dataBase64: bytesToBase64(bytes) }),
        });
        if (res.ok) ok++;
        else fail++;
      } catch {
        fail++;
      }
    }
    setOverwriting(false);
    setLog(`${ok} file(s) overwritten on disk${fail ? `, ${fail} failed` : ""}.`);
  };

  const overwriteOne = async (id: number) => {
    const t = tracks.find((x) => x.id === id);
    if (!t || !t.resultBlob || !t.serverName) return;
    setOverwriting(true);
    try {
      const bytes = new Uint8Array(await t.resultBlob.arrayBuffer());
      const res = await fetch("/api/downloads/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: t.serverName, dataBase64: bytesToBase64(bytes) }),
      });
      setLog(res.ok ? `Overwritten: ${t.name}` : "Overwrite failed.");
    } catch {
      setLog("Overwrite failed.");
    }
    setOverwriting(false);
  };

  const saveAllCopies = () => {
    const targets = tracks.filter((t) => t.status === "done" && t.resultBlob);
    targets.forEach((t) => downloadBlob(t.resultBlob!, t.name));
    setLog(`Saved ${targets.length} copy(ies).`);
  };

  const downloadZip = async () => {
    const zip = new JSZip();
    tracks.forEach((t) => {
      if (t.status === "done" && t.resultBlob) zip.file(t.name, t.resultBlob);
    });
    setLog("Building zip…");
    const blob = await zip.generateAsync({ type: "blob" });
    downloadBlob(blob, "cover-press-output.zip");
    setLog("Zip downloaded.");
  };

  return (
    <div>
      <style>{`
        @keyframes cp-spin { to { transform: rotate(360deg); } }
        .cp-vinyl-disc { animation: cp-spin 9s linear infinite; animation-play-state: paused; transform-origin: 100px 100px; }
        .cp-spinning .cp-vinyl-disc { animation-play-state: running; }
      `}</style>

      <p className="text-[11px] tracking-[0.28em] text-amber-500 uppercase mb-2.5">Batch Tool / 01</p>
      <h1 className="text-5xl md:text-6xl font-black tracking-tight text-gray-100 leading-none mb-3">Cover Press</h1>
      <p className="text-sm text-gray-500 leading-relaxed max-w-xl">
        Read and rewrite MP3 tags — title, artist, album, year, genre, track, disc and cover art. Pick
        tracks from your Sroub downloads or drop local MP3s, press, then overwrite on disk or save as
        new copies.
      </p>
      <div className="inline-flex items-center gap-2 text-[11px] text-ok bg-ok-soft border border-ok/20 px-3 py-1.5 rounded-md mt-3">
        <span className="w-1.5 h-1.5 rounded-full bg-ok" />
        nothing leaves your browser — all processing happens locally
      </div>

      <div className="grid md:grid-cols-[240px_1fr] gap-6 mt-10">
        <div className="card p-5 flex flex-col items-center">
          <p className="self-start text-[10px] tracking-[0.22em] text-gray-500 uppercase mb-1">Default Cover</p>
          <p className="self-start text-[10px] text-gray-600 leading-relaxed mb-4">
            Optional. Applied only to tracks that don't have their own cover.
          </p>

          <div
            className={`relative w-40 h-40 cursor-pointer mb-4 ${pressing ? "cp-spinning" : ""}`}
            onClick={() => defaultInputRef.current?.click()}
            title="Choose default cover"
          >
            <svg viewBox="0 0 200 200" className="w-full h-full block">
              <g className="cp-vinyl-disc">
                <circle cx="100" cy="100" r="98" fill="#0f0d0a" />
                <circle cx="100" cy="100" r="98" fill="none" stroke="#2a2419" strokeWidth="1" />
                <circle cx="100" cy="100" r="86" fill="none" stroke="#2a2419" strokeWidth="1" />
                <circle cx="100" cy="100" r="74" fill="none" stroke="#221d15" strokeWidth="1" />
                <circle cx="100" cy="100" r="62" fill="none" stroke="#2a2419" strokeWidth="1" />
                <circle cx="100" cy="100" r="50" fill="none" stroke="#221d15" strokeWidth="1" />
                <circle cx="100" cy="100" r="34" fill="#c89b3c" />
              </g>
            </svg>
            {defaultCover && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={defaultCover.url}
                alt="default cover"
                className="absolute left-1/2 top-1/2 w-[34%] h-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full object-cover border-2 border-black/80 pointer-events-none"
              />
            )}
            <div className="absolute left-1/2 top-1/2 w-2.5 h-2.5 bg-black rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <input
            ref={defaultInputRef}
            type="file"
            accept="image/png, image/jpeg"
            className="hidden"
            onChange={(e) => {
              pickDefaultCover(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => defaultInputRef.current?.click()}
            className="w-full py-2 text-[11px] tracking-wider uppercase border border-amber-500/70 text-amber-500 rounded-md hover:bg-amber-500/10 transition-colors"
          >
            Choose default cover
          </button>
          <p className="mt-2.5 text-[11px] text-gray-500 text-center break-all px-1">
            {defaultCover?.name ?? "JPG or PNG"}
          </p>
          {defaultCover && (
            <button
              type="button"
              onClick={clearDefaultCover}
              className="mt-2 text-[10px] tracking-wider uppercase underline text-orange-400/80 hover:text-orange-400"
            >
              Clear default cover
            </button>
          )}

          <div className="w-full border-t border-base-border my-4" />

          <p className="self-start text-[10px] tracking-[0.22em] text-gray-500 uppercase mb-1">Tag info</p>
          <p className="self-start text-[10px] text-gray-600 leading-relaxed">
            Existing title, artist and other tags are read from each file and shown in its editor.
            Empty fields are removed from the tag; the rest is kept.
          </p>
        </div>

        <div className="card p-5 flex flex-col">
          <p className="text-[10px] tracking-[0.22em] text-gray-500 uppercase mb-4">The Tracks</p>

          <div className="mb-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setTab("downloads")}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                    tab === "downloads"
                      ? "bg-accent-soft text-accent"
                      : "text-gray-500 hover:text-white hover:bg-base-raised"
                  }`}
                >
                  Downloads ({mp3Count})
                </button>
                <button
                  type="button"
                  onClick={() => setTab("source")}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                    tab === "source"
                      ? "bg-accent-soft text-accent"
                      : "text-gray-500 hover:text-white hover:bg-base-raised"
                  }`}
                >
                  From source ({sources.length})
                </button>
              </div>
              <button
                type="button"
                onClick={refreshList}
                className="btn-ghost text-xs h-8"
                title="Refresh the downloads list"
              >
                <RefreshCw size={13} className={loadingFiles ? "animate-spin" : ""} />
              </button>
            </div>

            {tab === "downloads" ? (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <div className="relative flex-1">
                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-600" />
                    <input
                      value={fileQuery}
                      onChange={(e) => setFileQuery(e.target.value)}
                      placeholder="Search files…"
                      className="input pl-7 text-xs h-9"
                    />
                  </div>
                  <select
                    value={fileSort}
                    onChange={(e) => {
                      setFileSort(e.target.value as typeof fileSort);
                      setSelFiles(new Set());
                    }}
                    className="input text-xs h-9 w-auto"
                    title="Sort files"
                  >
                    <option value="name">Name</option>
                    <option value="date">Newest</option>
                    <option value="size">Size</option>
                    <option value="type">Type</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setSelFiles(new Set(filteredFiles.map((f) => f.name)))}
                    className="btn-ghost text-[11px] h-8"
                    title="Select all visible"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelFiles(new Set())}
                    className="btn-ghost text-[11px] h-8"
                    title="Clear selection"
                  >
                    None
                  </button>
                  <button
                    type="button"
                    onClick={() => loadServerFiles(Array.from(selFiles))}
                    disabled={selFiles.size === 0 || loadingFiles}
                    className="btn-secondary text-xs h-8"
                    title="Load the checked MP3s"
                  >
                    <HardDrive size={13} /> Load ({selFiles.size})
                  </button>
                </div>
                {filteredGroups.length > 0 ? (
                  <div className="max-h-48 overflow-y-auto border border-base-border rounded-lg divide-y divide-base-border">
                    {filteredGroups.map((g) => (
                      <div key={g.folder || "__root__"}>
                        <div className="sticky top-0 z-10 bg-base-surface/95 backdrop-blur px-2.5 py-1.5 flex items-center gap-2 text-[10px] text-gray-500 uppercase tracking-wider border-b border-base-border">
                          <span className="truncate font-medium">
                            {g.sourceName ? `${g.sourceName} — ${g.folder}` : g.folder || "Root"}
                          </span>
                          <span className="ml-auto shrink-0 tabular-nums">{g.files.length}</span>
                        </div>
                        <div className="divide-y divide-base-border/60">
                          {g.files.map((f) => (
                            <label
                              key={f.name}
                              className="flex items-center gap-2 px-2.5 pl-5 py-1.5 text-[11px] text-gray-300 cursor-pointer hover:bg-base-raised transition-colors"
                            >
                              <input
                                type="checkbox"
                                className="accent-amber-500"
                                checked={selFiles.has(f.name)}
                                onChange={() => toggleFile(f.name)}
                              />
                              <span className="truncate">{f.name.split("/").pop()}</span>
                              <span className="ml-auto shrink-0 text-gray-600 tabular-nums">
                                {formatBytes(f.size)}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-gray-600 py-2">No MP3 files in downloads.</p>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <div className="relative flex-1">
                    <FolderDown size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-600" />
                    <select
                      value={selSourceId}
                      onChange={(e) => setSelSourceId(e.target.value)}
                      className="input pl-7 text-xs h-9"
                    >
                      <option value="">— choose a source —</option>
                      {sources.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.files.length})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelSourceFiles(new Set(currentSource?.files.map((f) => f.name) ?? []))}
                    className="btn-ghost text-[11px] h-8"
                    title="Select all files of this source"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelSourceFiles(new Set())}
                    className="btn-ghost text-[11px] h-8"
                    title="Clear selection"
                  >
                    None
                  </button>
                  <button
                    type="button"
                    onClick={() => loadServerFiles(Array.from(selSourceFiles))}
                    disabled={selSourceFiles.size === 0 || loadingFiles}
                    className="btn-secondary text-xs h-8"
                    title="Load the checked tracks from this source"
                  >
                    <HardDrive size={13} /> Load ({selSourceFiles.size})
                  </button>
                </div>
                {currentSource && currentSource.files.length > 0 ? (
                  <div className="max-h-36 overflow-y-auto border border-base-border rounded-lg divide-y divide-base-border">
                    {currentSource.files.map((f) => (
                      <label
                        key={f.name}
                        className="flex items-center gap-2 px-2.5 py-1.5 text-[11px] text-gray-300 cursor-pointer hover:bg-base-raised transition-colors"
                      >
                        <input
                          type="checkbox"
                          className="accent-amber-500"
                          checked={selSourceFiles.has(f.name)}
                          onChange={() => toggleSourceFile(f.name)}
                        />
                        <span className="truncate">{f.name}</span>
                        <span className="ml-auto shrink-0 text-gray-600 tabular-nums">
                          {formatBytes(f.size)}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-gray-600 py-2">
                    {selSourceId
                      ? "This source has no MP3 files downloaded."
                      : "Pick a source to see its MP3 files."}
                  </p>
                )}
              </>
            )}
          </div>

          <div
            className={`border-[1.5px] border-dashed rounded-lg px-4 py-6 text-center text-xs text-gray-500 cursor-pointer transition-colors ${
              dragOver ? "border-amber-500 bg-amber-500/5" : "border-base-border hover:border-amber-500/60"
            }`}
            onClick={() => filesInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const dropped = Array.from(e.dataTransfer.files).filter(
                (f) => /mp3|mpeg/i.test(f.type) || /\.mp3$/i.test(f.name)
              );
              onLocalFiles(dropped);
            }}
          >
            <UploadCloud size={20} className="mx-auto mb-2 text-gray-600" />
            <strong className="font-medium text-gray-200">Click to browse</strong> or drop MP3 files here
          </div>
          <input
            ref={filesInputRef}
            type="file"
            accept=".mp3,audio/mpeg"
            multiple
            className="hidden"
            onChange={(e) => {
              onLocalFiles(e.target.files ?? []);
              e.target.value = "";
            }}
          />

          {tracks.length > 0 && (
            <ul className="mt-4 max-h-[480px] overflow-y-auto">
              {tracks.map((t, i) => {
                const hasOwn = !!t.coverBytes;
                const hasDefault = !hasOwn && !!defaultCover;
                const thumbSrc = hasOwn ? t.coverUrl : hasDefault ? defaultCover!.url : null;
                const expanded = expandedId === t.id;
                return (
                  <li key={t.id} className="border-b border-base-border last:border-none">
                    <div className="grid items-center gap-2.5 py-2.5 text-xs" style={{ gridTemplateColumns: "38px 22px 1fr auto auto" }}>
                      <div
                        className={`w-[38px] h-[38px] rounded-md border overflow-hidden cursor-pointer relative ${
                          hasOwn || hasDefault ? "border-amber-500/70" : "border-dashed border-base-border"
                        }`}
                        onClick={() => thumbInputs.current.get(t.id)?.click()}
                        title="Click to set this track's cover"
                      >
                        {thumbSrc ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumbSrc} alt="cover" className="w-full h-full object-cover block" />
                        ) : (
                          <span className="absolute inset-0 flex items-center justify-center text-gray-500 text-sm">
                            <ImagePlus size={15} />
                          </span>
                        )}
                        <input
                          ref={(el) => {
                            if (el) thumbInputs.current.set(t.id, el);
                            else thumbInputs.current.delete(t.id);
                          }}
                          type="file"
                          accept="image/png, image/jpeg"
                          className="hidden"
                          onChange={(e) => {
                            pickTrackCover(t.id, e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </div>
                      <span className="text-gray-500 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                      <div className="min-w-0">
                        <span className="block truncate text-gray-200" title={t.name}>
                          {t.name}
                        </span>
                        <span className="text-[10px] mt-0.5 block">
                          {t.source === "server" && <span className="text-info/80 mr-1.5">from downloads</span>}
                          {t.noCover ? (
                            <span className="text-orange-400/80">cover stripped</span>
                          ) : hasOwn ? (
                            <span className="text-amber-500">own cover</span>
                          ) : hasDefault ? (
                            <span className="text-gray-500">default cover</span>
                          ) : (
                            <span className="text-gray-600">no cover set</span>
                          )}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] tracking-wide uppercase px-2 py-0.5 rounded whitespace-nowrap ${
                          t.status === "pending"
                            ? "text-gray-500"
                            : t.status === "working"
                              ? "text-amber-500 animate-pulse"
                              : t.status === "done"
                                ? "text-ok"
                                : t.status === "error"
                                  ? "text-orange-400"
                                  : "text-gray-500"
                        }`}
                      >
                        {t.status === "working" ? "◐ " : ""}
                        {STATUS_LABEL[t.status]}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : t.id)}
                          className={`p-1.5 rounded transition-colors ${
                            expanded ? "bg-accent-soft text-accent" : "text-gray-500 hover:text-white hover:bg-base-raised"
                          }`}
                          title="Edit tags"
                        >
                          <Pencil size={12} />
                        </button>
                        {t.status === "done" && t.resultBlob && (
                          <>
                            {t.source === "server" && t.serverName && (
                              <button
                                type="button"
                                onClick={() => overwriteOne(t.id)}
                                disabled={overwriting}
                                className="text-[10px] tracking-wide uppercase px-2 py-1 rounded border border-ok/60 text-ok hover:bg-ok/10 transition-colors disabled:opacity-50"
                                title="Overwrite the original file on disk"
                              >
                                Overwrite
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => downloadBlob(t.resultBlob!, t.name)}
                              className="text-[10px] tracking-wide uppercase px-2 py-1 rounded border border-base-border2 text-gray-300 hover:border-accent/50 hover:text-white transition-colors"
                              title="Save as a new file"
                            >
                              Save copy
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {expanded && (
                      <div className="pb-4 pl-[62px] grid grid-cols-2 md:grid-cols-3 gap-2.5 animate-fade-up">
                        <div className="col-span-2">
                          <label className="label">Title</label>
                          <input className="input text-xs" value={t.meta.title} onChange={(e) => setMetaField(t.id, "title", e.target.value)} placeholder="Song title" />
                        </div>
                        <div>
                          <label className="label">Artist</label>
                          <input className="input text-xs" value={t.meta.artist} onChange={(e) => setMetaField(t.id, "artist", e.target.value)} placeholder="Artist" />
                        </div>
                        <div className="col-span-2">
                          <label className="label">Album</label>
                          <input className="input text-xs" value={t.meta.album} onChange={(e) => setMetaField(t.id, "album", e.target.value)} placeholder="Album" />
                        </div>
                        <div>
                          <label className="label">Year</label>
                          <input className="input text-xs" value={t.meta.year} onChange={(e) => setMetaField(t.id, "year", e.target.value)} placeholder="2026" />
                        </div>
                        <div>
                          <label className="label">Genre</label>
                          <input className="input text-xs" value={t.meta.genre} onChange={(e) => setMetaField(t.id, "genre", e.target.value)} placeholder="Pop" />
                        </div>
                        <div>
                          <label className="label">Track</label>
                          <input className="input text-xs" value={t.meta.track} onChange={(e) => setMetaField(t.id, "track", e.target.value)} placeholder="1" />
                        </div>
                        <div>
                          <label className="label">Disc</label>
                          <input className="input text-xs" value={t.meta.disc} onChange={(e) => setMetaField(t.id, "disc", e.target.value)} placeholder="1" />
                        </div>
                        <div className="flex flex-wrap items-center gap-4 pt-4">
                          <label className="flex items-center gap-2 text-[11px] text-gray-400 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={t.applyMeta}
                              onChange={(e) => setTracks((prev) => prev.map((x) => (x.id === t.id ? { ...x, applyMeta: e.target.checked } : x)))}
                              className="accent-amber-500"
                            />
                            Apply metadata
                          </label>
                          <label className="flex items-center gap-2 text-[11px] text-gray-400 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={t.noCover}
                              onChange={(e) => setTracks((prev) => prev.map((x) => (x.id === t.id ? { ...x, noCover: e.target.checked } : x)))}
                              className="accent-amber-500"
                            />
                            Strip cover
                          </label>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {tracks.length === 0 && (
            <p className="text-center text-xs text-gray-600 py-5">
              <FileAudio size={16} className="mx-auto mb-2 text-gray-700" />
              No tracks loaded yet
            </p>
          )}
        </div>
      </div>

      <div className="mt-7 flex flex-wrap gap-3 items-center">
        <button
          type="button"
          onClick={pressAll}
          disabled={tracks.length === 0 || pressing}
          className="flex-1 min-w-[240px] flex items-center justify-center gap-2 bg-amber-500 text-black font-extrabold text-lg tracking-wide uppercase py-4 rounded-lg hover:bg-amber-400 transition-colors disabled:bg-base-raised disabled:text-gray-600 disabled:cursor-not-allowed"
        >
          {pressing && <Loader2 size={18} className="animate-spin" />}
          Press all
        </button>
        <button
          type="button"
          onClick={overwriteAll}
          disabled={overwriting || doneServer === 0}
          className="flex-1 min-w-[200px] flex items-center justify-center gap-2 border border-ok/60 text-ok text-sm tracking-wide uppercase py-4 rounded-lg hover:bg-ok/10 transition-colors disabled:border-base-border disabled:text-gray-600 disabled:cursor-not-allowed"
          title="Overwrite every pressed file from downloads on disk"
        >
          {overwriting && <Loader2 size={16} className="animate-spin" />}
          <HardDrive size={16} />
          Overwrite all
        </button>
        <button
          type="button"
          onClick={saveAllCopies}
          disabled={doneCount === 0}
          className="flex-1 min-w-[200px] flex items-center justify-center gap-2 border border-base-border2 text-gray-300 text-sm tracking-wide uppercase py-4 rounded-lg hover:border-accent/50 hover:text-white transition-colors disabled:border-base-border disabled:text-gray-600 disabled:cursor-not-allowed"
        >
          <Download size={16} />
          Save all copies
        </button>
        <button
          type="button"
          onClick={downloadZip}
          disabled={pressing || doneCount === 0}
          className="flex-1 min-w-[200px] flex items-center justify-center gap-2 border border-info/60 text-info text-sm tracking-wide uppercase py-4 rounded-lg hover:bg-info/10 transition-colors disabled:border-base-border disabled:text-gray-600 disabled:cursor-not-allowed"
        >
          <Disc3 size={16} />
          Download all (.zip)
        </button>
        <p className="w-full text-[11px] text-gray-500">
          {tracks.length > 0 && missingCount > 0
            ? `${missingCount} track(s) have no cover set — they'll be skipped when you press.`
            : ""}
        </p>
      </div>
      <p className="mt-3 text-[11px] text-gray-500 min-h-4">{log}</p>
    </div>
  );
}