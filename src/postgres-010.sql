-- Apply after postgres-009.sql. Who connected, read, changed or deleted what. Rows are only ever added: to keep them from being changed, give the app's role
-- select and insert on this table and nothing else, and remove old rows with another role.
create table if not exists integrations.audit (
  id            bigint generated always as identity primary key,
  at            timestamptz not null default now(),
  tenant_id     text not null,
  owner_id      text,                          -- whose connection it was
  actor         text,                          -- who did it, as the app names them; null where the app did not say
  purpose       text,                          -- of a call: `call` for the app's own, `sync` for the sync worker's
  action        text not null,
  provider      text,
  connection_id text,
  operation     text,
  times         integer not null default 1,    -- reads of one kind are counted, not written one by one
  error         text                           -- the code it failed with
);
create index if not exists audit_tenant on integrations.audit (tenant_id, id);
create index if not exists audit_connection on integrations.audit (connection_id, id);
create index if not exists audit_at on integrations.audit (at);
