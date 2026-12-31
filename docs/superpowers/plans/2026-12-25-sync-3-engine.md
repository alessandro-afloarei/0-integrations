# Sync 3 of 3: the engine. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An app enables a connection and its records arrive in `integrations.records` in the app's own Postgres, stay fresh, and are marked deleted when the provider deletes them.

**Architecture:** Two tables hold everything: `integrations.syncs` (one row per connection and stream: schedule, bookmark, claim, health) and `integrations.records` (one row per record). A worker inside the app's process claims the stream that has been due the longest, walks it page by page through a source, and saves each page and its bookmark in one SQL statement. Deleted records are found by numbering each full pass and looking for rows the pass did not see.

**Tech Stack:** TypeScript, Node 22+, pnpm, Vitest, Postgres through the existing `Query` function.

**Spec:** `docs/superpowers/specs/2026-12-24-sync-engine-design.md`, section "Part 3: the engine", plus "Done when".

## Global Constraints

- One pull request for this plan, on a branch that starts from plan 2's branch. Plans 1 (`raw` on walk pages) and 2 (`Keys.pace`, the fourth argument of `open()`) are merged or stacked below it.
- No new runtime dependency. Postgres is reached only through `Query` (`src/postgres.ts`), one statement per call, parameters `string | number | null`. JSON goes in as text: `$n::text::jsonb`.
- "Saved together" means one SQL statement. No transaction is ever open during a provider call or during `onChanges`.
- The library never creates tables. This plan ships `src/postgres-005.sql`; the app applies it.
- Postgres file rules: `timestamptz`; `text` with a `check` for states; composite indexes with equality columns first; claims with `for update skip locked` inside one `update ... where (keys) = (select ...)`.
- Additive: `sync()`, `client.walk` and every existing export keep working unchanged.
- Original code only. Nothing is copied from source-available sync projects.
- Events and logs carry ids and counts, never record contents.
- Defaults, exact: changes every 300 s where a stream can read changes; a full read every 3,600 s where it cannot; a full pass every 86,400 s; `every` never below 60 s; turns of 60,000 ms; claims of 300,000 ms; lookback of 300,000 ms; 4 streams at once; poll every 1,000 ms; deletions held above 20% of live records and more than 20 records; failure waits start at 30 s, double, and stop at 3,600 s.
- New source files that are not package exports go in the `INTERNAL` set of `src/exports.test.ts`.
- No `any`, no non-null `!`, no `eslint-disable`, no swallowed errors.
- `pnpm check` passes before every commit. `pnpm e2e` passes before the last one.
- Test services, started once and stopped when the plan ends:

  ```bash
  docker run --rm -d --name integrations-pg -e POSTGRES_PASSWORD=postgres -p 54329:5432 postgres:17
  docker run --rm -d --name integrations-redis -p 63799:6379 redis:7
  export INTEGRATIONS_TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/postgres
  export INTEGRATIONS_TEST_REDIS_URL=redis://127.0.0.1:63799
  # when the plan ends:
  docker stop integrations-pg integrations-redis
  ```

- The quick loop for engine tests: `pnpm build && pnpm exec vitest run --config e2e/vitest.config.ts e2e/sync.e2e.ts`.
- Commit messages are one plain sentence and end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Review Focus

1. **The same id twice in one page.** Postgres refuses an upsert that touches one row twice. The page must be saved, with the later item winning. Test in Task 5.
2. **A NUL character in a provider string.** `jsonb` refuses `\u0000`. The record must be stored with the character removed, and its hash taken from the original. Test in Task 5.
3. **An `onChanges` that takes longer than the claim.** The claim must be kept alive while it runs. Test in Task 8.
4. **A stream that is no longer in `sources`** while its row exists. The worker must not crash; the stream is `blocked` with reason `stream_unknown`. Test in Task 7.
5. **`enable` called again.** It must change the schedule and keep the bookmark and the records; after `disable` it must resume where it stopped. Test in Task 4.

---

## File map

| File | Responsibility |
|---|---|
| `src/paging.ts`, `src/client.ts` | Modify: the walk's `lookbackMs` option |
| `src/sync-records.ts` | Create, internal: read a record's id, hash a record, clean a payload |
| `src/postgres-005.sql` | Create: the two tables |
| `src/sync-store.ts` | Create, internal: every SQL statement of the engine |
| `src/sync-source.ts` | Create, internal: the `Source` contract and `catalogueSource` |
| `src/sync.ts` | Modify: `syncWorker`, beside the existing `sync()`. Re-exports the source types and `catalogueSource` |
| `src/hubspot/hubspot.ts` | Modify: `hubspotCrm`, the HubSpot source |
| `src/catalogue/pipedrive.ts` | Modify: `since` on three lists |
| `e2e/support/sync-world.ts`, `e2e/support/sync-child.mjs` | Create: the fake CRM and the child process for the kill test |
| `e2e/sync.e2e.ts`, `e2e/sync-workers.e2e.ts` | Create: the "Done when" tests |

---

### Task 1: A walk can look back

**Files:**
- Modify: `src/paging.ts:131-168` (`pages`), `src/client.ts:19` (`Resume`) and `src/client.ts:259-261` (pass it on)
- Test: `src/client.test.ts`
- Docs: `docs/modules/client.md` (section "A list that reads only what changed")

**Interfaces:**
- Produces: `client.walk(id, args, { from, lookbackMs })`. `lookbackMs` is a whole number from 0 to 86,400,000; anything else throws `new TypeError('lookback_invalid')`.
- Wherever the walk sends the saved `since` value to the provider, it sends that time minus `lookbackMs`, in the same `YYYY-MM-DDTHH:MM:SSZ` form (`instant` in `src/paging.ts`). The checkpoints it yields are unchanged: they carry the unshifted time.

- [ ] **Step 1: Write the failing tests**

Use an entry in the test whose list declares `since: { param: 'updated_since' }` on cursor paging, as the existing `since` tests in this file do.

```ts
test('a changes walk with a lookback asks from that much earlier and saves the unshifted time', async () => {
  const from = { page: null, call, since: '2026-01-01T10:00:00Z' };   // `call` taken from a completed walk
  const pages = [];
  for await (const page of api.walk('items.list', {}, { from, lookbackMs: 300_000 })) pages.push(page);
  expect(sent[0]?.get('updated_since')).toBe('2026-01-01T09:55:00Z');
  expect(sent[1]?.get('updated_since')).toBe('2026-01-01T09:55:00Z');           // the second page of the same pass
  expect(pages[0]?.next).toMatchObject({ since: '2026-01-01T10:00:00Z' });      // mid-pass checkpoint
});

test('resuming mid-pass with the same lookback sends the same time', async () => {
  const resumed = await api.walk('items.list', {}, { from: midPass, lookbackMs: 300_000 }).next();
  expect(sent.at(-1)?.get('updated_since')).toBe('2026-01-01T09:55:00Z');
});

test.each([-1, 1.5, 86_400_001, Number.NaN])('a lookback of %s is refused', async lookbackMs => {
  await expect(api.walk('items.list', {}, { from: null, lookbackMs }).next()).rejects.toThrow('lookback_invalid');
});
```

- [ ] **Step 2: Run to see them fail.** `pnpm exec vitest run src/client.test.ts -t lookback`. Expected: FAIL.
- [ ] **Step 3: Implement.** `pages` takes `lookbackMs = 0` as a ninth parameter and applies it in the one place it builds `options` from `resume.since`. `Resume` gains `lookbackMs?: number`.
- [ ] **Step 4: Run to see them pass,** with every existing `since` test. `pnpm exec vitest run src/client.test.ts`.
- [ ] **Step 5: Docs and commit.**

