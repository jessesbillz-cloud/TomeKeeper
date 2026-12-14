/** @type {import('tailwindcss').Config} */
// The look (Dec 2026, Jesse): ofRecord's design — cards with a crisp edge and a
// deep drop shadow, buttons with depth, everything dated shown as a log —
// kept in Janelle's black and pink. The tokens below are the one place the
// look lives; components read them, never their own hex values.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      // Bigger than Tailwind's own steps: easy to read on a phone.
      fontSize: {
        xs: ["14px", "19px"],
        sm: ["16px", "22px"],
        base: ["17px", "24px"],
        lg: ["19px", "26px"],
        xl: ["22px", "29px"],
      },
      colors: {
        // The black page behind the cards.
        page: "#0b0a0d",
        // A card, its head band, and its edge.
        card: { DEFAULT: "#18171c", head: "#232027", edge: "#3a3540" },
        // Readable pinks only: ink for what matters, ink-2 for a second line.
        ink: { DEFAULT: "#fdf2f8", 2: "#fbcfe8", 3: "#f9a8d4" },
        // The day band in logs: every other day a soft pink tint.
        band: { DEFAULT: "#1f1720", head: "#2e1d2b" },
      },
      boxShadow: {
        // A card on the black page: a crisp edge, a deep drop, a faint pink halo.
        card: "0 0 0 1px #3a3540, 0 8px 18px -4px rgba(0,0,0,.85), 0 0 24px rgba(236,72,153,.07)",
        // Anything you can press: a hard bottom line and a drop; deeper on hover; pressed in on press.
        tile: "inset 0 1px 0 rgba(255,255,255,.07), 0 2px 0 #000, 0 6px 12px -2px rgba(0,0,0,.75), 0 14px 22px -10px rgba(0,0,0,.85)",
        "tile-hover": "inset 0 1px 0 rgba(255,255,255,.09), 0 3px 0 #000, 0 10px 18px -4px rgba(0,0,0,.8), 0 22px 32px -12px rgba(0,0,0,.9)",
        press: "inset 0 2px 5px rgba(0,0,0,.7)",
        // The pink primary button.
        primary: "inset 0 1px 0 rgba(255,255,255,.35), 0 2px 0 #831843, 0 6px 14px -2px rgba(236,72,153,.45), 0 14px 24px -10px rgba(0,0,0,.9)",
        // Panels and menus float highest.
        pop: "0 0 0 1px #4a4350, 0 -10px 30px -6px rgba(0,0,0,.9), 0 0 40px rgba(236,72,153,.12)",
      },
      borderRadius: { card: "14px" },
    },
  },
  plugins: [],
};
