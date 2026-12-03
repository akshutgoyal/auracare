import Link from "next/link";
import { PUBLIC_NAV } from "@auracare/config";

const groups = [
  {
    title: "Platform",
    links: [
      { href: "/explore", label: "Explore AuraCare" },
      { href: "/auraplus", label: "AuraPlus" },
      { href: "/specialists", label: "Specialist support" },
      { href: "/dashboard", label: "Your dashboard" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About us" },
      { href: "/contact", label: "Contact" },
      { href: "/safety", label: "Safety & privacy" },
      { href: "/signup", label: "Create account" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative mt-24 overflow-hidden bg-aura-ink text-ink-foreground">
      <div
        aria-hidden
        className="aura-blob -left-24 top-0 size-[26rem] bg-lavender opacity-30"
      />
      <div
        aria-hidden
        className="aura-blob -right-20 bottom-0 size-[22rem] bg-sky opacity-25"
      />

      <div className="aura-section relative py-16">
        <div className="grid gap-12 md:grid-cols-[1.6fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-aura-primary">
                <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden>
                  <path
                    d="M12 20.5c4.7-2.9 7.2-6.1 7.2-9.4a4.6 4.6 0 0 0-8.1-3 4.6 4.6 0 0 0-8.1 3c0 3.3 2.5 6.5 7.2 9.4a1.7 1.7 0 0 0 1.8 0Z"
                    fill="white"
                    fillOpacity="0.95"
                  />
                </svg>
              </span>
              <span className="font-display text-xl font-semibold tracking-tight">AuraCare</span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-foreground/70">
              A peer-support and wellbeing space for young people. You deserve to be heard — and
              you deserve to feel safe while you are.
            </p>
            <p className="mt-6 rounded-md border border-ink-foreground/15 bg-ink-foreground/5 px-4 py-3 text-xs leading-relaxed text-ink-foreground/70">
              AuraCare is not an emergency service. If you or someone else is in immediate danger,
              contact your local emergency number or a crisis helpline.
            </p>
          </div>

          {groups.map((group) => (
            <div key={group.title}>
              <h3 className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-lavender">
                {group.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-ink-foreground/70 transition-colors hover:text-ink-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-ink-foreground/15 pt-6 text-xs text-ink-foreground/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} AuraCare. Built with care.</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            {PUBLIC_NAV.slice(-2).map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-ink-foreground">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
