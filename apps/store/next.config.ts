import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  // @docflow/ui is shared TypeScript source, so Next has to compile it.
  transpilePackages: ["@docflow/ui"],
  // The e-invoice product page used to live at /products/e-invoicing.
  async redirects() {
    return [
      { source: "/products/e-invoicing", destination: "/products/einvoice", permanent: true },
      { source: "/products/e-invoicing/:path*", destination: "/products/einvoice/:path*", permanent: true }
    ];
  },
  // Strict CSP and security headers on every page (Stripe's documented sources are allowed, nothing else).
  async headers() {
    return [{
      source: "/:path*",
      headers: securityHeaders({
        dev: process.env.NODE_ENV !== "production",
        keycloakUrl: process.env.NEXT_PUBLIC_KEYCLOAK_URL,
        websiteUrl: process.env.NEXT_PUBLIC_WEBSITE_URL,
        apiUrl: process.env.API_URL,
        gtm: /^GTM-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GTM_ID ?? ""),
      }),
    }];
  },
  // /api/* goes to the DocFlow API.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://localhost:4100"}/api/:path*` }];
  }
};

export default nextConfig;
