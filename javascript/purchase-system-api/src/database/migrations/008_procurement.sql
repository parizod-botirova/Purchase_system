-- 008_procurement: module 07 — purchases run through the 10 role-owned stages.
-- Stages, checkpoints, required documents and deadline norms are SEED DATA
-- (stage_definitions / checkpoint_definitions / stage_required_documents / stage_deadlines);
-- code checks a stage/checkpoint by code, never a hardcoded number. Part B §1/§3/§6/§11.

-- The 10 stages (seed).
CREATE TABLE stage_definitions (
  stage_no  smallint NOT NULL,
  code      text     NOT NULL,
  name_uz   text     NOT NULL,
  name_ru   text,
  name_en   text,
  day_kind  text     NOT NULL DEFAULT 'working_days',
  CONSTRAINT pk_stage_definitions PRIMARY KEY (stage_no),
  CONSTRAINT uq_stage_definitions_code CHECK (code ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT uq_stage_definitions_code_unique UNIQUE (code),
  CONSTRAINT ck_stage_definitions_no CHECK (stage_no BETWEEN 1 AND 10),
  CONSTRAINT ck_stage_definitions_day_kind CHECK (day_kind IN ('working_days', 'calendar_days'))
);

-- The checkpoints of each stage (seed).
CREATE TABLE checkpoint_definitions (
  code        text     NOT NULL,
  stage_no    smallint NOT NULL,
  name_uz     text     NOT NULL,
  name_ru     text,
  name_en     text,
  sort_order  smallint NOT NULL DEFAULT 0,
  CONSTRAINT pk_checkpoint_definitions PRIMARY KEY (code),
  CONSTRAINT ck_checkpoint_definitions_code CHECK (code ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT fk_checkpoint_definitions_stage_no FOREIGN KEY (stage_no) REFERENCES stage_definitions (stage_no)
);
CREATE INDEX ix_checkpoint_definitions_stage_no ON checkpoint_definitions (stage_no, sort_order);

-- The documents a stage requires (seed).
CREATE TABLE stage_required_documents (
  id             uuid     NOT NULL DEFAULT gen_random_uuid(),
  stage_no       smallint NOT NULL,
  document_kind  text     NOT NULL,
  name_uz        text     NOT NULL,
  name_ru        text,
  name_en        text,
  CONSTRAINT pk_stage_required_documents PRIMARY KEY (id),
  CONSTRAINT uq_stage_required_documents UNIQUE (stage_no, document_kind),
  CONSTRAINT fk_stage_required_documents_stage_no FOREIGN KEY (stage_no) REFERENCES stage_definitions (stage_no)
);

-- The working-day norm per stage (admin-editable).
CREATE TABLE stage_deadlines (
  stage_no    smallint    NOT NULL,
  norm_days   smallint    NOT NULL,
  updated_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_stage_deadlines PRIMARY KEY (stage_no),
  CONSTRAINT fk_stage_deadlines_stage_no FOREIGN KEY (stage_no) REFERENCES stage_definitions (stage_no),
  CONSTRAINT ck_stage_deadlines_norm_days CHECK (norm_days >= 0)
);

-- The purchase header.
CREATE TABLE purchases (
  id                uuid        NOT NULL DEFAULT gen_random_uuid(),
  number            text        NOT NULL,
  plan_item_id      uuid        NOT NULL,
  department_id     uuid        NOT NULL,
  method            text        NOT NULL,
  status            text        NOT NULL DEFAULT 'active',
  current_stage_no  smallint    NOT NULL DEFAULT 2,
  trade_attempt     smallint    NOT NULL DEFAULT 1,
  version           integer     NOT NULL DEFAULT 1,
  overall_due_on    date,
  started_by        uuid,
  started_at        timestamptz NOT NULL DEFAULT now(),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_purchases PRIMARY KEY (id),
  CONSTRAINT uq_purchases_number UNIQUE (number),
  CONSTRAINT fk_purchases_plan_item_id FOREIGN KEY (plan_item_id) REFERENCES plan_items (id),
  CONSTRAINT fk_purchases_department_id FOREIGN KEY (department_id) REFERENCES departments (id),
  CONSTRAINT fk_purchases_started_by FOREIGN KEY (started_by) REFERENCES users (id),
  CONSTRAINT ck_purchases_method CHECK (method IN ('e_shop', 'auction')),
  CONSTRAINT ck_purchases_status CHECK (status IN ('active', 'returned', 'stopped', 'completed')),
  CONSTRAINT ck_purchases_stage_no CHECK (current_stage_no BETWEEN 1 AND 10),
  CONSTRAINT ck_purchases_trade_attempt CHECK (trade_attempt >= 1),
  CONSTRAINT ck_purchases_version CHECK (version >= 1)
);
-- A plan item holds at most one non-stopped purchase.
CREATE UNIQUE INDEX uq_purchases_plan_item_active ON purchases (plan_item_id) WHERE status <> 'stopped';
CREATE INDEX ix_purchases_status ON purchases (status);
CREATE INDEX ix_purchases_department_id ON purchases (department_id);

-- One row per stage of a purchase.
CREATE TABLE purchase_stages (
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  purchase_id uuid        NOT NULL,
  stage_no    smallint    NOT NULL,
  status      text        NOT NULL DEFAULT 'pending',
  due_on      date,
  started_at  timestamptz,
  done_at     timestamptz,
  CONSTRAINT pk_purchase_stages PRIMARY KEY (id),
  CONSTRAINT uq_purchase_stages UNIQUE (purchase_id, stage_no),
  CONSTRAINT fk_purchase_stages_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT fk_purchase_stages_stage_no FOREIGN KEY (stage_no) REFERENCES stage_definitions (stage_no),
  CONSTRAINT ck_purchase_stages_status CHECK (status IN ('pending', 'current', 'done'))
);

-- Ticked checkpoints; a revoked tick is kept with revoked_at, never deleted.
CREATE TABLE purchase_checkpoints (
  id               uuid        NOT NULL DEFAULT gen_random_uuid(),
  purchase_id      uuid        NOT NULL,
  checkpoint_code  text        NOT NULL,
  trade_attempt    smallint    NOT NULL DEFAULT 1,
  marked_by        uuid,
  marked_at        timestamptz NOT NULL DEFAULT now(),
  revoked_at       timestamptz,
  revoked_by       uuid,
  revoke_reason    text,
  CONSTRAINT pk_purchase_checkpoints PRIMARY KEY (id),
  CONSTRAINT fk_purchase_checkpoints_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT fk_purchase_checkpoints_code FOREIGN KEY (checkpoint_code) REFERENCES checkpoint_definitions (code)
);
CREATE UNIQUE INDEX uq_purchase_checkpoints_active
  ON purchase_checkpoints (purchase_id, checkpoint_code, trade_attempt) WHERE revoked_at IS NULL;
CREATE INDEX ix_purchase_checkpoints_purchase_id ON purchase_checkpoints (purchase_id);

-- Purchase status changes (active/returned/stopped/completed).
CREATE TABLE purchase_status_history (
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  purchase_id uuid        NOT NULL,
  status      text        NOT NULL,
  reason      text,
  changed_by  uuid,
  changed_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_purchase_status_history PRIMARY KEY (id),
  CONSTRAINT fk_purchase_status_history_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id)
);
CREATE INDEX ix_purchase_status_history_purchase_id ON purchase_status_history (purchase_id, changed_at);

-- Stage 2: references + economist allocation (one row per purchase).
CREATE TABLE purchase_allocations (
  purchase_id           uuid        NOT NULL,
  reference_price_minor bigint,
  budget_code           text,
  max_price_minor       bigint,
  financing             text,
  over_budget_comment   text,
  approved_at           timestamptz,
  approved_by           uuid,
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_purchase_allocations PRIMARY KEY (purchase_id),
  CONSTRAINT fk_purchase_allocations_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT ck_purchase_allocations_reference_price CHECK (reference_price_minor IS NULL OR reference_price_minor >= 0),
  CONSTRAINT ck_purchase_allocations_max_price CHECK (max_price_minor IS NULL OR max_price_minor >= 0)
);

-- Stage 4 price + stage 5 contract (one row per purchase).
CREATE TABLE purchase_contracts (
  purchase_id          uuid        NOT NULL,
  contract_price_minor bigint,
  resolution_date      date,
  payment_term_days    smallint,
  contract_file_id     uuid,
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_purchase_contracts PRIMARY KEY (purchase_id),
  CONSTRAINT fk_purchase_contracts_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT fk_purchase_contracts_file_id FOREIGN KEY (contract_file_id) REFERENCES files (id),
  CONSTRAINT ck_purchase_contracts_price CHECK (contract_price_minor IS NULL OR contract_price_minor >= 0),
  CONSTRAINT ck_purchase_contracts_payment_term CHECK (payment_term_days IS NULL OR payment_term_days >= 0)
);

-- Exchange money movements (deposit/payment/commission/refund), kept per trade attempt.
CREATE TABLE exchange_transactions (
  id            uuid        NOT NULL DEFAULT gen_random_uuid(),
  purchase_id   uuid        NOT NULL,
  kind          text        NOT NULL,
  amount_minor  bigint      NOT NULL,
  trade_attempt smallint    NOT NULL DEFAULT 1,
  recorded_by   uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_exchange_transactions PRIMARY KEY (id),
  CONSTRAINT fk_exchange_transactions_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT ck_exchange_transactions_kind CHECK (kind IN ('deposit', 'payment', 'commission', 'refund')),
  CONSTRAINT ck_exchange_transactions_amount CHECK (amount_minor >= 0)
);
CREATE INDEX ix_exchange_transactions_purchase_id ON exchange_transactions (purchase_id);

-- Stage 7/8: delivery date, power of attorney, acceptance (one row per purchase).
CREATE TABLE purchase_deliveries (
  purchase_id       uuid        NOT NULL,
  delivery_due_date date,
  poa_file_id       uuid,
  goods_arrived_at  timestamptz,
  goods_compliant   boolean,
  goods_comment     text,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_purchase_deliveries PRIMARY KEY (purchase_id),
  CONSTRAINT fk_purchase_deliveries_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT fk_purchase_deliveries_poa_file_id FOREIGN KEY (poa_file_id) REFERENCES files (id)
);

-- Stage 10: closure (one row per purchase).
CREATE TABLE purchase_closures (
  purchase_id      uuid        NOT NULL,
  report_status    text,
  commission_minor bigint,
  refund_minor     bigint,
  completed_at     timestamptz,
  completed_by     uuid,
  CONSTRAINT pk_purchase_closures PRIMARY KEY (purchase_id),
  CONSTRAINT fk_purchase_closures_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT ck_purchase_closures_report_status CHECK (report_status IS NULL OR report_status IN ('fully_closed', 'has_defects', 'not_closed')),
  CONSTRAINT ck_purchase_closures_commission CHECK (commission_minor IS NULL OR commission_minor >= 0),
  CONSTRAINT ck_purchase_closures_refund CHECK (refund_minor IS NULL OR refund_minor >= 0)
);

-- Comments are insert-only (never edited or deleted). issue_id added in FEAT-08.
CREATE TABLE purchase_comments (
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  purchase_id uuid        NOT NULL,
  stage_no    smallint,
  body        text        NOT NULL,
  author_id   uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_purchase_comments PRIMARY KEY (id),
  CONSTRAINT fk_purchase_comments_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT fk_purchase_comments_author_id FOREIGN KEY (author_id) REFERENCES users (id)
);
CREATE INDEX ix_purchase_comments_purchase_id ON purchase_comments (purchase_id, created_at);

-- Documents store the file_id only (never bytes or URLs).
CREATE TABLE purchase_documents (
  id            uuid        NOT NULL DEFAULT gen_random_uuid(),
  purchase_id   uuid        NOT NULL,
  document_kind text        NOT NULL,
  file_id       uuid        NOT NULL,
  uploaded_by   uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_purchase_documents PRIMARY KEY (id),
  CONSTRAINT fk_purchase_documents_purchase_id FOREIGN KEY (purchase_id) REFERENCES purchases (id),
  CONSTRAINT fk_purchase_documents_file_id FOREIGN KEY (file_id) REFERENCES files (id)
);
CREATE INDEX ix_purchase_documents_purchase_id ON purchase_documents (purchase_id);
