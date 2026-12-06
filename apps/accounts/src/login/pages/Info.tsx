import { CircleCheck } from "lucide-react";
import { Button } from "@docflow/ui";
import { kcSanitize } from "keycloakify/lib/kcSanitize";
import Template from "../Template";
import type { PageProps } from "./types";

export default function Info(props: PageProps<"info.ftl">) {
  const { kcContext, i18n } = props;
  const { messageHeader, message, requiredActions, skipLink, pageRedirectUri, actionUri, client, url, realm } = kcContext;
  const { msgStr, advancedMsgStr } = i18n;

  const title = messageHeader ?? msgStr("infoPageTitle");
  const primaryHref = actionUri ?? pageRedirectUri ?? client.baseUrl;
  const primaryLabel = actionUri ? msgStr("continueButton") : msgStr("backToApplication");

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      displayMessage={false}
      title={title}
      documentTitle={`${title} | ${realm.displayName || realm.name}`}
    >
      <div className="space-y-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
          <CircleCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2 text-sm">
          <p id="df-message" dangerouslySetInnerHTML={{ __html: kcSanitize(message.summary) }} />
          {requiredActions ? (
            <ul className="list-disc ps-5 text-muted-foreground">
              {requiredActions.map(action => (
                <li key={action}>{advancedMsgStr(`requiredAction.${action}`)}</li>
              ))}
            </ul>
          ) : null}
        </div>
        {primaryHref ? (
          <Button asChild className="w-full">
            <a href={primaryHref} className="text-primary-foreground no-underline hover:no-underline">
              {primaryLabel}
            </a>
          </Button>
        ) : null}
        {!skipLink ? (
          <a href={url.loginUrl} id="back-to-login" className="inline-flex min-h-11 items-center text-sm font-medium">
            {msgStr("backToSignIn")}
          </a>
        ) : null}
      </div>
    </Template>
  );
}
