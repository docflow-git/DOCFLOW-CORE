import { useCallback, useEffect, useRef, useState } from "react";
import { Input } from "@docflow/ui";
import Template from "../Template";
import { FormField } from "../components/FormField";
import { OtpInput } from "../components/OtpInput";
import { SubmitButton } from "../components/SubmitButton";
import { useResetOnPageShow } from "../components/useResetOnPageShow";
import { kcSanitize } from "keycloakify/lib/kcSanitize";
import type { PageProps } from "./types";
import { trackRegistrationAccepted } from "../analytics";

/**
 * Required action VERIFY_EMAIL_OTP (infra/keycloak/extensions/email-otp): the user types the 6-digit code we emailed.
 * Three forms post to the same Keycloak URL and differ by the `action` field: verify (default), resend, change-email.
 */
export default function LoginEmailOtp(props: PageProps<"login-email-otp.ftl">) {
  const { kcContext, i18n } = props;
  const { url, realm, messagesPerField, otpEmail, otpCodeLength, otpResendIn, otpCanChangeEmail, otpChangingEmail } = kcContext;
  const { msgStr } = i18n;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendIn, setResendIn] = useState(Math.max(0, Number(otpResendIn) || 0));
  const [changingEmail, setChangingEmail] = useState(otpChangingEmail === true);
  const formRef = useRef<HTMLFormElement>(null);
  useResetOnPageShow(useCallback(() => setIsSubmitting(false), []));
  useEffect(() => trackRegistrationAccepted(), []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn(s => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  const codeError = messagesPerField.existsError("code") ? messagesPerField.get("code") : undefined;
  const emailError = messagesPerField.existsError("email") ? messagesPerField.get("email") : undefined;
  const length = Number(otpCodeLength) || 6;
  const mm = Math.floor(resendIn / 60);
  const ss = String(resendIn % 60).padStart(2, "0");

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      title={msgStr("emailOtpTitle")}
      description={
        <p>
          {msgStr("emailOtpSentTo")}
          <strong className="mt-0.5 block font-medium text-foreground [overflow-wrap:anywhere]" dir="ltr">
            {otpEmail}
          </strong>
        </p>
      }
      documentTitle={`${msgStr("emailOtpTitle")} | ${realm.displayName || realm.name}`}
    >
      <div className="space-y-6">
        <form
          ref={formRef}
          id="kc-email-otp-form"
          action={url.loginAction}
          method="post"
          noValidate
          onSubmit={e => {
            if (isSubmitting) e.preventDefault();
            else setIsSubmitting(true);
          }}
          className="space-y-5"
        >
          <input type="hidden" name="action" value="verify" />
          <div className="space-y-2">
            <p id="code-label" className="text-sm font-medium">
              {msgStr("emailOtpCodeLabel")}
            </p>
            <OtpInput
              name="code"
              length={length}
              labelId="code-label"
              describedBy={codeError ? "code-error code-hint" : "code-hint"}
              invalid={codeError !== undefined}
              autoFocus={!changingEmail}
              digitLabel={i => msgStr("emailOtpDigitLabel", String(i + 1), String(length))}
              onComplete={() => formRef.current?.requestSubmit()}
            />
            {codeError ? <p id="code-error" className="text-sm text-destructive" dangerouslySetInnerHTML={{ __html: kcSanitize(codeError) }} /> : null}
            <p id="code-hint" className="text-xs text-muted-foreground">
              {msgStr("emailOtpExpiryHint")}
            </p>
          </div>
          <SubmitButton label={msgStr("emailOtpVerifyButton")} busyLabel={msgStr("emailOtpVerifying")} isSubmitting={isSubmitting} />
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-sm">
          <form action={url.loginAction} method="post" className="flex flex-wrap items-center gap-x-1.5 text-muted-foreground">
            <input type="hidden" name="action" value="resend" />
            <span>{msgStr("emailOtpNotReceived")}</span>
            {resendIn > 0 ? (
              <span aria-live="polite" className="tabular-nums">
                {msgStr("emailOtpResendIn", `${mm}:${ss}`)}
              </span>
            ) : (
              <button type="submit" className="inline-flex min-h-9 items-center font-medium text-primary underline underline-offset-4 hover:text-primary-hover">
                {msgStr("emailOtpResendButton")}
              </button>
            )}
          </form>
          {otpCanChangeEmail && !changingEmail ? (
            <button type="button" onClick={() => setChangingEmail(true)} className="inline-flex min-h-9 items-center font-medium text-primary hover:text-primary-hover">
              {msgStr("emailOtpUseDifferentEmail")}
            </button>
          ) : null}
        </div>

        {otpCanChangeEmail && changingEmail ? (
          <form action={url.loginAction} method="post" noValidate className="df-fade-up space-y-3 rounded-xl border border-border bg-accent/40 p-4">
            <input type="hidden" name="action" value="change-email" />
            <FormField id="email" label={msgStr("emailOtpNewEmailLabel")} error={emailError}>
              {a11y => <Input {...a11y} name="email" type="email" autoComplete="email" required autoFocus placeholder={msgStr("emailPlaceholder")} />}
            </FormField>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="inline-flex h-10 items-center rounded-xl bg-brand-gradient px-5 text-sm font-medium text-primary-foreground hover:brightness-110">
                {msgStr("emailOtpSendToNewEmail")}
              </button>
              <button type="button" onClick={() => setChangingEmail(false)} className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-medium text-foreground hover:bg-accent">
                {msgStr("cancelButton")}
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </Template>
  );
}
