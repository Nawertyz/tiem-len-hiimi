import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "Helvetica", "Arial"] },
      colors: { hiimi: { 50: "#fff7fb", 100: "#ffeef7", 200: "#ffd6ee", 300: "#ffaddd", 400: "#ff7cc6", 500: "#ff4fb0", 600: "#e93393", 700: "#c92378", 800: "#a41f63", 900: "#871c55" } }
    },
  },
  plugins: [],
} satisfies Config;
