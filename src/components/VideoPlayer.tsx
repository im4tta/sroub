"use client";

export default function VideoPlayer({ videoId }: { videoId: string }) {
  return (
    <video controls className="w-full max-h-[80vh] rounded-xl bg-black" playsInline>
      <source src={`/api/videos/${videoId}/stream`} />
    </video>
  );
}
