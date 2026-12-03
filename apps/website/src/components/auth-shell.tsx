import Link from "next/link";
import { AuraMark } from "./brand";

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
    <div className="aura-grain min-h-[calc(100vh-4rem)]">
      <div className="mx-auto grid w-full max-w-5xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:py-20">
        <div className="hidden lg:block">
          <AuraMark size={44} />
          <h2 className="mt-6 max-w-sm font-display text-3xl font-semibold leading-tight text-plum">
            Somewhere quiet, where someone is listening.
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-7 text-muted">
            AuraCare keeps your reflections private, separates spaces by age, and makes reporting as
            easy as posting.
          </p>

          <div className="mt-8 space-y-3">
            {[
              "Encrypted journals — readable only by you",
              "Moderated, age-appropriate communities",
              "Essential safety features on every plan",
            ].map((item) => (
              <p key={item} className="flex items-start gap-2.5 text-sm text-ink/75">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lavender-500" />
                {item}
              </p>
            ))}
          </div>
        </div>

        <div className="w-full">
          <div className="rounded-[2rem] border border-lavender-100 bg-white/95 p-7 shadow-lift backdrop-blur sm:p-9">
            <div className="mb-7 lg:hidden">
              <AuraMark size={36} />
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-plum">{title}</h1>
            <p className="mt-1.5 text-sm leading-6 text-muted">{subtitle}</p>
            <div className="mt-7">{children}</div>
            {footer && <div className="mt-6 border-t border-lavender-100 pt-5 text-sm text-muted">{footer}</div>}
          </div>
          <p className="mt-5 text-center text-xs text-muted">
            <Link href="/safety" className="hover:text-lavender-700">
              Safety & privacy
            </Link>
            <span className="mx-2 text-lavender-300">·</span>
            <Link href="/contact" className="hover:text-lavender-700">
              Need help?
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
