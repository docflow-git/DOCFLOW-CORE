import type { ProformaStatus } from './api';

export const statusLabel: Record<ProformaStatus, string> = {
  open: 'Awaiting payment', receipt_submitted: 'Needs review', awaiting_second_approval: 'Awaiting 2nd approval', approved: 'Approved', rejected: 'Rejected', expired: 'Expired',
};
export const statusVariant = { open: 'neutral', receipt_submitted: 'warning', awaiting_second_approval: 'info', approved: 'success', rejected: 'danger', expired: 'neutral' } as const satisfies Record<ProformaStatus, string>;
