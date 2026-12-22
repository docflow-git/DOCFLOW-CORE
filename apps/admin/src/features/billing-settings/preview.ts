import { percentToRate } from './form.ts';

/** Sample net used only in the settings preview, so staff can see VAT and the total. */
export const PREVIEW_NET_FILS = 4200;

export function previewAmounts(vatPercent: string): { net: number; vat: number; total: number } | null {
  const rate = percentToRate(vatPercent);
  if (rate === null) return null;
  const [whole, frac = ''] = rate.split('.');
  const rateTenThousandths = Number(whole) * 10000 + Number((frac + '0000').slice(0, 4));
  const vat = Math.round((PREVIEW_NET_FILS * rateTenThousandths) / 10000);
  return { net: PREVIEW_NET_FILS, vat, total: PREVIEW_NET_FILS + vat };
}

export const aedFromFils = (fils: number) => `AED ${(fils / 100).toFixed(2)}`;

export function previewValidUntil(days: string, now = new Date()): string {
  if (!/^\d+$/.test(days)) return '—';
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Number(days));
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function previewBankLines(bank: { k: string; v: string }[]): { k: string; v: string }[] {
  return bank.filter((r) => r.k.trim() && r.v.trim()).map((r) => ({ k: r.k.trim(), v: r.v.trim() }));
}
