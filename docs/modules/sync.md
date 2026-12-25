# `sync`

`sync(input)` runs a resumable, lease-guarded paged read of one operation inside your own job runner (cron, queue worker, or serverless function). It wraps [`client.walk`](client.md#a-walk-that-resumes), hands each page to `onPage`, and finishes any page in flight at `until`.

```ts
import { lockFrom } from '0-integrations/credentials';
import { sync } from '0-integrations/sync';

const issues = await db.issues(connectionId); // stored checkpoint + revision
const run = await sync({
  client: api,
  operation: 'issues.list',
  args: { teamId },
  from: issues.next,              // last saved Checkpoint, or null for a full pass
  lock: lockFrom(keys),           // reuses your handler's Keys store
  key: `${connectionId}:issues.list`,
  until: Date.now() + 4 * 60_000, // stop starting new pages after this epoch ms
  onPage: issues.save,            // atomic revision-checked write (see below)
});
// Returns 'busy', or { next, done }
```

## The one rule

Store an integer `revision` (starting at `0`) in the same row as your `Checkpoint` (`next`), and read it at startup as your expected revision. Inside `onPage`, upsert the page's records and save `next` in **one atomic write** that increments `revision` only if it matches your expected revision, then advance your local expected revision after each successful write. If 0 rows update, another run overtook this one — throw out of `onPage` so this run stops.

- **Why a revision instead of comparing `next`?** When a list finishes, `next` returns to `null` (or the same `since` bound), so a stalled run could see the same `next` value and overwrite newer data.
- **The page** is `{ records, raw, skipped, next, done }`. `raw` is every item the provider returned, before it is trimmed to the declared shape.
- **At-least-once delivery:** Upsert records by provider ID and never swallow write failures. Use the same revision check when resetting `next` to `null` after `from_invalid`.
- See [`examples/linear-sync/store.ts`](../../examples/linear-sync/store.ts) and [`examples/linear-sync/schema.sql`](../../examples/linear-sync/schema.sql) for a complete single-statement Postgres implementation (tested in [`e2e/postgres.e2e.ts`](../../e2e/postgres.e2e.ts)).

## Behavior & limits

- **Deadlines (`until`):** Measured on a monotonic clock from start; no new page starts after `until`. Non-finite values throw `TypeError('until_invalid')`.
- **Lease (`lock` + `key`):** Acquires a lease for remaining time + 4 minutes of slack, returns `'busy'` if held, and releases on exit. The lease avoids duplicate work; the revision check ensures correctness if a slow run outlives the lease.
- **Incremental sync (`since`):** Operations declaring [`since`](client.md#a-list-that-reads-only-what-changed) return a non-null `next` on completion only if a time bound is available. Run a periodic full pass (`from: null`) to catch deletions.
- **Errors:** Provider errors (including `rate_limited` with `retryAfterMs`), `from_invalid`, and `onPage` errors propagate as-is.

## Runner pattern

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

- **Cron script:** Loop over connections and break on `run === 'busy' || run.done`.
- **Serverless:** Set `until` to at least 4 minutes before the function timeout so the last page, DB write, lease release, and re-invocation finish cleanly.
