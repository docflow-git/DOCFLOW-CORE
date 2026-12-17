// UI only: there is no bank-transfer API yet. The rows below are sample data kept in page state.
// When the endpoints exist, replace `sampleTransfers` with GET /api/v1/admin/bank-transfers and the
// approve / reject handlers in the page with POST .../:id/approve and POST .../:id/reject.

/**
 * awaiting: proforma issued, nothing received yet.
 * review:   the customer says they paid (reference / proof sent); finance must match it against the bank statement.
 * approved: funds verified, products activated.
 * rejected: no matching funds, wrong amount or cancelled.
 */
export type TransferStatus = 'awaiting' | 'review' | 'approved' | 'rejected';

export interface TransferLine { product: string; plan: string; interval: 'month' | 'year'; seats: number; amount: number }

export interface BankTransfer {
  id: string;
  orderNumber: string;
  /** Also the payment reference the customer must quote. */
  proforma: string;
  status: TransferStatus;
  organisation: { name: string; publicCode: string; trn: string | null };
  billingEmail: string;
  lines: TransferLine[];
  subtotal: number;
  vat: number;
  total: number;
  issuedAt: string;
  dueAt: string;
  /** What the customer told us when they marked it paid. */
  customerClaim: { paidOn: string; senderBank: string; reference: string; proofFile: string | null } | null;
  /** Set once finance decides. */
  decision: { by: string; at: string; amountReceived?: number; bankReference?: string; valueDate?: string; reason?: string; note?: string } | null;
}

export const statusLabel: Record<TransferStatus, string> = { awaiting: 'Awaiting payment', review: 'Needs review', approved: 'Approved', rejected: 'Rejected' };
export const statusVariant = { awaiting: 'warning', review: 'info', approved: 'success', rejected: 'danger' } as const satisfies Record<TransferStatus, string>;

export const rejectReasons = [
  'No matching funds received',
  'Amount does not match the proforma',
  'Payment reference missing or wrong',
  'Customer cancelled the order',
  'Other',
];

export const aed2 = (n: number) => `AED ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dubai' });
export const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
export const isOverdue = (t: BankTransfer) => t.status === 'awaiting' && Date.now() > new Date(t.dueAt).getTime();

const ago = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

function order(lines: TransferLine[]) {
  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const vat = Math.round(subtotal * 5) / 100;
  return { lines, subtotal, vat, total: subtotal + vat };
}

export const sampleTransfers: BankTransfer[] = [
  {
    id: 'bt_1', orderNumber: 'DF-48213', proforma: 'PF-30418827', status: 'review',
    organisation: { name: 'Al Noor Trading LLC', publicCode: 'ORG-7Q2K', trn: '100234567800003' }, billingEmail: 'accounts@alnoor.example',
    ...order([{ product: 'SIGN', plan: 'Business', interval: 'year', seats: 10, amount: 4800 }, { product: 'ARCHIVE', plan: 'Standard', interval: 'year', seats: 10, amount: 2400 }]),
    issuedAt: ago(4), dueAt: inDays(3),
    customerClaim: { paidOn: ago(1), senderBank: 'Emirates NBD', reference: 'PF-30418827', proofFile: 'transfer-receipt.pdf' }, decision: null,
  },
  {
    id: 'bt_2', orderNumber: 'DF-48190', proforma: 'PF-77120345', status: 'review',
    organisation: { name: 'Gulf Horizon Logistics', publicCode: 'ORG-3M8T', trn: null }, billingEmail: 'finance@gulfhorizon.example',
    ...order([{ product: 'FLOW', plan: 'Pro', interval: 'month', seats: 5, amount: 1250 }]),
    issuedAt: ago(6), dueAt: inDays(1),
    customerClaim: { paidOn: ago(2), senderBank: 'ADCB', reference: 'Invoice payment', proofFile: null }, decision: null,
  },
  {
    id: 'bt_3', orderNumber: 'DF-48244', proforma: 'PF-51900672', status: 'awaiting',
    organisation: { name: 'Sahara Clinics', publicCode: 'ORG-9P1D', trn: '100998877600003' }, billingEmail: 'ap@saharaclinics.example',
    ...order([{ product: 'SIGN', plan: 'Team', interval: 'year', seats: 3, amount: 1440 }]),
    issuedAt: ago(1), dueAt: inDays(6), customerClaim: null, decision: null,
  },
  {
    id: 'bt_4', orderNumber: 'DF-48011', proforma: 'PF-11873402', status: 'awaiting',
    organisation: { name: 'Marina Legal Partners', publicCode: 'ORG-2B6W', trn: '100445566700003' }, billingEmail: 'office@marinalegal.example',
    ...order([{ product: 'ARCHIVE', plan: 'Business', interval: 'year', seats: 20, amount: 6000 }]),
    issuedAt: ago(12), dueAt: ago(5), customerClaim: null, decision: null,
  },
  {
    id: 'bt_5', orderNumber: 'DF-47902', proforma: 'PF-64019938', status: 'approved',
    organisation: { name: 'Desert Rose Interiors', publicCode: 'ORG-5H4N', trn: '100112233400003' }, billingEmail: 'hello@desertrose.example',
    ...order([{ product: 'FLOW', plan: 'Starter', interval: 'year', seats: 2, amount: 960 }]),
    issuedAt: ago(15), dueAt: ago(8),
    customerClaim: { paidOn: ago(11), senderBank: 'Mashreq', reference: 'PF-64019938', proofFile: 'swift-copy.png' },
    decision: { by: 'Finance team', at: ago(10), amountReceived: 1008, bankReference: 'WIO-TRX-882193', valueDate: ago(11) },
  },
  {
    id: 'bt_6', orderNumber: 'DF-47855', proforma: 'PF-29884410', status: 'rejected',
    organisation: { name: 'Blue Dhow Tours', publicCode: 'ORG-8C7J', trn: null }, billingEmail: 'owner@bluedhow.example',
    ...order([{ product: 'SIGN', plan: 'Team', interval: 'month', seats: 2, amount: 160 }]),
    issuedAt: ago(20), dueAt: ago(13),
    customerClaim: { paidOn: ago(18), senderBank: 'FAB', reference: 'Blue Dhow', proofFile: null },
    decision: { by: 'Finance team', at: ago(9), reason: 'No matching funds received', note: 'Nothing on the statement for 14 days. Customer told by email.' },
  },
];
