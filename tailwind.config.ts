import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ["var(--font-playfair)", "Georgia", "serif"],
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"]
      },
      colors: {
        cream: "#F7F1E7",
        sand: "#D9C5A4",
        linen: "#FFFBF3",
        forest: "#183F35",
        ink: "#1E2521",
        brass: "#A67C3D"
      },
      boxShadow: {
        magazine: "0 24px 70px rgba(24, 63, 53, 0.12)"
      }
    }
  },
  plugins: []
};

export default config;
