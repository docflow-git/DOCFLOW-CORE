/*
 * Security headers for the Store (used by next.config.ts). The Content-Security-Policy follows Stripe's guidance for Stripe.js and the
 * Payment Element: https://docs.stripe.com/security/guide#content-security-policy
 *   script-src  https://js.stripe.com
 *   connect-src https://api.stripe.com
 *   frame-src   https://js.stripe.com https://hooks.stripe.com   (hooks.stripe.com = 3-D Secure and bank redirects)
 * Everything else is limited to this site, the sign-in server (Keycloak) and the DocFlow API (reached through /api on this origin).
 * With a GTM container (NEXT_PUBLIC_GTM_ID), Google's documented sources for Tag Manager + GA4 are added:
 * https://developers.google.com/tag-platform/security/guides/csp  (GA4 uses regional hosts, hence the *.google-analytics.com wildcards)
 */
const GTM = {
  script: ["https://*.googletagmanager.com"],
  img: ["https://*.google-analytics.com", "https://*.googletagmanager.com"],
  connect: ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com"],
  frame: ["https://www.googletagmanager.com"],
};

const origin = (url: string | undefined, fallback: string) => {
  try { return new URL(url || fallback).origin; } catch { return new URL(fallback).origin; }
};

export interface CspOptions { dev?: boolean; keycloakUrl?: string; websiteUrl?: string; apiUrl?: string; /** Google Tag Manager is loaded (a GTM id is set). */ gtm?: boolean }

export function contentSecurityPolicy({ dev = false, keycloakUrl, websiteUrl, apiUrl, gtm = false }: CspOptions = {}): string {
  const g = (k: keyof typeof GTM) => (gtm ? GTM[k] : []);
  const keycloak = origin(keycloakUrl, "http://localhost:8080");
  const api = origin(apiUrl, "http://localhost:4100");
  const website = origin(websiteUrl, "http://localhost:3010");
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Next.js inlines its bootstrap scripts; 'unsafe-eval' only for the dev server's hot reload.
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : []), "https://js.stripe.com", ...g("script")],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https://*.stripe.com", ...g("img")],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", "https://api.stripe.com", keycloak, ...g("connect"), ...(dev ? [api, "ws:", "http://localhost:*"] : [])],
    "frame-src": ["'self'", "https://js.stripe.com", "https://hooks.stripe.com", keycloak, ...g("frame")],
    "form-action": ["'self'", keycloak, website],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
    ...(dev ? {} : { "upgrade-insecure-requests": [] }),
  };
  return Object.entries(directives).map(([k, v]) => [k, ...v].join(" ")).join("; ");
}

export function securityHeaders(opts: CspOptions = {}): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(opts) },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Stripe.js needs the payment request API on this origin; everything else sensitive is off.
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ];
}
