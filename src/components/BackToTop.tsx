"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setVisible(window.scrollY > 400));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="hidden md:flex fixed bottom-4 right-[min(24.5rem,calc(100vw-1rem))] z-40 w-10 h-10 rounded-xl bg-accent text-black shadow-glow items-center justify-center hover:bg-amber-400 transition-colors animate-fade-up"
      title="Back to top"
      aria-label="Back to top"
    >
      <ArrowUp size={17} strokeWidth={2.5} />
    </button>
  );
}