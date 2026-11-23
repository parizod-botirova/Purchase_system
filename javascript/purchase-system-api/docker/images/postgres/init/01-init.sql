-- Runs once, on the first start of an empty Postgres volume.
-- The database itself is created by POSTGRES_DB; this adds the extensions we rely on.
CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS btree_gist; -- EXCLUDE constraints (user_delegations)
