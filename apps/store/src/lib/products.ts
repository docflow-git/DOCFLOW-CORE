/*
 * Presentation only: a letter and short marketing copy per product. No prices, limits or plan names live here: those come from
 * the Core catalogue. A product Core publishes that is not listed here still appears, with a generic card.
 */
export interface ProductMeta { code: string; letter: string; blurb: string; features: string[]; href: string }

export const PRODUCT_META: ProductMeta[] = [
  { code: "suite", letter: "S", blurb: "ERP, accounting, HR and inventory in one platform.", features: ["Invoicing, banking, financial reports and UAE VAT", "HR and Inventory modules where your plan offers them", "Plans and modules set by DocFlow"], href: "/products/suite" },
  { code: "einvoice", letter: "E", blurb: "Send and receive e-invoices in the UAE PINT AE format.", features: ["Through DocFlow’s Peppol Access Point", "Accredited by the UAE Ministry of Finance", "Plans by the number of e-invoices"], href: "/products/einvoice" },
  { code: "kyb", letter: "K", blurb: "Know your customers and suppliers.", features: ["KYC and KYS in one subscription", "Add capacity as you grow", "Compliance options as plans allow"], href: "/products/kyb" },
  { code: "workspace", letter: "W", blurb: "CRM and sales software for UAE businesses.", features: ["Leads, opportunities and campaigns", "Estimates and online payments", "Contact center, rules and triggers"], href: "/products/workspace" },
];

const ALIAS: Record<string, string> = { erp: "suite", einvoicing: "einvoice" };
export const metaFor = (code: string): ProductMeta =>
  PRODUCT_META.find((m) => m.code === (ALIAS[code] ?? code)) ?? { code, letter: (code[0] ?? "?").toUpperCase(), blurb: "", features: [], href: `/products/${encodeURIComponent(code)}` };
