import * as React from "react";
import { AuraBlob, AuraEyebrow } from "@auracare/ui";

/**
 * Standard marketing page opener. Keeps every public page visually consistent:
 * ambient blobs, an eyebrow label, and a gradient-emphasis headline.
 */
export function PageHero({
  eyebrow,
  title,
  emphasis,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  emphasis?: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden">
      <AuraBlob className="-left-40 -top-40 size-[30rem] bg-lavender" />
      <AuraBlob className="-right-32 -top-20 size-[26rem] bg-sky opacity-60" />

      <div className="aura-section relative py-16 sm:py-20">
        <div className="max-w-3xl animate-fade-up">
          <AuraEyebrow>{eyebrow}</AuraEyebrow>
          <h1 className="aura-heading mt-6 text-[2.35rem] leading-[1.06] sm:text-5xl lg:text-[3.5rem]">
            {title}
            {emphasis ? (
              <>
                {" "}
                <em className="text-aura italic">{emphasis}</em>
              </>
            ) : null}
          </h1>
          {description && (
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {description}
            </p>
          )}
          {children && <div className="mt-8">{children}</div>}
        </div>
      </div>
    </section>
  );
}