```bash
git add src/paging.ts src/client.ts src/client.test.ts docs/modules/client.md
git commit -m "Let a changes walk look back before its saved time"
```

---

### Task 2: A record's id, hash and stored form

**Files:**
- Create: `src/sync-records.ts`
- Modify: `src/paging.ts:124` (export the `sorted` replacer so it is not written twice), `src/exports.test.ts` (`INTERNAL` gains `sync-records`)
- Test: `src/sync-records.test.ts`

**Interfaces:**
- Produces: `recordId(raw: unknown): string | null`. Reads `id` at the top of the item. A non-empty string is returned as is; a safe integer is returned as its decimal text; anything else is `null`.
- Produces: `recordHash(raw: unknown): string`. The SHA-256 hex (`sha256` from `src/sigv4.ts`) of the item's JSON with keys sorted at every depth.
- Produces: `storedPayload(raw: unknown): string`. The item's JSON with every `\u0000` removed from its strings and keys, ready for `$n::text::jsonb`.

- [ ] **Step 1: Write the failing tests**

```ts
test.each([[{ id: 'a' }, 'a'], [{ id: 7 }, '7'], [{ id: 0 }, '0'], [{ id: '' }, null], [{ id: 1.5 }, null], [{ id: null }, null],
  [{ id: { x: 1 } }, null], [{}, null], ['text', null], [null, null]])('recordId(%j) is %j', (raw, id) => { expect(recordId(raw)).toBe(id); });

test('the hash ignores key order at every depth and sees every value', () => {
  expect(recordHash({ id: 1, a: { x: 1, y: [1, { p: 1, q: 2 }] } })).toBe(recordHash({ a: { y: [1, { q: 2, p: 1 }], x: 1 }, id: 1 }));
  expect(recordHash({ id: 1, a: [1, 2] })).not.toBe(recordHash({ id: 1, a: [2, 1] }));
  expect(recordHash({ id: 1, a: null })).not.toBe(recordHash({ id: 1 }));
  expect(recordHash({ id: 1 })).toMatch(/^[\da-f]{64}$/u);
});

test('the stored form drops NUL characters and the hash still sees them', () => {
  expect(storedPayload({ id: 1, note: 'a\u0000b' })).toBe('{"id":1,"note":"ab"}');
  expect(recordHash({ id: 1, note: 'a\u0000b' })).not.toBe(recordHash({ id: 1, note: 'ab' }));
});
```

- [ ] **Step 2: Run to see them fail.** `pnpm exec vitest run src/sync-records.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement the three functions.**
- [ ] **Step 4: Run to see them pass.**
- [ ] **Step 5: Commit.**

```bash
git add src/sync-records.ts src/sync-records.test.ts src/paging.ts src/exports.test.ts
git commit -m "Read a synced record's id, hash and stored form"
```

---

### Task 3: The tables and their statements

**Files:**
- Create: `src/postgres-005.sql`, `src/sync-store.ts`
- Modify: `package.json` (`exports` gains `"./postgres-005.sql"`), `e2e/support/database.ts:12` (`SCHEMA` gains it), `src/exports.test.ts` (`INTERNAL` gains `sync-store`)
- Docs: `docs/modules/postgres.md` (section "Migrations")

This task has no test of its own: the statements are private, and Tasks 4 to 8 test them through the worker on a real Postgres. Its check is that the file applies twice without error.

**Interfaces:**
- Produces: the schema below.
- Produces: `syncStore(query: Query)`, an object with the operations listed in Step 2. Later tasks call these names.

- [ ] **Step 1: Write `src/postgres-005.sql`**

```sql
-- Apply after postgres-004.sql. One row per connection and stream: its schedule, bookmark, claim and health.
create table if not exists integrations.syncs (
  connection_id        text not null,
  stream               text not null,
  tenant_id            text not null,
  owner_id             text not null,
  provider             text not null,
  args                 jsonb not null default '{}',
  every_seconds        integer not null check (every_seconds >= 60),
  full_every_seconds   integer not null check (full_every_seconds >= every_seconds),
  next_run_at          timestamptz not null default now(),
  pass                 text check (pass in ('full', 'changes', 'sweep')),
  bookmark             jsonb,
  generation           bigint not null default 0,
  revision             bigint not null default 0,
  pass_started_at      timestamptz,
  incomplete           boolean not null default false,
  claimed_by           text,
  claimed_until        timestamptz,
  state                text not null default 'idle' check (state in ('idle', 'syncing', 'failing', 'blocked', 'held', 'disabled')),
  reason               text,
  attempts             integer not null default 0,
  fresh_as_of          timestamptz,
  last_full_at         timestamptz,
  held_deletions       integer not null default 0,
  confirmed_generation bigint,
  primary key (connection_id, stream)
);
create index if not exists syncs_due on integrations.syncs (next_run_at) where state <> 'disabled';

-- One row per record. There is no foreign key to connections: the connection store may live elsewhere.
create table if not exists integrations.records (
  connection_id text not null,
  stream        text not null,
  id            text not null,
  tenant_id     text not null,
  hash          text not null,
  payload       jsonb,
  generation    bigint not null,
  missing_since bigint,
  first_seen_at timestamptz not null default now(),
  changed_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  primary key (connection_id, stream, id)
);
create index if not exists records_changed on integrations.records (connection_id, stream, changed_at);
```

`pass` is null between passes. `generation` on a record is the last full pass that saw it. `missing_since` is the first full pass that did not.

- [ ] **Step 2: Write `src/sync-store.ts`**

Types:

```ts
export type SyncState = 'idle' | 'syncing' | 'failing' | 'blocked' | 'held' | 'disabled';
export type SyncReason = 'rate_limited' | 'provider_unavailable' | 'provider_error' | 'reconnect_needed' | 'destination_failed' | 'id_missing' | 'stream_unknown';
export type SyncRow = { connectionId: string; stream: string; tenantId: string; ownerId: string; provider: string; args: Record<string, unknown>;
  everySeconds: number; fullEverySeconds: number; pass: 'full' | 'changes' | 'sweep' | null; bookmark: Checkpoint | null;
  generation: number; revision: number; passStartedAt: string | null; lastFullAt: string | null; incomplete: boolean;
  state: SyncState; reason: SyncReason | null; attempts: number; confirmedGeneration: number | null };
