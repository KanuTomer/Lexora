/** @type {import('tailwindcss').Config} */

// Colours are CSS variables (see src/index.css), so the dark theme swaps them without
// touching components.
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;
const scale = (name) =>
  Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((step) => [step, token(`${name}-${step}`)]));

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: scale("brand"),
        red: scale("red"),
        amber: scale("amber"),
        emerald: scale("emerald"),
        green: scale("green"),
        sky: scale("sky"),
        rose: scale("rose"),
        slate: scale("slate"),
        primary: { DEFAULT: token("primary"), hover: token("primary-hover") },
        ink: token("ink"),
        muted: token("muted"),
        line: token("line"),
        surface: token("surface"),
        canvas: token("canvas"),
      },
      fontFamily: {
        sans: ['"Inter Variable"', "ui-sans-serif", "system-ui", "-apple-system", '"Segoe UI"', "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgb(28 22 48 / 0.06), 0 1px 3px rgb(28 22 48 / 0.04)",
        pop: "0 12px 32px -8px rgb(28 22 48 / 0.22)",
      },
      keyframes: {
        "toast-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "toast-in": "toast-in 160ms ease-out",
      },
    },
  },
  plugins: [],
};
