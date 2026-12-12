-- Apply after postgres-002.sql. Older rows use their last known update until the next authorization.
alter table integrations.connections add column if not exists authorized_at timestamptz;
alter table integrations.connections alter column authorized_at set default clock_timestamp();
-- NULL on older rows means the store has no record of a key check.
alter table integrations.connections add column if not exists unverified boolean;

create index if not exists connections_provider_account
  on integrations.connections (provider, account_id) where account_id is not null;