export type Claim = Pick<SyncRow, 'connectionId' | 'stream' | 'revision'> & { worker: string };
```

A "fenced" operation writes only where `connection_id`, `stream`, `revision` and `claimed_by` match the `Claim`. It answers the new `SyncRow`, or `null` when the claim was lost.

| Operation | What its statement does |
|---|---|
| `enable(row)` | Upsert. A new row is due now. An existing row gets the new schedule and leaves `disabled`; its bookmark, generation and records stay. If `args` changed, `pass`, `bookmark` and `last_full_at` become null |
| `disable(connectionId, owner, streams?)` | `state = 'disabled'`, claim cleared. Owner checked in the `where` |
| `remove(connectionId, owner?)` | Deletes the syncs rows, then the records, in two statements in that order. `owner` is left out when the worker removes a connection that is gone |
| `syncNow(connectionId, owner, streams?)` | `next_run_at = now()` where the row is not disabled, not claimed by a live worker, and not already due. Answers the number of rows changed |
| `restart(connectionId, owner, stream)` | `pass`, `bookmark` and `last_full_at` become null, `next_run_at = now()` |
| `confirm(connectionId, owner, stream)` | Only where `state = 'held'`: `confirmed_generation = generation`, `pass = 'sweep'`, `next_run_at = now()` |
| `status(connectionId, owner)` | One entry per stream, with live and deleted counts from `integrations.records` |
| `claim(worker, claimMs)` | The claim statement below |
| `startPass(claim, pass)` fenced | `pass_started_at = now()`, `incomplete = false`, `state = 'syncing'` unless it is `held`. A full pass also raises `generation` and clears `bookmark` |
| `hashes(connectionId, stream, ids)` | The stored `hash` and whether `deleted_at` is set, for those ids |
| `savePage(claim, page, claimMs)` fenced | The page statement below |
| `heartbeat(claim, claimMs)` fenced | Extends `claimed_until`. Does not change `revision` |
| `yieldTurn(claim)` fenced | `next_run_at = now()`, claim cleared |
| `toSweep(claim)` fenced | `pass = 'sweep'` |
| `flagMissing(claim)` fenced | For records of the stream with `generation` below the sync's, not deleted, and `missing_since` null: `missing_since = ` the sync's generation |
| `sweepCounts(claim, stable)` | `live`: records not deleted. `gone`: records not deleted, with `generation` below the sync's, and, when `stable` is false, `missing_since` below it too |
| `goneIds(claim, stable, limit)` | Up to `limit` ids of the `gone` set, ordered by id |
| `markDeleted(claim, ids)` fenced | `deleted_at = now()`, `changed_at = now()`, `payload = null` for those ids |
| `finishPass(claim, held)` fenced | `pass = null`, `fresh_as_of = pass_started_at`, `last_full_at = pass_started_at` when the pass was full or a sweep, `attempts = 0`, `reason = null`, `held_deletions = held`, `state = 'held'` when `held > 0` else `'idle'`, `next_run_at = now() + every_seconds`, claim cleared |
| `fail(claim, outcome)` fenced | `outcome = { state?, reason, retryMs, counted, restart? }`. Sets `reason` and `next_run_at = now() + retryMs`, clears the claim. `counted` raises `attempts`. `restart` clears `pass` and `bookmark`. `state` is set when given, and becomes `'failing'` when `attempts` reaches 5 |

The claim statement. It takes the stream that has been due the longest and that no live worker holds:

```sql
update integrations.syncs set claimed_by = $1, claimed_until = now() + $2::integer * interval '1 millisecond', revision = revision + 1
where (connection_id, stream) = (
  select connection_id, stream from integrations.syncs
  where next_run_at <= now() and state <> 'disabled' and (claimed_until is null or claimed_until < now())
  order by next_run_at limit 1 for update skip locked)
returning *
```

The page statement. `$7` is a JSON array of `{ id, hash, payload }` for new and changed records; `$8` is a JSON array of ids seen unchanged, sent only on a full pass:

```sql
with moved as (
  update integrations.syncs set bookmark = $5::text::jsonb, revision = revision + 1, incomplete = incomplete or $6::text::boolean,
    attempts = 0, reason = null, state = case when state in ('failing', 'blocked') then 'syncing' else state end,
    claimed_until = now() + $9::integer * interval '1 millisecond'
  where connection_id = $1 and stream = $2 and revision = $3::bigint and claimed_by = $4
  returning tenant_id, generation, revision
), saved as (
  insert into integrations.records (connection_id, stream, id, tenant_id, hash, payload, generation)
  select $1, $2, r.id, moved.tenant_id, r.hash, r.payload, moved.generation
  from moved, jsonb_to_recordset($7::text::jsonb) as r(id text, hash text, payload jsonb)
  on conflict (connection_id, stream, id) do update
    set hash = excluded.hash, payload = excluded.payload, generation = excluded.generation,
        missing_since = null, deleted_at = null, changed_at = now()
  returning 1
), seen as (
  update integrations.records set generation = moved.generation, missing_since = null
  from moved where connection_id = $1 and stream = $2 and id in (select jsonb_array_elements_text($8::text::jsonb))
  returning 1
)
select revision from moved
```

No row back means the claim was lost and nothing was written.

- [ ] **Step 3: Check the file applies twice**

Run: `psql "$INTEGRATIONS_TEST_DATABASE_URL" -f src/postgres.sql -f src/postgres-002.sql -f src/postgres-003.sql -f src/postgres-004.sql -f src/postgres-005.sql -f src/postgres-005.sql` (through `docker exec -i integrations-pg psql -U postgres` if `psql` is not installed)
Expected: no error.

- [ ] **Step 4: Docs and commit.** `docs/modules/postgres.md`, "Migrations": name `postgres-005.sql` and its two tables. `pnpm check` must pass (`knip` will accept `sync-store.ts` only once Task 4 imports it, so commit Tasks 3 and 4 together if it complains).

```bash
git add src/postgres-005.sql src/sync-store.ts package.json e2e/support/database.ts src/exports.test.ts docs/modules/postgres.md
git commit -m "Add the tables and statements of the sync engine"
```

---

### Task 4: Sources, and a worker that can be told what to sync

**Files:**
- Create: `src/sync-source.ts`, `e2e/support/sync-world.ts`, `e2e/sync.e2e.ts`
- Modify: `src/sync.ts`, `src/exports.test.ts` (`INTERNAL` gains `sync-source`)

**Interfaces:**
- Produces, in `src/sync-source.ts`:

```ts
export type StreamPage = { raw: unknown[]; next: Checkpoint | null; done: boolean };
export type StreamInput = { args: Readonly<Record<string, unknown>>; from: Checkpoint | null; lookbackMs: number; signal: AbortSignal };
export type Stream<C> = { changes: boolean; stable: boolean; pages(client: C, input: StreamInput): AsyncIterable<StreamPage> };
export type Source<E extends Entry = Entry> = { entry: E; minIntervalMs?: number; streams: Readonly<Record<string, Stream<Client<E>>>> };
export function catalogueSource<const E extends Entry>(entry: E,
  streams: Readonly<Record<string, { operation: string; args?: Readonly<Record<string, unknown>>; stable?: true }>>,
  options?: { minIntervalMs?: number }): Source<E>;
```

  - `catalogueSource` throws `new TypeError('stream_unpaged: <name>')` when the operation is missing or has no paging.
  - A catalogue stream has `changes: true` exactly when its operation declares `since`. It walks with `client.walk(operation, { ...input.args, ...fixedArgs }, { from, lookbackMs, signal })` and yields each page's `raw`, `next` and `done`.
  - A source never decides between a full and a changes pass. The worker does: `from: null` starts a full pass, and the bookmark of a completed pass starts a changes pass.

- Produces, in `src/sync.ts`:

```ts
export type SyncChange = { connectionId: string; tenantId: string; ownerId: string; provider: string; stream: string;
  records: { id: string; raw: unknown; kind: 'new' | 'changed' }[]; deleted: string[] };
export type SyncEvent = { connectionId: string; tenantId: string; provider: string; stream: string } & (
  | { type: 'sync.pass_completed'; pass: 'full' | 'changes'; changed: number; deleted: number }
  | { type: 'sync.failing' | 'sync.blocked'; reason: SyncReason }
  | { type: 'sync.recovered' }
  | { type: 'sync.deletions_held'; count: number });
export type SyncStatus = { stream: string; state: SyncState; reason: SyncReason | null; pass: 'full' | 'changes' | 'sweep' | null;
  freshAsOf: string | null; nextRunAt: string; lastFullAt: string | null; live: number; deleted: number; heldDeletions: number };
