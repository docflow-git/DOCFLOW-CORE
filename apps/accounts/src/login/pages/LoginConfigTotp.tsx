import { useCallback, useState } from "react";
import { Button, Checkbox, Input } from "@docflow/ui";
import Template from "../Template";
import { FormField } from "../components/FormField";
import { SubmitButton } from "../components/SubmitButton";
import { useResetOnPageShow } from "../components/useResetOnPageShow";
import type { PageProps } from "./types";

function Step(props: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-medium text-primary">
        {props.n}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <h2 className="text-[15px] font-medium leading-7">{props.title}</h2>
        {props.children}
      </div>
    </li>
  );
}

export default function LoginConfigTotp(props: PageProps<"login-config-totp.ftl">) {
  const { kcContext, i18n } = props;
  const { url, realm, totp, mode, isAppInitiatedAction, messagesPerField } = kcContext;
  const { msgStr, advancedMsgStr } = i18n;

  const [isSubmitting, setIsSubmitting] = useState(false);
  useResetOnPageShow(useCallback(() => setIsSubmitting(false), []));

  const errorOf = (name: string) => (messagesPerField.existsError(name) ? messagesPerField.get(name) : undefined);
  const manual = mode === "manual";

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      title={msgStr("totpSetupTitle")}
      description={msgStr("totpSetupSubtitle")}
      documentTitle={`${msgStr("totpSetupTitle")} | ${realm.displayName || realm.name}`}
    >
      <ol className="mb-5 space-y-5">
        <Step n={1} title={msgStr("totpStepInstall")}>
          <p className="text-sm text-muted-foreground">{msgStr("totpStepInstallHint")}</p>
          <ul className="list-disc ps-5 text-sm">
            {totp.supportedApplications.map(app => (
              <li key={app}>{advancedMsgStr(app)}</li>
            ))}
          </ul>
        </Step>

        <Step n={2} title={msgStr("totpStepScan")}>
          {manual ? (
            <>
              <p className="text-sm text-muted-foreground">{msgStr("totpManualHint")}</p>
              <p id="kc-totp-secret-key" dir="ltr" className="break-all rounded-lg bg-accent px-3 py-2 font-mono text-sm tracking-wider">
                {totp.totpSecretEncoded}
              </p>
              <a href={totp.qrUrl} id="mode-barcode" className="inline-flex min-h-11 items-center text-sm font-medium">
                {msgStr("totpScanInstead")}
              </a>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{msgStr("totpStepScanHint")}</p>
              <img
                id="kc-totp-secret-qr-code"
                src={`data:image/png;base64,${totp.totpSecretQrCode}`}
                alt={msgStr("totpQrAlt")}
                width={192}
                height={192}
                className="h-48 w-48 rounded-lg border border-border bg-white p-2"
              />
              <div>
                <a href={totp.manualUrl} id="mode-manual" className="inline-flex min-h-11 items-center text-sm font-medium">
                  {msgStr("totpCantScan")}
                </a>
              </div>
            </>
          )}
        </Step>

        <Step n={3} title={msgStr("totpStepVerify")}>
          <form id="kc-totp-settings-form" action={url.loginAction} method="post" noValidate onSubmit={() => setIsSubmitting(true)} className="space-y-3.5">
            <FormField id="totp" label={msgStr("totpCodeLabel")} error={errorOf("totp")}>
              {a11y => (
                <Input
                  {...a11y}
                  name="totp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder={msgStr("totpCodePlaceholder")}
                  className="tracking-widest"
                />
              )}
            </FormField>
            <FormField id="userLabel" label={msgStr("totpDeviceLabel")} error={errorOf("userLabel")}>
              {a11y => <Input {...a11y} name="userLabel" type="text" autoComplete="off" placeholder={msgStr("totpDevicePlaceholder")} />}
            </FormField>

            <input type="hidden" name="totpSecret" value={totp.totpSecret} />
            {mode ? <input type="hidden" name="mode" value={mode} /> : null}

            <label htmlFor="logout-sessions" className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <Checkbox id="logout-sessions" name="logout-sessions" value="on" defaultChecked />
              {msgStr("logoutOtherSessionsLabel")}
            </label>

            <SubmitButton label={msgStr("totpSaveButton")} busyLabel={msgStr("totpSaving")} isSubmitting={isSubmitting} />
            {isAppInitiatedAction ? (
              <Button type="submit" name="cancel-aia" value="true" variant="outline" className="w-full" formNoValidate>
                {msgStr("cancelButton")}
              </Button>
            ) : null}
          </form>
        </Step>
      </ol>
    </Template>
  );
}
