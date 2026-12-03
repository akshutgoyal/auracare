import Link from "next/link";
import { AuraMark } from "./brand";

const GROUPS = [
  {
    title: "Product",
    links: [
      { href: "/explore", label: "AuraCircles" },
      { href: "/explore#auracheck", label: "AuraCheck" },
      { href: "/explore#aurapoints", label: "AuraPoints" },
      { href: "/auraplus", label: "AuraPlus" },
      { href: "/specialists", label: "Specialist support" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About us" },
      { href: "/contact", label: "Contact" },
      { href: "/contact?topic=education_partnership", label: "For institutions" },
      { href: "/contact?topic=specialist_onboarding", label: "For specialists" },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/safety", label: "Safety & privacy" },
      { href: "/safety#privacy", label: "Privacy policy" },
      { href: "/safety#terms", label: "Terms of use" },
      { href: "/safety#reporting", label: "Reporting & blocking" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-lavender-100 bg-lilac/60">
      <div className="aura-section grid gap-12 py-14 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <div className="flex items-center gap-2.5">
            <AuraMark size={34} />
            <div>
              <p className="font-display text-lg font-semibold text-plum">AuraCare</p>
              <p className="text-[11px] text-muted">You deserve to be heard.</p>
            </div>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-6 text-muted">
            Peer support, private reflection and thoughtful professional care — built to feel calm, not clinical.
          </p>
          <p className="mt-5 rounded-2xl border border-lavender-200 bg-white/70 px-4 py-3 text-xs leading-5 text-ink/80">
            <strong className="font-semibold text-plum">AuraCare is not an emergency service.</strong> If you or
            someone else is in immediate danger, please contact your local emergency number.
          </p>
        </div>

        {GROUPS.map((group) => (
          <div key={group.title}>
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-lavender-700">
              {group.title}
            </h2>
            <ul className="mt-4 space-y-2.5">
              {group.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-sm text-ink/70 transition-colors hover:text-lavender-700">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-lavender-200/60">
        <div className="aura-section flex flex-col items-start justify-between gap-3 py-6 sm:flex-row sm:items-center">
          <p className="text-xs text-muted">
            © {new Date().getFullYear()} AuraCare. Not a substitute for medical advice, diagnosis or emergency care.
          </p>
          <p className="text-xs text-muted">
            Design that respects your privacy
            <span className="mx-2 text-lavender-300">·</span>
            Pricing to be announced
          </p>
        </div>
      </div>
    </footer>
  );
}
