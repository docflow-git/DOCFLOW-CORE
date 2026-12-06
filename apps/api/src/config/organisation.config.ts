import { registerAs } from "@nestjs/config";

/** How many organisations one user may own (closed ones do not count). */
export const DEFAULT_ORG_LIMIT_PER_USER = 5;

export function readOrgLimit(source: NodeJS.ProcessEnv = process.env): number {
  const raw = source.ORG_LIMIT_PER_USER?.trim();
  if (!raw) return DEFAULT_ORG_LIMIT_PER_USER;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new Error(`ORG_LIMIT_PER_USER must be a whole number of at least 1, got "${raw}"`);
  return n;
}

export default registerAs("organisation", () => ({ limitPerUser: readOrgLimit() }));
