-- Apply after postgres-002.sql. NULL reads as the row's last update; a refresh, a reconnect or a status change by 0.18.0 or later fills it.
alter table integrations.connections add column if not exists authorized_at timestamptz;
-- It has no default, which this file gave it until 0.21.0: a version before 0.18.0 that still writes to the table would leave the time of the first
-- sign-in on a grant it replaces. A new row's last update is read from the clock instead, or a long transaction would date it to its start.
alter table integrations.connections alter column authorized_at drop default, alter column updated_at set default clock_timestamp();
-- NULL on older rows means the store has no record of a key check.
alter table integrations.connections add column if not exists unverified boolean;

create index if not exists connections_provider_account
  on integrations.connections (provider, account_id) where account_id is not null;
