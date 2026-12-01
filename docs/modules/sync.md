# `sync`

`sync(input)` reads one paged operation of one connection inside a job your app runs: a cron script, a queue worker,
a serverless function with a time limit. It walks the list from the value you stored last
([a walk that resumes](client.md#a-walk-that-resumes)), hands each page to your `onPage`, and stops before a deadline.
It is a function you call, not a sync engine: it keeps no records, schedules nothing, compares nothing and maps no
field to a shared model. Records arrive as the provider names them, and the value to resume from is yours to keep.

```ts
import { lockFrom } from '0-integrations/credentials';
import { sync } from '0-integrations/sync';

const run = await sync({
  client: api,                       // from the handler's open(entry, connectionId, owner), or client(entry, …)
  operation: 'issues.list',          // a paged operation of the entry
  args: { teamId },                  // its arguments, the same on every run
  from: await db.issuesNext(connectionId), // what onPage saved last; null on the first run
  lock: lockFrom(keys),              // the keys the handler already uses
  key: `${connectionId}:issues.list`, // your name for this sync
  until: Date.now() + 4 * 60_000,    // no page starts after it
  onPage: ({ records, next }) => db.saveIssues(connectionId, records, next), // one write
});
// 'busy', or { next, done }: done is true once the list has ended, and next is then null.
```

## The one rule

Save a page's records and its `next` in one write, inside `onPage`: one transaction, or one row update. A run that
stops anywhere (a crash, the deadline, a deploy) then reads a page again and never skips one. Delivery is at least
once: write records so that one written twice is the same record (an upsert by the provider's id).

## What it guarantees

- **A page's `next` reaches you only with that page**, and the next page is asked for only once `onPage` has returned.
  `sync` saves nothing itself. When `onPage` throws, the run stops with your own error.
- **No page starts after `until`** (epoch milliseconds). The run then returns `{ next, done: false }`: the `next` of
  the last page handed to `onPage`, or `from` when it read none. A run that reaches the end returns
  `{ next: null, done: true }`.
- **One run per `key` at a time.** The run holds a lease on `key` through `lockFrom(keys)`, and computes its time from
  `until`: the time left, rounded up to a second, and four minutes more. Three of them cover one page's request at the
  engine's default bounds (two attempts of 30 s for the answer and 30 s for its body, and up to 60 s waited between
  them), one covers the last `onPage`. A request of the run still going three minutes after `until` is aborted
  (`unavailable`), so none outlives the lease, whatever an entry's timeout. A run while another holds `key` returns
  `'busy'` and reads nothing. The lease is released however the run ends.
- **Errors reach you as they are**: a rate limit past the engine's own wait (`rate_limited`, with `retryAfterMs`), a
  stored value that no walk of this call wrote (`from_invalid`: start again from null), any provider error. What you
  stored is what your last `onPage` saved. An `until` that is no finite number is `TypeError('until_invalid')`.

Everything a walk refuses, `sync` refuses too: it is a loop over the client's `walk`.

## Where the stored value lives

In your own row, beside the connection it was read from: a `next` belongs to one connection, one operation and its
arguments. `Checkpoint`, from `0-integrations/sync`, is its type: plain JSON.

## Three runners

A cron script, once a night, each connection read to the end:

```ts
const lock = lockFrom(keys);
for (const row of await db.connections('linear')) {
  const api = await app.open(linear, row.id, row.owner);
  if (!api) continue;
  let from = row.issuesNext, done = false;
  while (!done) {
    const run = await sync({ client: api, operation: 'issues.list', args: { teamId: row.teamId }, from, lock,
      key: `${row.id}:issues.list`, until: Date.now() + 10 * 60_000,
      onPage: ({ records, next }) => db.saveIssues(row.id, records, next) });
    if (run === 'busy') break; // another run has it
    ({ next: from, done } = run);
  }
}
```

A queue worker, one job per connection and operation, a job that ends early putting a new one on the queue:

```ts
queue.process('sync', async job => {
  const { connectionId, owner, teamId } = job.data;
  const api = await app.open(linear, connectionId, owner);
  if (!api) return;
  const run = await sync({ client: api, operation: 'issues.list', args: { teamId }, from: await db.issuesNext(connectionId),
    lock, key: `${connectionId}:issues.list`, until: Date.now() + 4 * 60_000,
    onPage: ({ records, next }) => db.saveIssues(connectionId, records, next) });
  if (run !== 'busy' && !run.done) await queue.add('sync', job.data); // a new job reads on
  // A thrown rate_limited fails the job: run it again after error.retryAfterMs.
});
```

A serverless function with a time limit, which calls itself again while the list goes on. `until` leaves one page's
three minutes before the limit: a function stopped mid-page loses nothing, its last saved page stays saved.

```ts
export async function POST(request: Request) {
  const { connectionId, teamId } = await request.json() as { connectionId: string; teamId: string };
  const api = await app.open(linear, connectionId, await ownerOf(connectionId));
  if (!api) return new Response(null, { status: 404 });
  const run = await sync({ client: api, operation: 'issues.list', args: { teamId }, from: await db.issuesNext(connectionId),
    lock, key: `${connectionId}:issues.list`, until: Date.now() + 120_000, // a 300 s limit, less 3 minutes
    onPage: ({ records, next }) => db.saveIssues(connectionId, records, next) });
  if (run !== 'busy' && !run.done) await callSelf({ connectionId, teamId });
  return new Response(null, { status: 204 });
}
```

## Webhooks and a sync

A webhook tells you something changed; a sync reads what is there now. Let the handler's
[`onDelivery`](handler.md#ondelivery) put a run on your queue for that connection and operation, and let the run read.
Deliveries can come late, out of order or twice, and runs read each page at least once, so write records in a way that
tolerates both.
