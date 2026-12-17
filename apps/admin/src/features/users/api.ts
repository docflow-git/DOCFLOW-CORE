import { apiRequest } from '@/shared/lib/api';

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  status: 'active' | 'disabled' | 'deleted';
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  /** Organisations this user owns. */
  organisations: { publicCode: string; name: string }[];
}

export interface UsersPage { items: AdminUser[]; page: number; limit: number; total: number; totalPages: number }

export function listUsers({ q = '', page = 1, limit = 20 }: { q?: string; page?: number; limit?: number }) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (q.trim()) params.set('q', q.trim());
  return apiRequest<UsersPage>(`/api/v1/admin/users?${params}`);
}

/** One organisation the user belongs to (any role, any status). */
export interface UserMembership {
  organisation: { id: string; publicCode: string; name: string; status: string };
  role: 'owner' | 'admin' | 'member';
  status: 'active' | 'deactivated' | 'removed';
  products: string[];
  joinedAt: string;
  removedAt: string | null;
}

export type AdminUserDetail = Omit<AdminUser, 'organisations'> & { memberships: UserMembership[] };

/** GET /api/v1/admin/users/:id: the user and every organisation they belong to. */
export const getUser = (id: string) => apiRequest<AdminUserDetail>(`/api/v1/admin/users/${id}`);
