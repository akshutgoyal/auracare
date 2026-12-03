import * as React from "react";
import { cn } from "./utils";

/**
 * Key metric tile for dashboards. `value` is the only required prop — pass a
 * string so callers decide how to render an absent value (e.g. "—") rather
 * than the component inventing a number.
 */
export function StatCard({
  label,
  value,
  hint,
  icon,
  trend,
  tone = "default",
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  trend?: { value: string; direction: "up" | "down" | "flat" };
  tone?: "default" | "accent" | "sky" | "warning";
  className?: string;
}) {
  const iconTones = {
    default: "bg-lavender-soft text-accent-foreground",
    accent: "bg-accent text-accent-foreground",
    sky: "bg-sky-soft text-sky-strong",
    warning: "bg-secondary text-secondary-foreground",
  };

  const trendTones = {
    up: "bg-sky-soft text-sky-strong",
    down: "bg-destructive/10 text-destructive",
    flat: "bg-muted text-muted-foreground",
  };

  return (
    <div className={cn("aura-kpi", className)}>
      <div className="flex items-start justify-between gap-3">
        {icon ? (
          <span
            className={cn(
              "flex size-10 items-center justify-center rounded-xl",
              iconTones[tone],
            )}
          >
            {icon}
          </span>
        ) : (
          <span className="aura-label-sm">{label}</span>
        )}
        {trend ? (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-semibold",
              trendTones[trend.direction],
            )}
          >
            {trend.value}
          </span>
        ) : null}
      </div>

      <p className="mt-3 font-display text-2xl font-semibold tracking-tight text-foreground">
        {value}
      </p>
      {icon ? <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</p> : null}
      {hint ? <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** Card that hosts a chart, keeping title and legend alignment consistent. */
export function ChartCard({
  title,
  description,
  action,
  children,
  height = 260,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  height?: number;
  className?: string;
}) {
  return (
    <div className={cn("aura-card", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
          {description ? (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="mt-5 w-full" style={{ height }}>
        {children}
      </div>
    </div>
  );
}

/**
 * Response-shaped table. Callers pass the header cells and row cells, so the
 * component stays generic while every table in the product looks identical.
 */
export function DataTable({
  head,
  children,
  empty,
  className,
}: {
  head: React.ReactNode[];
  children: React.ReactNode;
  empty?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("aura-table-wrap", className)}>
      <div className="overflow-x-auto">
        <table className="aura-table">
          <thead>
            <tr>
              {head.map((cell, index) => (
                <th key={index} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
      {empty}
    </div>
  );
}

/** Table row with a hover affordance and optional click target. */
export function TableRow({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={className} {...props}>
      {children}
    </tr>
  );
}

/** Segmented filter control used above tables. */
export function FilterTabs<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-card p-1 shadow-card",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-200",
              active
                ? "bg-lavender-soft text-accent-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
            {option.count !== undefined ? (
              <span className="ml-1.5 tabular-nums opacity-60">{option.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Horizontal progress meter, used for participation and survey aggregates. */
export function Meter({
  label,
  value,
  max,
  caption,
}: {
  label: string;
  value: number;
  max: number;
  caption?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate text-sm font-medium text-foreground">{label}</span>
        <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
          {value}
          {caption ? <span className="ml-1.5 opacity-70">{caption}</span> : null}
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-aura-primary" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
