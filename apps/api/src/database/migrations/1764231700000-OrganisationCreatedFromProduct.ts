import { MigrationInterface, QueryRunner } from "typeorm";

// Organisations are per product for now: each one remembers the product it was created from.
// Backfill: the product where the organisation is used (a live subscription first, then any other, oldest first), else 'kyb'.
// The touch trigger is off during the backfill, so existing rows keep their version and updated_at.
const UP = String.raw`
ALTER TABLE organisations ADD COLUMN created_from_product text NULL REFERENCES products(code);

ALTER TABLE organisations DISABLE TRIGGER org_touch;
UPDATE organisations o SET created_from_product = COALESCE(
  (SELECT s.product_code FROM subscriptions s
    WHERE s.org_id = o.id
    ORDER BY (s.status IN ('canceled','incomplete_expired')), (s.status = 'incomplete'), s.created_at, s.id
    LIMIT 1),
  'kyb');
ALTER TABLE organisations ENABLE TRIGGER org_touch;

ALTER TABLE organisations ALTER COLUMN created_from_product SET NOT NULL;
`;

const DOWN = `ALTER TABLE organisations DROP COLUMN IF EXISTS created_from_product;`;

export class OrganisationCreatedFromProduct1764231700000 implements MigrationInterface {
  name = "OrganisationCreatedFromProduct1764231700000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
