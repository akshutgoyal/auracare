"use client";

import { useQuery } from "@tanstack/react-query";
import { Badge, Card, Skeleton } from "@auracare/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Award, Heart, Info, Sparkles } from "lucide-react";

const REASON_COPY: Record<string, string> = {
  kindness_badge: "Awarded for consistently supportive replies.",
  constructive_contribution: "Awarded for suggestions that respect the author's support preference.",
  community_appreciation: "Awarded when peers mark a contribution as helpful.",
  participation_milestone: "Awarded for steady, kind presence over time — never for usage volume.",
};

export default function PointsPage() {
  const { token } = useAuth();
  const badges = useQuery({
    queryKey: ["admin-badges"],
    queryFn: () => api.pointsBadges(token!),
    enabled: Boolean(token),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">AuraPoints</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Badge catalogue and reward rules. Points recognise kindness — never disclosure or usage.
        </p>
      </div>

      <Card className="!bg-lavender-soft">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-semibold text-foreground">Reward policy (enforced by design)</p>
            <ul className="mt-2 space-y-1 text-xs leading-relaxed text-muted-foreground">
              <li>· No points for personal disclosure, journaling or check-in volume.</li>
              <li>· No points for time spent on the platform or daily streaks.</li>
              <li>· Badge awarding is driven by community appreciation and constructive contribution.</li>
            </ul>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {badges.isLoading &&
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40" />)}

        {badges.data?.data.map((b) => (
          <Card key={b.id}>
            <div className="flex items-start justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-lavender-soft text-accent-foreground">
                {b.reason === "kindness_badge" ? (
                  <Heart className="h-5 w-5" />
                ) : b.reason === "community_appreciation" ? (
                  <Sparkles className="h-5 w-5" />
                ) : (
                  <Award className="h-5 w-5" />
                )}
              </span>
              <Badge tone="neutral">threshold {b.threshold}</Badge>
            </div>
            <h2 className="mt-4 text-sm font-semibold text-foreground">{b.name}</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{b.description}</p>
            <p className="mt-3 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
              {REASON_COPY[b.reason] ?? "Awarded for positive participation."}
            </p>
          </Card>
        ))}

        {badges.data?.data.length === 0 && (
          <Card className="col-span-full text-center">
            <p className="text-sm text-muted-foreground">No badges configured.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