export function syncWorker(config: {
  app: Pick<Integrations, 'open'>; store: ConnectionStore; query: Query; sources: readonly Source[];
  keep?: boolean; onChanges?: (change: SyncChange) => Promise<void>; onEvent?: (event: SyncEvent) => void | Promise<void>;
  concurrency?: number; turnMs?: number; claimMs?: number; pollMs?: number; lookbackMs?: number; holdShare?: number;
}): {
  enable(connectionId: string, owner: Owner, options?: { streams?: readonly string[]; args?: Readonly<Record<string, Readonly<Record<string, unknown>>>>; every?: number; fullEvery?: number }): Promise<boolean>;
  disable(connectionId: string, owner: Owner, streams?: readonly string[]): Promise<void>;
  remove(connectionId: string, owner: Owner): Promise<void>;
  syncNow(connectionId: string, owner: Owner, streams?: readonly string[]): Promise<number>;
  restart(connectionId: string, owner: Owner, stream: string): Promise<boolean>;
  confirmDeletions(connectionId: string, owner: Owner, stream: string): Promise<boolean>;
  status(connectionId: string, owner: Owner): Promise<SyncStatus[]>;
  tick(input: { until: number }): Promise<{ turns: number }>;
  run(signal: AbortSignal): Promise<void>;
};
```

  - `every` and `fullEvery` are seconds. Defaults: `every` is 300 for a stream with `changes`, else 3,600; `fullEvery` is 86,400. Below 60, or `fullEvery` below `every`, throws `new TypeError('every_invalid')`.
  - `enable` answers `false` when the connection is not this owner's (`store.connections.get`) or no source has its provider.
  - `syncWorker` throws `new TypeError('on_changes_required')` for `keep: false` without `onChanges`, and `new TypeError('source_duplicate: <provider>')` for two sources of one provider.
  - `tick` and `run` come in Tasks 5 and 8. In this task they may throw `not_built`; remove that before Task 5 ends.

- Produces, in `e2e/support/sync-world.ts`, for every later test:

```ts
export async function openSyncWorld(url: string): Promise<{
  crm: { put(stream: string, record: Record<string, unknown>): void; drop(stream: string, id: string | number): void;
    failNext(status: number, headers?: Record<string, string>): void; pageSize: number;
    requests: { at: number; stream: string; query: URLSearchParams }[] };
  source: Source;                                         // catalogueSource over the fake entry
  connect(): Promise<{ connectionId: string; owner: Owner }>;
  worker(config?: Partial<Parameters<typeof syncWorker>[0]>): ReturnType<typeof syncWorker>;
  rows(connectionId: string, stream: string): Promise<{ id: string; payload: unknown; deleted: boolean }[]>;   // ordered by id
  syncRow(connectionId: string, stream: string): Promise<Record<string, unknown>>;
  sql: postgres.Sql; close(): Promise<void>;
}>;
```

  The fake entry is defined there with `defineProvider`: key sign-in, and two lists. `contacts.list` has cursor paging, `since: { param: 'updated_since' }`, and is mapped as stream `contacts` with `stable: true`. `notes.list` has page paging, no `since`, and is mapped as stream `notes`. The fake keeps records in memory, sets `update_time` on `put`, honours `updated_since` and `pageSize` (default 2), and answers through the app's `fetch`. The fake entry declares the smallest retry its `http.retry` allows, so a failing answer reaches the worker at once and no test waits on the client's own retries. Build the app and the connection the way `e2e/postgres.e2e.ts` does for its Linear `sync` test (`openApp`, `keyConnect` from `e2e/support/derive.ts`), with `postgresStore` and `postgresKeys` on `url`.

- [ ] **Step 1: Write the failing tests in `e2e/sync.e2e.ts`**

```ts
test('enable makes one due row per stream, with the defaults', async () => {
  expect(await worker.enable(connectionId, owner)).toBe(true);
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ every_seconds: 300, full_every_seconds: 86_400, state: 'idle', pass: null });
  expect(await world.syncRow(connectionId, 'notes')).toMatchObject({ every_seconds: 3600 });
});

test('enable refuses a connection of another owner and a provider with no source', async () => {
  expect(await worker.enable(connectionId, { ...owner, ownerId: 'someone-else' })).toBe(false);
  expect(await world.worker({ sources: [] }).enable(connectionId, owner)).toBe(false);
});

test.each([[{ every: 59 }], [{ every: 600, fullEvery: 300 }]])('enable refuses %j', async options => {
  await expect(worker.enable(connectionId, owner, options)).rejects.toThrow('every_invalid');
});

test('enable again changes the schedule and keeps the bookmark; after disable it resumes', async () => {
  await world.sql`update integrations.syncs set bookmark = '{"page":"x"}', generation = 3 where connection_id = ${connectionId}`;
  await worker.disable(connectionId, owner, ['contacts']);
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'disabled' });
  await worker.enable(connectionId, owner, { every: 120 });
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'idle', every_seconds: 120, bookmark: { page: 'x' }, generation: '3' });
});

test('enable with new arguments starts the stream over', async () => {
  await worker.enable(connectionId, owner, { args: { contacts: { org_id: 9 } } });
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ bookmark: null, pass: null, last_full_at: null });
});

test('status, disable, restart and syncNow ignore another owner', async () => {
  const other = { ...owner, tenantId: 'other' };
  expect(await worker.status(connectionId, other)).toEqual([]);
  expect(await worker.syncNow(connectionId, other)).toBe(0);
  expect(await worker.restart(connectionId, other, 'contacts')).toBe(false);
});

test('a hundred syncNow calls leave one row due once', async () => {
  await world.sql`update integrations.syncs set next_run_at = now() + interval '1 hour' where connection_id = ${connectionId}`;
  const changed = await Promise.all(Array.from({ length: 100 }, () => worker.syncNow(connectionId, owner, ['contacts'])));
  expect(changed.reduce((sum, n) => sum + n, 0)).toBe(1);
});

