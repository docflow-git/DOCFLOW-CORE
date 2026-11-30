import { MigrationInterface, QueryRunner } from "typeorm";


const UP = String.raw`
-- Extensions (citext also created by CreateUsers)
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Short readable code for support, e.g. ORG-7K3Q9P (no 0 O 1 I L)
CREATE OR REPLACE FUNCTION gen_org_code() RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  alphabet text := '23456789ABCDEFGHJKMNPQRSTVWXYZ';
  code     text;
BEGIN
  LOOP
    code := 'ORG-';
    FOR i IN 1..6 LOOP
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM organisations WHERE public_code = code);
  END LOOP;
  RETURN code;
END $$;

CREATE TABLE organisations (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_code           text NOT NULL UNIQUE DEFAULT gen_org_code(),
  slug                  citext NULL UNIQUE,

  -- Company identity
  name                  text NOT NULL,
  legal_name            text NULL,
  industry              text NULL,
  company_size          text NULL,
  website               text NULL,
  logo_url              text NULL,

  -- Location and contact
  country               char(2) NOT NULL DEFAULT 'AE',
  emirate               text NULL,
  address_line1         text NULL,
  address_line2         text NULL,
  city                  text NULL,
  po_box                text NULL,
  phone                 text NULL,

  -- Regional defaults
  data_region           text NOT NULL DEFAULT 'uae',
  timezone              text NOT NULL DEFAULT 'Asia/Dubai',
  currency              char(3) NOT NULL DEFAULT 'AED',
  language              text NOT NULL DEFAULT 'en',
  date_format           text NOT NULL DEFAULT 'DD/MM/YYYY',

  -- Tax (NOT unique: VAT groups share one TRN; duplicates only warn)
  trn                   text NULL,
  trn_verified          boolean NOT NULL DEFAULT false,
  trn_verified_at       timestamptz NULL,
  trn_verified_by       uuid NULL,
  trn_certificate_url   text NULL,

  -- Ownership and billing
  owner_user_id         uuid NOT NULL REFERENCES users(id),
  billing_email         citext NOT NULL,
  stripe_customer_id    text NULL UNIQUE,

  -- Origin
  signup_source         text NOT NULL DEFAULT 'self',
  partner_org_id        uuid NULL REFERENCES organisations(id),

  -- Lifecycle (never hard-deleted)
  status                text NOT NULL DEFAULT 'active',
  suspended_reason      text NULL,
  suspended_at          timestamptz NULL,
  suspended_by          uuid NULL,
  closed_at             timestamptz NULL,
  closed_by             uuid NULL,
  purge_after           timestamptz NULL,

  -- Housekeeping
  version               int NOT NULL DEFAULT 1,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),

  -- Value checks
  CONSTRAINT ck_org_name        CHECK (length(btrim(name)) BETWEEN 2 AND 150),
  CONSTRAINT ck_org_legal_name  CHECK (legal_name IS NULL OR length(btrim(legal_name)) BETWEEN 2 AND 200),
  CONSTRAINT ck_org_slug        CHECK (slug IS NULL OR (slug::text ~ '^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])?$')),
  CONSTRAINT ck_org_size        CHECK (company_size IS NULL OR company_size IN ('1-10','11-50','51-200','201-1000','1000+')),
  CONSTRAINT ck_org_country     CHECK (country ~ '^[A-Z]{2}$'),
  CONSTRAINT ck_org_emirate     CHECK (emirate IS NULL OR emirate IN ('abu_dhabi','dubai','sharjah','ajman',
                                                                      'umm_al_quwain','ras_al_khaimah','fujairah')),
  CONSTRAINT ck_org_emirate_ae  CHECK (emirate IS NULL OR country = 'AE'),
  CONSTRAINT ck_org_phone       CHECK (phone IS NULL OR phone ~ '^\+[1-9][0-9]{7,14}$'),
  CONSTRAINT ck_org_region      CHECK (data_region IN ('uae')),
  CONSTRAINT ck_org_currency    CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT ck_org_language    CHECK (language IN ('en','ar')),
  CONSTRAINT ck_org_trn         CHECK (trn IS NULL OR trn ~ '^[0-9]{15}$'),
  CONSTRAINT ck_org_source      CHECK (signup_source IN ('self','partner','staff','import')),
  CONSTRAINT ck_org_status      CHECK (status IN ('active','suspended','closed')),

  -- Rule checks
  CONSTRAINT ck_org_trn_verified    CHECK (NOT trn_verified
                                           OR (trn IS NOT NULL AND trn_verified_at IS NOT NULL AND trn_verified_by IS NOT NULL)),
  CONSTRAINT ck_org_suspended       CHECK ((status = 'suspended') = (suspended_at IS NOT NULL AND suspended_reason IS NOT NULL)),
  CONSTRAINT ck_org_closed          CHECK ((status = 'closed')    = (closed_at IS NOT NULL AND purge_after IS NOT NULL)),
  CONSTRAINT ck_org_partner_self    CHECK (partner_org_id IS NULL OR partner_org_id <> id),
  CONSTRAINT ck_org_partner_source  CHECK (signup_source <> 'partner' OR partner_org_id IS NOT NULL)
);

-- Indexes
CREATE INDEX ix_org_owner      ON organisations (owner_user_id) WHERE status <> 'closed';
CREATE INDEX ix_org_trn        ON organisations (trn) WHERE trn IS NOT NULL;
CREATE INDEX ix_org_partner    ON organisations (partner_org_id) WHERE partner_org_id IS NOT NULL;
CREATE INDEX ix_org_purge      ON organisations (purge_after) WHERE status = 'closed';
CREATE INDEX ix_org_name_trgm  ON organisations USING gin (lower(name) gin_trgm_ops);
CREATE INDEX ix_org_legal_trgm ON organisations USING gin (lower(legal_name) gin_trgm_ops) WHERE legal_name IS NOT NULL;

-- Same owner can't have two active orgs with the same name
CREATE UNIQUE INDEX uq_org_owner_name
  ON organisations (owner_user_id, lower(btrim(name)))
  WHERE status <> 'closed';

-- updated_at + version on every change
CREATE OR REPLACE FUNCTION trg_org_touch() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  NEW.version    := OLD.version + 1;
  RETURN NEW;
END $$;

CREATE TRIGGER org_touch
  BEFORE UPDATE ON organisations
  FOR EACH ROW EXECUTE FUNCTION trg_org_touch();

-- Ownership history
CREATE TABLE organisation_owner_history (
  id              bigserial PRIMARY KEY,
  org_id          uuid NOT NULL REFERENCES organisations(id),
  from_user_id    uuid NULL REFERENCES users(id),
  to_user_id      uuid NOT NULL REFERENCES users(id),
  changed_by      uuid NOT NULL,
  reason          text NULL,
  changed_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_owner_change CHECK (from_user_id IS NULL OR from_user_id <> to_user_id)
);

CREATE INDEX ix_owner_hist_org ON organisation_owner_history (org_id, changed_at DESC);

-- Permissions for the API's database role (docflow_app): no DELETE, ever.
-- (Default privileges already grant DELETE on new tables, so revoke it explicitly.)
GRANT SELECT, INSERT, UPDATE ON organisations TO docflow_app;
GRANT SELECT, INSERT         ON organisation_owner_history TO docflow_app;
GRANT USAGE                  ON SEQUENCE organisation_owner_history_id_seq TO docflow_app;
REVOKE DELETE                ON organisations, organisation_owner_history FROM docflow_app;
`;

const DOWN = `
DROP TABLE IF EXISTS organisation_owner_history;
DROP TRIGGER IF EXISTS org_touch ON organisations;
DROP TABLE IF EXISTS organisations;
DROP FUNCTION IF EXISTS trg_org_touch();
DROP FUNCTION IF EXISTS gen_org_code();
`;

export class CreateOrganisations1764230100000 implements MigrationInterface {
  name = "CreateOrganisations1764230100000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(UP);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(DOWN);
  }
}
