import { MigrationInterface, QueryRunner } from "typeorm";

const UP = String.raw`
-- Generic trigger: updated_at + version (use it on every table that has them)
CREATE OR REPLACE FUNCTION trg_touch() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  NEW.version    := OLD.version + 1;
  RETURN NEW;
END $$;

-- Product code is permanent
CREATE OR REPLACE FUNCTION trg_products_code_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.code <> OLD.code THEN
    RAISE EXCEPTION 'products.code cannot be changed (was %, got %)', OLD.code, NEW.code;
  END IF;
  RETURN NEW;
END $$;

CREATE TABLE products (
  code                    text PRIMARY KEY,                    -- kyb | suite | workspace | einvoice
  name                    text NOT NULL,                       -- DocFlow KYB
  tagline                 text NOT NULL,                       -- one line under the name in the store
  category                text NOT NULL,                       -- compliance | finance | sales | operations
  icon_url                text NULL,

  -- Where the product lives
  app_url                 text NOT NULL,                       -- "Open" button (per environment)
  internal_api_url        text NULL,                           -- /internal/admin base, private network only
  keycloak_client_id      text NULL,                           -- kyb-web, suite, ...

  -- Store behaviour
  status                  text NOT NULL DEFAULT 'coming_soon',
  sort_order              int  NOT NULL DEFAULT 100,
  default_trial_days      int  NOT NULL DEFAULT 0,
  requires_verified_trn   boolean NOT NULL DEFAULT false,
  feature_schema          jsonb NOT NULL DEFAULT '{}',         -- plan features this product supports

  -- Housekeeping
  version                 int NOT NULL DEFAULT 1,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT ck_product_code      CHECK (code ~ '^[a-z][a-z0-9_]{1,30}$'),
  CONSTRAINT ck_product_name      CHECK (length(btrim(name)) BETWEEN 2 AND 80),
  CONSTRAINT ck_product_tagline   CHECK (length(btrim(tagline)) BETWEEN 2 AND 160),
  CONSTRAINT ck_product_status    CHECK (status IN ('active','coming_soon','retired')),
  CONSTRAINT ck_product_category  CHECK (category IN ('compliance','finance','sales','operations')),
  CONSTRAINT ck_product_trial     CHECK (default_trial_days BETWEEN 0 AND 90),
  CONSTRAINT ck_product_app_url   CHECK (app_url ~ '^https?://'),
  CONSTRAINT ck_product_int_url   CHECK (internal_api_url IS NULL OR internal_api_url ~ '^https?://'),
  CONSTRAINT ck_product_features  CHECK (jsonb_typeof(feature_schema) = 'object')
);

CREATE TRIGGER products_code_immutable
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION trg_products_code_immutable();

CREATE TRIGGER products_touch
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION trg_touch();

-- App reads and updates (admin routes only); new products come from migrations (docflow_owner)
GRANT SELECT, UPDATE ON products TO docflow_app;
REVOKE INSERT, DELETE ON products FROM docflow_app;
`;

const DOWN = `
DROP TABLE IF EXISTS products;
DROP FUNCTION IF EXISTS trg_products_code_immutable();
DROP FUNCTION IF EXISTS trg_touch();
`;

export class CreateProducts1764230200000 implements MigrationInterface {
  name = "CreateProducts1764230200000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(UP);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(DOWN);
  }
}
