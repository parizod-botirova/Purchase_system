-- 010_reporting: module 09 — read-only dashboard, department charts and Excel export.
-- One real table (report_exports); the figures come from three SQL VIEWS over FEAT-05..08
-- data (Part B §5a committed/spent, §5c dashboard). Ported 1:1 to Alembic 010_reporting;
-- the view SQL here is the source of truth (Part D §10). Reporting writes no business data.

-- Export log: one row per generated Excel, pointing at the stored file.
CREATE TABLE report_exports (
  id            uuid        NOT NULL DEFAULT gen_random_uuid(),
  report_code   text        NOT NULL,
  filters       jsonb       NOT NULL DEFAULT '{}',
  file_id       uuid        NOT NULL,
  requested_by  uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_report_exports PRIMARY KEY (id),
  CONSTRAINT fk_report_exports_file_id FOREIGN KEY (file_id) REFERENCES files (id),
  CONSTRAINT fk_report_exports_requested_by FOREIGN KEY (requested_by) REFERENCES users (id),
  CONSTRAINT ck_report_exports_code CHECK (report_code ~ '^[a-z][a-z0-9_]*$')
);
CREATE INDEX ix_report_exports_requested_by ON report_exports (requested_by, created_at DESC);

-- Dashboard scalar KPIs (Part B §5c), one row. "This month" = current Asia/Tashkent month.
CREATE VIEW dashboard_kpis_v AS
SELECT
  (SELECT count(*) FROM issues WHERE status IN ('new', 'in_progress')) AS open_issues,
  (SELECT count(*) FROM issues
     WHERE status IN ('new', 'in_progress')
       AND response_due_on < (now() AT TIME ZONE 'Asia/Tashkent')::date) AS issues_past_due,
  (SELECT count(DISTINCT purchase_id) FROM deadline_pauses WHERE resumed_at IS NULL) AS purchases_paused,
  (SELECT COALESCE(sum(working_days), 0) FROM deadline_pauses WHERE working_days IS NOT NULL) AS total_paused_working_days,
  (SELECT count(*) FROM issues
     WHERE resolved = true
       AND closed_at AT TIME ZONE 'Asia/Tashkent' >= date_trunc('month', (now() AT TIME ZONE 'Asia/Tashkent'))) AS issues_solved_this_month,
  (SELECT COALESCE(round(avg(working_days)::numeric, 1), 0) FROM deadline_pauses
     WHERE working_days IS NOT NULL
       AND resumed_at AT TIME ZONE 'Asia/Tashkent' >= date_trunc('month', (now() AT TIME ZONE 'Asia/Tashkent'))) AS avg_answer_working_days;

-- One row per purchase, with the derived overdue flag (Asia/Tashkent today).
CREATE VIEW purchase_overview_v AS
SELECT
  p.id,
  p.number,
  p.department_id,
  p.method,
  p.status,
  p.current_stage_no,
  p.overall_due_on,
  (p.status = 'active'
     AND p.overall_due_on IS NOT NULL
     AND p.overall_due_on < (now() AT TIME ZONE 'Asia/Tashkent')::date) AS overdue
FROM purchases p;

-- Per department + plan year: planned (Σ approved positions), cap, committed, spent (Part B §5a).
CREATE VIEW department_spend_v AS
SELECT
  d.id                               AS department_id,
  d.slug,
  d.name_uz,
  d.name_ru,
  d.name_en,
  py.year,
  COALESCE(pl.planned, 0)            AS planned_amount_minor,
  cap.cap_amount_minor,
  cap.budget_code,
  COALESCE(com.committed, 0)         AS committed_amount_minor,
  COALESCE(sp.spent, 0)              AS spent_amount_minor
FROM departments d
CROSS JOIN plan_years py
LEFT JOIN (
  SELECT department_id, plan_year_id, sum(estimated_amount_minor) AS planned
  FROM plan_positions WHERE status = 'approved'
  GROUP BY department_id, plan_year_id
) pl ON pl.department_id = d.id AND pl.plan_year_id = py.id
LEFT JOIN department_budget_caps cap ON cap.department_id = d.id AND cap.year = py.year
LEFT JOIN (
  SELECT p.department_id, pyr.year,
         sum(COALESCE(pc.contract_price_minor, pa.max_price_minor)) AS committed
  FROM purchases p
  JOIN purchase_allocations pa ON pa.purchase_id = p.id AND pa.approved_at IS NOT NULL
  JOIN plan_items pi ON pi.id = p.plan_item_id
  JOIN plan_positions pp ON pp.id = pi.plan_position_id
  JOIN plan_years pyr ON pyr.id = pp.plan_year_id
  LEFT JOIN purchase_contracts pc ON pc.purchase_id = p.id
  WHERE p.status <> 'stopped'
  GROUP BY p.department_id, pyr.year
) com ON com.department_id = d.id AND com.year = py.year
LEFT JOIN (
  SELECT p.department_id, pyr.year, sum(pc.contract_price_minor) AS spent
  FROM purchases p
  JOIN purchase_stages ps ON ps.purchase_id = p.id AND ps.stage_no = 6 AND ps.status = 'done'
  JOIN purchase_contracts pc ON pc.purchase_id = p.id AND pc.contract_price_minor IS NOT NULL
  JOIN plan_items pi ON pi.id = p.plan_item_id
  JOIN plan_positions pp ON pp.id = pi.plan_position_id
  JOIN plan_years pyr ON pyr.id = pp.plan_year_id
  GROUP BY p.department_id, pyr.year
) sp ON sp.department_id = d.id AND sp.year = py.year
WHERE d.is_active;
