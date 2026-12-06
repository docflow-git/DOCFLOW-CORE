import { cn } from "@docflow/ui";

/** DocFlow mark (violet gradient orb, as on docflow.ae) + light wordmark. `tone="light"` is for the dark brand panel. */
export function DocFlowLogo({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id="df-orb" cx="0.3" cy="0.25" r="0.9">
            <stop offset="0" stopColor="#c4aef5" />
            <stop offset="0.55" stopColor="#8765d7" />
            <stop offset="1" stopColor="#5b3bc2" />
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill="url(#df-orb)" />
      </svg>
      <span className={cn("text-[28px] font-light leading-none tracking-tight", tone === "light" ? "text-white" : "text-foreground")}>
        DocFlow
      </span>
    </div>
  );
}
