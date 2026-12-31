# Sync 2 of 3: processes share the pace. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Any number of processes calling a provider for one connection together stay under the declared request interval.

**Architecture:** Today the pacing clock is a variable inside each HTTP client (`src/http.ts`, `nextSend`), and `open()` builds a new client on every call, so ten jobs send at ten times the declared rate. This plan moves the same rule, `next = max(next, now) + interval`, into the `Keys` store as one atomic step on the store's own clock. The HTTP client asks the store how long to wait before each send.

**Tech Stack:** TypeScript, Node 22+, pnpm, Vitest, Postgres, Redis (Lua through `EVAL`).

**Spec:** `docs/superpowers/specs/2026-12-24-sync-engine-design.md`, section "Part 2: processes share the pace".

## Global Constraints

- One pull request for this plan, on a branch that starts from plan 1's branch.
- No new runtime dependency.
- Additive: a client with no `pace` paces with its local clock exactly as today. No entry's `minIntervalMs` changes.
- A store error fails the call. There is no fall back to unpaced sending.
- The pace is one atomic step in the store: one SQL statement on Postgres, one Lua script on Redis. Never a read followed by a write.
- The library never creates tables. This plan ships `src/postgres-004.sql`; the app applies it.
- Postgres file rules: `timestamptz`, `create table if not exists`, no I/O between begin and commit.
- No `any`, no non-null `!`, no `eslint-disable`.
- `pnpm check` passes before every commit. `pnpm e2e` passes before the last one.
- Test services, started once for Tasks 2, 3 and 6 and stopped when the plan ends:

  ```bash
  docker run --rm -d --name integrations-pg -e POSTGRES_PASSWORD=postgres -p 54329:5432 postgres:17
  docker run --rm -d --name integrations-redis -p 63799:6379 redis:7
  export INTEGRATIONS_TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/postgres
  export INTEGRATIONS_TEST_REDIS_URL=redis://127.0.0.1:63799
  # when the plan ends:
  docker stop integrations-pg integrations-redis
  ```

- The suite's Redis connection (`e2e/support/redis.ts`) reads only simple strings, errors and bulk strings. A script must answer with a string, never a Lua number.
- Commit messages are one plain sentence and end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Review Focus

1. Clock skew between app servers: the wait is computed on the store's clock (`clock_timestamp()`, Redis `TIME`), never on `Date.now()`.
2. A hold shorter than the wait already reserved must not shorten it.
3. A connection with no declared interval must make no store call.
4. An aborted request must stop waiting at once and must not send.
5. A pace row whose time has passed means the same as no row, so pruning it is safe.

Each line has a test in the task that owns the code: 1 and 2 in Task 1 (contract), 3 in Task 5, 4 in Task 4, 5 in Task 2.

---

### Task 1: The `pace` contract, in memory

**Files:**
- Modify: `src/credentials.ts:13-18` (the `Keys` interface)
- Modify: `src/testing.ts` (`memoryKeys` at line 632, `checkKeys` at line 663)
- Test: `src/handler.test.ts` (it already runs `checkKeys` on `memoryKeys`; find that test and keep it the caller)

**Interfaces:**
- Produces, on `Keys`: `pace?(key: string, intervalMs: number, holdMs?: number): Promise<number>`.
  - Without `holdMs`: answers how many milliseconds the caller must wait before sending, then reserves the next slot. `wait = max(0, next - now)`, then `next = max(next, now) + intervalMs`.
  - With `holdMs`: sets `next = max(next, now + holdMs)`, reserves nothing, answers `0`.
  - `intervalMs` and `holdMs` are whole numbers from 1 to 86,400,000. Anything else rejects with `new TypeError('pace_invalid')`.
- Produces: `memoryKeys()` returns `Required<Keys>`, so it has `pace`.

- [ ] **Step 1: Write the failing contract checks in `checkKeys`**

Add this block at the end of `checkKeys`, in the file's own `ok(...)` style. It runs only when the store has `pace`.

