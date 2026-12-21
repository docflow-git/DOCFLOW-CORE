import type { Unlock } from './api';

/** "seats=5" per line → { seats: 5 }. Numbers and true/false are typed, anything else stays text. Returns an error message for a bad line. */
export function parseUnlocks(text: string): { value: Record<string, Unlock>; error?: string } {
  const value: Record<string, Unlock> = {};
  for (const [i, raw] of text.split('\n').entries()) {
    const line = raw.trim();
    if (!line) continue;
    const eq = line.indexOf('=');
    const key = eq < 0 ? '' : line.slice(0, eq).trim();
    const v = eq < 0 ? '' : line.slice(eq + 1).trim();
    if (!/^[A-Za-z][A-Za-z0-9_.-]*$/.test(key) || v === '') return { value, error: `Line ${i + 1}: write it as name=value, like seats=5.` };
    value[key] = v === 'true' ? true : v === 'false' ? false : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
  }
  return { value };
}
export const unlocksText = (u: Record<string, Unlock>) => Object.entries(u).map(([k, v]) => `${k}=${v}`).join('\n');

const MONEY = /^\d{1,10}(\.\d{1,2})?$/;
export const moneyError = (v: string, required = true) => (v.trim() === '' ? (required ? 'Required.' : '') : MONEY.test(v.trim()) ? '' : 'An amount like 42 or 42.00.');
export const CODE = /^[a-z][a-z0-9_]{1,60}$/;
