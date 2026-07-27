import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        base: {
          bg: "#0b0d10",
          surface: "#141820",
          border: "#232833",
        },
        accent: {
          DEFAULT: "#f4b942", // warm gold — nod to Khmer temple accents
          hover: "#ffcc66",
        },
      },
      fontFamily: {
        khmer: ["var(--font-khmer)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
