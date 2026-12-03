import * as React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Field, Input } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { colors, spacing, typography } from "@/theme";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit() {
    setError(null);
    setLoading(true);
    try {
      await api.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Reset your password</Text>
      <Text style={styles.subtitle}>
        Enter the email on your account. We&apos;ll send a reset link that expires in 60 minutes.
      </Text>

      {sent ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>
            If that email is registered, a reset link is on its way. You can complete the reset on
            the AuraCare website.
          </Text>
        </View>
      ) : (
        <>
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
          <Field label="Email" required>
            <Input
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </Field>
          <Button label="Send reset link" onPress={onSubmit} loading={loading} disabled={!email} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.lg, paddingTop: spacing.xxxl },
  title: { ...typography.h1, color: colors.plum },
  subtitle: { ...typography.small, color: colors.muted, lineHeight: 20 },
  successBox: {
    borderRadius: 16,
    backgroundColor: "rgba(76,154,122,0.08)",
    borderWidth: 1,
    borderColor: "rgba(76,154,122,0.2)",
    padding: spacing.lg,
  },
  successText: { color: colors.ink, fontSize: 14, lineHeight: 21 },
  errorBox: {
    borderRadius: 14,
    backgroundColor: "rgba(194,91,107,0.08)",
    borderWidth: 1,
    borderColor: "rgba(194,91,107,0.2)",
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 13 },
});
