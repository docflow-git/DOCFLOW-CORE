import { MigrationInterface, QueryRunner } from "typeorm";

// Organisations are shared across products: an organisation belongs to its owner, not to a product.
// Subscriptions stay per (organisation, product). Members and roles live in each product, never in Core.
//
//  1. plans.seats_included is the seat limit ("max users" in the API). NULL = unlimited; existing values are kept.
//  2. organisations.created_from_product is dropped. The first product an organisation used is its earliest subscription.
//     Names are unique per owner across all products. Duplicates stop the migration (nothing is deleted).
//  3. organisations.creation_idempotency_key: POST /v1/organisations with the same Idempotency-Key returns the same organisation.
//  4. Core starts free trials itself (POST /v1/organisations/:id/products/:product/start), so a trialing row may have no Stripe id.
//     A Core trial stays live while the owner's paid checkout is incomplete, so the one-live-row index is split in two:
//       - uq_sub_org_product_live:       one row per org+product among trialing/active/past_due/unpaid/paused
//       - uq_sub_org_product_incomplete: one incomplete row per org+product (a checkout in progress, or "pending")
//     The webhook closes the Core trial in the same transaction that activates the paid row.
//  5. users.default_organisation_id: the organisation My Dashboard opens first. The API only accepts one the user owns.
const UP = String.raw`
-- 1. seat limit
ALTER TABLE plans ALTER COLUMN seats_included DROP NOT NULL;
ALTER TABLE plans ALTER COLUMN seats_included DROP DEFAULT;
-- ck_plan_seats (seats_included >= 1) stays: NULL passes a CHECK.

-- 2. shared organisations
DO $$
DECLARE dupes text;
BEGIN
  SELECT string_agg(format('owner %s, name "%s": %s', owner_user_id, name, ids), E'\n')
    INTO dupes
    FROM (SELECT owner_user_id, min(name) AS name, string_agg(id::text, ', ' ORDER BY created_at, id) AS ids
            FROM organisations WHERE status <> 'closed'
           GROUP BY owner_user_id, lower(btrim(name)) HAVING count(*) > 1) d;
  IF dupes IS NOT NULL THEN
    RAISE EXCEPTION E'Organisations with the same owner and name exist. Rename or close them, then run again:\n%', dupes;
  END IF;
END $$;

DROP INDEX uq_org_owner_product_name;
CREATE UNIQUE INDEX uq_org_owner_name ON organisations (owner_user_id, lower(btrim(name))) WHERE status <> 'closed';
ALTER TABLE organisations DROP COLUMN created_from_product;

-- 3. idempotent creation
ALTER TABLE organisations ADD COLUMN creation_idempotency_key text NULL;
ALTER TABLE organisations ADD CONSTRAINT ck_org_creation_key CHECK (creation_idempotency_key IS NULL OR creation_idempotency_key ~ '^[A-Za-z0-9_-]{16,128}$');
CREATE UNIQUE INDEX uq_org_owner_creation_key ON organisations (owner_user_id, creation_idempotency_key) WHERE creation_idempotency_key IS NOT NULL;

-- 4. Core trials
ALTER TABLE subscriptions DROP CONSTRAINT ck_sub_stripe;
ALTER TABLE subscriptions ADD CONSTRAINT ck_sub_stripe
  CHECK (status IN ('incomplete','incomplete_expired','trialing') OR stripe_subscription_id IS NOT NULL);

DROP INDEX uq_sub_org_product_live;
CREATE UNIQUE INDEX uq_sub_org_product_live ON subscriptions (org_id, product_code)
  WHERE status NOT IN ('canceled','incomplete_expired','incomplete');
CREATE UNIQUE INDEX uq_sub_org_product_incomplete ON subscriptions (org_id, product_code)
  WHERE status = 'incomplete';

-- 5. default organisation
ALTER TABLE users ADD COLUMN default_organisation_id uuid NULL REFERENCES organisations(id) ON DELETE SET NULL;
`;

// Reverting fails if an owner has the same name in two products, or if a Core trial (no Stripe id) is live:
// close those first. created_from_product is rebuilt from the earliest subscription, else 'kyb'.
const DOWN = String.raw`
ALTER TABLE users DROP COLUMN default_organisation_id;

DROP INDEX uq_sub_org_product_incomplete;
DROP INDEX uq_sub_org_product_live;
CREATE UNIQUE INDEX uq_sub_org_product_live ON subscriptions (org_id, product_code)
  WHERE status NOT IN ('canceled','incomplete_expired');
ALTER TABLE subscriptions DROP CONSTRAINT ck_sub_stripe;
ALTER TABLE subscriptions ADD CONSTRAINT ck_sub_stripe
  CHECK (status IN ('incomplete','incomplete_expired') OR stripe_subscription_id IS NOT NULL);

DROP INDEX uq_org_owner_creation_key;
ALTER TABLE organisations DROP CONSTRAINT ck_org_creation_key;
ALTER TABLE organisations DROP COLUMN creation_idempotency_key;

ALTER TABLE organisations ADD COLUMN created_from_product text NULL REFERENCES products(code);
ALTER TABLE organisations DISABLE TRIGGER org_touch;
UPDATE organisations o SET created_from_product = COALESCE(
  (SELECT s.product_code FROM subscriptions s WHERE s.org_id = o.id ORDER BY s.created_at, s.id LIMIT 1), 'kyb');
ALTER TABLE organisations ENABLE TRIGGER org_touch;
ALTER TABLE organisations ALTER COLUMN created_from_product SET NOT NULL;
DROP INDEX uq_org_owner_name;
CREATE UNIQUE INDEX uq_org_owner_product_name
  ON organisations (owner_user_id, created_from_product, lower(btrim(name))) WHERE status <> 'closed';

UPDATE plans SET seats_included = 1 WHERE seats_included IS NULL;
ALTER TABLE plans ALTER COLUMN seats_included SET DEFAULT 1;
ALTER TABLE plans ALTER COLUMN seats_included SET NOT NULL;
`;

export class SharedOrganisations1764231900000 implements MigrationInterface {
  name = "SharedOrganisations1764231900000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