```ts
if (keys.pace) {
  const pace = keys.pace.bind(keys);
  ok(await pace(key('pace'), 200) === 0, 'the first send on a new pace key had to wait');
  const second = await pace(key('pace'), 200);
  ok(second > 100 && second <= 200, 'the second send did not wait about one interval');
  ok(await pace(key('other'), 200) === 0, 'one pace key slowed another');
  const waits = (await Promise.all(Array.from({ length: 8 }, () => pace(key('crowd'), 100)))).sort((a, b) => a - b);
  ok(waits.every((wait, at) => wait >= at * 100 - 50 && wait <= at * 100 + 50), 'sends at once did not each get their own slot');
  ok(await pace(key('hold'), 100, 1000) === 0, 'a hold made its own caller wait');
  const held = await pace(key('hold'), 100);
  ok(held > 800 && held <= 1000, 'a hold did not push the next send back');
  await pace(key('hold'), 100, 50);
  ok(await pace(key('hold'), 100) > 800, 'a shorter hold shortened the wait');
  for (const bad of [0, -1, 1.5, 86_400_001, Number.NaN]) {
    ok(await pace(key('bad'), bad).then(() => false, (error: unknown) => error instanceof TypeError && error.message === 'pace_invalid'), 'an invalid interval was accepted');
    ok(await pace(key('bad'), 100, bad).then(() => false, (error: unknown) => error instanceof TypeError && error.message === 'pace_invalid'), 'an invalid hold was accepted');
  }
}
```

- [ ] **Step 2: Run to see it fail**

Run: `pnpm exec tsc --noEmit`
Expected: FAIL, `pace` does not exist on `Keys`.

- [ ] **Step 3: Add `pace` to `Keys` and to `memoryKeys`**

`memoryKeys` keeps a second `Map<string, number>` of `next` times and applies the rule above with `Date.now()`.

- [ ] **Step 4: Run to see it pass**

Run: `pnpm exec vitest run src/handler.test.ts -t checkKeys` (or the name of the test that calls `checkKeys(memoryKeys())`)
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/credentials.ts src/testing.ts
git commit -m "Add a shared pace to the Keys contract, with the in-memory version"
```

---

### Task 2: The pace on Postgres

**Files:**
- Create: `src/postgres-004.sql`
- Modify: `src/postgres.ts:94-117` (`postgresKeys`)
- Modify: `package.json` (`exports` gains `"./postgres-004.sql": "./dist/postgres-004.sql"`; `src/exports.test.ts` requires it)
- Modify: `e2e/support/database.ts:12` (the `SCHEMA` list gains `'postgres-004.sql'`)
- Modify: `src/handler.test.ts:494` (the PGlite test applies the new file too)
- Docs: `docs/modules/postgres.md` (section "Migrations")

**Interfaces:**
- Consumes: the `pace` contract from Task 1.
- Produces: table `integrations.paces (key text primary key, next_at timestamptz not null)`.
- Produces: `postgresKeys(query).pace`, and `prune()` also deletes pace rows whose `next_at` has passed and counts them.

- [ ] **Step 1: Write `src/postgres-004.sql`**

```sql
-- Apply after postgres-003.sql. One row per paced connection: when its next request may leave.
create table if not exists integrations.paces (
  key     text primary key,
  next_at timestamptz not null
);
create index if not exists paces_next_at on integrations.paces (next_at);
```

- [ ] **Step 2: Add the file to the two test schemas, and run to see the contract fail**

Add it to `SCHEMA` in `e2e/support/database.ts` and to the PGlite test in `src/handler.test.ts`.

Run: `pnpm exec vitest run src/handler.test.ts -t PGlite`
Expected: FAIL at the type level, because `postgresKeys` returns `Required<Keys>` and has no `pace`.

- [ ] **Step 3: Implement `pace` in `postgresKeys`**

Validate first, as `add` validates its TTL. Then one statement each:

```sql
-- reserve a slot; $1 key, $2 interval in ms
insert into integrations.paces as p (key, next_at)
values ($1, clock_timestamp() + $2::integer * interval '1 millisecond')
on conflict (key) do update
  set next_at = greatest(p.next_at, clock_timestamp()) + $2::integer * interval '1 millisecond'
returning greatest(0, ceil(extract(epoch from (next_at - clock_timestamp())) * 1000)::integer - $2::integer) as wait

