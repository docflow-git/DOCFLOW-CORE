/** One flexible, branded layout for billing emails (order confirmation, proforma, receipt decision, reminders). Values are plain text and escaped. */
export interface BillingNoticeData {
  subject: string;
  heading: string;
  paragraphs: string[];
  rows?: [string, string][];
  /** the finance comment on a rejection, shown in its own block */
  comment?: string | null;
  ctaUrl?: string | null;
  ctaLabel?: string | null;
  /** Colour and icon of the status badge above the heading. Default "info". */
  tone?: "success" | "info" | "warning" | "danger" | null;
  /** A big figure under the text, e.g. { label: "Amount to transfer", value: "AED 103.95", note: "Reference DFP-…" }. */
  highlight?: { label: string; value: string; note?: string | null } | null;
  /** Title above the rows table, e.g. "Bank details". */
  rowsTitle?: string | null;
  /** Small print under the button. */
  footnote?: string | null;
}

const esc = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const safeUrl = (u?: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

const TONES = {
  success: { bg: "#e8f7ee", fg: "#18794e", icon: "&#10003;" },
  info: { bg: "#efeafc", fg: "#5b3bc2", icon: "&#9993;" },
  warning: { bg: "#fff6e5", fg: "#b25e09", icon: "&#9203;" },
  danger: { bg: "#fdecea", fg: "#c0362c", icon: "!" },
} as const;

/** Email-client-safe: tables, inline styles, no images or web fonts, a plain-text twin. */
export function renderBillingNoticeEmail(d: BillingNoticeData): { subject: string; html: string; text: string } {
  const url = safeUrl(d.ctaUrl);
  const tone = TONES[d.tone ?? "info"] ?? TONES.info;
  const rows = d.rows ?? [];
  const year = new Date().getFullYear();

  const rowsHtml = rows
    .map(([k, v], i) => `<tr>
          <td style="padding:12px 16px;${i ? "border-top:1px solid #ece8f5;" : ""}font-size:13px;color:#6b6478;vertical-align:top;">${esc(k)}</td>
          <td align="right" style="padding:12px 16px;${i ? "border-top:1px solid #ece8f5;" : ""}font-size:14px;font-weight:bold;color:#231740;word-break:break-word;">${esc(v)}</td>
        </tr>`)
    .join("");

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(d.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f2fa;font-family:Arial,Helvetica,sans-serif;color:#231740;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(d.paragraphs[0] ?? d.heading)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2fa;padding:32px 12px;"><tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;">
    <tr><td style="padding:0 4px 16px;font-size:22px;font-weight:bold;color:#231740;">My Doc<span style="color:#5b3bc2;">Flow</span></td></tr>
    <tr><td style="background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #ebe6f7;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="height:6px;line-height:6px;font-size:0;background:#5b3bc2;background-image:linear-gradient(135deg,#5b3bc2,#8765d7);">&nbsp;</td></tr>
        <tr><td style="padding:32px 32px 8px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" valign="middle" style="width:48px;height:48px;border-radius:24px;background:${tone.bg};color:${tone.fg};font-size:22px;font-weight:bold;line-height:48px;">${tone.icon}</td></tr></table>
          <h1 style="margin:20px 0 12px;font-size:24px;line-height:1.3;color:#231740;">${esc(d.heading)}</h1>
          ${d.paragraphs.map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#4b4658;">${esc(p)}</p>`).join("\n          ")}
        </td></tr>
        ${d.highlight ? `<tr><td style="padding:8px 32px 8px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f3fd;border-radius:14px;"><tr><td style="padding:20px 20px;">
            <p style="margin:0;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#6b6478;">${esc(d.highlight.label)}</p>
            <p style="margin:6px 0 0;font-size:28px;font-weight:bold;color:#5b3bc2;">${esc(d.highlight.value)}</p>
            ${d.highlight.note ? `<p style="margin:6px 0 0;font-size:13px;color:#4b4658;">${esc(d.highlight.note)}</p>` : ""}
          </td></tr></table>
        </td></tr>` : ""}
        ${d.comment ? `<tr><td style="padding:8px 32px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fdecea;border-radius:12px;"><tr><td style="padding:14px 16px;font-size:14px;line-height:1.5;color:#4b4658;"><strong style="color:#c0362c;">Note from our finance team</strong><br>${esc(d.comment)}</td></tr></table>
        </td></tr>` : ""}
        ${rows.length ? `<tr><td style="padding:16px 32px 8px;">
          ${d.rowsTitle ? `<p style="margin:0 0 8px;font-size:13px;font-weight:bold;color:#231740;">${esc(d.rowsTitle)}</p>` : ""}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ece8f5;border-radius:12px;border-collapse:separate;">${rowsHtml}</table>
        </td></tr>` : ""}
        ${url ? `<tr><td align="center" style="padding:24px 32px 8px;"><a href="${esc(url)}" style="display:inline-block;background:#5b3bc2;background-image:linear-gradient(135deg,#5b3bc2,#8765d7);color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 32px;border-radius:999px;">${esc(d.ctaLabel ?? "Open My DocFlow")}</a></td></tr>` : ""}
        <tr><td style="padding:20px 32px 32px;font-size:13px;line-height:1.6;color:#6b6478;">${d.footnote ? `${esc(d.footnote)}<br>` : ""}Need help? Write to <a href="mailto:support@docflow.ae" style="color:#5b3bc2;text-decoration:none;">support@docflow.ae</a>.</td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:20px 12px 0;font-size:12px;line-height:1.6;color:#9a96ab;">This is an automatic message, please do not reply.<br>&copy; ${year} DocFlow. All rights reserved.</td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    d.heading, "",
    ...d.paragraphs,
    ...(d.highlight ? ["", `${d.highlight.label}: ${d.highlight.value}`, ...(d.highlight.note ? [d.highlight.note] : [])] : []),
    ...(d.comment ? ["", `Note from our finance team: ${d.comment}`] : []),
    ...(rows.length ? ["", ...(d.rowsTitle ? [d.rowsTitle] : []), ...rows.map(([k, v]) => `${k}: ${v}`)] : []),
    ...(url ? ["", `${d.ctaLabel ?? "Open My DocFlow"}: ${url}`] : []),
    ...(d.footnote ? ["", d.footnote] : []),
    "", "Need help? Write to support@docflow.ae.", "", "DocFlow",
  ].join("\n");
  return { subject: d.subject, html, text };
}