test('remove erases the syncs and the records', async () => {
  await worker.remove(connectionId, owner);
  expect(await worker.status(connectionId, owner)).toEqual([]);
  expect(await world.sql`select 1 from integrations.records where connection_id = ${connectionId}`).toHaveLength(0);
});
```

Also, in `src/sync.test.ts` (new), without a database: `catalogueSource` throws `stream_unpaged` for an unknown and for an unpaged operation, and reports `changes` from `since`.

- [ ] **Step 2: Run to see them fail.** Expected: FAIL, `syncWorker` is not exported.
- [ ] **Step 3: Implement** `src/sync-source.ts`, and in `src/sync.ts` the worker's config checks and the seven functions that only call `syncStore`.
- [ ] **Step 4: Run to see them pass.** `pnpm check` too.
- [ ] **Step 5: Commit.**

```bash
git add src/sync-source.ts src/sync.ts src/sync.test.ts src/exports.test.ts e2e/support/sync-world.ts e2e/sync.e2e.ts
git commit -m "Add sync sources and a worker that can be told what to sync"
```

---

### Task 5: One turn: pages are saved with their bookmark

**Files:**
- Modify: `src/sync.ts`
- Test: `e2e/sync.e2e.ts`

**Interfaces:**
- Produces: `tick({ until })`. It claims due streams one at a time and runs a turn on each, until none is due or `Date.now() >= until`. It answers the number of turns.
- A turn:
  1. Reads the connection (`store.connections.get`). Gone, or `app.open` answers `null`: `syncStore.remove(connectionId)` and stop.
  2. With `pass` null, chooses the pass and calls `startPass`. A changes pass needs all of: the stream has `changes`, `bookmark` is not null, `lastFullAt` is not null, and less than `fullEverySeconds` have passed since `lastFullAt`. Otherwise a full pass.
  3. Opens the client with `app.open(entry, connectionId, owner, { minIntervalMs })`, where the interval is the source's, when it has one.
  4. For each page from `stream.pages(client, { args, from: bookmark, lookbackMs, signal })`, runs the page steps below.
  5. After a page with `done`: a changes pass calls `finishPass`; a full pass goes to the sweep (Task 6; until then, `finishPass`).
  6. After a page without `done`, when `turnMs` has passed: `yieldTurn`.
- The page steps, in order:
  1. `recordId` and `recordHash` for every item. Items with no id are counted and make the pass `incomplete`. If the page has items and none has an id, throw so the turn fails with reason `id_missing` (Task 7 handles the failure; until then it propagates).
  2. Two items with one id: the later one wins.
  3. `hashes` for the ids. An id with no stored row, or with a deleted one, is `new`. A different hash is `changed`. The rest are unchanged.
  4. With `onChanges`, await it with the new and changed records (`deleted: []`). If it throws, the bookmark does not move.
  5. `savePage`: new and changed go in with `storedPayload` (or a null payload with `keep: false`); on a full pass the unchanged ids go in the seen list; on a changes pass they are not sent. A `null` answer means the claim was lost: stop the turn and write nothing more.
- Emits `sync.pass_completed` after `finishPass`. An `onEvent` that throws or rejects is ignored, as `emit` does in `src/handler.ts`.

- [ ] **Step 1: Write the failing tests in `e2e/sync.e2e.ts`**

`drain` is `() => worker.tick({ until: Date.now() + 10_000 })`.

```ts
test('a first sync copies every record with every field', async () => {
  for (const id of [1, 2, 3, 4, 5]) world.crm.put('contacts', { id, name: `n${id}`, custom_fields: { tier: 'gold' }, undeclared: id });
  await worker.enable(connectionId, owner, { streams: ['contacts'] });
  await drain();
  const rows = await world.rows(connectionId, 'contacts');
  expect(rows.map(row => row.id)).toEqual(['1', '2', '3', '4', '5']);
  expect(rows[0]?.payload).toMatchObject({ id: 1, custom_fields: { tier: 'gold' }, undeclared: 1 });
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'idle', pass: null, generation: '1' });
  expect((await worker.status(connectionId, owner))[0]).toMatchObject({ stream: 'contacts', live: 5, deleted: 0 });
  expect((await worker.status(connectionId, owner))[0]?.freshAsOf).not.toBeNull();
});

test('a changes pass over unchanged records writes no rows', async () => {
  const before = await world.sql`select id, xmin::text from integrations.records where connection_id = ${connectionId}`;
  await worker.syncNow(connectionId, owner);
  await drain();
  expect(await world.sql`select id, xmin::text from integrations.records where connection_id = ${connectionId}`).toEqual(before);
  expect(world.crm.requests.at(-1)?.query.get('updated_since')).toBeTruthy();
});

test('a changed record is delivered once, and a full pass over unchanged records delivers nothing', async () => {
  const changes: SyncChange[] = [];
  const watching = world.worker({ onChanges: change => { changes.push(change); return Promise.resolve(); } });
  world.crm.put('contacts', { id: 2, name: 'renamed' });
  await watching.syncNow(connectionId, owner);
  await watching.tick({ until: Date.now() + 10_000 });
  expect(changes.flatMap(change => change.records.map(record => [record.id, record.kind]))).toEqual([['2', 'changed']]);
  changes.length = 0;
  await watching.restart(connectionId, owner, 'contacts');
  await watching.tick({ until: Date.now() + 10_000 });
  expect(changes.flatMap(change => change.records)).toEqual([]);
});

test('a record changed just before a pass but visible only after it arrives with the next pass', async () => {
  // put record 9 with an update_time 5 seconds before the last pass started, after that pass has completed
  await worker.syncNow(connectionId, owner);
  await drain();
  expect((await world.rows(connectionId, 'contacts')).map(row => row.id)).toContain('9');
});

test('onChanges that throws leaves the bookmark where it was, and the page is delivered again', async () => {
  // a worker whose onChanges throws once on the second page of a fresh full pass
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ bookmark: bookmarkAfterFirstPage });
  // tick again: the second page's records arrive again
  expect(deliveredIds.filter(id => id === '3')).toHaveLength(2);
});

test('the same id twice in one page is saved once, with the later item', async () => {
  world.crm.pageSize = 10;
  world.crm.put('notes', { id: 1, text: 'first' });
  // make the fake answer the page with [{ id: 1, text: 'first' }, { id: 1, text: 'second' }]
  expect((await world.rows(connectionId, 'notes'))[0]?.payload).toMatchObject({ text: 'second' });
});

test('a NUL character in a string does not stop the stream', async () => {
  world.crm.put('notes', { id: 2, text: 'a\u0000b' });
  await worker.restart(connectionId, owner, 'notes');
  await drain();
  expect((await world.rows(connectionId, 'notes')).find(row => row.id === '2')?.payload).toMatchObject({ text: 'ab' });
});

test('keep: false stores ids and hashes with no payload', async () => {
  // a fresh connection and a worker with keep: false and an onChanges
  expect((await world.rows(connectionId, 'contacts')).every(row => row.payload === null)).toBe(true);
});

test('a turn stops after turnMs and the next one continues from the bookmark', async () => {
  // 20 contacts, pageSize 2, a worker with turnMs: 1 and a fake that answers after 5 ms
  expect((await worker.tick({ until: Date.now() + 10_000 })).turns).toBeGreaterThan(1);
  expect(await world.rows(connectionId, 'contacts')).toHaveLength(20);
  expect(new Set(world.crm.requests.map(request => request.query.get('cursor'))).size).toBe(world.crm.requests.length);   // no page fetched twice
});

test('a connection that is gone has its syncs and records removed at the next due time', async () => {
  await app.disconnect(connectionId, owner);
  await world.sql`update integrations.syncs set next_run_at = now() where connection_id = ${connectionId}`;
  await drain();
  expect(await world.sql`select 1 from integrations.records where connection_id = ${connectionId}`).toHaveLength(0);
});
```

- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement `tick` and the turn.** Keep the choice of pass a small pure function and test it in `src/sync.test.ts` with the four conditions above.
- [ ] **Step 4: Run to see them pass.** `pnpm check` too.
- [ ] **Step 5: Commit.**

```bash
git add src/sync.ts src/sync.test.ts e2e/sync.e2e.ts e2e/support/sync-world.ts
git commit -m "Save each synced page with its bookmark in one statement"
```

---

### Task 6: Deletions are found, and never invented

**Files:**
- Modify: `src/sync.ts`
- Test: `e2e/sync.e2e.ts`

**Interfaces:**
- Consumes: `toSweep`, `flagMissing`, `sweepCounts`, `goneIds`, `markDeleted`, `finishPass`, `confirm` from Task 3.
- Produces: the sweep, run when a full pass's last page is saved, and again whenever a claimed row has `pass = 'sweep'`:
  1. If the row is `incomplete`: `finishPass(claim, 0)`. Nothing is marked.
  2. `toSweep`. On a stream that is not `stable`, `flagMissing`.
  3. `sweepCounts`. If `gone > 20` and `gone > live * holdShare` (default 0.2) and `confirmedGeneration` is not this generation: `finishPass(claim, gone)` and emit `sync.deletions_held`.
  4. Otherwise, in batches of 1,000: `goneIds`; with `onChanges`, await it with `{ records: [], deleted: ids }`; `markDeleted`. Stop when `goneIds` is empty, then `finishPass(claim, 0)`.
- Produces: `confirmDeletions`, which calls `confirm`.

- [ ] **Step 1: Write the failing tests**

```ts
test('on a stable stream, a deleted record is marked after one complete full pass', async () => {
  world.crm.drop('contacts', 3);
  await worker.restart(connectionId, owner, 'contacts');
  await drain();
  const row = (await world.rows(connectionId, 'contacts')).find(found => found.id === '3');
  expect(row).toMatchObject({ deleted: true, payload: null });
  expect(deleted).toEqual(['3']);                         // onChanges received the id
});

