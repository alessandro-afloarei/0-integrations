-- Apply after postgres-010.sql. The secret of a connection's own webhook address, sealed as its sign-in is. It goes with the connection.
alter table integrations.connections add column if not exists webhook jsonb;
