-- Runs once, as the administrator, when the compose database is first created.
-- See docs/database.md for the same steps on a managed database.
\set ON_ERROR_STOP on
-- A failed statement is normally logged in full, with the password in it.
SET log_min_error_statement = panic;
\set migrate `cat /run/secrets/migrate_password`
\set runtime `cat /run/secrets/runtime_password`
CREATE ROLE gravity_migrate LOGIN PASSWORD :'migrate';
CREATE ROLE gravity_runtime LOGIN PASSWORD :'runtime';
REVOKE ALL ON DATABASE :"DBNAME" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"DBNAME" TO gravity_migrate, gravity_runtime;
GRANT CREATE ON DATABASE :"DBNAME" TO gravity_migrate;
