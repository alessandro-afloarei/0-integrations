create table linear_syncs (connection_id text primary key, issues_next jsonb not null default 'null',
  revision integer not null default 0);
create table issues (connection_id text, id text, data jsonb not null, primary key (connection_id, id));
