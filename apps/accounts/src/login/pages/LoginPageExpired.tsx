import { Clock } from "lucide-react";
import { Button } from "@docflow/ui";
import Template from "../Template";
import type { PageProps } from "./types";

export default function LoginPageExpired(props: PageProps<"login-page-expired.ftl">) {
  const { kcContext, i18n } = props;
  const { url, realm } = kcContext;
  const { msgStr } = i18n;

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      title={msgStr("pageExpiredTitle")}
      documentTitle={`${msgStr("pageExpiredTitle")} | ${realm.displayName || realm.name}`}
    >
      <div className="space-y-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
          <Clock className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-sm text-muted-foreground">{msgStr("pageExpiredBody")}</p>
        <Button asChild className="w-full">
          <a id="loginRestartLink" href={url.loginRestartFlowUrl} className="text-primary-foreground no-underline hover:no-underline">
            {msgStr("pageExpiredRestart")}
          </a>
        </Button>
        <Button asChild variant="outline" className="w-full">
          <a id="loginContinueLink" href={url.loginAction} className="no-underline hover:no-underline">
            {msgStr("pageExpiredContinue")}
          </a>
        </Button>
      </div>
    </Template>
  );
}
