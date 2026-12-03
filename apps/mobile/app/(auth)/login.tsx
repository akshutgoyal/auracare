import * as React from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, useRouter } from "expo-router";
import { Button, Field, Input } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors, spacing, typography } from "@/theme";

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit() {
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't sign you in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>
            Your AuraCare account works here and on the website.
          </Text>
        </View>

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
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
        </Field>

        <Field label="Password" required>
          <Input
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
          />
        </Field>

        <Link href="/(auth)/forgot-password" style={styles.link}>
          Forgot your password?
        </Link>

        <Button
          label="Sign in"
          onPress={onSubmit}
          loading={loading}
          disabled={!email || !password}
        />
        <Button label="Back" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.lavenderFaint },
  content: { padding: spacing.xl, gap: spacing.lg, paddingTop: spacing.xxxl },
  title: { ...typography.display, color: colors.plum },
  subtitle: { ...typography.body, color: colors.muted, marginTop: spacing.xs },
  errorBox: {
    borderRadius: 14,
    backgroundColor: "rgba(194,91,107,0.08)",
    borderWidth: 1,
    borderColor: "rgba(194,91,107,0.2)",
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 13 },
  link: { color: colors.lavenderDeep, fontSize: 13, fontWeight: "600", alignSelf: "flex-end" },
});
