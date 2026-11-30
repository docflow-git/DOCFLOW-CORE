import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib";

const alertVariants = cva("flex gap-3 rounded-xl border p-3.5 text-sm [&>svg]:mt-0.5 [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0", {
  variants: {
    variant: {
      error: "border-destructive-border bg-destructive-soft text-destructive",
      success: "border-success-border bg-success-soft text-success",
      info: "border-info-border bg-info-soft text-info",
      warning: "border-warning-border bg-warning-soft text-warning"
    }
  },
  defaultVariants: { variant: "info" }
});

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof alertVariants> {}

/** Errors use role="alert" (announced at once); the other kinds use role="status". */
export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(({ className, variant, ...props }, ref) => (
  <div
    ref={ref}
    role={variant === "error" ? "alert" : "status"}
    className={cn(alertVariants({ variant }), className)}
    {...props}
  />
));
Alert.displayName = "Alert";

export const AlertDescription = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn("min-w-0 flex-1", className)} {...props} />
);
AlertDescription.displayName = "AlertDescription";
