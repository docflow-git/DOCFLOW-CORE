import { MigrationInterface, QueryRunner } from "typeorm";

// Who invited which staff member. The staff accounts themselves live in Keycloak (docflow-admin realm).
const UP = String.raw`
CREATE TABLE staff_invitations (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  email             citext      NOT NULL,
  role              text        NOT NULL,
  status            text        NOT NULL DEFAULT 'pending',   -- pending | accepted | revoked
  keycloak_user_id  uuid        NOT NULL,                     -- the invited person's Keycloak user (docflow-admin realm)
  invited_by_id     uuid        NOT NULL,                     -- Keycloak sub of the admin who invited
  invited_by_email  citext      NULL,
  invited_by_name   text        NULL,
  invited_at        timestamptz NOT NULL DEFAULT now(),
  last_sent_at      timestamptz NOT NULL DEFAULT now(),
  send_count        int         NOT NULL DEFAULT 1,
  accepted_at       timestamptz NULL,
  revoked_at        timestamptz NULL,
  version           int         NOT NULL DEFAULT 1,
  updated_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT ck_si_role   CHECK (role IN ('platform_admin','support')),
  CONSTRAINT ck_si_status CHECK (status IN ('pending','accepted','revoked'))
);

-- one open invitation per email
CREATE UNIQUE INDEX ux_si_pending_email ON staff_invitations (email) WHERE status = 'pending';
CREATE INDEX ix_si_user ON staff_invitations (keycloak_user_id);
CREATE INDEX ix_si_invited_by ON staff_invitations (invited_by_id, invited_at DESC);

CREATE TRIGGER staff_invitations_touch BEFORE UPDATE ON staff_invitations
  FOR EACH ROW EXECUTE FUNCTION trg_touch();

GRANT SELECT, INSERT, UPDATE ON staff_invitations TO docflow_app;
REVOKE DELETE ON staff_invitations FROM docflow_app;
`;

export class CreateStaffInvitations1764230900000 implements MigrationInterface {
  name = "CreateStaffInvitations1764230900000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(`DROP TABLE IF EXISTS staff_invitations`); }
}
