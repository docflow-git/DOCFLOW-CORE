import { MigrationInterface, QueryRunner } from "typeorm";

// users = customers only. Staff live in Keycloak (docflow-admin realm) and have no table in Core, so wherever Core
// remembers a staff member it stores the token `sub` as plain text, with no foreign key.
// (audit_log.actor_id is already text, written with actor_type = 'staff'.)
const UP = String.raw`
ALTER TABLE plans ALTER COLUMN created_by TYPE text USING created_by::text;
COMMENT ON COLUMN plans.created_by IS 'Keycloak sub (text) of the staff member who created the plan. Not a FK: staff are not in users.';
`;
const DOWN = String.raw`
ALTER TABLE plans ALTER COLUMN created_by TYPE uuid USING NULLIF(created_by, '')::uuid;
COMMENT ON COLUMN plans.created_by IS NULL;
`;

export class StaffIdAsText1764231200000 implements MigrationInterface {
  name = "StaffIdAsText1764231200000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
