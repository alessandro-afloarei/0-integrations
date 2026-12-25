-- Apply after postgres-003.sql. One row per paced connection: when its next request may leave.
create table if not exists integrations.paces (
  key     text primary key,
  next_at timestamptz not null
);
create index if not exists paces_next_at on integrations.paces (next_at);
