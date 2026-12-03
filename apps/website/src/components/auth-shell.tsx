import Link from "next/link";
import { AuraBlob } from "@auracare/ui";
import { AuraMark } from "./brand";

/**
 * Two-column auth frame. The left panel carries the brand promise over ambient
 * blobs; the right holds a glass card with the actual form.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative min-h-[calc(100dvh-4rem)] overflow-hidden">
      <AuraBlob className="-left-32 top-0 size-[30rem] bg-lavender" />
      <AuraBlob className="bottom-0 right-0 size-[26rem] bg-sky opacity-60" />

      <div className="relative mx-auto grid w-full max-w-5xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_0.92fr] lg:items-center lg:py-20">
        <div className="hidden lg:block">
          <AuraMark size={44} />
          <h2 className="mt-7 max-w-sm font-display text-[2.1rem] font-semibold leading-[1.15] tracking-tight text-foreground">
            Somewhere quiet, where someone is{" "}
            <em className="text-aura italic">listening.</em>
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
            AuraCare keeps your reflections private, separates spaces by age, and makes reporting as
            easy as posting.
          </p>

          <div className="mt-8 space-y-3">
            {[
              "Encrypted journals — readable only by you",
              "Moderated, age-appropriate communities",
              "Essential safety features on every plan",
            ].map((item) => (
              <p key={item} className="flex items-start gap-2.5 text-sm text-foreground/75">
                <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0 text-sky-strong" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M4.5 12.5l5 5 10-11" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {item}
              </p>
            ))}
          </div>
        </div>

        <div className="w-full">
          <div className="aura-glass p-7 sm:p-9">
            <div className="mb-7 lg:hidden">
              <AuraMark size={36} />
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
            <div className="mt-7">{children}</div>
            {footer && (
              <div className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">
                {footer}
              </div>
            )}
          </div>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            <Link href="/safety" className="transition-colors hover:text-accent-foreground">
              Safety &amp; privacy
            </Link>
            <span className="mx-2 opacity-40" aria-hidden>
              ·
            </span>
            <Link href="/contact" className="transition-colors hover:text-accent-foreground">
              Need help?
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
