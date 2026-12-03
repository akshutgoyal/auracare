import * as React from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Field, Input, SectionTitle, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { SUPPORT_PREFERENCES, colors, radius, spacing, typography } from "@/theme";

export default function CheckInScreen() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [mood, setMood] = React.useState<number | null>(null);
  const [energy, setEnergy] = React.useState<number | null>(null);
  const [reflection, setReflection] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  const today = useQuery({ queryKey: ["checkin-today"], queryFn: () => api.checkInToday() });
  const history = useQuery({ queryKey: ["checkins"], queryFn: () => api.checkIns() });
  const trend = useQuery({ queryKey: ["checkin-trend"], queryFn: () => api.checkInTrend() });

  const create = useMutation({
    mutationFn: () =>
      api.createCheckIn({
        kind: "daily",
        moodScore: mood!,
        ...(energy ? { energyScore: energy } : {}),
        ...(reflection.trim() ? { reflection: reflection.trim() } : {}),
      }),
    onSuccess: () => {
      setDone(true);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["checkin-today"] });
      void queryClient.invalidateQueries({ queryKey: ["checkins"] });
      void queryClient.invalidateQueries({ queryKey: ["checkin-trend"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Couldn't save your check-in"),
  });

  const completedToday = done || today.data?.data.dailyCompleted;
  const points = trend.data?.data.points ?? [];
  const maxMood = 5;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.intro}>
          <Text style={styles.title}>AuraCheck</Text>
          <Text style={styles.subtitle}>
            A private reflection. Not a score, not a diagnosis — just your own record.
          </Text>
        </View>

        {completedToday ? (
          <Card style={styles.doneCard}>
            <Text style={styles.doneTitle}>You&apos;ve checked in today</Text>
            <Text style={styles.doneBody}>
              Nothing to maintain here. This is a place to notice how you are, not a streak.
            </Text>
          </Card>
        ) : (
          <Card style={styles.formCard}>
            <SectionTitle title="How are you feeling?" subtitle="1 is very low, 5 is very good." />
            <View style={styles.scaleRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  onPress={() => setMood(n)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: mood === n }}
                  accessibilityLabel={`Mood ${n} of 5`}
                  style={[styles.scale, mood === n && styles.scaleActive]}
                >
                  <Text style={[styles.scaleText, mood === n && styles.scaleTextActive]}>{n}</Text>
                </Pressable>
              ))}
            </View>

            <View style={{ height: spacing.md }} />
            <SectionTitle title="Energy today" subtitle="Optional." />
            <View style={styles.scaleRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  onPress={() => setEnergy(n)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: energy === n }}
                  accessibilityLabel={`Energy ${n} of 5`}
                  style={[styles.scale, energy === n && styles.scaleActive]}
                >
                  <Text style={[styles.scaleText, energy === n && styles.scaleTextActive]}>{n}</Text>
                </Pressable>
              ))}
            </View>

            <View style={{ height: spacing.md }} />
            <Field label="Anything you want to note?" hint="Private. Encrypted at rest.">
              <Input
                value={reflection}
                onChangeText={setReflection}
                placeholder="One sentence is enough."
                multiline
                style={{ minHeight: 90, textAlignVertical: "top", paddingTop: spacing.md }}
                maxLength={2000}
              />
            </Field>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Button
              label="Save check-in"
              onPress={() => create.mutate()}
              loading={create.isPending}
              disabled={!mood}
            />
          </Card>
        )}

        <Card>
          <SectionTitle title="Your reflection trend" subtitle="Self-reported values from the last 30 days." />
          {trend.isLoading ? (
            <Skeleton height={80} />
          ) : points.length > 1 ? (
            <View style={styles.chart}>
              {points.slice(-14).map((p, i) => (
                <View key={`${p.date}-${i}`} style={styles.barColumn}>
                  <View
                    style={[
                      styles.bar,
                      { height: Math.max(4, ((p.mood ?? 0) / maxMood) * 72) },
                    ]}
                  />
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.muted}>Your chart appears after a few check-ins.</Text>
          )}
          <Text style={styles.disclaimer}>{trend.data?.data.disclaimer}</Text>
        </Card>

        <Card>
          <SectionTitle title="Recent check-ins" />
          {history.isLoading ? (
            <Skeleton height={60} />
          ) : history.data?.data.items.length ? (
            <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
              {history.data.data.items.slice(0, 6).map((c) => (
                <View key={c.id} style={styles.historyRow}>
                  <Badge label={`Mood ${c.moodScore}`} tone="lavender" />
                  <Text style={styles.historyDate}>
                    {new Date(c.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </Text>
                  {c.reflection ? (
                    <Text style={styles.historyReflection} numberOfLines={1}>
                      {c.reflection}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.muted}>No check-ins yet.</Text>
          )}
        </Card>

        <Button
          label="Open private journal"
          variant="secondary"
          onPress={() => router.push("/(tabs)/journal")}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.lavenderFaint },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  intro: { gap: 4, paddingTop: spacing.sm },
  title: { ...typography.h1, color: colors.plum },
  subtitle: { ...typography.small, color: colors.muted, lineHeight: 20 },
  formCard: { gap: spacing.md },
  scaleRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  scale: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  scaleActive: { backgroundColor: colors.lavenderDeep, borderColor: colors.lavenderDeep },
  scaleText: { fontSize: 15, fontWeight: "600", color: colors.ink },
  scaleTextActive: { color: colors.white },
  doneCard: { gap: spacing.xs },
  doneTitle: { ...typography.h3, color: colors.plum },
  doneBody: { ...typography.small, color: colors.muted, lineHeight: 20 },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 5,
    height: 80,
    marginTop: spacing.md,
  },
  barColumn: { flex: 1, justifyContent: "flex-end" },
  bar: { width: "100%", borderRadius: 4, backgroundColor: colors.lavender },
  muted: { ...typography.small, color: colors.muted, marginTop: spacing.sm },
  disclaimer: { ...typography.tiny, color: colors.muted, lineHeight: 16, marginTop: spacing.md },
  historyRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  historyDate: { ...typography.tiny, color: colors.muted, width: 52 },
  historyReflection: { ...typography.tiny, color: colors.ink, flex: 1 },
  error: { color: colors.danger, fontSize: 12 },
});
