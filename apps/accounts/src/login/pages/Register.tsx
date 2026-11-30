import { useCallback, useRef, useState, type FormEvent } from "react";
import { Checkbox, Input } from "@docflow/ui";
import Template from "../Template";
import { FormField } from "../components/FormField";
import { PasswordInput } from "../components/PasswordInput";
import { SubmitButton } from "../components/SubmitButton";
import { useResetOnPageShow } from "../components/useResetOnPageShow";
import type { PageProps } from "./types";

const AUTOCOMPLETE: Record<string, string> = { firstName: "given-name", lastName: "family-name", email: "email", username: "username" };

export default function Register(props: PageProps<"register.ftl">) {
  const { kcContext, i18n } = props;
  const { realm, url, profile, messagesPerField, passwordRequired, passwordPolicies, properties } = kcContext;
  const { msgStr } = i18n;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const termsRef = useRef<HTMLButtonElement>(null);
  useResetOnPageShow(useCallback(() => setIsSubmitting(false), []));

  // Keycloak 26.8 does not send `passwordRequired` on this page even though the registration flow validates passwords,
  // so show the fields unless Keycloak explicitly says they are not required.
  const showPasswordFields = (passwordRequired as boolean | undefined) ?? true;

  const attrs = profile.attributesByName;
  const errorOf = (name: string) => (messagesPerField.existsError(name) ? messagesPerField.get(name) : undefined);
  const known = ["firstName", "lastName", "email", "username", "locale"];
  const extraAttributes = Object.values(attrs).filter(a => !known.includes(a.name) && !a.readOnly);

  const textField = (name: string, label: string, placeholder?: string) => {
    const attr = attrs[name];
    if (!attr) return null;
    return (
      <FormField key={name} id={name} label={label} error={errorOf(name)}>
        {a11y => (
          <Input
            {...a11y}
            name={name}
            type={name === "email" ? "email" : "text"}
            autoComplete={AUTOCOMPLETE[name]}
            placeholder={placeholder}
            defaultValue={attr.value ?? ""}
            readOnly={attr.readOnly}
          />
        )}
      </FormField>
    );
  };

  const passwordHint = passwordPolicies?.length !== undefined ? msgStr("passwordHint", String(passwordPolicies.length)) : msgStr("passwordHintGeneric");

  const termsServerError = errorOf("termsAccepted");
  const termsMessage = termsError ? msgStr("termsRequired") : termsServerError;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (!termsAccepted) {
      e.preventDefault();
      setTermsError(true);
      termsRef.current?.focus();
      return;
    }
    setIsSubmitting(true);
  };

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      title={msgStr("createAccountTitle")}
      description={msgStr("createAccountSubtitle")}
      documentTitle={`${msgStr("createAccountTitle")} | ${realm.displayName || realm.name}`}
    >
      <form id="kc-register-form" action={url.registrationAction} method="post" noValidate onSubmit={onSubmit} className="space-y-3.5">
        <div className="grid gap-3.5 sm:grid-cols-2">
          {textField("firstName", msgStr("firstNameLabel"), msgStr("firstNamePlaceholder"))}
          {textField("lastName", msgStr("lastNameLabel"), msgStr("lastNamePlaceholder"))}
        </div>
        {!realm.registrationEmailAsUsername ? textField("username", msgStr("emailLabel"), msgStr("emailPlaceholder")) : null}
        {textField("email", msgStr("emailLabel"), msgStr("emailPlaceholder"))}

        {showPasswordFields ? (
          <>
            <FormField id="password" label={msgStr("passwordLabel")} error={errorOf("password")} hint={passwordHint}>
              {a11y => <PasswordInput {...a11y} name="password" i18n={i18n} autoComplete="new-password" placeholder={msgStr("newPasswordPlaceholder")} />}
            </FormField>
            <FormField id="password-confirm" label={msgStr("confirmPasswordLabel")} error={errorOf("password-confirm")}>
              {a11y => <PasswordInput {...a11y} name="password-confirm" i18n={i18n} autoComplete="new-password" placeholder={msgStr("confirmPasswordPlaceholder")} />}
            </FormField>
          </>
        ) : null}

        {extraAttributes.map(attr => (
          <FormField key={attr.name} id={attr.name} label={attr.displayName ?? attr.name} error={errorOf(attr.name)}>
            {a11y => <Input {...a11y} name={attr.name} type="text" defaultValue={attr.value ?? ""} />}
          </FormField>
        ))}

        <div className="space-y-1.5">
          <label htmlFor="termsAccepted" className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <Checkbox
              id="termsAccepted"
              name="termsAccepted"
              ref={termsRef}
              checked={termsAccepted}
              onCheckedChange={checked => {
                setTermsAccepted(checked === true);
                setTermsError(false);
              }}
              aria-invalid={termsMessage ? true : undefined}
              aria-describedby={termsMessage ? "termsAccepted-error" : undefined}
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
          {termsMessage ? (
            <p id="termsAccepted-error" className="text-sm text-destructive">
              {termsMessage}
            </p>
          ) : null}
        </div>

        <SubmitButton label={msgStr("createAccountButton")} busyLabel={msgStr("creatingAccountButton")} isSubmitting={isSubmitting} />
      </form>

      <p className="mt-3 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-sm text-muted-foreground">
        {msgStr("alreadyHaveAccount")}
        <a href={url.loginUrl} className="inline-flex min-h-11 items-center font-medium">
          {msgStr("signInLink")}
        </a>
      </p>
    </Template>
  );
}
