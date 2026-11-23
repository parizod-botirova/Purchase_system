-- 009_issue: FEAT-08 issues, messages, attachments, and deadline pauses.
-- Ported 1:1 to Alembic 009_issue in the FastAPI twin. An open issue pauses the
-- deadline clock (Part B §4); messages are insert-only (problem/solution/feedback).

CREATE TABLE issues (
  id               uuid        NOT NULL DEFAULT gen_random_uuid(),
  number           text        NOT NULL,
  purchase_id      uuid        NOT NULL,
  stage_no         smallint    NOT NULL,
  trade_attempt    smallint    NOT NULL DEFAULT 1,
  type             text        NOT NULL,
  status           text        NOT NULL DEFAULT 'new',
  raised_by        uuid,
  raised_at        timestamptz NOT NULL DEFAULT now(),
  response_due_on  date        NOT NULL,
  picked_by        uuid,
  picked_at        timestamptz,
  answered_at      timestamptz,
  closed_at        timestamptz,
  resolved         boolean,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_issues PRIMARY KEY (id),
  CONSTRAINT uq_issues_number UNIQUE (number),
  CONSTRAINT fk_issues_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT fk_issues_raised_by FOREIGN KEY (raised_by) REFERENCES users (id),
  CONSTRAINT fk_issues_picked_by FOREIGN KEY (picked_by) REFERENCES users (id),
  CONSTRAINT ck_issues_type CHECK (type IN ('price', 'document', 'deadline', 'other')),
  CONSTRAINT ck_issues_status CHECK (status IN ('new', 'in_progress', 'answered', 'closed')),
  CONSTRAINT ck_issues_stage_no CHECK (stage_no BETWEEN 1 AND 10),
  CONSTRAINT ck_issues_trade_attempt CHECK (trade_attempt >= 1)
);
CREATE INDEX ix_issues_purchase_id ON issues (purchase_id, created_at DESC);
CREATE INDEX ix_issues_status ON issues (status);
CREATE INDEX ix_issues_raised_by ON issues (raised_by);

CREATE TABLE issue_messages (
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  issue_id    uuid        NOT NULL,
  kind        text        NOT NULL,
  body        text        NOT NULL,
  resolved    boolean,
  author_id   uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_issue_messages PRIMARY KEY (id),
  CONSTRAINT fk_issue_messages_issue_id FOREIGN KEY (issue_id) REFERENCES issues (id),
  CONSTRAINT fk_issue_messages_author_id FOREIGN KEY (author_id) REFERENCES users (id),
  CONSTRAINT ck_issue_messages_kind CHECK (kind IN ('problem', 'solution', 'feedback', 'comment'))
);
CREATE INDEX ix_issue_messages_issue_id ON issue_messages (issue_id, created_at);

CREATE TABLE issue_attachments (
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  issue_id    uuid        NOT NULL,
  message_id  uuid,
  file_id     uuid        NOT NULL,
  uploaded_by uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_issue_attachments PRIMARY KEY (id),
  CONSTRAINT fk_issue_attachments_issue_id FOREIGN KEY (issue_id) REFERENCES issues (id),
  CONSTRAINT fk_issue_attachments_message_id FOREIGN KEY (message_id) REFERENCES issue_messages (id),
  CONSTRAINT fk_issue_attachments_file_id FOREIGN KEY (file_id) REFERENCES files (id)
);
CREATE INDEX ix_issue_attachments_issue_id ON issue_attachments (issue_id);

-- A pause runs from paused_from (issue raised) to resumed_at (answered). working_days is
-- counted on resume and advances the stage + overall purchase deadline.
CREATE TABLE deadline_pauses (
  id           uuid        NOT NULL DEFAULT gen_random_uuid(),
  purchase_id  uuid        NOT NULL,
  issue_id     uuid        NOT NULL,
  stage_no     smallint    NOT NULL,
  paused_from  timestamptz NOT NULL DEFAULT now(),
  resumed_at   timestamptz,
  working_days integer,
  CONSTRAINT pk_deadline_pauses PRIMARY KEY (id),
  CONSTRAINT fk_deadline_pauses_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT fk_deadline_pauses_issue_id FOREIGN KEY (issue_id) REFERENCES issues (id),
  CONSTRAINT ck_deadline_pauses_working_days CHECK (working_days IS NULL OR working_days >= 0)
);
CREATE INDEX ix_deadline_pauses_purchase_id ON deadline_pauses (purchase_id);
CREATE INDEX ix_deadline_pauses_open ON deadline_pauses (purchase_id) WHERE resumed_at IS NULL;

-- FEAT-07 backward link: a purchase comment may belong to an issue (Part C).
ALTER TABLE purchase_comments ADD COLUMN issue_id uuid;
ALTER TABLE purchase_comments ADD CONSTRAINT fk_purchase_comments_issue_id FOREIGN KEY (issue_id) REFERENCES issues (id);
