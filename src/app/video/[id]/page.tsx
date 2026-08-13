import VideoDetailPage from "@/components/VideoDetailPage";

export const dynamic = "force-dynamic";

export default function VideoDetailPageRoute({ params }: { params: Promise<{ id: string }> }) {
  return <VideoDetailPage params={params} expectedMedia="video" />;
}
