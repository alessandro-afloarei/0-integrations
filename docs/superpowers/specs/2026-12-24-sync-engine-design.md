# Sync engine: design

Written 2026-12-24 against 0.19.0 (commit `3a1fcd51`). Status: approved by Alessandro on 2026-12-25 ("full stop": build, test, review, open the pull requests, do not merge). Built the same day; see "Changed during the build".

## Why

Today the library signs in, stores tokens and calls APIs. Keeping a customer's records up to date is left to each app: `sync()` reads one list page by page, and the app writes the table, the scheduler, the retries and the check for deleted records, once per kind of record.

The goal Alessandro confirmed on 2026-12-24 is a library that does this work itself, inside the adopter's app, with no service run by us. This is the first piece of that goal. Later pieces (proof on real accounts, one shape per category, tools for AI agents) sit on top of it and have their own designs.

## What success looks like

An app adds a few lines, and from then on:

```ts
const worker = syncWorker({ app, store, query, sources: [pipedriveCrm] });
await worker.enable(connectionId, owner);   // once, after the customer connects
await worker.run(shutdownSignal);           // in any long-lived process
```

- The customer's records appear in `integrations.records` in the app's own Postgres and stay fresh.
- A record deleted at the provider is marked deleted.
- The app can ask why a customer's data is stale and get an answer.

## Goals

1. **No sync code in the app.** Enabling a connection is enough for its records to arrive and stay fresh.
2. **Nothing is lost.** A killed worker resumes where the last saved page ended. A change is delivered at least once.
3. **Deletions are found, and never invented.** A failed or partial run deletes nothing. An unusually large deletion waits for a person.
4. **Many processes are safe.** Any number of workers can run. One stream runs in one place at a time. One large account cannot hold up the others.
5. **Processes share a provider's rate limit** for a connection.
6. **Every field is kept**, including custom fields the entry does not declare.
7. **Staleness has a reason**: per connection and stream, the state, why, fresh as of when, and the next run.

## Not in this piece

- One common shape across providers (the same "contact" from HubSpot and Pipedrive).
- Running against real provider accounts, and a Salesforce entry.
- Provider webhooks coming in, signed events going out, a change feed table. Until then an app can call `syncNow` from its own webhook handler.
- ClickHouse, and any store other than Postgres for the engine's own bookkeeping.
- Screens for operators.
- Declaring a change filter (`since`) across the whole catalogue. The engine supports it; only the entries touched here gain it.
- Writes, idempotency keys, the retry policy, the error contract.
- Limits shared across connections of one app, and caps on calls in flight.

## What would make it a failure even if it works

- A record marked deleted that still exists at the provider.
- A change that is silently never delivered.
- A sync that looks healthy while it is stuck.
- A provider field that is dropped on the way to the table.
- Needing any service beyond the app's Postgres to sync.
- A database transaction held open during a provider call.

## Constraints

- Runs in the adopter's Node 22+ process. No hosted part.
- No new runtime dependency. Postgres is reached through the existing `Query` function (`src/postgres.ts`), one statement per call. "Saved together" therefore means one SQL statement, the way `examples/linear-sync/store.ts` already does it.
- The library never creates tables. This piece ships `src/postgres-004.sql` (the shared pace) and `src/postgres-005.sql` (syncs and records), one per pull request, because a file an app may already have applied must never change. The app applies them.
- Additive: `sync()`, `client.walk` and every existing export keep working unchanged.
- Original code only. Ideas studied in source-available projects are not copied.
- The Postgres file follows the house rules: `timestamptz`, `text` with a check for states, composite indexes with equality columns first, claims with `for update skip locked` in one statement, no I/O between begin and commit.

## Approaches considered

| | What it is | Trade-off |
|---|---|---|
| **A. Engine in Postgres, worker in the app's process** | Tables plus a worker the app starts, or calls from its own cron | Needs only the Postgres the library already uses. Sync is unavailable to an app with no Postgres, and adds write load to that database |
| B. Helpers only | Ship a record store and a deletion compare; each app schedules with its own queue | Least code for us. Every adopter still writes scheduling, fairness, retries and heartbeats, so goal 1 is not met |
| C. Storage-neutral engine | An interface with Postgres, Redis and ClickHouse versions | Flexible. Saving a page and its bookmark in one step cannot be guaranteed across stores, tests multiply, and nobody needs a second store today |
| D. A job-queue dependency | Build on a library such as pg-boss or graphile-worker | Mature queue. A second dependency with its own schema and driver, for a small part of what it does |

