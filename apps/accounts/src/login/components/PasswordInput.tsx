import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@docflow/ui";
import type { FieldA11y } from "./FormField";
import type { I18n } from "../i18n";

/** Password field with a show/hide toggle at the inline end (mirrors in RTL). */
export function PasswordInput(
  props: FieldA11y & { name: string; i18n: I18n; autoComplete: string } & Pick<InputHTMLAttributes<HTMLInputElement>, "placeholder" | "autoFocus" | "onChange" | "required">
) {
  const { i18n, ...inputProps } = props;
  const [visible, setVisible] = useState(false);
  const label = i18n.msgStr(visible ? "hidePassword" : "showPassword");
  return (
    <div className="relative">
      <Input type={visible ? "text" : "password"} className="pe-12" {...inputProps} />
      <button
        type="button"
        onClick={() => setVisible(v => !v)}
        aria-label={label}
        aria-pressed={visible}
        aria-controls={props.id}
        className="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
      >
        {visible ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
      </button>
    </div>
  );
}
