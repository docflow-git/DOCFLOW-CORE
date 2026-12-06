import { MigrationInterface, QueryRunner } from "typeorm";

const UP = String.raw`
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE audit_log (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  seq           bigint      GENERATED ALWAYS AS IDENTITY,
  occurred_at   timestamptz NOT NULL DEFAULT now(),

  -- who
  actor_type    text        NOT NULL,   -- user | staff | stripe | service | system
  actor_id      text        NOT NULL,   -- text, not FK: can be user, staff, Stripe or a service
  actor_email   citext      NULL,       -- snapshot (email may change later)
  actor_ip      inet        NULL,
  user_agent    text        NULL,
  request_id    text        NULL,       -- links to API logs

  -- what
  action        text        NOT NULL,   -- subscription.canceled, plan.published ...
  org_id        uuid        NULL REFERENCES organisations(id),
  target_type   text        NOT NULL,   -- organisation | subscription | plan | product | user
  target_id     text        NOT NULL,

  -- details
  reason        text        NULL,       -- API requires it for dangerous staff actions
  changes       jsonb       NOT NULL DEFAULT '{}',  -- {"status": ["active","canceled"]}
  metadata      jsonb       NOT NULL DEFAULT '{}',

  CONSTRAINT ck_al_actor    CHECK (actor_type IN ('user','staff','stripe','service','system')),
  CONSTRAINT ck_al_action   CHECK (action ~ '^[a-z_]+\.[a-z_]+$'),
  CONSTRAINT ck_al_target   CHECK (target_type IN ('organisation','subscription','plan','product','user')),
  CONSTRAINT ck_al_reason   CHECK (reason IS NULL OR length(btrim(reason)) BETWEEN 3 AND 500),
  CONSTRAINT ck_al_changes  CHECK (jsonb_typeof(changes) = 'object'),
  CONSTRAINT ck_al_metadata CHECK (jsonb_typeof(metadata) = 'object')
);

CREATE INDEX ix_al_org    ON audit_log (org_id, occurred_at DESC) WHERE org_id IS NOT NULL;
CREATE INDEX ix_al_actor  ON audit_log (actor_type, actor_id, occurred_at DESC);
CREATE INDEX ix_al_target ON audit_log (target_type, target_id, occurred_at DESC);
CREATE INDEX ix_al_action ON audit_log (action, occurred_at DESC);
CREATE INDEX ix_al_time   ON audit_log USING brin (occurred_at);

-- append-only: history can never be edited or deleted
CREATE OR REPLACE FUNCTION trg_audit_log_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only (% not allowed)', TG_OP;
END $$;

CREATE TRIGGER audit_log_no_update BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION trg_audit_log_append_only();
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION trg_audit_log_append_only();

GRANT SELECT, INSERT ON audit_log TO docflow_app;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM docflow_app;
`;

const DOWN = `
DROP TABLE IF EXISTS audit_log;
DROP FUNCTION IF EXISTS trg_audit_log_append_only();
`;

export class CreateAuditLog1764230800000 implements MigrationInterface {
  name = "CreateAuditLog1764230800000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(UP);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(DOWN);
  }
}
