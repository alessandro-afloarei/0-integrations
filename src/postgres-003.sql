-- Apply after postgres-002.sql. NULL reads as the row's last update, and the first write to the row fills it. It has no default: a version
-- before 0.18.0 that still writes to the table would leave the time of the first sign-in on a grant it replaces.
alter table integrations.connections add column if not exists authorized_at timestamptz;
-- This file gave it one until 0.21.0.
alter table integrations.connections alter column authorized_at drop default;
-- NULL on older rows means the store has no record of a key check.
alter table integrations.connections add column if not exists unverified boolean;

create index if not exists connections_provider_account
  on integrations.connections (provider, account_id) where account_id is not null;
