/** Display only: money arrives as decimal strings ("1250.00") and is never used for arithmetic here. */
export const aedText = (v: string | number | null | undefined) =>
  v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? '—' : `AED ${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Compare two decimal strings exactly, in fils. */
export const toFils = (v: string) => { const t = v.trim(); const neg = t.startsWith('-'); const [i, f = ''] = t.replace('-', '').split('.'); const n = Number(i) * 100 + Number((f + '00').slice(0, 2)); return neg ? -n : n; };

export const dateText = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dubai' }) : '—';
export const dateTimeText = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai' }) : '—';

/** snake_case_status → "Snake case status" */
export const humanise = (s: string) => { const t = s.replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
