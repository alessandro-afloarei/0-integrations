# `postgres`

`postgresStore(query)` and `postgresKeys(query)` implement [`handler`](handler.md)'s `ConnectionStore` and `Keys` on PostgreSQL 11+ using your own SQL client (no driver bundled).

## Setup

Wrap your Postgres client as `Query = (text, params) => Promise<rows>`:

With `pg`

```ts
import type { Query } from '0-integrations/postgres';

const query: Query = (text, params) => pool.query(text, params).then(result => result.rows);
```

With `postgres`

```ts
import type { Query } from '0-integrations/postgres';

const query: Query = (text, params) => sql.unsafe(text, params);
```

Pass `postgresStore(query)` and `postgresKeys(query)` to [`handler`](handler.md#quickstart). Every call runs one autocommitting statement (safe behind transaction-mode poolers). Scrub query parameters before logging errors.

## Migrations

Apply these idempotent SQL files in order (also shipped under `node_modules/0-integrations/dist/`):

1. [`0-integrations/postgres.sql`](../../src/postgres.sql) — creates schema `integrations` and base tables.
2. [`0-integrations/postgres-002.sql`](../../src/postgres-002.sql) — adds connection health columns.
3. [`0-integrations/postgres-003.sql`](../../src/postgres-003.sql) — adds `authorized_at`, `unverified`, and a partial index on `(provider, account_id)` for deauthorization (on large tables, build the index `CONCURRENTLY` outside a transaction first). From 0.18.0 on, listing connections, `open` and `disconnect` fail without it.
4. [`0-integrations/postgres-004.sql`](../../src/postgres-004.sql) — adds `integrations.paces`, which `postgresKeys().pace` needs: one row per paced connection holding when its next request may leave, so every process shares one request interval. The cost is one round trip per provider request on a paced connection. The table is unlogged, so a crash or a failover empties it, which only lets each connection's next request leave at once. `prune()` needs it too and deletes rows whose time has passed.
5. [`0-integrations/postgres-005.sql`](../../src/postgres-005.sql) — adds the two tables of [`syncWorker`](sync.md#syncworker), which needs PostgreSQL 12 or later. Skip it if you do not use the worker. `integrations.syncs` has one row per connection and stream: its schedule, bookmark, claim and health. `integrations.records` has one row per synced record: its id, a hash, the provider's JSON in `payload`, and when it changed or was deleted ([how to read them](sync.md#read-the-records)). Neither has a foreign key to `connections`, which may live in another store.
6. [`0-integrations/postgres-006.sql`](../../src/postgres-006.sql) — adds `woken_at` to `integrations.syncs`: when a stream was last asked to run [during a pass of it](sync.md#run-a-stream-now-syncnow). Skip it if you skipped 005. It rewrites no row.
7. [`0-integrations/postgres-007.sql`](../../src/postgres-007.sql) — adds `integrations.outbox`, which [`eventOutbox`](events.md) needs: one row per event and receiver until the receiver has it. Skip it if you do not send events out.
8. [`0-integrations/postgres-008.sql`](../../src/postgres-008.sql) — adds `omit` to `integrations.syncs`: the [fields that are switched off](sync.md#switch-off-fields-and-kinds-of-record) for a stream. `enable` fails without it. Skip it if you skipped 005. It rewrites no row.
9. [`0-integrations/postgres-009.sql`](../../src/postgres-009.sql) — adds `integrations.problems`, which [`problemList`](problems.md) needs, two small indexes, and the reason `access_denied` to `integrations.syncs`. Apply it before you run a worker of this version: without it, a stream that the provider refuses with a `403` cannot be written as such, and is tried again every few minutes instead of with a growing wait. Skip it if you skipped 005 and do not use the list.
10. [`0-integrations/postgres-010.sql`](../../src/postgres-010.sql) — adds `integrations.audit`, which [`auditTrail`](audit.md) needs. Skip it if you keep no audit trail.
11. [`0-integrations/postgres-011.sql`](../../src/postgres-011.sql) — adds `webhook` to `integrations.connections`: the sealed secret of [a connection's own webhook address](handler.md#a-webhook-address-for-each-connection). Skip it if you give out none. It rewrites no row.

## Operations & security

- **Locks:** Refresh locks use lease rows in `integrations.keys` (not advisory locks), so they work across poolers.
- **Expired keys:** Ignored automatically via `clock_timestamp()`. Reclaim rows periodically with `await app.pruneKeys()` (or `delete from integrations.keys where expires_at <= now()` and `delete from integrations.paces where next_at <= now()`).
- **Permissions:** Grant `usage` on schema `integrations` and `select, insert, update, delete` on its nine tables (`connections`, `tenant_keys`, `keys`, `paces`, `syncs`, `records`, `outbox`, `problems`, `audit`). **Never expose schema `integrations`** through a public data API (such as PostgREST).
- **Testing & Redis:** Verify with `checkConnectionStore` and `checkKeys` ([`testing`](testing.md)), or pair `postgresStore` with [`redisKeys`](redis.md).
