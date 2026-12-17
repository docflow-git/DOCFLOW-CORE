import { MigrationInterface, QueryRunner } from "typeorm";

// audit_log accepts target_type 'member' (organisation_members changes) and 'invitation' (organisation_invitations changes).
// A separate migration because OrganisationMembers was already applied to dev databases without it.
const UP = String.raw`
ALTER TABLE audit_log DROP CONSTRAINT ck_al_target;
ALTER TABLE audit_log ADD CONSTRAINT ck_al_target
  CHECK (target_type IN ('organisation','subscription','plan','product','user','email','member','invitation')) NOT VALID;
ALTER TABLE audit_log VALIDATE CONSTRAINT ck_al_target;
`;

// Audit history is never deleted: the old rule comes back NOT VALID, so member/invitation rows already written stay.
const DOWN = String.raw`
ALTER TABLE audit_log DROP CONSTRAINT ck_al_target;
ALTER TABLE audit_log ADD CONSTRAINT ck_al_target
  CHECK (target_type IN ('organisation','subscription','plan','product','user','email')) NOT VALID;
`;

export class MemberAuditTargets1764232100000 implements MigrationInterface {
  name = "MemberAuditTargets1764232100000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
