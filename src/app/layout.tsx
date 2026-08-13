import type { Metadata, Viewport } from "next";
import { Inter, Battambang } from "next/font/google";
import Sidebar from "@/components/Sidebar";
import LiveMonitor from "@/components/LiveMonitor";
import BackToTop from "@/components/BackToTop";
import { PlayerProvider } from "@/components/PlayerProvider";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#07080b",
};

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const battambang = Battambang({
  subsets: ["khmer", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-khmer",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://sroub.app"),
  title: {
    default: "ស្រូប · Sroub — Self-hosted media archiver",
    template: "%s · Sroub",
  },
  description:
    "Sroub (ស្រូប, \"to soak up\") is a self-hosted archiver that quietly downloads videos and audio from YouTube channels, playlists and Spotify albums, artists and tracks — then streams or serves them anytime, with optional Telegram delivery.",
  applicationName: "Sroub",
  keywords: [
    "self-hosted",
    "youtube downloader",
    "spotify downloader",
    "media archiver",
    "yt-dlp",
    "mp3",
    "video archiving",
  ],
  authors: [{ name: "Sroub" }],
  creator: "Sroub",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/apple-icon.png",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    siteName: "Sroub",
    title: "ស្រូប · Sroub — Self-hosted media archiver",
    description:
      "Quietly soak up videos and audio from YouTube and Spotify, then stream or download them anytime.",
    images: [{ url: "/icon.svg", width: 512, height: 512, type: "image/svg+xml" }],
  },
  twitter: {
    card: "summary",
    title: "ស្រូប · Sroub — Self-hosted media archiver",
    description:
      "Quietly soak up videos and audio from YouTube and Spotify, then stream or download them anytime.",
    images: ["/icon.svg"],
  },
  appleWebApp: {
    capable: true,
    title: "Sroub",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${battambang.variable}`}>
      <body className="font-sans">
        <PlayerProvider>
          <div className="min-h-screen flex">
            <Sidebar />
            <main className="flex-1 min-w-0 w-full px-4 md:px-8 lg:px-12 pt-16 lg:pt-10 pb-12">
              <div className="max-w-[1400px] mx-auto">{children}</div>
            </main>
          </div>
          <LiveMonitor />
          <BackToTop />
        </PlayerProvider>
      </body>
    </html>
  );
}