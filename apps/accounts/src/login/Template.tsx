import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, ArrowLeft, CircleAlert, CircleCheck, Info, ShieldCheck, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, cn } from "@docflow/ui";
import { useInitialize } from "keycloakify/login/Template.useInitialize";
import { kcSanitize } from "keycloakify/lib/kcSanitize";
import type { KcContext } from "./KcContext";
import type { I18n } from "./i18n";
import { DocFlowLogo, DocFlowLogoImage } from "./components/DocFlowLogo";
import { AuthArtwork } from "./components/AuthArtwork";

type Props = {
  kcContext: KcContext;
  i18n: I18n;
  /** Page heading (the h1). */
  title: ReactNode;
  /** Line under the heading (text, or text with a link such as "Already have an account? Sign in"). */
  description?: ReactNode;
  /** Browser tab title. Defaults to the realm name. */
  documentTitle?: string;
  /** Show Keycloak's message (kcContext.message) as an alert above the content. Pages that render it themselves pass false. */
  displayMessage?: boolean;
  children: ReactNode;
};

const ICONS = { error: CircleAlert, success: CircleCheck, warning: TriangleAlert, info: Info } as const;
const SLIDE_MS = 6000;

/**
 * Shared layout, full screen on white (.df-auth in index.css). Desktop: the artwork panel fills the left half (inset, rounded),
 * the form sits centred on the right. Mobile: the logo, then the form. Arabic switches the whole page to RTL.
 */
