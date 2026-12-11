"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type Keycloak from "keycloak-js";

/** The DocFlow account area (profile, security, sessions). */
const ACCOUNTS_URL = process.env.NEXT_PUBLIC_ACCOUNTS_URL ?? "http://localhost:5182";

/** Where visitors land after signing in or out. */
const AFTER_AUTH_PATH = "/all-products";

type AuthState = {
  /** false until Keycloak has checked for an existing session (avoids flashing the signed-out navbar). */
  ready: boolean;
  signedIn: boolean;
  signIn: () => void;
  signUp: () => void;
  signOut: () => void;
  /** Opens the Keycloak account console (profile, password, sessions), with a back link to this site. */
  manageAccount: () => void;
  user: { name: string; email?: string } | null;
};

const AuthContext = createContext<AuthState | null>(null);

/**
 * Keycloak login for the website (realm `docflow`, public client `core-website`, PKCE).
 * Sign in and Sign up send the visitor to the Keycloak pages and come back to /all-products.
 * The session is only checked silently (`check-sso`); nobody is forced to log in to view the site.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const kc = useRef<Keycloak | null>(null);
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [user, setUser] = useState<AuthState["user"]>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { default: KeycloakJs } = await import("keycloak-js");
      const client = new KeycloakJs({
        url: process.env.NEXT_PUBLIC_KEYCLOAK_URL ?? "http://localhost:8080",
        realm: process.env.NEXT_PUBLIC_KEYCLOAK_REALM ?? "docflow",
        clientId: process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ?? "core-website"
      });
      kc.current = client;
      try {
        const authenticated = await client.init({
          onLoad: "check-sso",
          pkceMethod: "S256",
          checkLoginIframe: false,
          // Check for an existing session in a hidden iframe, so the page does not bounce through Keycloak on every load.
          silentCheckSsoRedirectUri: window.location.origin + "/silent-check-sso.html"
        });
        if (authenticated && client.token) {
          // First call after login creates the customer's profile row in the Core database (GET /v1/me syncs it).
          const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4100/api";
          fetch(`${api}/v1/me`, { headers: { Authorization: `Bearer ${client.token}` } }).catch(() => {});
        }
        if (!cancelled) {
          setSignedIn(authenticated);
          const t = client.tokenParsed as { given_name?: string; family_name?: string; name?: string; preferred_username?: string; email?: string } | undefined;
          if (authenticated && t) {
            const name = [t.given_name, t.family_name].filter(Boolean).join(" ") || t.name || t.preferred_username || t.email || "Account";
            setUser({ name, email: t.email });
          }
        }
      } catch {
        // Keycloak unreachable: the site still works for signed-out visitors.
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const redirectUri = () => window.location.origin + AFTER_AUTH_PATH;
  const signIn = useCallback(() => void kc.current?.login({ redirectUri: redirectUri() }), []);
  // Not kc.register(): in keycloak-js 26.0.0 it passes an unresolved Promise to location.assign (URL ends in "[object Promise]").
  const signUp = useCallback(() => void kc.current?.login({ action: "register", redirectUri: redirectUri() }), []);
  const signOut = useCallback(() => void kc.current?.logout({ redirectUri: redirectUri() }), []);

  const manageAccount = useCallback(() => void kc.current?.accountManagement(), []);

  const value = useMemo(
    () => ({ ready, signedIn, signIn, signUp, signOut, manageAccount, user }),
    [ready, signedIn, signIn, signUp, signOut, manageAccount, user]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
