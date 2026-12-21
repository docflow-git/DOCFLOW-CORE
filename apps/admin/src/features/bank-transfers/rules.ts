/** Approval rules the screen mirrors (the API enforces them again). Pure, unit-tested. Money in fils via integer maths. */
const fils = (v: string) => { const [i, f = ''] = v.trim().split('.'); return Number(i) * 100 + Number((f + '00').slice(0, 2)); };

/** At or above the threshold a second, different person must approve. */
export const needsSecondApproval = (amountDue: string, threshold: string | null | undefined) => !!threshold && fils(amountDue) >= fils(threshold);

export interface ApproveCheck { blocked: string | null; excess: boolean; short: boolean }

export function approveCheck(o: {
  status: string; amountDue: string; confirmed: string; referenceMatched: boolean; creditExcess: boolean;
  openExceptions: number; scanStatus: string | null; iApprovedFirst: boolean;
}): ApproveCheck {
  const valid = /^\d{1,9}(\.\d{1,2})?$/.test(o.confirmed);
  const diff = valid ? fils(o.confirmed) - fils(o.amountDue) : 0;
  const excess = valid && diff > 0; const short = valid && diff < 0;
  let blocked: string | null = null;
  if (!['receipt_submitted', 'awaiting_second_approval'].includes(o.status)) blocked = 'Only a proforma with a receipt can be approved.';
  else if (o.openExceptions > 0) blocked = 'Resolve the open exceptions first.';
  else if (!o.scanStatus) blocked = 'There is no receipt to approve.';
  else if (o.scanStatus !== 'clean') blocked = 'The receipt has not passed the security scan.';
  else if (o.iApprovedFirst) blocked = 'You gave the first approval. A different person must give the second.';
  else if (!valid) blocked = 'Enter the amount that reached the bank, like 1250.00.';
  else if (!o.referenceMatched) blocked = 'Confirm the payment reference matches the bank statement.';
  else if (short) blocked = 'The amount is less than the invoice. It will go to the exceptions queue.';
  else if (excess && !o.creditExcess) blocked = 'The amount is more than the invoice. Tick “credit the excess to the wallet” to approve.';
  return { blocked, excess, short };
}
