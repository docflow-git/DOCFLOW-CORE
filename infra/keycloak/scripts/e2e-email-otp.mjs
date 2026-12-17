// End-to-end check of sign-up with the email code (required action VERIFY_EMAIL_OTP) on local Keycloak + Mailpit + Core API.
// Drives the real Keycloak pages over HTTP (like a browser: cookies, form posts, redirects not followed), reads the codes
// from Mailpit, and calls Core's /v1/me with the token.
//
//   pnpm test:keycloak-e2e
//
// Needs: docker compose stack up (Keycloak 8080, Mailpit 8026) with the providers built (pnpm build:keycloak) and the
// realm applied (pnpm keycloak:config); Core API on 4100 for case 1. Every account it creates is deleted at the end.
// Env overrides: KC_URL, MAILPIT_URL, CORE_API_URL, KC_ADMIN_USER, KC_ADMIN_PASSWORD.
import { createHash, randomBytes } from "node:crypto";

const KC = process.env.KC_URL ?? "http://localhost:8080";
const REALM = "docflow";
const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8026";
const API = process.env.CORE_API_URL ?? "http://localhost:4100/api";
const WEBSITE_REDIRECT = "http://localhost:3010/";
const RUN = Date.now().toString(36);
const INVITE_URL = `http://localhost:5174/invite/accept?token=e2e-${RUN}`;
const PASSWORD = "Docflow-E2e-2026";
const created = new Set();

// ---- tiny browser --------------------------------------------------------------------------------------------------

class Browser {
  cookies = new Map();
  /** Follows redirects while they stay on Keycloak; stops (and returns the 302) when one leaves it, like to redirect_uri. */
  async request(url, init = {}) {
    let res = await this.once(new URL(url, KC).toString(), init);
    for (let i = 0; i < 10 && (res.status === 302 || res.status === 303) && res.location; i++) {
      const next = new URL(res.location, KC).toString();
      if (!next.startsWith(KC)) break;
      res = await this.once(next, {});
    }
    return res;
  }
  async once(url, init = {}) {
    const headers = { ...(init.headers ?? {}) };
    if (url.startsWith(KC) && this.cookies.size) headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await fetch(url, { ...init, headers, redirect: "manual" });
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair, ...attrs] = c.split(";");
      const i = pair.indexOf("=");
      const name = pair.slice(0, i).trim();
      const value = pair.slice(i + 1).trim();
      const expired = attrs.some(a => /max-age=0\b/i.test(a.trim()) || /expires=Thu, 01 Jan 1970/i.test(a.trim()));
      if (!value || expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const html = res.status === 200 ? await res.text() : "";
    return { status: res.status, location: res.headers.get("location") ?? "", html };
  }
  get(url) {
    return this.request(url);
  }
  post(url, form) {
    return this.request(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form).toString() });
  }
}

/** A string or scalar value from the kcContext object Keycloakify embeds in the page. */
function ctx(html, key) {
  const m = new RegExp(`"${key}":\\s*("(?:[^"\\\\]|\\\\.)*"|true|false|-?\\d+)`).exec(html);
  if (!m) return undefined;
  return JSON.parse(m[1]);
}
const pageId = html => /kcContext\.pageId = "([^"]+)"/.exec(html)?.[1];
const pageText = html =>
  html
    .replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/\\'/g, "'")
    .replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

// ---- OIDC ----------------------------------------------------------------------------------------------------------

async function authorize(browser, { clientId, redirectUri, loginHint, prompt }) {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const q = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: "code", scope: "openid email profile", state: randomBytes(8).toString("hex"), nonce: randomBytes(8).toString("hex"), code_challenge: challenge, code_challenge_method: "S256" });
  if (loginHint) q.set("login_hint", loginHint);
  if (prompt) q.set("prompt", prompt);
  const res = await browser.get(`${KC}/realms/${REALM}/protocol/openid-connect/auth?${q}`);
  return { res, verifier, clientId, redirectUri };
}

