-- DEV ONLY. A separate database for the API's database tests (TEST_DATABASE_URL), same roles and rights as docflow.
-- Runs once on first start of api-db. For an existing api-db, run it by hand:
--   docker exec -i docflow-keycloak-api-db-1 psql -U postgres < infra/postgres/init/02-test-db.sql
-- then apply the migrations to it (see apps/api/README or CORE-GUIDE.md, "Database tests").
CREATE DATABASE docflow_test OWNER docflow_owner;
REVOKE ALL ON DATABASE docflow_test FROM PUBLIC;
GRANT CONNECT ON DATABASE docflow_test TO docflow_app;

\connect docflow_test
ALTER SCHEMA public OWNER TO docflow_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO docflow_app;

ALTER DEFAULT PRIVILEGES FOR ROLE docflow_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO docflow_app;
ALTER DEFAULT PRIVILEGES FOR ROLE docflow_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO docflow_app;
