# `postgres`

`postgresStore(query)` and `postgresKeys(query)` implement the [`handler`](handler.md)'s `ConnectionStore` and `Keys` on PostgreSQL 11+ using your own SQL client — no database driver is bundled.

## Your client, as one function

Wrap your Postgres client as `Query = (text, params) => Promise<rows>`:

```ts
// With `pg` (Pool or Client):
const query: Query = (text, params) => pool.query(text, params).then(result => result.rows);

// With `postgres`:
const query: Query = (text, params) => sql.unsafe(text, params);
```

Then pass both to [`handler`](handler.md#quickstart):

```ts
import { postgresKeys, postgresStore } from '0-integrations/postgres';

const store = postgresStore(query);
const keys = postgresKeys(query);
```

- Every method runs a single autocommitting statement (safe behind transaction-mode poolers). Do not wrap `Keys` calls in long-lived transactions.
- Scrub query parameters before logging client errors (they can contain sealed secrets or connect states).

## The tables

Apply `0-integrations/postgres.sql` (`node_modules/0-integrations/dist/postgres.sql`) and then `0-integrations/postgres-002.sql` (`node_modules/0-integrations/dist/postgres-002.sql`) with your own migration tool. Existing deployments upgrading from an earlier version apply only `0-integrations/postgres-002.sql`. Every statement is idempotent (`if not exists`) and lives in the `integrations` schema:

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

And `0-integrations/postgres-002.sql`:

```sql
alter table integrations.connections add column if not exists status text not null default 'active';
alter table integrations.connections add column if not exists last_error text;
alter table integrations.connections add column if not exists last_refreshed_at timestamptz;
```

## Operations & security

- **Locks:** Refresh locks use lease rows in `integrations.keys` (not Postgres advisory locks), so they work cleanly across connection poolers.
- **Expired keys:** Expired rows are ignored automatically using `clock_timestamp()`. Reclaim space periodically by calling `await app.pruneKeys()` (or `await postgresKeys(query).prune()`), or directly in SQL:
  ```sql
  delete from integrations.keys where expires_at <= now();
  ```
- **Permissions:** Grant `usage` on schema `integrations` and `select, insert, update, delete` on its three tables. **Never expose the `integrations` schema** through a public browser data API (such as PostgREST).
- **Testing:** Verify your database setup with `checkConnectionStore(postgresStore(query))` and `checkKeys(postgresKeys(query))` from [`testing`](testing.md).
- **Want Redis for keys?** Pair `postgresStore(query)` with [`redisKeys(command)`](redis.md).
