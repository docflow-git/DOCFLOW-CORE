import "reflect-metadata";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { ForbiddenException, HttpException, type ExecutionContext } from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants";
import { OwnerGuard } from "../../common/guards/owner.guard";
import { CheckoutController } from "../checkout/checkout.controller";
import { CheckoutService } from "../checkout/checkout.service";
import { OrganisationsController } from "../organisations/organisations.controller";
import { DataSource } from "typeorm";
import { OrganisationAccessRepository } from "../access/organisation-access.repository";
import { OrganisationAccessService } from "../access/organisation-access.service";
import type { AuthUser } from "../auth/auth.types";
import { EmailDispatcher } from "../mail/email-dispatcher.service";
import type { MailMessage, MailService } from "../mail/mail.service";
import { OrganisationsService } from "../organisations/organisations.service";
import { startProduct } from "../organisations/product-start";
import { SubscriptionSyncService } from "../stripe/subscription-sync.service";
import { AdminUsersController } from "../users/admin-users.controller";
import { InternalUsersController } from "../users/internal-users.controller";
import { User } from "../users/user.entity";
import { UsersService } from "../users/users.service";
import { InternalMembersController } from "./internal-members.controller";
import { OrganisationMembersController } from "./members.controller";
import { InvitationsService } from "./invitations.service";
import { ownerGetsProduct } from "./member-store";
import type { InvitationView } from "./members.dto";
import { MembersService } from "./members.service";

/**
 * Members against a real Postgres (TEST_DATABASE_URL = the docflow_test database, as docflow_app), so locks, triggers and
 * constraints are the real ones. Skipped without TEST_DATABASE_URL. Every run uses its own products and organisations, so
 * runs never see each other's rows and nothing needs deleting.
 */
const URL = process.env.TEST_DATABASE_URL;
const RUN = randomBytes(3).toString("hex");
const KYB = `kyb_${RUN}`;
const WS = `ws_${RUN}`;
const CRM = `crm_${RUN}`;
const KYB_CLIENT = `kyb-api-${RUN}`;

let ds: DataSource;
let users: UsersService;
let members: MembersService;
let invitations: InvitationsService;
/**
 * Stand-in for the customer realm's Keycloak admin API: `kcAccounts[email] = true` (has a password) / false (no password yet);
 * absent = no account. `kcDown` makes every call fail. `kcEmails` records the action emails sent.
 */
const kcAccounts: Record<string, boolean> = {};
let kcDown = false;
const kcEmails: { userId: string; actions: string[]; clientId: string; redirectUri: string; lifespanSeconds: number }[] = [];
const fakeKeycloak = {
  findByEmail: async (email: string) => { if (kcDown) throw new Error("Keycloak unreachable"); return email in kcAccounts ? { id: `kc-${email}` } : undefined; },
  hasPassword: async (id: string) => { if (kcDown) throw new Error("Keycloak unreachable"); return kcAccounts[id.replace(/^kc-/, "")] === true; },
  executeActionsEmail: async (userId: string, o: { actions: string[]; clientId: string; redirectUri: string; lifespanSeconds: number }) => { kcEmails.push({ userId, ...o }); },
};
const cfg = { inviteTtlDays: 7, myDocflowUrl: "https://my.docflow.test", myDocflowClientId: "core-store" };

interface Person { id: string; sub: string; email: string; auth: AuthUser }

const rand = () => randomBytes(4).toString("hex");

async function person(name: string, o: { verified?: boolean } = {}): Promise<Person> {
  const sub = randomUUID();
  const email = `${name}-${rand()}@acme.test`;
  const [row] = await ds.query(`INSERT INTO users (keycloak_sub, email, email_verified) VALUES ($1, $2, true) RETURNING id`, [sub, email]);
  return { id: row.id, sub, email, auth: { id: sub, realm: "customer", email, emailVerified: o.verified ?? true, roles: [] } };
}

/** An organisation owned by `owner` (raw SQL; its owner member row comes from the database trigger). */
async function organisation(owner: Person): Promise<string> {
  const [org] = await ds.query(`INSERT INTO organisations (name, owner_user_id, billing_email) VALUES ($1, $2, $3) RETURNING id`, [`Org ${rand()}`, owner.id, owner.email]);
  return org.id;
}

/** A subscription to `product` (its own plan with `seats` seats; null = unlimited). Live ones also give the owner the product. */
async function subscribe(orgId: string, product: string, o: { seats: number | null; status?: string; trialEnd?: Date | null }) {
  const status = o.status ?? "active";
  const [plan] = await ds.query(
    `INSERT INTO plans (product_code, code, name, price_amount, billing_interval, seats_included, status, is_public)
     VALUES ($1, $2, 'Test plan', 99, 'month', $3, 'active', true) RETURNING id`,
    [product, `p_${RUN}_${rand()}`, o.seats],
  );
  const stripeId = ["incomplete", "incomplete_expired", "trialing"].includes(status) ? null : `sub_${rand()}`;
  const [sub] = await ds.query(
    `INSERT INTO subscriptions (org_id, product_code, plan_id, status, stripe_subscription_id, trial_start, trial_end,
                                price_amount, currency, billing_interval, interval_count, vat_inclusive)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 99, 'AED', 'month', 1, false) RETURNING id`,
    [orgId, product, plan.id, status, stripeId, o.trialEnd ? new Date(Date.now() - 86_400_000) : null, o.trialEnd ?? null],
  );
  if (["active", "past_due"].includes(status) || (status === "trialing" && (!o.trialEnd || o.trialEnd > new Date()))) {
    await ds.transaction((m) => ownerGetsProduct(m, orgId, product, { type: "system", id: "test" }));
  }
  return { subscriptionId: sub.id as string, stripeId, planId: plan.id as string };
}

/** The token from the newest invitation email to `email` (what the person clicks). */
async function tokenFor(email: string): Promise<string> {
  const [row] = await ds.query(`SELECT payload->>'acceptUrl' AS url FROM email_outbox WHERE to_email = $1 ORDER BY seq DESC LIMIT 1`, [email]);
  assert.ok(row?.url, `no invitation email to ${email}`);
  assert.ok(row.url.startsWith("https://my.docflow.test/invite/accept#token="), row.url);
  return row.url.split("#token=")[1];
}

/**
 * A product invites `email` (the internal API's service method; the product is `product`, the inviter must be a member with it).
 * Answers the invitation (outcome "invited"); throws when refused.
 */
async function inviteVia(inviter: Person, orgId: string, email: string, product: string, productRoles: string[] = []) {
  const res = await invitations.inviteFromProduct(orgId, { email, invitedByUserId: inviter.id, product, productRoles });
  assert.equal(res.outcome, "invited", `expected a new invitation for ${email}, got ${res.outcome}`);
  return (res as { invitation: InvitationView }).invitation;
}

/**
 * `who` joins `orgId` with `products`: the first product invites them and they accept, then each other product adds itself
 * (they are an active member by then). Product invitations give the organisation role "member". No API makes an admin (MVP:
 * owner and member only), but the database still allows the role: tests that need one set it directly.
 */
async function join(orgId: string, inviter: Person, who: Person, products: string[], role: "admin" | "member" = "member") {
  const [first, ...rest] = products;
  await inviteVia(inviter, orgId, who.email, first!);
  const joined = await invitations.accept(who.auth, await tokenFor(who.email));
  for (const p of rest) await invitations.inviteFromProduct(orgId, { email: who.email, invitedByUserId: inviter.id, product: p, productRoles: [] });
  if (role === "admin") await ds.query(`UPDATE organisation_members SET role = 'admin' WHERE org_id = $1 AND user_id = $2`, [orgId, who.id]);
  return joined;
}

