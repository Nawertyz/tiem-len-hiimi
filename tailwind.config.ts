import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica", "Arial"] },
      colors: {
        // Đất nung ấm – màu len mộc, thay hồng neon cũ. hiimi-600 trên nền trắng/kem: chữ trắng đạt AA.
        hiimi: { 50: "#fbf5f0", 100: "#f6e7dc", 200: "#ecccb8", 300: "#dfa98b", 400: "#cd8061", 500: "#b65f40", 600: "#9a4430", 700: "#7e3726", 800: "#652d1f", 900: "#52251a" },
        cream: "#faf6f0",
        // Viền ô nhập: tương phản 3,6:1 với nền trắng (WCAG 1.4.11).
        line: "#8a8580",
      }
    },
  },
  plugins: [],
} satisfies Config;
