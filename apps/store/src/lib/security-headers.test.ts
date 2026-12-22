import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "./security-headers";

const dir = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `))?.split(" ").slice(1) ?? [];

describe("Content-Security-Policy", () => {
  const prod = contentSecurityPolicy({ keycloakUrl: "https://login.docflow.ae/auth", websiteUrl: "https://www.docflow.ae" });
  it("allows Stripe exactly as Stripe documents", () => {
    expect(dir(prod, "script-src")).toContain("https://js.stripe.com");
    expect(dir(prod, "connect-src")).toContain("https://api.stripe.com");
    expect(dir(prod, "frame-src")).toEqual(expect.arrayContaining(["https://js.stripe.com", "https://hooks.stripe.com"]));
  });
  it("is strict everywhere else", () => {
    expect(dir(prod, "default-src")).toEqual(["'self'"]);
    expect(dir(prod, "object-src")).toEqual(["'none'"]);
    expect(dir(prod, "frame-ancestors")).toEqual(["'none'"]);
    expect(dir(prod, "base-uri")).toEqual(["'self'"]);
    for (const d of ["script-src", "connect-src", "frame-src", "default-src"]) expect(dir(prod, d).join(" ")).not.toContain("*");
    expect(prod).not.toMatch(/script-src[^;]*\*/);
    expect(dir(prod, "script-src")).not.toContain("'unsafe-eval'");
    expect(prod).toContain("upgrade-insecure-requests");
  });
  it("allows the sign-in server as an origin, not a path", () => {
    expect(dir(prod, "connect-src")).toContain("https://login.docflow.ae");
    expect(dir(prod, "frame-src")).toContain("https://login.docflow.ae");
  });
  it("only the dev server may use eval and local sockets", () => {
    const dev = contentSecurityPolicy({ dev: true });
    expect(dir(dev, "script-src")).toContain("'unsafe-eval'");
    expect(dir(dev, "connect-src")).toContain("ws:");
    expect(dir(prod, "connect-src")).not.toContain("ws:");
  });
  it("without a GTM container nothing from Google is allowed", () => {
    expect(prod).not.toContain("google");
  });
  it("with GTM: Google's documented Tag Manager and GA4 sources, and nothing wider", () => {
    const gtm = contentSecurityPolicy({ keycloakUrl: "https://login.docflow.ae", gtm: true });
    expect(dir(gtm, "script-src")).toContain("https://*.googletagmanager.com");
    expect(dir(gtm, "connect-src")).toEqual(expect.arrayContaining(["https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com"]));
    expect(dir(gtm, "img-src")).toContain("https://*.google-analytics.com");
    expect(dir(gtm, "frame-src")).toContain("https://www.googletagmanager.com");
    expect(dir(gtm, "default-src")).toEqual(["'self'"]);
    for (const d of ["script-src", "connect-src", "frame-src"]) for (const v of dir(gtm, d)) if (v.includes("*")) expect(v).toMatch(/^https:\/\/\*\.(googletagmanager\.com|google-analytics\.com|analytics\.google\.com)$/);
  });
  it("ships the other security headers", () => {
    const names = securityHeaders().map((h) => h.key);
    expect(names).toEqual(expect.arrayContaining(["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"]));
  });
});
