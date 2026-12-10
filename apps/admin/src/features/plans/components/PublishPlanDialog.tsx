import { useState } from 'react';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui';
import { useAppDispatch } from '@/app/store';
import { intervalText, money, publishPlan, type Plan } from '../api';
import { patchPlans } from '../slice';

/** draft -> live. Plans live only in DocFlow, so there is nothing to connect: publishing just puts the plan on sale. */
export function PublishPlanDialog({ plan, productName, onClose }: { plan: Plan; productName: string; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const publish = async () => {
    setBusy(true);
    setError(null);
    try {
      dispatch(patchPlans({ id: plan.id, changes: await publishPlan(plan.id) }));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish the plan');
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publish {plan.name}</DialogTitle>
          <DialogDescription>This puts the plan on sale. You can still change its price later; a new price applies to new subscribers only.</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-lg bg-muted px-4 py-3 text-sm">
          <dt className="text-muted-foreground">Product</dt><dd className="font-medium">{productName}</dd>
          <dt className="text-muted-foreground">Plan</dt><dd className="font-medium">{plan.name} <span className="font-normal text-muted-foreground">({plan.code})</span></dd>
          <dt className="text-muted-foreground">Price</dt>
          <dd className="font-medium">{Number(plan.priceAmount) === 0 ? 'Free' : `${money(plan.priceAmount, plan.currency)} ${intervalText(plan)}`}<span className="font-normal text-muted-foreground">{Number(plan.priceAmount) === 0 ? '' : plan.vatInclusive ? ' · incl. VAT' : ' · excl. VAT'}</span></dd>
          <dt className="text-muted-foreground">Max users</dt><dd className="font-medium">{plan.maxUsers ?? 'Unlimited'}</dd>
        </dl>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={() => void publish()} disabled={busy}>{busy ? 'Publishing…' : 'Publish plan'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
