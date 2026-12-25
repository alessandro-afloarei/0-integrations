-- Apply after postgres-003.sql. One row per paced connection: when its next request may leave, and what that was before the last request asked.
create table if not exists integrations.paces (
  key     text primary key,
  next_at timestamptz not null,
  prev_at timestamptz
);
