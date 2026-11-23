-- 006_planning: module 05 tables (AGENTS.md Part B §1/§3/§5a/§6, Part D §7/§11).
-- Ported 1:1 to Alembic 006_planning in the FastAPI twin; constraint names are explicit
-- so `pg_dump --schema-only` of both databases matches. Money is integer tiyin (Part A §2).
-- The annual plan: a year collects department positions with a quarterly split; the CEO
-- approves the year (and late positions), which freezes the numbers (FEAT-06 derives budgets).

-- Measurement units catalog (linked to the MXIK classifier, Part A §4); read by planners/FEAT-07.
CREATE TABLE units (
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  code        text        NOT NULL,
  name_uz     text        NOT NULL,
  name_ru     text,
  name_en     text,
  mxik        text,
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_units PRIMARY KEY (id),
  CONSTRAINT uq_units_code UNIQUE (code),
  CONSTRAINT ck_units_code CHECK (code ~ '^[a-z][a-z0-9_]*$')
);

-- Plan year: exactly one row per calendar year; collecting -> approved -> closed.
CREATE TABLE plan_years (
  id           uuid        NOT NULL DEFAULT gen_random_uuid(),
  year         integer     NOT NULL,
  status       text        NOT NULL DEFAULT 'collecting',
  approved_by  uuid,
  approved_at  timestamptz,
  closed_at    timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_plan_years PRIMARY KEY (id),
  CONSTRAINT uq_plan_years_year UNIQUE (year),
  CONSTRAINT ck_plan_years_year CHECK (year >= 2000 AND year <= 2100),
  CONSTRAINT ck_plan_years_status CHECK (status IN ('collecting', 'approved', 'closed')),
  CONSTRAINT fk_plan_years_approved_by FOREIGN KEY (approved_by) REFERENCES users (id)
);

-- Plan position: one planned subject for a department in a year; draft -> approved | cancelled.
CREATE TABLE plan_positions (
  id                      uuid        NOT NULL DEFAULT gen_random_uuid(),
  number                  text        NOT NULL,
  plan_year_id            uuid        NOT NULL,
  department_id           uuid        NOT NULL,
  name_uz                 text        NOT NULL,
  name_ru                 text,
  name_en                 text,
  estimated_amount_minor  bigint      NOT NULL,
  status                  text        NOT NULL DEFAULT 'draft',
  added_after_approval    boolean     NOT NULL DEFAULT false,
  cancel_reason           text,
  created_by              uuid,
  approved_by             uuid,
  approved_at             timestamptz,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_plan_positions PRIMARY KEY (id),
  CONSTRAINT uq_plan_positions_number UNIQUE (number),
  CONSTRAINT ck_plan_positions_status CHECK (status IN ('draft', 'approved', 'cancelled')),
  CONSTRAINT ck_plan_positions_amount CHECK (estimated_amount_minor >= 0),
  CONSTRAINT fk_plan_positions_plan_year_id FOREIGN KEY (plan_year_id) REFERENCES plan_years (id),
  CONSTRAINT fk_plan_positions_department_id FOREIGN KEY (department_id) REFERENCES departments (id),
  CONSTRAINT fk_plan_positions_created_by FOREIGN KEY (created_by) REFERENCES users (id),
  CONSTRAINT fk_plan_positions_approved_by FOREIGN KEY (approved_by) REFERENCES users (id)
);
CREATE INDEX ix_plan_positions_plan_year_id ON plan_positions (plan_year_id);
CREATE INDEX ix_plan_positions_department_id ON plan_positions (department_id);

-- Quarterly item: the planned amount for one quarter of a position; the four sum to the position.
CREATE TABLE plan_items (
  id                    uuid        NOT NULL DEFAULT gen_random_uuid(),
  number                text        NOT NULL,
  plan_position_id      uuid        NOT NULL,
  quarter               smallint    NOT NULL,
  planned_amount_minor  bigint      NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_plan_items PRIMARY KEY (id),
  CONSTRAINT uq_plan_items_number UNIQUE (number),
  CONSTRAINT uq_plan_items_position_quarter UNIQUE (plan_position_id, quarter),
  CONSTRAINT ck_plan_items_quarter CHECK (quarter BETWEEN 1 AND 4),
  CONSTRAINT ck_plan_items_amount CHECK (planned_amount_minor >= 0),
  CONSTRAINT fk_plan_items_plan_position_id FOREIGN KEY (plan_position_id) REFERENCES plan_positions (id)
);
CREATE INDEX ix_plan_items_plan_position_id ON plan_items (plan_position_id);
