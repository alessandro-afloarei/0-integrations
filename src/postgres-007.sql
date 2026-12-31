-- Apply after postgres-006.sql. One row per event and receiver, until the receiver has it: what to send, and how the sending goes.
-- A row whose sending was given up keeps `failed_at` and stays.
create table if not exists integrations.outbox (
  id            text not null,
  receiver      text not null,
  type          text not null,
  body          text not null,
  created_at    timestamptz not null default now(),
  attempts      integer not null default 0,
  next_try_at   timestamptz not null default now(),
  claimed_by    text,
  claimed_until timestamptz,
  failed_at     timestamptz,
  last_error    text,
  primary key (id, receiver)
);
create index if not exists outbox_due on integrations.outbox (next_try_at) where failed_at is null;
