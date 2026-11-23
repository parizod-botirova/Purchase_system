-- 002_identity: module 01 tables (AGENTS.md Part B §2, Part D §7/§11; schema-map "identity-module").
-- Ported 1:1 to Alembic 002_identity in the FastAPI twin; constraint names are explicit
-- so `pg_dump --schema-only` of both databases matches. btree_gist (from 001_core) backs
-- the delegation exclusion constraint. No ON DELETE: records are deactivated, never deleted.

-- Roles: 10 seeded system roles + custom roles copied from one.
CREATE TABLE roles (
  id                      uuid        NOT NULL DEFAULT gen_random_uuid(),
  code                    text        NOT NULL,
  id_prefix               char(2)     NOT NULL,
  name_uz                 text        NOT NULL,
  name_ru                 text,
  name_en                 text,
  copied_from_role_id     uuid,
  is_system               boolean     NOT NULL DEFAULT false,
  requires_head_position  boolean     NOT NULL DEFAULT false,
  is_read_only            boolean     NOT NULL DEFAULT false,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_roles PRIMARY KEY (id),
  CONSTRAINT uq_roles_code UNIQUE (code),
  CONSTRAINT ck_roles_code CHECK (code ~ '^[a-z][a-z0-9_]*$'),
  CONSTRAINT ck_roles_id_prefix CHECK (id_prefix ~ '^[A-Z]{2}$'),
  CONSTRAINT fk_roles_copied_from_role_id FOREIGN KEY (copied_from_role_id) REFERENCES roles (id)
);

-- Permission catalog: <resource>:<action>[:<qualifier>].
CREATE TABLE permissions (
  code     text NOT NULL,
  module   text NOT NULL,
  name_uz  text NOT NULL,
  name_ru  text,
  name_en  text,
  CONSTRAINT pk_permissions PRIMARY KEY (code),
  CONSTRAINT ck_permissions_code CHECK (code ~ '^[a-z][a-z_]*(:[a-z][a-z_]*){1,2}$')
);

-- Role → permission grants, edited by the org admin; locked grants cannot be removed.
CREATE TABLE role_permissions (
  role_id          uuid        NOT NULL,
  permission_code  text        NOT NULL,
  is_locked        boolean     NOT NULL DEFAULT false,
  granted_by       uuid,
  granted_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_role_permissions PRIMARY KEY (role_id, permission_code),
  CONSTRAINT fk_role_permissions_role_id FOREIGN KEY (role_id) REFERENCES roles (id),
  CONSTRAINT fk_role_permissions_permission_code FOREIGN KEY (permission_code) REFERENCES permissions (code)
);

-- The account. Department comes from the position (FEAT-02); personal data is in user_profiles.
CREATE TABLE users (
  id                   uuid        NOT NULL DEFAULT gen_random_uuid(),
  number               text        NOT NULL,
  status               text        NOT NULL DEFAULT 'active',
  position_id          uuid,
  deactivation_reason  text,
  deactivated_at       timestamptz,
  deactivated_by       uuid,
  created_by           uuid,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  version              integer     NOT NULL DEFAULT 1,
  CONSTRAINT pk_users PRIMARY KEY (id),
  CONSTRAINT uq_users_number UNIQUE (number),
  CONSTRAINT ck_users_version CHECK (version >= 1),
  CONSTRAINT ck_users_status CHECK (status IN ('active', 'inactive')),
  CONSTRAINT fk_users_deactivated_by FOREIGN KEY (deactivated_by) REFERENCES users (id),
  CONSTRAINT fk_users_created_by FOREIGN KEY (created_by) REFERENCES users (id)
);

-- One role in the UI today; the table allows more.
CREATE TABLE user_roles (
  user_id      uuid        NOT NULL,
  role_id      uuid        NOT NULL,
  assigned_by  uuid,
  assigned_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_user_roles PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_roles_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_user_roles_role_id FOREIGN KEY (role_id) REFERENCES roles (id),
  CONSTRAINT fk_user_roles_assigned_by FOREIGN KEY (assigned_by) REFERENCES users (id)
);

