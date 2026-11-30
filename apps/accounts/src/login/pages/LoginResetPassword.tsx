import { useCallback, useState } from "react";
import { Input } from "@docflow/ui";
import Template from "../Template";
import { FormField } from "../components/FormField";
import { SubmitButton } from "../components/SubmitButton";
import { useResetOnPageShow } from "../components/useResetOnPageShow";
import type { PageProps } from "./types";

export default function LoginResetPassword(props: PageProps<"login-reset-password.ftl">) {
  const { kcContext, i18n } = props;
  const { url, realm, auth, messagesPerField } = kcContext;
  const { msgStr } = i18n;

  const [isSubmitting, setIsSubmitting] = useState(false);
  useResetOnPageShow(useCallback(() => setIsSubmitting(false), []));

  const error = messagesPerField.existsError("username") ? messagesPerField.get("username") : undefined;

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      title={msgStr("resetPasswordTitle")}
      description={msgStr("resetPasswordSubtitle")}
      documentTitle={`${msgStr("resetPasswordTitle")} | ${realm.displayName || realm.name}`}
    >
      <form id="kc-reset-password-form" action={url.loginAction} method="post" noValidate onSubmit={() => setIsSubmitting(true)} className="space-y-3.5">
        <FormField id="username" label={msgStr("emailLabel")} error={error}>
          {a11y => (
            <Input
              {...a11y}
              name="username"
              type="email"
              autoFocus
              autoComplete="email"
              placeholder={msgStr("emailPlaceholder")}
              defaultValue={auth?.attemptedUsername ?? ""}
            />
          )}
        </FormField>
        <SubmitButton label={msgStr("resetPasswordButton")} busyLabel={msgStr("resetPasswordSending")} isSubmitting={isSubmitting} />
      </form>

      <p className="mt-3 text-center text-sm">
        <a href={url.loginUrl} className="inline-flex min-h-11 items-center font-medium">
          {msgStr("backToSignIn")}
        </a>
      </p>
    </Template>
  );
}
