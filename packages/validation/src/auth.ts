import { z } from "zod";
import { AGE_BANDS, REPORT_CATEGORIES, SUPPORT_PREFERENCES } from "@auracare/shared-types";

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password is too long")
  .regex(/[a-z]/, "Password must include a lowercase letter")
  .regex(/[A-Z]/, "Password must include an uppercase letter")
  .regex(/[0-9]/, "Password must include a number");

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);

export const registerSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    displayName: z
      .string()
      .trim()
      .min(2, "Display name must be at least 2 characters")
      .max(40, "Display name must be 40 characters or fewer")
      .regex(/^[\p{L}\p{N} _.-]+$/u, "Display name contains unsupported characters"),
    dateOfBirth: z.string().date("Enter a valid date"),
    acceptedTerms: z.literal(true, { errorMap: () => ({ message: "You must accept the terms" }) }),
    acceptedPrivacy: z.literal(true, {
      errorMap: () => ({ message: "You must accept the privacy policy" }),
    }),
    guardianEmail: emailSchema.optional(),
    isGuardianConsent: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    const birth = new Date(value.dateOfBirth);
    const now = new Date();
    const age = (now.getTime() - birth.getTime()) / (365.2425 * 24 * 60 * 60 * 1000);
    if (age < 0) {
      ctx.addIssue({ code: "custom", path: ["dateOfBirth"], message: "Date of birth cannot be in the future" });
    }
    if (age < 13) {
      ctx.addIssue({
        code: "custom",
        path: ["dateOfBirth"],
        message: "AuraCare does not currently offer accounts to children under 13",
      });
    }
    if (age < 18 && !value.guardianEmail) {
      ctx.addIssue({
        code: "custom",
        path: ["guardianEmail"],
        message: "A guardian email is required for members under 18",
      });
    }
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(128),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20).optional(),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: z.string().min(20),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({ token: z.string().min(20) });

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  bio: z.string().trim().max(280, "Bio must be 280 characters or fewer").optional(),
  pronouns: z.string().trim().max(30).optional(),
  interests: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
});

export const consentSchema = z.object({
  kind: z.enum(["terms", "privacy", "guardian", "safeguarding"]),
  granted: z.boolean(),
  documentVersion: z.string().min(1).max(20),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1),
  reason: z.string().trim().max(500).optional(),
});

export const ageBandSchema = z.enum(AGE_BANDS);

export const supportPreferenceSchema = z.enum(SUPPORT_PREFERENCES);

export const reportCategorySchema = z.enum(REPORT_CATEGORIES);
