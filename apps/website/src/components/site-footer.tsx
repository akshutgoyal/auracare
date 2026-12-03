import Link from "next/link";
import { PUBLIC_NAV } from "@auracare/config";
import { AuraMark } from "./site-header";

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
    <footer className="relative mt-20 overflow-hidden bg-aura-ink text-ink-foreground">
      <div aria-hidden className="aura-blob -left-24 top-0 size-[26rem] bg-lavender opacity-30" />
      <div aria-hidden className="aura-blob -right-20 bottom-0 size-[22rem] bg-sky opacity-25" />

      <div className="aura-section relative pb-8 pt-14">
        <div className="grid gap-10 md:grid-cols-[1.7fr_1fr_1fr] md:gap-12">
          <div>
            <div className="flex items-center gap-2.5">
              <AuraMark size={34} />
              <span className="font-display text-xl font-semibold tracking-tight">AuraCare</span>
            </div>
            <p className="mt-3 font-display text-sm italic text-lavender">
              You deserve to be heard.
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-foreground/65">
              A supportive space to share, connect and feel understood.
            </p>
          </div>

          {groups.map((group) => (
            <div key={group.title}>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lavender">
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

        <div className="mt-12 rounded-lg border border-ink-foreground/15 bg-ink-foreground/5 px-4 py-3 text-xs leading-relaxed text-ink-foreground/60">
          AuraCare is not an emergency service and does not provide medical diagnosis. If you or
          someone else is in immediate danger, contact your local emergency number or a crisis
          helpline.
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-ink-foreground/15 pt-5 text-xs text-ink-foreground/50 sm:flex-row sm:items-center sm:justify-between">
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
