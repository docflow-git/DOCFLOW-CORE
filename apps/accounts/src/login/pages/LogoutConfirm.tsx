import { useCallback, useState } from "react";
import { SubmitButton } from "../components/SubmitButton";
import { useResetOnPageShow } from "../components/useResetOnPageShow";
import Template from "../Template";
import type { PageProps } from "./types";

export default function LogoutConfirm(props: PageProps<"logout-confirm.ftl">) {
  const { kcContext, i18n } = props;
  const { url, realm, client, logoutConfirm } = kcContext;
  const { msgStr } = i18n;

  const [isSubmitting, setIsSubmitting] = useState(false);
  useResetOnPageShow(useCallback(() => setIsSubmitting(false), []));

  return (
    <Template
      kcContext={kcContext}
      i18n={i18n}
      title={msgStr("logoutConfirmTitle")}
      description={msgStr("logoutConfirmBody")}
      documentTitle={`${msgStr("logoutConfirmTitle")} | ${realm.displayName || realm.name}`}
    >
      <form id="kc-logout-confirm" action={url.logoutConfirmAction} method="post" onSubmit={() => setIsSubmitting(true)} className="space-y-3">
        <input type="hidden" name="session_code" value={logoutConfirm.code} />
        <input type="hidden" name="confirmLogout" value="Logout" />
        <SubmitButton label={msgStr("logoutConfirmButton")} busyLabel={msgStr("logoutConfirmButton")} isSubmitting={isSubmitting} />
      </form>
      {!logoutConfirm.skipLink && client.baseUrl ? (
        <p className="mt-3 text-center text-sm">
          <a href={client.baseUrl} id="backToApplication" className="inline-flex min-h-11 items-center font-medium">
            {msgStr("logoutBackLink")}
          </a>
        </p>
      ) : null}
    </Template>
  );
}
