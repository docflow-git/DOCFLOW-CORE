import type { ReactNode } from "react";
import { Label } from "@docflow/ui";
import { kcSanitize } from "keycloakify/lib/kcSanitize";

export type FieldA11y = {
  id: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
};

/** Label + control + hint + error, with the error and hint linked to the control through aria-describedby. */
export function FormField(props: {
  id: string;
  label: ReactNode;
  /** Error text from Keycloak (may contain safe HTML). */
  error?: string;
  hint?: ReactNode;
  /** Extra element ids that describe the control (for example a global alert). */
  describedBy?: string;
  children: (a11y: FieldA11y) => ReactNode;
}) {
  const { id, label, error, hint, describedBy, children } = props;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const ids = [error ? errorId : undefined, hint ? hintId : undefined, describedBy].filter(Boolean).join(" ");
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      {children({ id, "aria-invalid": error || describedBy ? true : undefined, "aria-describedby": ids || undefined })}
      {error ? <p id={errorId} className="text-sm text-destructive" dangerouslySetInnerHTML={{ __html: kcSanitize(error) }} /> : null}
      {hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