-- hold; $1 key, $2 hold in ms
insert into integrations.paces as p (key, next_at)
values ($1, clock_timestamp() + $2::integer * interval '1 millisecond')
on conflict (key) do update set next_at = greatest(p.next_at, excluded.next_at)
```

`prune()` gains a second `delete ... where next_at <= statement_timestamp()` in the same statement and answers the sum of both counts.

- [ ] **Step 4: Run to see the contract pass on PGlite and on a real server**

Run: `pnpm exec vitest run src/handler.test.ts -t PGlite`
Expected: PASS.

Run: `pnpm build && pnpm exec vitest run --config e2e/vitest.config.ts e2e/postgres.e2e.ts`
Expected: PASS. That file already calls `checkKeys` on a real server.

- [ ] **Step 5: Add one test to `e2e/postgres.e2e.ts` for pruning**

```ts
test('prune removes a pace row whose time has passed and keeps one that has not', async () => {
  const [past, ahead] = [`pace:${randomUUID()}`, `pace:${randomUUID()}`];
  await keys.pace(past, 1);
  await keys.pace(ahead, 1, 60_000);
  await sleep(20);
  await keys.prune();
  const rows = await pool`select key from integrations.paces where key in (${past}, ${ahead})`;
  expect(rows.map(row => row.key)).toEqual([ahead]);
});
```

Run it. Expected: PASS.

- [ ] **Step 6: Docs and commit**

`docs/modules/postgres.md`, "Migrations": name `postgres-004.sql` and what it adds. State the cost: one round trip per provider request on a paced connection.

```bash
git add src/postgres-004.sql src/postgres.ts package.json e2e/support/database.ts e2e/postgres.e2e.ts src/handler.test.ts docs/modules/postgres.md
git commit -m "Keep the shared pace in Postgres"
```

---

### Task 3: The pace on Redis

**Files:**
- Modify: `src/redis.ts`
- Test: `e2e/redis.e2e.ts` (it already calls `checkKeys` on a real Redis)
- Docs: `docs/modules/redis.md` (section "Notes & production settings")

**Interfaces:**
- Consumes: the `pace` contract from Task 1.
- Produces: `redisKeys(command, prefix)` returns `Keys & Required<Pick<Keys, 'get' | 'pace'>>`.

- [ ] **Step 1: Run the Redis suite to see the contract skip `pace`, then make the return type require it**

Change the return type first.

Run: `pnpm exec tsc --noEmit`
Expected: FAIL, `pace` is missing from the returned object.

- [ ] **Step 2: Implement `pace` as one script**

Validate in TypeScript first. The script, called with `EVAL <script> 1 <prefix + key> <intervalMs> [holdMs]`:

```lua
local t = redis.call('TIME')
local now = t[1] * 1000 + math.floor(t[2] / 1000)
local next = tonumber(redis.call('GET', KEYS[1])) or 0
local wait = 0
if ARGV[2] then
  next = math.max(next, now + tonumber(ARGV[2]))
else
  wait = math.max(0, next - now)
  next = math.max(next, now) + tonumber(ARGV[1])
end
redis.call('SET', KEYS[1], string.format('%.0f', next), 'PX', next - now + 1000)
return string.format('%.0f', wait)
```

The key expires one second after its time passes, so Redis needs no pruning. Read the reply with the file's `valueOf` and turn it into a number; a reply that is not a string of digits throws `redis_reply_unexpected`.

- [ ] **Step 3: Run to see it pass on a real Redis**

Run: `pnpm build && pnpm exec vitest run --config e2e/vitest.config.ts e2e/redis.e2e.ts`
Expected: PASS.

- [ ] **Step 4: Docs and commit**

`docs/modules/redis.md`: one line that `redisKeys` has `pace`, and that Redis suits large fleets better than Postgres for it.

```bash
git add src/redis.ts docs/modules/redis.md
git commit -m "Keep the shared pace in Redis"
```

---

### Task 4: The HTTP client waits on the shared pace

**Files:**
- Modify: `src/http.ts:377-383` (`HttpOptions`), `src/http.ts:399-406` (the local `pace`), and the retry branch near `src/http.ts:476-484`
- Modify: `src/client.ts:225-234` (pass the option through to `createClient`)
- Test: `src/http.test.ts` (beside the existing `minIntervalMs: 200` test at line 228)
- Docs: `docs/modules/client.md` (section "Options")

**Interfaces:**
- Produces, on `HttpOptions` and so on `ClientOptions`: `pace?: ((holdMs?: number) => Promise<number>) | undefined`.
  - Called with no argument before every attempt. The client sleeps for the answer, then sends.
  - Called with the wait in milliseconds whenever the provider answers with a rate limit, whether the client retries or gives up.
  - When `pace` is given, the local clock is not used.

- [ ] **Step 1: Write the failing tests in `src/http.test.ts`**

```ts
test('a client with a pace waits for it before each send and does not use its local clock', async () => {
  const waits = [0, 120];
  const asked: (number | undefined)[] = [];
  const sent: number[] = [];
  const http = createClient(entry, { token: 'k', minIntervalMs: 5000,
    pace: holdMs => { asked.push(holdMs); return Promise.resolve(waits.shift() ?? 0); },
    fetch: () => { sent.push(Date.now()); return Promise.resolve(Response.json({})); } });
  await http.json('/a');
  await http.json('/b');
  expect(asked).toEqual([undefined, undefined]);
  expect((sent[1] ?? 0) - (sent[0] ?? 0)).toBeGreaterThanOrEqual(110);
  expect((sent[1] ?? 0) - (sent[0] ?? 0)).toBeLessThan(1000);
});

