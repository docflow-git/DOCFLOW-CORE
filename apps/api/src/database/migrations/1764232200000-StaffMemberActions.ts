import { MigrationInterface, QueryRunner } from "typeorm";

// Staff (docflow-admin realm, not Core users) can revoke member invitations from Core Admin. revoked_by references users(id),
// so a staff revoke is recorded in revoked_by_staff (the staff member's Keycloak sub) instead. Exactly one of the two is set.
const UP = String.raw`
ALTER TABLE organisation_invitations ADD COLUMN revoked_by_staff text NULL;
ALTER TABLE organisation_invitations DROP CONSTRAINT ck_oi_revoked;
ALTER TABLE organisation_invitations ADD CONSTRAINT ck_oi_revoked CHECK (
  (status = 'revoked') = (revoked_at IS NOT NULL AND ((revoked_by IS NOT NULL) <> (revoked_by_staff IS NOT NULL)))
);
`;

// Rows revoked by staff cannot satisfy the old rule: it comes back NOT VALID, and their revoked_by_staff is lost with the column.
const DOWN = String.raw`
ALTER TABLE organisation_invitations DROP CONSTRAINT ck_oi_revoked;
ALTER TABLE organisation_invitations ADD CONSTRAINT ck_oi_revoked
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL AND revoked_by IS NOT NULL)) NOT VALID;
ALTER TABLE organisation_invitations DROP COLUMN revoked_by_staff;
`;

export class StaffMemberActions1764232200000 implements MigrationInterface {
  name = "StaffMemberActions1764232200000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