test('on a stream not stated stable, it takes two full passes in a row', async () => {
  world.crm.drop('notes', 1);
  await worker.restart(connectionId, owner, 'notes');
  await drain();
  expect((await world.rows(connectionId, 'notes')).find(found => found.id === '1')?.deleted).toBe(false);
  await worker.restart(connectionId, owner, 'notes');
  await drain();
  expect((await world.rows(connectionId, 'notes')).find(found => found.id === '1')?.deleted).toBe(true);
});

test('a record missing from one pass and back in the next is not deleted', async () => { /* drop, full pass, put back, full pass: deleted false */ });

test('a full pass that fails part way marks nothing', async () => {
  world.crm.drop('contacts', 4);
  world.crm.failNext(500);                                // on the second page
  await worker.restart(connectionId, owner, 'contacts');
  await worker.tick({ until: Date.now() + 2000 });
  expect((await world.rows(connectionId, 'contacts')).some(found => found.deleted && found.id === '4')).toBe(false);
});

test('a pass with an item that has no id marks nothing', async () => { /* the fake returns one item without id: the others are saved, no row is deleted */ });

test('a deletion above the limit is held, raises the event, and confirmDeletions applies it', async () => {
  // 100 contacts synced, then 30 dropped
  await worker.restart(connectionId, owner, 'contacts');
  await drain();
  expect((await worker.status(connectionId, owner))[0]).toMatchObject({ state: 'held', heldDeletions: 30, live: 100 });
  expect(events).toContainEqual(expect.objectContaining({ type: 'sync.deletions_held', count: 30 }));
  world.crm.put('contacts', { id: 1, name: 'still updating' });
  await worker.syncNow(connectionId, owner);
  await drain();
  expect((await world.rows(connectionId, 'contacts'))[0]?.payload).toMatchObject({ name: 'still updating' });
  expect(await worker.confirmDeletions(connectionId, owner, 'contacts')).toBe(true);
  await drain();
  expect((await worker.status(connectionId, owner))[0]).toMatchObject({ state: 'idle', heldDeletions: 0, live: 70, deleted: 30 });
});

test('20 deletions out of 100 are not held, and neither are 21 out of 200', async () => { /* both applied without a hold */ });

test('a held deletion is applied by a later full pass that is back under the limit', async () => { /* put 25 of the 30 back, full pass: state idle, deleted 5 */ });

test('a deleted record that comes back is delivered as new', async () => {
  world.crm.put('contacts', { id: 3, name: 'back' });
  await worker.syncNow(connectionId, owner);
  await drain();
  expect(kinds).toContainEqual(['3', 'new']);
  expect((await world.rows(connectionId, 'contacts')).find(found => found.id === '3')).toMatchObject({ deleted: false });
});

test('a sweep interrupted after its first batch finishes on the next turn and marks nothing twice', async () => {
  // 2,500 records, all dropped, confirmed; onChanges throws on its second deleted batch
  // after the next tick: 2,500 deleted, and each id was marked once (changed_at of the first 1,000 did not move)
});
```

- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement the sweep.**
- [ ] **Step 4: Run to see them pass.** `pnpm check` too.
- [ ] **Step 5: Commit.**

```bash
git add src/sync.ts e2e/sync.e2e.ts
git commit -m "Mark records deleted only after a complete full pass, and hold large deletions"
```

---

### Task 7: When something goes wrong

**Files:**
- Modify: `src/sync.ts`
- Test: `e2e/sync.e2e.ts`, `src/sync.test.ts`

**Interfaces:**
- Produces: one pure function, `outcomeOf(error, row): { state?: SyncState; reason: SyncReason; retryMs: number; counted: boolean; restart?: true }`, and a turn that catches every error and calls `fail` with it. The table, where the first row that fits wins:

| What was thrown or found | Outcome |
|---|---|
| `ProviderHttpError` with code `rate_limited` | reason `rate_limited`, wait `retryAfterMs` or 60,000, not counted |
| `ProviderHttpError` with code `unavailable` | reason `provider_unavailable`, counted, growing wait |
| `RefreshBusy` | reason `provider_unavailable`, wait 5,000, not counted |
| `GrantRevoked`, or the connection's status is `needs_reauth` (checked before any provider call) | state `blocked`, reason `reconnect_needed`, wait 900,000, not counted |
| The row's provider or stream is not in `sources` | state `blocked`, reason `stream_unknown`, wait 900,000, not counted |
| `TypeError` whose message is `from_invalid` | reason `provider_error`, wait 0, not counted, `restart` |
| Any other `ProviderHttpError`, when `attempts` is already 2 and the bookmark's `page` is not null | reason `provider_error`, wait 0, counted, `restart` |
| Any other `ProviderHttpError` | reason `provider_error`, counted, growing wait |
| The page had items and none had an id | state `failing`, reason `id_missing`, wait 3,600,000, counted |
| `onChanges` threw | state `failing`, reason `destination_failed`, counted, growing wait |
| Anything else | rethrown after `yieldTurn`: it is a bug, not a provider failure |

  - A growing wait is `min(3_600_000, 30_000 * 2 ** attempts)`, multiplied by a random factor from 0.5 to 1.
  - `fail` turns the state to `failing` when `attempts` reaches 5.
  - Emits `sync.failing` when the state becomes `failing`, `sync.blocked` when it becomes `blocked`, and `sync.recovered` on the first saved page or finished pass after either.

- [ ] **Step 1: Write the failing tests**

In `src/sync.test.ts`, one `test.each` over the table above for `outcomeOf`, with the wait checked as a range.

In `e2e/sync.e2e.ts`:

```ts
test('a rate limit runs again after the stated wait and is not counted', async () => {
  world.crm.failNext(429, { 'retry-after': '120' });      // longer than the fake entry's maximum wait, so the client gives up at once
  await worker.syncNow(connectionId, owner);
  await drain();
  const row = await world.syncRow(connectionId, 'contacts');
  expect(row).toMatchObject({ reason: 'rate_limited', attempts: 0, state: 'syncing' });
  expect(Date.parse(String(row.next_run_at)) - Date.now()).toBeGreaterThan(100_000);
});

test('five failures in a row make the stream failing, and it is still retried', async () => {
  // the fake answers 500 until told otherwise; force the row due and tick, five times
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'failing', reason: 'provider_unavailable', attempts: 5 });
  expect(events.filter(event => event.type === 'sync.failing')).toHaveLength(1);
  // the fake recovers; force due; tick
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'idle', reason: null, attempts: 0 });
  expect(events.at(-2)).toMatchObject({ type: 'sync.recovered' });
});

test('a needs_reauth connection causes no provider calls, and resumes after a reconnect', async () => {
  await app.markNeedsReauth(connectionId, owner);
  const before = world.crm.requests.length;
  await worker.syncNow(connectionId, owner);
  await drain();
  expect(world.crm.requests).toHaveLength(before);
  expect((await worker.status(connectionId, owner))[0]).toMatchObject({ state: 'blocked', reason: 'reconnect_needed' });
  // reconnect the same connection with keyConnect, force the row due, tick
  expect((await worker.status(connectionId, owner))[0]).toMatchObject({ state: 'idle' });
});

