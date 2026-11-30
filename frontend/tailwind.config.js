/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  safelist: [
    // Keep dynamically-constructed classes in the compiled CSS
    { pattern: /(bg|text|ring)-(brand|success|pending|danger|neutral)-(50|100|200|500|600|700|900)/ },
  ],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1rem", md: "2rem", lg: "3rem" },
      screens: { "2xl": "1280px" },
    },
    extend: {
      colors: {
        brand: {
          50: "#eef4fb",
          100: "#d6e4f4",
          200: "#a8c5e6",
          300: "#7aa6d8",
          400: "#4d8dff",
          500: "#1f4e94",
          600: "#1a4280",
          700: "#163a70",
          800: "#0f2a52",
          900: "#0a2047",
          950: "#050f24",
        },
        success: "#16a34a",
        pending: "#f59e0b",
        danger: "#dc2626",
        neutral: {
          50: "#f8fafc",
          100: "#f1f5f9",
          200: "#e2e8f0",
          300: "#cbd5e1",
          400: "#94a3b8",
          500: "#64748b",
          600: "#475569",
          700: "#334155",
          800: "#1e293b",
          900: "#0f172a",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        display: ["Manrope", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,23,42,0.04), 0 12px 32px -16px rgba(15,23,42,0.10)",
        "card-hover": "0 1px 2px rgba(15,23,42,0.06), 0 20px 48px -20px rgba(15,23,42,0.16)",
        "brand-glow": "0 8px 32px -12px rgba(31,78,148,0.4)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-soft": {
          "0%,100%": { opacity: "1" },
          "50%": { opacity: "0.5" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.35s ease-out",
        "pulse-soft": "pulse-soft 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
}; 