async function exchange(flow, location) {
  const code = new URL(location).searchParams.get("code");
  if (!code) throw new Error(`no code in ${location}`);
  const res = await fetch(`${KC}/realms/${REALM}/protocol/openid-connect/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", client_id: flow.clientId, redirect_uri: flow.redirectUri, code, code_verifier: flow.verifier })
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`token: ${res.status} ${JSON.stringify(body)}`);
  return body;
}

const claims = jwt => JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());

// ---- admin + mailpit -----------------------------------------------------------------------------------------------

let adminToken;
async function admin(path, init = {}) {
  if (!adminToken) {
    const r = await fetch(`${KC}/realms/master/protocol/openid-connect/token`, {
      method: "POST",
      body: new URLSearchParams({ grant_type: "password", client_id: "admin-cli", username: process.env.KC_ADMIN_USER ?? "admin", password: process.env.KC_ADMIN_PASSWORD ?? "admin" })
    });
    adminToken = (await r.json()).access_token;
  }
  const res = await fetch(`${KC}/admin/realms/${REALM}${path}`, { ...init, headers: { authorization: `Bearer ${adminToken}`, "content-type": "application/json", ...(init.headers ?? {}) } });
  return res.status === 204 ? null : res.json();
}
const userByEmail = async email => (await admin(`/users?email=${encodeURIComponent(email)}&exact=true`))[0];

async function mails(email) {
  const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  return (await r.json()).messages ?? [];
}
/** Waits for a new email (more than `before`) and returns the code from its subject. */
async function nextCode(email, before) {
  for (let i = 0; i < 40; i++) {
    const list = await mails(email);
    if (list.length > before) {
      const m = /^(\d{6}) is your DocFlow verification code$/.exec(list[0].Subject);
      if (!m) throw new Error(`unexpected subject: ${list[0].Subject}`);
      return { code: m[1], message: list[0], count: list.length };
    }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`no code email for ${email}`);
}

// ---- tiny test runner ----------------------------------------------------------------------------------------------

const results = [];
function check(cond, what, detail) {
  if (!cond) throw new Error(`${what}${detail !== undefined ? ` (got: ${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  steps.push(what);
}
let steps = [];
async function test(name, fn) {
  steps = [];
  try {
    await fn();
    results.push({ name, ok: true, steps });
    console.log(`PASS  ${name}`);
    for (const s of steps) console.log(`        ✓ ${s}`);
  } catch (e) {
    results.push({ name, ok: false, steps, error: e.message });
    console.log(`FAIL  ${name}`);
    for (const s of steps) console.log(`        ✓ ${s}`);
    console.log(`        ✗ ${e.message}`);
  }
}

const email = n => `e2e-${RUN}-${n}@docflow.test`;

/** Opens Create account and submits it. Returns the browser, the flow and the page after submit. */
async function register(addr, { clientId = "core-website", redirectUri = WEBSITE_REDIRECT, loginHint, fullName = ["Test", "User"] } = {}) {
  const b = new Browser();
  const flow = await authorize(b, { clientId, redirectUri, loginHint, prompt: "create" });
  if (pageId(flow.res.html) !== "register.ftl") throw new Error(`expected register page, got ${flow.res.status} ${pageId(flow.res.html)}`);
  created.add(addr);
  const after = await b.post(ctx(flow.res.html, "registrationAction"), {
    firstName: fullName[0], lastName: fullName[1], email: addr, password: PASSWORD, "password-confirm": PASSWORD, termsAccepted: "on"
  });
  return { b, flow, page: after };
}

// ---- cases ---------------------------------------------------------------------------------------------------------

await test("1. normal signup -> code from Mailpit -> verified -> signed in -> /v1/me", async () => {
  const addr = email("signup");
  const { b, flow, page } = await register(addr, { fullName: ["Sara", "Al Hassan"] });
  check(page.status === 200 && pageId(page.html) === "login-email-otp.ftl", "after the form Keycloak shows the code page (not the link page)", `${page.status} ${pageId(page.html)}`);
  check(ctx(page.html, "otpEmail") === addr, `code page says it was sent to ${addr}`, ctx(page.html, "otpEmail"));
  check(ctx(page.html, "otpFromInvite") === false && ctx(page.html, "otpCanChangeEmail") === true, "not an invite: 'Use a different email' is offered");

  const user = await userByEmail(addr);
  const creds = await admin(`/users/${user.id}/credentials`);
  check(creds.some(c => c.type === "password"), "the password typed on the form was saved (the earlier bug)", creds.map(c => c.type));
  check(user.emailVerified === false && user.firstName === "Sara" && user.lastName === "Al Hassan", "user is unverified; full name split into firstName/lastName", user);
  check(!(user.requiredActions ?? []).includes("UPDATE_PASSWORD"), "no 'set a new password' step", user.requiredActions);

  const { code, message } = await nextCode(addr, 0);
  check(/^\d{6}$/.test(code), `code email arrived in Mailpit: "${message.Subject}"`);
  const done = await b.post(ctx(page.html, "loginAction"), { action: "verify", code });
  check(done.status === 302 && done.location.startsWith(WEBSITE_REDIRECT), "correct code -> redirect to redirect_uri", `${done.status} ${done.location}`);

  const tokens = await exchange(flow, done.location);
  const at = claims(tokens.access_token);
  check(at.email === addr && at.email_verified === true, "access token has email and email_verified=true", { email: at.email, email_verified: at.email_verified });
  check((await userByEmail(addr)).emailVerified === true, "Keycloak user is now email-verified");

  const me = await fetch(`${API}/v1/me`, { headers: { authorization: `Bearer ${tokens.access_token}` } });
  const meBody = await me.json().catch(() => ({}));
  check(me.status === 200, "GET /v1/me with the token -> 200", `${me.status} ${JSON.stringify(meBody).slice(0, 200)}`);
  const meUser = meBody.data ?? meBody;
  check(JSON.stringify(meUser).includes(addr), "Core returns the signed-in user", JSON.stringify(meBody).slice(0, 200));
});

await test("2. wrong code, then the right one (+ resend cooldown)", async () => {
  const addr = email("wrong");
  const { b, flow, page } = await register(addr, { fullName: ["Madonna", ""] });
  check(pageId(page.html) === "login-email-otp.ftl", "code page shown");
  check(!(await userByEmail(addr)).lastName, "one-word full name accepted (lastName optional)");
  const { code } = await nextCode(addr, 0);
  const wrong = code === "000000" ? "111111" : "000000";

  const bad = await b.post(ctx(page.html, "loginAction"), { action: "verify", code: wrong });
  check(bad.status === 200 && pageId(bad.html) === "login-email-otp.ftl", "wrong code -> stays on the code page");
  check(pageText(bad.html).includes("That code isn't right. 4 tries left."), "error: \"That code isn't right. 4 tries left.\"", (/.{0,120}tries left.{0,40}/.exec(pageText(bad.html)) ?? /.{0,200}"code".{0,200}/s.exec(pageText(bad.html)))?.[0]);
  check((await userByEmail(addr)).emailVerified === false, "still unverified after a wrong code");

  const resend = await b.post(ctx(bad.html, "loginAction"), { action: "resend" });
  check(/Wait \d+ seconds before requesting another code/.test(pageText(resend.html)), "resend within 60 s is refused with a wait message");
  check(Number(ctx(resend.html, "otpResendIn")) > 0, `countdown value sent to the page: ${ctx(resend.html, "otpResendIn")} s`);
  check((await mails(addr)).length === 1, "no second email was sent");

  const ok = await b.post(ctx(resend.html, "loginAction"), { action: "verify", code });
  check(ok.status === 302 && ok.location.startsWith(WEBSITE_REDIRECT), "right code after a wrong one -> redirect_uri", `${ok.status} ${ok.location}`);
  const tokens = await exchange(flow, ok.location);
  check(claims(tokens.access_token).email_verified === true, "token: email_verified=true");
});

let invitee;
await test("3. invite: login_hint -> sign-up with locked email -> code -> back on redirect_uri", async () => {
  invitee = email("invitee");
  const b = new Browser();
  const flow = await authorize(b, { clientId: "kyb-web", redirectUri: INVITE_URL, loginHint: invitee });
  check(flow.res.status === 200 && pageId(flow.res.html) === "login.ftl", "kyb-web accepts redirect_uri /invite/accept?token=… and shows Sign in", `${flow.res.status} ${flow.res.location}`);
  check(ctx(flow.res.html, "username") === invitee, "login_hint prefills the email on Sign in", ctx(flow.res.html, "username"));

  const reg = await b.get(ctx(flow.res.html, "registrationUrl"));
  check(pageId(reg.html) === "register.ftl", "Sign in -> Create account");
  check(ctx(reg.html, "inviteEmail") === invitee, "register page gets inviteEmail (email shown read-only)", ctx(reg.html, "inviteEmail"));
  created.add(invitee);
  created.add(email("someone-else"));

  const tampered = await b.post(ctx(reg.html, "registrationAction"), { firstName: "Omar", lastName: "Invited", email: email("someone-else"), password: PASSWORD, "password-confirm": PASSWORD, termsAccepted: "on" });
  check(pageId(tampered.html) === "register.ftl" && pageText(tampered.html).includes("Use the email address you were invited with."), "a different email is rejected by Keycloak (server check)");
  check((await userByEmail(email("someone-else"))) === undefined, "no account created for the other address");

  const noTerms = await b.post(ctx(tampered.html, "registrationAction"), { firstName: "Omar", lastName: "Invited", email: invitee, password: PASSWORD, "password-confirm": PASSWORD });
  check(pageId(noTerms.html) === "register.ftl" && pageText(noTerms.html).includes("Accept the terms to create your account."), "terms are enforced on the server too");

  const weak = await b.post(ctx(noTerms.html, "registrationAction"), { firstName: "Omar", lastName: "Invited", email: invitee, password: "short", "password-confirm": "short", termsAccepted: "on" });
  check(pageId(weak.html) === "register.ftl" && ctx(weak.html, "length") === 10, "weak password rejected by the server; page gets the policy (length 10) for its checklist");

  const page = await b.post(ctx(weak.html, "registrationAction"), { firstName: "Omar", lastName: "Invited", email: invitee, password: PASSWORD, "password-confirm": PASSWORD, termsAccepted: "on" });
  check(pageId(page.html) === "login-email-otp.ftl", "registered -> code page");
  check(ctx(page.html, "otpFromInvite") === true && ctx(page.html, "otpCanChangeEmail") === false, "invite: 'Use a different email' is hidden");

  const hack = await b.post(ctx(page.html, "loginAction"), { action: "change-email", email: email("hijack") });
  check(pageId(hack.html) === "login-email-otp.ftl" && (await userByEmail(invitee)) !== undefined && (await userByEmail(email("hijack"))) === undefined, "a hand-made change-email request is ignored on invites");

  const { code } = await nextCode(invitee, 0);
  const done = await b.post(ctx(hack.html, "loginAction"), { action: "verify", code });
  check(done.status === 302 && done.location.startsWith(`${INVITE_URL}&`), "after the code -> back on the invite redirect_uri (not the accounts home)", done.location);
  const tokens = await exchange(flow, done.location);
  const id = claims(tokens.id_token);
  const at = claims(tokens.access_token);
  check(id.email === invitee && id.email_verified === true && at.email === invitee && at.email_verified === true, "kyb-web ID and access tokens carry email + email_verified");
});

let signedIn;
await test("4. existing user with login_hint -> sign in -> back on redirect_uri", async () => {
  const b = new Browser();
  const flow = await authorize(b, { clientId: "kyb-web", redirectUri: INVITE_URL, loginHint: invitee });
  check(ctx(flow.res.html, "username") === invitee, "email prefilled from login_hint");
  const res = await b.post(ctx(flow.res.html, "loginAction"), { username: invitee, password: PASSWORD });
  check(res.status === 302 && res.location.startsWith(`${INVITE_URL}&`), "verified user goes straight back to the invite page (no code asked again)", `${res.status} ${res.location}`);
  const tokens = await exchange(flow, res.location);
  signedIn = { b, tokens };
});

await test("5. wrong account signed in -> logout with post_logout_redirect_uri -> back on the invite page", async () => {
  if (!signedIn) throw new Error("needs case 4");
  const { b, tokens } = signedIn;
  // Signed in as the invitee; the invite is for someone else, so the product signs out and continues.
  const sso = await authorize(b, { clientId: "kyb-web", redirectUri: INVITE_URL, loginHint: email("other-invitee") });
  check(sso.res.status === 302 && sso.res.location.startsWith(`${INVITE_URL}&`), "before: the browser has a session (SSO returns at once, without a page)", `${sso.res.status}`);

  const q = new URLSearchParams({ id_token_hint: tokens.id_token, post_logout_redirect_uri: INVITE_URL });
  const out = await b.get(`${KC}/realms/${REALM}/protocol/openid-connect/logout?${q}`);
  check(out.status === 302 && out.location === INVITE_URL, "logout redirects straight to the invite page, no confirmation page", `${out.status} ${out.location} ${pageId(out.html) ?? ""}`);

  const again = await authorize(b, { clientId: "kyb-web", redirectUri: INVITE_URL, loginHint: email("other-invitee") });
  check(again.res.status === 200 && pageId(again.res.html) === "login.ftl", "after: the sign-in page is shown (session ended)");
  check(ctx(again.res.html, "username") === email("other-invitee"), "and it is prefilled with the new invitee's email");
});

await test("6. an unverified user can't get a token", async () => {
  const addr = email("unverified");
  const { b, page } = await register(addr);
  check(pageId(page.html) === "login-email-otp.ftl", "registered, stopped at the code page");

  const same = await authorize(b, { clientId: "core-website", redirectUri: WEBSITE_REDIRECT });
  check(!(same.res.status === 302 && same.res.location.includes("code=")), "same browser, new authorization request: no code issued", `${same.res.status} ${same.res.location}`);

  const fresh = new Browser();
  const flow = await authorize(fresh, { clientId: "core-website", redirectUri: WEBSITE_REDIRECT });
  const login = await fresh.post(ctx(flow.res.html, "loginAction"), { username: addr, password: PASSWORD });
  check(login.status === 200 && pageId(login.html) === "login-email-otp.ftl", "password sign-in in a new browser -> code page, no redirect with a code", `${login.status} ${login.location}`);
  check(ctx(login.html, "otpEmail") === addr, "a code is sent for the sign-in too");

  const grant = await fetch(`${KC}/realms/${REALM}/protocol/openid-connect/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "password", client_id: "admin-cli", username: addr, password: PASSWORD, scope: "openid" })
  });
  const body = await grant.json();
  // unauthorized_client: admin-cli has the password grant disabled in the realm file (the normal case now);
  // invalid_grant: the grant is allowed but refused because the email is not verified. Either way: no token.
  check(grant.status === 400 && ["unauthorized_client", "invalid_grant"].includes(body.error) && !body.access_token, `password grant refused: ${body.error} "${body.error_description}"`, body);
  check((await userByEmail(addr)).emailVerified === false, "user is still unverified");
});

