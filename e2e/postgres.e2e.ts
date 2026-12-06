// The Postgres adapter on a real server (the run's database, e2e/support/database.ts): both contracts over a pool, and
// the races a single connection cannot show. Each race runs two racers on connections of their own while a third holds
// a transaction open until both wait on its lock, then commits: each racer's statement then meets a row committed after
// it began, which is where read committed differs from one connection, every time rather than by chance. It holds at
// most five connections (the pool's two, the holder's and each racer's), every app of the other files two.
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { afterAll, describe, expect, inject, test } from 'vitest';
import { lockFrom } from '0-integrations/credentials';
import { postgresKeys, postgresStore, type Query } from '0-integrations/postgres';
import { checkConnectionStore, checkKeys } from '0-integrations/testing';
import type { NewConnection, Sealed } from '0-integrations/vault';

const url = inject('databaseUrl');
const queryOf = (sql: postgres.Sql | postgres.TransactionSql): Query => (text, params) => sql.unsafe(text, params);
const sleep = (ms: number) => new Promise(resolve => { setTimeout(resolve, ms); });
const sealed = (text: string): Sealed => ({ ciphertext: Buffer.from(text).toString('base64'), iv: 'AQEBAQEBAQEBAQEB',
  authTag: 'AgICAgICAgICAgICAgICAg==', kekVersion: 1, dekVersion: 1, format: 2 });
const connection = (change: Partial<NewConnection> = {}): NewConnection => ({ id: randomUUID(), tenantId: randomUUID(), ownerId: 'owner',
  provider: 'linear', kind: 'oauth2', account: { id: 'account', name: 'Account' }, values: { host: 'kit.test' }, accountKey: 'account',
  sealed: sealed('secret'), ...change });

