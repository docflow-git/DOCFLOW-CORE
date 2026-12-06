import { createRoot } from "react-dom/client";
import { lazy, StrictMode, Suspense } from "react";
import { KcPage } from "./kc.gen";
import "./index.css";

// Served by Keycloak (window.kcContext exists): the DocFlow login theme.
// Served on its own (localhost:5182 / accounts.docflow.ae): the account area. Loaded lazily so the theme bundle stays small.
const AccountApp = lazy(() => import("./account-app/AccountApp").then(m => ({ default: m.AccountApp })));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {window.kcContext ? (
      <KcPage kcContext={window.kcContext} />
    ) : (
      <Suspense fallback={null}>
        <AccountApp />
      </Suspense>
    )}
  </StrictMode>
);
