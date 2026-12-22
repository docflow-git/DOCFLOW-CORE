/*
 * Display helpers for money and dates. Money from Core is a decimal STRING ("1250.00"): it is formatted by string handling,
 * never turned into a float, and the Store never adds, multiplies or discounts amounts itself (Core prices everything).
 */

/** "1250.5" -> "1,250.50" (always two decimals when `fils`, else decimals only when present). Returns "-" for anything that is not a decimal. */
export function formatDecimal(value: string | number | null | undefined, fils = true): string {
  if (value === null || value === undefined) return "-";
  const s = String(value).trim();
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return "-";
  const [, sign, int, frac = ""] = m;
  const grouped = int!.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const cents = frac.padEnd(2, "0").slice(0, 2);
  const hasFils = /[1-9]/.test(cents);
  return `${sign}${grouped}${fils || hasFils ? `.${cents}` : ""}`;
}

/** "AED 1,250.00" (fils: always two decimals) or "AED 1,250" (whole amounts without decimals). */
export const aed = (value: string | number | null | undefined, fils = false) => {
  const f = formatDecimal(value, fils);
  return f === "-" ? "-" : `AED ${f}`;
};

/** True when the decimal string is zero. */
export const isZero = (value: string | null | undefined) => !value || !/[1-9]/.test(value);

/** Money values such as a rate "0.05" as a percent label: "5%". Decimal-string arithmetic only (no float rounding). */
export function ratePercent(rate: string | null | undefined): string {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(rate ?? "");
  if (!m) return "";
  const frac = (m[2] ?? "").padEnd(2, "0");
  const whole = `${m[1]}${frac.slice(0, 2)}`.replace(/^0+(?=\d)/, "");
  const rest = frac.slice(2).replace(/0+$/, "");
  return `${whole}${rest ? `.${rest}` : ""}%`;
}

export const dateLabel = (d: Date | string | null | undefined) => {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

export const dateTimeLabel = (d: Date | string | null | undefined) => {
  if (!d) return "-";
  const date = typeof d === "string" ? new Date(d) : d;
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

/**
 * What a module or add-on unlocks, as lines a customer can read: { tasks: true, max_projects: 10 } -> ["Tasks", "Max projects: 10"].
 * A false or empty value unlocks nothing and is left out.
 */
export const unlockLabels = (unlocks: Record<string, unknown> | null | undefined): string[] =>
  Object.entries(unlocks ?? {}).flatMap(([k, v]) => {
    const s = k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim().toLowerCase();
    const name = s.charAt(0).toUpperCase() + s.slice(1);
    if (!name || v === false || v === null || v === undefined || v === "") return [];
    return v === true ? [name] : [`${name}: ${String(v)}`];
  });
