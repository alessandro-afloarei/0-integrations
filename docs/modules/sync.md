# `sync`

`sync(input)` runs a resumable, lease-guarded paged read of one operation inside your own job runner (cron, queue worker, or serverless function). It wraps [`client.walk`](client.md#a-walk-that-resumes), hands each page to `onPage`, and stops cleanly before `until`.

It is a function, not a sync engine: you own your database, scheduling, and record schema.

```ts
import { lockFrom } from '0-integrations/credentials';
import { sync } from '0-integrations/sync';

const issues = await db.issues(connectionId); // stored checkpoint + revision
const run = await sync({
  client: api,                       // from app.open(...) or client(...)
  operation: 'issues.list',          // any paged operation on the entry
  args: { teamId },                  // must match across resumed runs
  from: issues.next,                 // last saved Checkpoint, or null for a full pass
  lock: lockFrom(keys),              // reuses your handler's Keys store
  key: `${connectionId}:issues.list`,
  until: Date.now() + 4 * 60_000,    // stop starting new pages after this epoch ms
  onPage: issues.save,               // atomic conditional write (see below)
});
// Returns 'busy', or { next, done }
```

## The one rule

Store an integer `revision` (starting at `0`) in the same row as your `Checkpoint` (`next`). Inside `onPage`, save the page's records and `next` in **one atomic write** that increments `revision` only if it still matches what the run read at startup. If 0 rows update, another run overtook this one — throw out of `onPage` so this run stops.

Why a revision instead of comparing `next`? When a list finishes, `next` returns to `null` (or the same `since` bound). A paused run overtaken by a full second run would see the same `next` value and overwrite newer data.

- **At-least-once delivery:** Upsert records by provider ID. Never swallow a failed write in `onPage`.
- **Resetting on `from_invalid`:** Use the same revision-checked conditional write to reset `next` to `'null'`.

The [Linear example](../../examples/linear-sync/store.ts) implements this write with a single Postgres statement. Apply [its schema](../../examples/linear-sync/schema.sql) and insert a row in `linear_syncs` for each connection before the first run. The example tracks one team per connection. For multiple teams, include the team ID in both primary keys, the lease key and the writer's queries.

```ts
import { issuesDb } from './examples/linear-sync/store.js';

const db = issuesDb(query); // the same Query you pass to postgresStore
```

The example refuses a page with skipped records before moving its checkpoint. The [Postgres test](../../e2e/postgres.e2e.ts) checks the stored records and revision after retries, interrupted reads and an overlapping writer.

## Behavior & limits

- **Deadlines (`until`):** Measured on a monotonic clock from start. No new page starts after `until`; returns `{ next, done: false }` (or `{ next, done: true }` if the last page finished). Invalid `until` throws `TypeError('until_invalid')`.
- **Lease (`lock` + `key`):** Acquires a lease for remaining time + 4 minutes of slack. Returns `'busy'` if another run holds `key`, and always releases on exit. The lease prevents duplicate work; the revision check guarantees correctness if a slow run outlives the lease.
- **Incremental sync (`since`):** For operations declaring [`since`](client.md#a-list-that-reads-only-what-changed), the `next` returned on `done: true` starts the next run from that pass's start time. Keep a manual starting date through any interruptions, then omit it when the completed pass returns a stored bound. Pass `from: null` periodically for a full pass (incremental passes do not report deletions).
- **Errors:** Provider errors (including `rate_limited` with `retryAfterMs`), `from_invalid`, and `onPage` errors propagate as-is.
- **Storage:** Store `Checkpoint` (plain JSON) per `(connection, operation, args)`.

## Runner examples

### Cron script

```ts
const lock = lockFrom(keys);
for (const row of await db.connections('linear')) {
  try {
    const api = await app.open(linear, row.id, row.owner);
    if (!api) continue;
    for (;;) {
      const issues = await db.issues(row.id);
      try {
        const run = await sync({ client: api, operation: 'issues.list', args: { teamId: row.teamId }, from: issues.next,
          lock, key: `${row.id}:issues.list`, until: Date.now() + 10 * 60_000, onPage: issues.save });
        if (run === 'busy' || run.done) break;
      } catch (error) {
        if (!(error instanceof TypeError && error.message === 'from_invalid')) throw error;
        await issues.reset();
        break;
      }
    }
  } catch (error) {
    log(row.id, error);
  }
}
```

### Queue worker

```ts
const lock = lockFrom(keys);
queue.process('sync', async job => {
  const { connectionId, owner, teamId } = job.data;
  const api = await app.open(linear, connectionId, owner);
  if (!api) return;
  const issues = await db.issues(connectionId);
  try {
    const run = await sync({ client: api, operation: 'issues.list', args: { teamId }, from: issues.next, lock,
      key: `${connectionId}:issues.list`, until: Date.now() + 4 * 60_000, onPage: issues.save });
    if (run === 'busy') await queue.add('sync', job.data, { delay: 60_000 });
    else if (!run.done) await queue.add('sync', job.data);
  } catch (error) {
    if (error instanceof TypeError && error.message === 'from_invalid') await issues.reset();
    else if (error instanceof ProviderHttpError && error.retryAfterMs !== null) await queue.add('sync', job.data, { delay: error.retryAfterMs });
    else throw error;
  }
});
```

### Serverless function (time-limited)

Leave 4 minutes of headroom before the function timeout for the last page, write, lease release, and self-reinvocation:

```ts
const lock = lockFrom(keys);
export async function POST(request: Request) {
  const started = Date.now();
  if (request.headers.get('authorization') !== `Bearer ${secret}`) return new Response(null, { status: 401 });
  const { connectionId, teamId } = await request.json() as { connectionId: string; teamId: string };
  const api = await app.open(linear, connectionId, await ownerOf(connectionId));
  if (!api) return new Response(null, { status: 404 });
  const issues = await db.issues(connectionId);
  try {
    const run = await sync({ client: api, operation: 'issues.list', args: { teamId }, from: issues.next, lock,
      key: `${connectionId}:issues.list`, until: started + 300_000 - 240_000, // 300s limit
      onPage: issues.save });
    if (run !== 'busy' && !run.done) await callSelf({ connectionId, teamId });
  } catch (error) {
    if (error instanceof TypeError && error.message === 'from_invalid') await issues.reset();
    else if (error instanceof ProviderHttpError && error.retryAfterMs !== null) await callSelf({ connectionId, teamId }, error.retryAfterMs);
    else throw error;
  }
  return new Response(null, { status: 204 });
}
```
