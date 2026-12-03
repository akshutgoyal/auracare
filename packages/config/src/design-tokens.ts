/**
 * AuraCare design tokens — single source of truth.
 *
 * These values are converted from the brand's OKLCH palette so the website,
 * admin panel and Flutter app render identically. The system is built on a
 * purple → sky gradient with soft glass surfaces floating over blurred blobs.
 */

export const auraColors = {
  // Core surfaces
  background: "#FCFCFF",
  foreground: "#242240",
  card: "#FFFFFF",
  cardForeground: "#242240",
  popover: "#FFFFFF",
  popoverForeground: "#242240",

  // Action
  primary: "#755DC0",
  primaryForeground: "#FCFBFF",
  secondary: "#D6EFFF",
  secondaryForeground: "#183356",

  // Quiet layers
  muted: "#F4F2FC",
  mutedForeground: "#60607A",
  accent: "#EFE8FF",
  accentForeground: "#3F316C",

  // State
  destructive: "#DE3A46",
  destructiveForeground: "#FCFCFC",
  border: "#E5E2F2",
  input: "#DFDBED",
  ring: "#A090E3",

  // Brand accents
  lavender: "#BBACEB",
  lavenderSoft: "#F0EBFF",
  sky: "#ADD7F4",
  skySoft: "#E1F3FF",
  skyStrong: "#3080BC",
  ink: "#242142",
  inkForeground: "#F5F4FD",
} as const;

/**
 * Gradient stops. `aura` is the soft decorative pairing; `primary` is the
 * action gradient used for buttons and italic heading emphasis; `ink` is the
 * deep panel used for the footer and dark call-to-action bands.
 */
export const auraGradients = {
  aura: "linear-gradient(135deg, #BBACEB 0%, #ADD7F4 100%)",
  primary: "linear-gradient(135deg, #8264C8 0%, #4284C5 100%)",
  soft: "linear-gradient(160deg, #F0EBFF 0%, #E1F3FF 100%)",
  ink: "linear-gradient(150deg, #2E2553 0%, #13335A 100%)",
} as const;

/**
 * Shadows carry the brand hue rather than neutral grey — this is what gives
 * cards their soft glow instead of a flat drop shadow.
 */
export const auraShadows = {
  soft: "0 12px 40px -18px rgba(117, 93, 192, 0.35)",
  card: "0 1px 2px rgba(36, 34, 64, 0.06), 0 20px 50px -30px rgba(117, 93, 192, 0.4)",
  glow: "0 18px 50px -12px rgba(117, 93, 192, 0.55)",
} as const;

/** Radii build from a 1rem base, so cards land at 20px and hero panels at 28px. */
export const auraRadius = {
  sm: "0.75rem",
  base: "1rem",
  md: "1.25rem",
  lg: "1.5rem",
  card: "1.75rem",
  hero: "2.5rem",
  full: "9999px",
} as const;

export const auraFonts = {
  /** Fraunces carries every heading, with SOFT axis at 100 for warmth. */
  display: '"Fraunces", ui-serif, Georgia, serif',
  body: '"Manrope", ui-sans-serif, system-ui, sans-serif',
} as const;

/** Motion curves and durations used across the products. */
export const auraMotion = {
  easeOut: "cubic-bezier(0.22, 1, 0.36, 1)",
  fadeUp: "0.8s cubic-bezier(0.22, 1, 0.36, 1) both",
  float: "7s ease-in-out infinite",
  floatSlow: "11s ease-in-out infinite",
} as const;

/**
 * CSS custom properties. Applying this object to `:root` (or a scoped element)
 * makes every token available to Tailwind utilities and raw CSS alike.
 */
export const auraCssVariables: Record<string, string> = {
  "--aura-background": auraColors.background,
  "--aura-foreground": auraColors.foreground,
  "--aura-card": auraColors.card,
  "--aura-card-foreground": auraColors.cardForeground,
  "--aura-popover": auraColors.popover,
  "--aura-popover-foreground": auraColors.popoverForeground,
  "--aura-primary": auraColors.primary,
  "--aura-primary-foreground": auraColors.primaryForeground,
  "--aura-secondary": auraColors.secondary,
  "--aura-secondary-foreground": auraColors.secondaryForeground,
  "--aura-muted": auraColors.muted,
  "--aura-muted-foreground": auraColors.mutedForeground,
  "--aura-accent": auraColors.accent,
  "--aura-accent-foreground": auraColors.accentForeground,
  "--aura-destructive": auraColors.destructive,
  "--aura-destructive-foreground": auraColors.destructiveForeground,
  "--aura-border": auraColors.border,
  "--aura-input": auraColors.input,
  "--aura-ring": auraColors.ring,
  "--aura-lavender": auraColors.lavender,
  "--aura-lavender-soft": auraColors.lavenderSoft,
  "--aura-sky": auraColors.sky,
  "--aura-sky-soft": auraColors.skySoft,
  "--aura-sky-strong": auraColors.skyStrong,
  "--aura-ink": auraColors.ink,
  "--aura-ink-foreground": auraColors.inkForeground,
  "--aura-gradient-aura": auraGradients.aura,
  "--aura-gradient-primary": auraGradients.primary,
  "--aura-gradient-soft": auraGradients.soft,
  "--aura-gradient-ink": auraGradients.ink,
  "--aura-shadow-soft": auraShadows.soft,
  "--aura-shadow-card": auraShadows.card,
  "--aura-shadow-glow": auraShadows.glow,
  "--aura-radius": auraRadius.base,
};
