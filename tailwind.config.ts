import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#172a25",
        muted: "#75827d",
        canvas: "#f5f7f6",
        line: "#e9eeeb",
        brand: "#168a68"
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      boxShadow: {
        soft: "0 10px 40px rgba(27, 55, 45, 0.06)"
      }
    }
  },
  plugins: []
} satisfies Config;
