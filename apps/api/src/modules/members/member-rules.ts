import { ConflictException, ForbiddenException } from "@nestjs/common";
import type { MemberRole, MemberStatus } from "./members.dto";

/**
 * Who may change whom. Plain functions (no database), so every rule is unit-tested. MVP: the UI uses the organisation roles
 * owner and member only (admin is still allowed in the database, and keeps its narrow rights below).
 *  - removing a member ("Remove from organisation") is the owner's alone
 *  - roles are never changed through the API (no role field: there is no admin in the UI, and no ownership transfer yet)
 *  - nobody changes their own status, and nobody removes themselves here
 *  - the owner is never deactivated or removed (also a CHECK in the database)
 *  - an admin (if one exists in the database) changes status and products of plain members only
 * The caller's own membership (active, owner or admin) is checked before this (non-member 404, plain member 403).
 */
export interface Change {
  status?: Exclude<MemberStatus, "removed">;
  products?: string[];
  remove?: boolean;
}

export function assertMayManage(caller: { userId: string; role: MemberRole }, target: { userId: string; role: MemberRole }, change: Change): void {
  const self = caller.userId === target.userId;

  if (self && (change.status !== undefined || change.remove)) {
    throw new ForbiddenException({ message: "You cannot change your own status or remove yourself", code: "CANNOT_CHANGE_SELF" });
  }
  if (target.role === "owner" && (change.status !== undefined || change.remove)) {
    throw new ConflictException({ message: "The owner cannot be deactivated or removed", code: "OWNER_IMMUTABLE" });
  }
  if (change.remove && caller.role !== "owner") {
    throw new ForbiddenException({ message: "Only the owner can remove members from the organisation", code: "OWNER_ONLY" });
  }
  if (caller.role === "admin" && !self && target.role !== "member") {
    throw new ForbiddenException({ message: "Admins can only manage members, not admins or the owner", code: "OWNER_ONLY" });
  }
}
