// Keycloak security check for DocFlow. Two parts:
//
//   1. Static (always): reads infra/keycloak/realms/*.json, infra/docker-compose.yml and the env examples, and checks
//      them against the hardening rules in SECURITY-AUDIT.md.
//   2. Live (only with KC_URL): probes a running Keycloak over HTTP, without any credentials. It never creates,
//      changes or deletes anything; it only sends requests a stranger on the internet could send.
//
//   pnpm keycloak:security-check                               static only
//   KC_URL=https://auth-staging.docflow.ae pnpm keycloak:security-check   static + live
//
// Exit code 1 when any FAIL is reported (use it as a CI gate). WARN = review, does not fail the run.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIN_KEYCLOAK = "26.8.2"; // first 26.8 release with the November 2026 security fixes
const KC = process.env.KC_URL?.replace(/\/+$/, "");

const results = [];
const report = (status, area, msg) => results.push({ status, area, msg });
const pass = (a, m) => report("PASS", a, m);
const warn = (a, m) => report("WARN", a, m);
const fail = (a, m) => report("FAIL", a, m);

const cmpVersion = (a, b) => {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
};
/** "$(env:X:-default)" -> default (what you get when X is not set). */
const envDefault = (v) => (typeof v === "string" ? v.replace(/\$\(env:[A-Z0-9_]+(?::-([^)]*))?\)/g, (_, d) => d ?? "") : v);

// ---- static: Keycloak version ----------------------------------------------------------------------------------------

const compose = readFileSync(join(ROOT, "..", "docker-compose.yml"), "utf8");
const image = compose.match(/quay\.io\/keycloak\/keycloak:([\d.]+)/)?.[1];
if (!image) warn("version", "Keycloak image tag not found in infra/docker-compose.yml");
else if (cmpVersion(image, MIN_KEYCLOAK) < 0) fail("version", `Keycloak ${image} is older than ${MIN_KEYCLOAK} (missing published CVE fixes). Upgrade the image and keycloak-config-cli.`);
else pass("version", `Keycloak ${image} >= ${MIN_KEYCLOAK}`);
if (/command:\s*start-dev/.test(compose)) warn("compose", "docker-compose.yml runs start-dev: dev only, never deploy it (production: start --optimized)");
if (/-\s*"8080:8080"/.test(compose)) warn("compose", 'Keycloak port published on all interfaces ("8080:8080"); use "127.0.0.1:8080:8080" in dev');

// ---- static: realms --------------------------------------------------------------------------------------------------

const realms = readdirSync(join(ROOT, "realms")).filter((f) => f.endsWith(".json"))
  .map((f) => ({ file: f, r: JSON.parse(readFileSync(join(ROOT, "realms", f), "utf8")) }));

