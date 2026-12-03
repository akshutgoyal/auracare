import * as React from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, SectionTitle, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors, radius, spacing, typography } from "@/theme";

const AGE_BAND_LABEL: Record<string, string> = {
  under_13: "Under 13",
  teen_13_15: "13–15",
  teen_16_17: "16–17",
  adult: "Adult",
};

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api.profile() });
  const points = useQuery({ queryKey: ["points"], queryFn: () => api.points() });
  const membership = useQuery({ queryKey: ["membership"], queryFn: () => api.membership() });
  const notifications = useQuery({ queryKey: ["notifications"], queryFn: () => api.notifications() });
  const appointments = useQuery({ queryKey: ["appointments"], queryFn: () => api.appointments() });
  const specialists = useQuery({ queryKey: ["specialists"], queryFn: () => api.specialists() });

  const p = profile.data?.data;
  const pts = points.data?.data;
  const mem = membership.data?.data;
  const isPlus = mem?.tier === "plus";

  function confirmSignOut() {
    Alert.alert("Sign out?", "You can sign back in anytime — your account is the same on the website.", [
      { text: "Stay", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/(auth)/welcome");
        },
      },
    ]);
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user?.displayName?.slice(0, 1).toUpperCase() ?? "A"}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name}>{p?.displayName ?? user?.displayName}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
            <Badge label={isPlus ? "AuraPlus" : "Free"} tone={isPlus ? "lavender" : "neutral"} />
            <Badge label={AGE_BAND_LABEL[p?.ageBand ?? user?.ageBand ?? "adult"] ?? "Adult"} tone="neutral" />
          </View>
        </View>
      </Card>

      <Card>
        <View style={styles.pointsHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pointsValue}>{pts?.balance ?? 0}</Text>
            <Text style={styles.pointsLabel}>AuraPoints · earned for kindness</Text>
          </View>
          <Ionicons name="sparkles" size={26} color={colors.lavender} />
        </View>

        {pts?.badges.length ? (
          <View style={styles.badgeWrap}>
            {pts.badges.map((b) => (
              <Badge key={b.id} label={b.name} tone="lavender" />
            ))}
          </View>
        ) : (
          <Text style={styles.muted}>Badges appear when you contribute kindly.</Text>
        )}

        {pts?.policy ? <Text style={styles.policy}>{pts.policy.note}</Text> : null}
      </Card>

      <Card>
        <SectionTitle
          title="Membership"
          subtitle={isPlus ? "AuraPlus is active on your account." : "All essential safety features are free."}
        />
        <Text style={styles.priceNote}>{mem?.pricingLabel ?? "Pricing to be announced"}</Text>
        <View style={styles.featureList}>
          {mem?.features.slice(0, 5).map((f) => (
            <Text key={f.key} style={styles.feature}>
              · {f.label}
            </Text>
          ))}
        </View>
      </Card>

      <Card>
        <SectionTitle title="Specialist support" subtitle="Professional sessions open after verification." />
        <Text style={styles.muted}>{specialists.data?.data.bookingNotice}</Text>
        {specialists.data?.data.items.slice(0, 3).map((s) => (
          <View key={s.id} style={styles.specialistRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.specialistName}>{s.displayName}</Text>
              <Text style={styles.specialistHeadline}>{s.headline}</Text>
            </View>
            {s.isDemo ? <Badge label="Demo" tone="warning" /> : <Badge label="Verified" tone="success" />}
          </View>
        ))}
        {specialists.data?.data.items.length === 0 ? (
          <Text style={styles.muted}>No specialist profiles published yet.</Text>
        ) : null}
      </Card>

      <Card>
        <SectionTitle title="Your appointments" />
        {appointments.isLoading ? (
          <Skeleton height={40} />
        ) : appointments.data?.data.length ? (
          appointments.data.data.map((a) => (
            <View key={a.id} style={styles.specialistRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.specialistName}>{a.specialistName}</Text>
                <Text style={styles.specialistHeadline}>
                  {new Date(a.startsAt).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
              <Badge label={a.status.replace(/_/g, " ")} tone="neutral" />
            </View>
          ))
        ) : (
          <Text style={styles.muted}>No appointments booked.</Text>
        )}
      </Card>

      <Card>
        <SectionTitle title="Notifications" />
        {notifications.isLoading ? (
          <Skeleton height={40} />
        ) : notifications.data?.data.items.length ? (
          notifications.data.data.items.slice(0, 5).map((n) => (
            <View key={n.id} style={styles.notification}>
              <Text style={styles.notificationTitle}>{n.title}</Text>
              <Text style={styles.notificationBody}>{n.body}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.muted}>Nothing new.</Text>
        )}
      </Card>

      <Card style={{ backgroundColor: colors.lilac }}>
        <SectionTitle title="Safety & privacy" />
        <Text style={styles.muted}>
          Private journals are encrypted and readable only by you. Blocking and reporting are free on
          every plan. AuraCare is not an emergency service and does not diagnose conditions.
        </Text>
        <Text style={styles.muted}>
          If you or someone else is in immediate danger, please contact your local emergency number.
        </Text>
      </Card>

      <Button label="Sign out" variant="secondary" onPress={confirmSignOut} />
      <Text style={styles.version}>AuraCare 1.0.0 · Android</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.lavenderFaint },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  profileCard: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.lavenderDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.white, fontSize: 22, fontWeight: "700" },
  name: { ...typography.h2, color: colors.plum },
  email: { ...typography.tiny, color: colors.muted },
  pointsHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  pointsValue: { ...typography.display, color: colors.plum },
  pointsLabel: { ...typography.small, color: colors.muted },
  badgeWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: spacing.md },
  policy: { ...typography.tiny, color: colors.muted, lineHeight: 16, marginTop: spacing.md },
  muted: { ...typography.small, color: colors.muted, lineHeight: 20, marginTop: spacing.xs },
  priceNote: { ...typography.tiny, color: colors.muted, marginTop: spacing.xs },
  featureList: { marginTop: spacing.sm, gap: 3 },
  feature: { ...typography.small, color: colors.ink },
  specialistRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: spacing.md,
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.lavenderBorder,
  },
  specialistName: { ...typography.small, color: colors.plum, fontWeight: "600" },
  specialistHeadline: { ...typography.tiny, color: colors.muted },
  notification: { paddingTop: spacing.md, marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.lavenderBorder },
  notificationTitle: { ...typography.small, color: colors.plum, fontWeight: "600" },
  notificationBody: { ...typography.tiny, color: colors.muted, lineHeight: 17, marginTop: 2 },
  version: { ...typography.tiny, color: colors.muted, textAlign: "center" },
});
