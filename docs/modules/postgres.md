# `postgres`

`postgresStore(query)` and `postgresKeys(query)` from `0-integrations/postgres` are the [handler](handler.md)'s
`ConnectionStore` and `Keys` on Postgres, over three tables the package ships as `0-integrations/postgres.sql`. The app
passes its own client as one function, `Query`: the library holds no driver, no pool and no connection.

## Your client, as one function

`Query` is `(text, params) => Promise<rows>`: a statement with `$1`, `$2`… parameters, answering its rows. With `pg`,
a `Pool` or a `Client`:

```ts
const query: Query = (text, params) => pool.query(text, params).then(result => result.rows);
```

With `postgres`:

```ts
const query: Query = (text, params) => sql.unsafe(text, params);
```

Then the handler's `store` and `keys` ([quickstart](handler.md#quickstart)):

```ts
import { postgresKeys, postgresStore } from '0-integrations/postgres';

const store = postgresStore(query);
const keys = postgresKeys(query);
```

Each method is one statement, and every write is answered by the rows its `returning` gives, never by a row count,
which clients report differently. No statement needs another on the same connection or inside one transaction, so the
function can run each on whichever connection a pool hands it, a pooler in transaction mode included. Let each statement
commit on its own: inside a transaction the app holds open, a key just added makes another add of it wait where it
should be told the key is taken. The statements need PostgreSQL 11 or later. A parameter is
only ever a string, a number or null: a JSON value goes in as its text and the statement casts it, so `pg`, `postgres`
and others send it alike, and a version comes back as a number whichever form the client reads a `bigint` in. A
client's error, a constraint's included, is thrown as the client throws it, and a client may attach the statement's
parameters to it (sealed secrets, account names, the state of a sign-in in flight; never a secret in the clear): scrub
them before you log a query's error.

## The tables

Apply `0-integrations/postgres.sql` with your own migration tool: copy the file's content into a migration (it is in
the package, at `node_modules/0-integrations/dist/postgres.sql`). Every statement is `if not exists`, so applying it
again changes nothing. The library never creates or changes a table itself. The tables live in their own schema,
`integrations`, kept apart from the tables an app serves:

```sql
-- The tables of 0-integrations/postgres. Apply this file with your own migration tool: every statement is
-- `if not exists`, so applying it again changes nothing. The library never creates or changes a table itself. A later
-- change to these tables ships as a second file, applied after this one and named in the changelog.
--
-- What the app adds itself, if it wants it:
--   a foreign key from connections.owner_id to its own users table, whose key must be text as owner_id is, for example
--     alter table integrations.connections add foreign key (owner_id) references public.users (id) on delete cascade;
--   removing expired keys, from its own scheduler (an expired key already reads as absent; this only frees the space):
--     delete from integrations.keys where expires_at <= now();
-- The role the app's queries run as needs usage on the schema and select, insert, update and delete on the three
-- tables. Keep the schema out of any data API your host serves to browsers.

create schema if not exists integrations;

-- Each tenant's data key, wrapped by the app's key-encryption key: the vault's `Sealed` object.
create table if not exists integrations.tenant_keys (
  tenant_id  text primary key,
  wrapped    jsonb not null,
  version    bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Each kept connection. The id is chosen before the secret is sealed, since the seal binds it.
create table if not exists integrations.connections (
  id           text primary key,
  tenant_id    text not null,
  owner_id     text not null,
  provider     text not null,                    -- the entry id
  kind         text not null,                    -- the sign-in it was made with
  account_id   text,                             -- null where the entry's identify names no id
  account_name text,
  "values"     jsonb not null,                   -- the plain values: never a secret
  account_key  text,                             -- the SHA-256 digest (hex) of what a reconnect of the same account
                                                 -- matches; null matches nothing
  sealed       jsonb not null,                   -- the sealed secret: the vault's `Sealed` object
  version      bigint not null default 1,
  inserted     bigint generated always as identity, -- the order the owner's list answers, oldest first
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists connections_account
  on integrations.connections (tenant_id, owner_id, provider, account_key) where account_key is not null;
create index if not exists connections_owner on integrations.connections (tenant_id, owner_id);

-- Keys that expire, each taken once: the refresh lock's lease, a connect in flight, a webhook delivery seen.
create table if not exists integrations.keys (
  key        text primary key,
  value      text not null,
  expires_at timestamptz not null
);
create index if not exists keys_expires on integrations.keys (expires_at);
```

A connection's id is text, chosen by the handler before it seals the secret, which the seal binds. `inserted` gives
`list` the order of insert, which a timestamp cannot: two rows can share one, and a clock can step back. The ids are
compared exactly: `Bob` and `bob` are two owners.

## The lock

The handler builds the refresh lock from its `keys` with `lockFrom` ([credentials](credentials.md)), so on Postgres the
lock is a row of `integrations.keys`: a lease of its own random token, which expires by itself, and which only its own
holder's release removes. It is not one of Postgres's advisory locks. A session's advisory lock belongs to one
connection, and through a pooler in transaction mode the release may run on another, leaving the lock held; a
transaction's advisory lock would hold a transaction open across the provider's refresh request. The lease row needs
neither, and works through any pool.

## Expired keys

A key past its time reads as absent, by the database's own clock (`clock_timestamp()`, read as each row is taken), never
the app's, and the next add over it replaces it. Removing expired rows only frees their space: run the statement from your own scheduler, as often as
suits you:

```sql
delete from integrations.keys where expires_at <= now();
```

## Grants and exposure

The role your `Query` runs as needs `usage` on the schema `integrations`, and `select`, `insert`, `update` and `delete`
on its three tables. Grant them yourself, in the migration that applies the file. On a hosted Postgres that serves a
data API to browsers, never expose the schema `integrations` through it: its rows are the sealed secrets and the keys
of connects in flight. A foreign key from `owner_id` to your own users table is yours to add, if you want one.

## Testing your database

`checkConnectionStore(postgresStore(query))` and `checkKeys(postgresKeys(query))` ([testing](testing.md)) run the same
contracts the library's own suite runs against these tables, under random ids, so a shared database will do.

## What is not here

- No `migrate()`: your migration tool applies the file.
- No schema option: the schema is `integrations`.
- No sweeper: your scheduler runs the statement above.
- No Redis: `redisKeys(command)` keeps the keys on Redis instead, beside this store ([redis](redis.md)).
