import { MigrationInterface, QueryRunner } from "typeorm";

// Migrations never import app code: a later change to the app must not change (or break) what an old migration does.

// Audit C1: every organisation has its owner member row, guaranteed by the database instead of the code that creates it.
//
// trg_org_owner_member, AFTER INSERT ON organisations: inserts organisation_members (the new organisation, owner_user_id,
// role 'owner', status 'active', products = the organisation's live products, joined_at = created_at), ON CONFLICT DO NOTHING.
// A subscription references its organisation, so a brand-new organisation has none yet: products is '{}' in practice; the
// live rule is still applied so the row is right whatever inserted the organisation.
// The trigger writes only the member row. No outbox events from SQL: the API emits member.added when the owner gets a product
// (ownerGetsProduct), and products pick up rows inserted by raw SQL in their daily full sync.
//
// AFTER UPDATE OF owner_user_id (ownership transfer) is NOT part of this migration: Core has no ownership transfer yet.

/**
 * Frozen copies of the app's rules for subscription alias s (access-status.ts): which subscription counts
 * (BEST_SUBSCRIPTION_ORDER) and whether it is live (isLiveAccess(accessStatus())). organisation-members-live-rule.spec.ts
 * compares them with the app.
 */
export const OWNER_TRIGGER_LIVE_SQL = `(s.status IN ('active','past_due') OR (s.status = 'trialing' AND (s.trial_end IS NULL OR s.trial_end > now())))`;
export const OWNER_TRIGGER_BEST_ORDER_SQL = `
  CASE WHEN s.status IN ('active','past_due') THEN 0
       WHEN s.status = 'trialing' THEN 1
       WHEN s.status IN ('unpaid','paused','incomplete') THEN 2
       ELSE 3 END, s.created_at DESC, s.id DESC`;

const UP = String.raw`
CREATE FUNCTION trg_org_owner_member() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO organisation_members (org_id, user_id, role, status, products, joined_at)
  VALUES (
    NEW.id, NEW.owner_user_id, 'owner', 'active',
    COALESCE((SELECT array_agg(s.product_code ORDER BY s.product_code)
                FROM (SELECT DISTINCT ON (s.product_code) s.product_code, s.status, s.trial_end
                        FROM subscriptions s
                       WHERE s.org_id = NEW.id
                       ORDER BY s.product_code, ${OWNER_TRIGGER_BEST_ORDER_SQL}) s
               WHERE ${OWNER_TRIGGER_LIVE_SQL}), '{}'),
    NEW.created_at)
  ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;

CREATE TRIGGER organisations_owner_member AFTER INSERT ON organisations
  FOR EACH ROW EXECUTE FUNCTION trg_org_owner_member();
`;

const DOWN = String.raw`
DROP TRIGGER IF EXISTS organisations_owner_member ON organisations;
DROP FUNCTION IF EXISTS trg_org_owner_member();
`;

export class OrgOwnerMemberTrigger1764232300000 implements MigrationInterface {
  name = "OrgOwnerMemberTrigger1764232300000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
