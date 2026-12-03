import * as React from "react";
import { cn } from "./utils";

const tones = {
  error: "border-destructive/25 bg-destructive/5 text-destructive",
  success: "border-sky-strong/25 bg-sky-soft/70 text-secondary-foreground",
  info: "border-border bg-aura-soft text-foreground",
  warning: "border-border bg-secondary/50 text-secondary-foreground",
} as const;

/** Inline status banner. Used for form errors and confirmations. */
export function Alert({
  tone = "error",
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { tone?: keyof typeof tones }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-md border px-4 py-3 text-sm leading-relaxed", tones[tone], className)}
      {...props}
    >
      {children}
    </div>
  );
}