test('a refused bookmark leads to a full pass without a person', async () => {
  await world.sql`update integrations.syncs set bookmark = '{"page":"x","call":"0000000000000000"}', pass = 'changes' where connection_id = ${connectionId} and stream = 'contacts'`;
  await world.sql`update integrations.syncs set next_run_at = now() where connection_id = ${connectionId}`;
  await drain();
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'idle', pass: null });
});

test('a cursor the provider rejects three times leads to a full pass without a person', async () => {
  // mid-pass, the fake answers 400 to that cursor every time; force due and tick three times; then the fake answers normally
  expect(Number((await world.syncRow(connectionId, 'contacts')).generation)).toBe(generationBefore + 1);
  expect(await world.rows(connectionId, 'contacts')).toHaveLength(total);
});

test('a provider that is down three times mid-pass does not lose the bookmark', async () => { /* 503 three times: bookmark unchanged, pass still 'full' */ });

test('a stream that is no longer in sources is blocked and the worker goes on', async () => {
  const fewer = world.worker({ sources: [] });
  await world.sql`update integrations.syncs set next_run_at = now() where connection_id = ${connectionId}`;
  await fewer.tick({ until: Date.now() + 2000 });
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'blocked', reason: 'stream_unknown' });
});

test('events carry ids and counts and no record contents', () => {
  expect(JSON.stringify(events)).not.toContain('gold');
});
```

- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement `outcomeOf` and the catch in the turn.**
- [ ] **Step 4: Run to see them pass.** `pnpm check` too.
- [ ] **Step 5: Commit.**

```bash
git add src/sync.ts src/sync.test.ts e2e/sync.e2e.ts
git commit -m "Give every sync failure a reason, a wait and a way back"
```

---

### Task 8: Many workers, fair turns, a clean stop

**Files:**
- Modify: `src/sync.ts`
- Create: `e2e/sync-workers.e2e.ts`, `e2e/support/sync-child.mjs`

**Interfaces:**
- Produces: `run(signal)`. It keeps up to `concurrency` turns running. When nothing is due it waits `pollMs`, and stops waiting at once on abort. On abort it claims nothing more, lets each running turn finish the page in flight and save it, calls `yieldTurn` for each, and resolves. It does not abort a provider request that is in flight.
- Produces: the heartbeat. While a turn waits on a page or on `onChanges`, it calls `heartbeat` every `claimMs / 3`. If `heartbeat` answers `false`, the claim is lost: the turn's own `AbortController` aborts the walk and nothing more is written.
- `tick` runs turns one at a time; only `run` uses `concurrency`.
- `e2e/support/sync-child.mjs` imports the built package, builds the same app and worker from `DATABASE_URL` and `FAKE_ORIGIN` in its environment, and calls `run`. Its `fetch` sends each provider request to `FAKE_ORIGIN`, keeping path and query. The test serves the fake CRM there with `node:http`.

- [ ] **Step 1: Write the failing tests in `e2e/sync-workers.e2e.ts`**

```ts
test('two workers on one stream: one runs it', async () => {
  // 40 contacts, pageSize 2; two workers with run(); wait for state idle; abort both
  expect(new Set(world.crm.requests.map(request => request.query.get('cursor'))).size).toBe(world.crm.requests.length);
  expect(await world.rows(connectionId, 'contacts')).toHaveLength(40);
});

test('a worker that lost its claim writes nothing', async () => {
  // worker A with claimMs: 300 and a fake that holds A's second page for 1,000 ms while heartbeats are refused
  // (the test sets claimed_by to another id by SQL); A's page arrives after that
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ bookmark: bookmarkBeforeTheLatePage });
  expect(await world.rows(connectionId, 'contacts')).toHaveLength(rowsBeforeTheLatePage);
});

test('a worker killed with SIGKILL mid-pass is replaced within the claim time', async () => {
  // 200 contacts; spawn sync-child.mjs with claimMs 1,500 in its config; when 20 rows exist, child.kill('SIGKILL')
  // then a worker in this process runs; wait for state idle
  const rows = await world.rows(connectionId, 'contacts');
  expect(rows.map(row => row.payload)).toEqual(expectedFromTheFake);
  expect(Date.now() - killedAt).toBeLessThan(1500 + 5000);
}, 30_000);

test('an onChanges slower than the claim keeps the claim', async () => {
  // claimMs: 300, onChanges that takes 1,000 ms once; a second worker runs beside it
  expect(deliveredPages).toBe(pagesOfTheStream);          // no page delivered by both workers
});

test('one stream of 500 pages and 50 small streams of other tenants, on 2 workers: every small stream finishes first', async () => {
  // turnMs: 200, a fake that answers each page after 5 ms; the large stream is enabled first
  // record Date.now() for each sync.pass_completed event: largeFinishedAt for the large stream, smallFinishedAt for the others
  expect(smallFinishedAt).toHaveLength(50);
  expect(Math.max(...smallFinishedAt)).toBeLessThan(largeFinishedAt);
}, 60_000);

test('on abort, the page in flight is saved, the claims are released, and run resolves', async () => {
  const stop = new AbortController();
  const running = worker.run(stop.signal);
  // when the fake has received a request it holds for 300 ms: stop.abort()
  await expect(running).resolves.toBeUndefined();
  expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ claimed_by: null });
  expect((await world.rows(connectionId, 'contacts')).length).toBe(recordsServedSoFar);
});

test('syncNow makes an idle stream run at the next poll', async () => {
  // worker running with pollMs: 100; stream idle and due in an hour
  await worker.syncNow(connectionId, owner, ['contacts']);
  await waitFor(() => world.crm.requests.length > before, 2000);
});