export default function Template(props: Props) {
  const { kcContext, i18n, title, description, documentTitle, displayMessage = true, children } = props;
  const { msgStr, currentLanguage, enabledLanguages } = i18n;
  const { realm, message, isAppInitiatedAction } = kcContext;

  const lang = currentLanguage.languageTag;
  const isRtl = kcContext.locale?.rtl ?? lang.toLowerCase().startsWith("ar");
  const dir = isRtl ? "rtl" : "ltr";
  // Staff (docflow-admin realm) get their own panel text; the layout is the same as the customer login.
  const isAdmin = realm.name === "docflow-admin";

  const slides = isAdmin
    ? [{ title: msgStr("adminBrandHeadline"), body: msgStr("adminBrandSubline") }]
    : [
        { title: msgStr("brandHeadline"), body: msgStr("brandSubline") },
        { title: msgStr("brandSlide2Title"), body: msgStr("brandSlide2Body") },
        { title: msgStr("brandSlide3Title"), body: msgStr("brandSlide3Body") }
      ];
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (slides.length < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setSlide(s => (s + 1) % slides.length), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [slide, paused, slides.length]);

  const { isReadyToRender } = useInitialize({ kcContext, doUseDefaultCss: false });

  useEffect(() => {
    document.title = documentTitle ?? (realm.displayName || realm.name);
  }, [documentTitle, realm.displayName, realm.name]);

  // Keycloak's authChecker.js (loaded by useInitialize) polls for the session cookie and, once it appears while this
  // page is still open, sends the browser to "login in other tabs" (ends in authentication_expired). It stops on a form
  // submit, but only for forms present when it loads, and ours render later; it also stops on "beforeunload".
  // Without this, a client app that takes over 2 s to answer its callback (e.g. DocFlow Suite on auth.docflow.ae)
  // loses the sign-in.
  useEffect(() => {
    const stopSessionPolling = () => window.dispatchEvent(new Event("beforeunload"));
    document.addEventListener("submit", stopSessionPolling, true);
    return () => document.removeEventListener("submit", stopSessionPolling, true);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = dir;
    html.style.colorScheme = "light";
    document.body.style.margin = "0";
    document.body.style.background = "#ffffff";
  }, [lang, dir]);

  if (!isReadyToRender) return null;

  const { DOCFLOW_PRIVACY_URL: privacyUrl, DOCFLOW_TERMS_URL: termsUrl, DOCFLOW_WEBSITE_URL: websiteUrl } = kcContext.properties;
  const showMessage = displayMessage && message !== undefined && (message.type !== "warning" || !isAppInitiatedAction);
  const MessageIcon = message ? ICONS[message.type] : Info;
  const BackArrow = isRtl ? ArrowLeft : ArrowRight;
  const current = slides[slide] ?? slides[0];

  return (
    <div dir={dir} lang={lang} className="df-root df-auth min-h-dvh lg:grid lg:h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:overflow-hidden">
        {/* Artwork panel (desktop), full height */}
        <aside className="relative m-3 hidden overflow-hidden rounded-[24px] lg:flex lg:flex-col lg:justify-between" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          <AuthArtwork />
          <div className="relative flex items-center justify-between gap-3 p-7">
            <div className="flex items-center gap-3">
              <DocFlowLogoImage />
              {isAdmin ? (
                <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-white">{msgStr("adminBadge")}</span>
              ) : null}
            </div>
            {!isAdmin && websiteUrl ? (
              <a
                href={websiteUrl}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/15 px-4 text-sm font-medium text-white no-underline ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/25 hover:no-underline"
              >
                {msgStr("backToWebsite")}
                <BackArrow className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : null}
          </div>

          <div className="relative space-y-6 p-8 pb-9 text-center">
            <div key={slide} className="df-fade-up mx-auto max-w-sm space-y-3" aria-live="polite">
              <p className="text-[28px] font-medium leading-tight tracking-tight text-white">{current.title}</p>
              <p className="text-[15px] leading-relaxed text-white/75">{current.body}</p>
            </div>
            {isAdmin ? (
              <p className="flex items-center justify-center gap-2 text-sm text-white/75">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                {msgStr("adminBrandNote")}
              </p>
            ) : (
              <div className="flex justify-center gap-2" role="group" aria-label={msgStr("slidesLabel")}>
                {slides.map((s, i) => (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() => setSlide(i)}
                    aria-label={s.title}
                    aria-current={i === slide ? "true" : undefined}
                    className="flex h-6 items-center"
                  >
                    <span className={cn("block h-1 rounded-full transition-all duration-300", i === slide ? "w-9 bg-white" : "w-6 bg-white/35 hover:bg-white/60")} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Form side */}
        <main className="flex min-h-dvh min-w-0 flex-col px-5 py-6 sm:px-10 lg:h-dvh lg:min-h-0 lg:overflow-y-auto lg:px-14 xl:px-24">
          <div className="mb-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 lg:hidden">
              <DocFlowLogo />
              {isAdmin ? <span className="rounded-full bg-accent px-3 py-1 text-xs font-medium uppercase tracking-wider text-accent-foreground">{msgStr("adminBadge")}</span> : null}
            </div>
            {enabledLanguages.length > 1 ? (
              <nav aria-label={msgStr("languageSwitchLabel")} className="ms-auto flex gap-1">
                {enabledLanguages.map(l => (
                  <a
                    key={l.languageTag}
                    href={l.href}
                    lang={l.languageTag}
                    hrefLang={l.languageTag}
                    aria-current={l.languageTag === lang ? "true" : undefined}
                    className={cn(
                      "inline-flex min-h-9 items-center rounded-full px-3 text-sm font-medium no-underline hover:no-underline",
                      l.languageTag === lang ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {l.label}
                  </a>
                ))}
              </nav>
            ) : null}
          </div>

          <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center">
            <div className="mb-7 space-y-2">
              <h1 id="kc-page-title" className="text-[32px] font-medium leading-tight tracking-tight text-foreground sm:text-[36px]">
                {title}
              </h1>
              {description ? <div className="text-sm text-muted-foreground">{description}</div> : null}
            </div>

            {showMessage && message ? (
              <Alert id="df-message" variant={message.type} className="mb-5">
                <MessageIcon aria-hidden="true" />
                <AlertDescription dangerouslySetInnerHTML={{ __html: kcSanitize(message.summary) }} />
              </Alert>
            ) : null}

            {children}
          </div>

          <footer className="mt-8 flex flex-wrap items-center justify-center gap-x-5 text-xs text-muted-foreground">
        <span>{msgStr("footerCopyright")}</span>
        <a href={privacyUrl} className="inline-flex min-h-9 items-center text-muted-foreground hover:text-foreground" target="_blank" rel="noopener noreferrer">
          {msgStr("footerPrivacy")}
        </a>
        <a href={termsUrl} className="inline-flex min-h-9 items-center text-muted-foreground hover:text-foreground" target="_blank" rel="noopener noreferrer">
          {msgStr("footerTerms")}
        </a>
          </footer>
        </main>
    </div>
  );
}
