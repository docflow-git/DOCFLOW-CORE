import { MigrationInterface, QueryRunner } from "typeorm";

// Migrations never import app code: a later change to the app must not change (or break) what an old migration does.

// Core is the single source of truth for organisation membership (replaces "members live in each product, never in Core").
//
//  1. organisation_members: one row per (organisation, person). role owner | admin | member; status active | deactivated | removed.
//     Exactly one owner per organisation, always active, always = organisations.owner_user_id. Rows are never deleted: removing
//     sets status 'removed', and re-adding someone brings the same row back.
//  2. organisation_invitations: pending invitations by email. Only sha256(token) is stored. One pending invitation per
//     (organisation, email); an expired one is marked 'expired' by the API in the same transaction as the new invitation.
//  3. products[] on both tables is sorted, de-duplicated and checked against products.code by a trigger (a CHECK cannot
//     look at another table).
//  4. outbox_events accepts aggregate_type 'member' (member.added / member.updated / member.removed).
//  5. users: when a user becomes disabled or deleted, every membership except owner rows is set to 'removed' (version bumped
//     by trg_touch). No outbox events from SQL: products pick the change up in their daily full sync. Deleting a user who
//     owns an organisation that is not closed is refused.
//  6. Backfill: every organisation gets its owner row. products = every product with a LIVE subscription (LIVE_SUBSCRIPTION_SQL,
//     a frozen copy of the app's rule). No outbox events are written for the backfill: products pick the owners up in their
//     daily full sync.

/**
 * Frozen copy of the app's "live" rule, for subscription alias s: isLiveAccess(accessStatus(s.status, s.trial_end))
 * in src/modules/access/access-status.ts. active and past_due (Stripe grace) are live; trialing is live until trial_end
 * (a NULL trial_end never ends). Everything else is not. organisation-members-live-rule.spec.ts compares the two.
 */
export const LIVE_SUBSCRIPTION_SQL = `(s.status IN ('active','past_due') OR (s.status = 'trialing' AND (s.trial_end IS NULL OR s.trial_end > now())))`;

/** Frozen copy of BEST_SUBSCRIPTION_ORDER (access-status.ts): which of an organisation's subscriptions to one product counts. */
export const BEST_SUBSCRIPTION_ORDER_SQL = `
  CASE WHEN s.status IN ('active','past_due') THEN 0
       WHEN s.status = 'trialing' THEN 1
       WHEN s.status IN ('unpaid','paused','incomplete') THEN 2
       ELSE 3 END, s.created_at DESC, s.id DESC`;
