-- Second migration for 0-integrations/postgres. Apply after 0-integrations/postgres.sql.
-- Every statement is idempotent (`if not exists`), so applying it again changes nothing.

alter table integrations.connections add column if not exists status text not null default 'active';
alter table integrations.connections add column if not exists last_error text;
alter table integrations.connections add column if not exists last_refreshed_at timestamptz;
