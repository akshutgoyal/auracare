import * as React from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, EmptyState, Field, Input, SectionTitle, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { colors, radius, spacing, typography } from "@/theme";

export default function JournalScreen() {
  const queryClient = useQueryClient();
  const [writing, setWriting] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [mood, setMood] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const journals = useQuery({ queryKey: ["journals"], queryFn: () => api.journals() });

  const create = useMutation({
    mutationFn: () =>
      api.createJournal({
        ...(title.trim() ? { title: title.trim() } : {}),
        body: body.trim(),
        ...(mood ? { mood } : {}),
      }),
    onSuccess: () => {
      setTitle("");
      setBody("");
      setMood(null);
      setWriting(false);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["journals"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Couldn't save that entry"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteJournal(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["journals"] }),
  });

  function confirmDelete(id: string) {
    Alert.alert(
      "Delete this entry?",
      "It will be removed immediately and permanently erased by our retention process.",
      [
        { text: "Keep it", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => remove.mutate(id) },
      ],
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <FlatList
        data={journals.data?.data.items ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: spacing.lg }}>
            <View style={styles.intro}>
              <View style={styles.privateRow}>
                <Ionicons name="lock-closed" size={14} color={colors.lavenderDeep} />
                <Text style={styles.privateText}>Encrypted · only you can read this</Text>
              </View>
              <Text style={styles.title}>Journal</Text>
              <Text style={styles.subtitle}>
                Not visible to moderators, administrators, or anyone else. Never used for
                engagement or advertising.
              </Text>
            </View>

            {writing ? (
              <Card style={{ gap: spacing.md }}>
                <Field label="Title (optional)">
                  <Input value={title} onChangeText={setTitle} placeholder="A name for today" maxLength={120} />
                </Field>
                <Field label="Entry" required>
                  <Input
                    value={body}
                    onChangeText={setBody}
                    placeholder="What's on your mind?"
                    multiline
                    style={{ minHeight: 140, textAlignVertical: "top", paddingTop: spacing.md }}
                    maxLength={10000}
                  />
                </Field>
                <View style={{ gap: spacing.xs }}>
                  <Text style={styles.label}>Mood (optional)</Text>
                  <View style={styles.moodRow}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Pressable
                        key={n}
                        onPress={() => setMood(n)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: mood === n }}
                        style={[styles.moodChip, mood === n && styles.moodChipActive]}
                      >
                        <Text style={[styles.moodText, mood === n && styles.moodTextActive]}>{n}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <View style={styles.formActions}>
                  <Button
                    label="Save"
                    onPress={() => create.mutate()}
                    loading={create.isPending}
                    disabled={body.trim().length === 0}
                    style={{ flex: 1 }}
                  />
                  <Button label="Cancel" variant="ghost" onPress={() => setWriting(false)} />
                </View>
              </Card>
            ) : (
              <Button label="Write an entry" onPress={() => setWriting(true)} />
            )}

            <SectionTitle title="History" />
            {journals.isLoading ? <Skeleton height={90} /> : null}
          </View>
        }
        ListEmptyComponent={
          journals.isLoading ? (
            <View />
          ) : (
            <EmptyState
              title="Nothing written yet"
              description="Your journal is entirely private. Start whenever you want to."
            />
          )
        }
        renderItem={({ item }) => (
          <Card style={styles.entryCard}>
            <View style={styles.entryHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.entryTitle}>{item.title ?? "Untitled entry"}</Text>
                <Text style={styles.entryDate}>
                  {new Date(item.createdAt).toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </Text>
              </View>
              {item.mood ? <Badge label={`Mood ${item.mood}`} tone="neutral" /> : null}
            </View>
            <Text style={styles.entryBody} numberOfLines={5}>
              {item.body}
            </Text>
            <Pressable
              onPress={() => confirmDelete(item.id)}
              style={styles.deleteRow}
              accessibilityRole="button"
            >
              <Ionicons name="trash-outline" size={14} color={colors.danger} />
              <Text style={styles.deleteText}>Delete entry</Text>
            </Pressable>
          </Card>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.lavenderFaint },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  intro: { gap: 4 },
  privateRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  privateText: { ...typography.tiny, color: colors.lavenderDeep, fontWeight: "600" },
  title: { ...typography.h1, color: colors.plum },
  subtitle: { ...typography.small, color: colors.muted, lineHeight: 20 },
  label: { ...typography.tiny, color: colors.plum, fontWeight: "600" },
  moodRow: { flexDirection: "row", gap: spacing.sm },
  moodChip: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  moodChipActive: { backgroundColor: colors.lavenderDeep, borderColor: colors.lavenderDeep },
  moodText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  moodTextActive: { color: colors.white },
  formActions: { flexDirection: "row", gap: spacing.sm, alignItems: "center" },
  entryCard: { gap: spacing.sm },
  entryHead: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  entryTitle: { ...typography.h3, color: colors.plum },
  entryDate: { ...typography.tiny, color: colors.muted, marginTop: 1 },
  entryBody: { ...typography.small, color: colors.ink, lineHeight: 21, opacity: 0.85 },
  deleteRow: { flexDirection: "row", alignItems: "center", gap: 5, paddingTop: spacing.xs },
  deleteText: { ...typography.tiny, color: colors.danger, fontWeight: "600" },
  error: { color: colors.danger, fontSize: 12 },
});
