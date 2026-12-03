import * as React from "react";
import { cn } from "./utils";

const tones = {
  lavender: "bg-lavender-soft text-accent-foreground",
  sky: "bg-sky-soft text-sky-strong",
  accent: "bg-accent text-accent-foreground",
  success: "bg-sky-soft text-sky-strong",
  warning: "bg-secondary text-secondary-foreground",
  danger: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-muted-foreground",
  ink: "bg-ink text-ink-foreground",
} as const;

export type Tone = keyof typeof tones;

export function Badge({
  className,
  tone = "lavender",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={cn("aura-chip", tones[tone], className)} {...props} />;
}

export function StatusDot({
  tone = "success",
}: {
  tone?: "success" | "warning" | "danger" | "neutral";
}) {
  const colors = {
    success: "bg-sky-strong",
    warning: "bg-secondary-foreground",
    danger: "bg-destructive",
    neutral: "bg-muted-foreground",
  };
  return <span aria-hidden className={cn("inline-block size-1.5 rounded-full", colors[tone])} />;
}
