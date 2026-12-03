import * as React from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, SectionTitle, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors, radius, spacing, typography } from "@/theme";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomeScreen() {
  const { user } = useAuth();
  const router = useRouter();

  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: () => api.dashboard() });
  const feed = useQuery({ queryKey: ["feed"], queryFn: () => api.feed() });

  const data = dashboard.data?.data;
  const isPlus = data?.membership.tier === "plus";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={dashboard.isRefetching}
            onRefresh={() => {
              void dashboard.refetch();
              void feed.refetch();
            }}
            tintColor={colors.lavenderDeep}
          />
        }
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{greeting()}</Text>
            <Text style={styles.name}>{user?.displayName?.split(" ")[0] ?? "there"}</Text>
          </View>
          <Pressable
            style={styles.bell}
            onPress={() => router.push("/(tabs)/profile")}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={20} color={colors.plum} />
            {data?.unreadNotifications ? (
              <View style={styles.bellDot}>
                <Text style={styles.bellDotText}>{data.unreadNotifications}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        <Card style={styles.heroCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroEyebrow}>AuraCheck</Text>
            <Text style={styles.heroTitle}>
              {data?.auraCheck.checkedInToday ? "You checked in today." : "How are you, really?"}
            </Text>
            <Text style={styles.heroBody}>
              {data?.auraCheck.checkedInToday
                ? "No streaks to keep. Come back when it's useful."
                : "A quiet two-minute reflection. Just for you."}
            </Text>
          </View>
          <Ionicons name="sunny" size={40} color="rgba(255,255,255,0.55)" />
        </Card>

        <View style={styles.actionRow}>
          <Button
            label="Check in"
            onPress={() => router.push("/(tabs)/checkin")}
            style={{ flex: 1 }}
          />
          <Button
            label="Journal"
            variant="secondary"
            onPress={() => router.push("/(tabs)/journal")}
            style={{ flex: 1 }}
          />
        </View>

        <View style={styles.statRow}>
          <Card style={styles.statCard}>
            <Ionicons name="sparkles-outline" size={18} color={colors.lavenderDeep} />
            <Text style={styles.statValue}>{data?.auraPoints ?? 0}</Text>
            <Text style={styles.statLabel}>AuraPoints</Text>
          </Card>
          <Card style={styles.statCard}>
            <Ionicons name="people-outline" size={18} color={colors.lavenderDeep} />
            <Text style={styles.statValue}>{data?.circlesJoined ?? 0}</Text>
            <Text style={styles.statLabel}>Circles joined</Text>
          </Card>
          <Card style={styles.statCard}>
            <Ionicons name="calendar-outline" size={18} color={colors.lavenderDeep} />
            <Text style={styles.statValue}>{data?.appointments.upcomingCount ?? 0}</Text>
            <Text style={styles.statLabel}>Sessions</Text>
          </Card>
        </View>

        <Card style={styles.membershipCard}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.membershipTitle}>{isPlus ? "AuraCare Plus" : "AuraCare Free"}</Text>
              <Text style={styles.membershipBody}>
                {isPlus
                  ? "Workshops, guided activities and specialist access included."
                  : "All essential safety features are included, always."}
              </Text>
            </View>
            <Badge label={isPlus ? "Plus" : "Free"} tone={isPlus ? "lavender" : "neutral"} />
          </View>
          <Text style={styles.priceNote}>{data?.membership.pricingLabel ?? "Pricing to be announced"}</Text>
        </Card>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <SectionTitle title="Recent in your circles" />
            <Pressable onPress={() => router.push("/feed")} accessibilityRole="button">
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          {feed.isLoading ? (
            <View style={{ gap: spacing.md }}>
              <Skeleton height={90} />
              <Skeleton height={90} />
            </View>
          ) : feed.data?.data.items.length ? (
            <View style={{ gap: spacing.md }}>
              {feed.data.data.items.slice(0, 4).map((post) => (
                <Pressable key={post.id} onPress={() => router.push(`/post/${post.id}`)}>
                  <Card style={styles.postCard}>
                    <View style={styles.postMeta}>
                      <Text style={styles.postCommunity}>{post.communityName}</Text>
                      <Badge label={post.supportPreference} tone="neutral" />
                    </View>
                    <Text style={styles.postTitle} numberOfLines={2}>
                      {post.title}
                    </Text>
                    <Text style={styles.postBody} numberOfLines={2}>
                      {post.body}
                    </Text>
                    <View style={styles.postFooter}>
                      <Text style={styles.postCount}>{post.commentCount} replies</Text>
                      <Text style={styles.postCount}>{post.likeCount} appreciations</Text>
                    </View>
                  </Card>
                </Pressable>
              ))}
            </View>
          ) : (
            <Card>
              <Text style={styles.emptyTitle}>Your feed is quiet</Text>
              <Text style={styles.emptyBody}>Join a circle to see what people are sharing.</Text>
              <Button
                label="Browse circles"
                variant="secondary"
                onPress={() => router.push("/(tabs)/circles")}
                style={{ marginTop: spacing.md }}
              />
            </Card>
          )}
        </View>

        <Text style={styles.disclaimer}>
          AuraCare is peer support, not emergency or clinical care. If you are in immediate danger,
          contact local emergency services.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.lavenderFaint },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.lg },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingTop: spacing.sm },
  greeting: { ...typography.tiny, color: colors.muted, textTransform: "uppercase", letterSpacing: 0.8 },
  name: { ...typography.h1, color: colors.plum },
  bell: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
  },
  bellDot: {
    position: "absolute",
    top: 6,
    right: 6,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  bellDotText: { color: colors.white, fontSize: 9, fontWeight: "700" },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.lavenderDeep,
    borderColor: colors.lavenderDeep,
  },
  heroEyebrow: { ...typography.tiny, color: "rgba(255,255,255,0.65)", textTransform: "uppercase", letterSpacing: 1 },
  heroTitle: { ...typography.h2, color: colors.white, marginTop: 4 },
  heroBody: { ...typography.small, color: "rgba(255,255,255,0.8)", marginTop: 4, lineHeight: 19 },
  actionRow: { flexDirection: "row", gap: spacing.md },
  statRow: { flexDirection: "row", gap: spacing.md },
  statCard: { flex: 1, padding: spacing.md, alignItems: "flex-start", gap: 4 },
  statValue: { ...typography.h2, color: colors.plum, marginTop: 4 },
  statLabel: { ...typography.tiny, color: colors.muted },
  membershipCard: { gap: spacing.sm },
  membershipTitle: { ...typography.h3, color: colors.plum },
  membershipBody: { ...typography.small, color: colors.muted, lineHeight: 19 },
  priceNote: { ...typography.tiny, color: colors.muted },
  section: { gap: spacing.md },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  seeAll: { ...typography.tiny, color: colors.lavenderDeep, fontWeight: "700" },
  postCard: { gap: spacing.xs + 2 },
  postMeta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  postCommunity: { ...typography.tiny, color: colors.lavenderDeep, fontWeight: "600" },
  postTitle: { ...typography.h3, color: colors.plum },
  postBody: { ...typography.small, color: colors.muted, lineHeight: 20 },
  postFooter: { flexDirection: "row", gap: spacing.lg, marginTop: 2 },
  postCount: { ...typography.tiny, color: colors.muted },
  emptyTitle: { ...typography.h3, color: colors.plum },
  emptyBody: { ...typography.small, color: colors.muted, marginTop: 4 },
  disclaimer: { ...typography.tiny, color: colors.muted, textAlign: "center", lineHeight: 17, paddingHorizontal: spacing.md },
});
