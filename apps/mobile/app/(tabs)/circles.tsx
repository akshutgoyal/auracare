import * as React from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { colors, spacing, typography } from "@/theme";

export default function CirclesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = React.useState<string | null>(null);

  const communities = useQuery({ queryKey: ["communities"], queryFn: () => api.communities() });

  const join = useMutation({
    mutationFn: (slug: string) => api.joinCommunity(slug),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["communities"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not join that circle"),
  });

  const leave = useMutation({
    mutationFn: (slug: string) => api.leaveCommunity(slug),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["communities"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not leave that circle"),
  });

  return (
    <View style={styles.container}>
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <FlatList
        data={communities.data?.data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={communities.isRefetching}
            onRefresh={() => void communities.refetch()}
            tintColor={colors.lavenderDeep}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={styles.title}>AuraCircles</Text>
              <Pressable onPress={() => router.push("/feed")} accessibilityRole="button">
                <Text style={styles.feedLink}>Open feed</Text>
              </Pressable>
            </View>
            <Text style={styles.subtitle}>
              You only see spaces that match your age group. Moderated, always.
            </Text>
          </View>
        }
        ListEmptyComponent={
          communities.isLoading ? (
            <View style={{ gap: spacing.md }}>
              <Skeleton height={110} />
              <Skeleton height={110} />
            </View>
          ) : (
            <EmptyState
              title="No circles available"
              description="Circles open for your age group will appear here."
            />
          )
        }
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <View style={styles.cardHead}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardCategory}>{item.category}</Text>
              </View>
              {item.isMember ? <Badge label="Joined" tone="success" /> : null}
            </View>

            <Text style={styles.cardBody}>{item.description}</Text>

            <View style={styles.countRow}>
              <Text style={styles.count}>{item.memberCount} members</Text>
              <Text style={styles.count}>{item.postCount} posts</Text>
            </View>

            <View style={styles.actions}>
              {item.isMember ? (
                <>
                  <Button
                    label="Open feed"
                    onPress={() => router.push("/feed")}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Leave"
                    variant="ghost"
                    onPress={() => leave.mutate(item.slug)}
                    loading={leave.isPending && leave.variables === item.slug}
                  />
                </>
              ) : (
                <Button
                  label="Join circle"
                  onPress={() => join.mutate(item.slug)}
                  loading={join.isPending && join.variables === item.slug}
                  style={{ flex: 1 }}
                />
              )}
            </View>

            {item.guidelines.length > 0 ? (
              <View style={styles.guidelines}>
                <Text style={styles.guidelinesTitle}>Guidelines</Text>
                {item.guidelines.slice(0, 2).map((g) => (
                  <Text key={g} style={styles.guideline}>
                    · {g}
                  </Text>
                ))}
              </View>
            ) : null}
          </Card>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.lavenderFaint },
  list: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  header: { gap: 4, marginBottom: spacing.sm },
  feedLink: { ...typography.tiny, color: colors.lavenderDeep, fontWeight: "700" },
  title: { ...typography.h1, color: colors.plum },
  subtitle: { ...typography.small, color: colors.muted, lineHeight: 20 },
  card: { gap: spacing.sm },
  cardHead: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  cardTitle: { ...typography.h3, color: colors.plum },
  cardCategory: { ...typography.tiny, color: colors.lavenderDeep, fontWeight: "600" },
  cardBody: { ...typography.small, color: colors.muted, lineHeight: 20 },
  countRow: { flexDirection: "row", gap: spacing.lg },
  count: { ...typography.tiny, color: colors.muted },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs, alignItems: "center" },
  guidelines: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.lavenderBorder,
    gap: 2,
  },
  guidelinesTitle: { ...typography.tiny, color: colors.plum, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.6 },
  guideline: { ...typography.tiny, color: colors.muted, lineHeight: 17 },
  errorBox: {
    margin: spacing.lg,
    marginBottom: 0,
    borderRadius: 14,
    backgroundColor: "rgba(194,91,107,0.08)",
    borderWidth: 1,
    borderColor: "rgba(194,91,107,0.2)",
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 13 },
});
