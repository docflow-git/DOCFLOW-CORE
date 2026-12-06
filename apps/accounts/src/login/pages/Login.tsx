import { useCallback, useState } from "react";
import { Checkbox, Input } from "@docflow/ui";
import Template from "../Template";
import { FormField } from "../components/FormField";
import { PasswordInput } from "../components/PasswordInput";
import { SubmitButton } from "../components/SubmitButton";
import { useResetOnPageShow } from "../components/useResetOnPageShow";
import type { PageProps } from "./types";

export default function Login(props: PageProps<"login.ftl">) {
  const { kcContext, i18n } = props;
  const { realm, url, usernameHidden, login, auth, messagesPerField, registrationDisabled, message } = kcContext;
  const { msgStr } = i18n;

  const [isSubmitting, setIsSubmitting] = useState(false);
  useResetOnPageShow(useCallback(() => setIsSubmitting(false), []));

  // Keycloak reports a wrong login on both fields at once; the alert above the form carries the text.
  const credentialsInvalid = messagesPerField.existsError("username", "password");
  const alertId = credentialsInvalid && message ? "df-message" : undefined;
  const canRegister = realm.password && realm.registrationAllowed && !registrationDisabled;

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      title={msgStr("signInTitle")}
      description={msgStr(realm.name === "docflow-admin" ? "adminSignInSubtitle" : "signInSubtitle")}
      documentTitle={`${msgStr("signInTitle")} | ${realm.displayName || realm.name}`}
    >
      {realm.password ? (
        <form id="kc-form-login" action={url.loginAction} method="post" onSubmit={() => setIsSubmitting(true)} className="space-y-4">
          {!usernameHidden ? (
            <FormField id="username" label={msgStr("emailLabel")} describedBy={alertId}>
              {a11y => (
                <Input
                  {...a11y}
                  name="username"
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  autoFocus
                  placeholder={msgStr("emailPlaceholder")}
                  defaultValue={login.username ?? ""}
                />
              )}
            </FormField>
          ) : null}

          <FormField id="password" label={msgStr("passwordLabel")} describedBy={alertId}>
            {a11y => <PasswordInput {...a11y} name="password" i18n={i18n} autoComplete="current-password" placeholder={msgStr("passwordPlaceholder")} />}
          </FormField>

          {(realm.rememberMe && !usernameHidden) || realm.resetPasswordAllowed ? (
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              {realm.rememberMe && !usernameHidden ? (
                <label htmlFor="rememberMe" className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                  <Checkbox id="rememberMe" name="rememberMe" defaultChecked={!!login.rememberMe} />
                  {msgStr("rememberMeLabel")}
                </label>
              ) : (
                <span />
              )}
              {realm.resetPasswordAllowed ? (
                <a href={url.loginResetCredentialsUrl} className="inline-flex min-h-11 items-center text-sm font-medium">
                  {msgStr("forgotPasswordLink")}
                </a>
              ) : null}
            </div>
          ) : null}

          <input type="hidden" id="id-hidden-input" name="credentialId" value={auth.selectedCredential ?? ""} />
          <SubmitButton label={msgStr("signInButton")} busyLabel={msgStr("signingInButton")} isSubmitting={isSubmitting} />
        </form>
      ) : null}

      {canRegister ? (
        <p className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-sm text-muted-foreground">
          {msgStr("newToDocflow")}
          <a href={url.registrationUrl} className="inline-flex min-h-11 items-center font-medium">
            {msgStr("createAccountLink")}
          </a>
        </p>
      ) : null}
    </Template>
  );
}
