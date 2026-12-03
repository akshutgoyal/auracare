import * as React from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { SUPPORT_PREFERENCE_HINT, colors, radius, spacing, typography } from "@/theme";

export default function FeedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ communityId?: string }>();
  const feed = useQuery({
    queryKey: ["feed", params.communityId],
    queryFn: () => api.feed({ communityId: params.communityId }),
  });

  const items = feed.data?.data.items ?? [];
  const activeCircle = items[0]?.communityName;

  return (
    <View style={styles.flex}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefetching}
            onRefresh={() => void feed.refetch()}
            tintColor={colors.lavenderDeep}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>{activeCircle ?? "Your feed"}</Text>
            <Text style={styles.subtitle}>
              {activeCircle
                ? "Only posts from circles you can access."
                : "Posts from the circles you've joined and the wider community."}
            </Text>
          </View>
        }
        ListEmptyComponent={
          feed.isLoading ? (
            <View style={{ gap: spacing.md }}>
              <Skeleton height={110} />
              <Skeleton height={110} />
            </View>
          ) : (
            <EmptyState
              title="Nothing here yet"
              description="When people share in your circles, their posts appear here."
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/post/${item.id}`)}>
            <Card style={styles.card}>
              <View style={styles.metaRow}>
                <Text style={styles.community}>{item.communityName}</Text>
                <Text style={styles.date}>
                  {new Date(item.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </Text>
              </View>

              <Text style={styles.postTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.postBody} numberOfLines={3}>
                {item.body}
              </Text>

              <View style={styles.supportRow}>
                <Badge
                  label={
                    item.supportPreference === "listen"
                      ? "Listening"
                      : item.supportPreference === "suggestions"
                        ? "Suggestions"
                        : "Resources"
                  }
                  tone="lavender"
                />
                <Text style={styles.supportHint} numberOfLines={1}>
                  {SUPPORT_PREFERENCE_HINT[item.supportPreference]}
                </Text>
              </View>

              <View style={styles.footer}>
                <Text style={styles.author}>{item.authorName}</Text>
                <View style={styles.counts}>
                  <Ionicons name="chatbubble-outline" size={13} color={colors.muted} />
                  <Text style={styles.count}>{item.commentCount}</Text>
                  <Ionicons name="heart-outline" size={13} color={colors.muted} style={{ marginLeft: 8 }} />
                  <Text style={styles.count}>{item.likeCount}</Text>
                </View>
              </View>
            </Card>
          </Pressable>
        )}
      />

      <Pressable
        style={styles.fab}
        onPress={() => router.push("/compose")}
        accessibilityRole="button"
        accessibilityLabel="Share something"
      >
        <Ionicons name="add" size={26} color={colors.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.lavenderFaint },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 100 },
  header: { gap: 4, marginBottom: spacing.xs },
  title: { ...typography.h1, color: colors.plum },
  subtitle: { ...typography.small, color: colors.muted, lineHeight: 20 },
  card: { gap: spacing.xs + 2 },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  community: { ...typography.tiny, color: colors.lavenderDeep, fontWeight: "700" },
  date: { ...typography.tiny, color: colors.muted },
  postTitle: { ...typography.h3, color: colors.plum },
  postBody: { ...typography.small, color: colors.muted, lineHeight: 20 },
  supportRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 2 },
  supportHint: { ...typography.tiny, color: colors.muted, flex: 1 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.lavenderBorder,
  },
  author: { ...typography.tiny, color: colors.ink, fontWeight: "600" },
  counts: { flexDirection: "row", alignItems: "center", gap: 4 },
  count: { ...typography.tiny, color: colors.muted },
  fab: {
    position: "absolute",
    right: spacing.lg,
    bottom: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.lavenderDeep,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#463878",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 6,
  },
});