await test("extra: 'Use a different email' -> code to the new address -> verified", async () => {
  const first = email("typo");
  const fixed = email("fixed");
  created.add(fixed);
  const { b, flow, page } = await register(first);
  await nextCode(first, 0);
  const changed = await b.post(ctx(page.html, "loginAction"), { action: "change-email", email: fixed });
  check(pageId(changed.html) === "login-email-otp.ftl" && ctx(changed.html, "otpEmail") === fixed, "code page now shows the new address", ctx(changed.html, "otpEmail"));
  const { code } = await nextCode(fixed, 0);
  const done = await b.post(ctx(changed.html, "loginAction"), { action: "verify", code });
  check(done.status === 302 && done.location.startsWith(WEBSITE_REDIRECT), "code from the new address works");
  const tokens = await exchange(flow, done.location);
  check(claims(tokens.access_token).email === fixed, "token has the new email");
  check((await userByEmail(first)) === undefined, "the mistyped address is free again");
});

await test("extra: 5 wrong codes drop the code; a new code is needed", async () => {
  const addr = email("locked");
  const { b, page } = await register(addr);
  const { code } = await nextCode(addr, 0);
  const wrong = code === "000000" ? "111111" : "000000";
  let last = page;
  for (let i = 0; i < 5; i++) last = await b.post(ctx(last.html, "loginAction"), { action: "verify", code: wrong });
  check(pageText(last.html).includes("Too many wrong tries. Request a new code."), "5th wrong code: 'Too many wrong tries. Request a new code.'");
  const after = await b.post(ctx(last.html, "loginAction"), { action: "verify", code });
  check(after.status === 200 && pageText(after.html).includes("Request a new code to continue."), "even the right code is refused now");
});

// ---- cleanup + summary ---------------------------------------------------------------------------------------------

for (const addr of created) {
  const u = await userByEmail(addr).catch(() => undefined);
  if (u) await admin(`/users/${u.id}`, { method: "DELETE" });
}
const passed = results.filter(r => r.ok).length;
console.log(`\n${passed}/${results.length} passed. Test accounts deleted from Keycloak.`);
process.exit(passed === results.length ? 0 : 1);
