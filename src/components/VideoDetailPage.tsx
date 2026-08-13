import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { VideoPlayer, AudioPlayer } from "@/components/VideoPlayer";
import PushTelegramButton from "@/components/PushTelegramButton";
import ConvertMediaButton from "@/components/ConvertMediaButton";
import TranscriptPanel from "@/components/TranscriptPanel";
import ArtworkImage from "@/components/ArtworkImage";
import LyricsPanel from "@/components/LyricsPanel";
import SaveButtons from "@/components/SaveButtons";
import Link from "next/link";
import { formatBytes, formatDate } from "@/lib/format";
import { ArrowLeft, CalendarDays, Cloud, Film, HardDrive, ImageDown, Music2, Timer } from "lucide-react";

type DetailMedia = "audio" | "video";

export default async function VideoDetailPage({
  params,
  expectedMedia,
}: {
  params: Promise<{ id: string }>;
  expectedMedia?: DetailMedia;
}) {
  const { id } = await params;
  const video = await prisma.video.findUnique({
    where: { id },
    include: { source: { select: { name: true, id: true, mediaType: true } } },
  });

  if (!video || video.status !== "DOWNLOADED") notFound();

  const isAudio = (video.mediaType ?? video.source.mediaType) === "AUDIO_ONLY";
  if ((expectedMedia === "audio" && !isAudio) || (expectedMedia === "video" && isAudio)) {
    notFound();
  }

  const meta = [
    { icon: CalendarDays, label: "Published", value: formatDate(video.publishedAt) || "—" },
    {
      icon: Timer,
      label: "Duration",
      value: video.durationSecs ? `${Math.floor(video.durationSecs / 60)}m ${video.durationSecs % 60}s` : "—",
    },
    {
      icon: video.telegramFileId ? Cloud : HardDrive,
      label: "Storage",
      value: video.telegramFileId ? "Telegram cloud" : "Local disk",
      tone: video.telegramFileId ? "text-info" : "text-ok",
    },
    { icon: isAudio ? Music2 : Film, label: "Size", value: formatBytes(video.fileSizeBytes) || "—" },
  ];

  const detailPath = isAudio ? "audio" : "video";

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div className="relative -mx-4 md:-mx-8 lg:-mx-12 -mt-8 md:-mt-10 h-56 md:h-72 overflow-hidden">
        {(video.artworkPath || video.thumbnailUrl) && (
          <ArtworkImage
            artworkPath={video.artworkPath}
            fallback={video.thumbnailUrl}
            alt=""
            className="w-full h-full object-cover opacity-25 blur-2xl scale-110"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-base-bg/60 to-base-bg" />
      </div>

      <Link
        href={`/${detailPath}`}
        className="text-sm text-gray-400 hover:text-accent inline-flex items-center gap-1.5 transition-colors -mt-10 relative z-10 w-fit"
      >
        <ArrowLeft size={15} /> Back to {detailPath}
      </Link>

      {isAudio ? (
        <AudioPlayer
          videoId={video.id}
          title={video.title}
          artwork={video.artworkPath ? `/api/artwork?p=${encodeURIComponent(video.artworkPath)}` : video.thumbnailUrl}
        />
      ) : (
        <VideoPlayer videoId={video.id} />
      )}

      <div className="flex flex-col lg:flex-row gap-4 justify-between">
        <div className="flex gap-4 min-w-0">
          {(video.artworkPath || video.thumbnailUrl) && isAudio && (
            <ArtworkImage
              artworkPath={video.artworkPath}
              fallback={video.thumbnailUrl}
              alt=""
              className="w-20 h-20 rounded-xl object-cover ring-1 ring-base-border shrink-0"
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl md:text-2xl font-semibold tracking-tight">{video.title}</h1>
              {isAudio ? <span className="badge-blue">Audio · mp3</span> : <span className="badge-gold">Video</span>}
            </div>
            <Link href={`/sources/${video.source.id}`} className="text-sm text-accent hover:underline mt-1 inline-block">
              {video.source.name}
            </Link>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {isAudio && video.artworkPath && (
                <a
                  href={`/api/artwork?p=${encodeURIComponent(video.artworkPath)}&download=1`}
                  className="btn-secondary inline-flex items-center gap-1.5 text-xs h-8 px-3 rounded-lg"
                  title="Save the cover image"
                >
                  <ImageDown size={13} /> Save cover
                </a>
              )}
              <SaveButtons videoId={video.id} isFavorite={video.isFavorite} />
              <PushTelegramButton videoId={video.id} alreadyPushed={!!video.telegramFileId} />
              <ConvertMediaButton videoId={video.id} isAudio={isAudio} />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
          {meta.map((item) => (
            <div key={item.label} className="card py-3 px-4">
              <div className={`flex items-center gap-1.5 text-[11px] ${item.tone || "text-gray-500"}`}>
                <item.icon size={12} />
                {item.label}
              </div>
              <div className="text-sm font-medium text-gray-200 mt-1 truncate">{item.value}</div>
            </div>
          ))}
        </div>
      </div>

      {isAudio && <LyricsPanel videoId={video.id} />}
      <TranscriptPanel videoId={video.id} />
    </div>
  );
}
