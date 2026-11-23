-- 007_budget: module 06 — the optional department cap + budget code per year (AGENTS.md
-- Part B §5a). Ported 1:1 to Alembic 007_budget in the FastAPI twin; constraint names are
-- explicit so `pg_dump --schema-only` of both databases matches. Money is integer tiyin.
-- The ALLOCATED budget is derived at query time from approved plan_positions (FEAT-05) and is
-- never stored here; this table holds only the optional cap and the budget code.

CREATE TABLE department_budget_caps (
  id                uuid        NOT NULL DEFAULT gen_random_uuid(),
  department_id     uuid        NOT NULL,
  year              integer     NOT NULL,
  cap_amount_minor  bigint,
  budget_code       text,
  set_by            uuid,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_department_budget_caps PRIMARY KEY (id),
  CONSTRAINT uq_department_budget_caps_department_year UNIQUE (department_id, year),
  CONSTRAINT ck_department_budget_caps_year CHECK (year >= 2000 AND year <= 2100),
  CONSTRAINT ck_department_budget_caps_cap CHECK (cap_amount_minor IS NULL OR cap_amount_minor >= 0),
  CONSTRAINT fk_department_budget_caps_department_id FOREIGN KEY (department_id) REFERENCES departments (id),
  CONSTRAINT fk_department_budget_caps_set_by FOREIGN KEY (set_by) REFERENCES users (id)
);