**Chosen: A.** This is my call: Alessandro left the "how" to me and can overrule it. B's flexibility is kept where it matters: the worker can be driven from the app's own cron or queue (`tick`), and the app chooses where records go (`onChanges`).

## Words used below

- **Stream**: one list of records from one connection, under a name such as `contacts`.
- **Pass**: one walk through a stream. A **full** pass reads everything. A **changes** pass reads only what changed since the last pass, and needs a change filter.
- **Bookmark**: the saved `Checkpoint` (`src/paging.ts`), where the next page starts.
- **Generation**: the number of a stream's current full pass.

## Part 1: every field is kept

Today a walk trims each record to its declared shape (`src/client.ts`, `compiled`), so undeclared fields are lost before the app sees them.

- Each page from `client.walk` gains `raw`: every item the provider returned for that page, in the provider's order, before trimming. `records`, `skipped`, `next` and `done` are unchanged.
- An item that fails its declared shape stays in `raw`. Today it is only reported in `skipped`.
- The engine reads each record's id at `id`. An operation gains its own id path when the first entry needs one; none of the entries in this piece does.

The engine stores `raw`, never the trimmed record. Typed calls outside the engine keep their current behaviour.

## Part 2: processes share the pace

Today the pacing clock is a variable inside each client (`src/http.ts`, `pace`), and `open()` builds a new client every time, so ten jobs send at ten times the declared rate.

- `Keys` gains an optional `pace(key, intervalMs, ask?)`. It answers how many milliseconds the caller must wait before sending. It is the same rule as today's local clock, moved into the store: `next = max(next, now) + interval`.
- With `{ maxWaitMs }`, a wait longer than that reserves nothing and is answered in full. The client then fails at once with `rate_limited` and that wait as `retryAfterMs`, without sending. So the queue is never longer than the caller accepts, and a caller that gives up cannot push the clock away. Added 2026-12-25 after the whole-branch review: without it, callers that gave up kept their slots and traffic on a connection stopped.
- With `{ holdMs }` it pushes `next` to at least `now + holdMs`, reserves nothing and answers 0. A hold is never longer than the entry's `retry.maxWaitMs`, or 60 seconds when it declares none, so a provider's stated wait cannot park a connection's callers for a day. Added 2026-12-25 after an automatic security review.
- It is one atomic step on the store's own clock: one upsert on a new table `integrations.paces (key, next_at)` for Postgres, one Lua script for Redis, and a plain implementation in `memoryKeys`. `checkKeys` gains the contract tests.
- `client()` and `createClient()` accept a `pace` function. When it is given, sending waits on it; when it is not, the local clock is used as today.
- `integrations().open()` gains an optional fourth argument, `{ minIntervalMs }`, which overrides the entry's value for that client.
- `open()` passes a `pace` function, keyed by provider and connection, when the store has `pace` and the entry or the argument gives an interval. Connections with no interval make no store call.
- Callers with different intervals share the one clock. Each call reserves its own interval on it, so a slow group of calls stays under its own limit and the total stays under the fastest one.
- When a provider answers with a rate limit, the client pushes the shared clock forward by the wait, so the other processes pause too.
- A call can be aborted while it waits on the store, not only while it sleeps.
- A store error fails the call. There is no silent fall back to unpaced sending.
- No entry's `minIntervalMs` changes in this piece. Calls for an entry with no interval keep their speed. Calls for the 16 entries that declare one can be slower: separate `open()` calls for one connection used to start a fresh clock each, and now share one. The changelog's upgrade note says so. The engine paces its own clients: each source states the interval for its streams, taken from the provider's documented limit and cited beside it. For HubSpot that is the lower limit of its search endpoints.

Cost to state in the docs: one store round trip per provider request on paced connections. Redis suits large fleets better than Postgres here.

## Part 3: the engine

### Sources

A source says which streams a provider offers and how to walk each one. The engine opens the connection with `app.open(entry, connectionId, owner)` and hands the opened client to the source.

