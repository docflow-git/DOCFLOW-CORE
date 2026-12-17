import { apiRequest } from '@/shared/lib/api';

export type MemberRole = 'owner' | 'admin' | 'member';
export type MemberStatus = 'active' | 'deactivated' | 'removed';
export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired';

/** One member, from GET /api/v1/admin/organisations/:id/members. */
export interface OrgMember {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: MemberRole;
  status: MemberStatus;
  isOwner: boolean;
  products: string[];
  joinedAt: string;
  version: number;
}

/** Seat use for one product: active members + pending invitations, out of the plan's limit (null = unlimited). */
export interface Seat { product: string; live: boolean; limit: number | null; used: number }

export interface OrgInvitation {
  id: string;
  email: string;
  role: 'admin' | 'member';
  products: string[];
  status: InvitationStatus;
  expiresAt: string;
  invitedBy: { userId: string; email: string | null };
  createdAt: string;
  lastSentAt: string | null;
  version: number;
}

const base = (orgId: string) => `/api/v1/admin/organisations/${orgId}`;

export const getMembers = (orgId: string, removed = false) =>
  apiRequest<{ members: OrgMember[]; seats: Seat[] }>(`${base(orgId)}/members${removed ? '?status=removed' : ''}`);

export const getInvitations = (orgId: string) => apiRequest<OrgInvitation[]>(`${base(orgId)}/invitations?status=all`);

/** platform_admin only. New link and expiry; a new email goes out. */
export const resendInvitation = (orgId: string, invId: string) =>
  apiRequest<OrgInvitation>(`${base(orgId)}/invitations/${invId}/resend`, { method: 'POST' });

/** platform_admin only. */
export const revokeInvitation = (orgId: string, invId: string) =>
  apiRequest<void>(`${base(orgId)}/invitations/${invId}`, { method: 'DELETE' });

/** platform_admin only; never the owner. The reason (10-500 characters) is kept in the audit log. */
export const removeMember = (orgId: string, userId: string, reason: string) =>
  apiRequest<void>(`${base(orgId)}/members/${userId}`, { method: 'DELETE', json: { reason } });
