# `sync`

`sync(input)` reads one paged operation of one connection inside a job your app runs: a cron script, a queue worker,
a serverless function with a time limit. It walks the list from the value you stored last
([a walk that resumes](client.md#a-walk-that-resumes)), hands each page to your `onPage`, and stops before a deadline.
It is a function you call, not a sync engine: it keeps no records, schedules nothing, compares nothing and maps no
field to a shared model. Records arrive as the provider names them, and the value to resume from is yours to keep.

```ts
import { lockFrom } from '0-integrations/credentials';
import { sync } from '0-integrations/sync';

const issues = await db.issues(connectionId); // your row's stored value and revision, read as the run starts
const run = await sync({
  client: api,                       // from the handler's open(entry, connectionId, owner), or client(entry, …)
  operation: 'issues.list',          // a paged operation of the entry
  args: { teamId },                  // its arguments, the same on every run
  from: issues.next,                 // the value stored last; null on the first run
  lock: lockFrom(keys),              // the keys the handler already uses
  key: `${connectionId}:issues.list`, // your name for this sync
  until: Date.now() + 4 * 60_000,    // no page starts after it
  onPage: issues.save,               // one write, only while your row still holds this run's revision
});
// 'busy', or { next, done }: done is true once the list has ended, and next is then null, or where the operation
// declares `since`, the value that starts the next pass at what changed since.
```

## The one rule

Keep a revision beside the stored value: an integer in the same row, 0 at first. A run reads both as it starts. Inside
`onPage`, save the page's records and its `next` in one write that also advances the revision by one and succeeds only
where the revision is still the one the run holds; the run then holds the new one for its next page. No row back means
another run wrote since: throw out of `onPage`, and the run stops. The last page's write advances the revision too, and
a reset after `from_invalid` is the same conditional write.

Comparing the stored value itself is not enough: a run that reaches the end of a list stores null, and null is also
where a run from the start begins (and a list that reads only what changed stores the same start of a pass again when
its provider's answers carry no clock). A run overtaken by a whole other run would find its value again, write over newer records and
move the stored value back.

- A run that stops anywhere (a crash, the deadline, a deploy) then reads a page again and never skips one.
- A run that lost a race to another fails its write, throws out of `onPage` and stops, so the stored value never
  moves back.
- An `onPage` that catches its own failed write and returns leaves the row's revision behind: the run holds none that
  matches, so the next page's write matches no row and throws. On the last page there is no next write, and the run
  reports `done` with that page unsaved. Let a failed write throw.

Delivery is at least once: write records so that one written twice is the same record (an upsert by the provider's
id). The examples keep the stored value (`'null'` until a first page) and its revision in the app's own row, made with
the connection, and write through the [`Query`](postgres.md) function the app already passes to `postgresKeys`. The
tables and the store below are checked against Postgres in this repository's tests.

```sql
create table linear_syncs (connection_id text primary key, issues_next jsonb not null default 'null',
  revision integer not null default 0);
create table issues (connection_id text, id text, data jsonb not null, primary key (connection_id, id));
```

```ts
import type { Query } from '0-integrations/postgres';
import type { Checkpoint } from '0-integrations/sync';

type Page = { records: unknown[]; next: Checkpoint | null };

const issuesDb = (query: Query) => ({
  /** One run's view of a connection's row, read as the run starts: the value to read from, and the run's writes. */
  async issues(connectionId: string) {
    const [row] = await query('select issues_next::text as next, revision from linear_syncs where connection_id = $1', [connectionId]);
    if (typeof row?.next !== 'string') throw new Error('sync_row_missing');
    let revision = Number(row.revision);
    /** Runs a write that holds this run's revision as $2. Until it is known to have landed the run holds -1, which no
     * row has: a run whose write failed writes nothing more. */
    const write = async (text: string, params: string[]) => {
      const held = revision;
      revision = -1;
      const written = await query(text, [connectionId, held, ...params]);
      if (written.length === 0) throw new Error('sync_overtaken'); // another run wrote since: this one stops
      revision = held + 1;
    };
    return {
      next: JSON.parse(row.next) as Checkpoint | null,
      save: ({ records, next }: Page) => write(`with moved as (update linear_syncs set issues_next = $3::text::jsonb,
          revision = revision + 1 where connection_id = $1 and revision = $2 returning connection_id),
        kept as (insert into issues (connection_id, id, data)
          select $1, issue->>'id', issue from moved, jsonb_array_elements($4::text::jsonb) issue
          on conflict (connection_id, id) do update set data = excluded.data)
        select connection_id from moved`, [JSON.stringify(next), JSON.stringify(records)]),
      reset: () => write(`update linear_syncs set issues_next = 'null', revision = revision + 1
        where connection_id = $1 and revision = $2 returning connection_id`, []), // the next run reads from the start
    };
  },
});
```

## What it does

- **A page's `next` reaches you only with that page**, and the next page is asked for only once `onPage` has returned.
  `sync` saves nothing itself. When `onPage` throws, the run stops with your own error.
- **No page starts after `until`** (epoch milliseconds). The time left to it is read once, as the run starts, and
  counted on a clock that never goes back, so a system clock corrected mid-run does not stretch the run. The run then
  returns `{ next, done: false }`: the `next` of the last page handed to `onPage`, or `from` when it read none. A run
  that reaches the end returns `{ next, done: true }` with the last page's `next`: null, or on an operation that
  declares `since`, the start of the next pass. A run whose deadline passes on the last page has still ended.
- **A lease keeps a second run of `key` from doing the same work, in the ordinary case.** The run takes it through
  `lockFrom(keys)` for the time left to `until`, rounded up to a second, and four minutes of slack for the last page's
  request and its `onPage`. The slack is not a bound: a page or an `onPage` slower than that (an entry with a longer
  timeout, retries and rate-limit waits, a slow database, a paused process) lets a second run start while the first
  still runs. The conditional write is what keeps the stored value from moving back then. A run while another holds
  `key` returns `'busy'` and reads nothing. The lease is released however the run ends.
- **Requests are sent as a plain walk sends them**: the engine's own retries and rate-limit waits apply.
- **Errors reach you as they are**: a rate limit past the engine's own wait (`rate_limited`, with `retryAfterMs`), a
  stored value no walk of this call wrote (`from_invalid`, for example after an upgrade changed the operation: set it
  back to null and the next run reads from the start), any provider error, your own `onPage`'s. What you stored is
  what your last write saved. An `until` that is no number, or so far ahead that its lease would pass 2,147,483,647
  seconds (what a Postgres `integer` holds, as `postgresKeys` stores it), is `TypeError('until_invalid')`, before the
  lease is taken.

Everything a walk refuses, `sync` refuses too: it is a loop over the client's `walk`.

## What it does not do

A run after `done` reads the whole list again, unless the operation's entry declares
[`since`](client.md#a-list-that-reads-only-what-changed): then the `next` stored after `done` starts a pass that reads
only the records changed since a bound taken from the provider's clock as the last pass started (a second before its
`Date`, capped by your clock), those changed in that second again. The bound moves only when the provider's answer
carries its clock: with none, the next pass sends the same bound, or reads the whole list again. `sync` takes no
argument for it: the stored value carries it, and `from: null` (a reset) starts a full pass. Run a full pass now and
then: an incremental pass never sees a change the provider records with a time before the bound (its own clocks
disagreeing, or a back-dated write), or a record that shows in the list only after a later pass's bound was taken. The
stored value is your own row: on resume its shape and the call it belongs to are checked, not its contents.
No run reports deletions: a record deleted at the provider stays in your copy until a full pass lets you notice it is
gone. A webhook delivery can ask for a run (the handler's
[`onDelivery`](handler.md#ondelivery) puts one on your queue), but a change on a page an unfinished run has already
passed is read only by a later pass, so keep a periodic run as well.

## Where the stored value lives

In your own row, beside the connection it was read from, with its revision: a `next` belongs to one connection, one
operation and its arguments. `Checkpoint`, from `0-integrations/sync`, is its type: plain JSON.

## Three runners

Each reads your row as its run starts, and saves and resets through the conditional writes above.

A cron script, once a night, each connection read to the end; one connection's error, a reset another run made
needless included, is logged and leaves the others to run:

```ts
const lock = lockFrom(keys);
for (const row of await db.connections('linear')) {
  try {
    const api = await app.open(linear, row.id, row.owner);
    if (!api) continue;
    for (;;) {
      const issues = await db.issues(row.id); // read as each run starts
      try {
        const run = await sync({ client: api, operation: 'issues.list', args: { teamId: row.teamId }, from: issues.next,
          lock, key: `${row.id}:issues.list`, until: Date.now() + 10 * 60_000, onPage: issues.save });
        if (run === 'busy' || run.done) break; // 'busy': another run has it
      } catch (error) {
        if (!(error instanceof TypeError && error.message === 'from_invalid')) throw error;
        await issues.reset(); // the next night reads from the start; sync_overtaken if another run has moved on
        break;
      }
    }
  } catch (error) {
    log(row.id, error); // a rate limit, an outage, a needless reset: this connection waits for the next night
  }
}
```

A queue worker, one job per connection and operation, putting a new job on the queue while the list goes on:

```ts
const lock = lockFrom(keys);
queue.process('sync', async job => {
  const { connectionId, owner, teamId } = job.data;
  const api = await app.open(linear, connectionId, owner);
  if (!api) return;
  const issues = await db.issues(connectionId); // read as the run starts
  try {
    const run = await sync({ client: api, operation: 'issues.list', args: { teamId }, from: issues.next, lock,
      key: `${connectionId}:issues.list`, until: Date.now() + 4 * 60_000, onPage: issues.save });
    if (run === 'busy') await queue.add('sync', job.data, { delay: 60_000 }); // another run has it: look again later
    else if (!run.done) await queue.add('sync', job.data); // a new job reads on
  } catch (error) {
    if (error instanceof TypeError && error.message === 'from_invalid') await issues.reset(); // the next run reads from the start
    else if (error instanceof ProviderHttpError && error.retryAfterMs !== null) await queue.add('sync', job.data, { delay: error.retryAfterMs });
    else throw error; // the queue's own retries, a needless reset's included
  }
});
```

A serverless function with a time limit, which calls itself again while the list goes on. Only the app's own
scheduler calls it, with a secret, and the connection is looked up by the id it posts. `until` is counted from the
invocation's start and leaves four minutes for the last page, its write, the lease's release and the next call. A
function the platform stops mid-page loses nothing, but its chain ends there: a periodic run starts it again.

```ts
const lock = lockFrom(keys);
export async function POST(request: Request) {
  const started = Date.now();
  if (request.headers.get('authorization') !== `Bearer ${secret}`) return new Response(null, { status: 401 });
  const { connectionId, teamId } = await request.json() as { connectionId: string; teamId: string };
  const api = await app.open(linear, connectionId, await ownerOf(connectionId));
  if (!api) return new Response(null, { status: 404 });
  const issues = await db.issues(connectionId); // read as the run starts
  try {
    const run = await sync({ client: api, operation: 'issues.list', args: { teamId }, from: issues.next, lock,
      key: `${connectionId}:issues.list`, until: started + 300_000 - 240_000, // a 300 s limit
      onPage: issues.save });
    if (run !== 'busy' && !run.done) await callSelf({ connectionId, teamId }); // 'busy': the run holding it goes on
  } catch (error) {
    if (error instanceof TypeError && error.message === 'from_invalid') await issues.reset(); // the next run reads from the start
    else if (error instanceof ProviderHttpError && error.retryAfterMs !== null) await callSelf({ connectionId, teamId }, error.retryAfterMs);
    else throw error;
  }
  return new Response(null, { status: 204 });
}
```
