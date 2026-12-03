import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string | Date, opts?: Intl.DateTimeFormatOptions) {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...opts,
  }).format(date);
}

export function formatDateTime(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function relativeTime(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  const diff = Date.now() - date.getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(date);
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export const SUPPORT_PREFERENCE_LABEL: Record<string, string> = {
  listen: "I just want someone to listen",
  suggestions: "I would appreciate practical suggestions",
  resources: "I am looking for useful resources",
};

export const SUPPORT_PREFERENCE_SHORT: Record<string, string> = {
  listen: "Listening",
  suggestions: "Suggestions",
  resources: "Resources",
};

export const SUPPORT_PREFERENCE_HINT: Record<string, string> = {
  listen: "This person would like to be heard. Please avoid advice unless they ask.",
  suggestions: "This person is open to practical ideas. Please be gentle and specific.",
  resources: "This person would value useful resources. Share what genuinely helped you.",
};

export const AGE_BAND_LABEL: Record<string, string> = {
  under_13: "Under 13",
  teen_13_15: "13–15",
  teen_16_17: "16–17",
  adult: "Adult",
};

export const REPORT_CATEGORY_LABEL: Record<string, string> = {
  harassment: "Harassment or bullying",
  hate_speech: "Hate speech",
  self_harm_concern: "Someone may be at risk",
  spam: "Spam or promotion",
  misinformation: "Misleading information",
  privacy_violation: "Privacy violation",
  other: "Something else",
};

export const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  under_review: "In review",
  resolved: "Resolved",
  escalated: "Escalated",
  dismissed: "Dismissed",
  active: "Active",
  restricted: "Restricted",
  suspended: "Suspended",
  deactivated: "Deactivated",
  demo: "Demonstration",
  verified: "Verified",
  rejected: "Rejected",
  requested: "Requested",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled_by_user: "Cancelled by member",
  cancelled_by_specialist: "Cancelled by specialist",
  no_show: "No show",
  trialing: "Trialing",
  past_due: "Past due",
  canceled: "Cancelled",
  expired: "Expired",
  free: "Free",
  plus: "Plus",
  draft: "Draft",
  published: "Published",
  archived: "Archived",
  new: "New",
  in_progress: "In progress",
  closed: "Closed",
};
