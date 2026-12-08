import { Resend } from "resend";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Email delivery.
 *
 * Resend over HTTPS, because the deployment target blocks outbound SMTP: Render
 * Free blocks ports 25/465/587 outright, so an SMTP transport would fail there
 * regardless of credentials.
 *
 * When no API key is configured nothing is sent and the message is logged
 * instead. That is deliberate — a mailer that reports success while silently
 * dropping the message would hide a broken verification flow, and members would
 * wait for an email that never arrives.
 */

let client: Resend | null = null;

function resend(): Resend {
  if (!client) client = new Resend(env.RESEND_API_KEY);
  return client;
}

export function isEmailConfigured(): boolean {
  if (env.DISABLE_EMAIL_DELIVERY) return false;
  return Boolean(env.RESEND_API_KEY);
}

/**
 * Sending address.
 *
 * Defaults to Resend's shared test sender, which only delivers to the address
 * that owns the Resend account — every other recipient gets a 403. Anything
 * member-facing needs EMAIL_FROM on a verified domain.
 */
function fromAddress(): string {
  return env.EMAIL_FROM ?? env.SMTP_FROM;
}

/**
 * Public origin for links inside emails.
 *
 * Normalised because `WEB_ORIGIN` is also used as a CORS allowlist entry, where
 * a trailing slash is tolerated (browsers never send one, and the allowlist
 * strips it). Links do not tolerate it: `https://aura-care.xyz/` + `/verify-email`
 * yields `//verify-email`, which some hosts 404 and which looks like a phishing
 * URL to members and spam filters.
 *
 * This also means a stale `WEB_ORIGIN` is not a cosmetic problem — it silently
 * redirects every verification, reset and guardian-consent link to the wrong
 * deployment.
 */
function webOrigin(): string {
  return env.WEB_ORIGIN.trim().replace(/\/+$/, "");
}

async function deliver(message: MailMessage): Promise<void> {
  if (!isEmailConfigured()) {
    logger.info({ to: message.to, subject: message.subject }, `[mail:dev] ${message.text}`);
    return;
  }

  const { error } = await resend().emails.send({
    from: fromAddress(),
    to: message.to,
    subject: message.subject,
    text: message.text,
    ...(message.html ? { html: message.html } : {}),
  });

  if (error) {
    // Surfaced to the caller: a caller that ignores this must not report the
    // action as completed.
    logger.error({ err: error, to: message.to, subject: message.subject }, "[mail] delivery failed");
    throw new Error(`Email delivery failed: ${error.message}`);
  }

  logger.info({ to: message.to, subject: message.subject }, "[mail] sent");
}

/** Minimal shared shell: inline styles, because email clients ignore most CSS. */
function layout(body: string): string {
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f7f5fb">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:32px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#2b2543">
        ${body}
      </table>
      <p style="max-width:560px;margin:20px auto 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:18px;color:#8b86a0;text-align:center">
        AuraCare — you deserve to be heard.<br>
        Not an emergency service. If you are in immediate danger, contact your local emergency number.
      </p>
    </td></tr>
  </table>
  </body></html>`;
}

function button(href: string, label: string): string {
  return `<a href="${href}" style="display:inline-block;background:#8264c8;color:#ffffff;text-decoration:none;padding:14px 26px;border-radius:999px;font-weight:600;font-size:15px">${label}</a>`;
}

function heading(text: string): string {
  return `<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${text}</h1>`;
}

function para(text: string): string {
  return `<p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#4b4560">${text}</p>`;
}

