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

Apply the following package exports in order with your migration tool. Skip files already applied. For an upgrade from 0.17.0, apply only the third file before starting the new code.

1. [`0-integrations/postgres.sql`](../../src/postgres.sql) creates the tables.
2. [`0-integrations/postgres-002.sql`](../../src/postgres-002.sql) adds connection health.
3. [`0-integrations/postgres-003.sql`](../../src/postgres-003.sql) adds the authorization time, key verification flag and a partial index on `(provider, account_id)` for deauthorization notices.

All three are idempotent. The files also ship in `node_modules/0-integrations/dist/`. Version 003 builds a regular index, which can block writes during the build. For a large table, build the same index concurrently outside a transaction first. Existing rows use their previous `updated_at` as a conservative authorization time. Existing key rows show as unverified until the next checked sign-in.

## Operations & security

- **Locks:** Refresh locks use lease rows in `integrations.keys` (not Postgres advisory locks), so they work cleanly across connection poolers.
- **Expired keys:** Expired rows are ignored automatically using `clock_timestamp()`. Reclaim space periodically by calling `await app.pruneKeys()` (or `await postgresKeys(query).prune()`), or directly in SQL:
  ```sql
  delete from integrations.keys where expires_at <= now();
  ```
- **Permissions:** Grant `usage` on schema `integrations` and `select, insert, update, delete` on its three tables. **Never expose the `integrations` schema** through a public browser data API (such as PostgREST).
- **Testing:** Verify your database setup with `checkConnectionStore(postgresStore(query))` and `checkKeys(postgresKeys(query))` from [`testing`](testing.md).
- **Want Redis for keys?** Pair `postgresStore(query)` with [`redisKeys(command)`](redis.md).
