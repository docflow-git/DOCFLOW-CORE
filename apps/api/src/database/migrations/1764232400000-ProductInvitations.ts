import { MigrationInterface, QueryRunner } from "typeorm";

// Invitations are sent from inside each product (KYB's Team page) through POST /v1/internal/organisations/:id/invitations.
// Core still owns invitations, seats, the email and the accept page.
//  - product_roles: { "<product>": ["<role code>", ...] } chosen in the product. Core does not validate role codes: it stores
//    them and forwards them on member.added / member.updated for that product, and never changes them afterwards.
//  - source_product: the product the invitation came from (NULL = My DocFlow, deprecated). After accepting, the person is sent
//    to that product's app_url.
const UP = String.raw`
ALTER TABLE organisation_invitations ADD COLUMN product_roles jsonb NOT NULL DEFAULT '{}';
ALTER TABLE organisation_invitations ADD CONSTRAINT ck_oi_product_roles CHECK (jsonb_typeof(product_roles) = 'object');
ALTER TABLE organisation_invitations ADD COLUMN source_product text NULL REFERENCES products(code);
`;

const DOWN = String.raw`
ALTER TABLE organisation_invitations DROP COLUMN source_product;
ALTER TABLE organisation_invitations DROP CONSTRAINT ck_oi_product_roles;
ALTER TABLE organisation_invitations DROP COLUMN product_roles;
`;

export class ProductInvitations1764232400000 implements MigrationInterface {
  name = "ProductInvitations1764232400000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
