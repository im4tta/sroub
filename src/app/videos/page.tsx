import VideoLibrary from "@/components/VideoLibrary";
import { getLibraryData } from "@/lib/video-library";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<{ media?: string }> };

export default async function VideosPage({ searchParams }: PageProps) {
  const { media } = await searchParams;
  const filter = media === "audio" ? "audio" : media === "video" ? "video" : "all";
  if (filter === "audio") redirect("/audio");
  if (filter === "video") redirect("/video");

  const [videos, sources] = await getLibraryData(filter);

  return <VideoLibrary media={filter} videos={videos} sources={sources} />;
}
