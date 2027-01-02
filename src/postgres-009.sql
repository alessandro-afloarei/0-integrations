-- Apply after postgres-008.sql. One row per connection and cause of trouble, for as long as it lasts: where it shows, since when, and when it was over.
-- A row with no `opened_at` is a failure that is only counted so far, and one with a `closed_at` stays as history.
create table if not exists integrations.problems (
  id            bigint generated always as identity primary key,
  connection_id text not null,
  tenant_id     text not null,
  owner_id      text not null,
  provider      text not null,
  cause         text not null,
  streams       jsonb not null default '[]',  -- the synced streams that are in trouble for it
  operations    jsonb not null default '[]',  -- the calls of the app that failed for it
  stored        boolean not null default false,  -- the connection was in integrations.connections, so the problem goes when it does
  times         integer not null default 0,
  detail        text,
  opened_at     timestamptz,
  last_seen_at  timestamptz not null default now(),
  closed_at     timestamptz
);
create unique index if not exists problems_open on integrations.problems (connection_id, cause) where closed_at is null;
create index if not exists problems_connection on integrations.problems (connection_id);
create index if not exists problems_owner on integrations.problems (tenant_id, owner_id);
create index if not exists problems_closed on integrations.problems (closed_at) where closed_at is not null;

-- What the list is made from, without reading every connection and stream.
create index if not exists connections_needs_reauth on integrations.connections (id) where status = 'needs_reauth';
create index if not exists syncs_trouble on integrations.syncs (connection_id) where state in ('failing', 'blocked', 'held');

-- A stream the provider refuses with a 403 has a reason of its own: `access_denied`.
alter table integrations.syncs drop constraint if exists syncs_reason_check;
alter table integrations.syncs add constraint syncs_reason_check check (reason in ('rate_limited', 'provider_unavailable', 'provider_error', 'access_denied', 'reconnect_needed',
  'destination_failed', 'id_missing', 'stream_unknown', 'internal_error'));
