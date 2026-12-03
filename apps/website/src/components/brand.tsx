import Link from "next/link";
import { cn } from "@auracare/ui";

/**
 * AuraCare mark: three nested arcs opening outward — a sound wave and an
 * unfurling petal at once. Gradient matches the primary action gradient.
 */
export function AuraMark({ className, size = 32 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      className={className}
    >
      <rect width="40" height="40" rx="13" fill="url(#aura-bg)" />
      <path
        d="M11 24.2c0-4.2 3.4-7.6 7.6-7.6"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M11 29c0-7 5.7-12.7 12.7-12.7"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.78"
      />
      <path
        d="M11 33.8c0-9.8 8-17.8 17.8-17.8"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="28.5" cy="16" r="2.2" fill="white" opacity="0.95" />
      <defs>
        <linearGradient id="aura-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8264C8" />
          <stop offset="1" stopColor="#4284C5" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function BrandLockup({
  className,
  size = 32,
  inverted = false,
}: {
  className?: string;
  size?: number;
  inverted?: boolean;
}) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)}>
      <AuraMark size={size} className="transition-transform duration-300 group-hover:-rotate-6" />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-[17px] font-semibold tracking-tight",
            inverted ? "text-ink-foreground" : "text-foreground",
          )}
        >
          AuraCare
        </span>
        <span
          className={cn(
            "mt-1 text-[10px] font-medium tracking-wide",
            inverted ? "text-ink-foreground/70" : "text-muted-foreground",
          )}
        >
          You deserve to be heard.
        </span>
      </span>
    </Link>
  );
}
