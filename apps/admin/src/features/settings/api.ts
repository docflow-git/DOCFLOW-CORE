import { apiRequest } from '@/shared/lib/api';

export type StaffRole = 'platform_admin' | 'support';
export interface StaffMember {
  id: string;
  email: string;
  name: string | null;
  role: StaffRole;
  status: 'active' | 'invited';
  invitedBy: { id: string; name: string | null; email: string | null } | null;
  invitedAt: string | null;
  lastSentAt: string | null;
  sendCount: number;
  createdAt: string | null;
}

const BASE = '/api/v1/admin/staff';
export const listStaff = () => apiRequest<StaffMember[]>(BASE);
export const inviteStaff = (input: { email: string; role: StaffRole }) => apiRequest<StaffMember>(`${BASE}/invitations`, { method: 'POST', json: input });
export const resendInvite = (id: string) => apiRequest<{ sentAt: string }>(`${BASE}/${id}/resend`, { method: 'POST' });
export const removeStaff = (id: string) => apiRequest<void>(`${BASE}/${id}`, { method: 'DELETE' });