export const mailer = {
  /**
   * The configured sending address.
   *
   * Exposed so a failed delivery can log which sender was attempted — the shared
   * onboarding@resend.dev sender accepts only the Resend account owner and 403s
   * everyone else, which is otherwise indistinguishable from an outage.
   */
  senderAddress(): string {
    return fromAddress();
  },

  async sendEmailVerification(to: string, token: string, displayName: string) {
    const link = `${webOrigin()}/verify-email?token=${encodeURIComponent(token)}`;
    await deliver({
      to,
      subject: "Confirm your AuraCare email",
      text: `Hi ${displayName},\n\nWelcome to AuraCare. Confirm your email address to activate your account:\n${link}\n\nThis link expires in 24 hours. If you didn't create an AuraCare account, you can ignore this message.\n\nYou deserve to be heard.\n— AuraCare`,
      html: layout(
        heading(`Welcome, ${displayName}`) +
          para("Confirm your email address to finish setting up your account.") +
          `<p style="margin:0 0 24px">${button(link, "Confirm my email")}</p>` +
          para(
            "This link expires in 24 hours. If you didn't create an AuraCare account, you can ignore this message.",
          ),
      ),
    });
  },

  async sendPasswordReset(to: string, token: string, displayName: string) {
    const link = `${webOrigin()}/reset-password?token=${encodeURIComponent(token)}`;
    await deliver({
      to,
      subject: "Reset your AuraCare password",
      text: `Hi ${displayName},\n\nWe received a request to reset your password:\n${link}\n\nThis link expires in 60 minutes and can only be used once. If this wasn't you, no action is needed — your password is unchanged.\n\n— AuraCare`,
      html: layout(
        heading("Reset your password") +
          para(`Hi ${displayName}, we received a request to reset your AuraCare password.`) +
          `<p style="margin:0 0 24px">${button(link, "Choose a new password")}</p>` +
          para(
            "This link expires in 60 minutes and can only be used once. If this wasn't you, no action is needed — your password is unchanged.",
          ),
      ),
    });
  },

  async sendGuardianConsent(to: string, displayName: string, token: string) {
    const link = `${webOrigin()}/guardian-consent?token=${encodeURIComponent(token)}`;
    await deliver({
      to,
      subject: `Guardian consent for ${displayName}'s AuraCare account`,
      text: `Hello,\n\n${displayName} has asked to join AuraCare, a peer-support platform for young people.\n\nWe ask guardians to review and approve accounts for members under 18. AuraCare provides moderated, age-restricted communities and private reflection tools. There is no open messaging: a member can only talk to a credential-verified specialist, inside a booked session, and our safeguarding team can read those conversations.\n\nReview and provide consent:\n${link}\n\nOnce you have consented, we will email you a separate link that lets you see which specialist sessions have been booked. You will not be able to read the conversations or the journal.\n\nIf you have questions, please use our website contact form.\n\n— AuraCare`,
      html: layout(
        heading("Guardian consent needed") +
          para(
            `${displayName} has asked to join AuraCare, a peer-support platform for young people.`,
          ) +
          para(
            "We ask guardians to review and approve accounts for members under 18. AuraCare provides moderated, age-restricted communities and private reflection tools. There is no open messaging: a member can only talk to a credential-verified specialist, inside a booked session, and our safeguarding team can read those conversations.",
          ) +
          `<p style="margin:0 0 24px">${button(link, "Review and give consent")}</p>` +
          para(
            "Once you have consented, we will email you a separate link that lets you see which specialist sessions have been booked. You will not be able to read the conversations or the journal.",
          ) +
          para("If you have questions, please use our website contact form."),
      ),
    });
  },

  /**
   * Recurring, read-only session visibility for a guardian.
   *
   * States the boundary in the email itself, not only on the page behind the link:
   * a guardian should know before clicking that this does not let them read
   * messages or journals.
   */
  async sendGuardianAccess(to: string, displayName: string, token: string) {
    const link = `${webOrigin()}/guardian?token=${encodeURIComponent(token)}`;
    await deliver({
      to,
      subject: `Session updates for ${displayName}`,
      text: `Hello,\n\nThis link lets you see which specialist sessions ${displayName} has booked, and whether they went ahead.\n\n${link}\n\nIt does not let you read messages between ${displayName} and their specialist, and it does not show their private journal. Those boundaries are deliberate: young people talk more honestly when a conversation with a clinician stays theirs. If you are worried about something, please contact us through the website and our safeguarding team will act on it.\n\nThe link is valid for 90 days.\n\n— AuraCare`,
      html: layout(
        heading("Session updates") +
          para(
            `This link lets you see which specialist sessions ${displayName} has booked, and whether they went ahead.`,
          ) +
          `<p style="margin:0 0 24px">${button(link, "View sessions")}</p>` +
          para(
            `It does not let you read messages between ${displayName} and their specialist, and it does not show their private journal. Those boundaries are deliberate: young people talk more honestly when a conversation with a clinician stays theirs.`,
          ) +
          para(
            "If you are worried about something, please contact us through the website and our safeguarding team will act on it.",
          ) +
          para("The link is valid for 90 days."),
      ),
    });
  },

  async sendSafeguardingAlert(to: string, reportId: string, category: string) {
    await deliver({
      to,
      subject: `[Safeguarding] Report ${reportId} requires review`,
      text: `A ${category} report has been escalated and requires immediate moderator review in the admin panel.\n\nReport ID: ${reportId}`,
      html: layout(
        heading("A report needs review") +
          para(
            `A <strong>${category}</strong> report has been escalated and requires immediate moderator review.`,
          ) +
          para(`Report ID: <code>${reportId}</code>`) +
          para("Open the moderation queue in the admin panel to review it."),
      ),
    });
  },
};
