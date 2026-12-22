/** VAT is stored as a rate string ("0.05"); staff edit it as a percentage ("5"). Whole fils-style maths: no float drift. */
export const rateToPercent = (rate: string) => {
  const [i, f = ''] = rate.split('.');
  const digits = (f + '0000').slice(0, 4);               // 4 decimals of the rate = 2 decimals of the percent
  const pct = `${Number(i) * 100 + Number(digits.slice(0, 2))}.${digits.slice(2)}`;
  return pct.replace(/\.?0+$/, '') || '0';
};
export const percentToRate = (pct: string): string | null => {
  const t = pct.trim();
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(t)) return null;
  const [i, f = ''] = t.split('.');
  const hundredths = Number(i) * 100 + Number((f + '00').slice(0, 2));   // percent × 100
  if (hundredths >= 10000) return null;
  const s = String(hundredths).padStart(4, '0');
  return `0.${s}`.replace(/0+$/, '').replace(/\.$/, '.0').replace(/^0\.0$/, '0');
};
export const MB = 1048576;
export const bytesToMb = (b: number) => String(Math.round((b / MB) * 100) / 100);
export const mbToBytes = (mb: string) => Math.round(Number(mb) * MB);
