-- 004_audit: FEAT-03 adds one index on the FEAT-00 domain_events table to back the audit
-- log list and its filters. No business table of its own; the module only reads the
-- append-only outbox. Ported 1:1 to Alembic 004_audit in the FastAPI twin.
CREATE INDEX ix_domain_events_audit ON domain_events (aggregate, created_at DESC);
