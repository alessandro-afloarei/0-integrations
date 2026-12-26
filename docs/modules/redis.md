# `redis`

`redisKeys(command, prefix?)` implements the [`handler`](handler.md)'s `Keys` seam on Redis 5+ (refresh locks, pending connects, webhook dedupe, request pace) using your own client. Connections remain on [`postgres`](postgres.md).

## Your client, as one function

Wrap a single-primary Redis client as `Command = (args) => Promise<reply>`:

```ts
// With `ioredis` (set maxRetriesPerRequest: 0 so dropped commands reject instead of replaying):
const command: Command = args => redis.call(...args);

// With `redis` (node-redis):
const command: Command = args => client.sendCommand(args);
```

Pair it with `postgresStore` in [`handler`](handler.md#quickstart):

```ts
import { postgresStore } from '0-integrations/postgres';
import { redisKeys } from '0-integrations/redis';

const store = postgresStore(query);
const keys = redisKeys(command);
```

## Notes & production settings

- **Prefix:** Keys are prefixed with `integrations:` by default (`lock:...`, `connect:...`, `webhook:...`, `pace:...`). Pass a custom second argument to override.
- The adapter uses `SET key value NX EX seconds` for `add`, `GET` for non-consuming reads, and single-key Lua `EVAL` for atomic read-and-delete `take`. Unexpected replies, including buffers, throw `redis_reply_unexpected`.
- `redisKeys` also has `pace`, the shared request interval for one connection, kept as one Lua `EVAL`. Redis suits a large fleet better than Postgres for it. It is why Redis 5 is the oldest supported version: the script reads `TIME` before it writes.
- **Memory, persistence & failover:** Use `maxmemory-policy noeviction` (evicting keys drops active locks, dedupe records, and pending connects) and enable persistence if restarts must keep them. Always target a primary, never a replica. Because Redis replicates asynchronously, a primary failover to a replica can still lose an active lease, dedupe marker, or pending OAuth state (`state_mismatch`); for OAuth token refresh, `accessToken`'s re-read and CAS cover a lost lock.
- **Error logging:** Scrub command arguments before logging client errors (they can hold lock tokens or connect states).
- **Testing:** Verify your server with `checkKeys(redisKeys(command))` from [`testing`](testing.md).
