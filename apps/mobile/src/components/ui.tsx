import * as React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { colors, radius, spacing, typography, shadow } from "@/theme";

export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.screen, style]}>{children}</View>;
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  loading,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(isDisabled), busy: Boolean(loading) }}
      style={({ pressed }) => [
        styles.button,
        variant === "primary" && styles.buttonPrimary,
        variant === "secondary" && styles.buttonSecondary,
        variant === "ghost" && styles.buttonGhost,
        variant === "danger" && styles.buttonDanger,
        isDisabled && styles.buttonDisabled,
        pressed && !isDisabled && styles.buttonPressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" || variant === "danger" ? colors.white : colors.lavenderDeep} />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            variant === "primary" || variant === "danger" ? styles.buttonLabelLight : styles.buttonLabelDark,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  required,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <View style={{ gap: spacing.xs + 2 }}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      {children}
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} style={[styles.input, props.style]} {...props} />;
}

export function Badge({
  label,
  tone = "lavender",
}: {
  label: string;
  tone?: "lavender" | "success" | "warning" | "danger" | "neutral";
}) {
  const bg = {
    lavender: colors.lavenderSoft,
    success: "rgba(76,154,122,0.12)",
    warning: "rgba(216,155,74,0.14)",
    danger: "rgba(194,91,107,0.12)",
    neutral: colors.lilac,
  }[tone];
  const fg = {
    lavender: colors.lavenderDeep,
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
    neutral: colors.muted,
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{description}</Text>
    </View>
  );
}

export function Skeleton({ height = 16 }: { height?: number }) {
  return <View style={{ height, borderRadius: radius.sm, backgroundColor: colors.lavenderSoft }} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.lavenderFaint },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    ...shadow,
  },
  button: {
    height: 50,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  buttonPrimary: { backgroundColor: colors.lavenderDeep },
  buttonSecondary: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
  },
  buttonGhost: { backgroundColor: "transparent" },
  buttonDanger: { backgroundColor: colors.danger },
  buttonDisabled: { opacity: 0.5 },
  buttonPressed: { opacity: 0.88 },
  buttonLabel: { fontSize: 15, fontWeight: "600" },
  buttonLabelLight: { color: colors.white },
  buttonLabelDark: { color: colors.plum },
  label: { fontSize: 13, fontWeight: "600", color: colors.plum },
  hint: { fontSize: 11, color: colors.muted, lineHeight: 16 },
  error: { fontSize: 11, color: colors.danger, fontWeight: "500" },
  input: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    fontSize: 15,
    color: colors.plum,
  },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: "flex-start" },
  badgeText: { fontSize: 11, fontWeight: "600" },
  divider: { height: 1, backgroundColor: colors.lavenderBorder },
  sectionTitle: { ...typography.h2, color: colors.plum },
  sectionSubtitle: { ...typography.small, color: colors.muted },
  empty: {
    padding: spacing.xxl,
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.lavenderBorder,
  },
  emptyTitle: { ...typography.h3, color: colors.plum },
  emptyText: { ...typography.small, color: colors.muted, textAlign: "center" },
});
