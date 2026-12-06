import { useCallback, useState } from "react";
import { Button, Checkbox } from "@docflow/ui";
import Template from "../Template";
import { FormField } from "../components/FormField";
import { PasswordInput } from "../components/PasswordInput";
import { SubmitButton } from "../components/SubmitButton";
import { useResetOnPageShow } from "../components/useResetOnPageShow";
import type { PageProps } from "./types";

export default function LoginUpdatePassword(props: PageProps<"login-update-password.ftl">) {
  const { kcContext, i18n } = props;
  const { url, realm, messagesPerField, isAppInitiatedAction } = kcContext;
  const { msgStr } = i18n;

  const [isSubmitting, setIsSubmitting] = useState(false);
  useResetOnPageShow(useCallback(() => setIsSubmitting(false), []));

  const errorOf = (name: string) => (messagesPerField.existsError(name) ? messagesPerField.get(name) : undefined);
  const hint = msgStr("passwordHintGeneric");

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      title={msgStr("updatePasswordTitle")}
      description={msgStr("updatePasswordSubtitle")}
      documentTitle={`${msgStr("updatePasswordTitle")} | ${realm.displayName || realm.name}`}
    >
      <form id="kc-passwd-update-form" action={url.loginAction} method="post" noValidate onSubmit={() => setIsSubmitting(true)} className="space-y-3.5">
        <FormField id="password-new" label={msgStr("newPasswordLabel")} error={errorOf("password")} hint={hint}>
          {a11y => <PasswordInput {...a11y} name="password-new" i18n={i18n} autoFocus autoComplete="new-password" placeholder={msgStr("newPasswordPlaceholder")} />}
        </FormField>
        <FormField id="password-confirm" label={msgStr("confirmPasswordLabel")} error={errorOf("password-confirm")}>
          {a11y => <PasswordInput {...a11y} name="password-confirm" i18n={i18n} autoComplete="new-password" placeholder={msgStr("confirmPasswordPlaceholder")} />}
        </FormField>

        <label htmlFor="logout-sessions" className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <Checkbox id="logout-sessions" name="logout-sessions" value="on" defaultChecked />
          {msgStr("logoutOtherSessionsLabel")}
        </label>

        <SubmitButton label={msgStr("updatePasswordButton")} busyLabel={msgStr("updatePasswordSaving")} isSubmitting={isSubmitting} />
        {isAppInitiatedAction ? (
          <Button type="submit" name="cancel-aia" value="true" variant="outline" className="w-full" formNoValidate>
            {msgStr("cancelButton")}
          </Button>
        ) : null}
      </form>
    </Template>
  );
}
