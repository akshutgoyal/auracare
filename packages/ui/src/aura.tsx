import * as React from "react";
import { cn } from "./utils";

/**
 * Soft decorative blob. Place inside a `relative` container and position with
 * the className, e.g. `-left-32 top-0 size-[28rem] bg-lavender`.
 */
export function AuraBlob({
  className,
  gradient = "lavender",
}: {
  className?: string;
  gradient?: "lavender" | "sky" | "primary";
}) {
  const fill = {
    lavender: "bg-lavender",
    sky: "bg-sky",
    primary: "bg-primary",
  }[gradient];

  return <div aria-hidden className={cn("aura-blob", fill, className)} />;
}

/** Small pill label used above section headings. */
export function AuraEyebrow({
  children,
  className,
  inverted = false,
}: {
  children: React.ReactNode;
  className?: string;
  inverted?: boolean;
}) {
  return (
    <span
      className={cn(
        "aura-eyebrow",
        inverted && "border-ink-foreground/15 bg-ink-foreground/10 text-lavender",
        className,
      )}
    >
      <span className="aura-eyebrow-dot" aria-hidden />
      {children}
    </span>
  );
}

/**
 * Heading with an italic gradient emphasis span.
 *
 * The brand convention is a solid first clause followed by a gradient italic
 * clause, e.g. "Your Feelings Matter. <em>Your Voice Deserves Space.</em>"
 */
export function AuraHeading({
  as: Tag = "h2",
  children,
  emphasis,
  className,
  size = "md",
}: {
  as?: "h1" | "h2" | "h3";
  children: React.ReactNode;
  emphasis?: React.ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = {
    sm: "text-2xl sm:text-3xl",
    md: "text-[1.75rem] sm:text-4xl md:text-5xl",
    lg: "text-[2.6rem] leading-[1.02] sm:text-6xl lg:text-[4.2rem]",
  };

  return (
    <Tag className={cn("aura-heading text-balance", sizes[size], className)}>
      {children}
      {emphasis ? (
        <>
          {" "}
          <em className="text-aura italic">{emphasis}</em>
        </>
      ) : null}
    </Tag>
  );
}
