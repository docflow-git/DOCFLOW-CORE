import { Panel } from '@/shared/ui';
import { aedFromFils, previewAmounts, previewBankLines, previewValidUntil } from '../preview';

/** Live picture of the proforma customers download. Sample amounts; bank lines and VAT come from the form. */
export function ProformaPreview({ vat, validityDays, bank }: { vat: string; validityDays: string; bank: { k: string; v: string }[] }) {
  const amounts = previewAmounts(vat);
  const lines = previewBankLines(bank);
  const validUntil = previewValidUntil(validityDays);

  return (
    <Panel title="Proforma preview">
      <div className="space-y-3 p-4">
        <p className="text-xs text-muted-foreground">How the PDF will look for a new bank-transfer order. Amounts are a sample. Bank lines and VAT follow this form.</p>
        <article className="rounded-xl border bg-white p-5 shadow-sm">
          <h3 className="text-center text-lg font-medium text-ink">Proforma Invoice</h3>
          <div className="mt-4 flex items-start justify-between gap-3 text-xs">
            <p className="font-medium text-ink">DocFlow</p>
            <div className="text-right text-muted-foreground">
              <p className="text-sm font-medium text-ink">DF-PF-PREVIEW</p>
              <p>Payment reference: DFP-PREVIEW01</p>
              <p>Valid until: {validUntil}</p>
            </div>
          </div>
          <table className="mt-4 w-full border-collapse text-xs">
            <thead>
              <tr className="bg-muted text-muted-foreground">
                <th className="px-2 py-2 text-left font-medium">Description</th>
                <th className="px-2 py-2 text-right font-medium">Net</th>
                <th className="px-2 py-2 text-right font-medium">VAT</th>
                <th className="px-2 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b">
                <td className="px-2 py-2">Sample product (monthly)</td>
                <td className="px-2 py-2 text-right">{amounts ? aedFromFils(amounts.net) : '—'}</td>
                <td className="px-2 py-2 text-right">{amounts ? aedFromFils(amounts.vat) : '—'}</td>
                <td className="px-2 py-2 text-right">{amounts ? aedFromFils(amounts.total) : '—'}</td>
              </tr>
            </tbody>
          </table>
          <div className="mt-4 space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Net value</span><span>{amounts ? aedFromFils(amounts.net) : '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Total VAT</span><span>{amounts ? aedFromFils(amounts.vat) : '—'}</span></div>
            <div className="flex justify-between border-t pt-2 text-sm font-medium"><span>Total amount</span><span>{amounts ? aedFromFils(amounts.total) : '—'}</span></div>
          </div>
          <section className="mt-5 border-t pt-4" aria-label="Bank account">
            <p className="text-sm font-medium text-ink">Bank account</p>
            <p className="mt-1 text-xs text-muted-foreground">Transfer the total amount to this account and write the payment reference on the transfer.</p>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
              <dt className="text-muted-foreground">Payment reference</dt>
              <dd className="font-medium">DFP-PREVIEW01</dd>
              {lines.map((line) => (
                <div key={line.k} className="contents">
                  <dt className="text-muted-foreground">{line.k}</dt>
                  <dd className="break-all font-medium">{line.v}</dd>
                </div>
              ))}
            </dl>
            {!lines.length && <p className="mt-2 text-xs text-muted-foreground">Add bank lines below and they will appear here.</p>}
          </section>
          <p className="mt-5 text-center text-[11px] text-muted-foreground">This is a computer-generated proforma invoice; no signature is required.</p>
        </article>
      </div>
    </Panel>
  );
}
