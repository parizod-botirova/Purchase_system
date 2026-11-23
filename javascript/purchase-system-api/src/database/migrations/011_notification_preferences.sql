-- 011_notification_preferences: FEAT-04 addition. Per-user, per-kind in-app notification
-- preferences (self-service). Absence of a row means enabled; a row with in_app = false silences
-- that kind for that user, and the notify() fan-out skips such recipients. Ported 1:1 to Alembic
-- 011_notification_preferences.

CREATE TABLE notification_preferences (
  user_id    uuid        NOT NULL,
  kind       text        NOT NULL,
  in_app     boolean     NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_notification_preferences PRIMARY KEY (user_id, kind),
  CONSTRAINT fk_notification_preferences_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT ck_notification_preferences_kind CHECK (kind IN ('step_assigned', 'purchase_returned', 'issue_raised', 'issue_answered', 'deadline_soon', 'deadline_passed'))
);
