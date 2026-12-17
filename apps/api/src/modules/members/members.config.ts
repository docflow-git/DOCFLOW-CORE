import { registerAs } from "@nestjs/config";

export type MembersSource = "legacy" | "core";

export function readMembersSource(raw = process.env.MEMBERS_SOURCE): MembersSource {
  const v = raw?.trim() || "legacy";
  if (v !== "legacy" && v !== "core") throw new Error(`MEMBERS_SOURCE must be "legacy" or "core", got "${raw}"`);
  return v;
}

/**
 * Organisation members (Core is the source of truth for who belongs to which organisation).
 *  - MEMBERS_SOURCE: what GET /v1/internal/users/by-sub returns. "legacy" (default) = only the organisations the person owns,
 *    exactly as before members existed in Core. "core" = also the organisations they are an active member of with the calling
 *    product. Stays "legacy" until each product has imported its own members into Core.
 *  - MEMBER_INVITE_TTL_DAYS: how long an invitation link works (default 7).
 *  - MY_DOCFLOW_URL: where the invitation link points (My DocFlow, /invite/accept#token=...).
 */
export default registerAs("members", () => {
  const days = Number(process.env.MEMBER_INVITE_TTL_DAYS ?? 7);
  if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error(`MEMBER_INVITE_TTL_DAYS must be 1-30, got "${process.env.MEMBER_INVITE_TTL_DAYS}"`);
  return {
    source: readMembersSource(),
    inviteTtlDays: days,
    myDocflowUrl: (process.env.MY_DOCFLOW_URL ?? "http://localhost:3003").replace(/\/+$/, ""),
  };
});
