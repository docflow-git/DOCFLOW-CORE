import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import type { AuthUser } from "../../auth/auth.types";
import { unprocessable } from "../billing-errors";
import { fromFils, toFils, type Fils } from "../pricing/money";

type Q = EntityManager | DataSource;

/**
 * The wallet is a ledger (append-only; the database refuses UPDATE and DELETE), not an editable balance.
 *  - balance   = SUM(ledger)
 *  - reserved  = credit held for open orders, minus what those orders already spent
 *  - available = balance - reserved
 * Every write first locks the organisation row, so two checkouts for the same organisation run one after the other and
 * cannot spend the same credit twice.
 */
@Injectable()
export class WalletService {
  constructor(private readonly ds: DataSource) {}

  /** Serialises all wallet work of one organisation for the rest of the transaction. */
  async lock(m: EntityManager, orgId: string): Promise<void> {
    await m.query(`SELECT id FROM organisations WHERE id = $1 FOR UPDATE`, [orgId]);
  }

  async balance(m: Q, orgId: string): Promise<Fils> {
    const [r] = await m.query(`SELECT COALESCE(SUM(amount), 0) AS s FROM wallet_ledger WHERE org_id = $1`, [orgId]);
    return toFils(String(r.s));
  }

  async reserved(m: Q, orgId: string, exceptOrderId?: string): Promise<Fils> {
    const [r] = await m.query(
      `SELECT COALESCE(SUM(r.amount - COALESCE(s.spent, 0)), 0) AS s
         FROM wallet_reservations r
         LEFT JOIN LATERAL (SELECT -SUM(amount) AS spent FROM wallet_ledger l WHERE l.order_id = r.order_id AND l.entry_type = 'spend') s ON true
        WHERE r.org_id = $1 AND r.status = 'held' AND ($2::uuid IS NULL OR r.order_id <> $2)`,
      [orgId, exceptOrderId ?? null],
    );
    return toFils(String(r.s));
  }

  async available(m: Q, orgId: string, exceptOrderId?: string): Promise<Fils> {
    return Math.max(0, (await this.balance(m, orgId)) - (await this.reserved(m, orgId, exceptOrderId)));
  }

  /** Holds `amount` for an open order. Call inside the transaction that creates the order, after lock(). */
  async reserve(m: EntityManager, orgId: string, orderId: string, amount: Fils): Promise<void> {
    if (amount <= 0) return;
    await this.lock(m, orgId);
    if ((await this.available(m, orgId)) < amount) throw unprocessable("WALLET_INSUFFICIENT", "Your wallet balance has changed. Review the total and try again.");
    await m.query(`INSERT INTO wallet_reservations (org_id, order_id, amount) VALUES ($1, $2, $3)`, [orgId, orderId, fromFils(amount)]);
  }

  /** Spends the credit allocated to one paid order item. Safe to call twice: the ledger key is unique. */
  async spend(m: EntityManager, orgId: string, orderId: string, orderItemId: string, amount: Fils): Promise<void> {
    if (amount <= 0) return;
    await m.query(
      `INSERT INTO wallet_ledger (org_id, entry_type, amount, order_id, order_item_id, idempotency_key)
       VALUES ($1, 'spend', $2, $3, $4, $5) ON CONFLICT (idempotency_key) DO NOTHING`,
      [orgId, fromFils(-amount), orderId, orderItemId, `spend:${orderItemId}`],
    );
  }

  /** The order is fully paid: nothing is held any more. */
  async closeReservation(m: EntityManager, orderId: string): Promise<void> {
    await m.query(`UPDATE wallet_reservations SET status = 'consumed', released_at = now() WHERE order_id = $1 AND status = 'held'`, [orderId]);
  }

  /** The order expired or failed without payment: the unspent part is available again. */
  async release(m: EntityManager, orderId: string): Promise<void> {
    await m.query(`UPDATE wallet_reservations SET status = 'released', released_at = now() WHERE order_id = $1 AND status = 'held'`, [orderId]);
  }

