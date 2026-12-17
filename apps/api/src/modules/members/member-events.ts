import type { MemberRole, MemberStatus } from "./members.dto";

export type MemberEventType = "member.added" | "member.updated" | "member.removed";

/** The fields of a membership that products care about. */
export interface MemberState {
  status: MemberStatus;
  role: MemberRole;
  products: string[];
}

/** Products a membership counts for: active or deactivated (a deactivated member is still known to the product, but blocked). */
const productsOf = (s: MemberState | null) => (s && s.status !== "removed" ? new Set(s.products) : new Set<string>());

/**
 * Which event each product gets for a change from `before` (null = no membership yet) to `after`, over old ∪ new products:
 *  - product gained (newly a member there)      -> member.added
 *  - product lost (product dropped, or removed) -> member.removed
 *  - product kept, and status/role/products changed -> member.updated
 *  - nothing changed for that product           -> no event
 * Sorted by product, so the outbox order is stable.
 */
export function memberEvents(before: MemberState | null, after: MemberState): { product: string; type: MemberEventType }[] {
  const was = productsOf(before);
  const now = productsOf(after);
  const changed =
    !!before && (before.status !== after.status || before.role !== after.role || before.products.join(",") !== after.products.join(","));
  const out: { product: string; type: MemberEventType }[] = [];
  for (const product of [...new Set([...was, ...now])].sort()) {
    if (!was.has(product)) out.push({ product, type: "member.added" });
    else if (!now.has(product)) out.push({ product, type: "member.removed" });
    else if (changed) out.push({ product, type: "member.updated" });
  }
  return out;
}
