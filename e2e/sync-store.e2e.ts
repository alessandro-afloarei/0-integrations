import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, test } from 'vitest';
import type { Query } from '0-integrations/postgres';
// Not a package export: these statements are private, and their races need two connections on one row.
import { withoutFields } from '../dist/sync-records.js';
import { syncStore, type Claim, type SyncRow } from '../dist/sync-store.js';
import { queryOf, testDatabase } from './support/database.js';
import { openRace } from './support/race.js';

const url = inject('databaseUrl');
const MINUTE = 60_000;
const owner = { tenantId: 'tenant', ownerId: 'owner' };

describe('the sync statements on a real Postgres', { timeout: 30_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  // A claim takes any stream that is due, so these tests need a database no worker of another file reads.
  let own: Awaited<ReturnType<typeof testDatabase>>, race: ReturnType<typeof openRace>, store: ReturnType<typeof syncStore>;
  beforeAll(async () => {
    own = await testDatabase(url);
    race = openRace(own.url);
    store = syncStore(queryOf(race.pool));
  }, 30_000);
  afterAll(async () => { await race.close(); await own.drop(); });
  beforeEach(() => race.pool`truncate integrations.syncs, integrations.records`);

  const add = async (stream = 'contacts', connectionId: string = randomUUID()) => {
    await store.enable({ connectionId, stream, ...owner, provider: 'crm', args: {}, omit: null, everySeconds: 60, fullEverySeconds: 60 });
    return connectionId;
  };
  const held = (row: SyncRow | null): SyncRow & Claim => {
    if (!row) throw new Error('nothing was claimed');
    return { ...row, worker: 'a' };
  };
  const claimed = async () => { await add(); return held(await store.claim('a', MINUTE)); };
  const item = (id: string) => ({ id, hash: `hash-${id}`, payload: `{"id":"${id}"}` });
  const page = (query: Query, claim: Claim, ...ids: string[]) =>
    syncStore(query).savePage(claim, { bookmark: { page: ids.join() }, incomplete: false, changed: ids.map(item), seen: [] }, MINUTE);
  const records = async () => [...await race.pool`select id, hash, payload, generation::integer, missing_since::integer as missing, deleted_at is not null as deleted
    from integrations.records order by id collate "C"`];
  const row = async () => (await race.pool`select * from integrations.syncs`)[0];
  const lock = (query: Query) => query('select from integrations.syncs for update', []);
  const due = async () => { await race.pool`update integrations.syncs set next_run_at = now()`; return held(await store.claim('a', MINUTE)); };
  const ids = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, at) => String(from + at));
  const fullPass = async (seen: string[], holds: number) => {
    const claim = held(await store.startPass(await due(), 'full'));
    await store.finishPass(held(await page(queryOf(race.pool), claim, ...seen)), holds);
  };
  // 100 records, of which the last full pass did not find 30.
  const holdThirty = async () => {
    const connectionId = await add();
    await fullPass(ids(1, 100), 0);
    await fullPass(ids(31, 100), 30);
    return connectionId;
  };
  // What a worker does with the stream on its next turn: it sweeps only where it was told to. Answers how many records are deleted after it.
  const sweep = async () => {
    const claim = await due();
    if (claim.pass === 'sweep' && !claim.incomplete) await store.markDeleted(claim, await store.takeGone(claim, true, '', 1000, MINUTE) ?? []);
    await store.yieldTurn(claim);
    return (await records()).filter(record => record.deleted).length;
  };

  test('a claimer skips a row another transaction has locked, and takes the one due longest among the rest', async () => {
    const [first, second] = [await add(), await add(), await add()];
    await race.pool`update integrations.syncs set next_run_at = now() - case connection_id when ${first} then 3 when ${second} then 2 else 1 end * interval '1 minute'`;
    await race.holder.begin(async tx => {
      await tx`select from integrations.syncs where connection_id = ${first} for update`;
      expect(await store.claim('b', MINUTE)).toMatchObject({ connectionId: second, revision: 1 });
    });
    expect(await store.claim('b', MINUTE)).toMatchObject({ connectionId: first });
  });

  test('two claimers racing never take the same row, and leave none', async () => {
    await Promise.all(Array.from({ length: 50 }, () => add()));
    const taken: string[] = [];
    await Promise.all(race.racers.map(async (sql, at) => {
      for (let row; (row = await syncStore(queryOf(sql)).claim(`racer ${String(at)}`, MINUTE)) !== null;) taken.push(row.connectionId);
    }));
    expect([taken.length, new Set(taken).size]).toEqual([50, 50]);
  });

  test('of two claims racing for one row, one takes it, a hundred times over', async () => {
    await add();
    for (let round = 0; round < 100; round++) {
      const won = (await Promise.all(race.racers.map(sql => syncStore(queryOf(sql)).claim('a', MINUTE)))).filter(row => row !== null);
      expect(won).toHaveLength(1);
      await store.yieldTurn(held(won[0] ?? null));
    }
  });

  test('a claim passes on once it runs out, and never while it lasts, the stream is disabled or not due', async () => {
    const connectionId = await add();
    expect(await store.claim('a', 1)).not.toBeNull();
    await race.pool`select pg_sleep(0.01)`;
    expect(await store.claim('b', MINUTE)).toMatchObject({ revision: 2 });
    expect(await store.claim('c', MINUTE)).toBeNull();
    await store.disable(connectionId, owner);
    expect(await store.claim('c', MINUTE)).toBeNull();
    await race.pool`update integrations.syncs set state = 'idle', next_run_at = now() + interval '1 minute'`;
    expect(await store.claim('c', MINUTE)).toBeNull();
  });

  test('a page saves its records and its bookmark together, and answers the row it leaves', async () => {
    const claim = held(await store.startPass(await claimed(), 'full'));
    const saved = await store.savePage(claim, { bookmark: { page: 'B' }, incomplete: true, seen: [],
      changed: [{ id: '1', hash: 'h1', payload: '{"id":1,"note":"it\'s \\"$1\\""}' }, { id: '"2"', hash: 'h2', payload: null }] }, 10 * MINUTE);
    expect(await race.pool`select from integrations.syncs where claimed_until > now() + interval '9 minutes'`).toHaveLength(1);
    expect(saved).toEqual({ connectionId: claim.connectionId, stream: 'contacts', ...owner, provider: 'crm', args: {}, omit: [], everySeconds: 60, fullEverySeconds: 60,
      pass: 'full', bookmark: { page: 'B' }, generation: 1, revision: 2, passStartedAt: claim.passStartedAt, lastFullAt: null, incomplete: true,
      state: 'syncing', reason: null, attempts: 0, restarts: 0, heldDeletions: 0, confirmedGeneration: null });
    expect(claim.passStartedAt).toMatch(/^\d{4}-\d\d-\d\dT[\d:]{8}\.\d{3}Z$/u);
    expect(await records()).toEqual([{ id: '"2"', hash: 'h2', payload: null, generation: 1, missing: null, deleted: false },
      { id: '1', hash: 'h1', payload: { id: 1, note: 'it\'s "$1"' }, generation: 1, missing: null, deleted: false }]);
    await store.savePage({ ...claim, revision: 2 }, { bookmark: null, incomplete: false, changed: [], seen: ['1'] }, MINUTE);
    expect(await race.pool`select bookmark is null as empty, incomplete from integrations.syncs`).toEqual([{ empty: true, incomplete: true }]);
  });

  test('fields erased from stored records leave what is left of a record that is read without them, however a path meets it', async () => {
    const payloads: Record<string, unknown>[] = [{ id: 1, a: 'x', b: 'y' }, { id: 1, a: { b: 'x', c: 'y' } }, { id: 1, a: { b: { c: 'x', d: 'y' } } }, { id: 1, 'a.b': 'x', a: { b: 'y', c: 1 } },
      { id: 1, a: { 'b.c': 'x', b: { c: 'y', d: 1 } } }, { id: 1, 'a.b.c': 'x', 'a.b': { c: 'y' } }, { id: 1, a: [{ b: 'x' }, { b: 'y' }], b: [1] }, { id: 1, a: { b: [{ c: 'x' }], d: 1 } },
      { id: 1, a: [] }, { id: 1, a: null }, { id: 1, a: { b: null } }, { id: 1, a: {} }, { id: 1, b: 'y' }, { id: 1, a: 7, '0': { '1': 'x' } }, { id: 1, 'it\'s "$5" {a,b}': 'x', '': 'y' }];
    const asked = [['a'], ['a.b'], ['a.b.c'], ['a.0'], ['a.0.b'], ['a.b.0.c'], ['a.b', 'a.b.c', 'b'], ['a.b.c', 'a'], ['0.1'], ['it\'s "$5" {a,b}'], ['none', 'a.none.x'], ['a..b', 'a.']];
    const connectionId = await add();
    for (const paths of asked) {
      await race.pool`truncate integrations.records`;
      await race.pool`insert into integrations.records (connection_id, stream, id, tenant_id, hash, payload, generation, changed_at)
        select ${connectionId}, 'contacts', at::text, 'tenant', 'h', payload, 1, 'epoch' from jsonb_array_elements(${race.pool.json(payloads)}) with ordinality as p(payload, at)`;
      await store.erase({ connectionId, stream: 'contacts', omit: [] }, paths);
      const left = await race.pool`select payload, changed_at > 'epoch' as changed from integrations.records order by id::integer`;
      expect([paths, left.map(record => record.payload as unknown)]).toEqual([paths, payloads.map(payload => withoutFields(payload, paths))]);
      // Only a record that lost something is written.
      expect(left.map(record => record.changed as unknown)).toEqual(payloads.map(payload => JSON.stringify(withoutFields(payload, paths)) !== JSON.stringify(payload)));
    }
  });

  test('an erasure that waits behind a call with another list takes nothing', async () => {
    const claim = await claimed(), omit = ['phone'];
    await store.enable({ ...claim, omit });
    await race.pool`insert into integrations.records (connection_id, stream, id, tenant_id, hash, payload, generation) values (${claim.connectionId}, 'contacts', '1', 'tenant', 'h', '{"id":1,"phone":"x"}', 1)`;
    await race.behind(query => syncStore(query).enable({ ...claim, omit: [] }), query => syncStore(query).erase({ ...claim, omit }, omit));
    expect(await records()).toMatchObject([{ payload: { id: 1, phone: 'x' } }]);
  });

  test('without postgres-008.sql a stream that is there goes on, with nothing switched off, and enable says what is missing', async () => {
    const connectionId = await add();
    await race.pool`alter table integrations.syncs drop column omit`;
    try {
      expect(await store.claim('a', MINUTE)).toMatchObject({ connectionId, omit: [] });
      expect(await store.status(connectionId, owner)).toMatchObject([{ omit: [] }]);
      await expect(add()).rejects.toThrow('column "omit"');
    } finally {
      await race.pool.unsafe(await readFile(new URL('../dist/postgres-008.sql', import.meta.url), 'utf8'));
    }
    expect(await store.status(connectionId, owner)).toMatchObject([{ omit: [] }]);
  });

  test('more fields than one statement takes are all erased, of this stream and no other, and only while its list is the one given', async () => {
    const [mine, another] = [await add(), await add()], paths = Array.from({ length: 120 }, (_, at) => `properties.f${String(at)}`);
    await store.enable({ connectionId: mine, stream: 'notes', ...owner, provider: 'crm', args: {}, omit: null, everySeconds: 60, fullEverySeconds: 60 });
    const payload = { id: 1, properties: Object.fromEntries(['kept', ...paths.map(path => path.slice(11))].map(name => [name, 'x'])) };
    for (const [connection, stream] of [[mine, 'contacts'], [mine, 'notes'], [another, 'contacts']] as const) await race.pool`insert into integrations.records
      (connection_id, stream, id, tenant_id, hash, payload, generation) values (${connection}, ${stream}, '1', 'tenant', 'h', ${race.pool.json(payload)}, 1), (${connection}, ${stream}, '2', 'tenant', 'h', null, 1)`;
    // Not for a list that is no longer the stream's: under the one it has, the records have the fields again.
    await store.erase({ connectionId: mine, stream: 'contacts', omit: paths }, paths);
    const kept = async () => (await race.pool`select connection_id = ${mine} and stream = 'contacts' as erased, payload from integrations.records where id = '1' order by 1 desc`)
      .map(record => Object.keys((record.payload as typeof payload).properties).length);
    expect(await kept()).toEqual([121, 121, 121]);
    await store.erase({ connectionId: mine, stream: 'contacts', omit: [] }, paths);
    expect(await kept()).toEqual([1, 121, 121]);
  });

  test.each([{ revision: 0 }, { revision: 2 }, { worker: 'b' }, { stream: 'notes' }])('a page of a claim with %j writes nothing at all', async change => {
    const claim = await claimed(), before = await row();
    expect(await page(queryOf(race.pool), { ...claim, ...change }, '1')).toBeNull();
    expect([await records(), await row()]).toEqual([[], before]);
  });

  test('of two pages of one claim behind a lock on the row, one is saved and the other writes nothing', async () => {
    const claim = await claimed();
    const saved = await race.behind(lock, (query, at) => page(query, claim, `racer ${String(at)}`));
    const winner = `racer ${String(saved.findIndex(row => row !== null))}`;
    expect(saved.filter(row => row !== null)).toHaveLength(1);
    expect((await records()).map(record => record.id as string)).toEqual([winner]);
    expect(await row()).toMatchObject({ bookmark: { page: winner }, revision: '2' });
  });

  test('a page waiting on another worker\'s claim writes nothing', async () => {
    const claim = await claimed();
    expect(await race.behind(query => query("update integrations.syncs set claimed_by = 'b', revision = revision + 1", []), query => page(query, claim, '1'))).toEqual([null, null]);
    expect(await records()).toEqual([]);
  });

  test('a page waiting on a disable, or on a remove, writes nothing', async () => {
    const claim = await claimed();
    expect(await race.behind(query => syncStore(query).disable(claim.connectionId, owner), query => page(query, claim, '1'))).toEqual([null, null]);
    expect([await records(), (await row())?.bookmark]).toEqual([[], null]);
    await add('contacts', claim.connectionId);
    await store.release(claim);
    const again = held(await store.claim('a', MINUTE));
    expect(await race.behind(query => syncStore(query).remove(claim.connectionId, owner), query => page(query, again, '1'))).toEqual([null, null]);
    expect([await records(), await row()]).toEqual([[], undefined]);
  });

  test('a remove waiting on a page that is being saved erases the records of that page too', async () => {
    const claim = await claimed();
    await race.behind(query => page(query, claim, '1', '2'), query => syncStore(query).remove(claim.connectionId, owner));
    expect([await records(), await row()]).toEqual([[], undefined]);
  });

  test.each<[string, (connectionId: string) => Promise<unknown>]>([
    ['died, and the stream was enabled again', () => Promise.reject(new Error('killed'))],
    ['an enable overtook', connectionId => add('contacts', connectionId)],
  ])('a remove that %s between its statements leaves a stream that still finds its deletions, and a second one erases it', async (_, between) => {
    const connectionId = await add();
    await fullPass(['1', '2'], 0);
    let statements = 0;
    const interrupted = syncStore(async (text, params) => {
      if (statements++ === 1) await between(connectionId);
      return queryOf(race.pool)(text, params);
    });
    await interrupted.remove(connectionId, owner).catch((error: unknown) => { expect(error).toEqual(new Error('killed')); });
    await add('contacts', connectionId);
    await fullPass(['1'], 0);
    const claim = await due();
    expect(await store.takeGone(claim, true, '', 10, MINUTE)).toEqual(['2']);
    await store.remove(connectionId, owner);
    expect([await records(), await row()]).toEqual([[], undefined]);
  });

  // A disabled stream that is enabled, claimed, saves a page and is disabled again, all in one transaction.
  const comeAndGo = async (query: Query, schedule: Parameters<typeof store.enable>[0]) => {
    const inside = syncStore(query);
    await inside.enable(schedule);
    expect(await page(query, held(await inside.claim('a', MINUTE)), 'new')).toMatchObject({ stream: schedule.stream });
    await inside.disable(schedule.connectionId, owner, [schedule.stream]);
  };

  // Only the delete runs here: a disable that waited too would give it a snapshot with the new record in it.
  const erase = (connectionId: string) => (query: Query) => {
    let statements = 0;
    return syncStore((text, params) => statements++ === 0 ? Promise.resolve([]) : query(text, params)).remove(connectionId, owner);
  };

  test('a remove whose delete waits on a stream that came and went keeps that stream, and a second remove erases it with its new records', async () => {
    const claim = await claimed();
    await page(queryOf(race.pool), claim, 'old');
    await store.disable(claim.connectionId, owner);
    await store.release(claim);
    await race.behind(query => comeAndGo(query, claim), erase(claim.connectionId));
    expect([(await records()).map(record => record.id as string), await row()]).toMatchObject([['new', 'old'], { state: 'disabled' }]);
    await store.remove(claim.connectionId, owner);
    expect([await records(), await row()]).toEqual([[], undefined]);
  });

  test.each([{ ...owner, ownerId: 'other' }, { ...owner, tenantId: 'other' }])('a remove whose delete waits on a stream that became %j\'s erases nothing of it', async other => {
    const claim = await claimed();
    await page(queryOf(race.pool), claim, '1');
    await store.disable(claim.connectionId, owner);
    await race.behind(async query => {
      await syncStore(query).enable({ ...claim, ...other });
      await syncStore(query).disable(claim.connectionId, other);
    }, erase(claim.connectionId));
    expect([(await records()).map(record => record.id as string), await row()]).toMatchObject([['1'], { state: 'disabled', tenant_id: other.tenantId, owner_id: other.ownerId }]);
  });

  // Three streams of a connection that is gone: contacts is claimed, notes is disabled, deals is enabled. Each has one record.
  const goneConnection = async () => {
    const connectionId = await add('contacts');
    for (const stream of ['notes', 'deals']) await add(stream, connectionId);
    await race.pool`insert into integrations.records (connection_id, stream, id, tenant_id, hash, generation)
      select connection_id, stream, stream, tenant_id, 'h', 1 from integrations.syncs`;
    await store.disable(connectionId, owner, ['notes']);
    await race.pool`update integrations.syncs set next_run_at = now() + interval '1 hour' where stream = 'deals'`;
    return held(await store.claim('a', MINUTE));
  };
  const left = async () => ({ syncs: (await race.pool`select stream from integrations.syncs order by stream`).map(sync => sync.stream as string),
    records: (await records()).map(record => record.id as string) });

  test('a worker whose connection is gone erases its own stream and the disabled ones, and nothing with a stale claim', async () => {
    const claim = await goneConnection(), other = await add('notes');
    await race.pool`insert into integrations.records (connection_id, stream, id, tenant_id, hash, generation) values (${other}, 'notes', 'other', 'tenant', 'h', 1)`;
    await store.disable(other, owner);
    expect(claim.stream).toBe('contacts');
    for (const stale of [{ ...claim, worker: 'b' }, { ...claim, revision: claim.revision - 1 }]) await store.removeGone(stale);
    expect(await left()).toEqual({ syncs: ['contacts', 'deals', 'notes', 'notes'], records: ['contacts', 'deals', 'notes', 'other'] });
    await store.removeGone(claim);
    expect(await left()).toEqual({ syncs: ['deals', 'notes'], records: ['deals', 'other'] });
    expect(await store.status(other, owner)).toMatchObject([{ stream: 'notes', live: 1 }]);
  });

  test('a worker erasing a connection that is gone spares a stream being enabled, and writes nothing after its own page moved on', async () => {
    const claim = await goneConnection();
    await race.behind(query => page(query, claim, '1'), query => syncStore(query).removeGone(claim));
    expect(await left()).toEqual({ syncs: ['contacts', 'deals', 'notes'], records: ['1', 'contacts', 'deals', 'notes'] });
    await race.behind(query => syncStore(query).enable({ ...claim, stream: 'notes' }), query => syncStore(query).removeGone({ ...claim, revision: 2 }));
    expect(await left()).toEqual({ syncs: ['deals', 'notes'], records: ['deals', 'notes'] });
  });

  test('a worker erasing a connection that is gone leaves no record without its stream when a disabled one came and went', async () => {
    const claim = await goneConnection();
    await race.behind(query => comeAndGo(query, { ...claim, stream: 'notes' }), query => syncStore(query).removeGone(claim));
    expect(await left()).toEqual({ syncs: ['deals', 'notes'], records: ['deals', 'new', 'notes'] });
  });

  test('a record found again is live, with a new hash, and one seen unchanged only moves to this generation', async () => {
    const first = held(await store.startPass(await claimed(), 'full'));
    await page(queryOf(race.pool), first, '1', '2');
    let claim: SyncRow & Claim = { ...first, revision: 2 };
    await store.markDeleted(claim, ['1']);
    expect(await store.hashes(claim.connectionId, 'contacts', ['1', '2', '3'])).toEqual(new Map([['1', { hash: 'hash-1', deleted: true }], ['2', { hash: 'hash-2', deleted: false }]]));
    const before = await race.pool`select changed_at from integrations.records where id = '2'`;
    claim = held(await store.startPass(claim, 'full'));
    await race.pool`update integrations.records set missing_since = 1`;
    await store.savePage(claim, { bookmark: null, incomplete: false, changed: [{ id: '1', hash: 'new', payload: '{}' }], seen: ['2'] }, MINUTE);
    expect(await records()).toEqual([{ id: '1', hash: 'new', payload: {}, generation: 2, missing: null, deleted: false },
      { id: '2', hash: 'hash-2', payload: { id: '2' }, generation: 2, missing: null, deleted: false }]);
    expect(await race.pool`select changed_at from integrations.records where id = '2'`).toEqual(before);
  });

  test('a record missing from one pass is flagged, and gone after the next one, or at once on a stable stream', async () => {
    let claim = held(await store.startPass(await claimed(), 'full'));
    await page(queryOf(race.pool), claim, '1', '2', '3');
    claim = held(await store.startPass({ ...claim, revision: 2 }, 'full'));
    claim = held(await store.savePage(claim, { bookmark: null, incomplete: false, changed: [], seen: ['1'] }, MINUTE));
    expect(await store.toSweep(claim)).toMatchObject({ pass: 'sweep', generation: 2 });
    expect(await store.flagMissing(claim)).toMatchObject({ generation: 2 });
    expect((await records()).map(({ missing }) => missing as number | null)).toEqual([null, 2, 2]);
    expect([await store.sweepCounts(claim, false), await store.sweepCounts(claim, true)]).toEqual([{ live: 3, gone: 0 }, { live: 3, gone: 2 }]);
    claim = held(await store.startPass(claim, 'full'));
    await store.flagMissing(claim);
    expect((await records()).map(({ missing }) => missing as number | null)).toEqual([3, 2, 2]);
    expect([await store.takeGone(claim, false, '', 10, MINUTE), await store.takeGone(claim, false, '', 1, MINUTE), await store.takeGone(claim, true, '', 10, MINUTE)]).toEqual([['2', '3'], ['2'], ['1', '2', '3']]);
    expect([await store.takeGone(claim, true, '1', 1, MINUTE), await store.takeGone(claim, true, '2', 10, MINUTE), await store.takeGone(claim, true, '3', 10, MINUTE)]).toEqual([['2'], ['3'], []]);
    expect(await store.markDeleted({ ...claim, worker: 'b' }, ['2'])).toBeNull();
    expect(await store.markDeleted(claim, ['2'])).not.toBeNull();
    expect((await records())[1]).toEqual({ id: '2', hash: '', payload: null, generation: 1, missing: 2, deleted: true });
    expect([await store.sweepCounts(claim, false), await store.takeGone(claim, false, '', 10, MINUTE)]).toEqual([{ live: 2, gone: 1 }, ['3']]);
    const deletedAt = () => race.pool`select changed_at, deleted_at from integrations.records where id = '2'`, before = [...await deletedAt()];
    await store.markDeleted(claim, ['2', '3']);
    expect([...await deletedAt()]).toEqual(before);
    expect(await store.sweepCounts(claim, false)).toEqual({ live: 1, gone: 0 });
  });

  test('a worker that lost its claim is given no ids, though the pass of another one makes every record look gone', async () => {
    await add();
    await fullPass(['1', '2'], 0);
    const lost = held(await store.toSweep(held(await store.startPass(await due(), 'full'))));
    await race.pool`update integrations.syncs set claimed_until = null`;
    const taken = held(await store.startPass(await due(), 'full'));
    expect([await store.takeGone(taken, true, '', 10, MINUTE), await store.takeGone(lost, true, '', 10, MINUTE), await store.takeGone({ ...taken, worker: 'b' }, true, '', 10, MINUTE)]).toEqual([['1', '2'], null, null]);
  });

  test('a finished pass sets its times, and only a full one decides whether a deletion is held', async () => {
    let claim = held(await store.startPass(await claimed(), 'full'));
    const [started] = await race.pool`update integrations.syncs set pass_started_at = now() - interval '1 minute' returning pass_started_at`;
    await store.finishPass(claim, 30);
    const full = { state: 'held', held_deletions: 30, pass: null, fresh_as_of: started?.pass_started_at as Date, last_full_at: started?.pass_started_at as Date, claimed_by: null };
    expect(await row()).toMatchObject(full);
    expect(await race.pool`select from integrations.syncs where next_run_at between now() + interval '50 seconds' and now() + interval '60 seconds'`).toHaveLength(1);
    claim = held(await store.startPass(await due(), 'changes'));
    expect(claim).toMatchObject({ state: 'held', generation: 1 });
    expect(await store.finishPass(claim, 0)).toMatchObject({ state: 'held' });
    expect(await row()).toMatchObject({ ...full, fresh_as_of: new Date(claim.passStartedAt ?? '') });
    claim = held(await store.startPass(await due(), 'full'));
    await store.finishPass(claim, 0);
    expect(await row()).toMatchObject({ state: 'idle', held_deletions: 0 });
  });

  test.each([false, true])('a confirmed hold is due at once and deletes the records that were held, with incomplete %j from a later changes pass', async incomplete => {
    const connectionId = await holdThirty();
    await race.pool`update integrations.syncs set incomplete = ${incomplete}`;
    expect(await store.confirm(connectionId, owner, 'contacts', 30)).toBe(true);
    expect(await row()).toMatchObject({ pass: 'sweep', incomplete: false, confirmed_generation: '2' });
    expect(await race.pool`select from integrations.syncs where next_run_at <= now()`).toHaveLength(1);
    expect(await sweep()).toBe(30);
  });

  test('a held record that a changes pass reads unchanged is not deleted when the hold is confirmed', async () => {
    const connectionId = await holdThirty();
    const claim = held(await store.startPass(await due(), 'changes'));
    const saved = held(await store.savePage(claim, { bookmark: null, incomplete: false, changed: [], seen: ['5'] }, MINUTE));
    expect((await records()).find(record => record.id === '5')).toMatchObject({ generation: 2 });
    expect(await store.takeGone(saved, true, '', 1000, MINUTE)).not.toContain('5');
    await store.finishPass(saved, 0);
    expect(await store.confirm(connectionId, owner, 'contacts', 30)).toBe(true);
    expect(await sweep()).toBe(29);
    expect((await records()).find(record => record.id === '5')).toMatchObject({ deleted: false });
  });

  test('a changes pass writes no record that is unchanged and current', async () => {
    await add();
    await fullPass(['1', '2', '3'], 0);
    const versions = async () => [...await race.pool`select id, xmin::text from integrations.records order by id`], before = await versions();
    const claim = held(await store.startPass(await due(), 'changes'));
    expect(await store.savePage(claim, { bookmark: null, incomplete: false, changed: [], seen: ['1', '2', '3'] }, MINUTE)).not.toBeNull();
    expect(await versions()).toEqual(before);
  });

  test('a hold is confirmed only with the count it has now, not with the one a person was shown before another pass', async () => {
    const connectionId = await holdThirty();
    expect(await store.confirm(connectionId, owner, 'contacts', 31)).toBe(false);
    await fullPass(ids(41, 100), 40);
    const confirmed = await store.confirm(connectionId, owner, 'contacts', 30);
    expect({ confirmed, deleted: await sweep() }).toEqual({ confirmed: false, deleted: 0 });
    expect(await store.confirm(connectionId, owner, 'contacts', 40)).toBe(true);
    expect(await sweep()).toBe(40);
  });

  test('enable with new arguments voids a hold that was found under the old ones', async () => {
    const connectionId = await holdThirty();
    await race.pool`update integrations.syncs set incomplete = true`;
    await store.enable({ connectionId, stream: 'contacts', ...owner, provider: 'crm', args: { org_id: 9 }, omit: null, everySeconds: 60, fullEverySeconds: 60 });
    const [status] = await store.status(connectionId, owner);
    const confirmed = await store.confirm(connectionId, owner, 'contacts', 30);
    expect({ confirmed, deleted: await sweep() }).toEqual({ confirmed: false, deleted: 0 });
    expect(status).toMatchObject({ state: 'idle', heldDeletions: 0, live: 100, freshAsOf: null, incomplete: false });
    expect(await row()).toMatchObject({ held_generation: null });
  });

  // Two records, and a full pass that is part way and has not found the second.
  const secondUnseen = async () => {
    await add();
    await fullPass(['1', '2'], 0);
    return held(await page(queryOf(race.pool), held(await store.startPass(await due(), 'full')), '1'));
  };
  const missing = async () => (await records()).map(record => record.missing as number | null);

  test('enable with new arguments forgets which records were missing under the old ones, and the same arguments do not', async () => {
    const claim = await secondUnseen();
    await store.flagMissing(claim);
    await store.enable(claim);
    expect(await missing()).toEqual([null, 2]);
    await store.enable({ ...claim, args: { org_id: 9 } });
    expect(await missing()).toEqual([null, null]);
    await store.release(claim);
    await fullPass(['1'], 0);
    expect(await store.takeGone(await due(), false, '', 10, MINUTE)).toEqual([]);
  });

  test('enable with new arguments also forgets the records flagged while it waited', async () => {
    const claim = await secondUnseen();
    await race.behind(query => syncStore(query).flagMissing(claim), query => syncStore(query).enable({ ...claim, args: { org_id: 9 } }));
    expect(await missing()).toEqual([null, null]);
  });

  test('enable with new arguments also forgets a record flagged by a full pass that began while it waited', async () => {
    await add();
    await fullPass(['1', '2'], 0);
    const claim = await due();
    // The racers read the stream before this commits: at its old generation, which neither record is behind.
    await race.behind(async query => {
      const inside = syncStore(query);
      await inside.flagMissing(held(await page(query, held(await inside.startPass(claim, 'full')), '1')));
    }, query => syncStore(query).enable({ ...claim, args: { org_id: 9 } }));
    expect(await missing()).toEqual([null, null]);
  });

  const hashes = async () => (await records()).map(record => record.hash as string);

  test('a batch of gone records is taken with its hashes forgotten, and a stale claim takes none and writes nothing', async () => {
    await add();
    await fullPass(['1', '2', '3'], 0);
    const claim = held(await page(queryOf(race.pool), held(await store.startPass(await due(), 'full')), '1'));
    for (const stale of [{ worker: 'b' }, { revision: claim.revision - 1 }, { revision: claim.revision + 1 }]) expect(await store.takeGone({ ...claim, ...stale }, true, '', 10, MINUTE)).toBeNull();
    expect(await hashes()).toEqual(['hash-1', 'hash-2', 'hash-3']);
    expect(await store.takeGone(claim, true, '', 1, MINUTE)).toEqual(['2']);
    expect(await hashes()).toEqual(['hash-1', '', 'hash-3']);
    expect(await store.takeGone(claim, true, '', 10, MINUTE)).toEqual(['2', '3']);
    expect(await records()).toMatchObject([{ hash: 'hash-1', generation: 2, deleted: false },
      { hash: '', payload: { id: '2' }, generation: 1, deleted: false }, { hash: '', payload: { id: '3' }, generation: 1, deleted: false }]);
  });

  // The claim runs out while this transaction is open: over for everyone else, and not for its own statements, whose now() is the time it began.
  const runsOut = async (tx: Parameters<Parameters<typeof race.holder.begin>[1]>[0]) => {
    await tx`select now()`;
    await race.pool`update integrations.syncs set claimed_until = now()`;
  };

  test('under a claim that has run out, though nobody has taken it, nothing is handed over, and under one that lasts it is extended', async () => {
    const claim = await secondUnseen(), before = await records();
    const statements = [() => store.handOver(claim, ['1', 'new'], 10 * MINUTE), () => store.takeGone(claim, true, '', 10, 10 * MINUTE)];
    for (const statement of statements) {
      await race.pool`update integrations.syncs set claimed_until = now() - interval '1 second'`;
      expect(await statement()).toBeNull();
      expect(await records()).toEqual(before);
    }
    for (const statement of statements) {
      await race.pool`update integrations.syncs set claimed_until = now() + interval '1 minute'`;
      expect(await statement()).not.toBeNull();
      expect(await race.pool`select from integrations.syncs where claimed_until > now() + interval '9 minutes'`).toHaveLength(1);
    }
  });

  test('a batch waiting on a restart takes none and writes nothing, and no claim passes on while a batch is being taken', async () => {
    const claim = await secondUnseen();
    await race.holder.begin(async tx => {
      await runsOut(tx);
      expect(await syncStore(queryOf(tx)).takeGone(claim, true, '', 10, MINUTE)).toEqual(['2']);
      expect(await store.claim('b', MINUTE)).toBeNull();
    });
    await race.pool`update integrations.records set hash = 'hash-' || id`;
    // A claim that another worker may take is over for this one before it could wait.
    expect(await race.behind(query => syncStore(query).restart(claim.connectionId, owner, 'contacts'), query => syncStore(query).takeGone(claim, true, '', 10, MINUTE))).toEqual([null, null]);
    expect(await hashes()).toEqual(['hash-1', 'hash-2']);
  });

  test('records about to be handed over lose their hash and are of this generation and not missing any more, one with no row gets an empty one, a deleted one is live again, and a stale claim writes nothing', async () => {
    await add();
    await fullPass(['1', '2', '3'], 0);
    let claim = held(await store.startPass(await due(), 'full'));
    await store.markDeleted(claim, ['3']);
    await race.pool`update integrations.records set missing_since = 1 where id <> '2'`;
    const before = await records();
    for (const stale of [{ worker: 'b' }, { revision: claim.revision - 1 }, { revision: claim.revision + 1 }]) expect(await store.handOver({ ...claim, ...stale }, ['1', '3', '4'], MINUTE)).toBeNull();
    expect(await records()).toEqual(before);
    expect(await store.handOver(claim, ['1', '3', '4'], MINUTE)).toMatchObject({ revision: claim.revision });
    expect(await records()).toEqual([{ id: '1', hash: '', payload: { id: '1' }, generation: 2, missing: null, deleted: false }, before[1],
      { id: '3', hash: '', payload: null, generation: 2, missing: null, deleted: false }, { id: '4', hash: '', payload: null, generation: 2, missing: null, deleted: false }]);
    expect(await store.hashes(claim.connectionId, 'contacts', ['4'])).toEqual(new Map([['4', { hash: '', deleted: false }]]));
    expect(await store.sweepCounts(claim, true)).toEqual({ live: 4, gone: 1 });
    // The next full pass does not find them, so each is one to delete.
    claim = held(await store.startPass(claim, 'full'));
    expect(await store.takeGone(claim, true, '', 10, MINUTE)).toEqual(['1', '2', '3', '4']);
  });

  test('a hand-over waiting on a restart writes nothing, and no claim passes on before one is written', async () => {
    const claim = await secondUnseen();
    await race.holder.begin(async tx => {
      await runsOut(tx);
      expect(await syncStore(queryOf(tx)).handOver(claim, ['1'], MINUTE)).not.toBeNull();
      expect(await store.claim('b', MINUTE)).toBeNull();
    });
    const before = await records();
    expect(await race.behind(query => syncStore(query).restart(claim.connectionId, owner, 'contacts'), query => syncStore(query).handOver(claim, ['1', '2', 'new'], MINUTE))).toEqual([null, null]);
    expect(await records()).toEqual(before);
  });

  const kept = { state: 'held', held_deletions: 30 };
  test.each<[string, object, (claim: SyncRow & Claim) => Promise<unknown>]>([
    ['restart', kept, claim => store.restart(claim.connectionId, owner, 'contacts')],
    ['enable with new arguments', { state: 'idle', held_deletions: 0 }, claim => store.enable({ ...claim, args: { org_id: 9 } })],
    ['a failure that starts over', kept, claim => store.fail(claim, { reason: 'provider_error', retryMs: 0, counted: true, restart: true })],
  ])('a hold cannot be confirmed after a later full pass was dropped by %s, until the next one holds its own', async (_, hold, drop) => {
    const connectionId = await holdThirty();
    const claim = held(await page(queryOf(race.pool), held(await store.startPass(await due(), 'full')), '99', '100'));
    await drop(claim);
    await store.release(claim);
    expect(await row()).toMatchObject({ ...hold, pass: null });
    const confirmed = await store.confirm(connectionId, owner, 'contacts', 30);
    expect({ confirmed, deleted: await sweep() }).toEqual({ confirmed: false, deleted: 0 });
    await fullPass(ids(31, 100), 30);
    expect(await store.confirm(connectionId, owner, 'contacts', 30)).toBe(true);
    expect(await sweep()).toBe(30);
  });

  test('a full pass that is incomplete leaves a hold as it was, and sets the time of the last full pass', async () => {
    const connectionId = await holdThirty();
    await race.pool`update integrations.syncs set last_full_at = now() - interval '20 hours'`;
    const claim = held(await store.startPass(await due(), 'full'));
    await store.finishPass(held(await store.savePage(claim, { bookmark: null, incomplete: true, changed: [], seen: ['100'] }, MINUTE)), 0);
    expect(await row()).toMatchObject({ state: 'held', held_deletions: 30, held_generation: '2', generation: '3', last_full_at: new Date(claim.passStartedAt ?? '') });
    expect(await store.confirm(connectionId, owner, 'contacts', 30)).toBe(false);
  });

  test('a sweep dates the last full pass by its start, and a confirmed one leaves the time its hold set', async () => {
    const connectionId = await add();
    let claim = held(await store.toSweep(held(await store.startPass(await due(), 'full'))));
    await store.finishPass(claim, 0);
    expect(await row()).toMatchObject({ state: 'idle', pass: null, last_full_at: new Date(claim.passStartedAt ?? '') });
    claim = held(await store.toSweep(held(await store.startPass(await due(), 'full'))));
    await store.finishPass(claim, 30);
    const [before] = await race.pool`update integrations.syncs set last_full_at = now() - interval '20 hours' returning last_full_at`;
    await store.finishPass(held(await store.startPass(await due(), 'changes')), 0);
    expect(await store.confirm(connectionId, owner, 'contacts', 30)).toBe(true);
    await store.finishPass(await due(), 0);
    expect(await row()).toMatchObject({ state: 'idle', held_deletions: 0, held_generation: null, last_full_at: before?.last_full_at as Date });
  });

  test.each<[string, (claim: SyncRow & Claim) => Promise<unknown>]>([
    ['restart', claim => store.restart(claim.connectionId, owner, 'contacts')],
    ['a failure that starts over', claim => store.fail(claim, { reason: 'provider_error', retryMs: 0, counted: true, restart: true })],
  ])('a confirmed sweep does not make the stream as fresh as a changes pass dropped by %s, and the next changes pass does', async (_, drop) => {
    const connectionId = await holdThirty();
    const [before] = await race.pool`update integrations.syncs set fresh_as_of = now() - interval '20 hours' returning fresh_as_of`;
    const dropped = held(await store.startPass(await due(), 'changes'));
    await drop(dropped);
    await store.release(dropped);
    expect(await store.confirm(connectionId, owner, 'contacts', 30)).toBe(true);
    await store.finishPass(await due(), 0);
    expect(await row()).toMatchObject({ state: 'idle', fresh_as_of: before?.fresh_as_of as Date });
    const claim = held(await store.startPass(await due(), 'changes'));
    await store.finishPass(claim, 0);
    expect(await row()).toMatchObject({ fresh_as_of: new Date(claim.passStartedAt ?? '') });
  });

  test('a full pass starts complete, from the first page and in a new generation, and a changes one goes on from the bookmark as it was', async () => {
    const claim = await claimed();
    await race.pool`update integrations.syncs set bookmark = '{"page":"x"}', incomplete = true`;
    expect(await store.startPass(claim, 'changes')).toMatchObject({ pass: 'changes', bookmark: { page: 'x' }, generation: 0, incomplete: true });
    expect(await store.startPass(claim, 'full')).toMatchObject({ pass: 'full', bookmark: null, generation: 1, incomplete: false });
  });

  test('enable after disable gives back the state the row is in', async () => {
    const connectionId = await holdThirty();
    const again = async (args = {}) => {
      await store.disable(connectionId, owner);
      await store.enable({ connectionId, stream: 'contacts', ...owner, provider: 'crm', args, omit: null, everySeconds: 60, fullEverySeconds: 60 });
      return row();
    };
    expect(await again()).toMatchObject({ state: 'held', held_deletions: 30, fresh_as_of: expect.any(Date) as Date });
    await fullPass(ids(1, 100), 0);
    expect(await again()).toMatchObject({ state: 'idle' });
    await store.startPass(await due(), 'full');
    expect(await again()).toMatchObject({ state: 'syncing', pass: 'full' });
    expect(await again({ org_id: 9 })).toMatchObject({ state: 'idle', pass: null });
  });

  test('enable writes the owner it was given', async () => {
    const connectionId = await add();
    await store.enable({ connectionId, stream: 'contacts', tenantId: 'new-tenant', ownerId: 'new-owner', provider: 'crm', args: {}, omit: null, everySeconds: 60, fullEverySeconds: 60 });
    expect(await row()).toMatchObject({ tenant_id: 'new-tenant', owner_id: 'new-owner' });
  });

  test('a restart makes the stream due at once', async () => {
    const connectionId = await add();
    await race.pool`update integrations.syncs set next_run_at = now() + interval '1 hour'`;
    expect(await store.restart(connectionId, owner, 'contacts')).toBe(true);
    expect(await store.claim('a', MINUTE)).not.toBeNull();
  });

  test('a shorter schedule and syncNow cut no wait of a provider or a failure short, and syncNow retries only a stream that waits for a person', async () => {
    const connectionId = await add(), wait = { reason: 'rate_limited', retryMs: 60 * MINUTE, counted: false } as const;
    await store.enable({ connectionId, stream: 'contacts', ...owner, provider: 'crm', args: {}, omit: null, everySeconds: 120, fullEverySeconds: 120 });
    await store.fail(await due(), wait);
    await add('contacts', connectionId);
    expect(await store.syncNow(connectionId, owner)).toBe(0);
    expect(await race.pool`select from integrations.syncs where every_seconds = 60 and next_run_at > now() + interval '50 minutes'`).toHaveLength(1);
    await store.fail(await due(), { ...wait, state: 'blocked', reason: 'reconnect_needed' });
    expect(await store.syncNow(connectionId, owner)).toBe(1);
    const blocked = held(await store.claim('a', MINUTE));
    expect(blocked).toMatchObject({ state: 'blocked' });
    expect(await store.fail(blocked, wait)).toMatchObject({ state: 'failing', reason: 'rate_limited' });
    expect(await store.syncNow(connectionId, owner)).toBe(0);
    await store.fail(await due(), { ...wait, state: 'blocked', reason: 'stream_unknown' });
    expect(await store.syncNow(connectionId, owner)).toBe(1);
  });

  test('the table takes every reason of the worker, and no other', async () => {
    await add();
    const known = ['rate_limited', 'provider_unavailable', 'provider_error', 'access_denied', 'reconnect_needed', 'destination_failed', 'id_missing', 'stream_unknown', 'internal_error'];
    for (const reason of known) await race.pool`update integrations.syncs set reason = ${reason}`;
    await expect(race.pool`update integrations.syncs set reason = 'other'`).rejects.toThrow('syncs_reason_check');
  });

  test('a failure releases the claim, waits, and turns failing at the fifth in a row', async () => {
    await add();
    const fail = async (outcome: Partial<Parameters<typeof store.fail>[1]>) => {
      await race.pool`update integrations.syncs set next_run_at = now()`;
      return store.fail(held(await store.claim('a', MINUTE)), { reason: 'provider_error', retryMs: 1000, counted: true, ...outcome });
    };
    // A provider can state a wait longer than an integer of milliseconds holds, and a random one has a fraction.
    expect(await fail({ counted: false, reason: 'rate_limited', retryMs: 3e9 + 0.5 })).toMatchObject({ state: 'idle', reason: 'rate_limited', attempts: 0 });
    expect(await race.pool`select from integrations.syncs where next_run_at > now() + interval '34 days' and claimed_by is null`).toHaveLength(1);
    for (const attempts of [1, 2, 3, 4]) expect(await fail({})).toMatchObject({ state: 'idle', attempts });
    expect(await fail({})).toMatchObject({ state: 'failing', attempts: 5 });
    expect(await fail({ state: 'blocked' })).toMatchObject({ state: 'blocked', attempts: 6 });
    expect(await fail({ counted: false, reason: 'rate_limited' })).toMatchObject({ state: 'failing', reason: 'rate_limited', attempts: 6 });
    await race.pool`update integrations.syncs set next_run_at = now(), pass = 'full'`;
    const recovered = await page(queryOf(race.pool), held(await store.claim('a', MINUTE)), '1');
    expect(recovered).toMatchObject({ state: 'syncing', attempts: 0, reason: null, pass: 'full', bookmark: { page: '1' } });
    await store.yieldTurn(held(recovered));
    expect(await fail({ restart: true })).toMatchObject({ pass: null, bookmark: null });
    expect(await row()).toMatchObject({ claimed_by: null, claimed_until: null });
  });

  type Health = { state: SyncRow['state']; reason: SyncRow['reason']; restarts: number };
  const inPass = async (pass: 'full' | 'changes' | 'sweep', { state, reason, restarts }: Health) => {
    const claim = await claimed();
    await race.pool`update integrations.syncs set pass = ${pass}, state = ${state}, reason = ${reason}, restarts = ${restarts}, attempts = 5`;
    return claim;
  };
  const failing = { state: 'failing', reason: 'provider_error', restarts: 2 } as const, blocked = { state: 'blocked', reason: 'reconnect_needed', restarts: 2 } as const;
  const well = { state: 'idle', reason: null, restarts: 0 } as const;

  test.each<[Health, Health]>([
    [failing, failing],
    [{ ...failing, restarts: 1 }, { state: 'syncing', reason: null, restarts: 1 }],
    // What a person had to do is done, and the stream is still the one that keeps starting over.
    [blocked, failing],
    [{ ...blocked, restarts: 1 }, { state: 'syncing', reason: null, restarts: 1 }],
    [{ ...failing, state: 'held' }, { ...failing, state: 'held' }],
    [{ ...failing, reason: 'rate_limited' }, failing],
  ])('a saved page over %j leaves %j', async (before, after) => {
    const claim = await inPass('full', before);
    expect(await page(queryOf(race.pool), claim, '1')).toMatchObject({ ...after, attempts: 0 });
  });

  test.each<['full' | 'changes' | 'sweep', string | null, Health, Health]>([
    ['full', 'x', failing, failing],
    ['sweep', 'x', failing, failing],
    ['full', 'x', { ...failing, restarts: 1 }, { ...well, restarts: 1 }],
    ['full', null, failing, well],
    ['sweep', null, failing, well],
    ['changes', 'x', failing, well],
  ])('a finished %s pass that leaves the bookmark %j, over %j leaves %j', async (pass, at, before, after) => {
    const claim = await inPass(pass, before);
    if (at !== null) await race.pool`update integrations.syncs set bookmark = '{"page":"x"}'`;
    expect(await store.finishPass(claim, 0)).toMatchObject({ ...after, attempts: 0 });
  });

  // A confirmed sweep reads nothing, so it proves nothing about a stream that starts over. Any other trouble began after the hold, in the sweep's own turns, and is over.
  test.each<[Health, Health]>([
    [failing, failing],
    [{ ...failing, state: 'held' }, failing],
    [{ state: 'failing', reason: 'destination_failed', restarts: 1 }, { ...well, restarts: 1 }],
    [{ ...blocked, restarts: 0 }, well],
    [{ state: 'held', reason: null, restarts: 1 }, { ...well, restarts: 1 }],
    [{ state: 'held', reason: 'rate_limited', restarts: 0 }, well],
  ])('a confirmed sweep over %j leaves %j, with a bookmark or without one', async (before, after) => {
    for (const bookmark of [null, '{"page":"x"}']) {
      await race.pool`truncate integrations.syncs`;
      const claim = await inPass('sweep', before);
      await race.pool`update integrations.syncs set bookmark = ${bookmark}::text::jsonb, held_deletions = 30, held_generation = generation, confirmed_generation = generation`;
      expect(await store.finishPass(claim, 0)).toMatchObject({ ...after, heldDeletions: 0 });
      expect(await row()).toMatchObject({ held_generation: null });
    }
  });

  test('a stuck stream that holds a deletion stays failing, after disable and enable too, and is held once a changes pass finishes', async () => {
    const claim = await inPass('sweep', failing), stuck = { ...failing, held_deletions: 30, held_generation: '0' };
    await race.pool`update integrations.syncs set bookmark = '{"page":"x"}'`;
    await store.finishPass(claim, 30);
    expect(await row()).toMatchObject(stuck);
    await store.disable(claim.connectionId, owner);
    await store.enable(claim);
    expect(await row()).toMatchObject(stuck);
    expect(await store.confirm(claim.connectionId, owner, 'contacts', 30)).toBe(false);
    await store.finishPass(held(await store.startPass(await due(), 'changes')), 0);
    expect(await row()).toMatchObject({ state: 'held', reason: null, restarts: 0, held_deletions: 30 });
    expect(await store.confirm(claim.connectionId, owner, 'contacts', 30)).toBe(true);
  });

  test('a new pass keeps failing and blocked', async () => {
    for (const health of [failing, blocked]) {
      await race.pool`truncate integrations.syncs`;
      expect(await store.startPass(await inPass('full', health), 'full')).toMatchObject(health);
    }
  });

  test.each<['full' | 'changes', number, Health, Health]>([
    ['full', 4, failing, { ...well, state: 'syncing' }],
    ['full', 5, failing, { ...failing, restarts: 0 }],
    ['full', 0, blocked, { ...blocked, restarts: 0 }],
    ['full', 0, { ...well, restarts: 1 }, { ...well, state: 'syncing' }],
    ['changes', 0, failing, failing],
  ])('a new %s pass from the bookmark of a finished one, after %i failures, over %j leaves %j', async (pass, attempts, before, after) => {
    const claim = await inPass('full', before);
    await race.pool`update integrations.syncs set pass = null, bookmark = '{"page":"x"}', attempts = ${attempts}`;
    expect(await store.startPass(claim, pass)).toMatchObject({ ...after, attempts });
  });

  test('a failure that starts over is remembered, counted or not, and the second one makes the stream failing', async () => {
    const outcome = { reason: 'provider_error', retryMs: 0, restart: true } as const;
    const first = await store.fail(await claimed(), { ...outcome, counted: false });
    expect(first).toMatchObject({ state: 'idle', attempts: 0, restarts: 1 });
    expect(await store.fail(await due(), { ...outcome, counted: true })).toMatchObject({ state: 'failing', reason: 'provider_error', attempts: 1, restarts: 2 });
  });

  test('a stuck stream shows each failure under its own reason, and stays failing unless it waits for a person', async () => {
    const fail = async (outcome: Partial<Parameters<typeof store.fail>[1]>) => store.fail(await due(), { reason: 'rate_limited', retryMs: 0, counted: false, ...outcome });
    await inPass('full', failing);
    await race.pool`update integrations.syncs set claimed_until = null`;
    expect(await fail({})).toMatchObject({ ...failing, reason: 'rate_limited' });
    expect(await fail({ state: 'failing', reason: 'id_missing', counted: true })).toMatchObject({ ...failing, reason: 'id_missing' });
    expect(await fail({ state: 'blocked', reason: 'reconnect_needed' })).toMatchObject(blocked);
    expect(await fail({})).toMatchObject({ ...failing, reason: 'rate_limited' });
  });

  test('restart and enable with other arguments forget the restarts, and the same arguments give a stuck stream back as failing', async () => {
    const claim = await inPass('full', failing);
    await store.enable(claim);
    expect(await row()).toMatchObject(failing);
    await store.disable(claim.connectionId, owner);
    await store.enable(claim);
    expect(await row()).toMatchObject(failing);
    await race.pool`update integrations.syncs set state = 'blocked', reason = 'reconnect_needed'`;
    await store.enable(claim);
    expect(await row()).toMatchObject(blocked);
    await store.disable(claim.connectionId, owner);
    await store.enable(claim);
    expect(await row()).toMatchObject(failing);
    await store.enable({ ...claim, args: { org_id: 9 } });
    expect(await row()).toMatchObject({ restarts: 0 });
    await race.pool`update integrations.syncs set restarts = 2`;
    await store.restart(claim.connectionId, owner, 'contacts');
    expect(await row()).toMatchObject({ restarts: 0 });
  });

  // What a person or the app can call on a stream that a turn holds. Only a held stream between passes can be confirmed.
  const evictions: [string, (inside: typeof store, claim: SyncRow & Claim) => Promise<unknown>][] = [
    ['restart', (inside, claim) => inside.restart(claim.connectionId, owner, 'contacts')],
    ['disable', (inside, claim) => inside.disable(claim.connectionId, owner)],
    ['enable with other arguments', (inside, claim) => inside.enable({ ...claim, args: { org_id: 9 } })],
    ['confirm', (inside, claim) => inside.confirm(claim.connectionId, owner, 'contacts', 30)],
  ];
  const claimedWhileHeld = async () => { await holdThirty(); return due(); };

  test.each(evictions)('%s stops the turn that holds the stream and leaves it the claim, until it lets go or the claim runs out', async (_, evict) => {
    const claim = await claimedWhileHeld(), before = await row();
    await evict(store, claim);
    expect(await row()).toMatchObject({ claimed_by: 'a', claimed_until: before?.claimed_until as Date, revision: String(claim.revision + 1) });
    expect([await store.startPass(claim, 'full'), await page(queryOf(race.pool), claim, 'late'), await store.fail(claim, { reason: 'provider_error', retryMs: 0, counted: true })]).toEqual([null, null, null]);
    await store.removeGone(claim);
    expect(await row()).toBeDefined();
    await race.pool`update integrations.syncs set state = 'idle' where state = 'disabled'`;
    expect(await store.claim('b', MINUTE)).toBeNull();
    await store.release(claim);
    expect(await row()).toMatchObject({ claimed_by: null, claimed_until: null });
    expect(await store.claim('b', MINUTE)).not.toBeNull();
    await race.pool`update integrations.syncs set claimed_until = now() - interval '1 second'`;
    expect(await store.claim('c', MINUTE)).not.toBeNull();
  });

  test.each(evictions)('a page waiting on %s writes nothing', async (_, evict) => {
    const claim = await claimedWhileHeld(), before = await records();
    expect(await race.behind(query => evict(syncStore(query), claim), query => page(query, claim, 'late'))).toEqual([null, null]);
    expect(await records()).toEqual(before);
  });

  // Not confirm: a hold is confirmed between passes only, when no page is being saved.
  test.each(evictions.slice(0, 3))('%s waiting on a page that is being saved stops the turn that saved it', async (_, evict) => {
    const claim = held(await store.startPass(await claimed(), 'full'));
    let saved: SyncRow | null = null;
    await race.behind(async query => { saved = await page(query, claim, '1'); }, query => evict(syncStore(query), claim));
    expect((await records()).map(record => record.id as string)).toEqual(['1']);
    expect(await row()).toMatchObject({ claimed_by: 'a' });
    expect(await store.yieldTurn(held(saved))).toBeNull();
  });

  test('enable with the same arguments leaves the turn that holds the stream alone', async () => {
    const claim = await claimed();
    await store.enable({ ...claim, everySeconds: 120, fullEverySeconds: 120 });
    expect(await store.startPass(claim, 'full')).toMatchObject({ revision: claim.revision });
  });

  test('release frees only the claim with its own id, whatever its revision, and leaves the next run where it is', async () => {
    const claim = await claimed(), before = await row();
    for (const other of [{ worker: 'b' }, { stream: 'notes' }, { connectionId: 'other' }]) await store.release({ ...claim, ...other });
    expect(await row()).toEqual(before);
    await store.release({ ...claim, revision: claim.revision - 1 });
    expect(await row()).toEqual({ ...before, claimed_by: null, claimed_until: null });
  });

  test('a release waiting on another worker\'s claim frees nothing, and no claim passes on before a release is done', async () => {
    const claim = await claimed();
    await race.holder.begin(async tx => {
      await syncStore(queryOf(tx)).release(claim);
      expect(await store.claim('b', MINUTE)).toBeNull();
    });
    const second = held(await store.claim('a', MINUTE));
    await race.pool`update integrations.syncs set claimed_until = now() - interval '1 second'`;
    await race.behind(query => syncStore(query).claim('b', MINUTE), query => syncStore(query).release(second));
    expect(await row()).toMatchObject({ claimed_by: 'b', claimed_until: expect.any(Date) as Date });
  });

  test.each(evictions.slice(0, 2))('a remove whose delete waits on %s of a stream that is disabled already erases it all the same', async (_, act) => {
    const claim = await claimed();
    await page(queryOf(race.pool), claim, '1');
    await store.disable(claim.connectionId, owner);
    await race.behind(query => act(syncStore(query), claim), erase(claim.connectionId));
    expect([await records(), await row()]).toEqual([[], undefined]);
  });

  test('enable with other arguments leaves the revision of a disabled stream alone, and raises that of any other', async () => {
    const claim = await claimed();
    await store.disable(claim.connectionId, owner);
    const { revision } = await row() ?? {};
    await store.enable({ ...claim, args: { org_id: 9 } });
    expect(await row()).toMatchObject({ state: 'idle', args: { org_id: 9 }, revision: revision as string });
    await store.enable(claim);
    expect(await row()).toMatchObject({ revision: String(Number(revision) + 1) });
  });

  test('a remove whose delete waits on enable with other arguments of a disabled stream leaves it enabled, and a second remove erases it', async () => {
    const claim = await claimed();
    await page(queryOf(race.pool), claim, '1');
    await store.disable(claim.connectionId, owner);
    await race.behind(query => syncStore(query).enable({ ...claim, args: { org_id: 9 } }), erase(claim.connectionId));
    expect([(await records()).map(record => record.id as string), await row()]).toMatchObject([['1'], { state: 'idle', args: { org_id: 9 } }]);
    await store.remove(claim.connectionId, owner);
    expect([await records(), await row()]).toEqual([[], undefined]);
  });

  test('a heartbeat extends the claim with its own id, whatever its revision, and a turn yielded goes to the back of the queue', async () => {
    const claim = await claimed();
    for (const revision of [claim.revision, claim.revision - 1]) {
      await race.pool`update integrations.syncs set claimed_until = now()`;
      expect(await store.heartbeat({ ...claim, revision }, 10 * MINUTE)).toBe(true);
      expect(await race.pool`select from integrations.syncs where revision = 1 and claimed_until > now() + interval '9 minutes'`).toHaveLength(1);
    }
    expect(await store.heartbeat({ ...claim, worker: 'b' }, MINUTE)).toBe(false);
    const second = await add();
    await store.yieldTurn(claim);
    expect([await store.claim('b', MINUTE), await store.claim('b', MINUTE)]).toMatchObject([{ connectionId: second }, { connectionId: claim.connectionId }]);
  });
});
