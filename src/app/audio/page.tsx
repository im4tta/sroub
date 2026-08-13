import VideoLibrary from "@/components/VideoLibrary";
import { getLibraryData } from "@/lib/video-library";

export const dynamic = "force-dynamic";

export default async function AudioPage() {
  const [videos, sources] = await getLibraryData("audio");
  return <VideoLibrary media="audio" videos={videos} sources={sources} />;
}
