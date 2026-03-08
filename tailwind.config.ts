import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx,js,jsx}",
    "./components/**/*.{ts,tsx,js,jsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
    },
    extend: {
      colors: {
        bg: "#070B1A",
        surface: "#0F172A",
        card: "#111827",
        "primary-blue": "#3B82F6",
        "electric-blue": "#2563EB",
        profit: "#22C55E",
        loss: "#EF4444",
        "profit-green": "#22C55E",
        warning: "#F59E0B",
        "loss-red": "#EF4444",
        text: "#E5E7EB",
      },
      boxShadow: {
        "billion-glow": "0 0 60px rgba(59,130,246,0.35), 0 0 120px rgba(59,130,246,0.15)",
      },
    },
  },
  plugins: [],
};

export default config;
