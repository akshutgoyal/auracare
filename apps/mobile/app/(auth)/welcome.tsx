import * as React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card } from "@/components/ui";
import { colors, radius, spacing, typography } from "@/theme";

const POINTS = [
  {
    title: "Communities that fit",
    body: "Topic-based peer support, moderated, and separated by age so you're never in the wrong room.",
  },
  {
    title: "Say how you want to be supported",
    body: "Before you post, choose whether you want someone to listen, practical suggestions, or resources.",
  },
  {
    title: "A journal only you can read",
    body: "Encrypted at rest. Not visible to moderators, administrators or anyone else.",
  },
];

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <View style={styles.mark}>
            <Text style={styles.markText}>A</Text>
          </View>
          <View>
            <Text style={styles.brand}>AuraCare</Text>
            <Text style={styles.tagline}>You deserve to be heard.</Text>
          </View>
        </View>

        <Text style={styles.headline}>Somewhere quiet,{"\n"}where someone listens.</Text>
        <Text style={styles.sub}>
          Peer support, private reflection and thoughtful professional care — at whatever pace you
          arrive with.
        </Text>

        <View style={styles.points}>
          {POINTS.map((point) => (
            <Card key={point.title} style={styles.pointCard}>
              <Text style={styles.pointTitle}>{point.title}</Text>
              <Text style={styles.pointBody}>{point.body}</Text>
            </Card>
          ))}
        </View>

        <View style={styles.actions}>
          <Button label="Create an account" onPress={() => router.push("/(auth)/register")} />
          <Button
            label="I already have an account"
            variant="secondary"
            onPress={() => router.push("/(auth)/login")}
          />
        </View>

        <Text style={styles.disclaimer}>
          AuraCare is not an emergency service and does not provide medical diagnosis. If you are in
          immediate danger, contact local emergency services.
        </Text>
        <Text style={styles.age}>AuraCare is for people aged 13 and over.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.lavenderFaint },
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.xl },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingTop: spacing.md },
  mark: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.lavenderDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  markText: { color: colors.white, fontSize: 20, fontWeight: "700" },
  brand: { ...typography.h2, color: colors.plum },
  tagline: { ...typography.tiny, color: colors.muted },
  headline: { ...typography.display, color: colors.plum, marginTop: spacing.md },
  sub: { ...typography.body, color: colors.ink, opacity: 0.8, lineHeight: 24 },
  points: { gap: spacing.md },
  pointCard: { padding: spacing.lg },
  pointTitle: { ...typography.h3, color: colors.plum },
  pointBody: { ...typography.small, color: colors.muted, marginTop: spacing.xs, lineHeight: 20 },
  actions: { gap: spacing.md, marginTop: spacing.sm },
  disclaimer: { ...typography.tiny, color: colors.muted, lineHeight: 17, textAlign: "center" },
  age: { ...typography.tiny, color: colors.muted, textAlign: "center" },
});
