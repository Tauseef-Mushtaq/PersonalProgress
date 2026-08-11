import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#0a0b08",        // near-black base
        charcoal: "#15160f",   // deep charcoal-olive
        surface: "#1c1d15",    // card surface
        line: "#2c2d22",       // hairline borders
        bone: "#f2efe4",       // off-white text
        mute: "#9a9c8c",       // muted body text
        acid: "#d7ff3f",       // lime/acid-green accent
        acidDim: "#8fae2c",
      },
      fontFamily: {
        display: ["var(--font-display)"],
        body: ["var(--font-body)"],
        mono: ["var(--font-mono)"],
      },
      letterSpacing: {
        tightest: "-0.05em",
      },
    },
  },
  plugins: [],
};
export default config;
