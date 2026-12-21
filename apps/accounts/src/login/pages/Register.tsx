import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { Checkbox, Input } from "@docflow/ui";
import Template from "../Template";
import { FormField } from "../components/FormField";
import { PasswordInput } from "../components/PasswordInput";
import { SubmitButton } from "../components/SubmitButton";
import { useResetOnPageShow } from "../components/useResetOnPageShow";
import { passwordRules, splitFullName } from "../components/passwordRules";
import { PasswordRulesInfo, PasswordStrength } from "../components/PasswordRulesInfo";
import type { PageProps } from "./types";
import { clearRegistrationPending, markRegistrationSubmitted } from "../analytics";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type ClientErrors = Partial<Record<"fullName" | "email" | "password" | "password-confirm" | "termsAccepted", string>>;

/**
 * Create account: Full name, Email, Password, Confirm password, Terms. No organisation (created later in My Dashboard).
 *
 * The form posts straight to Keycloak (url.registrationAction); the password never goes through Core. Keycloak checks
 * everything again on the server: user profile, password policy, terms (registration flow "docflow registration") and,
 * on invites, that the email matches the login_hint (step "docflow-invite-email"). After it, Keycloak emails a 6-digit
 * code (required action VERIFY_EMAIL_OTP) and then returns to the app's redirect_uri.
 */
