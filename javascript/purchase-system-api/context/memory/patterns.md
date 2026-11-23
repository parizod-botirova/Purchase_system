# Patterns

Reusable implementation patterns proven in this codebase. Added after a capability is
built or a bug is solved; every build and fix follows these before inventing anything new.
One short entry per pattern — name, where it lives, when to use it. No duplicates:
check existing entries first and update instead of re-adding.

- **Session-scoped Postgres locks on one connection** — `src/database/migrate.ts`. Advisory locks (`pg_advisory_lock`/`unlock`) belong to a session: take, use and release them on one `QueryRunner`, never through pooled `db.query()`. Take the lock before touching anything, even `CREATE TABLE IF NOT EXISTS` (it races on a fresh database). (BUG-00-2, BUG-00-4)
- **Pin the JWT algorithm** — `src/shared/guards/jwt-auth.guard.ts`. Always pass `algorithms: ['HS256']` to `jwt.verify`; signing and verifying use the same single algorithm. (BUG-00-3)
