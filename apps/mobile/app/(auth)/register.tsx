import * as React from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, Pressable } from "react-native";
import { Link, useRouter } from "expo-router";
import { Button, Field, Input } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors, radius, spacing, typography } from "@/theme";

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const [form, setForm] = React.useState({
    displayName: "",
    email: "",
    password: "",
    dateOfBirth: "",
    guardianEmail: "",
    acceptedTerms: false,
    acceptedPrivacy: false,
  });
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(false);

  const isMinor = React.useMemo(() => {
    if (!form.dateOfBirth) return false;
    const dob = new Date(form.dateOfBirth);
    if (Number.isNaN(dob.getTime())) return false;
    const age = (Date.now() - dob.getTime()) / (365.2425 * 24 * 60 * 60 * 1000);
    return age < 18 && age >= 13;
  }, [form.dateOfBirth]);

  async function onSubmit() {
    setError(null);
    setFieldErrors({});
    setLoading(true);
    try {
      await register({
        email: form.email.trim(),
        password: form.password,
        displayName: form.displayName.trim(),
        dateOfBirth: form.dateOfBirth,
        acceptedTerms: form.acceptedTerms,
        acceptedPrivacy: form.acceptedPrivacy,
        ...(isMinor ? { guardianEmail: form.guardianEmail.trim(), isGuardianConsent: true } : {}),
      });
      router.replace("/(tabs)");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (Array.isArray(err.details)) {
          const map: Record<string, string> = {};
          for (const issue of err.details as { field: string; message: string }[]) {
            map[issue.field] = issue.message;
          }
          setFieldErrors(map);
        }
      } else {
        setError("We couldn't create your account.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Take your time — nothing is public by default.</Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Field label="Display name" hint="What other members see. A first name is fine." error={fieldErrors.displayName} required>
          <Input
            value={form.displayName}
            onChangeText={(v) => setForm({ ...form, displayName: v })}
            placeholder="Aria"
            maxLength={40}
          />
        </Field>

        <Field label="Email" error={fieldErrors.email} required>
          <Input
            value={form.email}
            onChangeText={(v) => setForm({ ...form, email: v })}
            placeholder="you@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
        </Field>

        <Field
          label="Password"
          hint="At least 10 characters, with upper and lowercase letters and a number."
          error={fieldErrors.password}
          required
        >
          <Input
            value={form.password}
            onChangeText={(v) => setForm({ ...form, password: v })}
            placeholder="••••••••••"
            secureTextEntry
            autoComplete="new-password"
          />
        </Field>

        <Field
          label="Date of birth"
          hint="Format: YYYY-MM-DD. Used only to place you in an age-appropriate community."
          error={fieldErrors.dateOfBirth}
          required
        >
          <Input
            value={form.dateOfBirth}
            onChangeText={(v) => setForm({ ...form, dateOfBirth: v })}
            placeholder="2004-06-15"
            keyboardType={Platform.OS === "ios" ? "numbers-and-punctuation" : "default"}
          />
        </Field>

        {isMinor ? (
          <View style={styles.guardianBox}>
            <Field
              label="Guardian email"
              hint="Required under 18. We'll email them to confirm consent. There is no direct messaging between members."
              error={fieldErrors.guardianEmail}
              required
            >
              <Input
                value={form.guardianEmail}
                onChangeText={(v) => setForm({ ...form, guardianEmail: v })}
                placeholder="guardian@example.com"
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </Field>
          </View>
        ) : null}

        <Pressable
          style={styles.checkRow}
          onPress={() => setForm({ ...form, acceptedTerms: !form.acceptedTerms })}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: form.acceptedTerms }}
        >
          <View style={[styles.checkbox, form.acceptedTerms && styles.checkboxOn]}>
            {form.acceptedTerms ? <Text style={styles.checkMark}>✓</Text> : null}
          </View>
          <Text style={styles.checkLabel}>
            I agree to the <Link href="/(tabs)/safety" style={styles.inlineLink}>terms of use</Link>.
          </Text>
        </Pressable>

        <Pressable
          style={styles.checkRow}
          onPress={() => setForm({ ...form, acceptedPrivacy: !form.acceptedPrivacy })}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: form.acceptedPrivacy }}
        >
          <View style={[styles.checkbox, form.acceptedPrivacy && styles.checkboxOn]}>
            {form.acceptedPrivacy ? <Text style={styles.checkMark}>✓</Text> : null}
          </View>
          <Text style={styles.checkLabel}>
            I have read the <Link href="/(tabs)/safety" style={styles.inlineLink}>privacy notice</Link>.
          </Text>
        </Pressable>

        <Button
          label="Create account"
          onPress={onSubmit}
          loading={loading}
          disabled={
            !form.displayName ||
            !form.email ||
            !form.password ||
            !form.dateOfBirth ||
            !form.acceptedTerms ||
            !form.acceptedPrivacy ||
            (isMinor && !form.guardianEmail)
          }
        />

        <Text style={styles.footnote}>
          AuraCare is for people aged 13 and over and is not an emergency service.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.lavenderFaint },
  content: { padding: spacing.xl, gap: spacing.lg, paddingTop: spacing.xxl, paddingBottom: spacing.xxxl },
  title: { ...typography.h1, color: colors.plum },
  subtitle: { ...typography.small, color: colors.muted, marginTop: spacing.xs },
  errorBox: {
    borderRadius: 14,
    backgroundColor: "rgba(194,91,107,0.08)",
    borderWidth: 1,
    borderColor: "rgba(194,91,107,0.2)",
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 13 },
  guardianBox: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
  },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.lavenderBorder,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxOn: { backgroundColor: colors.lavenderDeep, borderColor: colors.lavenderDeep },
  checkMark: { color: colors.white, fontSize: 13, fontWeight: "700" },
  checkLabel: { ...typography.small, color: colors.ink, flex: 1, lineHeight: 21 },
  inlineLink: { color: colors.lavenderDeep, fontWeight: "600" },
  footnote: { ...typography.tiny, color: colors.muted, textAlign: "center", lineHeight: 17 },
});
