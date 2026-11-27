-- 013_plan_item_decisions: FEAT-05 addition (developer decision 2026-11-23, AGENTS.md Part B §1a).
-- A quarterly plan item whose quarter has ended without a purchase is "overdue" (derived, never
-- stored). XT proposes what to do with it and the General Director (BD) decides:
--   continue → the item may still be started late (plan_items.late_allowed = true)
--   move     → the item moves to a later quarter of the same year (plan_items.quarter changes)
--   cancel   → the item is cancelled (plan_items.status = 'cancelled'); its amount leaves the
--              position's planned amount, so budgets and plan totals drop with it.
-- Every proposal and decision is kept here as history.

ALTER TABLE plan_items
  ADD COLUMN status       text    NOT NULL DEFAULT 'open',
  ADD COLUMN late_allowed boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT ck_plan_items_status CHECK (status IN ('open', 'cancelled'));

CREATE TABLE plan_item_decisions (
  id                uuid        NOT NULL DEFAULT gen_random_uuid(),
  plan_item_id      uuid        NOT NULL,
  kind              text        NOT NULL,
  from_quarter      smallint    NOT NULL,
  target_quarter    smallint,
  amount_minor      bigint      NOT NULL,
  status            text        NOT NULL DEFAULT 'proposed',
  proposal_comment  text        NOT NULL,
  proposed_by       uuid        NOT NULL,
  proposed_at       timestamptz NOT NULL DEFAULT now(),
  decision_comment  text,
  decided_by        uuid,
  decided_at        timestamptz,
  CONSTRAINT pk_plan_item_decisions PRIMARY KEY (id),
  CONSTRAINT fk_plan_item_decisions_plan_item_id FOREIGN KEY (plan_item_id) REFERENCES plan_items (id),
  CONSTRAINT fk_plan_item_decisions_proposed_by FOREIGN KEY (proposed_by) REFERENCES users (id),
  CONSTRAINT fk_plan_item_decisions_decided_by FOREIGN KEY (decided_by) REFERENCES users (id),
  CONSTRAINT ck_plan_item_decisions_kind CHECK (kind IN ('continue', 'move', 'cancel')),
  CONSTRAINT ck_plan_item_decisions_status CHECK (status IN ('proposed', 'approved', 'rejected')),
  CONSTRAINT ck_plan_item_decisions_from_quarter CHECK (from_quarter BETWEEN 1 AND 4),
  CONSTRAINT ck_plan_item_decisions_target_quarter CHECK (
    (kind = 'move' AND target_quarter BETWEEN 1 AND 4) OR (kind <> 'move' AND target_quarter IS NULL)),
  CONSTRAINT ck_plan_item_decisions_amount CHECK (amount_minor >= 0)
);
-- At most one open proposal per item.
CREATE UNIQUE INDEX uq_plan_item_decisions_open ON plan_item_decisions (plan_item_id)
  WHERE status = 'proposed';
CREATE INDEX ix_plan_item_decisions_plan_item_id ON plan_item_decisions (plan_item_id);

-- New notification kinds: a proposal waits for BD; a decision is reported back to XT.
ALTER TABLE notifications DROP CONSTRAINT ck_notifications_kind;
ALTER TABLE notifications ADD CONSTRAINT ck_notifications_kind CHECK (kind IN (
  'step_assigned', 'purchase_returned', 'issue_raised', 'issue_answered',
  'deadline_soon', 'deadline_passed', 'plan_decision_proposed', 'plan_decision_made',
  'plan_items_overdue'
));
ALTER TABLE notification_preferences DROP CONSTRAINT ck_notification_preferences_kind;
ALTER TABLE notification_preferences ADD CONSTRAINT ck_notification_preferences_kind CHECK (kind IN (
  'step_assigned', 'purchase_returned', 'issue_raised', 'issue_answered',
  'deadline_soon', 'deadline_passed', 'plan_decision_proposed', 'plan_decision_made',
  'plan_items_overdue'
));
