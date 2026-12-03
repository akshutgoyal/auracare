import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

export const auracarePreset: Partial<Config> = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        lavender: {
          50: "#F7F5FE",
          100: "#EFEBFC",
          200: "#E1DAF9",
          300: "#CBBEF4",
          400: "#AE9AEC",
          500: "#8B7BD8",
          600: "#7A66CD",
          700: "#6B5BBF",
          800: "#54479A",
          900: "#453C7B",
          950: "#2C2650",
        },
        lilac: "#F6F3FD",
        plum: {
          DEFAULT: "#2E2640",
          soft: "#3A3350",
        },
        ink: "#3A3350",
        muted: "#6E6786",
        success: "#4C9A7A",
        warning: "#D89B4A",
        danger: "#C25B6B",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
        display: ["var(--font-fraunces)", "Fraunces", "Georgia", "serif"],
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
        "4xl": "2.25rem",
      },
      boxShadow: {
        soft: "0 8px 30px rgba(70, 56, 120, 0.08)",
        lift: "0 18px 50px rgba(70, 56, 120, 0.14)",
        ring: "0 0 0 4px rgba(139, 123, 216, 0.18)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-500px 0" },
          "100%": { backgroundPosition: "500px 0" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.5s ease-out both",
        "fade-in": "fade-in 0.4s ease-out both",
        shimmer: "shimmer 1.6s linear infinite",
      },
    },
  },
  plugins: [
    plugin(({ addUtilities }) => {
      addUtilities({
        ".aura-surface": {
          background: "linear-gradient(160deg, #FBF9FF 0%, #F4F0FD 100%)",
        },
        ".aura-ring-focus": {
          outline: "2px solid transparent",
          outlineOffset: "2px",
          boxShadow: "0 0 0 4px rgba(139, 123, 216, 0.35)",
        },
        ".text-balance": {
          textWrap: "balance",
        },
      });
    }),
  ],
};

export const fontClassNames = {
  sans: "font-sans",
  display: "font-display",
};

export default auracarePreset;
