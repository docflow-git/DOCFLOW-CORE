import { CircleAlert, Mail } from "lucide-react";
import { Alert, AlertDescription } from "@docflow/ui";
import { kcSanitize } from "keycloakify/lib/kcSanitize";
import Template from "../Template";
import type { PageProps } from "./types";

export default function LoginVerifyEmail(props: PageProps<"login-verify-email.ftl">) {
  const { kcContext, i18n } = props;
  const { url, user, message, realm } = kcContext;
  const { msgStr } = i18n;

  // When Keycloak refuses a quick second resend, its message contains the number of seconds to wait.
  // We show our own friendly text for that case and pass every other message through.
  const waitSeconds = message && message.type !== "success" ? /\d+/.exec(message.summary)?.[0] : undefined;

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      displayMessage={false}
      title={msgStr("verifyEmailTitle")}
      documentTitle={`${msgStr("verifyEmailTitle")} | ${realm.displayName || realm.name}`}
    >
      <div className="space-y-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
          <Mail className="h-6 w-6" aria-hidden="true" />
        </div>

        {message ? (
          waitSeconds ? (
            <Alert variant="warning" id="df-message">
              <CircleAlert aria-hidden="true" />
              <AlertDescription>{msgStr("verifyEmailWait", waitSeconds)}</AlertDescription>
            </Alert>
          ) : (
            <Alert variant={message.type} id="df-message">
              <AlertDescription dangerouslySetInnerHTML={{ __html: kcSanitize(message.summary) }} />
            </Alert>
          )
        ) : null}

        <div className="space-y-3 text-sm">
          <p>
            {msgStr("verifyEmailSentTo")}
            {user?.email ? (
              <>
                {" "}
                <strong className="break-all font-semibold" dir="ltr">
                  {user.email}
                </strong>
              </>
            ) : null}
          </p>
          <p className="text-muted-foreground">{msgStr("verifyEmailExpiry")}</p>
          <p className="text-muted-foreground">
            {msgStr("verifyEmailNotReceived")}{" "}
            <a href={url.loginAction} className="font-medium">
              {msgStr("verifyEmailResend")}
            </a>
          </p>
        </div>

        <a href={url.loginRestartFlowUrl} className="inline-flex min-h-11 items-center text-sm font-medium">
          {msgStr("backToSignIn")}
        </a>
      </div>
    </Template>
  );
}