for (const { file, r } of realms) {
  const A = `realm ${r.realm}`;
  const isStaff = r.realm.includes("admin");

  envDefault(r.sslRequired) === "none" ? fail(A, "sslRequired defaults to none") : pass(A, `sslRequired default: ${envDefault(r.sslRequired)}`);
  r.bruteForceProtected ? pass(A, `brute-force protection on (failureFactor ${r.failureFactor ?? 30})`) : fail(A, "bruteForceProtected is off");
  if ((r.failureFactor ?? 30) > 10) warn(A, `failureFactor ${r.failureFactor ?? 30} is high (use <= 10)`);
  (r.accessTokenLifespan ?? 300) <= 300 ? pass(A, `access token lifespan ${r.accessTokenLifespan ?? 300}s`) : warn(A, `access token lifespan ${r.accessTokenLifespan}s > 300s`);
  r.eventsEnabled ? pass(A, "login events enabled") : fail(A, "eventsEnabled is not set: no record of logins, failures, resets");
  r.adminEventsEnabled ? pass(A, "admin events enabled") : fail(A, "adminEventsEnabled is not set: no record of admin changes (role grants, user edits)");
  if (r.eventsEnabled) {
    r.eventsExpiration > 0 ? pass(A, `login events kept ${Math.round(r.eventsExpiration / 86400)} days`) : warn(A, "eventsExpiration not set: login events are kept forever (set a retention period)");
  }
  if (r.adminEventsEnabled) {
    r.adminEventsDetailsEnabled ? pass(A, "admin events include the representation") : warn(A, "adminEventsDetailsEnabled off: admin events do not say what changed");
    Number(r.attributes?.adminEventsExpiration) > 0 ? pass(A, `admin events kept ${Math.round(Number(r.attributes.adminEventsExpiration) / 86400)} days`) : warn(A, "attributes.adminEventsExpiration not set: admin events are kept forever");
  }
  if (isStaff) {
    (r.eventsListeners ?? []).includes("docflow-breakglass-alert") ? pass(A, "break-glass login alert listener enabled") : fail(A, 'eventsListeners lacks "docflow-breakglass-alert": break-glass logins raise no alert');
  }
  r.revokeRefreshToken ? pass(A, "refresh token rotation on") : warn(A, "revokeRefreshToken is off: a stolen refresh token can be reused until it expires");

  const policy = r.passwordPolicy ?? "";
  const len = Number(policy.match(/length\((\d+)\)/)?.[1] ?? 0);
  len >= (isStaff ? 14 : 12) ? pass(A, `password length >= ${len}`) : warn(A, `password min length ${len} (recommend ${isStaff ? 14 : 12}+)`);
  if (!/passwordBlacklist|passwordBlocklist/.test(policy)) warn(A, "no passwordBlacklist: common/breached passwords are accepted");
  if (isStaff && !/passwordHistory/.test(policy)) warn(A, "no passwordHistory for staff");
  if (!/notEmail/.test(policy) && r.loginWithEmailAllowed) warn(A, "passwordPolicy lacks notEmail");

  if (isStaff) {
    // MFA: the realm's browser flow (a flow defined in this file) must contain an OTP/WebAuthn step that is REQUIRED,
    // in a sub-flow that is not DISABLED. The built-in "browser" flow fails: its OTP step is ALTERNATIVE (only if set up).
    // Whether Core gets proof of it is checked separately (acr.loa.map, minimum ACR); the E.1 login test checks the rest.
    const flows = new Map((r.authenticationFlows ?? []).map((f) => [f.alias, f]));
    const mfaStep = (alias, seen = new Set()) => {
      const f = flows.get(alias);
      if (!f || seen.has(alias)) return false;
      seen.add(alias);
      return (f.authenticationExecutions ?? []).some((e) =>
        e.authenticatorFlow
          ? e.requirement !== "DISABLED" && mfaStep(e.flowAlias, seen)
          : ["auth-otp-form", "webauthn-authenticator"].includes(e.authenticator) && e.requirement === "REQUIRED");
    };
    const totp = (r.requiredActions ?? []).find((a) => a.alias === "CONFIGURE_TOTP");
    r.browserFlow && mfaStep(r.browserFlow)
      ? pass(A, `staff MFA enforced: browser flow "${r.browserFlow}" requires an OTP/WebAuthn step`)
      : fail(A, `staff MFA not enforced: browser flow "${r.browserFlow ?? "browser (built-in)"}" has no REQUIRED OTP/WebAuthn step`);
    totp?.enabled && totp?.defaultAction ? pass(A, "CONFIGURE_TOTP is a default action for new staff") : fail(A, "CONFIGURE_TOTP is not a default action for new staff");
    /"mfa"\s*:\s*2/.test(r.attributes?.["acr.loa.map"] ?? "") ? pass(A, 'acr.loa.map maps "mfa" to level 2 (Core checks acr = "mfa")') : fail(A, 'acr.loa.map has no "mfa": 2 (Core cannot tell an MFA login from a password-only one)');
    if (["sha1", "sha256", "sha512"].every((x) => !String(r.otpPolicyAlgorithm ?? "").toLowerCase().includes(x)) || !r.otpPolicyDigits || !r.otpPolicyPeriod) {
      fail(A, "OTP policy incomplete (set otpPolicyAlgorithm, otpPolicyDigits, otpPolicyPeriod explicitly)");
    }
    // Password reset by email would let a mailbox reset the password (and, with the built-in reset flow, the OTP too).
    r.resetPasswordAllowed ? fail(A, "resetPasswordAllowed is on: a staff mailbox alone can take over the account (a platform_admin resets staff instead)") : pass(A, "self-service password reset off for staff");
    if (r.rememberMe) fail(A, "rememberMe enabled for staff");
    if (r.registrationAllowed) fail(A, "self-registration enabled in the staff realm");

    // Offline tokens (A8): neither the default role nor the default optional scopes may hand out offline_access.
    const defaultRole = (r.roles?.realm ?? []).find((x) => x.name === `default-roles-${r.realm}`);
    const offlineInRole = !defaultRole || (defaultRole.composites?.realm ?? []).includes("offline_access");
    const offlineInScopes = !r.defaultOptionalClientScopes || r.defaultOptionalClientScopes.includes("offline_access");
    offlineInRole || offlineInScopes
      ? fail(A, `offline_access still granted (${[offlineInRole && "default role not managed or includes it", offlineInScopes && "defaultOptionalClientScopes not set or includes it"].filter(Boolean).join("; ")})`)
      : pass(A, "offline_access removed from the default role and default scopes");
  }

  for (const c of r.clients ?? []) {
    const C = `${A} / ${c.clientId}`;
    if (c.implicitFlowEnabled) fail(C, "implicit flow enabled");
    if (c.directAccessGrantsEnabled) fail(C, "direct access (password) grant enabled");
    if (c.fullScopeAllowed !== false && c.clientId !== "admin-cli") { // admin-cli: only its password grant is managed here
      warn(C, c.publicClient
        ? "fullScopeAllowed not false: tokens carry every role the user has, incl. offline_access (a browser can get 30-day offline tokens)"
        : "fullScopeAllowed not false: service-account tokens carry every role it has; scope-map only the ones it needs");
    }
    if (c.publicClient && c.standardFlowEnabled) {
      c.attributes?.["pkce.code.challenge.method"] === "S256" ? pass(C, "PKCE S256 required") : fail(C, "public client without PKCE S256");
    }
    for (const u of [...(c.redirectUris ?? []), ...(c.webOrigins ?? [])]) {
      const d = envDefault(u);
      if (d === "*" || d === "/*") fail(C, `wildcard redirect/origin "${u}"`);
      if (/^http:\/\/(?!localhost|127\.0\.0\.1)/.test(d)) fail(C, `plain-http redirect/origin "${d}"`);
    }
    if (isStaff && c.publicClient) {
      const wild = [...(c.redirectUris ?? []), c.attributes?.["post.logout.redirect.uris"] ?? ""].flatMap((u) => u.split("##")).filter((u) => u.endsWith("*"));
      wild.length ? fail(C, `wildcard redirect URI(s) for a staff client: ${wild.join(", ")} (use exact URIs)`) : pass(C, "exact redirect URIs");
      (c.optionalClientScopes ?? ["offline_access"]).includes("offline_access") ? fail(C, "offline_access is an optional scope of this client (set optionalClientScopes without it)") : pass(C, "no offline_access scope");
      c.attributes?.["minimum.acr.value"] === "mfa" ? pass(C, 'minimum ACR "mfa": tokens for this client always need the TOTP step') : warn(C, 'no minimum.acr.value "mfa": the app must ask for acr=mfa itself');
    }
    if (c.serviceAccountsEnabled && c.standardFlowEnabled) warn(C, "service client also has standard flow enabled");
  }

  for (const u of r.users ?? []) {
    const roles = u.clientRoles?.["realm-management"];
    if (u.serviceAccountClientId && roles?.length) {
      const hot = roles.filter((x) => ["manage-users", "manage-realm", "manage-clients", "realm-admin"].includes(x));
      if (hot.length) warn(A, `service account ${u.serviceAccountClientId} holds ${hot.join(", ")}: its client secret is an admin key, keep it in Key Vault and rotate it`);
      // Keycloak 26.8.2+ (CVE-2026-19688): the admin REST API only accepts tokens with the kc-admin-api audience scope.
      const client = (r.clients ?? []).find((c) => c.clientId === u.serviceAccountClientId);
      (client?.defaultClientScopes ?? []).includes("kc-admin-api")
        ? pass(A, `service account ${u.serviceAccountClientId} has the kc-admin-api scope (admin API audience, 26.8.2+)`)
        : fail(A, `service account ${u.serviceAccountClientId} holds realm-management roles but lacks the kc-admin-api default scope: Keycloak 26.8.2+ answers its admin API calls with 401`);
    }
  }
  const adminCli = (r.clients ?? []).find((c) => c.clientId === "admin-cli");
  if (!adminCli) warn(A, "built-in admin-cli is not managed in the realm file: it allows the password grant by default (add it with directAccessGrantsEnabled: false)");
  else adminCli.directAccessGrantsEnabled === false ? pass(A, "admin-cli: password grant disabled") : fail(A, "admin-cli is in the realm file without directAccessGrantsEnabled: false (Keycloak's default allows the password grant)");
  if (file && r.users?.some((u) => u.credentials?.length)) fail(A, `${file} contains user passwords`);
}

