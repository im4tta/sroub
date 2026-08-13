import type { Metadata } from "next";
import CoverPress from "@/components/CoverPress";

export const metadata: Metadata = {
  title: "Cover Press",
  description:
    "Stamp album art onto MP3 files — per-track covers or one default cover for the whole batch, all in your browser.",
};

export default function CoverPressPage() {
  return (
    <div>
      <CoverPress />
    </div>
  );
}