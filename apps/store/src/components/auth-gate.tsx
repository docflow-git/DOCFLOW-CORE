"use client";

import { useEffect, useState, type ReactNode } from "react";
import { initAuth } from "@/lib/keycloak";

/** Renders children only once the visitor is signed in (redirects to Keycloak otherwise). */
export function AuthGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initAuth().then((ok) => setReady(ok));
  }, []);

  return ready ? <>{children}</> : null;
}
