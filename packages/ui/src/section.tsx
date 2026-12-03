import * as React from "react";
import { cn } from "./utils";

/**
 * Centred or leading section header.
 *
 * The brand convention is: eyebrow pill → Fraunces heading with italic gradient
 * emphasis → one supporting paragraph, constrained to a comfortable measure.
 */
export function SectionHeading({
  eyebrow,
  title,
  emphasis,
  description,
  align = "center",
  size = "md",
  className,
  children,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  emphasis?: React.ReactNode;
  description?: React.ReactNode;
  align?: "center" | "left";
  size?: "sm" | "md";
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl",
        className,
      )}
    >
      {eyebrow ? <AuraEyebrowInline>{eyebrow}</AuraEyebrowInline> : null}
      <h2
        className={cn(
          "aura-heading text-balance",
          eyebrow && "mt-5",
          size === "md"
            ? "text-[1.75rem] sm:text-[2.125rem] lg:text-[2.5rem]"
            : "text-2xl sm:text-3xl",
        )}
      >
        {title}
        {emphasis ? (
          <>
            {" "}
            <em className="text-aura italic">{emphasis}</em>
          </>
        ) : null}
      </h2>
      {description ? (
        <p className={cn("aura-lead mt-4", align === "center" && "mx-auto")}>{description}</p>
      ) : null}
      {children}
    </div>
  );
}

/** Eyebrow pill, kept internal so SectionHeading owns the spacing. */
function AuraEyebrowInline({ children }: { children: React.ReactNode }) {
  return (
    <span className="aura-eyebrow">
      <span className="aura-eyebrow-dot" aria-hidden />
      {children}
    </span>
  );
}

/**
 * A single numbered step, drawn to match the "How AuraCare Works" pattern:
 * a circled number, a title, a short body, joined by a dashed connector.
 */
export function StepCard({
  step,
  title,
  description,
  last = false,
  className,
}: {
  step: string | number;
  title: string;
  description: string;
  last?: boolean;
  className?: string;
}) {
  return (
    <li className={cn("relative", className)}>
      {!last ? (
        <span
          aria-hidden
          className="aura-connector left-[calc(50%+3.25rem)] right-[calc(-50%+3.25rem)]"
        />
      ) : null}
      <div className="aura-step">
        <span className="relative z-10 -mt-11 flex size-11 items-center justify-center rounded-full bg-aura-primary text-sm font-semibold text-primary-foreground shadow-glow">
          {step}
        </span>
        <h3 className="mt-5 font-display text-lg font-semibold text-foreground">{title}</h3>
        <p className="mt-2 max-w-[19rem] text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </li>
  );
}

/** Shared heading for authenticated pages, above a content region. */
export function PageHeading({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
