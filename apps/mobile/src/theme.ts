import { Platform } from "react-native";

/**
 * AuraCare mobile design tokens.
 * Mirrors the web palette so the brand reads identically across products.
 */
export const colors = {
  lavender: "#8B7BD8",
  lavenderDeep: "#6B5BBF",
  lavenderSoft: "#EDE9FB",
  lavenderFaint: "#F7F5FE",
  lavenderBorder: "#E1DAF9",
  lilac: "#F6F3FD",
  plum: "#2E2640",
  ink: "#3A3350",
  muted: "#6E6786",
  white: "#FFFFFF",
  success: "#4C9A7A",
  warning: "#D89B4A",
  danger: "#C25B6B",
  overlay: "rgba(46, 38, 64, 0.35)",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
};

export const shadow = Platform.select({
  ios: {
    shadowColor: "#463878",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
  },
  android: { elevation: 3 },
  default: {},
}) as object;

export const typography = {
  display: { fontSize: 30, fontWeight: "700" as const, letterSpacing: -0.6 },
  h1: { fontSize: 24, fontWeight: "700" as const, letterSpacing: -0.4 },
  h2: { fontSize: 19, fontWeight: "600" as const },
  h3: { fontSize: 16, fontWeight: "600" as const },
  body: { fontSize: 15, lineHeight: 23 },
  small: { fontSize: 13, lineHeight: 19 },
  tiny: { fontSize: 11 },
};

export const SUPPORT_PREFERENCES = [
  {
    value: "listen" as const,
    label: "I just want someone to listen",
    hint: "Replies should hold space, not fix.",
  },
  {
    value: "suggestions" as const,
    label: "I would appreciate practical suggestions",
    hint: "Specific, gentle ideas are welcome.",
  },
  {
    value: "resources" as const,
    label: "I am looking for useful resources",
    hint: "Share what genuinely helped you.",
  },
];

export const SUPPORT_PREFERENCE_LABEL: Record<string, string> = {
  listen: "I just want someone to listen",
  suggestions: "I would appreciate practical suggestions",
  resources: "I am looking for useful resources",
};

export const SUPPORT_PREFERENCE_HINT: Record<string, string> = {
  listen: "This person would like to be heard. Please avoid advice unless they ask.",
  suggestions: "This person is open to practical ideas. Please be gentle and specific.",
  resources: "This person would value useful resources. Share what genuinely helped you.",
};

export const REPORT_CATEGORIES = [
  { value: "harassment", label: "Harassment or bullying" },
  { value: "hate_speech", label: "Hate speech" },
  { value: "self_harm_concern", label: "Someone may be at risk" },
  { value: "spam", label: "Spam or promotion" },
  { value: "misinformation", label: "Misleading information" },
  { value: "privacy_violation", label: "Privacy violation" },
  { value: "other", label: "Something else" },
] as const;