  /** A refunded order gives back the credit it spent. */
  async restoreForItem(m: EntityManager, orgId: string, orderId: string, orderItemId: string): Promise<Fils> {
    const [spent] = await m.query(`SELECT -amount AS a FROM wallet_ledger WHERE idempotency_key = $1`, [`spend:${orderItemId}`]);
    if (!spent) return 0;
    const [done] = await m.query(
      `INSERT INTO wallet_ledger (org_id, entry_type, amount, order_id, order_item_id, idempotency_key)
       VALUES ($1, 'refund_restore', $2, $3, $4, $5) ON CONFLICT (idempotency_key) DO NOTHING RETURNING amount`,
      [orgId, spent.a, orderId, orderItemId, `restore:${orderItemId}`],
    );
    return done ? toFils(String(done.amount)) : 0;
  }

  /** Reward / cashback credit. The key makes a repeat of the same event a no-op. */
  async credit(m: EntityManager, o: { orgId: string; type: "reward" | "referral" | "cashback"; amount: Fils; grantId: string; key: string }): Promise<boolean> {
    const rows = await m.query(
      `INSERT INTO wallet_ledger (org_id, entry_type, amount, reward_grant_id, idempotency_key)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`,
      [o.orgId, o.type, fromFils(o.amount), o.grantId, o.key],
    );
    return rows.length > 0;
  }

  /** A refund reverses the reward. The reversal can take the balance below zero only if the reward was already spent; it is capped at the balance. */
  async reverseGrant(m: EntityManager, orgId: string, grantId: string, amount: Fils): Promise<Fils> {
    await this.lock(m, orgId);
    const take = Math.min(amount, Math.max(0, await this.balance(m, orgId)));
    if (take <= 0) return 0;
    const rows = await m.query(
      `INSERT INTO wallet_ledger (org_id, entry_type, amount, reward_grant_id, idempotency_key)
       VALUES ($1, 'reward_reversal', $2, $3, $4) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`,
      [orgId, fromFils(-take), grantId, `reverse:${grantId}`],
    );
    return rows.length ? take : 0;
  }

  /** Staff adjustment: needs a reason and leaves an audit entry. A debit can never take the balance below what is reserved. */
  async adjust(actor: AuthUser, orgId: string, signedAmount: string, reason: string, key: string) {
    const amount = toFils(signedAmount);
    if (amount === 0) throw unprocessable("WALLET_ZERO", "The adjustment amount cannot be zero.");
    if (!reason || reason.trim().length < 3) throw unprocessable("REASON_REQUIRED", "A reason is required for a wallet adjustment.");
    return this.ds.transaction(async (m) => {
      await this.lock(m, orgId);
      if (amount < 0 && (await this.available(m, orgId)) + amount < 0) throw unprocessable("WALLET_INSUFFICIENT", "The balance is too low for this debit.");
      const rows = await m.query(
        `INSERT INTO wallet_ledger (org_id, entry_type, amount, reason, actor, idempotency_key)
         VALUES ($1, 'adjustment', $2, $3, $4, $5) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`,
        [orgId, fromFils(amount), reason.trim(), actor.id, `adjust:${key}`],
      );
      if (rows.length) {
        await m.query(
          `INSERT INTO audit_log (actor_type, actor_id, actor_email, org_id, action, target_type, target_id, changes, reason)
           VALUES ('staff', $1, $2, $3, 'wallet.adjusted', 'wallet', $3::text, $4::jsonb, $5)`,
          [actor.id, actor.email ?? null, orgId, JSON.stringify({ amount: fromFils(amount) }), reason.trim().slice(0, 500)],
        );
      }
      return { balance: fromFils(await this.balance(m, orgId)), duplicate: rows.length === 0 };
    });
  }

  async summary(orgId: string, m: Q = this.ds) {
    const balance = await this.balance(m, orgId);
    const reserved = await this.reserved(m, orgId);
    const entries = await m.query(
      `SELECT id, entry_type AS "type", amount, reason, order_id AS "orderId", created_at AS "createdAt" FROM wallet_ledger WHERE org_id = $1 ORDER BY created_at DESC, id LIMIT 100`, [orgId]);
    return { currency: "AED", balance: fromFils(balance), reserved: fromFils(reserved), available: fromFils(Math.max(0, balance - reserved)), entries };
  }
}