// ---- static: env examples ------------------------------------------------------------------------------------------

const needed = new Set();
for (const { file } of realms) {
  const raw = readFileSync(join(ROOT, "realms", file), "utf8");
  for (const m of raw.matchAll(/\$\(env:([A-Z0-9_]+)(:-[^)]*)?\)/g)) needed.add(m[1]);
}
for (const envFile of ["production.env.example", "staging.env.example"]) {
  let text;
  try {
    text = readFileSync(join(ROOT, "env", envFile), "utf8");
  } catch {
    continue;
  }
  const have = new Set([...text.matchAll(/^([A-Z0-9_]+)=/gm)].map((m) => m[1]));
  const missing = [...needed].filter((v) => !have.has(v) && !/BACKCHANNEL/.test(v));
  missing.length ? fail(`env ${envFile}`, `missing ${missing.join(", ")} (secrets fail the import; URLs fall back to http://localhost)`) : pass(`env ${envFile}`, "every realm variable is listed");
  if (/IMPORT_FILES_LOCATIONS=.*dev-seed/.test(text)) fail(`env ${envFile}`, "imports dev-seed users (known passwords)");
  if (/KC_SSL_REQUIRED=none/.test(text)) fail(`env ${envFile}`, "KC_SSL_REQUIRED=none");
  if (/=dev-|=admin$/m.test(text)) fail(`env ${envFile}`, "contains dev secrets or admin/admin");
}