async function fails(p: Promise<unknown>, status: number, code?: string): Promise<Record<string, unknown>> {
  try {
    await p;
  } catch (e) {
    assert.ok(e instanceof HttpException, `expected HTTP ${status} ${code ?? ""}, got ${e}`);
    const body = e.getResponse() as Record<string, unknown>;
    assert.equal(e.getStatus(), status, JSON.stringify(body));
    if (code) assert.equal(body.code, code, JSON.stringify(body));
    return body;
  }
  assert.fail(`expected HTTP ${status} ${code ?? ""}, but it succeeded`);
}

const memberRow = async (orgId: string, userId: string) =>
  (await ds.query(`SELECT role, status, products, version FROM organisation_members WHERE org_id = $1 AND user_id = $2`, [orgId, userId]))[0];
const events = async (orgId: string) =>
  ds.query(`SELECT event_type AS type, destination, aggregate_version AS version, payload FROM outbox_events WHERE org_id = $1 AND aggregate_type = 'member' ORDER BY seq`, [orgId]);
const actions = async (orgId: string) => (await ds.query(`SELECT action FROM audit_log WHERE org_id = $1 ORDER BY occurred_at`, [orgId])).map((r: { action: string }) => r.action);

describe("members (database)", { skip: !URL && "TEST_DATABASE_URL not set" }, () => {
  before(async () => {
    ds = await new DataSource({ type: "postgres", url: URL, entities: [User], extra: { max: 10 } }).initialize();
    users = new UsersService(ds.getRepository(User));
    members = new MembersService(ds, users);
    invitations = new InvitationsService(ds, users, cfg, fakeKeycloak as never);
    for (const [code, client] of [[KYB, KYB_CLIENT], [WS, null], [CRM, null]] as const) {
      await ds.query(
        `INSERT INTO products (code, name, tagline, category, app_url, status, default_trial_days, api_client_id)
         VALUES ($1, $2, 'Test product', 'compliance', 'https://example.test', 'active', 14, $3)`,
        [code, `Product ${code}`, client],
      );
    }
  });
  after(() => ds?.destroy());

  describe("owner rows and owner products", () => {
    it("POST /v1/organisations: the database creates exactly one owner row; no product yet, so no member event", async () => {
      const owner = await person("founder");
      const orgs = new OrganisationsService(ds, users, { limitPerUser: 5 }, {} as OrganisationAccessService);
      const org = await orgs.create(owner.auth, { name: `New ${rand()}` });
      assert.deepEqual(await memberRow(org.id, owner.id), { role: "owner", status: "active", products: [], version: 1 });
      const [{ n }] = await ds.query(`SELECT count(*)::int AS n FROM organisation_members WHERE org_id = $1`, [org.id]);
      assert.equal(n, 1);
      assert.deepEqual(await events(org.id), []);
    });

    it("POST /v1/organisations with a product (legacy, starts a trial): one owner row and exactly one member.added", async () => {
      const owner = await person("legacy");
      const LEG = `leg_${RUN}`;
      await ds.query(
        `INSERT INTO products (code, name, tagline, category, app_url, status, default_trial_days) VALUES ($1, 'Legacy', 'Test product', 'compliance', 'https://example.test', 'active', 14)
         ON CONFLICT (code) DO NOTHING`,
        [LEG],
      );
      await ds.query(
        `INSERT INTO plans (product_code, code, name, price_amount, billing_interval, seats_included, status, is_public, sort_order)
         VALUES ($1, $2, 'Default', 99, 'month', 3, 'active', true, 0)`,
        [LEG, `p_${RUN}_leg_${rand()}`],
      );
      const orgs = new OrganisationsService(ds, users, { limitPerUser: 5 }, {} as OrganisationAccessService);
      const org = await orgs.create(owner.auth, { name: `Legacy ${rand()}`, product: LEG });
      assert.equal(org.subscription?.status, "trialing");
      assert.deepEqual((await memberRow(org.id, owner.id)).products, [LEG]);
      const [{ n }] = await ds.query(`SELECT count(*)::int AS n FROM organisation_members WHERE org_id = $1`, [org.id]);
      assert.equal(n, 1);
      assert.deepEqual((await events(org.id)).map((e: { type: string; destination: string }) => [e.type, e.destination]), [["member.added", LEG]]);
    });

    it("an organisation inserted by raw SQL (no API code at all) still gets its owner row", async () => {
      const owner = await person("raw");
      const [org] = await ds.query(
        `INSERT INTO organisations (name, owner_user_id, billing_email) VALUES ($1, $2, $3) RETURNING id, created_at`,
        [`Raw ${rand()}`, owner.id, owner.email],
      );
      const [row] = await ds.query(`SELECT user_id, role, status, products, joined_at FROM organisation_members WHERE org_id = $1`, [org.id]);
      assert.deepEqual(row, { user_id: owner.id, role: "owner", status: "active", products: [], joined_at: org.created_at });
      const [{ n }] = await ds.query(`SELECT count(*)::int AS n FROM organisation_members WHERE org_id = $1`, [org.id]);
      assert.equal(n, 1);
    });

    it("starting a trial gives the owner the product, with member.added to that product", async () => {
      const owner = await person("trial");
      const orgId = await organisation(owner);
      await ds.query(
        `INSERT INTO plans (product_code, code, name, price_amount, billing_interval, seats_included, status, is_public, sort_order)
         VALUES ($1, $2, 'Default', 99, 'month', 3, 'active', true, 0)`,
        [WS, `p_${RUN}_default_${rand()}`],
      );
      const started = await ds.transaction((m) => startProduct(m, { orgId, product: WS, userId: owner.id, userEmail: owner.email }));
      assert.equal(started.status, "trialing");
      assert.deepEqual((await memberRow(orgId, owner.id)).products, [WS]);
      const ev = await events(orgId);
      assert.deepEqual(ev.map((e: { type: string; destination: string }) => [e.type, e.destination]), [["member.added", WS]]);
      assert.equal(ev[0].payload.role, "owner");
      assert.ok((await actions(orgId)).includes("member.product_added"));
    });

    it("a paid subscription going live (Stripe webhook) gives the owner the product; a cancellation changes nothing", async () => {
      const owner = await person("paid");
      const orgId = await organisation(owner);
      const { stripeId } = await subscribe(orgId, CRM, { seats: 5, status: "unpaid" });
      assert.deepEqual((await memberRow(orgId, owner.id)).products, []);
      const now = Math.floor(Date.now() / 1000);
      const stripeSub = (status: string, created: number) => ({
        id: stripeId, status, items: { data: [{ current_period_start: now, current_period_end: now + 2_592_000, price: { id: "price_x" } }] },
        trial_start: null, trial_end: null, cancel_at_period_end: false, canceled_at: status === "canceled" ? created : null, ended_at: status === "canceled" ? created : null,
      });
      const sync = new SubscriptionSyncService();
      await ds.transaction((m) => sync.sync(m, stripeSub("active", now) as never, { id: "evt_1", type: "customer.subscription.updated", actor: "stripe", created: now }));
      assert.deepEqual((await memberRow(orgId, owner.id)).products, [CRM]);
      await ds.transaction((m) => sync.sync(m, stripeSub("canceled", now + 5) as never, { id: "evt_2", type: "customer.subscription.deleted", actor: "stripe", created: now + 5 }));
      assert.deepEqual((await memberRow(orgId, owner.id)).products, [CRM], "a cancellation does not change membership");
    });

    it("a disabled user loses every membership except their owner rows", async () => {
      const owner = await person("o");
      const both = await person("both");
      const theirs = await organisation(both);
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await join(orgId, owner, both, [KYB]);
      await ds.query(`UPDATE users SET status = 'disabled', disabled_at = now() WHERE id = $1`, [both.id]);
      assert.equal((await memberRow(orgId, both.id)).status, "removed");
      assert.equal((await memberRow(theirs, both.id)).status, "active");
    });
  });

  describe("invite, lookup, accept", () => {
    it("invites by email (token only in the link's fragment), the page can look it up, and accepting makes an active member", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 3 });

      const inv = await inviteVia(owner, orgId, ana.email, KYB);
      assert.equal(inv.status, "pending");
      assert.ok(!("token" in inv) && !JSON.stringify(inv).includes("token"));
      const [stored] = await ds.query(`SELECT octet_length(token_hash) AS n FROM organisation_invitations WHERE id = $1`, [inv.id]);
      assert.equal(stored.n, 32, "only the SHA-256 of the token is stored");

      const token = await tokenFor(ana.email);
      const looked = await invitations.lookup(token);
      assert.equal(looked.email, ana.email);
      assert.equal(looked.status, "pending");
      assert.deepEqual(looked.products, [{ code: KYB, name: `Product ${KYB}` }]);

      const joined = await invitations.accept(ana.auth, token);
      assert.deepEqual({ role: joined.role, status: joined.status, products: joined.products }, { role: "member", status: "active", products: [KYB] });
      const ev = (await events(orgId)).filter((e: { payload: { user_id: string } }) => e.payload.user_id === ana.id);
      assert.deepEqual(ev.map((e: { type: string; destination: string; version: number }) => [e.type, e.destination, e.version]), [["member.added", KYB, 1]]);
      assert.deepEqual(Object.keys(ev[0].payload).sort(), ["email", "keycloakSub", "org_id", "productRoles", "products", "role", "status", "user_id", "version"]);
      const [{ keycloak_sub: sub }] = await ds.query(`SELECT keycloak_sub FROM users WHERE id = $1`, [ana.id]);
      assert.equal(ev[0].payload.keycloakSub, sub, "the product links its copy to sign-in at once (no user without a sub)");
      assert.deepEqual(ev[0].payload.productRoles, [], "the product chose no roles: an empty list is forwarded as it is");
      const done = await actions(orgId);
      assert.ok(done.includes("member.invited") && done.includes("member.joined"));

      await fails(invitations.accept(ana.auth, token), 410, "INVITATION_ACCEPTED");
      await fails(invitations.lookup(randomBytes(32).toString("base64url")), 404, "INVITATION_NOT_FOUND");
    });

    it("lookup tells the page whether the invited email has an account (none / active / no_password), with the product roles", async () => {
      const owner = await person("owner");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 10 });
      const fresh = `fresh-${rand()}@acme.test`;
      const active = `active-${rand()}@acme.test`;
      const noPassword = `nopw-${rand()}@acme.test`;
      kcAccounts[active] = true;
      kcAccounts[noPassword] = false;
      const states: Record<string, unknown> = {};
      for (const email of [fresh, active, noPassword]) {
        await inviteVia(owner, orgId, email, KYB, ["maker", "checker"]);
        const looked = await invitations.lookup(await tokenFor(email)) as { accountState?: string; productRoles?: unknown };
        states[email] = looked.accountState;
        assert.deepEqual(looked.productRoles, { [KYB]: ["maker", "checker"] });
      }
      assert.deepEqual(states, { [fresh]: "none", [active]: "active", [noPassword]: "no_password" });

      kcDown = true; // Keycloak unreachable: the page still works (it offers sign-in)
      try {
        assert.equal((await invitations.lookup(await tokenFor(active)) as { accountState?: unknown }).accountState, null);
      } finally {
        kcDown = false;
      }
    });

    it("no account information for an invalid, expired, revoked or used token", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 10 });
      kcAccounts[ana.email] = true;
      await fails(invitations.lookup(randomBytes(32).toString("base64url")), 404, "INVITATION_NOT_FOUND");

      const expired = await inviteVia(owner, orgId, `exp-${rand()}@acme.test`, KYB, ["maker"]);
      const expiredToken = await tokenFor(expired.email);
      await ds.query(`UPDATE organisation_invitations SET created_at = now() - interval '8 days', expires_at = now() - interval '1 minute' WHERE id = $1`, [expired.id]);
      const revoked = await inviteVia(owner, orgId, `rev-${rand()}@acme.test`, KYB, ["maker"]);
      const revokedToken = await tokenFor(revoked.email);
      await invitations.revokeForProduct(orgId, revoked.id, KYB, owner.id);
      await inviteVia(owner, orgId, ana.email, KYB, ["maker"]);
      const usedToken = await tokenFor(ana.email);
      await invitations.accept(ana.auth, usedToken);

      for (const [token, status] of [[expiredToken, "expired"], [revokedToken, "revoked"], [usedToken, "accepted"]] as const) {
        const looked = await invitations.lookup(token) as Record<string, unknown>;
        assert.equal(looked.status, status);
        assert.equal("accountState" in looked, false, `${status}: no accountState`);
        assert.equal("productRoles" in looked, false, `${status}: no productRoles`);
      }
    });

    it("set-password: only for an invited account without a password; Keycloak emails the link back to /invite/accept", async () => {
      const owner = await person("owner");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 10 });
      const noPassword = `nopw-${rand()}@acme.test`;
      const active = `active-${rand()}@acme.test`;
      const fresh = `fresh-${rand()}@acme.test`;
      kcAccounts[noPassword] = false;
      kcAccounts[active] = true;
      for (const e of [noPassword, active, fresh]) await inviteVia(owner, orgId, e, KYB);

      const before = kcEmails.length;
      assert.deepEqual(await invitations.sendSetPasswordEmail(await tokenFor(noPassword)), { sent: true });
      assert.deepEqual(kcEmails.slice(before), [{
        userId: `kc-${noPassword}`, actions: ["UPDATE_PASSWORD"], clientId: "core-store", redirectUri: "https://my.docflow.test/invite/accept", lifespanSeconds: 72 * 3600,
      }]);
      await fails(invitations.sendSetPasswordEmail(await tokenFor(active)), 409, "ACCOUNT_HAS_PASSWORD");
      await fails(invitations.sendSetPasswordEmail(await tokenFor(fresh)), 409, "ACCOUNT_NOT_FOUND");
      await fails(invitations.sendSetPasswordEmail(randomBytes(32).toString("base64url")), 404, "INVITATION_NOT_FOUND");
      assert.equal(kcEmails.length, before + 1, "nothing else was emailed");
    });

    it("accept: the signed-in email must be the invitation's, and verified", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const mallory = await person("mallory");
      const unverified = { ...ana.auth, emailVerified: false };
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 3 });
      await inviteVia(owner, orgId, ana.email, KYB);
      const token = await tokenFor(ana.email);
      await fails(invitations.accept(mallory.auth, token), 403, "INVITATION_EMAIL_MISMATCH");
      await fails(invitations.accept(unverified, token), 403, "EMAIL_NOT_VERIFIED");
      assert.equal(await memberRow(orgId, mallory.id), undefined);
    });

    it("an expired invitation is refused (410) and marked expired; inviting the same email again then works", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 3 });
      const inv = await inviteVia(owner, orgId, ana.email, KYB);
      const token = await tokenFor(ana.email);
      await ds.query(`UPDATE organisation_invitations SET created_at = now() - interval '8 days', expires_at = now() - interval '1 day' WHERE id = $1`, [inv.id]);

      await fails(invitations.accept(ana.auth, token), 410, "INVITATION_EXPIRED");
      assert.equal((await ds.query(`SELECT status FROM organisation_invitations WHERE id = $1`, [inv.id]))[0].status, "expired");
      const again = await inviteVia(owner, orgId, ana.email, KYB);
      assert.notEqual(again.id, inv.id);
      await invitations.accept(ana.auth, await tokenFor(ana.email));
      assert.equal((await memberRow(orgId, ana.id)).status, "active");
    });

    it("resend gives a new token (the old link stops working); revoke frees the invitation", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 3 });
      const inv = await inviteVia(owner, orgId, ana.email, KYB);
      const first = await tokenFor(ana.email);
      await invitations.resendForProduct(orgId, inv.id, KYB, owner.id);
      const second = await tokenFor(ana.email);
      assert.notEqual(first, second);
      await fails(invitations.lookup(first), 404, "INVITATION_NOT_FOUND");
      await invitations.revokeForProduct(orgId, inv.id, KYB, owner.id);
      await fails(invitations.accept(ana.auth, second), 410, "INVITATION_REVOKED");
      await fails(invitations.resendForProduct(orgId, inv.id, KYB, owner.id), 409, "INVITATION_NOT_PENDING");
    });

    it("409 INVITATION_PENDING for a second invitation to the same email, 422 UNKNOWN_PRODUCT", async () => {
      const owner = await person("owner");
      const ben = await person("ben");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await inviteVia(owner, orgId, ben.email, KYB);
      await fails(inviteVia(owner, orgId, ben.email, KYB), 409, "INVITATION_PENDING");
      await fails(inviteVia(owner, orgId, `x-${rand()}@acme.test`, "nope_product"), 422, "UNKNOWN_PRODUCT");
    });

    it("if they became a member after the invitation was sent, accepting adds its products and keeps their role", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await subscribe(orgId, WS, { seats: 5 });
      await inviteVia(owner, orgId, ana.email, WS);
      // Meanwhile Ana became an admin with KYB (e.g. a product imported its members into Core).
      await ds.query(`INSERT INTO organisation_members (org_id, user_id, role, status, products) VALUES ($1, $2, 'admin', 'active', $3)`, [orgId, ana.id, [KYB]]);
      await invitations.accept(ana.auth, await tokenFor(ana.email));
      const row = await memberRow(orgId, ana.id);
      assert.deepEqual({ role: row.role, products: row.products }, { role: "admin", products: [KYB, WS].sort() });
    });

    it("a removed member invited again comes back on the same row, as a member with the new products", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await subscribe(orgId, WS, { seats: 5 });
      await join(orgId, owner, ana, [KYB]);
      const [{ id: rowId }] = await ds.query(`SELECT id FROM organisation_members WHERE org_id = $1 AND user_id = $2`, [orgId, ana.id]);
      await members.remove(owner.auth, orgId, ana.id);
      assert.equal((await memberRow(orgId, ana.id)).status, "removed");
      assert.equal((await members.list(owner.auth, orgId)).members.some((x) => x.userId === ana.id), false);
      assert.equal((await members.list(owner.auth, orgId, "removed")).members.length, 1);

      await join(orgId, owner, ana, [WS]);
      const [back] = await ds.query(`SELECT id, role, status, products, removed_at FROM organisation_members WHERE org_id = $1 AND user_id = $2`, [orgId, ana.id]);
      assert.deepEqual({ ...back, id: back.id === rowId }, { id: true, role: "member", status: "active", products: [WS], removed_at: null });
    });
  });

  describe("seats", () => {
    it("active members + pending invitations count; over the limit is 409 SEAT_LIMIT; revoked and expired invitations do not count", async () => {
      const owner = await person("owner");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 2 }); // the owner holds one
      const a = await inviteVia(owner, orgId, `a-${rand()}@acme.test`, KYB);
      const body = await fails(inviteVia(owner, orgId, `b-${rand()}@acme.test`, KYB), 409, "SEAT_LIMIT");
      assert.deepEqual({ product: body.product, limit: body.limit, used: body.used }, { product: KYB, limit: 2, used: 2 });

      await invitations.revokeForProduct(orgId, a.id, KYB, owner.id);
      const b = await inviteVia(owner, orgId, `b-${rand()}@acme.test`, KYB);
      await ds.query(`UPDATE organisation_invitations SET created_at = now() - interval '8 days', expires_at = now() - interval '1 minute' WHERE id = $1`, [b.id]);
      await inviteVia(owner, orgId, `c-${rand()}@acme.test`, KYB);

      const seats = (await members.list(owner.auth, orgId)).seats;
      assert.deepEqual(seats, [{ product: KYB, live: true, limit: 2, used: 2 }]);
    });

    it("no limit (seats_included NULL) never blocks", async () => {
      const owner = await person("owner");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: null });
      for (let i = 0; i < 5; i++) await inviteVia(owner, orgId, `u${i}-${rand()}@acme.test`, KYB);
    });

    it("a subscription that is no longer live is 409 PRODUCT_NOT_ACTIVE (expired trial, unpaid, canceled); past_due is live (grace)", async () => {
      const owner = await person("owner");
      const orgId = await organisation(owner);
      const { subscriptionId } = await subscribe(orgId, KYB, { seats: 5 }); // the owner gets KYB, then the subscription changes
      const invite = () => inviteVia(owner, orgId, `x-${rand()}@acme.test`, KYB);
      const setStatus = (status: string, trialEnd: Date | null = null) =>
        ds.query(`UPDATE subscriptions SET status = $2, trial_end = $3, trial_start = CASE WHEN $3::timestamptz IS NULL THEN NULL ELSE $3::timestamptz - interval '14 days' END,
                         ended_at = CASE WHEN $2 = 'canceled' THEN now() END WHERE id = $1`, [subscriptionId, status, trialEnd]);
      await setStatus("trialing", new Date(Date.now() - 60_000));
      await fails(invite(), 409, "PRODUCT_NOT_ACTIVE");
      await setStatus("unpaid");
      await fails(invite(), 409, "PRODUCT_NOT_ACTIVE");
      await setStatus("canceled");
      await fails(invite(), 409, "PRODUCT_NOT_ACTIVE");
      await setStatus("past_due");
      await invite();
    });

    it("reactivating a member needs a free seat again", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 2 });
      await join(orgId, owner, ana, [KYB]);
      let v = (await memberRow(orgId, ana.id)).version;
      await members.update(owner.auth, orgId, ana.id, { version: v, status: "deactivated" });
      await inviteVia(owner, orgId, `taker-${rand()}@acme.test`, KYB);
      v = (await memberRow(orgId, ana.id)).version;
      await fails(members.update(owner.auth, orgId, ana.id, { version: v, status: "active" }), 409, "SEAT_LIMIT");
    });

    it("CONCURRENT: two invitations for the last seat at the same moment, exactly one gets it", async () => {
      const owner = await person("owner");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 2 }); // owner + 1 free seat
      const results = await Promise.allSettled(
        [0, 1, 2, 3].map((i) => inviteVia(owner, orgId, `race${i}-${rand()}@acme.test`, KYB)),
      );
      const ok = results.filter((r) => r.status === "fulfilled");
      const refused = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
      assert.equal(ok.length, 1, `exactly one invitation should get the seat, got ${ok.length}`);
      assert.ok(refused.every((r) => (r.reason.getResponse?.() as { code?: string })?.code === "SEAT_LIMIT"), JSON.stringify(refused.map((r) => String(r.reason))));
      assert.equal((await members.list(owner.auth, orgId)).seats[0]!.used, 2);
    });

    it("CONCURRENT: the same invitation accepted twice at once joins once", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await inviteVia(owner, orgId, ana.email, KYB);
      const token = await tokenFor(ana.email);
      const results = await Promise.allSettled([invitations.accept(ana.auth, token), invitations.accept(ana.auth, token)]);
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      const [{ n }] = await ds.query(`SELECT count(*)::int AS n FROM outbox_events WHERE org_id = $1 AND event_type = 'member.added' AND payload->>'user_id' = $2`, [orgId, ana.id]);
      assert.equal(n, 1);
    });
  });

  describe("permissions and changes", () => {
    it("non-member 404, plain member 403; only the owner removes; nobody changes their own status; an admin left in the database changes plain members only", async () => {
      const owner = await person("owner");
      const admin = await person("admin");
      const admin2 = await person("admin2");
      const plain = await person("plain");
      const plain2 = await person("plain2");
      const stranger = await person("stranger");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 10 });
      await join(orgId, owner, admin, [KYB], "admin");
      await join(orgId, owner, admin2, [KYB], "admin");
      await join(orgId, owner, plain, [KYB]);
      await join(orgId, owner, plain2, [KYB]);
      const version = async (p: Person) => (await memberRow(orgId, p.id)).version;

      await fails(members.list(stranger.auth, orgId), 404, "ORG_NOT_FOUND");
      await fails(members.list(owner.auth, randomUUID()), 404, "ORG_NOT_FOUND");
      // A plain member may read the member list (read-only) and change nothing.
      assert.equal((await members.list(plain.auth, orgId)).members.length, 5);
      await fails(members.update(plain.auth, orgId, admin.id, { version: await version(admin), products: [KYB] }), 403, "NOT_ORG_ADMIN");
      await fails(members.remove(plain.auth, orgId, plain2.id), 403, "NOT_ORG_ADMIN");

      // Removing is the owner's alone (an admin, even on a plain member, is refused).
      await fails(members.remove(admin.auth, orgId, plain.id), 403, "OWNER_ONLY");
      await fails(members.remove(admin.auth, orgId, owner.id), 409, "OWNER_IMMUTABLE");
      await fails(members.remove(owner.auth, orgId, owner.id), 403, "CANNOT_CHANGE_SELF");
      await members.remove(owner.auth, orgId, plain2.id);
      assert.equal((await memberRow(orgId, plain2.id)).status, "removed");

      // No role changes through the API; status and products as before.
      await fails(members.update(admin.auth, orgId, admin2.id, { version: await version(admin2), status: "deactivated" }), 403, "OWNER_ONLY");
      await fails(members.update(admin.auth, orgId, admin.id, { version: await version(admin), status: "deactivated" }), 403, "CANNOT_CHANGE_SELF");
      const changed = await members.update(admin.auth, orgId, plain.id, { version: await version(plain), status: "deactivated" });
      assert.equal(changed.status, "deactivated");
      assert.equal(changed.role, "member");
      await fails(members.list(plain.auth, orgId), 404, "ORG_NOT_FOUND"); // a deactivated member is no member for this API
    });

    it("the database itself refuses a second owner and a deactivated owner", async () => {
      const owner = await person("owner");
      const other = await person("other");
      const orgId = await organisation(owner);
      await assert.rejects(ds.query(`INSERT INTO organisation_members (org_id, user_id, role) VALUES ($1, $2, 'owner')`, [orgId, other.id]), /uq_om_one_owner/);
      await assert.rejects(ds.query(`UPDATE organisation_members SET status = 'deactivated', deactivated_at = now() WHERE org_id = $1 AND role = 'owner'`, [orgId]), /ck_om_owner_active/);
      await assert.rejects(ds.query(`DELETE FROM organisation_members WHERE org_id = $1`, [orgId]), /permission denied/);
    });

    it("PATCH products [kyb, crm] -> [kyb, ws]: member.updated to kyb, member.removed to crm, member.added to ws, with the new version", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      for (const p of [KYB, WS, CRM]) await subscribe(orgId, p, { seats: 5 });
      await join(orgId, owner, ana, [KYB, CRM]);
      const before = await memberRow(orgId, ana.id);
      const seq = (await ds.query(`SELECT coalesce(max(seq), 0) AS s FROM outbox_events`))[0].s;

      const after = await members.update(owner.auth, orgId, ana.id, { version: before.version, products: [KYB, WS].sort() });
      assert.equal(after.version, before.version + 1);
      const ev = await ds.query(
        `SELECT event_type AS type, destination, aggregate_version AS version FROM outbox_events WHERE org_id = $1 AND seq > $2 ORDER BY destination`,
        [orgId, seq],
      );
      const expected = [[CRM, "member.removed"], [KYB, "member.updated"], [WS, "member.added"]].sort((a, b) => a[0]!.localeCompare(b[0]!));
      assert.deepEqual(ev.map((e: { destination: string; type: string }) => [e.destination, e.type]), expected);
      assert.ok(ev.every((e: { version: number }) => e.version === after.version));

      await fails(members.update(owner.auth, orgId, ana.id, { version: before.version, status: "deactivated" }), 409, "VERSION_CONFLICT");
    });

    it("removing a member: status removed and member.removed to each of their products", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await subscribe(orgId, WS, { seats: 5 });
      await join(orgId, owner, ana, [KYB, WS]);
      await members.remove(owner.auth, orgId, ana.id);
      const removed = (await events(orgId)).filter((e: { type: string; payload: { user_id: string } }) => e.type === "member.removed" && e.payload.user_id === ana.id);
      assert.deepEqual(removed.map((e: { destination: string }) => e.destination).sort(), [KYB, WS].sort());
      await fails(members.remove(owner.auth, orgId, ana.id), 404, "MEMBER_NOT_FOUND");
    });
  });

  describe("products' view", () => {
    it("internal sync: only members with the calling product, with version; a person's token is refused", async () => {
      const owner = await person("owner");
      const kybUser = await person("kybuser");
      const wsUser = await person("wsuser");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await subscribe(orgId, WS, { seats: 5 });
      await join(orgId, owner, kybUser, [KYB]);
      await join(orgId, owner, wsUser, [WS]);
      const ctl = new InternalMembersController(ds, invitations, members);
      const service: AuthUser = { id: randomUUID(), realm: "customer", azp: KYB_CLIENT, roles: [] };
      process.env.INTERNAL_CLIENTS = `${KYB_CLIENT},crm-api`;
      const res = await ctl.members(service, orgId, { page: 1, limit: 50, offset: 0 });
      assert.equal(res.product, KYB);
      assert.deepEqual(res.items.map((i: { email: string }) => i.email).sort(), [owner.email, kybUser.email].sort());
      assert.ok(res.items.every((i: { version: number }) => i.version >= 1));
      await fails(ctl.members(kybUser.auth, orgId, { page: 1, limit: 50, offset: 0 }), 403);
    });

    it("internal sync: a member who joined through the product's invitation is listed with its productRoles and sub; userId lists one person", async () => {
      // The KYB bug: member.added was never delivered, so KYB's just-in-time sync is the only way it learns the roles.
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await inviteVia(owner, orgId, ana.email, KYB, ["maker"]);
      await invitations.accept(ana.auth, await tokenFor(ana.email));
      const ctl = new InternalMembersController(ds, invitations, members);
      const service: AuthUser = { id: randomUUID(), realm: "customer", azp: KYB_CLIENT, roles: [] };
      process.env.INTERNAL_CLIENTS = `${KYB_CLIENT},crm-api`;
      const all = await ctl.members(service, orgId, { page: 1, limit: 50, offset: 0 });
      type Item = { userId: string; productRoles: string[] | null; keycloakSub: string | null };
      const byId = new Map((all.items as Item[]).map((i) => [i.userId, i]));
      const [{ keycloak_sub: sub }] = await ds.query(`SELECT keycloak_sub FROM users WHERE id = $1`, [ana.id]);
      assert.deepEqual([byId.get(ana.id)?.productRoles, byId.get(ana.id)?.keycloakSub], [["maker"], sub]);
      assert.equal(byId.get(owner.id)?.productRoles, null, "no invitation for the product: no roles from Core");
      const one = await ctl.members(service, orgId, { page: 1, limit: 50, offset: 0 }, ana.id);
      assert.deepEqual([one.total, one.items.map((i: { userId: string }) => i.userId)], [1, [ana.id]]);
    });

    it("by-sub: owned organisations and those where the person is a member with the calling product (Core is the only source)", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      const anaOwn = await organisation(ana);
      await subscribe(orgId, KYB, { seats: 5 });
      await join(orgId, owner, ana, [KYB]);
      const ctl = new InternalUsersController(ds, {} as never, new OrganisationAccessService(new OrganisationAccessRepository(ds)));
      const service: AuthUser = { id: randomUUID(), realm: "customer", azp: KYB_CLIENT, roles: [] };
      process.env.INTERNAL_CLIENTS = `${KYB_CLIENT},crm-api`;

      const core = await ctl.bySub(ana.sub, service);
      assert.deepEqual(core.organisations.map((o) => [o.id, o.isOwner, o.role, o.subscriptionStatus]), [[anaOwn, true, "owner", "none"], [orgId, false, "member", "active"]]);
    });

    it("/v1/me/organisations: owned only by default; ?role=owner,admin adds organisations where the caller is admin", async () => {
      const owner = await person("owner");
      const admin = await person("admin");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await join(orgId, owner, admin, [KYB], "admin");
      const orgs = new OrganisationsService(ds, users, { limitPerUser: 5 }, new OrganisationAccessService(new OrganisationAccessRepository(ds)));
      assert.deepEqual(await orgs.listMineWithProducts(admin.auth), []);
      const withRole = await orgs.listMineWithProducts(admin.auth, undefined, ["owner", "admin"]);
      assert.deepEqual(withRole.map((o) => [o.id, o.role]), [[orgId, "admin"]]);
    });
  });

  describe("Core Admin (staff)", () => {
    const staff = { type: "staff" as const, id: randomUUID(), email: "ops@docflow.test" };

    it("lists members, seats and every invitation (with when it was last sent)", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await join(orgId, owner, ana, [KYB]);
      const pending = await inviteVia(owner, orgId, `p-${rand()}@acme.test`, KYB);
      const revoked = await inviteVia(owner, orgId, `r-${rand()}@acme.test`, KYB);
      await invitations.revokeForProduct(orgId, revoked.id, KYB, owner.id);

      const { members: list, seats } = await members.listOf(orgId);
      assert.deepEqual(list.map((x) => x.role), ["owner", "member"]);
      assert.deepEqual(seats, [{ product: KYB, live: true, limit: 5, used: 3 }]);
      const all = await invitations.listOf(orgId, "all");
      assert.deepEqual(all.map((i) => i.status).sort(), ["accepted", "pending", "revoked"]);
      assert.ok(all.every((i) => i.lastSentAt instanceof Date), "every invitation has a sent date");
      assert.equal(all.find((i) => i.id === pending.id)?.status, "pending");
    });

    it("platform_admin removes a member: same events as an owner's removal, audit actor_type staff with the reason", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const ben = await person("ben");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await subscribe(orgId, WS, { seats: 5 });
      await join(orgId, owner, ana, [KYB, WS]);
      await join(orgId, owner, ben, [KYB, WS]);

      await members.remove(owner.auth, orgId, ben.id); // an owner's removal, for comparison
      await members.removeByStaff(staff, orgId, ana.id, "Requested by the owner by phone");

      const removedEvents = async (userId: string) =>
        (await events(orgId))
          .filter((e: { type: string; payload: { user_id: string } }) => e.type === "member.removed" && e.payload.user_id === userId)
          .map((e: { destination: string; payload: { status: string } }) => [e.destination, e.payload.status]);
      assert.deepEqual(await removedEvents(ana.id), await removedEvents(ben.id));
      assert.deepEqual((await removedEvents(ana.id)).sort(), [[KYB, "removed"], [WS, "removed"]].sort());

      const [entry] = await ds.query(
        `SELECT actor_type, actor_id, actor_email, reason, changes FROM audit_log WHERE org_id = $1 AND action = 'member.removed' AND target_id = $2`,
        [orgId, ana.id],
      );
      assert.deepEqual(
        { ...entry, changes: entry.changes },
        { actor_type: "staff", actor_id: staff.id, actor_email: "ops@docflow.test", reason: "Requested by the owner by phone", changes: { status: ["active", "removed"] } },
      );
      assert.equal((await memberRow(orgId, ana.id)).status, "removed");
    });

    it("the owner can never be removed by staff (409 OWNER_IMMUTABLE); unknown organisation or member is 404", async () => {
      const owner = await person("owner");
      const orgId = await organisation(owner);
      await fails(members.removeByStaff(staff, orgId, owner.id, "Testing the owner rule"), 409, "OWNER_IMMUTABLE");
      assert.equal((await memberRow(orgId, owner.id)).status, "active");
      await fails(members.removeByStaff(staff, randomUUID(), owner.id, "Testing an unknown org"), 404, "ORG_NOT_FOUND");
      await fails(members.removeByStaff(staff, orgId, randomUUID(), "Testing an unknown member"), 404, "MEMBER_NOT_FOUND");
    });

    it("platform_admin revokes and resends: revoked_by_staff recorded, the resent email still names who invited", async () => {
      const owner = await person("owner");
      const orgId = await organisation(owner);
      owner.auth = { ...owner.auth, firstName: "Sara", lastName: "Owner" }; // names come from the Keycloak token...
      await users.syncFromToken(owner.auth); // ...and reach Core on the person's next request
      await subscribe(orgId, KYB, { seats: 5 });
      const a = await inviteVia(owner, orgId, `a-${rand()}@acme.test`, KYB);
      const b = await inviteVia(owner, orgId, `b-${rand()}@acme.test`, KYB);

      await invitations.revokeByStaff(staff, orgId, a.id);
      const [revoked] = await ds.query(`SELECT status, revoked_by, revoked_by_staff FROM organisation_invitations WHERE id = $1`, [a.id]);
      assert.deepEqual(revoked, { status: "revoked", revoked_by: null, revoked_by_staff: staff.id });
      await fails(invitations.revokeByStaff(staff, orgId, a.id), 409, "INVITATION_NOT_PENDING");

      const before = await tokenFor(b.email);
      const resent = await invitations.resendByStaff(staff, orgId, b.id);
      assert.notEqual(await tokenFor(b.email), before);
      assert.equal(resent.status, "pending");
      const [mail] = await ds.query(`SELECT payload FROM email_outbox WHERE to_email = $1 ORDER BY seq DESC LIMIT 1`, [b.email]);
      assert.equal(mail.payload.inviterName, "Sara Owner");
      const staffActions = await ds.query(`SELECT action FROM audit_log WHERE org_id = $1 AND actor_type = 'staff'`, [orgId]);
      assert.deepEqual(staffActions.map((r: { action: string }) => r.action).sort(), ["member.invitation_resent", "member.invitation_revoked"]);
    });

    it("user detail lists every organisation the person belongs to, with role and status", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const own = await organisation(ana);
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await join(orgId, owner, ana, [KYB], "admin");
      const detail = await new AdminUsersController(ds).get(ana.id);
      assert.equal(detail.email, ana.email);
      assert.deepEqual(
        detail.memberships.map((m) => [m.organisation.id, m.role, m.status, m.products]).sort(),
        [[own, "owner", "active", []], [orgId, "admin", "active", [KYB]]].sort(),
      );
      await fails(new AdminUsersController(ds).get(randomUUID()), 404);
    });
  });

  describe("owner-only endpoints stay owner-only (members in Core change nothing there)", () => {
    const ctx = (who: Person, params: Record<string, string>) =>
      ({ switchToHttp: () => ({ getRequest: () => ({ user: who.auth, params }) }) }) as unknown as ExecutionContext;
    const notOwner = async (p: Promise<unknown>) => {
      await assert.rejects(p, (e: unknown) => e instanceof ForbiddenException);
    };

    it("subscriptions, invoices, product start and checkout are behind OwnerGuard", () => {
      for (const handler of [OrganisationsController.prototype.subscriptions, OrganisationsController.prototype.invoices, OrganisationsController.prototype.start]) {
        assert.ok((Reflect.getMetadata(GUARDS_METADATA, handler) ?? []).includes(OwnerGuard), handler.name);
      }
      assert.ok((Reflect.getMetadata(GUARDS_METADATA, CheckoutController) ?? []).includes(OwnerGuard), "checkout controller");
    });

    it("an admin and a member of the organisation get 403 on its subscriptions, invoices and product start; the owner passes", async () => {
      const owner = await person("owner");
      const admin = await person("admin");
      const plain = await person("plain");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await join(orgId, owner, admin, [KYB], "admin");
      await join(orgId, owner, plain, [KYB]);
      const guard = new OwnerGuard(ds);
      for (const who of [admin, plain]) await notOwner(guard.canActivate(ctx(who, { id: orgId })));
      // Even when they own another organisation: the guard checks THIS one.
      await organisation(admin);
      await notOwner(guard.canActivate(ctx(admin, { id: orgId })));
      assert.equal(await guard.canActivate(ctx(owner, { id: orgId })), true);
    });

    it("checkout: an admin or member who owns nothing gets 403 from the guard; one who owns another organisation gets 403 from the service", async () => {
      const owner = await person("owner");
      const admin = await person("admin");
      const plain = await person("plain");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await join(orgId, owner, admin, [KYB], "admin");
      await join(orgId, owner, plain, [KYB]);
      const guard = new OwnerGuard(ds);
      for (const who of [admin, plain]) await notOwner(guard.canActivate(ctx(who, {})));

      await organisation(admin); // now the guard lets them through (they own something)...
      assert.equal(await guard.canActivate(ctx(admin, {})), true);
      const checkout = new CheckoutService({} as never, ds, {} as never, users, {} as never);
      const ownedOrganisation = (checkout as unknown as { ownedOrganisation: (u: string, o: string) => Promise<unknown> }).ownedOrganisation.bind(checkout);
      await notOwner(ownedOrganisation(admin.id, orgId)); // ...but not for an organisation they do not own
      assert.ok(await ownedOrganisation(owner.id, orgId));
    });
  });

  describe("invitations sent from a product (internal API)", () => {
    const service = (): AuthUser => ({ id: randomUUID(), realm: "customer", azp: KYB_CLIENT, roles: [] });
    const ctl = () => new InternalMembersController(ds, invitations, members);
    const emailsTo = async (email: string) => (await ds.query(`SELECT count(*)::int AS n FROM email_outbox WHERE to_email = $1`, [email]))[0].n as number;
    before(() => { process.env.INTERNAL_CLIENTS = `${KYB_CLIENT},crm-api`; });

    it("invite -> email -> accept -> member.added to that product WITH its roles; the person is sent back to the product", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await ds.query(`UPDATE products SET app_url = 'https://kyb.example.test' WHERE code = $1`, [KYB]);

      const seq = (await ds.query(`SELECT coalesce(max(seq), 0) AS s FROM outbox_events`))[0].s;
      const res = await ctl().invite(service(), orgId, { email: ana.email, invitedByUserId: owner.id, product: KYB, productRoles: ["analyst", "reviewer"] });
      assert.equal(res.outcome, "invited");
      const inv = (res as { invitation: { productRoles: unknown; sourceProduct: string; role: string } }).invitation;
      assert.deepEqual([inv.productRoles, inv.sourceProduct, inv.role], [{ [KYB]: ["analyst", "reviewer"] }, KYB, "member"]);
      assert.equal(await emailsTo(ana.email), 1);
      assert.equal((await ds.query(`SELECT count(*)::int AS n FROM outbox_events WHERE org_id = $1 AND seq > $2`, [orgId, seq]))[0].n, 0, "nothing is emitted before the invitation is accepted");

      const token = await tokenFor(ana.email);
      assert.deepEqual((await invitations.lookup(token)).product, { code: KYB, name: `Product ${KYB}` });
      const joined = await invitations.accept(ana.auth, token);
      assert.deepEqual(joined.product, { code: KYB, name: `Product ${KYB}`, appUrl: "https://kyb.example.test" });

      const ev = (await events(orgId)).filter((e: { payload: { user_id: string } }) => e.payload.user_id === ana.id);
      assert.deepEqual(ev.map((e: { type: string; destination: string; payload: { productRoles: unknown } }) => [e.type, e.destination, e.payload.productRoles]),
        [["member.added", KYB, ["analyst", "reviewer"]]]);
    });

    it("an existing active member: the product is added at once (no email); that product gets member.added with the roles, their other products member.updated", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await subscribe(orgId, WS, { seats: 5 });
      await join(orgId, owner, ana, [WS]);
      const emailsBefore = await emailsTo(ana.email);
      const seq = (await ds.query(`SELECT coalesce(max(seq), 0) AS s FROM outbox_events`))[0].s;

      const res = await ctl().invite(service(), orgId, { email: ana.email, invitedByUserId: owner.id, product: KYB, productRoles: ["analyst"] });
      assert.equal(res.outcome, "added");
      assert.deepEqual((await memberRow(orgId, ana.id)).products, [KYB, WS].sort());
      assert.equal(await emailsTo(ana.email), emailsBefore, "no email");
      const ev = await ds.query(
        `SELECT event_type AS type, destination, payload->'productRoles' AS roles FROM outbox_events WHERE org_id = $1 AND seq > $2 ORDER BY destination`,
        [orgId, seq],
      );
      const expected = [[KYB, "member.added", ["analyst"]], [WS, "member.updated", null]].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
      assert.deepEqual(ev.map((e: { destination: string; type: string; roles: unknown }) => [e.destination, e.type, e.roles]), expected);

      // Asked again: nothing changes, no event, no email.
      const again = await ctl().invite(service(), orgId, { email: ana.email, invitedByUserId: owner.id, product: KYB, productRoles: ["admin"] });
      assert.equal(again.outcome, "already_member");
      assert.equal((await ds.query(`SELECT count(*)::int AS n FROM outbox_events WHERE org_id = $1 AND seq > $2`, [orgId, seq]))[0].n, 2);
    });

    it("a service may only invite to its own product (403); a person's token is refused; the inviter must be a member with that product", async () => {
      const owner = await person("owner");
      const outsider = await person("outsider");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await subscribe(orgId, WS, { seats: 5 });
      const body = { email: `x-${rand()}@acme.test`, invitedByUserId: owner.id, product: WS, productRoles: [] };
      await fails(ctl().invite(service(), orgId, body), 403, "PRODUCT_MISMATCH");
      await fails(ctl().invite(owner.auth, orgId, { ...body, product: KYB }), 403);
      await fails(ctl().invite(service(), orgId, { ...body, product: KYB, invitedByUserId: outsider.id }), 403, "INVITER_NOT_MEMBER");
    });

    it("no seat left: 422 SEAT_LIMIT on the product API, for a new person and for adding the product to a member", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 1 }); // the owner holds it
      await subscribe(orgId, WS, { seats: 5 });
      await join(orgId, owner, ana, [WS]);
      const body = await fails(ctl().invite(service(), orgId, { email: `x-${rand()}@acme.test`, invitedByUserId: owner.id, product: KYB, productRoles: [] }), 422, "SEAT_LIMIT");
      assert.deepEqual([body.product, body.limit, body.used], [KYB, 1, 1]);
      await fails(ctl().invite(service(), orgId, { email: ana.email, invitedByUserId: owner.id, product: KYB, productRoles: [] }), 422, "SEAT_LIMIT");
    });

    it("a deactivated member is not re-added by a product (409 MEMBER_DEACTIVATED)", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await subscribe(orgId, WS, { seats: 5 });
      await join(orgId, owner, ana, [WS]);
      await members.update(owner.auth, orgId, ana.id, { version: (await memberRow(orgId, ana.id)).version, status: "deactivated" });
      await fails(ctl().invite(service(), orgId, { email: ana.email, invitedByUserId: owner.id, product: KYB, productRoles: [] }), 409, "MEMBER_DEACTIVATED");
    });

    it("remove a product from a member: the seat is freed, the member stays, events go out; never the owner, only the caller's product", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 2 });
      await subscribe(orgId, WS, { seats: 5 });
      await join(orgId, owner, ana, [KYB, WS]);
      assert.deepEqual(await ctl().seats(service(), orgId, KYB), { product: KYB, live: true, limit: 2, used: 2 });
      const seq = (await ds.query(`SELECT coalesce(max(seq), 0) AS s FROM outbox_events`))[0].s;

      await ctl().removeProduct(service(), orgId, ana.id, KYB);
      const row = await memberRow(orgId, ana.id);
      assert.deepEqual({ status: row.status, products: row.products }, { status: "active", products: [WS] });
      assert.deepEqual(await ctl().seats(service(), orgId), { product: KYB, live: true, limit: 2, used: 1 }, "the seat is free again");
      const ev = await ds.query(`SELECT event_type AS type, destination FROM outbox_events WHERE org_id = $1 AND seq > $2 ORDER BY destination`, [orgId, seq]);
      const expected = [[KYB, "member.removed"], [WS, "member.updated"]].sort((a, b) => a[0]!.localeCompare(b[0]!));
      assert.deepEqual(ev.map((e: { destination: string; type: string }) => [e.destination, e.type]), expected);
      const [entry] = await ds.query(`SELECT actor_type, actor_id FROM audit_log WHERE org_id = $1 AND action = 'member.updated' AND target_id = $2 ORDER BY occurred_at DESC LIMIT 1`, [orgId, ana.id]);
      assert.deepEqual(entry, { actor_type: "service", actor_id: KYB_CLIENT });

      await fails(ctl().removeProduct(service(), orgId, ana.id, KYB), 404, "PRODUCT_NOT_ASSIGNED");
      await fails(ctl().removeProduct(service(), orgId, owner.id, KYB), 409, "OWNER_IMMUTABLE");
      await fails(ctl().removeProduct(service(), orgId, ana.id, WS), 403, "PRODUCT_MISMATCH");
      await fails(ctl().seats(service(), orgId, WS), 403, "PRODUCT_MISMATCH");
    });

    it("GET members: the owner and admins also get the open invitations; a plain member does not", async () => {
      const owner = await person("owner");
      const plain = await person("plain");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await join(orgId, owner, plain, [KYB]);
      const pending = await inviteVia(owner, orgId, `p-${rand()}@acme.test`, KYB, ["analyst"]);
      const memberCtl = new OrganisationMembersController(members, invitations);
      const asOwner = await memberCtl.list(owner.auth, orgId, {});
      assert.deepEqual((asOwner as { invitations: { id: string }[] }).invitations.map((i) => i.id), [pending.id]);
      const asMember = await memberCtl.list(plain.auth, orgId, {});
      assert.equal("invitations" in asMember, false);
      assert.equal(asMember.members.length, 2);
    });

    it("list, resend and revoke only the calling product's invitations, by a member with that product", async () => {
      const owner = await person("owner");
      const kybAdmin = await person("kybadmin");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await subscribe(orgId, WS, { seats: 5 });
      await join(orgId, owner, kybAdmin, [KYB]);
      const viaKyb = await ctl().invite(service(), orgId, { email: `k-${rand()}@acme.test`, invitedByUserId: kybAdmin.id, product: KYB, productRoles: ["analyst"] });
      const kybInv = (viaKyb as { invitation: { id: string; email: string } }).invitation;
      const wsInv = await inviteVia(owner, orgId, `w-${rand()}@acme.test`, WS);

      const listed = await ctl().pending(service(), orgId);
      assert.deepEqual(listed.map((i) => i.id), [kybInv.id]);

      const before = await tokenFor(kybInv.email);
      await ctl().resend(service(), orgId, kybInv.id, { byUserId: kybAdmin.id });
      assert.notEqual(await tokenFor(kybInv.email), before);
      await fails(ctl().resend(service(), orgId, wsInv.id, { byUserId: kybAdmin.id }), 404, "INVITATION_NOT_FOUND");

      await ctl().revoke(service(), orgId, kybInv.id, { byUserId: kybAdmin.id });
      const [row] = await ds.query(`SELECT status, revoked_by FROM organisation_invitations WHERE id = $1`, [kybInv.id]);
      assert.deepEqual(row, { status: "revoked", revoked_by: kybAdmin.id });
      assert.deepEqual(await ctl().pending(service(), orgId), []);
    });
  });

  describe("invitation email delivery", () => {
    it("the dispatcher sends the invitation and then removes the link (with its token) from the stored payload", async () => {
      const owner = await person("owner");
      const ana = await person("ana");
      const orgId = await organisation(owner);
      await subscribe(orgId, KYB, { seats: 5 });
      await inviteVia(owner, orgId, ana.email, KYB);
      const token = await tokenFor(ana.email);

      const sent: MailMessage[] = [];
      const mail = { send: async (msg: MailMessage) => { sent.push(msg); return "test-id"; } } as unknown as MailService;
      const dispatcher = new EmailDispatcher(ds, mail);
      while ((await dispatcher.runOnce()) > 0) { /* drain */ }

      const mine = sent.find((m) => m.to === ana.email);
      assert.ok(mine, "invitation email sent");
      assert.ok(mine.html.includes(`#token=${token}`) && mine.text.includes(`#token=${token}`));
      const [row] = await ds.query(`SELECT status, payload FROM email_outbox WHERE to_email = $1`, [ana.email]);
      assert.equal(row.status, "sent");
      assert.equal(row.payload.acceptUrl, undefined, "the token is gone from the database once sent");
      assert.equal(row.payload.organisationName.startsWith("Org "), true);
    });
  });
});
