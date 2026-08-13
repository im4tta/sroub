import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        base: {
          bg: "#07080b",
          surface: "#0e1116",
          raised: "#151a22",
          border: "#1e2530",
          border2: "#2a3342",
        },
        accent: {
          DEFAULT: "#f5b942", // warm gold — nod to Khmer temple accents
          hover: "#ffd166",
          soft: "rgba(245,185,66,0.14)",
        },
        ok: { DEFAULT: "#34d399", soft: "rgba(52,211,153,0.14)" },
        err: { DEFAULT: "#f87171", soft: "rgba(248,113,113,0.14)" },
        warn: { DEFAULT: "#fbbf24", soft: "rgba(251,191,36,0.14)" },
        info: { DEFAULT: "#38bdf8", soft: "rgba(56,189,248,0.14)" },
      },
      fontFamily: {
        sans: ["var(--font-khmer)", "var(--font-inter)", "system-ui", "sans-serif"],
        khmer: ["var(--font-khmer)", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 24px rgba(245,185,66,0.22)",
        card: "0 1px 0 rgba(255,255,255,0.03) inset, 0 8px 24px rgba(0,0,0,0.35)",
      },
      keyframes: {
        shimmer: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(250%)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.45" },
        },
        "spin-slow": {
          to: { transform: "rotate(360deg)" },
        },
      },
      animation: {
        shimmer: "shimmer 1.6s ease-in-out infinite",
        "fade-up": "fade-up 0.35s ease-out both",
        "pulse-soft": "pulseSoft 2s ease-in-out infinite",
        "spin-slow": "spin-slow 14s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;