const UP = String.raw`
-- 3. products[] normalised and checked (both tables)
CREATE FUNCTION trg_member_products() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE bad text;
BEGIN
  NEW.products := ARRAY(SELECT DISTINCT p FROM unnest(NEW.products) p WHERE p IS NOT NULL ORDER BY p);
  SELECT string_agg(p, ', ') INTO bad
    FROM unnest(NEW.products) p
   WHERE NOT EXISTS (SELECT 1 FROM products pr WHERE pr.code = p);
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Unknown product code(s): %', bad USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END $$;

-- 1. members
CREATE TABLE organisation_members (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid        NOT NULL REFERENCES organisations(id),
  user_id         uuid        NOT NULL REFERENCES users(id),
  role            text        NOT NULL DEFAULT 'member',
  status          text        NOT NULL DEFAULT 'active',
  products        text[]      NOT NULL DEFAULT '{}',
  invited_by      uuid        NULL REFERENCES users(id),
  joined_at       timestamptz NOT NULL DEFAULT now(),
  deactivated_at  timestamptz NULL,
  removed_at      timestamptz NULL,
  version         int         NOT NULL DEFAULT 1,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_om_org_user     UNIQUE (org_id, user_id),
  CONSTRAINT ck_om_role         CHECK (role IN ('owner','admin','member')),
  CONSTRAINT ck_om_status       CHECK (status IN ('active','deactivated','removed')),
  CONSTRAINT ck_om_owner_active CHECK (role <> 'owner' OR status = 'active'),
  CONSTRAINT ck_om_deactivated  CHECK ((status = 'deactivated') = (deactivated_at IS NOT NULL)),
  CONSTRAINT ck_om_removed      CHECK ((status = 'removed') = (removed_at IS NOT NULL))
);

CREATE UNIQUE INDEX uq_om_one_owner ON organisation_members (org_id) WHERE role = 'owner';
CREATE INDEX ix_om_user     ON organisation_members (user_id) WHERE status <> 'removed';
CREATE INDEX ix_om_products ON organisation_members USING gin (products) WHERE status = 'active';

CREATE TRIGGER organisation_members_products BEFORE INSERT OR UPDATE OF products ON organisation_members
  FOR EACH ROW EXECUTE FUNCTION trg_member_products();
CREATE TRIGGER organisation_members_touch BEFORE UPDATE ON organisation_members
  FOR EACH ROW EXECUTE FUNCTION trg_touch();

-- 2. invitations
CREATE TABLE organisation_invitations (
  id                   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id               uuid        NOT NULL REFERENCES organisations(id),
  email                citext      NOT NULL,
  role                 text        NOT NULL DEFAULT 'member',
  products             text[]      NOT NULL,
  token_hash           bytea       NOT NULL,              -- sha256(token); the token itself is never stored
  status               text        NOT NULL DEFAULT 'pending',
  invited_by           uuid        NOT NULL REFERENCES users(id),
  expires_at           timestamptz NOT NULL,
  accepted_by_user_id  uuid        NULL REFERENCES users(id),
  accepted_at          timestamptz NULL,
  revoked_at           timestamptz NULL,
  revoked_by           uuid        NULL REFERENCES users(id),
  version              int         NOT NULL DEFAULT 1,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT ck_oi_hash       CHECK (octet_length(token_hash) = 32),
  CONSTRAINT ck_oi_role       CHECK (role IN ('admin','member')),
  CONSTRAINT ck_oi_status     CHECK (status IN ('pending','accepted','revoked','expired')),
  CONSTRAINT ck_oi_products   CHECK (cardinality(products) >= 1),
  CONSTRAINT ck_oi_email      CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 254),
  CONSTRAINT ck_oi_expiry     CHECK (expires_at > created_at),
  CONSTRAINT ck_oi_accepted   CHECK ((status = 'accepted') = (accepted_at IS NOT NULL AND accepted_by_user_id IS NOT NULL)),
  CONSTRAINT ck_oi_revoked    CHECK ((status = 'revoked')  = (revoked_at IS NOT NULL AND revoked_by IS NOT NULL))
);

CREATE UNIQUE INDEX uq_oi_token   ON organisation_invitations (token_hash);
CREATE UNIQUE INDEX uq_oi_pending ON organisation_invitations (org_id, email) WHERE status = 'pending';
CREATE INDEX ix_oi_org    ON organisation_invitations (org_id, created_at DESC);
CREATE INDEX ix_oi_expiry ON organisation_invitations (expires_at) WHERE status = 'pending';

CREATE TRIGGER organisation_invitations_products BEFORE INSERT OR UPDATE OF products ON organisation_invitations
  FOR EACH ROW EXECUTE FUNCTION trg_member_products();
CREATE TRIGGER organisation_invitations_touch BEFORE UPDATE ON organisation_invitations
  FOR EACH ROW EXECUTE FUNCTION trg_touch();

-- 4. outbox: member events (NOT VALID + VALIDATE: no long exclusive lock on a big outbox)
ALTER TABLE outbox_events DROP CONSTRAINT ck_ob_aggregate;
ALTER TABLE outbox_events ADD CONSTRAINT ck_ob_aggregate
  CHECK (aggregate_type IN ('subscription','organisation','user','member')) NOT VALID;
ALTER TABLE outbox_events VALIDATE CONSTRAINT ck_ob_aggregate;

-- 5. disabled / deleted users: memberships removed (owner rows stay), deleting an owner refused
CREATE FUNCTION trg_users_memberships() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE owned text;
BEGIN
  IF NEW.status = 'deleted' THEN
    SELECT string_agg(o.public_code, ', ' ORDER BY o.public_code) INTO owned
      FROM organisations o WHERE o.owner_user_id = NEW.id AND o.status <> 'closed';
    IF owned IS NOT NULL THEN
      RAISE EXCEPTION 'User % owns organisation(s) %: transfer or close them before deleting the user', NEW.id, owned
        USING ERRCODE = '23503';
    END IF;
  END IF;

  UPDATE organisation_members
     SET status = 'removed', removed_at = now(), deactivated_at = NULL
   WHERE user_id = NEW.id AND role <> 'owner' AND status <> 'removed';
  RETURN NEW;
END $$;

CREATE TRIGGER users_memberships AFTER UPDATE OF status ON users
  FOR EACH ROW WHEN (NEW.status IN ('disabled','deleted') AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION trg_users_memberships();

-- Permissions: the API never deletes members or invitations.
GRANT SELECT, INSERT, UPDATE ON organisation_members, organisation_invitations TO docflow_app;
REVOKE DELETE ON organisation_members, organisation_invitations FROM docflow_app;
`;

