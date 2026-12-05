import { MigrationInterface, QueryRunner } from "typeorm";

// The Keycloak service client a product's own backend uses to call Core's /v1/internal/* (the token's azp).
// Core finds the calling product by it. Only the Workspace (CRM) calls Core today, so only that row is set.
const UP = String.raw`
ALTER TABLE products ADD COLUMN api_client_id text NULL;
ALTER TABLE products ADD CONSTRAINT uq_product_api_client UNIQUE (api_client_id);
ALTER TABLE products ADD CONSTRAINT ck_product_api_client CHECK (api_client_id IS NULL OR api_client_id ~ '^[a-z][a-z0-9_-]{1,60}$');

UPDATE products SET api_client_id = 'crm-api' WHERE code = 'workspace';
`;

const DOWN = `ALTER TABLE products DROP COLUMN IF EXISTS api_client_id;`;

export class ProductApiClientId1764231600000 implements MigrationInterface {
  name = "ProductApiClientId1764231600000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
