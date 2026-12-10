import { LoaderCircle } from "lucide-react";
import { Button } from "@docflow/ui";

/** Primary submit button: disabled with a spinner while submitting, so the form cannot be sent twice. */
export function SubmitButton(props: { label: string; busyLabel: string; isSubmitting: boolean }) {
  const { label, busyLabel, isSubmitting } = props;
  return (
    <Button type="submit" className="h-12 w-full rounded-xl" disabled={isSubmitting} aria-busy={isSubmitting}>
      {isSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {isSubmitting ? busyLabel : label}
    </Button>
  );
}
