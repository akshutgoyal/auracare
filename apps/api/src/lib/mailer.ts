import { env } from "../config/env.js";
import { logger } from "./logger.js";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Development mailer. When SMTP is not configured, messages are logged instead
 * of silently discarded so developers can complete verification/reset flows.
 *
 * Production wiring: set SMTP_HOST/PORT/USER/PASSWORD and replace deliver()
 * with your provider's SDK or nodemailer transport.
 */
async function deliver(message: MailMessage): Promise<void> {
  if (!env.SMTP_HOST) {
    logger.info(
      { to: message.to, subject: message.subject },
      `[mail:dev] ${message.text}`,
    );
    return;
  }
  // A real transport belongs here. We deliberately do not pretend to send mail
  // without configured credentials.
  logger.warn(
    { to: message.to, subject: message.subject },
    "[mail] SMTP is configured but no transport is wired in this build. Configure a provider before enabling email delivery.",
  );
}

export const mailer = {
  async sendEmailVerification(to: string, token: string, displayName: string) {
    const link = `${env.WEB_ORIGIN}/verify-email?token=${encodeURIComponent(token)}`;
    await deliver({
      to,
      subject: "Confirm your AuraCare email",
      text: `Hi ${displayName},\n\nWelcome to AuraCare. Confirm your email address to activate your account:\n${link}\n\nThis link expires in 24 hours. If you didn't create an AuraCare account, you can ignore this message.\n\nYou deserve to be heard.\n— AuraCare`,
    });
  },

  async sendPasswordReset(to: string, token: string, displayName: string) {
    const link = `${env.WEB_ORIGIN}/reset-password?token=${encodeURIComponent(token)}`;
    await deliver({
      to,
      subject: "Reset your AuraCare password",
      text: `Hi ${displayName},\n\nWe received a request to reset your password:\n${link}\n\nThis link expires in 60 minutes and can only be used once. If this wasn't you, no action is needed — your password is unchanged.\n\n— AuraCare`,
    });
  },

  async sendGuardianConsent(to: string, displayName: string, token: string) {
    const link = `${env.WEB_ORIGIN}/guardian-consent?token=${encodeURIComponent(token)}`;
    await deliver({
      to,
      subject: `Guardian consent for ${displayName}'s AuraCare account`,
      text: `Hello,\n\n${displayName} has asked to join AuraCare, a peer-support platform for young people.\n\nWe ask guardians to review and approve accounts for members under 18. AuraCare provides moderated, age-restricted communities, private reflection tools, and no direct messaging between members.\n\nReview and provide consent:\n${link}\n\nIf you have questions, please use our website contact form.\n\n— AuraCare`,
    });
  },

  async sendSafeguardingAlert(to: string, reportId: string, category: string) {
    await deliver({
      to,
      subject: `[Safeguarding] Report ${reportId} requires review`,
      text: `A ${category} report has been escalated and requires immediate moderator review in the admin panel.\n\nReport ID: ${reportId}`,
    });
  },
};
