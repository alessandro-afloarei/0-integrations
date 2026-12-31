-- Apply after postgres-007.sql. The fields a connection's stream leaves out of every record, each as a path: they are neither stored nor handed over.
alter table integrations.syncs add column if not exists omit jsonb not null default '[]';
