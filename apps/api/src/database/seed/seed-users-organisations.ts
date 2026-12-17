import "reflect-metadata";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { config } from "dotenv";
import { DataSource } from "typeorm";
import { startProduct } from "../../modules/organisations/product-start";

/**
 * Seeds customer users and their organisations, and starts each organisation's product (no plans or Stripe data).
 * Data: users-organisations.json next to this file (exported from a local database).
 *
 * For every user:
 *   1. Keycloak (customer realm): found by email, or created with SEED_USER_PASSWORD.
 *   2. Core `users` row: found by keycloak_sub, or inserted. Existing rows are never changed.
 * For every organisation (organisations are shared across products: they belong to the owner, not to a product):
 *   3. Found by owner + name, or inserted with its first owner-history row.
 *   4. `product`, when given, is started with the same logic as POST /v1/organisations/:id/products/:product/start
 *      (trial or pending subscription on the product's default plan; an existing one is kept). A product that does not
 *      exist yet or has no active public plan is skipped with a warning: create it in Core Admin, then run again.
 *
 * Safe to run again: nothing is duplicated. Refuses NODE_ENV=production.
 * Run:  pnpm --filter @docflow/api seed:users-orgs          (uses apps/api/.env; real env vars win)
 *       SEED_FILE=/path/other.json pnpm --filter @docflow/api seed:users-orgs
 */
config({ path: ".env" });

interface SeedUser { email: string; firstName: string; lastName: string; emailVerified?: boolean; locale?: "en" | "ar"; timezone?: string }
interface SeedOrg { name: string; ownerEmail: string; billingEmail?: string; product?: string; signupSource?: "self" | "staff" | "import"; country?: string }
interface SeedFile { users: SeedUser[]; organisations: SeedOrg[] }

const env = (name: string, fallback?: string): string => {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`${name} is not set`);
  return v;
};

/** Minimal Keycloak admin client for the customer realm, as the core-api service account (needs manage-users). */
class Keycloak {
  private token?: string;
  constructor(private readonly base: string, private readonly realm: string, private readonly clientId: string, private readonly secret: string) {}

  private async auth(): Promise<string> {
    if (this.token) return this.token;
    const res = await fetch(`${this.base}/realms/${this.realm}/protocol/openid-connect/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: this.clientId, client_secret: this.secret }),
    });
    if (!res.ok) throw new Error(`Keycloak token request failed: ${res.status} ${await res.text()}`);
    this.token = ((await res.json()) as { access_token: string }).access_token;
    return this.token;
  }

  private async call(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${await this.auth()}`);
    if (init.body) headers.set("content-type", "application/json");
    return fetch(`${this.base}/admin/realms/${this.realm}${path}`, { ...init, headers });
  }

  async findByEmail(email: string): Promise<{ id: string; emailVerified?: boolean } | undefined> {
    const res = await this.call(`/users?email=${encodeURIComponent(email)}&exact=true`);
    if (!res.ok) throw new Error(`Keycloak user lookup failed: ${res.status} ${await res.text()}`);
    return ((await res.json()) as { id: string; emailVerified?: boolean }[])[0];
  }

  async create(u: SeedUser, password: string): Promise<string> {
    const res = await this.call(`/users`, {
      method: "POST",
      body: JSON.stringify({
        username: u.email, email: u.email, firstName: u.firstName, lastName: u.lastName,
        enabled: true, emailVerified: u.emailVerified === true,
        credentials: [{ type: "password", value: password, temporary: false }],
      }),
    });
    if (!res.ok) throw new Error(`Keycloak create ${u.email} failed: ${res.status} ${await res.text()}`);
    const id = res.headers.get("location")?.split("/").pop();
    if (!id) throw new Error(`Keycloak did not return the id of ${u.email}`);
    return id;
  }
}