- **Catalogue source**: built from an entry and a map of stream name to operation, for example `contacts` to `persons.list`. It walks with `client.walk`. It works for any paged operation in the catalogue, in full passes, and in changes passes where the operation declares `since`.
- **Arguments.** The stream map may fix arguments for every connection. `enable` may add arguments for one connection, such as a team id; they are stored in the stream's row. A stream has one set of arguments per connection. Changing them makes the bookmark invalid, which starts a fresh full pass.
- **HubSpot source**: exported by `0-integrations/hubspot` for `contacts`, `companies` and `deals`. It keeps the existing approach of paging by ascending record id with a modified-date filter, written on the opened client's raw `request`, so tokens and pacing come from the connection. Its bookmark uses the same `Checkpoint` type.
- **HubSpot properties.** HubSpot returns only the properties a request names. By default the source reads the account's property list at the start of each pass and asks for all of them, so custom properties are kept. The app may pass a shorter list to store less. Properties with no value are left out of the payload and the hash, so a newly added empty property does not mark every record as changed. If listing properties needs a scope the entry does not ask for today, the builder adds it and cites HubSpot's docs.
- The Pipedrive entry gains `since` on `persons.list`, `organizations.list` and `deals.list`. Its reference lists `updated_since` on these lists, in RFC 3339 with no fractional seconds, beside the `cursor` parameter (read 2026-12-25). The page does not say in words that the two combine, so the real-accounts piece confirms it.

Each stream states three things the engine needs:

- **Where the id is.** If a page arrives and none of its items has a readable id, the stream stops with reason `id_missing`; it does not store nothing in silence. Checking the id of every operation in the catalogue is not part of this piece.
- **Whether it can read only changes.**
- **Whether its paging keeps a stable order** while records are added and removed. Nothing in an entry says so today, so a catalogue stream counts as unstable unless its stream map states `stable`, with the provider's docs cited. The HubSpot source is stable, because it pages by ascending id.

### Tables (`src/postgres-005.sql`)

**`integrations.syncs`**, one row per connection and stream: the schedule, the bookmark and the state.

- Identity: `connection_id`, `stream` (primary key), `tenant_id`, `owner_id`, `args`.
- Schedule: `every_seconds`, `full_every_seconds`, `next_run_at`.
- Progress: `pass` (`full`, `changes` or `sweep`), `bookmark`, `generation`, `revision`, `pass_started_at`.
- Claim: `claimed_by`, `claimed_until`.
- Health: `state`, `reason`, `attempts`, `fresh_as_of`, `last_full_at`, `held_deletions`.
- An index on `next_run_at` serves the claim.

**`integrations.records`**, one row per record.

- Identity: `connection_id`, `stream`, `id` (primary key), `tenant_id`.
- Content: `hash` (SHA-256 of the raw record with sorted keys), `payload` (the raw record as `jsonb`, or null when the app keeps no copy).
- Tracking: `generation` (the last full pass that saw it), `missing_since`, `first_seen_at`, `changed_at`, `deleted_at`.
- An index on `(connection_id, stream, changed_at)` lets the app read what changed.

There is no foreign key to `integrations.connections`, because `ConnectionStore` is an interface and the connections may live elsewhere.

### One page

For each page a source returns:

1. Read the id and compute the hash of every raw item. An item with no readable id is counted and makes the pass incomplete.
2. Read the stored hashes for those ids, and sort the items into new, changed and unchanged.
3. If the app gave `onChanges`, await it with the new and changed records. If it throws, the run stops and the bookmark does not move.
4. In one statement: upsert the records (hash, payload if kept, generation, not deleted), move the bookmark, raise `revision` and extend the claim. The statement writes nothing unless `revision` and `claimed_by` still match, so a worker that lost its claim cannot write.

Delivery is at least once: after a crash between steps 3 and 4 the page is fetched again and `onChanges` receives the same records again. An unchanged record is not handed to `onChanges`, and on a changes pass it causes no write.

### Passes

- A stream that can read changes runs a changes pass every `every` (default 5 minutes) and a full pass every `fullEvery` (default 24 hours). A stream that cannot runs a full pass every `every` (default 1 hour).
- The two defaults differ because the cost differs. A changes pass on a quiet account is one small request. A full pass reads the whole list.
- `every` is set per connection and stream, and is never below one minute.
- `syncNow` makes a stream due at once, for an app that wants fresher data at a known moment: a customer opens a page, or a provider webhook arrives.
- **Lookback**: a changes pass starts 5 minutes before the previous pass started, so a record the provider indexed late is still found. The hash check makes the overlap harmless. This is a new option on the walk; the stored bookmark is not altered.
- `fresh_as_of` is the start time of the last pass that completed: everything the provider had at that moment is in the table.

### Deletions

After a full pass completes, the records of that stream not seen in its generation are candidates.

- **A partial pass deletes nothing.** A pass counts as complete only if every page arrived and every item had a readable id.
- **A large deletion waits.** If the candidates are more than 20% of the stream's live records, and more than 20 records, nothing is marked. The stream's state becomes `held` with the count, and an event is raised. Records keep updating meanwhile. `confirmDeletions(connectionId, stream)` applies the deletion; so does a later full pass that falls back under the limit. The share is an option.
- **Two passes unless the stream is stable.** On a stream not stated stable, a record is marked deleted only when it is missing from two full passes in a row, because a record can slip between pages while the list shifts.
- `onChanges` receives the deleted ids before they are marked.
- A deleted row keeps its id and hash and loses its payload. If the record comes back, it is delivered as new.
- The sweep can be interrupted and repeated without marking anything twice. `pass = 'sweep'` and `missing_since` exist for this.

