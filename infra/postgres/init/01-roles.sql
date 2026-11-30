-- DEV ONLY. Runs once, on first start of api-db.
-- docflow_owner owns the schema and runs migrations; docflow_app is what the API connects as (no DDL).
CREATE ROLE docflow_owner LOGIN PASSWORD 'docflow_owner';
CREATE ROLE docflow_app   LOGIN PASSWORD 'docflow_app';

ALTER DATABASE docflow OWNER TO docflow_owner;
REVOKE ALL ON DATABASE docflow FROM PUBLIC;
GRANT CONNECT ON DATABASE docflow TO docflow_app;

\connect docflow
ALTER SCHEMA public OWNER TO docflow_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO docflow_app;

-- Tables and sequences created later by docflow_owner (migrations) are usable by docflow_app.
ALTER DEFAULT PRIVILEGES FOR ROLE docflow_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO docflow_app;
ALTER DEFAULT PRIVILEGES FOR ROLE docflow_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO docflow_app;