// ---- live --------------------------------------------------------------------------------------------------------

async function live() {
  const L = "live";
  const get = (url, init = {}) => fetch(url, { redirect: "manual", ...init });

  for (const { r } of realms) {
    const realm = r.realm;
    const well = await get(`${KC}/realms/${realm}/.well-known/openid-configuration`);
    if (well.status !== 200) {
      fail(`${L} ${realm}`, `discovery returned ${well.status}`);
      continue;
    }
    const cfg = await well.json();
    cfg.issuer.startsWith("https://") || /localhost|127\.0\.0\.1/.test(cfg.issuer)
      ? pass(`${L} ${realm}`, `issuer ${cfg.issuer}`)
      : fail(`${L} ${realm}`, `issuer is not https: ${cfg.issuer}`);

    // Password grant: "unauthorized_client" = disabled (good); "invalid_grant" = enabled (it checked the password).
    const clients = [...(r.clients ?? []).filter((c) => c.publicClient).map((c) => c.clientId), "admin-cli", "account-console"];
    for (const clientId of clients) {
      const res = await fetch(cfg.token_endpoint, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "password", client_id: clientId, username: `probe-${Date.now()}@invalid.test`, password: "x" }),
      });
      const body = await res.json().catch(() => ({}));
      if (body.error === "unauthorized_client" || body.error === "invalid_client") pass(`${L} ${realm}`, `${clientId}: password grant disabled`);
      else if (body.error === "invalid_grant") fail(`${L} ${realm}`, `${clientId}: password grant ENABLED (credentials can be checked without the login page)`);
      else warn(`${L} ${realm}`, `${clientId}: password grant probe returned ${res.status} ${body.error ?? ""}`);
    }

    // Redirect URI validation and implicit flow, on the first browser client.
    const browserClient = (r.clients ?? []).find((c) => c.publicClient && c.standardFlowEnabled);
    if (browserClient) {
      const evil = new URL(cfg.authorization_endpoint);
      Object.entries({ client_id: browserClient.clientId, redirect_uri: "https://evil.example/cb", response_type: "code", scope: "openid", code_challenge: "x".repeat(43), code_challenge_method: "S256" })
        .forEach(([k, v]) => evil.searchParams.set(k, v));
      const res = await get(evil);
      const loc = res.headers.get("location") ?? "";
      loc.startsWith("https://evil.example") ? fail(`${L} ${realm}`, "authorization endpoint redirects to an unregistered redirect_uri") : pass(`${L} ${realm}`, `unregistered redirect_uri refused (${res.status})`);

      const imp = new URL(cfg.authorization_endpoint);
      const redirect = envDefault(browserClient.redirectUris?.[0] ?? "").replace(/\*$/, "");
      Object.entries({ client_id: browserClient.clientId, redirect_uri: redirect, response_type: "token", scope: "openid", nonce: "n" }).forEach(([k, v]) => imp.searchParams.set(k, v));
      const ir = await get(imp);
      const iloc = ir.headers.get("location") ?? "";
      ir.status === 200 || (iloc.includes("access_token=")) ? fail(`${L} ${realm}`, "implicit flow (response_type=token) accepted") : pass(`${L} ${realm}`, "implicit flow refused");

      // Login page headers
      const page = await get(evil.toString().replace("https%3A%2F%2Fevil.example%2Fcb", encodeURIComponent(redirect)));
      const h = page.headers;
      const framing = h.get("x-frame-options") || /frame-ancestors/.test(h.get("content-security-policy") ?? "");
      framing ? pass(`${L} ${realm}`, "login page cannot be framed (clickjacking)") : fail(`${L} ${realm}`, "login page has no X-Frame-Options / frame-ancestors");
      h.get("x-content-type-options") === "nosniff" ? pass(`${L} ${realm}`, "nosniff set") : warn(`${L} ${realm}`, "X-Content-Type-Options missing");
      if (KC.startsWith("https://")) h.get("strict-transport-security") ? pass(`${L} ${realm}`, "HSTS set") : warn(`${L} ${realm}`, "HSTS missing (set it at the proxy)");
    }
  }

  // Things that should not be public on a production host.
  if (!/localhost|127\.0\.0\.1/.test(KC)) {
    for (const [path, what] of [["/admin/master/console/", "master admin console"], ["/realms/master/.well-known/openid-configuration", "master realm"], ["/metrics", "metrics"], ["/health", "health"]]) {
      const res = await get(`${KC}${path}`);
      res.status === 200 ? warn("live exposure", `${what} reachable from here (${path}): restrict at the proxy (VPN / IP allowlist)`) : pass("live exposure", `${what} not reachable (${res.status})`);
    }
  }
}

if (KC) {
  try {
    await live();
  } catch (e) {
    fail("live", `could not reach ${KC}: ${e.message}`);
  }
} else {
  warn("live", "live checks skipped (set KC_URL to probe a running Keycloak)");
}

// ---- output ------------------------------------------------------------------------------------------------------

const icon = { PASS: "✔", WARN: "!", FAIL: "✖" };
for (const s of ["FAIL", "WARN", "PASS"]) {
  const list = results.filter((x) => x.status === s);
  if (!list.length) continue;
  console.log(`\n${s} (${list.length})`);
  for (const x of list) console.log(`  ${icon[s]} [${x.area}] ${x.msg}`);
}
const count = (s) => results.filter((x) => x.status === s).length;
console.log(`\n${count("PASS")} passed, ${count("WARN")} warnings, ${count("FAIL")} failed`);
process.exit(count("FAIL") ? 1 : 0);
