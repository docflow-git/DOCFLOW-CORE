import { useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Input, Label, Select } from '@/shared/ui';
import { useAppDispatch } from '@/app/store';
import { inviteStaff, type StaffRole } from '../api';
import { addStaff } from '../slice';

export const roleLabel: Record<StaffRole, string> = { platform_admin: 'Platform admin', support: 'Support' };
const roleHint: Record<StaffRole, string> = {
  platform_admin: 'Full access to the admin dashboard.',
  support: 'Help customers and view data.',
};

export function InviteStaffDialog({ existingEmails }: { existingEmails: string[] }) {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffRole>('support');
  const clean = email.trim().toLowerCase();
  const formatOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean);
  const duplicate = existingEmails.includes(clean);
  const valid = formatOk && !duplicate;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reset = () => { setEmail(''); setRole('support'); setError(null); setBusy(false); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      dispatch(addStaff(await inviteStaff({ email: clean, role })));
      setOpen(false);
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the invitation');
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild><Button><UserPlus className="h-4 w-4" /> Invite staff</Button></DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Invite staff</DialogTitle>
            <DialogDescription>They will get an email to set up their admin account.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="s-email">Email</Label>
            <Input id="s-email" type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@docflow.ae" />
            {duplicate && <p className="text-xs text-destructive">This person is already on the team.</p>}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-role">Role</Label>
            <Select id="s-role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
              <option value="support">Support</option><option value="platform_admin">Platform admin</option>
            </Select>
            <p className="text-xs text-muted-foreground">{roleHint[role]}</p>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={!valid || busy}>{busy ? 'Sending…' : 'Send invite'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