### The worker

`syncWorker({ app, store, query, sources, keep?, onChanges?, onEvent?, concurrency? })` returns:

| Function | What it does |
|---|---|
| `enable(connectionId, owner, options?)` | Starts syncing the connection's streams. Checks the owner as `open()` does. Options: which streams, their arguments for this connection, `every`, `fullEvery` |
| `disable(connectionId, owner, streams?)` | Stops syncing. Keeps the records |
| `remove(connectionId, owner)` | Stops syncing and erases the connection's records |
| `run(signal)` | Runs due streams until the signal aborts. For a long-lived process |
| `tick({ until })` | Runs due streams until the deadline, then returns. For cron and serverless |
| `status(connectionId, owner)` | One entry per stream: state, reason, fresh as of, next run, pass, live and deleted counts, held deletions |
| `confirmDeletions(connectionId, owner, stream)` | Applies a held deletion |
| `restart(connectionId, owner, stream)` | Starts a fresh full pass |
| `syncNow(connectionId, owner, streams?)` | Makes the streams due now: a changes pass where the stream can read changes, a full pass otherwise. A stream that is running or already due is left alone, so calling it often is safe |

- **Claim.** One statement takes the stream that has been due the longest and that no live worker holds, with `for update skip locked`. The claim lasts 5 minutes and is renewed with every page and by a heartbeat while a page is in flight. After a hard kill, another worker takes the stream within those 5 minutes.
- **Fair turns.** A claimed stream runs for at most one minute, saves its bookmark and goes to the back of the queue. A long first sync therefore takes turns with everyone else's short ones.
- **Shutdown.** On abort the worker stops claiming, lets each running stream finish its page, releases the claims and resolves.
- **Concurrency.** Four streams at once per process by default.
- **`keep`.** True by default: the full record is stored in `payload`. With `keep: false` only the id and hash are stored, and `onChanges` is required.
- **A connection that is gone.** When the connection no longer exists, the worker removes its syncs and records at the next due time.

### When something goes wrong

| What happened | What the engine does |
|---|---|
| The provider says slow down | Runs again after the stated wait. Not counted as a failure |
| The provider is down or the network failed | Runs again with growing waits and jitter, up to 1 hour |
| The sign-in was revoked, or the connection is marked `needs_reauth` | State `blocked`, reason `reconnect_needed`. No provider calls. Checks the connection row every 15 minutes and resumes when it is active |
| Another process is refreshing the token (`RefreshBusy`) | Runs again in a few seconds. Not counted as a failure |
| The bookmark is refused (`from_invalid`) | Starts a fresh full pass |
| The same provider error three times in a row on a saved page | Starts a fresh full pass. This covers expired cursors |
| `onChanges` threw | State `failing`, reason `destination_failed`, growing waits |
| Five failures in a row | State `failing`. Still retried, at the longest wait |

`onEvent` receives `sync.pass_completed`, `sync.failing`, `sync.recovered`, `sync.blocked` and `sync.deletions_held`, with ids and counts only, never record contents.

## Done when

Each line is a test against a fake provider and a real Postgres. The shared pace is also tested on a real Redis.

1. A worker killed with SIGKILL mid-pass is replaced within the claim time, and the table ends equal to the provider's data.
2. Two workers on one stream: one runs. A worker that lost its claim writes nothing.
3. A changes pass over unchanged records writes no rows. A full pass over them calls `onChanges` zero times.
4. A record deleted at the provider is marked deleted after one complete full pass on a stable stream, or two otherwise. A failed pass marks nothing. A pass missing more than the limit is held, raises the event, and `confirmDeletions` applies it.
5. A record changed 5 seconds before a pass, but visible only after it, arrives with the next pass.
6. 20 processes on one connection with 10 requests a second declared never exceed it.
7. A field the entry does not declare is present in `payload`.
8. One stream of 500 pages and 50 small streams of other tenants, on 2 workers: every small stream finishes before the large one.
9. A `needs_reauth` connection causes no provider calls, and resumes after a reconnect.
10. A refused bookmark, and a cursor the provider rejects three times, each lead to a full pass without a person.
11. On abort, the page in flight is saved, the claims are released, and `run()` resolves.
12. A removed connection's records are erased.
13. `syncNow` makes an idle stream run at the worker's next poll. A hundred calls in a row cause one pass.
14. `pnpm check` and `pnpm e2e` pass.

