import * as React from "react";
import { cn } from "./utils";

export const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { muted?: boolean; glass?: boolean; interactive?: boolean }
>(({ className, muted, glass, interactive, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      glass ? "aura-glass" : muted ? "aura-card-muted" : "aura-card",
      interactive &&
        "transition-all duration-300 hover:-translate-y-1 hover:shadow-glow",
      className,
    )}
    {...props}
  />
));
Card.displayName = "Card";

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-4 flex items-start justify-between gap-3", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("font-display text-lg font-semibold text-foreground", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm leading-relaxed text-muted-foreground", className)} {...props} />;
}

/** Icon tile used on feature and step cards. */
export function AuraIconTile({
  children,
  tone = "lavender",
  className,
}: {
  children: React.ReactNode;
  tone?: "lavender" | "sky" | "accent" | "aura";
  className?: string;
}) {
  const tones = {
    lavender: "bg-lavender-soft text-accent-foreground",
    sky: "bg-sky-soft text-sky-strong",
    accent: "bg-accent text-accent-foreground",
    aura: "bg-aura text-accent-foreground",
  };

  return (
    <span
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-2xl",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
