"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuraBlob } from "@auracare/ui";
import { useAuth } from "@/lib/auth";
import { ArrowLeft } from "lucide-react";

/**
 * Shared shell for authenticated member pages: guards the session, supplies
 * the ambient blob layer, and renders a consistent back-link + page heading.
 */
export function DashboardPage({
  title,
  emphasis,
  description,
  actions,
  children,
  headingOnly = false,
}: {
  title: string;
  emphasis?: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  headingOnly?: boolean;
}) {
  const router = useRouter();
  const { user, loading } = useAuth();

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  return (
    <div className="relative overflow-hidden">
      <AuraBlob className="-left-40 -top-32 size-[28rem] bg-lavender opacity-40" />
      <AuraBlob className="-right-32 top-24 size-[24rem] bg-sky opacity-40" />

      <div className="aura-section relative py-10 sm:py-12">
        {!headingOnly && (
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Dashboard
          </Link>
        )}

        <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
              {title}
              {emphasis ? (
                <>
                  {" "}
                  <em className="text-aura italic">{emphasis}</em>
                </>
              ) : null}
            </h1>
            {description && (
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>

        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
