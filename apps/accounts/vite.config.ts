import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { keycloakify } from "keycloakify/vite-plugin";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    keycloakify({
      themeName: "docflow",
      accountThemeImplementation: "none",
      // Keycloak 26 only: skip the 22-to-25 build.
      keycloakVersionTargets: { "22-to-25": false, "all-other-versions": "docflow-theme.jar" },
      // Set as Keycloak container env vars (see infra/keycloak/env); read in the theme as kcContext.properties.*
      environmentVariables: [
        { name: "DOCFLOW_PRIVACY_URL", default: "https://www.docflow.ae/privacy-policy" },
        { name: "DOCFLOW_TERMS_URL", default: "https://www.docflow.ae/terms-conditions" },
        // "Back to website" on the login pages
        { name: "DOCFLOW_WEBSITE_URL", default: "https://docflow.ae" },
        // Google Tag Manager container. Empty = GTM is not loaded (local, staging).
        { name: "DOCFLOW_GTM_ID", default: "" }
      ]
    })
  ]
});