export default function Register(props: PageProps<"register.ftl">) {
  const { kcContext, i18n } = props;
  const { realm, url, profile, messagesPerField, passwordPolicies, properties, inviteEmail } = kcContext;
  const { msgStr } = i18n;

  const attrs = profile.attributesByName;
  const serverError = (name: string) => (messagesPerField.existsError(name) ? messagesPerField.get(name) : undefined);

  // After a server-side error Keycloak sends back what was typed (never the password).
  const initialFullName = [attrs.firstName?.value, attrs.lastName?.value].filter(Boolean).join(" ");
  const lockedEmail = inviteEmail?.trim() || undefined;
  const initialEmail = lockedEmail ?? attrs.email?.value ?? "";

  const [fullName, setFullName] = useState(initialFullName);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errors, setErrors] = useState<ClientErrors>({});
  const [rulesOpen, setRulesOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useResetOnPageShow(useCallback(() => setIsSubmitting(false), []));
  useEffect(() => clearRegistrationPending(), []);

  const rules = useMemo(() => passwordRules(passwordPolicies, (key, ...args) => msgStr(key, ...args)), [passwordPolicies, msgStr]);
  const { firstName, lastName } = splitFullName(fullName);

  const nameError = errors.fullName ?? serverError("firstName") ?? serverError("lastName");
  const emailError = errors.email ?? serverError("email") ?? serverError("username");
  const passwordError = errors.password ?? serverError("password");
  const confirmError = errors["password-confirm"] ?? serverError("password-confirm");
  const termsError = errors.termsAccepted ?? serverError("termsAccepted");

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    const data = new FormData(e.currentTarget);
    const confirm = String(data.get("password-confirm") ?? "");
    const next: ClientErrors = {};
    if (!firstName) next.fullName = msgStr("fullNameRequired");
    // Browsers autofill a saved email here when the email field is locked (invites): a name is never an email.
    else if (fullName.includes("@")) next.fullName = msgStr("fullNameNotEmail");
    if (!EMAIL_RE.test(email.trim())) next.email = msgStr("invalidEmailMessage");
    if (!password) next.password = msgStr("missingPasswordMessage");
    else if (rules.some(r => !r.ok(password, email))) next.password = msgStr("passwordRulesNotMet");
    if (password && confirm !== password) next["password-confirm"] = msgStr("notMatchPasswordMessage");
    if (!termsAccepted) next.termsAccepted = msgStr("termsRequired");

    if (Object.keys(next).length > 0) {
      e.preventDefault();
      setErrors(next);
      if (next.password && password) setRulesOpen(true);
      const firstInvalid = (["fullName", "email", "password", "password-confirm", "termsAccepted"] as const).find(k => next[k]);
      if (firstInvalid) formRef.current?.querySelector<HTMLElement>(`#${firstInvalid}`)?.focus();
      return;
    }
    markRegistrationSubmitted();
    setIsSubmitting(true);
  };

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      title={msgStr("createAccountTitle")}
      description={
        <p className="flex flex-wrap items-center gap-x-1.5">
          {lockedEmail ? msgStr("createAccountInviteSubtitle") : msgStr("alreadyHaveAccount")}
          <a href={url.loginUrl} className="font-medium underline underline-offset-4">
            {msgStr(lockedEmail ? "signInInsteadLink" : "signInLink")}
          </a>
        </p>
      }
      documentTitle={`${msgStr("createAccountTitle")} | ${realm.displayName || realm.name}`}
    >
      <form ref={formRef} id="kc-register-form" action={url.registrationAction} method="post" noValidate onSubmit={onSubmit} className="space-y-3.5">
        <FormField id="fullName" label={msgStr("fullNameLabel")} error={nameError}>
          {a11y => (
            <Input
              {...a11y}
              type="text"
              autoComplete="name"
              placeholder={msgStr("fullNamePlaceholder")}
              value={fullName}
              required
              maxLength={255}
              onChange={e => {
                setFullName(e.target.value);
                setErrors(x => ({ ...x, fullName: undefined }));
              }}
            />
          )}
        </FormField>
        {/* Keycloak's user profile has firstName + lastName: first word, then the rest. */}
        <input type="hidden" name="firstName" value={firstName} />
        <input type="hidden" name="lastName" value={lastName} />

        <FormField id="email" label={msgStr("emailLabel")} error={emailError} hint={lockedEmail ? msgStr("inviteEmailLockedHint") : undefined}>
          {a11y => (
            <div className="relative">
              <Input
                {...a11y}
                name="email"
                type="email"
                // "username": password managers then fill a saved login here, never into Full name (with the email locked on
                // invites they took the nearest editable field and overwrote the name with a saved address).
                autoComplete="username"
                placeholder={msgStr("emailPlaceholder")}
                value={email}
                readOnly={lockedEmail !== undefined}
                aria-readonly={lockedEmail !== undefined ? true : undefined}
                className={lockedEmail ? "cursor-not-allowed border-dashed pe-11 text-muted-foreground" : undefined}
                required
                onChange={e => {
                  setEmail(e.target.value);
                  setErrors(x => ({ ...x, email: undefined }));
                }}
              />
              {lockedEmail ? <Lock className="pointer-events-none absolute end-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /> : null}
            </div>
          )}
        </FormField>
        {!realm.registrationEmailAsUsername ? <input type="hidden" name="username" value={email} /> : null}

        <div className="relative">
          <PasswordRulesInfo rules={rules} password={password} email={email} open={rulesOpen} onOpenChange={setRulesOpen} i18n={i18n} />
          <FormField id="password" label={msgStr("passwordLabel")} error={passwordError}>
            {a11y => (
              <PasswordInput
                {...a11y}
                name="password"
                i18n={i18n}
                autoComplete="new-password"
                placeholder={msgStr("newPasswordPlaceholder")}
                required
                onChange={e => {
                  setPassword(e.target.value);
                  setErrors(x => ({ ...x, password: undefined }));
                }}
              />
            )}
          </FormField>
          <PasswordStrength rules={rules} password={password} email={email} i18n={i18n} />
        </div>

        <FormField id="password-confirm" label={msgStr("confirmPasswordLabel")} error={confirmError}>
          {a11y => (
            <PasswordInput
              {...a11y}
              name="password-confirm"
              i18n={i18n}
              autoComplete="new-password"
              placeholder={msgStr("confirmPasswordPlaceholder")}
              required
              onChange={() => setErrors(x => ({ ...x, "password-confirm": undefined }))}
            />
          )}
        </FormField>

        <div className="space-y-1.5">
          <label htmlFor="termsAccepted" className="flex min-h-11 cursor-pointer items-center gap-3 text-[13px] text-muted-foreground">
            <Checkbox
              id="termsAccepted"
              name="termsAccepted"
              checked={termsAccepted}
              onCheckedChange={checked => {
                setTermsAccepted(checked === true);
                setErrors(x => ({ ...x, termsAccepted: undefined }));
              }}
              aria-invalid={termsError ? true : undefined}
              aria-describedby={termsError ? "termsAccepted-error" : undefined}
            />
            <span>
              {msgStr("termsAgreeBefore")}{" "}
              <a href={properties.DOCFLOW_TERMS_URL} target="_blank" rel="noopener noreferrer">
                {msgStr("termsLinkLabel")}
              </a>{" "}
              {msgStr("termsAgreeAnd")}{" "}
              <a href={properties.DOCFLOW_PRIVACY_URL} target="_blank" rel="noopener noreferrer">
                {msgStr("privacyLinkLabel")}
              </a>
            </span>
          </label>
          {termsError ? (
            <p id="termsAccepted-error" className="text-sm text-destructive">
              {termsError}
            </p>
          ) : null}
        </div>

        <SubmitButton label={msgStr("createAccountButton")} busyLabel={msgStr("creatingAccountButton")} isSubmitting={isSubmitting} />
      </form>

    </Template>
  );
}
