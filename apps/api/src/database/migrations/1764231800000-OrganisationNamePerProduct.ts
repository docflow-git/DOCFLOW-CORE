import { MigrationInterface, QueryRunner } from "typeorm";

// Organisations are per product:
//  - KYB's service client is linked to its product (Core derives the product from the caller's azp);
//  - an owner's organisation names are unique per product, no longer across all products.
const UP = String.raw`
UPDATE products SET api_client_id = 'kyb-api' WHERE code = 'kyb' AND api_client_id IS NULL;

DROP INDEX uq_org_owner_name;
CREATE UNIQUE INDEX uq_org_owner_product_name
  ON organisations (owner_user_id, created_from_product, lower(btrim(name)))
  WHERE status <> 'closed';
`;

// Reverting fails if an owner already has the same name in two products: rename one of them first.
const DOWN = String.raw`
DROP INDEX uq_org_owner_product_name;
CREATE UNIQUE INDEX uq_org_owner_name
  ON organisations (owner_user_id, lower(btrim(name)))
  WHERE status <> 'closed';

UPDATE products SET api_client_id = NULL WHERE code = 'kyb' AND api_client_id = 'kyb-api';
`;

export class OrganisationNamePerProduct1764231800000 implements MigrationInterface {
  name = "OrganisationNamePerProduct1764231800000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
