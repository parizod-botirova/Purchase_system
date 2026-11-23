-- 012_user_signatures: FEAT-01 addition. A self-service record of the user's E-IMZO signing
-- certificate (metadata only — no private keys, no live signing yet; real E-IMZO signing plugs in
-- later and auto-fills these). One row per user; PUT upserts. Ported 1:1 to Alembic
-- 012_user_signatures.

CREATE TABLE user_signatures (
  user_id       uuid        NOT NULL,
  serial_number text        NOT NULL,
  full_name     text        NOT NULL,
  tin           text        NOT NULL,
  pinfl         text        NOT NULL,
  valid_from    date        NOT NULL,
  valid_to      date        NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_user_signatures PRIMARY KEY (user_id),
  CONSTRAINT fk_user_signatures_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT ck_user_signatures_tin CHECK (tin ~ '^[0-9]{9}$'),
  CONSTRAINT ck_user_signatures_pinfl CHECK (pinfl ~ '^[0-9]{14}$'),
  CONSTRAINT ck_user_signatures_valid_range CHECK (valid_to >= valid_from)
);
