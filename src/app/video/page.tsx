import VideoLibrary from "@/components/VideoLibrary";
import { getLibraryData } from "@/lib/video-library";

export const dynamic = "force-dynamic";

export default async function VideoPage() {
  const [videos, sources] = await getLibraryData("video");
  return <VideoLibrary media="video" videos={videos} sources={sources} />;
}
