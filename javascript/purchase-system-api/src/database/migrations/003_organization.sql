-- 003_organization: module 02 tables (AGENTS.md Part B §7, Part D §7/§11).
-- Ported 1:1 to Alembic 003_organization in the FastAPI twin; constraint names are explicit
-- so `pg_dump --schema-only` of both databases matches. This migration also completes the
-- FEAT-01 backward link: it gives the seeded admin a position, then makes users.position_id
-- NOT NULL and adds its foreign key.

-- Single company (Part B §7): exactly one row, enforced by a constant-key unique + check.
CREATE TABLE organization (
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  singleton   boolean     NOT NULL DEFAULT true,
  name_uz     text        NOT NULL,
  name_ru     text,
  name_en     text,
  legal_name  text,
  stir        text,
  address     text,
  updated_by  uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_organization PRIMARY KEY (id),
  CONSTRAINT uq_organization_singleton UNIQUE (singleton),
  CONSTRAINT ck_organization_singleton CHECK (singleton = true),
  CONSTRAINT ck_organization_stir CHECK (stir IS NULL OR stir ~ '^[0-9]{9}$'),
  CONSTRAINT fk_organization_updated_by FOREIGN KEY (updated_by) REFERENCES users (id)
);

-- Departments: unique Latin slug (Part D §7).
CREATE TABLE departments (
  id              uuid        NOT NULL DEFAULT gen_random_uuid(),
  slug            text        NOT NULL,
  name_uz         text        NOT NULL,
  name_ru         text,
  name_en         text,
  description_uz  text,
  description_ru  text,
  description_en  text,
  is_active       boolean     NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_departments PRIMARY KEY (id),
  CONSTRAINT uq_departments_slug UNIQUE (slug),
  CONSTRAINT ck_departments_slug CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

-- Shared list of position types (head, deputy_head, …); code is a stable machine key.
CREATE TABLE position_types (
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  code        text        NOT NULL,
  name_uz     text        NOT NULL,
  name_ru     text,
  name_en     text,
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_position_types PRIMARY KEY (id),
  CONSTRAINT uq_position_types_code UNIQUE (code),
  CONSTRAINT ck_position_types_code CHECK (code ~ '^[a-z][a-z0-9_]*$')
);

-- Positions: a seat in a department. At most one active head per department.
CREATE TABLE positions (
  id                uuid        NOT NULL DEFAULT gen_random_uuid(),
  department_id     uuid        NOT NULL,
  position_type_id  uuid        NOT NULL,
  name_uz           text        NOT NULL,
  name_ru           text,
  name_en           text,
  is_head           boolean     NOT NULL DEFAULT false,
  is_active         boolean     NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_positions PRIMARY KEY (id),
  CONSTRAINT fk_positions_department_id FOREIGN KEY (department_id) REFERENCES departments (id),
  CONSTRAINT fk_positions_position_type_id FOREIGN KEY (position_type_id) REFERENCES position_types (id)
);
CREATE INDEX ix_positions_department_id ON positions (department_id);
CREATE UNIQUE INDEX uq_positions_one_head ON positions (department_id) WHERE is_head AND is_active;

-- Work calendar exceptions: a day that differs from the plain weekday rule.
CREATE TABLE work_calendar_days (
  day_date    date        NOT NULL,
  kind        text        NOT NULL,
  name_uz     text,
  name_ru     text,
  name_en     text,
  updated_by  uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_work_calendar_days PRIMARY KEY (day_date),
  CONSTRAINT ck_work_calendar_days_kind CHECK (kind IN ('holiday', 'day_off', 'working_day')),
  CONSTRAINT fk_work_calendar_days_updated_by FOREIGN KEY (updated_by) REFERENCES users (id)
);
CREATE INDEX ix_work_calendar_days_year ON work_calendar_days (day_date);

-- Complete the FEAT-01 backward link (users.position_id was created nullable, no FK).
-- Bootstrap the minimum so the seeded admin has a position, then make the column required.
INSERT INTO position_types (code, name_uz, name_ru, name_en)
  VALUES ('head', 'Rahbar', 'Руководитель', 'Head');
INSERT INTO departments (slug, name_uz, name_ru, name_en)
  VALUES ('administratsiya', 'Administratsiya', 'Администрация', 'Administration');
INSERT INTO positions (department_id, position_type_id, name_uz, name_ru, name_en, is_head)
  SELECT d.id, pt.id, 'Administrator', 'Администратор', 'Administrator', true
    FROM departments d, position_types pt
   WHERE d.slug = 'administratsiya' AND pt.code = 'head';
UPDATE users
   SET position_id = (
     SELECT p.id FROM positions p
       JOIN departments d ON d.id = p.department_id
      WHERE d.slug = 'administratsiya' AND p.is_head
      LIMIT 1)
 WHERE number = 'AD-00001';

ALTER TABLE users ADD CONSTRAINT fk_users_position_id FOREIGN KEY (position_id) REFERENCES positions (id);
ALTER TABLE users ALTER COLUMN position_id SET NOT NULL;
