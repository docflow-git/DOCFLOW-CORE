/** Money is held as integer fils (1 AED = 100 fils) everywhere in calculations. Never a float. */
export type Fils = number;

/** "159.00" | "159" | 159.5 -> 15900. Rejects anything that is not a plain non-negative decimal with at most 2 decimals. */
export function toFils(value: string | number): Fils {
  const s = typeof value === "number" ? value.toFixed(2) : value.trim();
  const m = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) throw new Error(`Invalid money amount: ${String(value)}`);
  const fils = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(fils)) throw new Error("Money amount too large");
  return m[1] ? -fils : fils;
}

/** 15900 -> "159.00" */
export function fromFils(fils: Fils): string {
  if (!Number.isInteger(fils)) throw new Error("fromFils needs an integer");
  const abs = Math.abs(fils);
  return `${fils < 0 ? "-" : ""}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** Integer rate with 4 decimals: "0.0500" -> 500 (basis points of 1/10000). */
export function rateToBp(rate: string | number): number {
  const s = typeof rate === "number" ? rate.toFixed(4) : rate.trim();
  const m = /^(\d+)(?:\.(\d{1,4}))?$/.exec(s);
  if (!m) throw new Error(`Invalid rate: ${String(rate)}`);
  return Number(m[1]) * 10000 + Number((m[2] ?? "").padEnd(4, "0"));
}

/** round-half-up of (amount * numerator / denominator) using integers only. */
export function mulDiv(amount: Fils, numerator: number, denominator: number): Fils {
  if (denominator <= 0) throw new Error("denominator must be positive");
  const sign = amount < 0 ? -1 : 1;
  const a = BigInt(Math.abs(amount)) * BigInt(numerator);
  const d = BigInt(denominator);
  return sign * Number((a * 2n + d) / (d * 2n));
}