## What else changes

- `ROADMAP.md`: "managed scheduler" and "record store" leave "Not planned". "Hosted service" stays.
- `docs/modules/sync.md` describes the worker and keeps the existing `sync()` section. New notes in `postgres.md`, `redis.md`, `client.md` and `hubspot.md`.
- `package.json` exports `postgres-004.sql` and `postgres-005.sql`. The public surface is `0-integrations/sync`.
- One line under "Unreleased" in `CHANGELOG.md`.

## Changed during the build (2026-12-25)

Reviews of each task ran sequences against a real Postgres and found cases this document had not thought of. Where a section above says otherwise, this list is what was built. Each line is a call I made on Alessandro's behalf.

**The request pace (part 2)**
- A hold after a rate limit is capped at the entry's `retry.maxWaitMs`, or 60 seconds. The table for the pace is unlogged.
- `pace` takes an ask, `{ maxWaitMs }` or `{ holdMs }`. A wait that is too long is refused without reserving, and the call fails at once as `rate_limited`.

**Claims: one stream delivers in one place at a time**
- A claim has its own id, drawn per claim. Only its holder, or its running out, frees the stream.
- `restart`, `disable`, `confirmDeletions` and `enable` with other arguments do not cut in on a running turn. They take effect when it lets go.
- The heartbeat goes by the claim's id.

**What the app is told, the table knows**
- Before a page's records go to `onChanges`, one statement records them as being handed over (an empty hash). If the page is never saved, the next pass hands them over again or finds them gone.
- The same holds for deletions: a record's hash is forgotten before the app is told it is deleted.
- Cost: with `onChanges` set, each new or changed record is written twice per page.

**Deletions**
- `confirmDeletions` takes the count the person was shown. A hold belongs to the full pass that found it and is void after a later full pass starts or the arguments change.
- A page with no usable id fails only on the first page of a full pass. Elsewhere it is saved, and the stream is marked incomplete, which keeps deletions from being checked.
- `generation` on a record means the generation in which it was last read, by any pass.
- `remove` disables every stream and then erases the disabled rows with their records in one statement, so a crash in between can be finished by a second `remove`.

**Failures**
- A pass that keeps starting over is remembered (`restarts`). At two the stream is `failing`, and the wait before the next start grows.
- An unexpected error does not stop the worker. It is recorded as `internal_error` and handed to `onError`.
- A stated wait is capped at one day.
- `syncNow` does not cut short a wait a provider or a failure asked for.

**Sources**
- HubSpot: a page is one search for ids and a batch read. Its streams are not stated stable, so a deletion is marked after two full passes. One property that may move with the clock is left out by default.
- Pipedrive's three lists declare the change filter.
- An id longer than 512 characters, or one Postgres cannot store, counts as no id.

**Accepted limits, all in the module's docs**
- A callback blocked for longer than the claim time, with no contact to the database, can let a second worker deliver.
- A callback or a database call that never returns keeps its stream and keeps `run` from resolving.
- A record restored at the provider between the full pass that missed it and its sweep is deleted and comes back with the next pass.
- `remove` followed at once by `enable` can overlap with a turn that is still running.

## My calls, for Alessandro to check

He confirmed the goal and its edges. These are mine:

- Approach A, and Postgres as the only store for the engine's bookkeeping.
- Shared pace, kept fields and the engine in one design, delivered as three pull requests in that order.
- The defaults: changes every 5 minutes where a stream can read changes, a full read every hour where it cannot, a full pass every 24 hours, one-minute turns, 5-minute claim, 5-minute lookback, 4 streams at once.
- `syncNow`, added so an app can refresh at a known moment without waiting for the schedule.
- The deletion rules: hold above 20% and 20 records, two passes unless a stream is stated stable, payload removed on deletion.
- A removed connection has its records erased.
- A store error on the shared pace fails the call.
- HubSpot syncs through a new source in its module, and stores every property unless the app narrows the list. Salesforce waits for the real-accounts piece.
- No entry's pace changes. The engine paces only its own calls, so an app's direct calls can still add to the same provider limit.
- One set of arguments per connection and stream. Syncing the same stream twice for one connection, for example two teams, is left for later.

## Left to the builder

- Names, file layout and the exact TypeScript of the source contract.
- The SQL of each statement, within the constraints above.
- The poll interval, the heartbeat mechanics, and whether very large records need a size cap.
- How the fake provider for the tests is built on `0-integrations/testing`.
