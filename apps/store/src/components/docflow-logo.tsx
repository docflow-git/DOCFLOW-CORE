import { cn } from "@docflow/ui";

/** DocFlow mark (violet gradient orb) + wordmark, for pages that belong to no single product. */
export function DocFlowLogo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <svg width="30" height="30" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id="df-store-orb" cx="0.3" cy="0.25" r="0.9">
            <stop offset="0" stopColor="#c4aef5" />
            <stop offset="0.55" stopColor="#8765d7" />
            <stop offset="1" stopColor="#5b3bc2" />
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="20" fill="url(#df-store-orb)" />
      </svg>
      <span className="text-2xl font-light leading-none tracking-tight">DocFlow</span>
    </span>
  );
}
