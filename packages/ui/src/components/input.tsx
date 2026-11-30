import * as React from "react";
import { cn } from "../lib";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "block h-11 w-full rounded-xl border border-input bg-background px-4 text-base text-foreground placeholder:text-placeholder focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring/40 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:outline-destructive sm:text-[15px]",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";
