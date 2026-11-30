import { MigrationInterface, QueryRunner } from "typeorm";

// Admins now create and edit products through /v1/admin/products, so the API role may INSERT.
// DELETE stays revoked: a product is retired (status = 'retired'), never removed, because plans and subscriptions reference it.
const UP = String.raw`
GRANT INSERT ON products TO docflow_app;
`;

export class AdminManagedProducts1764231000000 implements MigrationInterface {
  name = "AdminManagedProducts1764231000000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> {
    await q.query(`REVOKE INSERT ON products FROM docflow_app`);
  }
}
