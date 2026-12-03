import Link from "next/link";
import { cn } from "@auracare/ui";

/**
 * AuraCare mark: two overlapping arcs forming an opening — a sound wave and an
 * unfurling petal at once. Built from SVG so it stays crisp at any size.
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
      <rect width="40" height="40" rx="12" fill="url(#aura-bg)" />
      <path
        d="M11 24.2c0-4.2 3.4-7.6 7.6-7.6"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M11 29c0-7 5.7-12.7 12.7-12.7"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.8"
      />
      <path
        d="M11 33.8c0-9.8 8-17.8 17.8-17.8"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="28.5" cy="16" r="2.2" fill="#F6F3FD" />
      <defs>
        <linearGradient id="aura-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8B7BD8" />
          <stop offset="1" stopColor="#6B5BBF" />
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
      <AuraMark size={size} className="transition-transform duration-300 group-hover:scale-105" />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-[17px] font-semibold tracking-tight",
            inverted ? "text-white" : "text-plum",
          )}
        >
          AuraCare
        </span>
        <span
          className={cn(
            "mt-0.5 text-[10px] font-medium tracking-wide",
            inverted ? "text-white/70" : "text-muted",
          )}
        >
          You deserve to be heard.
        </span>
      </span>
    </Link>
  );
}
