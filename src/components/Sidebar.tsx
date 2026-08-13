"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Film,
  Music2,
  Rss,
  Settings,
  AudioWaveform,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Disc3,
  Info,
  Heart,
  ListPlus,
} from "lucide-react";

const COLLAPSED_KEY = "sroub:sidebar-collapsed";

function NavLinks({ collapsed }: { collapsed: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const media = searchParams.get("media");
  const isLegacyVideos = pathname.startsWith("/videos");
  const isVideoRoute = pathname === "/video" || pathname.startsWith("/video/");
  const isAudioRoute = pathname === "/audio" || pathname.startsWith("/audio/");
  const videosActive = isVideoRoute || (isLegacyVideos && media !== "audio");
  const audioActive = isAudioRoute || (isLegacyVideos && media === "audio");

  const NAV = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard, active: pathname === "/" },
    {
      href: "/video",
      label: "Videos",
      icon: Film,
      active: videosActive,
    },
    {
      href: "/audio",
      label: "Audio",
      icon: Music2,
      active: audioActive,
    },
    { href: "/sources", label: "Sources", icon: Rss, active: pathname.startsWith("/sources") },
    {
      href: "/favourites",
      label: "Favourites",
      icon: Heart,
      active: pathname.startsWith("/favourites"),
    },
    {
      href: "/playlist",
      label: "My Playlist",
      icon: ListPlus,
      active: pathname.startsWith("/playlist"),
    },
    { href: "/settings", label: "Settings", icon: Settings, active: pathname.startsWith("/settings") },
    {
      href: "/cover-press",
      label: "Cover Press",
      icon: Disc3,
      active: pathname.startsWith("/cover-press"),
    },
    { href: "/about", label: "About", icon: Info, active: pathname.startsWith("/about") },
  ];

  return (
    <>
      {NAV.map(({ href, label, icon: Icon, active }) => (
        <Link
          key={href}
          href={href}
          title={label}
          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 ${
            active
              ? "bg-accent-soft text-accent font-medium"
              : "text-gray-400 hover:text-white hover:bg-base-raised"
          }`}
        >
          <Icon size={18} className="shrink-0" />
          <span className={collapsed ? "hidden" : "inline"}> {label}</span>
          {active && (
            <span
              className={`ml-auto w-1.5 h-1.5 rounded-full bg-accent shadow-glow ${
                collapsed ? "hidden" : "inline-block"
              }`}
            />
          )}
        </Link>
      ))}
    </>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [hoverReveal, setHoverReveal] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1");
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) localStorage.setItem(COLLAPSED_KEY, collapsed ? "1" : "0");
  }, [collapsed, mounted]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setHidden(window.scrollY > 120);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const hideable = mounted && !collapsed;
  const show = hideable ? !hidden || hoverReveal : true;

  return (
    <>
      {hideable && hidden && !hoverReveal && (
        <>
          <div
            className="hidden lg:block fixed inset-y-0 left-0 w-6 z-30"
            onMouseEnter={() => setHoverReveal(true)}
            title="Reveal sidebar"
          />
          <button
            type="button"
            onClick={() => setHidden(false)}
            onMouseEnter={() => setHoverReveal(true)}
            className="hidden lg:flex fixed top-1/2 -translate-y-1/2 left-0 z-40 w-7 h-12 rounded-r-lg bg-accent text-black shadow-glow items-center justify-center hover:bg-amber-400 transition-colors"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen size={15} strokeWidth={2.5} />
          </button>
        </>
      )}

      <aside
        className={`hidden lg:flex shrink-0 border-r bg-base-surface/60 backdrop-blur-md flex-col sticky top-0 h-screen overflow-hidden transition-[width,border-color] duration-300 ${
          show ? (collapsed ? "w-16 border-base-border" : "w-60 border-base-border") : "w-0 border-transparent"
        }`}
        onMouseEnter={() => {
          if (hideable) setHoverReveal(true);
        }}
        onMouseLeave={() => {
          if (hideable) setHoverReveal(false);
        }}
      >
        <Link href="/" className="flex items-center gap-3 px-3 lg:px-5 py-6">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent to-amber-600 flex items-center justify-center text-black shadow-glow shrink-0">
            <AudioWaveform size={20} strokeWidth={2.5} />
          </div>
          <div className={collapsed ? "hidden" : "block"}>
            <div className="font-khmer text-xl text-accent leading-none">ស្រូប</div>
            <div className="text-[10px] text-gray-500 tracking-[0.25em] uppercase mt-1">Sroub</div>
          </div>
        </Link>

        {collapsed && (
          <div className="px-3 pb-1">
            <button
              onClick={() => setCollapsed(false)}
              className="w-full flex justify-center px-3 py-2.5 rounded-xl text-xs text-gray-500 hover:text-white hover:bg-base-raised transition-colors"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen size={16} />
            </button>
          </div>
        )}

        <nav className="flex flex-col gap-1 px-3">
          <Suspense fallback={null}>
            <NavLinks collapsed={collapsed} />
          </Suspense>
        </nav>

        <div className="mt-auto flex flex-col gap-1 px-3 py-4">
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-gray-500 hover:text-white hover:bg-base-raised transition-colors"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            <span className={collapsed ? "hidden" : "inline"}>Collapse</span>
          </button>
          <div
            className={`px-3 text-[11px] text-gray-600 ${
              collapsed ? "hidden" : "flex flex-col gap-1"
            }`}
          >
            <span className="font-medium text-gray-500">ស្រូប · Sroub</span>
            <span>Self-hosted media archiver</span>
          </div>
        </div>
      </aside>

      <div className="lg:hidden fixed top-0 inset-x-0 z-40 h-14 bg-base-surface/80 backdrop-blur-md border-b border-base-border flex items-center justify-between px-4">
        <button
          onClick={() => setDrawerOpen(true)}
          className="p-2 -ml-2 rounded-lg text-gray-400 hover:text-white hover:bg-base-raised transition-colors"
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-accent to-amber-600 flex items-center justify-center text-black">
            <AudioWaveform size={15} strokeWidth={2.5} />
          </div>
          <span className="font-khmer text-lg text-accent leading-none">ស្រូប</span>
        </Link>
        <div className="w-9" />
      </div>

      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full bg-base-surface border-r border-base-border flex flex-col animate-fade-up">
            <div className="flex items-center justify-between px-4 py-4 border-b border-base-border">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-accent to-amber-600 flex items-center justify-center text-black">
                  <AudioWaveform size={16} strokeWidth={2.5} />
                </div>
                <div>
                  <div className="font-khmer text-lg text-accent leading-none">ស្រូប</div>
                  <div className="text-[9px] text-gray-500 tracking-[0.25em] uppercase">Sroub</div>
                </div>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-base-raised transition-colors"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>
            <nav className="flex flex-col gap-1 p-4">
              <Suspense fallback={null}>
                <NavLinks collapsed={false} />
              </Suspense>
            </nav>
            <div className="mt-auto px-6 pb-6 text-[11px] text-gray-600">
              <span className="font-medium text-gray-500">ស្រូប · Sroub</span> — self-hosted media
              archiver
            </div>
          </div>
        </div>
      )}
    </>
  );
}
