-- Apply after postgres-005.sql. When a stream was last asked to run during a pass of it: that pass may be past what changed, so the stream is read again once it ends.
alter table integrations.syncs add column if not exists woken_at timestamptz;
