import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateUsers1764230000000 implements MigrationInterface {
  name = "CreateUsers1764230000000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);
    await q.query(`CREATE EXTENSION IF NOT EXISTS citext`);
    await q.query(`
      CREATE OR REPLACE FUNCTION trg_touch() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN NEW.updated_at := now(); NEW.version := OLD.version + 1; RETURN NEW; END $$;
    `);

    await q.query(`
      CREATE TABLE "users" (
        "id"             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
        "keycloak_sub"   uuid        NOT NULL,
        "email"          citext      NOT NULL,
        "email_verified" boolean     NOT NULL DEFAULT false,
        "first_name"     text        NULL,
        "last_name"      text        NULL,
        "locale"         text        NOT NULL DEFAULT 'en',
        "timezone"       text        NOT NULL DEFAULT 'Asia/Dubai',
        "status"         text        NOT NULL DEFAULT 'active',
        "last_login_at"  timestamptz NULL,
        "disabled_at"    timestamptz NULL,
        "deleted_at"     timestamptz NULL,
        "version"        int         NOT NULL DEFAULT 1,
        "created_at"     timestamptz NOT NULL DEFAULT now(),
        "updated_at"     timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_users_keycloak_sub" UNIQUE ("keycloak_sub"),
        CONSTRAINT "CK_users_email"      CHECK ("email" ~ '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' AND length("email") <= 254),
        CONSTRAINT "CK_users_first_name" CHECK ("first_name" IS NULL OR length(btrim("first_name")) BETWEEN 1 AND 80),
        CONSTRAINT "CK_users_last_name"  CHECK ("last_name"  IS NULL OR length(btrim("last_name"))  BETWEEN 1 AND 80),
        CONSTRAINT "CK_users_locale"     CHECK ("locale" IN ('en','ar')),
        CONSTRAINT "CK_users_status"     CHECK ("status" IN ('active','disabled','deleted')),
        CONSTRAINT "CK_users_disabled"   CHECK (("status" = 'disabled') = ("disabled_at" IS NOT NULL)),
        CONSTRAINT "CK_users_deleted"    CHECK (("status" = 'deleted')  = ("deleted_at"  IS NOT NULL))
      )
    `);
    // email unique only for non-deleted users
    await q.query(`CREATE UNIQUE INDEX "UQ_users_email_live" ON "users" ("email") WHERE "status" <> 'deleted'`);
    await q.query(`CREATE TRIGGER "users_touch" BEFORE UPDATE ON "users" FOR EACH ROW EXECUTE FUNCTION trg_touch()`);
    await q.query(`GRANT SELECT, INSERT, UPDATE ON "users" TO docflow_app`);
    await q.query(`REVOKE DELETE ON "users" FROM docflow_app`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS "users"`);
  }
}
