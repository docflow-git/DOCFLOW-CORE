import { useEffect, useId, useRef } from "react";
import { Check, Circle, Info, X } from "lucide-react";
import { cn } from "@docflow/ui";
import type { PasswordRule } from "./passwordRules";
import type { I18n } from "../i18n";

/**
 * The ⓘ button next to the Password label and the popover it opens with the realm's password rules (live ticks).
 * Disclosure pattern: aria-expanded/aria-controls; closes on Escape (focus back to the button) and on a click outside.
 */
export function PasswordRulesInfo(props: { rules: PasswordRule[]; password: string; email: string; open: boolean; onOpenChange: (open: boolean) => void; i18n: I18n }) {
  const { rules, password, email, open, onOpenChange, i18n } = props;
  const { msgStr } = i18n;
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onOpenChange(false);
        buttonRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !buttonRef.current?.contains(t)) onOpenChange(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, onOpenChange]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={msgStr("passwordRulesButton")}
        className={cn(
          "absolute end-0 top-0 inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-foreground",
          open && "bg-accent text-foreground"
        )}
      >
        <Info className="h-4 w-4" aria-hidden="true" />
      </button>
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="region"
          aria-label={msgStr("passwordRulesLabel")}
          className="df-fade-up absolute end-0 top-8 z-20 w-72 rounded-xl border border-border bg-card p-4 shadow-[0_20px_50px_-12px_rgb(39_31_54/0.25)]"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">{msgStr("passwordRulesTitle")}</p>
            <button type="button" onClick={() => { onOpenChange(false); buttonRef.current?.focus(); }} aria-label={msgStr("closeLabel")} className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <ul className="space-y-1.5 text-[13px]">
            {rules.map(rule => {
              const ok = rule.ok(password, email) && password.length > 0;
              return (
                <li key={rule.id} className={cn("flex items-center gap-2", ok ? "text-success" : "text-muted-foreground")}>
                  {ok ? <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3} aria-hidden="true" /> : <Circle className="h-3 w-3 shrink-0" aria-hidden="true" />}
                  <span>
                    {rule.label}
                    <span className="sr-only">{ok ? ` (${msgStr("pwRuleMet")})` : ""}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </>
  );
}

/** Thin bar under the password: how many rules are met. Hidden until the user types. */
export function PasswordStrength(props: { rules: PasswordRule[]; password: string; email: string; i18n: I18n }) {
  const { rules, password, email, i18n } = props;
  if (!password) return null;
  const met = rules.filter(r => r.ok(password, email)).length;
  const ratio = rules.length ? met / rules.length : 1;
  const tone = ratio === 1 ? "bg-emerald-500" : ratio >= 0.6 ? "bg-amber-400" : "bg-red-500";
  const label = ratio === 1 ? i18n.msgStr("pwStrong") : i18n.msgStr("pwRulesProgress", String(met), String(rules.length));
  return (
    <div className="mt-2 flex items-center gap-3" aria-live="polite">
      <div className="flex flex-1 gap-1" aria-hidden="true">
        {rules.map((r, i) => (
          <span key={r.id} className={cn("h-1 flex-1 rounded-full transition-colors", i < met ? tone : "bg-border")} />
        ))}
      </div>
      <span className={cn("text-xs", ratio === 1 ? "text-success" : "text-muted-foreground")}>{label}</span>
    </div>
  );
}
