/** One flexible, plain layout for billing emails (order confirmation, proforma, receipt decision, reminders). Values are plain text and escaped. */
export interface BillingNoticeData {
  subject: string;
  heading: string;
  paragraphs: string[];
  rows?: [string, string][];
  /** the finance comment on a rejection, shown in its own block */
  comment?: string | null;
  ctaUrl?: string | null;
  ctaLabel?: string | null;
}

const esc = (s: string) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const safeUrl = (u?: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

export function renderBillingNoticeEmail(d: BillingNoticeData): { subject: string; html: string; text: string } {
  const url = safeUrl(d.ctaUrl);
  const rows = (d.rows ?? []).map(([k, v]) => `<tr><td style="padding:6px 0;color:#6b6478;font-size:14px;">${esc(k)}</td><td style="padding:6px 0;text-align:right;font-size:14px;font-weight:600;">${esc(v)}</td></tr>`).join("");
  const html = `<!doctype html>
<html lang="en"><body style="margin:0;padding:0;background:#f6f6fb;font-family:Arial,Helvetica,sans-serif;color:#271f36;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6fb;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;padding:28px;">
<tr><td><h1 style="margin:0 0 12px;font-size:20px;">${esc(d.heading)}</h1>
${d.paragraphs.map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.5;">${esc(p)}</p>`).join("")}
${d.comment ? `<div style="margin:12px 0;padding:12px;background:#fff4f2;border-left:3px solid #d92d20;font-size:14px;"><strong>Note from our finance team</strong><br>${esc(d.comment)}</div>` : ""}
${rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #ece9f2;margin-top:8px;">${rows}</table>` : ""}
${url ? `<p style="margin:20px 0 0;"><a href="${esc(url)}" style="background:#5b3cc4;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-size:14px;">${esc(d.ctaLabel ?? "Open")}</a></p>` : ""}
</td></tr></table></td></tr></table></body></html>`;
  const text = [d.heading, "", ...d.paragraphs, ...(d.comment ? ["", `Note from our finance team: ${d.comment}`] : []), ...(d.rows?.length ? ["", ...d.rows.map(([k, v]) => `${k}: ${v}`)] : []), ...(url ? ["", `${d.ctaLabel ?? "Open"}: ${url}`] : [])].join("\n");
  return { subject: d.subject, html, text };
}
