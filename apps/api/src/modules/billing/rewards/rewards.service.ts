import { randomBytes } from "node:crypto";
import { HttpException, Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { z } from "zod";
import type { AuthUser } from "../../auth/auth.types";
import { auditAuto, auditStaff } from "../audit";
import { BillingAccessService } from "../billing-access.service";
import { conflict, notFound, unprocessable } from "../billing-errors";
import { fromFils, mulDiv, toFils, type Fils } from "../pricing/money";
import { WalletService } from "../wallet/wallet.service";

type Q = EntityManager | DataSource;

const money = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount like 50 or 50.00");
const pct = z.string().trim().regex(/^\d{1,3}(\.\d{1,2})?$/, "Enter a percentage like 5 or 7.5");
const date = z.string().datetime().nullable();

export const RewardProgramInput = z.object({
  name: z.string().trim().min(2).max(80),
  kind: z.enum(["referral_percent", "referral_fixed", "referral_milestone", "cashback_percent"]),
  percent: pct.nullable().optional(),
  amount: money.nullable().optional(),
  milestones: z.array(z.object({ count: z.number().int().min(1).max(10000), amount: money }).strict()).max(50).default([]),
  trigger: z.enum(["first_paid_invoice", "every_invoice"]).default("first_paid_invoice"),
  productCodes: z.array(z.string().trim().min(2).max(31)).max(50).default([]),
  billingInterval: z.enum(["month", "year"]).nullable().optional(),
  startsAt: date.optional(),
  endsAt: date.optional(),
  capPerOrg: money.nullable().optional(),
}).strict();
export type RewardProgramInputT = z.infer<typeof RewardProgramInput>;

/** Active programs may change only these (like an active coupon changes only its end date). */
const ACTIVE_EDITABLE = new Set(["name", "endsAt", "capPerOrg"]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_BAD_CODES = 10;

/** Lower-case, drop "+tag", drop dots for Gmail: the same mailbox cannot pose as two customers. */
export function normaliseEmail(email: string): string {
  const [local = "", domain = ""] = email.trim().toLowerCase().split("@");
  const d = domain === "googlemail.com" ? "gmail.com" : domain;
  let l = local.split("+")[0] ?? "";
  if (d === "gmail.com") l = l.replace(/\./g, "");
  return `${l}@${d}`;
}

interface PaidOrder { id: string; org_id: string; status: string; paid_at: Date | null }
interface ProgramRow {
  id: string; name: string; kind: string; percent: string | null; amount: string | null; milestones: { count: number; amount: string }[];
  trigger: string; product_codes: string[]; billing_interval: string | null; starts_at: Date | null; ends_at: Date | null; cap_per_org: string | null; status: string;
}

/**
 * Reward programs (staff), referral codes (customers) and wallet rewards.
 *  - A reward exists only for a PAID order. It is granted inside the transaction that marks the order paid (onOrderPaid) and
 *    reversed inside the refund transaction (onRefund). Both are idempotent.
 *  - Reward base = the NET (before VAT, after coupon) of the in-scope lines, scaled to the cash actually charged: the part of an
 *    order paid with wallet credit earns nothing, so credit cannot be recycled into more credit.
 *  - Credit is wallet credit only; the wallet is an append-only ledger.
 */
@Injectable()
export class RewardsService {
  constructor(private readonly ds: DataSource, private readonly access: BillingAccessService, private readonly wallet: WalletService) {}

  // =====================================================================================================================
  // Staff: reward programs (create / update / publish / archive; never delete)
  // =====================================================================================================================

  private requireAdmin(actor: AuthUser) {
    if (actor.realm !== "admin" || !actor.roles?.includes("platform_admin")) throw new HttpException({ message: "Only a platform administrator can change reward programs", code: "FORBIDDEN" }, 403);
  }
  private parse(input: unknown): RewardProgramInputT {
    const r = RewardProgramInput.safeParse(input);
    if (!r.success) throw unprocessable("INVALID_PROGRAM", r.error.issues.map((i) => `${i.path.join(".") || "program"}: ${i.message}`).join("; "));
    const p = r.data;
    const needPct = p.kind === "referral_percent" || p.kind === "cashback_percent";
    if (needPct && !(p.percent && Number(p.percent) > 0 && Number(p.percent) <= 100)) throw unprocessable("INVALID_PROGRAM", "A percentage between 0.01 and 100 is required.");
    if (p.kind === "referral_fixed" && !(p.amount && Number(p.amount) > 0)) throw unprocessable("INVALID_PROGRAM", "A fixed amount above zero is required.");
    if (p.kind === "referral_milestone") {
      if (!p.milestones.length) throw unprocessable("INVALID_PROGRAM", "At least one milestone is required.");
      const counts = p.milestones.map((m) => m.count);
      if (new Set(counts).size !== counts.length) throw unprocessable("INVALID_PROGRAM", "Milestone counts must be different.");
      if (p.milestones.some((m) => !(Number(m.amount) > 0))) throw unprocessable("INVALID_PROGRAM", "Every milestone needs an amount above zero.");
    }
    if (p.kind === "referral_milestone" && p.trigger !== "first_paid_invoice") throw unprocessable("INVALID_PROGRAM", "A milestone program counts referrals; its trigger is the first paid invoice.");
    if (p.startsAt && p.endsAt && new Date(p.endsAt) <= new Date(p.startsAt)) throw unprocessable("INVALID_PROGRAM", "The end date must be after the start date.");
    if (p.capPerOrg && !(Number(p.capPerOrg) > 0)) throw unprocessable("INVALID_PROGRAM", "The cap must be above zero.");
    return p;
  }

  private view(r: Record<string, any>) {
    return {
      id: r.id, name: r.name, kind: r.kind, percent: r.percent, amount: r.amount, milestones: r.milestones, trigger: r.trigger, productCodes: r.product_codes,
      billingInterval: r.billing_interval, startsAt: r.starts_at, endsAt: r.ends_at, capPerOrg: r.cap_per_org, status: r.status, createdBy: r.created_by, createdAt: r.created_at, updatedAt: r.updated_at,
    };
  }

  async listPrograms(status?: "draft" | "active" | "archived") {
    const rows = await this.ds.query(`SELECT * FROM reward_programs WHERE ($1::text IS NULL OR status = $1) ORDER BY created_at DESC, id`, [status ?? null]);
    return rows.map((r: any) => this.view(r));
  }
  async getProgram(id: string) {
    if (!UUID.test(id ?? "")) throw notFound("Reward program not found");
    const [r] = await this.ds.query(`SELECT * FROM reward_programs WHERE id = $1`, [id]);
    if (!r) throw notFound("Reward program not found");
    return this.view(r);
  }

  async createProgram(actor: AuthUser, input: unknown) {
    this.requireAdmin(actor);
    const p = this.parse(input);
    const [r] = await this.ds.query(
      `INSERT INTO reward_programs (name, kind, percent, amount, milestones, trigger, product_codes, billing_interval, starts_at, ends_at, cap_per_org, status, created_by)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,'draft',$12) RETURNING id`,
      [p.name, p.kind, p.percent ?? null, p.amount ?? null, JSON.stringify(p.milestones), p.trigger, p.productCodes, p.billingInterval ?? null, p.startsAt ?? null, p.endsAt ?? null, p.capPerOrg ?? null, actor.id]);
    await auditStaff(this.ds, actor, "reward_program.created", "reward_program", r.id, { metadata: { kind: p.kind, name: p.name } });
    return this.getProgram(r.id);
  }

  async updateProgram(actor: AuthUser, id: string, patch: unknown) {
    this.requireAdmin(actor);
    const before = await this.getProgram(id);
    if (before.status === "archived") throw conflict("PROGRAM_ARCHIVED", "An archived program cannot be changed.");
    if (typeof patch !== "object" || patch === null || Array.isArray(patch)) throw unprocessable("INVALID_PROGRAM", "Send an object with the fields to change.");
    const keys = Object.keys(patch);
    if (before.status === "active" && keys.some((k) => !ACTIVE_EDITABLE.has(k))) throw conflict("PROGRAM_LOCKED", "An active program can change only its name, end date and cap. Archive it and create a new one to change the rule.");
    const merged = this.parse({
      name: before.name, kind: before.kind, percent: before.percent, amount: before.amount, milestones: before.milestones, trigger: before.trigger, productCodes: before.productCodes,
      billingInterval: before.billingInterval, startsAt: before.startsAt ? new Date(before.startsAt).toISOString() : null, endsAt: before.endsAt ? new Date(before.endsAt).toISOString() : null,
      capPerOrg: before.capPerOrg, ...(patch as object),
    });
    if (!keys.length) return before;
    const [done] = await this.ds.query(
      `UPDATE reward_programs SET name=$2, kind=$3, percent=$4, amount=$5, milestones=$6::jsonb, trigger=$7, product_codes=$8, billing_interval=$9, starts_at=$10, ends_at=$11, cap_per_org=$12
        WHERE id = $1 AND status = $13 RETURNING id`,
      [id, merged.name, merged.kind, merged.percent ?? null, merged.amount ?? null, JSON.stringify(merged.milestones), merged.trigger, merged.productCodes, merged.billingInterval ?? null, merged.startsAt ?? null, merged.endsAt ?? null, merged.capPerOrg ?? null, before.status]);
    if (!done) throw conflict("PROGRAM_CHANGED", "The program changed while you were editing it. Reload and try again.");
    const after = await this.getProgram(id);
    const changes: Record<string, unknown> = {};
    for (const k of keys) changes[k] = [(before as any)[k], (after as any)[k]];
    await auditStaff(this.ds, actor, "reward_program.updated", "reward_program", id, { changes });
    return after;
  }

  async publishProgram(actor: AuthUser, id: string) {
    this.requireAdmin(actor);
    const before = await this.getProgram(id);
    if (before.status === "archived") throw conflict("PROGRAM_ARCHIVED", "An archived program cannot be published again.");
    if (before.status === "active") return before;
    if (before.endsAt && new Date(before.endsAt) <= new Date()) throw unprocessable("INVALID_PROGRAM", "The end date has already passed.");
    const done = await this.ds.query(`UPDATE reward_programs SET status = 'active' WHERE id = $1 AND status = 'draft' RETURNING id`, [id]);
    if (done.length) await auditStaff(this.ds, actor, "reward_program.published", "reward_program", id, { changes: { status: ["draft", "active"] } });
    return this.getProgram(id);
  }

  /** Archive only: grants already made stay, and a refund can still reverse them. */
  async archiveProgram(actor: AuthUser, id: string) {
    this.requireAdmin(actor);
    const before = await this.getProgram(id);
    if (before.status === "archived") return before;
    const done = await this.ds.query(`UPDATE reward_programs SET status = 'archived' WHERE id = $1 AND status <> 'archived' RETURNING id`, [id]);
    if (done.length) await auditStaff(this.ds, actor, "reward_program.archived", "reward_program", id, { changes: { status: [before.status, "archived"] } });
    return this.getProgram(id);
  }

  // =====================================================================================================================
  // Customer: referral code
  // =====================================================================================================================

  private newCode(): string {
    const b = randomBytes(10);
    return Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join("");
  }

  /** The owner's own code, created on first use. Unknown, foreign and malformed organisation ids all give the same 403. */
  async getOrCreateCode(user: AuthUser, orgId: string): Promise<{ code: string }> {
    await this.access.requireOwner(user, orgId);
    for (let i = 0; i < 5; i++) {
      const [mine] = await this.ds.query(`SELECT code FROM referral_codes WHERE org_id = $1`, [orgId]);
      if (mine) return { code: mine.code };
      try {
        await this.ds.query(`INSERT INTO referral_codes (org_id, code) VALUES ($1, $2) ON CONFLICT (org_id) DO NOTHING`, [orgId, this.newCode()]);
      } catch (e) {
        if ((e as { code?: string }).code !== "23505") throw e; // a code collision with another organisation: draw again
      }
    }
    const [mine] = await this.ds.query(`SELECT code FROM referral_codes WHERE org_id = $1`, [orgId]);
    if (!mine) throw conflict("REFERRAL_CODE_BUSY", "Could not create a referral code. Please try again.");
    return { code: mine.code };
  }

  /** What the dashboard shows: the code, the people referred (status only) and the rewards earned. */
  async mySummary(user: AuthUser, orgId: string) {
    await this.access.requireOwner(user, orgId);
    const { code } = await this.getOrCreateCode(user, orgId);
    const referrals = await this.ds.query(`SELECT status, created_at AS "appliedAt", qualified_at AS "qualifiedAt" FROM referrals WHERE referrer_org_id = $1 ORDER BY created_at DESC, id LIMIT 200`, [orgId]);
    const [earned] = await this.ds.query(`SELECT COALESCE(SUM(amount) FILTER (WHERE status = 'granted'), 0) AS earned FROM reward_grants WHERE org_id = $1`, [orgId]);
    const [referredBy] = await this.ds.query(`SELECT status FROM referrals WHERE referred_org_id = $1`, [orgId]);
    return { code, referrals, earned: String(earned.earned), referredBy: referredBy?.status ?? null, wallet: await this.wallet.summary(orgId, this.ds) };
  }

  private async badAttempts(q: Q, orgId: string): Promise<number> {
    const [r] = await q.query(`SELECT count(*)::int AS n FROM audit_log WHERE org_id = $1 AND action = 'referral.invalid_attempt' AND occurred_at > now() - interval '15 minutes'`, [orgId]);
    return r.n;
  }
  private noteBad(q: Q, orgId: string, why: string) {
    return q.query(`INSERT INTO audit_log (actor_type, actor_id, org_id, action, target_type, target_id, metadata) VALUES ('system','referrals',$1::uuid,'referral.invalid_attempt','organisation',$2,$3::jsonb)`, [orgId, orgId, JSON.stringify({ why })]);
  }

  /** Why two organisations must not reward each other, or null when they are unrelated. */
  private async relatedReason(q: Q, referrerOrg: string, refereeOrg: string): Promise<string | null> {
    if (referrerOrg === refereeOrg) return "same_org";
    const rows = await q.query(
      `SELECT o.id, o.owner_user_id, u.email, o.billing_email FROM organisations o JOIN users u ON u.id = o.owner_user_id WHERE o.id = ANY($1::uuid[])`, [[referrerOrg, refereeOrg]]);
    const a = rows.find((r: any) => r.id === referrerOrg); const b = rows.find((r: any) => r.id === refereeOrg);
    if (!a || !b) return "unknown_org";
    if (a.owner_user_id === b.owner_user_id) return "same_owner";
    const ea = normaliseEmail(String(a.email)); const eb = normaliseEmail(String(b.email));
    if (ea === eb) return "same_owner_email";
    const ba = a.billing_email ? normaliseEmail(String(a.billing_email)) : null; const bb = b.billing_email ? normaliseEmail(String(b.billing_email)) : null;
    if ((ba && (ba === eb || ba === bb)) || (bb && bb === ea)) return "same_email";
    return null;
  }

  /**
   * The new customer enters a referral code (signup or checkout). Refused: unknown code, own code, same organisation / owner / mailbox,
   * a customer who has already bought, a mutual referral, and a second code (one referral per referee). Wrong codes are counted:
   * after 10 in 15 minutes the organisation must wait. Every refusal about eligibility uses one message, so nothing is revealed.
   */
  async applyCode(user: AuthUser, orgId: string, rawCode: string): Promise<{ status: "pending" }> {
    const owner = await this.access.requireOwner(user, orgId);
    if (await this.badAttempts(this.ds, orgId) >= MAX_BAD_CODES) throw new HttpException({ message: "Too many invalid codes. Please try again in a few minutes.", code: "REFERRAL_TOO_MANY_ATTEMPTS" }, 429);
    const code = String(rawCode ?? "").trim().toUpperCase().replace(/[\s-]/g, "");
    const invalid = async (why: string) => { await this.noteBad(this.ds, orgId, why); return unprocessable("REFERRAL_INVALID", "This referral code is not valid."); };
    if (!/^[A-Z0-9]{8,16}$/.test(code)) throw await invalid("format");
    const [rc] = await this.ds.query(`SELECT org_id FROM referral_codes WHERE code = $1`, [code]);
    if (!rc) throw await invalid("unknown");
    const referrerOrg: string = rc.org_id;
    const notEligible = async (why: string) => { await this.noteBad(this.ds, orgId, why); return unprocessable("REFERRAL_NOT_ELIGIBLE", "This referral code cannot be used for your organisation."); };

    const rel = await this.relatedReason(this.ds, referrerOrg, orgId);
    if (rel) throw await notEligible(rel);
    const [ref] = await this.ds.query(`SELECT status FROM organisations WHERE id = $1`, [referrerOrg]);
    if (!ref || ref.status !== "active") throw await notEligible("referrer_inactive");
    const [bought] = await this.ds.query(`SELECT 1 FROM orders WHERE org_id = $1 AND status IN ('paid','partially_paid','refunded') UNION ALL SELECT 1 FROM subscriptions WHERE org_id = $1 AND status NOT IN ('incomplete','incomplete_expired') LIMIT 1`, [orgId]);
    if (bought) throw await notEligible("already_customer");
    const [mutual] = await this.ds.query(`SELECT 1 FROM referrals WHERE referrer_org_id = $1 AND referred_org_id = $2`, [orgId, referrerOrg]);
    if (mutual) throw await notEligible("mutual");

    const inserted = await this.ds.transaction(async (m) => {
      const rows = await m.query(`INSERT INTO referrals (referrer_org_id, referred_org_id, code) VALUES ($1,$2,$3) ON CONFLICT (referred_org_id) DO NOTHING RETURNING id`, [referrerOrg, orgId, code]);
      if (rows.length) await auditAuto(m, "user", owner.userId, "referral.applied", "organisation", orgId, { orgId, metadata: { referrerOrg, referralId: rows[0].id } });
      return rows.length > 0;
    });
    if (!inserted) throw conflict("REFERRAL_ALREADY_APPLIED", "A referral code has already been applied to your organisation.");
    return { status: "pending" };
  }

  // =====================================================================================================================
  // Hooks: register with FulfilmentService.onOrderPaid / onRefund
  // =====================================================================================================================

  /** Registers both hooks. `f` is the FulfilmentService (typed loosely to avoid a circular import). */
  register(f: { onOrderPaid(h: (m: EntityManager, orderId: string) => Promise<void>): void; onRefund(h: (m: EntityManager, orderId: string, transactionIds: string[]) => Promise<void>): void }) {
    f.onOrderPaid((m, orderId) => this.onOrderPaid(m, orderId));
    f.onRefund((m, orderId, ids) => this.onRefund(m, orderId, ids));
  }

  /**
   * Call inside the transaction that marked the order paid. Does nothing unless the order is paid right now (a refunded, cancelled or
   * open order earns nothing). Safe to call many times, also concurrently: one grant per (program, beneficiary, order).
   */
  async onOrderPaid(m: EntityManager, orderId: string): Promise<void> {
    const [order] = (await m.query(`SELECT id, org_id, status, paid_at FROM orders WHERE id = $1 FOR UPDATE`, [orderId])) as PaidOrder[];
    if (!order || order.status !== "paid" || !order.paid_at) return;
    const [anchor] = await m.query(`SELECT id FROM transactions WHERE order_id = $1 AND status = 'paid' ORDER BY issued_at, id LIMIT 1`, [orderId]);
    if (!anchor) return;
    const paidAt = new Date(order.paid_at);

    const lines = await m.query(`SELECT i.product_code, i.billing_interval, i.net, i.total, i.charge_amount FROM order_items i WHERE i.order_id = $1 AND i.payment_status = 'paid'`, [orderId]);
    const [earlier] = await m.query(
      `SELECT 1 FROM orders o2, orders o1 WHERE o1.id = $1 AND o2.org_id = o1.org_id AND o2.id <> o1.id AND o2.status IN ('paid','refunded') AND o2.paid_at IS NOT NULL AND (o2.paid_at, o2.id) < (o1.paid_at, o1.id) LIMIT 1`, [orderId]);
    const isFirst = !earlier;

    // referral: qualify on the referee's first paid order (row lock = two concurrent hooks cannot both qualify)
    const [referral] = await m.query(`SELECT id, referrer_org_id, status FROM referrals WHERE referred_org_id = $1 FOR UPDATE`, [order.org_id]);
    let justQualified = false;
    let referralUsable = false;
    if (referral && referral.status !== "reversed") {
      const rel = await this.relatedReason(m, referral.referrer_org_id, order.org_id);
      if (rel) {
        await auditAuto(m, "system", "rewards", "referral.blocked", "organisation", order.org_id, { orgId: order.org_id, metadata: { why: rel, orderId } });
      } else {
        referralUsable = true;
        if (referral.status === "pending") { // any paid order of a referee who applied a code (applying is refused once they have bought)
          await m.query(`UPDATE referrals SET status = 'qualified', qualified_at = now() WHERE id = $1 AND status = 'pending'`, [referral.id]);
          referral.status = "qualified"; justQualified = true;
        }
      }
    }

    const programs = (await m.query(
      `SELECT * FROM reward_programs WHERE status = 'active' AND (starts_at IS NULL OR starts_at <= $1) AND (ends_at IS NULL OR ends_at > $1) ORDER BY created_at, id`, [paidAt])) as ProgramRow[];

    for (const p of programs) {
      const isReferral = p.kind !== "cashback_percent";
      if (isReferral && !(referralUsable && referral.status === "qualified")) continue;
      if (p.trigger === "first_paid_invoice" && !isFirst) continue;

      // base: net of the in-scope lines, scaled to the cash charged (wallet-funded part earns nothing)
      let base: Fils = 0;
      for (const l of lines) {
        if (p.product_codes.length && !p.product_codes.includes(l.product_code)) continue;
        if (p.billing_interval && p.billing_interval !== l.billing_interval) continue;
        const total = toFils(String(l.total));
        if (total <= 0) continue;
        base += mulDiv(toFils(String(l.net)), toFils(String(l.charge_amount)), total);
      }
      if (base <= 0) continue;

      let amount: Fils = 0;
      if (p.kind === "referral_percent" || p.kind === "cashback_percent") {
        amount = mulDiv(base, Math.round(Number(p.percent) * 100), 10000);
      } else if (p.kind === "referral_fixed") {
        amount = toFils(String(p.amount));
      } else if (p.kind === "referral_milestone") {
        if (!justQualified) continue;
        const [c] = await m.query(`SELECT count(*)::int AS n FROM referrals WHERE referrer_org_id = $1 AND status = 'qualified'`, [referral.referrer_org_id]);
        const hit = p.milestones.find((x) => x.count === c.n);
        if (!hit) continue;
        amount = toFils(String(hit.amount));
      }
      if (amount <= 0) continue;

      const beneficiary: string = isReferral ? referral.referrer_org_id : order.org_id;
      await this.wallet.lock(m, beneficiary); // one organisation at a time: the cap check cannot race
      if (p.cap_per_org !== null) {
        const [s] = await m.query(`SELECT COALESCE(SUM(amount), 0) AS s FROM reward_grants WHERE program_id = $1 AND org_id = $2 AND status = 'granted'`, [p.id, beneficiary]);
        amount = Math.min(amount, toFils(String(p.cap_per_org)) - toFils(String(s.s)));
        if (amount <= 0) continue;
      }
      const rows = await m.query(
        `INSERT INTO reward_grants (program_id, org_id, referral_id, transaction_id, amount) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (program_id, org_id, transaction_id) DO NOTHING RETURNING id`,
        [p.id, beneficiary, isReferral ? referral.id : null, anchor.id, fromFils(amount)]);
      if (!rows.length) continue; // the same paid order again: nothing more to give
      const grantId: string = rows[0].id;
      const type = p.kind === "cashback_percent" ? "cashback" : p.kind === "referral_milestone" ? "reward" : "referral";
      await this.wallet.credit(m, { orgId: beneficiary, type, amount, grantId, key: `grant:${grantId}` });
      await auditAuto(m, "system", "rewards", "reward.granted", "organisation", beneficiary, { orgId: beneficiary, metadata: { programId: p.id, orderId, grantId, amount: fromFils(amount), type } });
    }
  }

  /**
   * Call inside the refund transaction. Reverses every grant made for the refunded order: the grant is closed, the referral that it
   * rewarded is marked reversed, and the wallet is debited by at most the credit that is still free (never into held credit).
   * A reward the customer has already spent cannot be taken back: the shortfall is audited, and the ledger never goes below zero.
   */
  async onRefund(m: EntityManager, orderId: string, _transactionIds: string[] = []): Promise<void> {
    const grants = await m.query(
      `SELECT g.id, g.org_id, g.amount, g.referral_id FROM reward_grants g JOIN transactions t ON t.id = g.transaction_id
        WHERE t.order_id = $1 AND g.status = 'granted' ORDER BY g.org_id, g.id FOR UPDATE OF g`, [orderId]);
    for (const g of grants) {
      await this.wallet.lock(m, g.org_id);
      const closed = await m.query(`UPDATE reward_grants SET status = 'reversed' WHERE id = $1 AND status = 'granted' RETURNING id`, [g.id]);
      if (!closed.length) continue;
      const want = toFils(String(g.amount));
      const take = Math.min(want, await this.wallet.available(m, g.org_id));
      const taken = take > 0 ? await this.wallet.reverseGrant(m, g.org_id, g.id, take) : 0;
      if (g.referral_id) await m.query(`UPDATE referrals SET status = 'reversed' WHERE id = $1 AND status <> 'reversed'`, [g.referral_id]);
      await auditAuto(m, "system", "rewards", "reward.reversed", "organisation", g.org_id, { orgId: g.org_id, metadata: { grantId: g.id, orderId, granted: fromFils(want), reversed: fromFils(taken), shortfall: fromFils(want - taken) } });
    }
  }
}