test('20 turns on one connection share its pace', async () => {
  // a source with minIntervalMs: 100, 20 streams of one connection, concurrency 20, postgresKeys with pace
  // no second of the run has more than 11 provider requests
});
```

- [ ] **Step 2: Run to see them fail.** `pnpm build && pnpm exec vitest run --config e2e/vitest.config.ts e2e/sync-workers.e2e.ts`.
- [ ] **Step 3: Implement `run` and the heartbeat.**
- [ ] **Step 4: Run to see them pass,** three times in a row, to catch a timing-dependent test. `pnpm check` too.
- [ ] **Step 5: Commit.**

```bash
git add src/sync.ts e2e/sync-workers.e2e.ts e2e/support/sync-child.mjs e2e/support/sync-world.ts
git commit -m "Run sync on many workers with fair turns and a clean stop"
```

---

### Task 9: The HubSpot source

**Files:**
- Modify: `src/hubspot/hubspot.ts`, `src/hubspot/fake.ts` (the fake answers a property list and honours the search filters the source sends)
- Modify: `src/catalogue/hubspot.ts` only if listing properties needs a scope the entry does not ask for
- Test: `src/hubspot/hubspot.test.ts`
- Docs: `docs/modules/hubspot.md`

**Interfaces:**
- Consumes: `Source`, `StreamInput`, `StreamPage` from `src/sync-source.ts`.
- Produces: `hubspotCrm(options?: { properties?: Partial<Record<HubSpotObject, readonly string[]>> }): Source<typeof hubspot>`, with streams `contacts`, `companies` and `deals`. Each has `changes: true` and `stable: true`. The source has `minIntervalMs: 200`.
- It calls HubSpot through the opened client's `request`, so the token and the pace come from the connection. It uses the same search call as `search` in this file: ascending `hs_object_id`, a `GT` filter on the last id, `PAGE_SIZE` records, and a `GTE` filter on `DATE_PROPERTY[object]` for a changes pass.
- Bookmarks, in the `Checkpoint` type:
  - during a pass: `{ page: <last id>, started: <time>, since?: <time> }`
  - after a pass: `{ page: null, since: <the pass's started> }`
  - `started` is the time the pass's first request was sent, minus one second, as `YYYY-MM-DDTHH:MM:SSZ`.
  - `from: null` reads everything. A `from` with `since` filters from `since` minus `lookbackMs`.
- Properties: with no list from the app, one request per `pages()` call reads the object's property names and the search asks for all of them. With a list from the app, no such request is made.
- Each raw item is HubSpot's own, with one change: properties whose value is `null` or `''` are left out, so a new empty property does not change any hash.
- Before writing: confirm from HubSpot's own reference, and cite the URL in a comment beside each, (a) the path and the scope of the property list call, (b) the per-second limit of the search endpoints, which sets `minIntervalMs`, and (c) whether a search request caps the number of properties. If it does, split the list, send one search per part with the same filters, and merge the parts by id.

- [ ] **Step 1: Write the failing tests in `src/hubspot/hubspot.test.ts`**, on the module's fake:

```ts
test('a full pass pages by ascending id and ends with a bookmark that a changes pass can start from', async () => {
  // 450 contacts in the fake
  const pages = await collect(source.streams.contacts.pages(client, { args: {}, from: null, lookbackMs: 300_000, signal }));
  expect(pages.map(page => page.raw.length)).toEqual([200, 200, 50]);
  expect(pages[0]?.next).toMatchObject({ page: lastIdOfFirstPage, started: expect.stringMatching(/Z$/u) });
  expect(pages.at(-1)).toMatchObject({ done: true, next: { page: null, since: pages[0]?.next?.started } });
  expect(searches.every(search => search.sorts[0].propertyName === 'hs_object_id')).toBe(true);
});

test('a changes pass filters from the saved time minus the lookback', async () => {
  await collect(source.streams.contacts.pages(client, { args: {}, from: { page: null, since: '2026-01-01T10:00:00Z' }, lookbackMs: 300_000, signal }));
  expect(searches[0].filterGroups[0].filters).toContainEqual({ propertyName: 'lastmodifieddate', operator: 'GTE', value: String(Date.parse('2026-01-01T09:55:00Z')) });
});

test('resuming mid-pass continues after the saved id with the same filter', async () => { /* from: { page: '200', started, since } */ });

test('every property of the account is asked for, including custom ones, and empty values are left out', async () => {
  // the fake has properties email, firstname, my_custom; one contact has my_custom: 'x', firstname: null, email: ''
  expect(searches[0].properties).toEqual(expect.arrayContaining(['email', 'firstname', 'my_custom']));
  expect(pages[0]?.raw[0]).toMatchObject({ id: '1', properties: { my_custom: 'x' } });
  expect(Object.keys((pages[0]?.raw[0] as { properties: object }).properties)).not.toContain('firstname');
});

test('a list from the app is used as given, with no property request', async () => { /* hubspotCrm({ properties: { contacts: ['email'] } }) */ });

test('deals filter on hs_lastmodifieddate', async () => { /* the GTE filter names hs_lastmodifieddate */ });
```

- [ ] **Step 2: Run to see them fail.** `pnpm exec vitest run src/hubspot/hubspot.test.ts`.
- [ ] **Step 3: Implement `hubspotCrm`.**
- [ ] **Step 4: Run to see them pass.** `pnpm check` too.
- [ ] **Step 5: Docs and commit.** `docs/modules/hubspot.md`: a section "Sync" with the three streams, the property rule, and the two-line setup.

```bash
git add src/hubspot/hubspot.ts src/hubspot/fake.ts src/hubspot/hubspot.test.ts docs/modules/hubspot.md
git commit -m "Add a HubSpot source for contacts, companies and deals"
```

---

### Task 10: Pipedrive lists can read only what changed

**Files:**
- Modify: `src/catalogue/pipedrive.ts:19,24,25` (`persons.list`, `organizations.list`, `deals.list`)
- Regenerate: `pnpm providers` (the providers page snapshot)

**Interfaces:**
- Produces: on each of the three lists, a parameter `updated_since: { in: 'query', type: 'string', description: 'RFC 3339 with no fractional seconds, such as 2025-01-01T10:20:00Z.' }` and `since: { param: 'updated_since' }`.
- Source read on 2026-12-25: `https://developers.pipedrive.com/docs/api/v1/Persons#getPersons` lists `updated_since` ("only persons with an `update_time` later than or equal to this time") beside `cursor`. Check the Organizations and Deals pages state the same before adding it to them; leave out any list whose page does not.

- [ ] **Step 1: Add the parameter and `since` to the three operations.**
- [ ] **Step 2: Run the entry's checks.** `pnpm providers && pnpm check`. Expected: PASS; the client's own rule (`since_unplaced`) accepts a `since` on cursor paging.
- [ ] **Step 3: Run the entry sweep.** `pnpm build && pnpm exec vitest run --config e2e/vitest.config.ts e2e/sweep.e2e.ts -t pipedrive`. Expected: PASS.
- [ ] **Step 4: Commit.**

```bash
git add src/catalogue/pipedrive.ts docs/providers.md docs/providers
git commit -m "Let Pipedrive's person, organization and deal lists read only what changed"
```

---

### Task 11: Docs, the roadmap, and the whole suite

**Files:**
- Modify: `docs/modules/sync.md`, `ROADMAP.md:15`, `CHANGELOG.md`
- Check: `package.json` exports, `scripts/consumer.mjs`

- [ ] **Step 1: Write `docs/modules/sync.md`.** Keep the existing `sync()` sections. Add, in this order: the three-line setup, with a Pipedrive source built by `catalogueSource(pipedrive, { contacts: { operation: 'persons.list' }, companies: { operation: 'organizations.list' }, deals: { operation: 'deals.list' } })`; the two tables and how an app reads what changed (`changed_at`); the defaults from "Global Constraints"; `syncNow` and calling it from a webhook handler; `tick` for cron and serverless; the deletion rules; the status states and reasons; the failure table; the cost of the shared pace. Plain words, no links to files that do not exist.
- [ ] **Step 2: `ROADMAP.md`.** Line 15 becomes "Hosted service or dashboard." The scheduler and the record store are no longer "Not planned".
- [ ] **Step 3: `CHANGELOG.md`,** under "Unreleased": "`0-integrations/sync` has `syncWorker`: it keeps a connection's records in `integrations.records`, marks deletions, and reports why a stream is stale. Needs `postgres-005.sql`. `0-integrations/hubspot` has `hubspotCrm`. Pipedrive's lists read only what changed."
- [ ] **Step 4: Run everything.**

Run: `pnpm check && pnpm e2e && pnpm consumer`
Expected: all pass. The 14 lines of the spec's "Done when" each have a passing test: lines 1, 2, 8, 11 and 13 in `e2e/sync-workers.e2e.ts`; line 6 there and in plan 2's `e2e/pace.e2e.ts`; lines 3, 4, 5, 7, 9, 10 and 12 in `e2e/sync.e2e.ts`.

- [ ] **Step 5: Commit and stop the test services.**

```bash
git add docs/modules/sync.md ROADMAP.md CHANGELOG.md
git commit -m "Document the sync worker and take it off the not-planned list"
docker stop integrations-pg integrations-redis
```
