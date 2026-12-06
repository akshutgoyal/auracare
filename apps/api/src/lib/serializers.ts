import type { PublicUser, Role, AccountStatus, AgeBand } from "@auracare/shared-types";

interface UserWithProfile {
  id: string;
  email: string;
  role: string;
  accountStatus: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  profile: {
    displayName: string;
    ageBand: string;
    avatarUrl: string | null;
    isMinor: boolean;
    guardianConsentGivenAt: Date | null;
  } | null;
}

/**
 * The only shape a user object may take when leaving the API.
 *
 * Deliberately excludes password hashes, tokens, guardian email addresses and
 * date of birth. `guardianPending` is a boolean derived from the minor flag and
 * the consent timestamp, so it reveals only that an approval is outstanding —
 * never who the guardian is.
 */
export function toPublicUser(user: UserWithProfile): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.profile?.displayName ?? "AuraCare member",
    role: user.role as Role,
    accountStatus: user.accountStatus as AccountStatus,
    emailVerified: Boolean(user.emailVerifiedAt),
    ageBand: (user.profile?.ageBand ?? "adult") as AgeBand,
    avatarUrl: user.profile?.avatarUrl ?? null,
    /*
     * Exposed so the UI can explain a blocked action instead of showing a
     * generic failure. It reveals only that a consent step is outstanding — not
     * the guardian's address, which stays server-side.
     */
    guardianPending:
      Boolean(user.profile?.isMinor) && !user.profile?.guardianConsentGivenAt,
    createdAt: user.createdAt.toISOString(),
  };
}
