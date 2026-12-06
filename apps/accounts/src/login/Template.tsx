import { useEffect, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, ShieldCheck, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, Card, CardContent, cn } from "@docflow/ui";
import { useInitialize } from "keycloakify/login/Template.useInitialize";
import { kcSanitize } from "keycloakify/lib/kcSanitize";
import type { KcContext } from "./KcContext";
import type { I18n } from "./i18n";
import { DocFlowLogo } from "./components/DocFlowLogo";

type Props = {
  kcContext: KcContext;
  i18n: I18n;
  /** Page heading (the h1). */
  title: ReactNode;
  description?: ReactNode;
  /** Browser tab title. Defaults to the realm name. */
  documentTitle?: string;
  /** Show Keycloak's message (kcContext.message) as an alert above the content. Pages that render it themselves pass false. */
  displayMessage?: boolean;
  children: ReactNode;
};

const ICONS = { error: CircleAlert, success: CircleCheck, warning: TriangleAlert, info: Info } as const;

/**
 * Shared layout. Desktop: brand panel + form card. Mobile: logo on top, then the card.
 * Arabic switches the whole page to RTL (grid, card and language switch mirror).
 */
export default function Template(props: Props) {
  const { kcContext, i18n, title, description, documentTitle, displayMessage = true, children } = props;
  const { msgStr, currentLanguage, enabledLanguages } = i18n;
  const { realm, message, isAppInitiatedAction } = kcContext;

  const lang = currentLanguage.languageTag;
  const isRtl = kcContext.locale?.rtl ?? lang.toLowerCase().startsWith("ar");
  const dir = isRtl ? "rtl" : "ltr";

  const { isReadyToRender } = useInitialize({ kcContext, doUseDefaultCss: false });

  useEffect(() => {
    document.title = documentTitle ?? (realm.displayName || realm.name);
  }, [documentTitle, realm.displayName, realm.name]);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = dir;
    document.body.style.margin = "0";
  }, [lang, dir]);

  if (!isReadyToRender) return null;

  // Staff (docflow-admin realm) get their own brand text; the layout is the same as the customer login.
  const isAdmin = realm.name === "docflow-admin";
  const privacyUrl = kcContext.properties.DOCFLOW_PRIVACY_URL;
  const termsUrl = kcContext.properties.DOCFLOW_TERMS_URL;
  const showMessage = displayMessage && message !== undefined && (message.type !== "warning" || !isAppInitiatedAction);
  const MessageIcon = message ? ICONS[message.type] : Info;

  return (
    <div dir={dir} lang={lang} className="df-root min-h-screen lg:grid lg:h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:overflow-hidden">
      <aside className="relative m-2.5 hidden overflow-hidden rounded-[28px] bg-brand p-10 xl:p-12 text-brand-foreground lg:flex lg:flex-col lg:justify-between">
        {/* Violet "silk" like the docflow.ae hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 45% at 90% 8%, rgba(196,174,245,0.55), transparent 62%), radial-gradient(55% 45% at 105% 55%, rgba(135,101,215,0.7), transparent 66%), radial-gradient(45% 40% at 0% 100%, rgba(115,80,255,0.4), transparent 72%)"
          }}
        />
        <div className="relative flex items-center gap-3">
          <DocFlowLogo tone="light" />
          {isAdmin ? (
            <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-white">
              {msgStr("adminBadge")}
            </span>
          ) : null}
        </div>
        <div className="relative max-w-md space-y-5">
          <p className="text-[40px] font-medium leading-[1.15] tracking-tight text-white">{msgStr(isAdmin ? "adminBrandHeadline" : "brandHeadline")}</p>
          <p className="text-lg text-brand-muted">{msgStr(isAdmin ? "adminBrandSubline" : "brandSubline")}</p>
        </div>
        {isAdmin ? (
          <p className="relative flex items-center gap-2 text-sm text-brand-muted">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            {msgStr("adminBrandNote")}
          </p>
        ) : (
          <ul className="relative flex flex-wrap gap-2" aria-label={msgStr("brandProducts")}>
            {msgStr("brandProducts")
              .split(" · ")
              .map(name => (
                <li key={name} className="rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-medium text-white backdrop-blur-sm">
                  {name}
                </li>
              ))}
          </ul>
        )}
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col items-center px-4 py-6 sm:px-6 lg:h-dvh lg:min-h-0 lg:py-4">
        <header className="mb-6 flex items-center gap-3 lg:hidden">
          <DocFlowLogo />
          {isAdmin ? <span className="rounded-full bg-accent px-3 py-1 text-xs font-medium uppercase tracking-wider text-accent-foreground">{msgStr("adminBadge")}</span> : null}
        </header>

        <main className="flex min-h-0 w-full flex-1 items-center justify-center">
          <Card className="max-h-full w-full max-w-[560px] overflow-y-auto">
            {enabledLanguages.length > 1 ? (
              <nav aria-label={msgStr("languageSwitchLabel")} className="flex justify-end gap-1 px-4 pt-3">
                {enabledLanguages.map(l => (
                  <a
                    key={l.languageTag}
                    href={l.href}
                    lang={l.languageTag}
                    hrefLang={l.languageTag}
                    aria-current={l.languageTag === lang ? "true" : undefined}
                    className={cn(
                      "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-4 text-sm font-medium no-underline hover:no-underline",
                      l.languageTag === lang ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {l.label}
                  </a>
                ))}
              </nav>
            ) : null}

            <CardContent className={cn("px-6 pb-8 pt-4 sm:px-12", enabledLanguages.length === 0 && "pt-8")}>
              <div className="mb-5 space-y-1">
                <h1 id="kc-page-title" className="text-2xl font-medium leading-tight tracking-tight">
                  {title}
                </h1>
                {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
              </div>

              {showMessage && message ? (
                <Alert id="df-message" variant={message.type} className="mb-5">
                  <MessageIcon aria-hidden="true" />
                  <AlertDescription dangerouslySetInnerHTML={{ __html: kcSanitize(message.summary) }} />
                </Alert>
              ) : null}

              {children}
            </CardContent>
          </Card>
        </main>

        <footer className="mt-4 flex shrink-0 flex-wrap items-center justify-center gap-x-5 text-sm text-muted-foreground">
          <span>{msgStr("footerCopyright")}</span>
          <a href={privacyUrl} className="inline-flex min-h-9 items-center text-muted-foreground" target="_blank" rel="noopener noreferrer">
            {msgStr("footerPrivacy")}
          </a>
          <a href={termsUrl} className="inline-flex min-h-9 items-center text-muted-foreground" target="_blank" rel="noopener noreferrer">
            {msgStr("footerTerms")}
          </a>
        </footer>
      </div>
    </div>
  );
}
