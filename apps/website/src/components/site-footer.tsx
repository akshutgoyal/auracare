import Link from "next/link";
import { AuraMark, cn } from "@auracare/ui";

/**
 * Footer structure and colours mirror the AuraCare reference: a two-column
 * grid (brand block beside a flat link grid) and a bordered bottom strip.
 * It deliberately carries no top margin, so the page background flows
 * straight into it without a band of white above the panel.
 */
const FOOTER_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/explore", label: "Features" },
  { href: "/auraplus", label: "AuraPlus" },
  { href: "/safety", label: "Safety & Privacy" },
  { href: "/contact", label: "Contact Us" },
];

const legalLinks = [
  { href: "/safety", label: "Safety & Privacy" },
  { href: "/contact", label: "Contact Us" },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-aura-ink text-ink-foreground">
      <div
        aria-hidden
        className="aura-blob -right-24 -top-24 size-96 bg-primary opacity-30"
      />
      <div
        aria-hidden
        className="aura-blob -bottom-32 -left-20 size-96 bg-sky-strong opacity-25"
      />

      <div className="aura-section relative grid gap-8 py-12 sm:gap-12 sm:py-16 md:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-4">
          <Link href="/" className="flex items-center gap-2.5" aria-label="AuraCare home">
            <AuraMark size={36} />
            <span className="font-display text-2xl font-semibold">AuraCare</span>
          </Link>
          <p className="font-display text-xl italic text-lavender">
            You deserve to be heard.
          </p>
          <p className="max-w-sm text-sm leading-relaxed text-ink-foreground/70">
            A supportive space to share, connect and feel understood.
          </p>
        </div>

        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-6 gap-y-3 self-start"
        >
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-ink-foreground/75 transition-colors hover:text-ink-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="relative border-t border-ink-foreground/10">
        <div className="aura-section flex flex-col gap-2 py-6 text-xs text-ink-foreground/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} AuraCare — A NEEEV Student Entrepreneurship Project.</p>
          <p className="flex items-center gap-1.5">
            Made with
            <svg
              viewBox="0 0 24 24"
              className="size-3.5 fill-lavender text-lavender"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />
            </svg>
            for young people
          </p>
        </div>
      </div>

      {/* Non-negotiable scope statement, kept from the safety requirements. */}
      <div className="relative border-t border-ink-foreground/10">
        <div className="aura-section flex flex-col gap-2 py-4 text-[11px] text-ink-foreground/45 sm:flex-row sm:items-center sm:justify-between">
          <p>
            AuraCare is not an emergency service and does not provide medical diagnosis.
          </p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-1">
            {legalLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className={cn("transition-colors hover:text-ink-foreground")}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
