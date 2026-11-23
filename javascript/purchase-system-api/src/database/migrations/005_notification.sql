-- 005_notification: FEAT-04 in-app notifications. The notify fan-out inserts one row per
-- recipient; the read API is own-scoped. No seed (demo rows come from demo purchases).
-- entity_type/entity_id point at purchases/issues WITHOUT a foreign key (Part C: later
-- modules are referenced by type + id). Ported 1:1 to Alembic 005_notification.

CREATE TABLE notifications (
  id           uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL,
  kind         text        NOT NULL,
  entity_type  text,
  entity_id    uuid,
  params       jsonb       NOT NULL DEFAULT '{}',
  is_read      boolean     NOT NULL DEFAULT false,
  read_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_notifications PRIMARY KEY (id),
  CONSTRAINT fk_notifications_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT ck_notifications_kind CHECK (kind IN (
    'step_assigned', 'purchase_returned', 'issue_raised', 'issue_answered',
    'deadline_soon', 'deadline_passed'
  ))
);
CREATE INDEX ix_notifications_user_unread ON notifications (user_id, is_read, created_at DESC);
