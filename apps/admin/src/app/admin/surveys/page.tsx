"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Button, Card, Skeleton, formatDateTime } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { FileUp, Info, ShieldCheck } from "lucide-react";

const COLORS = ["#8B7BD8", "#AE9AEC", "#CBBEF4", "#6B5BBF", "#E1DAF9", "#54479A"];

function ChartCard({
  title,
  description,
  data,
}: {
  title: string;
  description: string;
  data: { label: string; count: number }[];
}) {
  return (
    <Card>
      <h2 className="font-display text-base font-semibold text-foreground">{title}</h2>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      <div className="mt-4 h-56">
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ left: 4 }}>
              <CartesianGrid stroke="#F1EEFA" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: "#6E6786" }} allowDecimals={false} axisLine={false} tickLine={false} />
              <YAxis
                type="category"
                dataKey="label"
                width={140}
                tick={{ fontSize: 10, fill: "#3A3350" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E1DAF9", fontSize: 12 }} />
              <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                {data.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="flex h-full items-center justify-center text-xs text-muted-foreground">
            No data for this dimension.
          </p>
        )}
      </div>
    </Card>
  );
}

export default function SurveysPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [importResult, setImportResult] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const imports = useQuery({
    queryKey: ["surveys"],
    queryFn: () => api.surveys(token!),
    enabled: Boolean(token),
  });

  React.useEffect(() => {
    if (!selectedId && imports.data?.data.length) {
      setSelectedId(imports.data.data[0]!.importId);
    }
  }, [imports.data, selectedId]);

  const aggregate = useQuery({
    queryKey: ["survey-aggregate", selectedId],
    queryFn: () => api.surveyAggregate(token!, selectedId!),
    enabled: Boolean(token && selectedId),
  });

  const upload = useMutation({
    mutationFn: (file: File) => api.importSurvey(token!, file),
    onSuccess: (res) => {
      setImportResult(
        `Imported ${res.data.rowCount} responses. ${
          res.data.droppedColumns.length > 0
            ? `Dropped identifying columns: ${res.data.droppedColumns.join(", ")}.`
            : "No identifying columns detected."
        }`,
      );
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["surveys"] });
      setSelectedId(res.data.importId);
    },
    onError: (err) => {
      setImportResult(null);
      setError(err instanceof ApiClientError ? err.message : "Import failed");
    },
  });

  const agg = aggregate.data?.data;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">Survey analytics</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Import Google Form responses as CSV. Identifying columns are dropped before storage.
        </p>
      </div>

      <Card>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-foreground">Import responses</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              CSV only, up to 5,000 rows. Email, phone and name columns are discarded automatically.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.mutate(file);
                e.target.value = "";
              }}
            />
            <Button size="sm" loading={upload.isPending} onClick={() => fileRef.current?.click()}>
              <FileUp className="h-4 w-4" />
              Choose CSV
            </Button>
          </div>
        </div>

        {importResult && (
          <div className="mt-4 flex items-start gap-2 rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground/80">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-strong" />
            {importResult}
          </div>
        )}
        {error && (
          <div role="alert" className="mt-4 rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-xs text-destructive">
            {error}
          </div>
        )}
      </Card>

      <div className="grid gap-5 xl:grid-cols-[280px_1fr]">
        <Card className="!p-0">
          <div className="border-b border-border px-4 py-3">
            <h2 className="font-display text-base font-semibold text-foreground">Imports</h2>
          </div>
          <div className="max-h-[500px] divide-y divide-border overflow-y-auto">
            {imports.isLoading && <div className="p-4"><Skeleton className="h-12" /></div>}
            {imports.data?.data.map((i) => (
              <button
                key={i.importId}
                type="button"
                onClick={() => setSelectedId(i.importId)}
                className={`w-full px-4 py-3 text-left transition-colors ${
                  selectedId === i.importId ? "bg-lavender-soft" : "hover:bg-aura-soft/40"
                }`}
              >
                <p className="truncate text-xs font-medium text-foreground">{i.fileName}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {i.respondentCount} responses · {formatDateTime(i.importedAt)}
                </p>
              </button>
            ))}
            {imports.data?.data.length === 0 && (
              <p className="px-4 py-8 text-center text-xs text-muted-foreground">No imports yet.</p>
            )}
          </div>
        </Card>

        <div className="space-y-5">
          {!agg && (
            <Card className="py-16 text-center">
              <Info className="mx-auto h-6 w-6 text-lavender-400" />
              <p className="mt-2 text-sm text-muted-foreground">Import a CSV to see aggregate charts.</p>
            </Card>
          )}

          {agg && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone="lavender">{agg.respondentCount} respondents</Badge>
                <span className="text-xs text-muted-foreground">{agg.fileName}</span>
                <span className="text-xs text-muted-foreground">· aggregated {formatDateTime(agg.importedAt)}</span>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <ChartCard title="Respondent age groups" description="Self-reported age ranges" data={agg.ageGroups} />
                <ChartCard title="Common challenges" description="What respondents struggle with most" data={agg.challenges} />
                <ChartCard title="Peer-support interest" description="Interest in community-based support" data={agg.peerSupportInterest} />
                <ChartCard title="Preferred features" description="Which capabilities matter most" data={agg.preferredFeatures} />
                <ChartCard title="Specialist-session interest" description="Appetite for professional sessions" data={agg.specialistInterest} />
                <ChartCard title="AuraPlus interest" description="Interest in the premium tier" data={agg.plusInterest} />
              </div>

              <Card>
                <h2 className="font-display text-base font-semibold text-foreground">Suggestions</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Free-text suggestions, stored without any identifying information.
                </p>
                {agg.suggestions.length > 0 ? (
                  <ul className="mt-4 space-y-2">
                    {agg.suggestions.map((s, i) => (
                      <li key={i} className="rounded-xl bg-lavender-soft/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground/80">
                        “{s}”
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-xs text-muted-foreground">No suggestions captured in this import.</p>
                )}
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
