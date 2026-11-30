import { CircleAlert } from "lucide-react";
import { kcSanitize } from "keycloakify/lib/kcSanitize";
import Template from "../Template";
import type { PageProps } from "./types";

export default function Error(props: PageProps<"error.ftl">) {
  const { kcContext, i18n } = props;
  const { message, url, realm } = kcContext;
  const { msgStr } = i18n;

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      displayMessage={false}
      title={msgStr("errorPageTitle")}
      documentTitle={`${msgStr("errorPageTitle")} | ${realm.displayName || realm.name}`}
    >
      <div className="space-y-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive-soft text-destructive">
          <CircleAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <p id="df-message" role="alert" className="text-sm" dangerouslySetInnerHTML={{ __html: kcSanitize(message.summary) }} />
        <a href={url.loginUrl} id="back-to-login" className="inline-flex min-h-11 items-center text-sm font-medium">
          {msgStr("backToSignIn")}
        </a>
      </div>
    </Template>
  );
}
