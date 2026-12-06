import * as React from 'react';
import * as D from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '../lib/cn';

export const Sheet = D.Root;
export const SheetTrigger = D.Trigger;
export const SheetTitle = D.Title;
export const SheetDescription = D.Description;

/** Right-hand side panel built on Radix Dialog. */
export const SheetContent = React.forwardRef<React.ElementRef<typeof D.Content>, React.ComponentPropsWithoutRef<typeof D.Content>>(
  ({ className, children, ...p }, ref) => (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-ink/50" />
      <D.Content ref={ref} className={cn('fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col gap-4 border-l bg-background p-6 shadow-lg', className)} {...p}>
        {children}
        <D.Close className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Close">
          <X className="h-4 w-4" />
        </D.Close>
      </D.Content>
    </D.Portal>
  ),
);
SheetContent.displayName = 'SheetContent';
