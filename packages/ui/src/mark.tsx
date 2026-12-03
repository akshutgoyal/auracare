import * as React from "react";

/**
 * AuraCare brand mark — a gradient tile with an inset ring and a centre dot.
 *
 * Geometry is taken from the reference mark at its native 36px size and scaled
 * proportionally, so it stays identical from a 20px sidebar chip to a 64px
 * hero lockup: 24px outer radius, 6px inset, 20px ring radius, 2px ring.
 * The gradient and glow come from shared tokens so the mark cannot drift
 * from the rest of the brand.
 */
export function AuraMark({
  size = 36,
  className,
  decorative = true,
  label = "AuraCare",
}: {
  size?: number;
  className?: string;
  /** When false, the mark is announced to assistive tech using `label`. */
  decorative?: boolean;
  label?: string;
}) {
  const scale = size / 36;

  return (
    <span
      className={className}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: 24 * scale,
        backgroundImage: "var(--aura-gradient-primary)",
        boxShadow: "var(--aura-shadow-glow)",
      }}
    >
      <span
        aria-hidden
        style={{
          position: "absolute",
          inset: 6 * scale,
          borderRadius: 20 * scale,
          border: `${Math.max(1.25, 2 * scale)}px solid color-mix(in srgb, var(--aura-primary-foreground) 70%, transparent)`,
        }}
      />
      <span
        aria-hidden
        style={{
          width: 10 * scale,
          height: 10 * scale,
          borderRadius: "9999px",
          background: "var(--aura-primary-foreground)",
        }}
      />
    </span>
  );
}

/**
 * Mark plus wordmark. The reference pairs a 36px mark with a 24px display
 * wordmark; that ratio is preserved here.
 */
export function AuraLockup({
  size = 36,
  className,
  inverted = false,
  tagline = false,
}: {
  size?: number;
  className?: string;
  inverted?: boolean;
  tagline?: boolean;
}) {
  return (
    <span className={["inline-flex items-center gap-2.5", className].filter(Boolean).join(" ")}>
      <AuraMark size={size} />
      <span className="flex flex-col leading-none">
        <span
          className="font-display font-semibold tracking-tight"
          style={{
            fontSize: Math.round(size * 0.66),
            color: inverted ? "var(--aura-ink-foreground)" : "var(--aura-foreground)",
          }}
        >
          AuraCare
        </span>
        {tagline ? (
          <span
            className="mt-1 font-medium tracking-wide"
            style={{
              fontSize: Math.max(9, Math.round(size * 0.26)),
              color: inverted
                ? "color-mix(in srgb, var(--aura-ink-foreground) 65%, transparent)"
                : "var(--aura-muted-foreground)",
            }}
          >
            You deserve to be heard.
          </span>
        ) : null}
      </span>
    </span>
  );
}
