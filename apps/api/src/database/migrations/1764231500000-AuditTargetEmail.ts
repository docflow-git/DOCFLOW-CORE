import { MigrationInterface, QueryRunner } from "typeorm";

// Staff can resend a failed email; the audit line ("email.resent") points at the email_outbox row, so 'email' becomes a target type.
const UP = `
ALTER TABLE audit_log DROP CONSTRAINT ck_al_target;
ALTER TABLE audit_log ADD CONSTRAINT ck_al_target
  CHECK (target_type IN ('organisation','subscription','plan','product','user','email'));
`;
const DOWN = `
ALTER TABLE audit_log DROP CONSTRAINT ck_al_target;
ALTER TABLE audit_log ADD CONSTRAINT ck_al_target
  CHECK (target_type IN ('organisation','subscription','plan','product','user'));
`;

export class AuditTargetEmail1764231500000 implements MigrationInterface {
  name = "AuditTargetEmail1764231500000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
