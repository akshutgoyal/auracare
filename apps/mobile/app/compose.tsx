import * as React from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { Button, Card, Field, Input, SectionTitle } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { SUPPORT_PREFERENCES, colors, radius, spacing, typography } from "@/theme";

export default function ComposeScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ communityId?: string }>();
  const [communityId, setCommunityId] = React.useState<string | null>(params.communityId ?? null);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [support, setSupport] = React.useState<(typeof SUPPORT_PREFERENCES)[number]["value"] | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);

  const communities = useQuery({ queryKey: ["communities"], queryFn: () => api.communities() });
  const joined = (communities.data?.data ?? []).filter((c) => c.isMember);

  const create = useMutation({
    mutationFn: () =>
      api.createPost({
        communityId: communityId!,
        title: title.trim(),
        body: body.trim(),
        supportPreference: support!,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      router.back();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Couldn't publish that post"),
  });

  const canPublish =
    Boolean(communityId) && title.trim().length >= 3 && body.trim().length >= 10 && Boolean(support);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: spacing.md }}>
          <SectionTitle title="Where are you sharing?" subtitle="You can post in circles you've joined." />
          {joined.length === 0 ? (
            <Text style={styles.muted}>
              You haven&apos;t joined a circle yet. Join one from the Circles tab first.
            </Text>
          ) : (
            <View style={{ gap: spacing.sm }}>
              {joined.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setCommunityId(c.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: communityId === c.id }}
                  style={[styles.option, communityId === c.id && styles.optionActive]}
                >
                  <Text style={[styles.optionText, communityId === c.id && styles.optionTextActive]}>
                    {c.name}
                  </Text>
                  {communityId === c.id ? (
                    <Ionicons name="checkmark-circle" size={18} color={colors.lavenderDeep} />
                  ) : null}
                </Pressable>
              ))}
            </View>
          )}
        </Card>

        <Card style={{ gap: spacing.md }}>
          <Field label="Title" required>
            <Input value={title} onChangeText={setTitle} placeholder="A short, honest headline" maxLength={120} />
          </Field>
          <Field label="What's on your mind?" required>
            <Input
              value={body}
              onChangeText={setBody}
              placeholder="You don't need to make it neat. Just start."
              multiline
              style={{ minHeight: 150, textAlignVertical: "top", paddingTop: spacing.md }}
              maxLength={5000}
            />
          </Field>
        </Card>

        <Card style={{ gap: spacing.sm }}>
          <SectionTitle
            title="What kind of support do you want?"
            subtitle="Required. Everyone who replies will see your choice."
          />
          {SUPPORT_PREFERENCES.map((option) => (
            <Pressable
              key={option.value}
              onPress={() => setSupport(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: support === option.value }}
              style={[styles.supportOption, support === option.value && styles.supportOptionActive]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.supportLabel, support === option.value && styles.supportLabelActive]}>
                  {option.label}
                </Text>
                <Text style={styles.supportHint}>{option.hint}</Text>
              </View>
              {support === option.value ? (
                <Ionicons name="checkmark-circle" size={20} color={colors.lavenderDeep} />
              ) : null}
            </Pressable>
          ))}
        </Card>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button
          label="Publish"
          onPress={() => create.mutate()}
          loading={create.isPending}
          disabled={!canPublish}
        />
        <Text style={styles.footnote}>
          Please don&apos;t include identifying details about yourself or others. Moderators review
          reports, and you can report or block at any time.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.lavenderFaint },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  muted: { ...typography.small, color: colors.muted, lineHeight: 20 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    backgroundColor: colors.white,
  },
  optionActive: { borderColor: colors.lavender, backgroundColor: colors.lavenderSoft },
  optionText: { ...typography.small, color: colors.ink, fontWeight: "600" },
  optionTextActive: { color: colors.plum },
  supportOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    backgroundColor: colors.white,
  },
  supportOptionActive: { borderColor: colors.lavender, backgroundColor: colors.lavenderSoft },
  supportLabel: { ...typography.small, color: colors.ink, fontWeight: "600" },
  supportLabelActive: { color: colors.plum },
  supportHint: { ...typography.tiny, color: colors.muted, lineHeight: 16 },
  error: { color: colors.danger, fontSize: 12 },
  footnote: { ...typography.tiny, color: colors.muted, textAlign: "center", lineHeight: 17, paddingHorizontal: spacing.md },
});
