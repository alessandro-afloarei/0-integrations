-- Apply after postgres-004.sql. One row per connection and stream: its schedule, bookmark, claim and health.
create table if not exists integrations.syncs (
  connection_id        text not null,
  stream               text not null,
  tenant_id            text not null,
  owner_id             text not null,
  provider             text not null,
  args                 jsonb not null default '{}',
  every_seconds        integer not null check (every_seconds >= 60),
  full_every_seconds   integer not null check (full_every_seconds >= every_seconds),
  next_run_at          timestamptz not null default now(),
  pass                 text check (pass in ('full', 'changes', 'sweep')),
  bookmark             jsonb,
  generation           bigint not null default 0,
  revision             bigint not null default 0,
  pass_started_at      timestamptz,
  incomplete           boolean not null default false,
  claimed_by           text,
  claimed_until        timestamptz,
  state                text not null default 'idle' check (state in ('idle', 'syncing', 'failing', 'blocked', 'held', 'disabled')),
  reason               text check (reason in ('rate_limited', 'provider_unavailable', 'provider_error', 'reconnect_needed', 'destination_failed',
                         'id_missing', 'stream_unknown', 'internal_error')),
  attempts             integer not null default 0,
  restarts             integer not null default 0,
  fresh_as_of          timestamptz,
  last_full_at         timestamptz,
  held_deletions       integer not null default 0,
  held_generation      bigint,
  confirmed_generation bigint,
  primary key (connection_id, stream)
);
create index if not exists syncs_due on integrations.syncs (next_run_at) where state <> 'disabled';

-- One row per record. There is no foreign key to connections: the connection store may live elsewhere.
create table if not exists integrations.records (
  connection_id text not null,
  stream        text not null,
  id            text not null,
  tenant_id     text not null,
  hash          text not null,
  payload       jsonb,
  generation    bigint not null,
  missing_since bigint,
  first_seen_at timestamptz not null default now(),
  changed_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  primary key (connection_id, stream, id)
);
create index if not exists records_changed on integrations.records (connection_id, stream, changed_at);
