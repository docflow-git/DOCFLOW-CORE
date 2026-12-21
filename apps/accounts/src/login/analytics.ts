/**
 * Google Tag Manager for the login theme. GTM loads GA4 and handles consent: no gtag.js and no consent code here.
 * Only event names go to the dataLayer: never an email, a name or an ID.
 */
declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

const PENDING = "df_registration_pending";

const push = (data: Record<string, unknown>) => (window.dataLayer = window.dataLayer ?? []).push(data);

/** Loads the GTM container once. Does nothing without a valid id (local, staging). */
export function loadGtm(id: string | undefined) {
  if (!id || !/^GTM-[A-Z0-9]+$/.test(id) || document.getElementById("gtm-script")) return;
  push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.id = "gtm-script";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${id}`;
  document.head.appendChild(script);
}

/** The Create account form passed our checks and is posting to Keycloak. */
export function markRegistrationSubmitted() {
  sessionStorage.setItem(PENDING, "1");
}

/** On the Create account page: a fresh form, so any earlier unfinished submission no longer counts. */
export function clearRegistrationPending() {
  sessionStorage.removeItem(PENDING);
}

/** On the email-code page, which Keycloak shows only after it accepted the registration: fires once per registration. */
export function trackRegistrationAccepted() {
  if (sessionStorage.getItem(PENDING) !== "1") return;
  sessionStorage.removeItem(PENDING);
  push({ event: "docflow_registration_accepted" });
}
