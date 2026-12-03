import * as React from "react";
import { cn } from "./utils";

const tones = {
  lavender: "bg-lavender-100 text-lavender-800",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
  neutral: "bg-lilac text-muted",
  plum: "bg-plum/10 text-plum",
} as const;

export type Tone = keyof typeof tones;

export function Badge({
  className,
  tone = "lavender",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span className={cn("aura-chip", tones[tone], className)} {...props} />;
}

export function StatusDot({ tone = "success" }: { tone?: "success" | "warning" | "danger" | "neutral" }) {
  const colors = {
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
    neutral: "bg-muted",
  };
  return <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", colors[tone])} />;
}
