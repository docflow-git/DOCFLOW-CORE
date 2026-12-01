import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Builds the account area as ONE script + ONE stylesheet into the Keycloak account theme
 * (infra/keycloak/themes/docflow-account/account/resources/app). Keycloak's account page loads them.
 * Run: pnpm --filter @docflow/accounts build:account
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  publicDir: resolve(__dirname, "public-account"),
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: resolve(__dirname, "../../infra/keycloak/themes/docflow-account/account/resources/app"),
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: { entry: resolve(__dirname, "src/account-app/entry.tsx"), formats: ["es"], fileName: () => "app.js", cssFileName: "app" }
  }
});
