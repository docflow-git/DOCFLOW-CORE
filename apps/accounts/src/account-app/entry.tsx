import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import { AccountApp } from "./AccountApp";

// Entry of the account bundle that Keycloak's account page loads (see infra/keycloak/themes/docflow-account).
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AccountApp />
  </StrictMode>
);
