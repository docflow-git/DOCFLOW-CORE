/** Everything the email needs. Stored as JSON in email_outbox.payload, so it holds plain values only. */
export interface PaymentSuccessData {
  customerName: string;
  productName: string;
  planName: string;
  /** Decimal string, e.g. "99.00" */
  amount: string;
  currency: string;
  /** "month" | "year" */
  billingInterval: string;
  invoiceNumber: string;
  /** ISO date-time */
  paidAt: string;
  /** ISO date-time of the end of the period just paid for (= next renewal), if known */
  renewsAt: string | null;
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" });
const safeUrl = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

/** Simple, email-client-safe layout: one table, inline styles, no images, a plain-text twin. */
export function renderPaymentSuccessEmail(d: PaymentSuccessData): { subject: string; html: string; text: string } {
  const subject = `Payment received - Invoice ${d.invoiceNumber}`;
  const total = `${d.currency} ${d.amount}`;
  const url = safeUrl(d.hostedInvoiceUrl);
  const rows: [string, string][] = [
    ["Product", d.productName],
    ["Plan", `${d.planName} (billed every ${d.billingInterval})`],
    ["Invoice", d.invoiceNumber],
    ["Paid on", date(d.paidAt)],
    ...(d.renewsAt ? ([["Next payment", date(d.renewsAt)]] as [string, string][]) : []),
    ["Amount paid", total],
  ];

  const html = `<!doctype html>
<html lang="en"><body style="margin:0;padding:0;background:#f6f6fb;font-family:Arial,Helvetica,sans-serif;color:#271f36;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6fb;padding:24px 12px;"><tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">
    <tr><td style="background:#6a45c9;padding:22px 28px;color:#ffffff;font-size:20px;font-weight:bold;">DocFlow</td></tr>
    <tr><td style="padding:28px 28px 8px;">
      <h1 style="margin:0 0 12px;font-size:22px;">Payment received</h1>
      <p style="margin:0;font-size:15px;line-height:1.6;color:#4b4658;">Hi ${esc(d.customerName)},<br>thank you! We received your payment of <strong>${esc(total)}</strong>. Your subscription is active.</p>
    </td></tr>
    <tr><td style="padding:16px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e8e3f3;">
        ${rows
          .map(
            ([k, v]) =>
              `<tr><td style="padding:10px 0;border-bottom:1px solid #e8e3f3;font-size:14px;color:#6b6a78;">${esc(k)}</td><td align="right" style="padding:10px 0;border-bottom:1px solid #e8e3f3;font-size:14px;font-weight:bold;">${esc(v)}</td></tr>`,
          )
          .join("\n        ")}
      </table>
    </td></tr>
    ${
      url
        ? `<tr><td align="center" style="padding:8px 28px 8px;"><a href="${esc(url)}" style="display:inline-block;background:#6a45c9;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 28px;border-radius:999px;">View invoice</a></td></tr>`
        : ""
    }
    <tr><td style="padding:16px 28px 28px;font-size:13px;line-height:1.6;color:#6b6a78;">${d.invoicePdfUrl ? "Your invoice is attached to this email as a PDF. " : ""}Keep this email for your records. If you did not make this payment, please contact us right away.</td></tr>
  </table>
  <p style="margin:16px 0 0;font-size:12px;color:#9a96ab;">&copy; ${new Date().getFullYear()} DocFlow. All rights reserved.</p>
</td></tr></table>
</body></html>`;

  const text = [
    `Payment received`,
    ``,
    `Hi ${d.customerName},`,
    `Thank you! We received your payment of ${total}. Your subscription is active.`,
    ``,
    ...rows.map(([k, v]) => `${k}: ${v}`),
    ...(url ? [``, `View invoice: ${url}`] : []),
    ``,
    d.invoicePdfUrl ? `Your invoice is attached to this email as a PDF.` : `Keep this email for your records.`,
    `If you did not make this payment, please contact us right away.`,
    ``,
    `DocFlow`,
  ].join("\n");

  return { subject, html, text };
}