test('a rate limit that is retried pushes the shared pace by the stated wait', async () => {
  // first answer: 429 with retry-after: 1; second answer: 200
  expect(asked).toEqual([undefined, 1000, undefined]);
});

test('a rate limit that is not retried pushes the shared pace too', async () => {
  // every answer: 429 with retry-after: 2, on a call that may not retry
  await expect(call).rejects.toMatchObject({ code: 'rate_limited' });
  expect(asked.at(-1)).toBe(2000);
});

test('a pace that fails fails the call, and nothing is sent', async () => {
  const fetch = vi.fn();
  const http = createClient(entry, { token: 'k', pace: () => Promise.reject(new Error('store down')), fetch });
  await expect(http.json('/a')).rejects.toThrow('store down');
  expect(fetch).not.toHaveBeenCalled();
});

test('an aborted call stops waiting on the pace and does not send', async () => {
  // pace answers 5000; abort after 20 ms
  await expect(call).rejects.toMatchObject({ code: 'unavailable' });
  expect(fetch).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run to see them fail**

Run: `pnpm exec vitest run src/http.test.ts -t pace`
Expected: FAIL.

- [ ] **Step 3: Implement**

- `pace(signal)` in `createClient`: when `input.pace` is given, `const gap = await input.pace()` and sleep for it with the existing abortable `sleep`. Otherwise the local rule stays as it is.
- Where a rate-limited answer is retried, call `input.pace?.(waitMs)` with the same wait the client is about to sleep.
- Where a rate-limited answer becomes a `ProviderHttpError('rate_limited', ...)` with a `retryAfterMs`, call `input.pace?.(retryAfterMs)` before it is thrown. A rate limit with no stated wait holds for the entry's `retry.defaultWaitMs`.
- `client()` in `src/client.ts` reads `pace` from its options and hands it to `createClient`.

- [ ] **Step 4: Run to see them pass, then the whole file**

Run: `pnpm exec vitest run src/http.test.ts src/client.test.ts`
Expected: PASS.

- [ ] **Step 5: Docs and commit**

`docs/modules/client.md`, "Options": the `pace` option, in two sentences.

```bash
git add src/http.ts src/client.ts src/http.test.ts docs/modules/client.md
git commit -m "Let an HTTP client wait on a shared pace"
```

---

### Task 5: `open()` uses the store's pace

**Files:**
- Modify: `src/handler.ts:57-59` (the `Integrations` type) and `src/handler.ts:435-474` (`open`)
- Test: `src/handler.test.ts`
- Docs: `docs/modules/handler.md` (section "`open`, `disconnect` & lifecycle helpers"), `docs/modules/credentials.md` (section "The `Keys` contract")

**Interfaces:**
- Produces: `open(entry, connectionId, owner, options?: { minIntervalMs?: number })`. `options.minIntervalMs` overrides the entry's value for that client.
- The pace key is `` `pace:${entry.id}:${connectionId}` ``.
- `open()` passes `pace` to the client only when the store has `pace` and the interval (the option, else the entry's) is greater than 0.

- [ ] **Step 1: Write the failing tests in `src/handler.test.ts`**

Use the file's existing helpers to make an app with `memoryKeys()` and one connected key-auth connection.

```ts
test('two clients opened for one connection share its pace', async () => {
  // entry with http.minIntervalMs: 150; record the time of each provider request
  const [first, second] = await Promise.all([app.open(entry, id, owner), app.open(entry, id, owner)]);
  await Promise.all([first?.json('/a'), second?.json('/b')]);
  expect(Math.abs((sent[1] ?? 0) - (sent[0] ?? 0))).toBeGreaterThanOrEqual(140);
});

test('the fourth argument of open overrides the entry interval', async () => {
  // entry with no minIntervalMs; open(entry, id, owner, { minIntervalMs: 150 }) twice
  expect(Math.abs((sent[1] ?? 0) - (sent[0] ?? 0))).toBeGreaterThanOrEqual(140);
});

test('a connection with no interval makes no pace call', async () => {
  const keys = memoryKeys();
  const pace = vi.spyOn(keys, 'pace');
  // entry with no minIntervalMs; open and call once
  expect(pace).not.toHaveBeenCalled();
});

test('a store with no pace keeps the local clock', async () => {
  const { pace: _pace, ...keys } = memoryKeys();
  // entry with http.minIntervalMs: 150; one client, two calls
  expect((sent[1] ?? 0) - (sent[0] ?? 0)).toBeGreaterThanOrEqual(140);
});
```

- [ ] **Step 2: Run to see them fail**

Run: `pnpm exec vitest run src/handler.test.ts -t pace`
Expected: FAIL.

- [ ] **Step 3: Implement in `open`**

Work out the interval once, build `pace` when the conditions hold, and add `pace` and `minIntervalMs` to each of the three `client(provider, { ... })` calls in `open`.

- [ ] **Step 4: Run to see them pass, then `pnpm check`**

Run: `pnpm check`
Expected: 0 errors, 0 warnings, all tests pass.

- [ ] **Step 5: Docs and commit**

- `docs/modules/handler.md`: the fourth argument.
- `docs/modules/credentials.md`, "The `Keys` contract": `pace`, its rule, and that a store error fails the call.

```bash
git add src/handler.ts src/handler.test.ts docs/modules/handler.md docs/modules/credentials.md
git commit -m "Pace every client of one connection on the store's clock"
```

---

### Task 6: Twenty senders stay under the limit

**Files:**
- Create: `e2e/pace.e2e.ts`
- Modify: `CHANGELOG.md` (under "Unreleased")

**Interfaces:**
- Consumes: `postgresKeys(query).pace`, `redisKeys(command).pace`, the `pace` option of `client()`.

- [ ] **Step 1: Write the test**

One `describe.each` over the two stores (skip one when its URL is not set, as `e2e/postgres.e2e.ts` and `e2e/redis.e2e.ts` do). Twenty clients share no memory: each gets its own `client()` and, on Redis, its own `openRedis` connection; on Postgres they share a pool of 10.

```ts
test('20 senders on one connection with 10 requests a second declared never exceed it', async () => {
  const key = `pace:test:${randomUUID()}`;
  const sent: number[] = [];
  const senders = Array.from({ length: 20 }, () => client(entry, { token: 'k', pace: holdMs => keys.pace(key, 100, holdMs),
    fetch: () => { sent.push(performance.now()); return Promise.resolve(Response.json({})); } }));
  await Promise.all(senders.map(async sender => { for (let n = 0; n < 3; n++) await sender.json('/ping'); }));
  sent.sort((a, b) => a - b);
  expect(sent).toHaveLength(60);
  expect((sent.at(-1) ?? 0) - (sent[0] ?? 0)).toBeGreaterThanOrEqual(5800);
  // each sender sleeps on its own timer after the store answers, so a slot can land a few ms early: allow one extra per second
  for (const [at, start] of sent.entries()) expect(sent.filter((time, index) => index >= at && time < start + 1000).length).toBeLessThanOrEqual(11);
}, 30_000);
```

- [ ] **Step 2: Run it**

Run: `pnpm build && pnpm exec vitest run --config e2e/vitest.config.ts e2e/pace.e2e.ts`
Expected: PASS on both stores.

- [ ] **Step 3: Changelog**

Under "Unreleased": "`Keys` has an optional `pace`. With it, every client `open()` returns for one connection shares that connection's request interval across processes. Postgres needs `postgres-004.sql`. `open()` takes a fourth argument, `{ minIntervalMs }`."

- [ ] **Step 4: Run everything**

Run: `pnpm check && pnpm e2e`
Expected: both pass.

- [ ] **Step 5: Commit and stop the test services**

```bash
git add e2e/pace.e2e.ts CHANGELOG.md
git commit -m "Prove twenty senders share one connection's pace on Postgres and Redis"
docker stop integrations-pg integrations-redis
```
