import * as React from 'react';
import { cn } from '../lib/cn';

type DivProps = React.HTMLAttributes<HTMLDivElement>;
export const Card = React.forwardRef<HTMLDivElement, DivProps>(({ className, ...p }, ref) => (
  <div ref={ref} className={cn('rounded-xl border border-border/70 bg-card text-card-foreground shadow-[0_1px_2px_rgba(39,31,54,0.04)]', className)} {...p} />
));
Card.displayName = 'Card';
export const CardHeader = React.forwardRef<HTMLDivElement, DivProps>(({ className, ...p }, ref) => (
  <div ref={ref} className={cn('flex flex-col space-y-1.5 p-6', className)} {...p} />
));
CardHeader.displayName = 'CardHeader';
export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(({ className, ...p }, ref) => (
  <h3 ref={ref} className={cn('text-2xl font-semibold leading-none tracking-tight', className)} {...p} />
));
CardTitle.displayName = 'CardTitle';
export const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(({ className, ...p }, ref) => (
  <p ref={ref} className={cn('text-sm text-muted-foreground', className)} {...p} />
));
CardDescription.displayName = 'CardDescription';
export const CardContent = React.forwardRef<HTMLDivElement, DivProps>(({ className, ...p }, ref) => (
  <div ref={ref} className={cn('p-6 pt-0', className)} {...p} />
));
CardContent.displayName = 'CardContent';
