-- 001_core: module 00 tables (AGENTS.md Part D §7, §11).
-- Ported 1:1 to Alembic 001_core in the FastAPI twin; constraint names are explicit
-- so `pg_dump --schema-only` of both databases matches.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE sequences (
  prefix      text    NOT NULL,
  year        integer NOT NULL,
  last_value  integer NOT NULL,
  CONSTRAINT pk_sequences PRIMARY KEY (prefix, year),
  CONSTRAINT ck_sequences_prefix CHECK (prefix ~ '^[A-Z]{2}$'),
  CONSTRAINT ck_sequences_year CHECK (year >= 0),
  CONSTRAINT ck_sequences_last_value CHECK (last_value >= 0)
);

CREATE TABLE files (
  id           uuid        NOT NULL DEFAULT gen_random_uuid(),
  storage_key  text        NOT NULL,
  file_name    text        NOT NULL,
  mime_type    text        NOT NULL,
  size_bytes   bigint      NOT NULL,
  sha256       char(64)    NOT NULL,
  uploaded_by  uuid,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_files PRIMARY KEY (id),
  CONSTRAINT uq_files_storage_key UNIQUE (storage_key),
  CONSTRAINT ck_files_size_bytes CHECK (size_bytes >= 0)
);

CREATE TABLE settings (
  code        text        NOT NULL,
  value       jsonb       NOT NULL,
  updated_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_settings PRIMARY KEY (code),
  CONSTRAINT ck_settings_code CHECK (code ~ '^[a-z][a-z0-9_]*$')
);

CREATE TABLE domain_events (
  id            uuid        NOT NULL DEFAULT gen_random_uuid(),
  aggregate     text        NOT NULL,
  event_name    text        NOT NULL,
  payload       jsonb       NOT NULL,
  published_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_domain_events PRIMARY KEY (id)
);
CREATE INDEX ix_domain_events_pending ON domain_events (created_at) WHERE published_at IS NULL;

CREATE TABLE processed_events (
  event_id      uuid        NOT NULL,
  consumer      text        NOT NULL,
  processed_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_processed_events PRIMARY KEY (event_id, consumer)
);
