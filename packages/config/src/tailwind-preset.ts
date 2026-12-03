import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

import { auraColors, auraFonts, auraGradients, auraRadius, auraShadows } from "./design-tokens";

/**
 * AuraCare Tailwind preset.
 *
 * Every colour, radius, shadow and gradient resolves to the shared design
 * tokens, so the website and admin panel cannot drift from the Flutter app.
 */
export const auracarePreset: Partial<Config> = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: auraColors.background,
        foreground: auraColors.foreground,
        card: auraColors.card,
        "card-foreground": auraColors.cardForeground,
        popover: auraColors.popover,
        "popover-foreground": auraColors.popoverForeground,

        primary: auraColors.primary,
        "primary-foreground": auraColors.primaryForeground,
        secondary: auraColors.secondary,
        "secondary-foreground": auraColors.secondaryForeground,

        muted: auraColors.muted,
        "muted-foreground": auraColors.mutedForeground,
        accent: auraColors.accent,
        "accent-foreground": auraColors.accentForeground,

        destructive: auraColors.destructive,
        "destructive-foreground": auraColors.destructiveForeground,

        border: auraColors.border,
        input: auraColors.input,
        ring: auraColors.ring,

        lavender: auraColors.lavender,
        "lavender-soft": auraColors.lavenderSoft,
        sky: auraColors.sky,
        "sky-soft": auraColors.skySoft,
        "sky-strong": auraColors.skyStrong,
        ink: auraColors.ink,
        "ink-foreground": auraColors.inkForeground,
      },
      fontFamily: {
        sans: ["Manrope", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Fraunces", "ui-serif", "Georgia", "serif"],
      },
      borderRadius: {
        sm: "0.75rem",
        DEFAULT: auraRadius.base,
        md: "1.25rem",
        lg: "1.5rem",
        card: "1.75rem",
        hero: "2.5rem",
      },
      boxShadow: {
        soft: auraShadows.soft,
        card: auraShadows.card,
        glow: auraShadows.glow,
      },
      backgroundImage: {
        aura: auraGradients.aura,
        "aura-primary": auraGradients.primary,
        "aura-soft": auraGradients.soft,
        "aura-ink": auraGradients.ink,
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0) scale(1)" },
          "50%": { transform: "translateY(-14px) scale(1.03)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(24px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-500px 0" },
          "100%": { backgroundPosition: "500px 0" },
        },
      },
      animation: {
        float: "float 7s ease-in-out infinite",
        "float-slow": "float 11s ease-in-out infinite",
        "fade-up": "fade-up 0.8s cubic-bezier(0.22, 1, 0.36, 1) both",
        shimmer: "shimmer 1.6s linear infinite",
      },
    },
  },
  plugins: [
    plugin(({ addUtilities }) => {
      addUtilities({
        /** The signature soft blob. Position + size are set per use. */
        ".aura-blob": {
          position: "absolute",
          borderRadius: "9999px",
          filter: "blur(60px)",
          opacity: "0.7",
          pointerEvents: "none",
        },
        /** Frosted surface used for floating cards over blobs. */
        ".glass": {
          backgroundColor: "rgba(255, 255, 255, 0.72)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
        },
        /** Italic gradient text used to emphasise a phrase in a heading. */
        ".text-aura": {
          backgroundImage: auraGradients.primary,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          boxDecorationBreak: "clone",
          WebkitBoxDecorationBreak: "clone",
          marginInlineEnd: "-0.06em",
          paddingInlineEnd: "0.12em",
        },
        /** Fraunces renders best with the SOFT axis engaged. */
        ".font-fraunces-soft": {
          fontVariationSettings: '"SOFT" 100, "WONK" 0',
        },
        ".text-balance": { textWrap: "balance" },
      });
    }),
  ],
};

export default auracarePreset;
