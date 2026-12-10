import { useId } from "react";
import { cn } from "@docflow/ui";

/** DocFlow mark (violet gradient orb, as on docflow.ae) + light wordmark. `tone="light"` is for the dark brand panel. */
export function DocFlowLogo({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  // Unique per instance: with a shared id, a hidden copy (desktop panel on mobile) would take the gradient with it.
  const gradientId = `df-orb-${useId().replace(/:/g, "")}`;
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id={gradientId} cx="0.3" cy="0.25" r="0.9">
            <stop offset="0" stopColor="#c4aef5" />
            <stop offset="0.55" stopColor="#8765d7" />
            <stop offset="1" stopColor="#5b3bc2" />
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill={`url(#${gradientId})`} />
      </svg>
      <span className={cn("text-[28px] font-light leading-none tracking-tight", tone === "light" ? "text-white" : "text-foreground")}>
        DocFlow
      </span>
    </div>
  );
}

/**
 * The DocFlow logo image (apps/accounts/public/DocFlow_Logo.png: violet orb + WHITE wordmark on transparent), for dark or
 * coloured backgrounds such as the sign-in panel. On white use <DocFlowLogo /> instead: the white wordmark would vanish.
 */
export function DocFlowLogoImage({ className }: { className?: string }) {
  return <img src={`${import.meta.env.BASE_URL}DocFlow_Logo.png`} alt="DocFlow" width={1192} height={332} className={cn("h-10 w-auto select-none", className)} draggable={false} />;
}
