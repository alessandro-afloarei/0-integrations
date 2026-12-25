-- Apply after postgres-003.sql. One row per paced connection: when its next request may leave, and what that was before the last request asked.
-- Unlogged, so a paced request does not wait for a WAL flush while other senders queue on its row. A crash or a failover
-- empties the table, which only resets each connection's pace to "send now".
create unlogged table if not exists integrations.paces (
  key     text primary key,
  next_at timestamptz not null,
  prev_at timestamptz
);