describe('the Postgres adapter on a real server', () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  const pool = postgres(url, { max: 2 });
  const holder = postgres(url, { max: 1 });
  const racers = [postgres(url, { max: 1 }), postgres(url, { max: 1 })] as const;
  afterAll(() => Promise.all([pool, holder, ...racers].map(sql => sql.end({ timeout: 5 }))));
  const store = postgresStore(queryOf(pool));
  const keys = postgresKeys(queryOf(pool));

  /** `race` on each racer's connection, started while the holder's transaction has run `hold`, which it commits
   * `lingerMs` after both racers wait on a lock. Within 3 s, under the test's 5: else it says why and rolls back. */
  async function behind<T>(hold: (query: Query) => Promise<unknown>, race: (query: Query, at: number) => Promise<T>,
    lingerMs = 0): Promise<T[]> {
    const pids = await Promise.all(racers.map(async sql => Number((await sql`select pg_backend_pid() as pid`)[0]?.pid)));
    let results: Promise<T[]> = Promise.resolve([]);
    await holder.begin(async tx => {
      await hold(queryOf(tx));
      results = Promise.all(racers.map((sql, at) => race(queryOf(sql), at)));
      const ended: { done?: boolean; error?: unknown } = {};
      results.then(() => { ended.done = true; }, (error: unknown) => { ended.done = true; ended.error = error; });
      // Polled on the pool, each poll a transaction of its own: inside the holder's, Postgres would show the activity it
      // read first on every poll.
      for (const started = Date.now(); ;) {
        const [row] = await pool`select count(*)::int as waiting from pg_stat_activity where pid = any(${pids}) and wait_event_type = 'Lock'`;
        if (row?.waiting === racers.length) break;
        if (ended.done) throw new Error('the racers ended without waiting on the holder', { cause: ended.error });
        if (Date.now() - started > 3_000) throw new Error(`after 3 s, ${String(row?.waiting)} of 2 racers wait on the holder`);
        await sleep(10);
      }
      await sleep(lingerMs);
    });
    return results;
  }

  test('the store keeps the connection contract', async () => {
    await checkConnectionStore(store);
  });

  test('the keys keep the keys contract, the lock included', async () => {
    await checkKeys(keys);
  });

  test('two tenant-key inserts behind an uncommitted one both answer the committed key, its version untouched', async () => {
    const tenantId = randomUUID();
    const answers = await behind(query => postgresStore(query).tenantKeys.insert(tenantId, sealed('held')),
      (query, at) => postgresStore(query).tenantKeys.insert(tenantId, sealed(`racer ${String(at)}`)));
    expect([answers, await store.tenantKeys.read(tenantId)]).toEqual([[{ wrapped: sealed('held'), version: 1 }, { wrapped: sealed('held'), version: 1 }],
      { wrapped: sealed('held'), version: 1 }]);
  });

  test('two inserts of one account behind an uncommitted one both answer its id, storing nothing', async () => {
    const held = connection();
    const answers = await behind(query => postgresStore(query).connections.insert(held),
      query => postgresStore(query).connections.insert(connection({ tenantId: held.tenantId })));
    expect([answers, (await store.connections.list(held.tenantId, held.ownerId)).map(({ id }) => id)])
      .toEqual([[{ id: held.id, version: 1 }, { id: held.id, version: 1 }], [held.id]]);
    // Kept as JSON objects, not as a string a client encoded twice.
    expect(await pool`select jsonb_typeof("values") as v, jsonb_typeof(sealed) as s from integrations.connections where id = ${held.id}`)
      .toEqual([{ v: 'object', s: 'object' }]);
    expect(await store.connections.remove(held.id, held.tenantId, held.ownerId)).toBe(true);
  });

  test('of two replaces at one version behind a lock on the row, exactly one wins and the version moves once', async () => {
    const row = connection();
    await store.connections.insert(row);
    const won = await behind(query => query('select id from integrations.connections where id = $1 for update', [row.id]),
      (query, at) => postgresStore(query).connections.replace(row.id, sealed(`racer ${String(at)}`), 1));
    const read = await store.connections.read(row.id);
    expect([won.filter(Boolean).length, read?.version, read?.sealed]).toEqual([1, 2, sealed(`racer ${String(won.indexOf(true))}`)]);
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId)).toBe(true);
  });

  test('of two adds over an expired key behind a lock on it, exactly one is kept', async () => {
    const key = `race:${randomUUID()}`;
    await pool`insert into integrations.keys (key, value, expires_at) values (${key}, 'old', now() - interval '1 second')`;
    const kept = await behind(query => query('select key from integrations.keys where key = $1 for update', [key]),
      (query, at) => postgresKeys(query).add(key, `racer ${String(at)}`, 60));
    expect([kept.filter(Boolean).length, await keys.take(key)]).toEqual([1, `racer ${String(kept.indexOf(true))}`]);
  });

  test('an add that waited on the row for longer than its time to live still grants that time from when it got the row', async () => {
    const key = `race:${randomUUID()}`;
    await pool`insert into integrations.keys (key, value, expires_at) values (${key}, 'old', now() - interval '1 second')`;
    const kept = await behind(query => query('select key from integrations.keys where key = $1 for update', [key]),
      (query, at) => postgresKeys(query).add(key, `racer ${String(at)}`, 1), 1_500);
    expect([kept.filter(Boolean).length, await keys.take(key)]).toEqual([1, `racer ${String(kept.indexOf(true))}`]);
  });

  test('inside a transaction begun before a key expired, the key reads as expired and an add grants its full time', async () => {
    const [old, fresh] = [`long:${randomUUID()}`, `long:${randomUUID()}`];
    await keys.add(old, 'old', 1);
    const inside = await holder.begin(async tx => {
      await sleep(1_500);
      const late = postgresKeys(queryOf(tx));
      return [await late.take(old), await late.add(fresh, 'fresh', 1)];
    });
    expect([...inside, await keys.take(fresh)]).toEqual([null, true, 'fresh']);
  });

  test('of two adds of a new key behind an uncommitted one, neither is kept', async () => {
    const key = `race:${randomUUID()}`;
    const kept = await behind(query => postgresKeys(query).add(key, 'held', 60), query => postgresKeys(query).add(key, 'racer', 60));
    expect([kept, await keys.take(key)]).toEqual([[false, false], 'held']);
  });

  test('of two takes of one key behind a lock on it, exactly one gets the value', async () => {
    const key = `race:${randomUUID()}`;
    await keys.add(key, 'value', 60);
    const taken = await behind(query => query('select key from integrations.keys where key = $1 for update', [key]),
      query => postgresKeys(query).take(key));
    expect([taken.filter(found => found === 'value').length, taken.filter(found => found === null).length]).toEqual([1, 1]);
  });

  test('a take with another value deletes nothing', async () => {
    const key = `race:${randomUUID()}`;
    await keys.add(key, 'value', 60);
    expect([await keys.take(key, 'other'), await keys.take(key, ''), await keys.take(key)]).toEqual([null, null, 'value']);
  });

  test('a lock held on one connection is busy on another, and free there once released', async () => {
    const name = `race:${randomUUID()}`;
    const [first, second] = [lockFrom(postgresKeys(queryOf(racers[0]))), lockFrom(postgresKeys(queryOf(racers[1])))];
    let entered = () => {};
    const inside = new Promise<void>(resolve => { entered = resolve; });
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    const holding = first(name, 60, async () => { entered(); await held; return 'first'; });
    await inside;
    const busy = await second(name, 60, () => Promise.resolve('second'));
    release();
    expect([busy, await holding, await second(name, 60, () => Promise.resolve('second'))]).toEqual(['busy', 'first', 'second']);
  });

  test('a stale setStatus waiting behind a committed reconnect replace is refused and leaves the connection active', async () => {
    const row = connection();
    await store.connections.insert(row);
    const results = await behind(
      query => postgresStore(query).connections.replace(row.id, sealed('reconnected'), 1),
      query => postgresStore(query).connections.setStatus?.(row.id, 'needs_reauth', 'grant_revoked', 1) ?? Promise.resolve(false),
    );
    const after = await store.connections.get(row.id);
    const secret = await store.connections.read(row.id);
    expect([results, after?.status, after?.lastError, typeof after?.lastRefreshedAt, secret?.version])
      .toEqual([[false, false], 'active', null, 'string', 2]);
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId)).toBe(true);
  });

  test('prune removes expired keys, keeps live keys, and can use the keys_expires index', async () => {
    const [expired, live] = [`prune:${randomUUID()}`, `prune:${randomUUID()}`];
    await pool`insert into integrations.keys (key, value, expires_at) values (${expired}, 'old', now() - interval '1 second')`;
    await keys.add(live, 'live', 60);
    expect(await keys.prune()).toBeGreaterThanOrEqual(1);
    expect(await pool`select key from integrations.keys where key = ${expired}`).toEqual([]);
    expect(await keys.take(live)).toBe('live');

    const plan = await holder.begin(async tx => {
      await tx`set local enable_seqscan = off`;
      return tx`explain (format json) delete from integrations.keys where expires_at <= statement_timestamp()`;
    });
    expect(JSON.stringify(plan)).toContain('keys_expires');
  });
});
