import { useCallback, useState } from "react";
import { Input, Label } from "@docflow/ui";
import Template from "../Template";
import { FormField } from "../components/FormField";
import { SubmitButton } from "../components/SubmitButton";
import { useResetOnPageShow } from "../components/useResetOnPageShow";
import type { PageProps } from "./types";

export default function LoginOtp(props: PageProps<"login-otp.ftl">) {
  const { kcContext, i18n } = props;
  const { url, realm, otpLogin, messagesPerField } = kcContext;
  const { msgStr } = i18n;

  const [isSubmitting, setIsSubmitting] = useState(false);
  useResetOnPageShow(useCallback(() => setIsSubmitting(false), []));

  const error = messagesPerField.existsError("totp") ? messagesPerField.get("totp") : undefined;
  const credentials = otpLogin.userOtpCredentials;

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      title={msgStr("otpTitle")}
      description={msgStr("otpSubtitle")}
      documentTitle={`${msgStr("otpTitle")} | ${realm.displayName || realm.name}`}
    >
      <form id="kc-otp-login-form" action={url.loginAction} method="post" noValidate onSubmit={() => setIsSubmitting(true)} className="space-y-4">
        {credentials.length > 1 ? (
          <fieldset className="space-y-1">
            <Label asChild>
              <legend>{msgStr("otpDeviceLabel")}</legend>
            </Label>
            {credentials.map(credential => (
              <label key={credential.id} htmlFor={`otp-credential-${credential.id}`} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input
                  type="radio"
                  id={`otp-credential-${credential.id}`}
                  name="selectedCredentialId"
                  value={credential.id}
                  defaultChecked={credential.id === otpLogin.selectedCredentialId}
                  className="h-5 w-5 accent-[var(--color-primary)]"
                />
                {credential.userLabel}
              </label>
            ))}
          </fieldset>
        ) : null}

        <FormField id="otp" label={msgStr("otpCodeLabel")} error={error}>
          {a11y => (
            <Input
              {...a11y}
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              placeholder={msgStr("totpCodePlaceholder")}
              className="tracking-widest"
            />
          )}
        </FormField>

        <SubmitButton label={msgStr("otpButton")} busyLabel={msgStr("otpVerifying")} isSubmitting={isSubmitting} />
        <input type="hidden" name="login" value="Verify" />
      </form>
    </Template>
  );
}