CREATE TABLE user_profiles (
  user_id      uuid        NOT NULL,
  last_name    text        NOT NULL,
  first_name   text        NOT NULL,
  middle_name  text,
  phone        text,
  email        text,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_user_profiles PRIMARY KEY (user_id),
  CONSTRAINT fk_user_profiles_user_id FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE TABLE user_settings (
  user_id     uuid        NOT NULL,
  locale      text        NOT NULL DEFAULT 'uz',
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_user_settings PRIMARY KEY (user_id),
  CONSTRAINT fk_user_settings_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT ck_user_settings_locale CHECK (locale IN ('uz', 'ru', 'en'))
);

-- Password state and lockout.
CREATE TABLE user_security (
  user_id                   uuid        NOT NULL,
  password_hash             text        NOT NULL,
  must_change_password      boolean     NOT NULL DEFAULT true,
  temp_password_expires_at  timestamptz,
  password_changed_at       timestamptz,
  password_reset_by         uuid,
  failed_sign_in_count      smallint    NOT NULL DEFAULT 0,
  locked_until              timestamptz,
  last_sign_in_at           timestamptz,
  last_sign_in_ip           inet,
  CONSTRAINT pk_user_security PRIMARY KEY (user_id),
  CONSTRAINT fk_user_security_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_user_security_password_reset_by FOREIGN KEY (password_reset_by) REFERENCES users (id),
  CONSTRAINT ck_user_security_failed_sign_in_count CHECK (failed_sign_in_count >= 0)
);

-- Blocks reusing the last N passwords.
CREATE TABLE password_history (
  id             uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id        uuid        NOT NULL,
  password_hash  text        NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_password_history PRIMARY KEY (id),
  CONSTRAINT fk_password_history_user_id FOREIGN KEY (user_id) REFERENCES users (id)
);
CREATE INDEX ix_password_history_user_id ON password_history (user_id, created_at DESC);

-- Refresh-token sessions; rotation, reuse revokes the whole family.
CREATE TABLE user_sessions (
  id                  uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id             uuid        NOT NULL,
  refresh_token_hash  text        NOT NULL,
  family_id           uuid        NOT NULL,
  ip                  inet,
  user_agent          text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  last_used_at        timestamptz,
  expires_at          timestamptz NOT NULL,
  revoked_at          timestamptz,
  revoke_reason       text,
  CONSTRAINT pk_user_sessions PRIMARY KEY (id),
  CONSTRAINT uq_user_sessions_refresh_token_hash UNIQUE (refresh_token_hash),
  CONSTRAINT fk_user_sessions_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT ck_user_sessions_revoke_reason CHECK (revoke_reason IS NULL OR revoke_reason IN ('sign_out', 'rotated', 'reuse', 'admin', 'password'))
);
CREATE INDEX ix_user_sessions_user_id ON user_sessions (user_id);
CREATE INDEX ix_user_sessions_family_id ON user_sessions (family_id);

-- Every sign-in attempt, success or not (append-only audit of access).
CREATE TABLE sign_in_attempts (
  id                   bigint      GENERATED ALWAYS AS IDENTITY,
  user_number_entered  text,
  user_id              uuid,
  succeeded            boolean     NOT NULL,
  failure_reason       text,
  ip                   inet,
  user_agent           text,
  attempted_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_sign_in_attempts PRIMARY KEY (id),
  CONSTRAINT fk_sign_in_attempts_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT ck_sign_in_attempts_failure_reason CHECK (failure_reason IS NULL OR failure_reason IN ('wrong_password', 'unknown_user', 'locked', 'inactive'))
);
CREATE INDEX ix_sign_in_attempts_user_id ON sign_in_attempts (user_id, attempted_at DESC);

-- Substitutes: a delegate holds the delegator's permissions while active. No overlapping
-- active rows per user (exclusion constraint over the inclusive date range).
CREATE TABLE user_delegations (
  id           uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL,
  delegate_id  uuid        NOT NULL,
  starts_on    date        NOT NULL,
  ends_on      date        NOT NULL,
  reason       text        NOT NULL,
  created_by   uuid,
  created_at   timestamptz NOT NULL DEFAULT now(),
  revoked_at   timestamptz,
  revoked_by   uuid,
  CONSTRAINT pk_user_delegations PRIMARY KEY (id),
  CONSTRAINT fk_user_delegations_user_id FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_user_delegations_delegate_id FOREIGN KEY (delegate_id) REFERENCES users (id),
  CONSTRAINT fk_user_delegations_created_by FOREIGN KEY (created_by) REFERENCES users (id),
  CONSTRAINT fk_user_delegations_revoked_by FOREIGN KEY (revoked_by) REFERENCES users (id),
  CONSTRAINT ck_user_delegations_dates CHECK (ends_on >= starts_on),
  CONSTRAINT ck_user_delegations_delegate_not_self CHECK (delegate_id <> user_id),
  CONSTRAINT ex_user_delegations_no_overlap EXCLUDE USING gist (
    user_id WITH =,
    daterange(starts_on, ends_on, '[]') WITH &&
  ) WHERE (revoked_at IS NULL)
);
CREATE INDEX ix_user_delegations_user_id ON user_delegations (user_id);
CREATE INDEX ix_user_delegations_delegate_id ON user_delegations (delegate_id);

-- Core tables from FEAT-00 gain their user foreign keys now that users exists.
ALTER TABLE files    ADD CONSTRAINT fk_files_uploaded_by  FOREIGN KEY (uploaded_by) REFERENCES users (id);
ALTER TABLE settings ADD CONSTRAINT fk_settings_updated_by FOREIGN KEY (updated_by) REFERENCES users (id);
