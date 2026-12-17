/**
 * Everything the invitation email needs. Stored as JSON in email_outbox.payload. `acceptUrl` carries the invitation token (in
 * the URL fragment): the dispatcher removes it from the payload once the email is sent, and the admin email-outbox view never
 * shows links (safeTemplateData).
 */
export interface MemberInvitationData {
  organisationName: string;
  inviterName: string;
  inviteeEmail: string;
  role: "admin" | "member";
  productNames: string[];
  /** https://<My DocFlow>/invite/accept#token=... */
  acceptUrl: string;
  /** ISO date-time */
  expiresAt: string;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" });
/** Only http(s) links are put in the email (http for local development). */
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : null);

/** Same layout as the payment email: one table, inline styles, no images, a plain-text twin. */
export function renderMemberInvitationEmail(d: MemberInvitationData): { subject: string; html: string; text: string } {
  const subject = `${d.inviterName} invited you to ${d.organisationName} on DocFlow`;
  const url = safeUrl(d.acceptUrl);
  const products = d.productNames.join(", ");
  const role = d.role === "admin" ? "an admin" : "a member";

  const html = `<!doctype html>
<html lang="en"><body style="margin:0;padding:0;background:#f6f6fb;font-family:Arial,Helvetica,sans-serif;color:#271f36;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6fb;padding:24px 12px;"><tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">
    <tr><td style="background:#6a45c9;padding:22px 28px;color:#ffffff;font-size:20px;font-weight:bold;">DocFlow</td></tr>
    <tr><td style="padding:28px 28px 8px;">
      <h1 style="margin:0 0 12px;font-size:22px;">You're invited to ${esc(d.organisationName)}</h1>
      <p style="margin:0;font-size:15px;line-height:1.6;color:#4b4658;">${esc(d.inviterName)} invited you to join <strong>${esc(d.organisationName)}</strong> as ${role}, with access to <strong>${esc(products)}</strong>.</p>
    </td></tr>
    ${
      url
        ? `<tr><td align="center" style="padding:20px 28px 8px;"><a href="${esc(url)}" style="display:inline-block;background:#6a45c9;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 28px;border-radius:999px;">Accept invitation</a></td></tr>`
        : ""
    }
    <tr><td style="padding:16px 28px 28px;font-size:13px;line-height:1.6;color:#6b6a78;">Sign in or create your DocFlow account with <strong>${esc(d.inviteeEmail)}</strong> to accept. The link works until ${esc(date(d.expiresAt))}. If you did not expect this invitation, you can ignore this email.</td></tr>
  </table>
  <p style="margin:16px 0 0;font-size:12px;color:#9a96ab;">&copy; ${new Date().getFullYear()} DocFlow. All rights reserved.</p>
</td></tr></table>
</body></html>`;

  const text = [
    `You're invited to ${d.organisationName}`,
    ``,
    `${d.inviterName} invited you to join ${d.organisationName} as ${role}, with access to ${products}.`,
    ...(url ? [``, `Accept the invitation: ${url}`] : []),
    ``,
    `Sign in or create your DocFlow account with ${d.inviteeEmail} to accept. The link works until ${date(d.expiresAt)}.`,
    `If you did not expect this invitation, you can ignore this email.`,
    ``,
    `DocFlow`,
  ].join("\n");

  return { subject, html, text };
}
