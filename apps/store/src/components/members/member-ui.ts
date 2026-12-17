import type { OrgRole } from "@/lib/account";
import type { Member, Seat } from "@/lib/members";

/**
 * My DocFlow is read-only: products invite and manage people. The one action left is offboarding, "Remove from organisation"
 * (all products at once), for the OWNER only, mirroring the API (apps/api member-rules.ts) so it is never refused: never the owner
 * row, never your own row, never a removed row.
 */
export function canRemove(caller: { role: OrgRole; email: string }, m: Member): boolean {
  if (caller.role !== "owner" || m.isOwner || m.status === "removed") return false;
  return m.email.toLowerCase() !== caller.email.toLowerCase();
}

/** Seats still free for a product: Infinity when unlimited. */
export const seatsLeft = (s: Seat) => (s.limit === null ? Infinity : Math.max(0, s.limit - s.used));

export const seatText = (s: Seat) => (s.limit === null ? `${s.used} used · unlimited` : `${s.used} / ${s.limit} used`);

export const leftText = (s: Seat) => {
  const left = seatsLeft(s);
  return left === Infinity ? "Unlimited seats" : left === 0 ? "No seats left" : `${left} seat${left === 1 ? "" : "s"} left`;
};

/** The person's name; an email typed or autofilled into the name field (it happens) is not a name: then the email's local part. */
export const personName = (m: Pick<Member, "firstName" | "lastName" | "email">) =>
  [m.firstName, m.lastName].filter((x) => x && !x.includes("@")).join(" ") || m.email.split("@")[0]!;

export const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** MVP: the organisation roles shown are Owner and Member only (an "admin" left in the database reads as Member). */
export const ROLE_TEXT: Record<OrgRole, string> = { owner: "Owner", admin: "Member", member: "Member" };
