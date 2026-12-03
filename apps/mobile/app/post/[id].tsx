import * as React from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, Field, Input, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import {
  REPORT_CATEGORIES,
  SUPPORT_PREFERENCE_HINT,
  SUPPORT_PREFERENCE_LABEL,
  colors,
  radius,
  spacing,
  typography,
} from "@/theme";

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [comment, setComment] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [showReport, setShowReport] = React.useState(false);
  const [authorId, setAuthorId] = React.useState<string | null>(null);

  const post = useQuery({ queryKey: ["post", id], queryFn: () => api.post(id!), enabled: Boolean(id) });
  const comments = useQuery({
    queryKey: ["comments", id],
    queryFn: () => api.comments(id!),
    enabled: Boolean(id),
  });

  const appreciate = useMutation({
    mutationFn: () => api.appreciate(id!),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["post", id] }),
  });

  const addComment = useMutation({
    mutationFn: () => api.addComment(id!, comment.trim()),
    onSuccess: () => {
      setComment("");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["comments", id] });
      void queryClient.invalidateQueries({ queryKey: ["post", id] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Couldn't post that reply"),
  });

  const block = useMutation({
    mutationFn: () => api.blockUser(authorId!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      Alert.alert("Blocked", "You will no longer see this member's content. You can unblock them from your profile.");
    },
    onError: (err) =>
      Alert.alert("Couldn't block", err instanceof ApiError ? err.message : "Please try again."),
  });

  const report = useMutation({
    mutationFn: (category: string) =>
      api.report({
        targetType: "post",
        targetId: id!,
        category,
        reason: "Reported from the mobile app for moderator review.",
      }),
    onSuccess: () => {
      setShowReport(false);
      Alert.alert(
        "Report sent",
        "Our moderation team will review this. If someone is in immediate danger, please contact local emergency services.",
      );
    },
    onError: (err) => {
      setShowReport(false);
      Alert.alert("Couldn't send report", err instanceof ApiError ? err.message : "Please try again.");
    },
  });

  const p = post.data?.data;

  React.useEffect(() => {
    if (p?.authorId) setAuthorId(p.authorId);
  }, [p?.authorId]);

  if (post.isLoading || !p) {
    return (
      <View style={styles.loading}>
        <Skeleton height={120} />
        <Skeleton height={60} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: spacing.sm }}>
          <View style={styles.metaRow}>
            <Text style={styles.community}>{p.communityName}</Text>
            <Text style={styles.date}>
              {new Date(p.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
            </Text>
          </View>

          <Text style={styles.title}>{p.title}</Text>
          <Text style={styles.body}>{p.body}</Text>
          <Text style={styles.author}>Shared by {p.authorName}</Text>

          <View style={styles.supportBox}>
            <Text style={styles.supportLabel}>{SUPPORT_PREFERENCE_LABEL[p.supportPreference]}</Text>
            <Text style={styles.supportHint}>{SUPPORT_PREFERENCE_HINT[p.supportPreference]}</Text>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={() => appreciate.mutate()}
              style={styles.actionButton}
              accessibilityRole="button"
              accessibilityLabel={p.hasLiked ? "Remove appreciation" : "Appreciate this post"}
            >
              <Ionicons
                name={p.hasLiked ? "heart" : "heart-outline"}
                size={19}
                color={p.hasLiked ? colors.lavenderDeep : colors.muted}
              />
              <Text style={[styles.actionText, p.hasLiked && { color: colors.lavenderDeep }]}>
                {p.likeCount}
              </Text>
            </Pressable>

            <Pressable onPress={() => setShowReport((v) => !v)} style={styles.actionButton} accessibilityRole="button">
              <Ionicons name="flag-outline" size={18} color={colors.muted} />
              <Text style={styles.actionText}>Report</Text>
            </Pressable>

            {authorId ? (
              <Pressable
                onPress={() =>
                  Alert.alert(
                    "Block this member?",
                    "Their posts and replies will be hidden from you. Blocking is always available and cannot be used against you.",
                    [
                      { text: "Cancel", style: "cancel" },
                      { text: "Block", style: "destructive", onPress: () => block.mutate() },
                    ],
                  )
                }
                style={styles.actionButton}
                accessibilityRole="button"
              >
                <Ionicons name="person-remove-outline" size={18} color={colors.muted} />
                <Text style={styles.actionText}>Block</Text>
              </Pressable>
            ) : null}
          </View>

          {showReport ? (
            <View style={styles.reportBox}>
              <Text style={styles.reportTitle}>What&apos;s wrong?</Text>
              {REPORT_CATEGORIES.map((r) => (
                <Pressable
                  key={r.value}
                  onPress={() => report.mutate(r.value)}
                  style={styles.reportOption}
                  accessibilityRole="button"
                >
                  <Text style={styles.reportOptionText}>{r.label}</Text>
                  <Ionicons name="chevron-forward" size={14} color={colors.muted} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </Card>

        <Text style={styles.sectionTitle}>Replies ({comments.data?.data.length ?? 0})</Text>

        {comments.data?.data.map((c) => (
          <Card key={c.id} style={{ gap: 4 }}>
            <View style={styles.metaRow}>
              <Text style={styles.commentAuthor}>{c.authorName}</Text>
              <Text style={styles.date}>
                {new Date(c.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
              </Text>
            </View>
            <Text style={styles.commentBody}>{c.body}</Text>
          </Card>
        ))}

        {comments.data?.data.length === 0 ? (
          <Text style={styles.noComments}>No replies yet. You could be the first to respond kindly.</Text>
        ) : null}

        <Card style={{ gap: spacing.sm }}>
          <Field label="Add a reply" hint="Respect the support preference above.">
            <Input
              value={comment}
              onChangeText={setComment}
              placeholder="Write something kind and specific…"
              multiline
              style={{ minHeight: 84, textAlignVertical: "top", paddingTop: spacing.md }}
              maxLength={2000}
            />
          </Field>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button
            label="Post reply"
            onPress={() => addComment.mutate()}
            loading={addComment.isPending}
            disabled={!comment.trim()}
          />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.lavenderFaint },
  loading: { flex: 1, padding: spacing.lg, gap: spacing.md, backgroundColor: colors.lavenderFaint },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  community: { ...typography.tiny, color: colors.lavenderDeep, fontWeight: "700" },
  date: { ...typography.tiny, color: colors.muted },
  title: { ...typography.h2, color: colors.plum },
  body: { ...typography.body, color: colors.ink, lineHeight: 23 },
  author: { ...typography.tiny, color: colors.muted },
  supportBox: {
    backgroundColor: colors.lavenderSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.xs,
    gap: 2,
  },
  supportLabel: { ...typography.small, color: colors.lavenderDeep, fontWeight: "700" },
  supportHint: { ...typography.tiny, color: colors.muted, lineHeight: 16 },
  actions: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.xs },
  actionButton: { flexDirection: "row", alignItems: "center", gap: 5 },
  actionText: { ...typography.tiny, color: colors.muted, fontWeight: "600" },
  reportBox: {
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.lavenderBorder,
    paddingTop: spacing.sm,
    gap: 2,
  },
  reportTitle: { ...typography.tiny, color: colors.plum, fontWeight: "700", marginBottom: 4 },
  reportOption: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8 },
  reportOptionText: { ...typography.small, color: colors.ink },
  sectionTitle: { ...typography.h3, color: colors.plum, marginTop: spacing.sm },
  commentAuthor: { ...typography.small, color: colors.plum, fontWeight: "600" },
  commentBody: { ...typography.small, color: colors.ink, lineHeight: 21 },
  noComments: { ...typography.small, color: colors.muted, textAlign: "center", paddingVertical: spacing.lg },
  error: { color: colors.danger, fontSize: 12 },
});