(async () => {
  if ((process.env.NODE_ENV ?? "") === "production") throw new Error("Refusing to seed with NODE_ENV=production");

  const file = resolve(process.env.SEED_FILE ?? resolve(__dirname, "users-organisations.json"));
  const seed = JSON.parse(readFileSync(file, "utf8")) as SeedFile;

  const kc = new Keycloak(
    env("KEYCLOAK_URL"),
    env("KEYCLOAK_CUSTOMER_REALM", "docflow"),
    env("KEYCLOAK_CUSTOMER_CLIENT_ID", "core-api"),
    env("KEYCLOAK_CUSTOMER_CLIENT_SECRET"),
  );
  const password = process.env.SEED_USER_PASSWORD; // only needed when a user must be created in Keycloak

  // Runs as the table owner (like migrations), falling back to the app role.
  const url = process.env.MIGRATION_DATABASE_URL ?? env("DATABASE_URL");
  const ds = new DataSource({ type: "postgres", url, ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : false });
  await ds.initialize();
  console.log(`Seeding from ${file}`);

  const userIds = new Map<string, string>(); // email (lower case) -> users.id
  const stats = { kcCreated: 0, kcFound: 0, usersInserted: 0, usersFound: 0, orgsInserted: 0, orgsFound: 0, productsStarted: 0, productsKept: 0, productsSkipped: 0 };

  try {
    for (const u of seed.users) {
      const email = u.email.toLowerCase();
      let kcUser = await kc.findByEmail(email);
      let kcId: string;
      if (kcUser) {
        kcId = kcUser.id;
        stats.kcFound++;
      } else {
        if (!password) throw new Error(`${email} is not in Keycloak: set SEED_USER_PASSWORD (10+ chars, upper, lower, number) to create it`);
        kcId = await kc.create({ ...u, email }, password);
        kcUser = { id: kcId, emailVerified: u.emailVerified === true };
        stats.kcCreated++;
        console.log(`  + Keycloak user ${email}`);
      }

      const [existing] = await ds.query(`SELECT id FROM users WHERE keycloak_sub = $1`, [kcId]);
      if (existing) {
        userIds.set(email, existing.id);
        stats.usersFound++;
        continue;
      }
      const [byEmail] = await ds.query(`SELECT id, keycloak_sub FROM users WHERE email = $1 AND status <> 'deleted'`, [email]);
      if (byEmail) {
        // Same email, different Keycloak account (for example the database was copied from another environment): never relink silently.
        throw new Error(`users row for ${email} points to keycloak_sub ${byEmail.keycloak_sub}, but Keycloak has ${kcId}. Fix by hand.`);
      }
      const [row] = await ds.query(
        `INSERT INTO users (keycloak_sub, email, email_verified, first_name, last_name, locale, timezone)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [kcId, email, kcUser.emailVerified === true, u.firstName, u.lastName, u.locale ?? "en", u.timezone ?? "Asia/Dubai"],
      );
      userIds.set(email, row.id);
      stats.usersInserted++;
      console.log(`  + users row ${email}`);
    }

    const products = new Set<string>((await ds.query(`SELECT code FROM products`)).map((p: { code: string }) => p.code));

    for (const o of seed.organisations) {
      const ownerId = userIds.get(o.ownerEmail.toLowerCase());
      if (!ownerId) throw new Error(`Organisation "${o.name}": owner ${o.ownerEmail} is not in the users list`);

      let [org] = await ds.query(
        `SELECT id FROM organisations WHERE owner_user_id = $1 AND lower(btrim(name)) = lower(btrim($2)) AND status <> 'closed'`,
        [ownerId, o.name],
      );
      if (org) {
        stats.orgsFound++;
      } else {
        org = await ds.transaction(async (m) => {
          const [row] = await m.query(
            `INSERT INTO organisations (name, owner_user_id, billing_email, signup_source, country)
             VALUES ($1,$2,$3,$4,$5) RETURNING id, public_code`,
            [o.name, ownerId, (o.billingEmail ?? o.ownerEmail).toLowerCase(), o.signupSource ?? "self", o.country ?? "AE"],
          );
          await m.query(
            `INSERT INTO organisation_owner_history (org_id, from_user_id, to_user_id, changed_by, reason) VALUES ($1,NULL,$2,$2,'created')`,
            [row.id, ownerId],
          );
          // The owner's member row comes from the database trigger trg_org_owner_member (products: startProduct below).
          console.log(`  + organisation "${o.name}" (${row.public_code})`);
          return row;
        });
        stats.orgsInserted++;
      }

      if (!o.product) continue;
      if (!products.has(o.product)) {
        stats.productsSkipped++;
        console.warn(`  ! "${o.name}": product "${o.product}" does not exist yet (create it in Core Admin, then run again)`);
        continue;
      }
      try {
        const started = await ds.transaction((m) => startProduct(m, { orgId: org.id, product: o.product!, userId: ownerId, userEmail: o.ownerEmail.toLowerCase() }));
        if (started.created) {
          stats.productsStarted++;
          console.log(`  + "${o.name}" started ${o.product} (${started.status})`);
        } else stats.productsKept++;
      } catch (e) {
        if ((e as { response?: { code?: string } }).response?.code !== "PRODUCT_HAS_NO_PLAN") throw e;
        stats.productsSkipped++;
        console.warn(`  ! "${o.name}": product "${o.product}" has no active public plan yet (publish one in Core Admin, then run again)`);
      }
    }
  } finally {
    await ds.destroy();
  }

  console.log("Done:", stats);
})().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
