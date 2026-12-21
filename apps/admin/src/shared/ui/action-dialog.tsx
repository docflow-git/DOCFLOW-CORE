import { useEffect, useState } from 'react';
import { useAction } from '../lib/useAsync';
import { Button } from './button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './dialog';
import { Field } from './form-parts';
import { Notice } from './notice';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  /** Ask for a written reason; the button stays off until it has `minLength` characters. */
  reason?: { label: string; help: string; minLength: number };
  /** Resolve to close the dialog; throw to show the message and stay open. */
  onConfirm: (reason: string) => Promise<unknown>;
}

/** Confirm a write: the button disables while the request runs (no double submit), errors stay visible, a reason can be required. */
export function ActionDialog({ open, onClose, title, description, confirmLabel, destructive, reason, onConfirm }: Props) {
  const [text, setText] = useState('');
  const { pending, error, run, clearError } = useAction();
  useEffect(() => { if (open) { setText(''); clearError(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const short = !!reason && text.trim().length < reason.minLength;
  const go = () => void run(async () => { await onConfirm(text.trim()); onClose(); });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
        {reason && (
          <Field id="action-reason" label={reason.label} help={reason.help}>
            <textarea id="action-reason" rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </Field>
        )}
        {error && <Notice kind="error">{error}</Notice>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button variant={destructive ? 'destructive' : 'default'} onClick={go} disabled={pending || short}>{pending ? 'Working…' : confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