// 6. Owner rows: the best subscription per (organisation, product), kept when live.
const BACKFILL = String.raw`
INSERT INTO organisation_members (org_id, user_id, role, status, products, joined_at)
SELECT o.id, o.owner_user_id, 'owner', 'active',
       COALESCE((SELECT array_agg(s.product_code ORDER BY s.product_code)
                   FROM (SELECT DISTINCT ON (s.product_code) s.product_code, s.status, s.trial_end
                           FROM subscriptions s
                          WHERE s.org_id = o.id
                          ORDER BY s.product_code, ${BEST_SUBSCRIPTION_ORDER_SQL}) s
                  WHERE ${LIVE_SUBSCRIPTION_SQL}), '{}'),
       o.created_at
  FROM organisations o
`;

const VERIFY = String.raw`
DO $$
DECLARE orgs int; owners int; wrong text;
BEGIN
  SELECT count(*) INTO orgs FROM organisations;
  SELECT count(*) INTO owners FROM organisation_members WHERE role = 'owner';
  SELECT string_agg(o.id::text, ', ') INTO wrong
    FROM organisations o
    LEFT JOIN organisation_members m ON m.org_id = o.id AND m.role = 'owner'
   WHERE m.user_id IS DISTINCT FROM o.owner_user_id OR m.status IS DISTINCT FROM 'active';
  IF orgs <> owners OR wrong IS NOT NULL THEN
    RAISE EXCEPTION 'Owner backfill mismatch: % organisations, % owner rows; wrong: %', orgs, owners, coalesce(wrong, '-');
  END IF;
END $$;
`;

const DOWN = String.raw`
DROP TRIGGER IF EXISTS users_memberships ON users;
DROP FUNCTION IF EXISTS trg_users_memberships();

DELETE FROM outbox_events WHERE aggregate_type = 'member';
ALTER TABLE outbox_events DROP CONSTRAINT ck_ob_aggregate;
ALTER TABLE outbox_events ADD CONSTRAINT ck_ob_aggregate CHECK (aggregate_type IN ('subscription','organisation','user'));

DROP TABLE IF EXISTS organisation_invitations;
DROP TABLE IF EXISTS organisation_members;
DROP FUNCTION IF EXISTS trg_member_products();
`;

export class OrganisationMembers1764232000000 implements MigrationInterface {
  name = "OrganisationMembers1764232000000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(UP);
    await q.query(BACKFILL);
    await q.query(VERIFY);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(DOWN);
  }
}
