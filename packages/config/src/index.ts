export { auracarePreset, fontClassNames } from "./tailwind-preset";

export const API_ROUTES = {
  auth: {
    register: "/api/auth/register",
    login: "/api/auth/login",
    logout: "/api/auth/logout",
    refresh: "/api/auth/refresh",
    me: "/api/auth/me",
    forgotPassword: "/api/auth/forgot-password",
    resetPassword: "/api/auth/reset-password",
    verifyEmail: "/api/auth/verify-email",
    resendVerification: "/api/auth/resend-verification",
  },
  users: {
    profile: "/api/users/me/profile",
    updateProfile: "/api/users/me/profile",
    consents: "/api/users/me/consents",
    deleteAccount: "/api/users/me",
    notificationPrefs: "/api/users/me/notification-preferences",
    blocks: "/api/users/me/blocks",
    dashboard: "/api/users/me/dashboard",
  },
  communities: "/api/communities",
  posts: "/api/posts",
  comments: "/api/comments",
  reports: "/api/reports",
  moderation: "/api/moderation",
  checkins: "/api/checkins",
  journals: "/api/journals",
  points: "/api/points",
  memberships: "/api/memberships",
  specialists: "/api/specialists",
  appointments: "/api/appointments",
  workshops: "/api/workshops",
  notifications: "/api/notifications",
  surveys: "/api/surveys",
  admin: "/api/admin",
  content: "/api/content",
} as const;

export const PUBLIC_NAV = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/explore", label: "Explore AuraCare" },
  { href: "/auraplus", label: "AuraPlus" },
  { href: "/specialists", label: "Specialist Support" },
  { href: "/safety", label: "Safety & Privacy" },
  { href: "/contact", label: "Contact" },
] as const;

export const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: "LayoutDashboard" },
  { href: "/admin/users", label: "Users", icon: "Users" },
  { href: "/admin/communities", label: "AuraCircles", icon: "MessagesSquare" },
  { href: "/admin/moderation", label: "Moderation", icon: "ShieldAlert" },
  { href: "/admin/specialists", label: "Specialists", icon: "Stethoscope" },
  { href: "/admin/appointments", label: "Appointments", icon: "CalendarClock" },
  { href: "/admin/memberships", label: "AuraPlus", icon: "Sparkles" },
  { href: "/admin/surveys", label: "Survey Analytics", icon: "BarChart3" },
  { href: "/admin/points", label: "AuraPoints", icon: "Award" },
  { href: "/admin/content", label: "Website Content", icon: "FileText" },
  { href: "/admin/notifications", label: "Notifications", icon: "Bell" },
] as const;
