import type { Metadata } from "next";
import {
  AudioWaveform,
  Heart,
  Type,
  Boxes,
  Clapperboard,
  Globe,
  Gem,
} from "lucide-react";

export const metadata: Metadata = {
  title: "About",
  description: "Credits and acknowledgments for Sroub.",
};

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="section-title flex items-center gap-2 mb-3">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      <div className="text-sm text-gray-400 leading-relaxed space-y-1.5">{children}</div>
    </section>
  );
}

function Credit({ name, license, note }: { name: string; license: string; note: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-gray-300">{name}</span>
      <span className="text-gray-600 text-xs whitespace-nowrap">{license}</span>
      <span className="text-gray-500 text-xs text-right flex-1">{note}</span>
    </div>
  );
}

export default function AboutPage() {
  return (
    <div className="flex flex-col gap-6 max-w-3xl animate-fade-up">
      <header>
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-accent mb-2">Credits</p>
        <h1 className="page-title">About Sroub</h1>
        <p className="page-sub">
          Sroub (ស្រូប — "to soak up") is a self-hosted media archiver for YouTube, Spotify and Apple
          Music, with Telegram delivery, built with care in Cambodia. Version 2.0.
        </p>
      </header>

      <Section icon={<Type size={15} />} title="Typography">
        <Credit name="Battambang" license="SIL OFL 1.1" note="App-wide Khmer + Latin font — designed by Danh Hong, served via Google Fonts" />
        <Credit name="Inter" license="SIL OFL 1.1" note="Latin fallback — Rasmus Andersson, via Google Fonts" />
      </Section>

      <Section icon={<Boxes size={15} />} title="Framework & stack">
        <Credit name="Next.js" license="MIT" note="App framework" />
        <Credit name="React" license="MIT" note="UI library" />
        <Credit name="Tailwind CSS" license="MIT" note="Styling" />
        <Credit name="TypeScript" license="Apache-2.0" note="Typed throughout" />
        <Credit name="Prisma + SQLite" license="Apache-2.0" note="Database layer" />
        <Credit name="Lucide" license="ISC" note="Open-source icons" />
      </Section>

      <Section icon={<Clapperboard size={15} />} title="Media engine">
        <Credit name="yt-dlp" license="Unlicense" note="The powerhouse behind every download" />
        <Credit name="ffmpeg" license="GPL" note="Audio/video processing & merging" />
        <Credit name="JSZip" license="MIT / GPL-3.0" note="Batch zip export in Cover Press" />
      </Section>

      <Section icon={<Globe size={15} />} title="Services">
        <Credit name="Spotify Web API" license="Free tier" note="Track/album/artist metadata" />
        <Credit name="iTunes Lookup API" license="Apple Music" note="Album, track & artist metadata + artwork" />
        <Credit name="YouTube" license="yt-dlp extractor" note="Audio/video sources" />
        <Credit name="Telegram Bot API" license="Free tier" note="Push & archive delivery" />
        <Credit name="SpeechLab ASR" license="Self-hosted" note="Speech-to-text fallback for transcripts" />
      </Section>

      <section className="card flex items-start gap-3">
        <span className="text-err shrink-0 mt-0.5">
          <Heart size={16} />
        </span>
        <div className="text-sm text-gray-400 leading-relaxed">
          <h2 className="section-title text-gray-300 mb-2">Acknowledgments</h2>
          <p>
            Sroub stands on the shoulders of the open-source community — every library above, its
            maintainers and contributors, made this possible. Special thanks to the Khmer open-source
            community working to keep Khmer script beautiful and accessible on every platform. This
            project is not affiliated with YouTube, Spotify, Apple or Telegram.
          </p>
        </div>
      </section>

      <footer className="flex items-center gap-2 text-xs text-gray-600">
        <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-accent to-amber-600 flex items-center justify-center text-black">
          <AudioWaveform size={13} strokeWidth={2.5} />
        </span>
        ស្រូប · Sroub v2.0 — made with love, music and a lot of noodles.
      </footer>
    </div>
  );
}
