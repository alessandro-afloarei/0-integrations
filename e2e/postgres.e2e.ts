import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { afterAll, describe, expect, inject, test } from 'vitest';
import { linear } from '0-integrations/catalogue/linear';
import { lockFrom } from '0-integrations/credentials';
import { postgresKeys, postgresStore } from '0-integrations/postgres';
import { sync } from '0-integrations/sync';
import { checkConnectionStore, checkKeys, fakeProvider } from '0-integrations/testing';
import type { NewConnection, Sealed } from '0-integrations/vault';
import { issuesDb } from '../examples/linear-sync/store.js';
import { queryOf } from './support/database.js';
import { connectOAuth, GOOD_KEY, openApp, outcome } from './support/derive.js';
import { openRace } from './support/race.js';
import { openWorld } from './support/world.js';

const url = inject('databaseUrl');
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
  const { pool, holder, racers, behind, close } = openRace(url);
  afterAll(close);
  const store = postgresStore(queryOf(pool));
  const keys = postgresKeys(queryOf(pool));

  test('the store keeps the connection contract', async () => {
    await checkConnectionStore(store);
  });

  test('the keys keep the keys contract, the lock included', async () => {
    await Promise.all([checkKeys(keys), checkKeys(keys)]);
  });

  test('the Linear example resumes from the last committed page and rejects an overtaken writer', async () => {
    const world = await openWorld();
    const app = await openApp(world, [linear]);
    try {
      world.serve(fakeProvider(linear, { key: GOOD_KEY }));
      const { connection: id } = await outcome((await connectOAuth(app, world, linear)).done);
      if (!id) throw new Error('Linear sign-in failed');
      await pool.unsafe(readFileSync('examples/linear-sync/schema.sql', 'utf8'));
      await pool`insert into linear_syncs (connection_id) values (${id})`;
      const db = issuesDb(queryOf(pool));
      const stale = await db.issues(id);
      const issue = (id: string, title: string) => ({ id, title, url: 'https://example.test/issue', team: { id: 'team' },
        state: { id: 'new', name: 'New' }, createdAt: '2026-01-01', updatedAt: '2026-02-01' });
      const page = (node: unknown, cursor: string | null) => (_request: unknown, response: ServerResponse) => {
        const pageInfo = { hasNextPage: cursor !== null, endCursor: cursor };
        response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ data: { issues: { nodes: [node], pageInfo } } }));
      };
      world.script(call => call.body.includes('query Issues'),
        page(issue('1', 'current'), 'A'), page(issue('2', 'second'), 'B'), page(issue('1', 'stale'), 'A'),
        page(issue('1', 'stale'), 'B'), page({ id: 'bad' }, 'C'), page(issue('3', 'last'), null));
      const run = async () => {
        const api = await app.jobs.open(linear, id, app.owner);
        if (!api) throw new Error('missing connection');
        const writer = await db.issues(id);
        return sync({ client: api, operation: 'issues.list', args: { teamId: 'team' }, from: writer.next, onPage: writer.save,
          key: id, lock: lockFrom(keys), until: Date.now() + 30_000 });
      };
      const state = async () => [...await pool`select revision, issues_next->>'page' as cursor, id, data->>'title' as title,
        data->'team'->>'id' as team from linear_syncs join issues using (connection_id) where connection_id = ${id} order by id`];
      await expect(run()).rejects.toMatchObject({ detail: 'cursor_repeated' });
      await expect(stale.reset()).rejects.toThrow('sync_overtaken');
      await expect(run()).rejects.toMatchObject({ detail: 'cursor_repeated' });
      await expect(run()).rejects.toThrow('incomplete_page');
      const items = [{ id: '1', title: 'current' }, { id: '2', title: 'second' }];
      expect(await state()).toEqual(items.map(item => ({ ...item, revision: 2, cursor: 'B', team: 'team' })));
      await expect(run()).resolves.toEqual({ done: true, next: null });
      expect(await state()).toEqual([...items, { id: '3', title: 'last' }].map(item => ({ ...item, revision: 3, cursor: null, team: 'team' })));
      const calls = world.seen.filter(call => call.body.includes('query Issues')).map(call => JSON.parse(call.body) as { query: string; variables: unknown });
      expect(calls.every(call => call.query.includes('team: { id: { eq: $teamId } }'))).toBe(true);
      expect(calls.map(call => call.variables)).toEqual([undefined, 'A', 'B', 'B', 'B', 'B'].map(after => ({ teamId: 'team', ...after && { after } })));
      expect(await app.jobs.disconnect(id, app.owner)).toBe(true);
      expect(await app.store.connections.get(id)).toBeNull();
    } finally { await Promise.all([app.close(), world.close()]); }
  });

  test('a synced page stores the fields the entry does not declare, and the items it skipped', async () => {
    const world = await openWorld();
    const app = await openApp(world, [linear]);
    try {
      world.serve(fakeProvider(linear, { key: GOOD_KEY }));
      const { connection: id } = await outcome((await connectOAuth(app, world, linear)).done);
      if (!id) throw new Error('Linear sign-in failed');
      const table = `raw_issues_${randomUUID().replaceAll('-', '')}`;
      await pool.unsafe(`create table ${table} (id text primary key, data jsonb not null)`);
      const kept = { id: '1', title: 'kept', url: 'https://example.test/issue', team: { id: 'team' }, state: { id: 'new', name: 'New' },
        createdAt: '2026-01-01', updatedAt: '2026-02-01', customFields: { tier: 'gold' } };
      world.script(call => call.body.includes('query Issues'), (_request: unknown, response: ServerResponse) => {
        response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ data: { issues: {
          nodes: [kept, { id: 'bad', undeclared: true }], pageInfo: { hasNextPage: false, endCursor: null } } } }));
      });
      const api = await app.jobs.open(linear, id, app.owner);
      if (!api) throw new Error('missing connection');
      await expect(sync({ client: api, operation: 'issues.list', args: { teamId: 'team' }, from: null, key: id, lock: lockFrom(keys),
        until: Date.now() + 30_000, onPage: async page => {
          expect(page.skipped).toEqual(['bad']);
          expect(page.records).toHaveLength(1);
          expect(page.records[0]).not.toHaveProperty('customFields');
          for (const item of page.raw as { id: string }[]) await pool.unsafe(`insert into ${table} (id, data) values ($1, $2::text::jsonb)`, [item.id, JSON.stringify(item)]);
        } })).resolves.toEqual({ done: true, next: null });
      expect([...await pool.unsafe(`select id, data from ${table} order by id`)]).toEqual([{ id: '1', data: kept }, { id: 'bad', data: { id: 'bad', undeclared: true } }]);
      await pool.unsafe(`drop table ${table}`);
    } finally { await Promise.all([app.close(), world.close()]); }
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

  test('status updates preserve the last known authorization cutoff on an older row', async () => {
    const row = connection();
    await store.connections.insert(row);
    await pool`update integrations.connections set authorized_at = null, updated_at = clock_timestamp() - interval '1 minute'
      where id = ${row.id}`;
    await store.connections.setStatus?.(row.id, 'needs_reauth', 'grant_revoked');
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId, { authorizedBy: Date.now() - 30_000 })).toBe(true);
  });

  test('a grant that a version before 0.18.0 replaced after postgres-003.sql outlives a deauthorization from before it', async () => {
    const row = connection();
    await store.connections.insert(row);
    await sleep(20);
    const notice = Date.now();
    await sleep(20);
    // The replace of 0.17.0, which knows no `authorized_at`.
    await pool`update integrations.connections set status = 'active', last_error = null, last_refreshed_at = now(), version = version + 1, updated_at = now()
      where id = ${row.id} and version = 1`;
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId, { authorizedBy: notice })).toBe(false);
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId, { authorizedBy: Date.now() + 1000 })).toBe(true);
  });

  test('postgres-003.sql applied again removes the default its first version gave authorized_at', async () => {
    const file = readFileSync('src/postgres-003.sql', 'utf8');
    const standing = () => pool`select column_default from information_schema.columns
      where table_schema = 'integrations' and table_name = 'connections' and column_name = 'authorized_at'`;
    await pool`alter table integrations.connections alter column authorized_at set default clock_timestamp()`;
    await pool.unsafe(file);
    expect(await standing()).toEqual([{ column_default: null }]);
  });

  test('a connection saved late in a transaction outlives a deauthorization from after the transaction began', async () => {
    const row = connection();
    const notice = await pool.begin(async held => {
      await held`select now()`;
      await sleep(20);
      const at = Date.now();
      await sleep(20);
      await postgresStore(queryOf(held)).connections.insert(row);
      return at;
    });
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId, { authorizedBy: notice })).toBe(false);
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId)).toBe(true);
  });

  test('a refresh of a new connection keeps the time it was authorized', async () => {
    const row = connection();
    await store.connections.insert(row);
    await sleep(20);
    const notice = Date.now();
    await sleep(20);
    expect(await store.connections.replace(row.id, sealed('refreshed'), 1)).toBe(true);
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId, { authorizedBy: notice })).toBe(true);
  });

  test('a deauthorization cutoff distinguishes authorizations within the same millisecond', async () => {
    const row = connection();
    await store.connections.insert(row);
    await pool`update integrations.connections set authorized_at = '2026-01-01T00:00:00.000500Z' where id = ${row.id}`;
    const at = Date.parse('2026-01-01T00:00:00Z');
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId, { authorizedBy: at + 0.25 })).toBe(false);
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId, { authorizedBy: at + 0.5 })).toBe(true);
  });

  test('a disconnect and an old deauthorization waiting on a reconnect both leave the new grant intact', async () => {
    const row = connection();
    await store.connections.insert(row);
    const cutoff = new Date(Date.now() - 60_000);
    await pool`update integrations.connections set authorized_at = ${cutoff} where id = ${row.id}`;
    const removed = await behind(query => postgresStore(query).connections.replace(row.id, sealed('new'), 1, { unverified: false }),
      (query, at) => postgresStore(query).connections.remove(row.id, row.tenantId, row.ownerId,
        at === 0 ? { expectedVersion: 1 } : { authorizedBy: cutoff.getTime() }));
    expect([removed, (await store.connections.read(row.id))?.sealed]).toEqual([[false, false], sealed('new')]);
    expect(await store.connections.remove(row.id, row.tenantId, row.ownerId, { expectedVersion: 2 })).toBe(true);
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
    await pool.begin(async tx => {
      const local = postgresKeys(queryOf(tx));
      await tx`insert into integrations.keys (key, value, expires_at) values (${expired}, 'old', now() - interval '1 second')`;
      await local.add(live, 'live', 60);
      expect(await local.prune()).toBeGreaterThanOrEqual(1);
      expect(await tx`select key from integrations.keys where key = ${expired}`).toEqual([]);
      expect(await local.take(live)).toBe('live');
    });

    const plan = await holder.begin(async tx => {
      await tx`set local enable_seqscan = off`;
      return tx`explain (format json) delete from integrations.keys where expires_at <= statement_timestamp()`;
    });
    expect(JSON.stringify(plan)).toContain('keys_expires');
  });

  test.each(['a row already there', 'no row yet'])('sends waiting behind an uncommitted hold are refused by it, with %s', async row => {
    const key = `pace:${randomUUID()}`;
    if (row !== 'no row yet') await keys.pace(key, 1);
    const waits = await behind(query => postgresKeys(query).pace(key, 100, { holdMs: 60_000 }), query => postgresKeys(query).pace(key, 100, { maxWaitMs: 1000 }));
    expect(waits.every(wait => wait > 1000)).toBe(true);
    const left = await keys.pace(key, 100, { maxWaitMs: 1000 });
    expect([left > 1000, left <= 60_000]).toEqual([true, true]);
  });

  test('prune removes a pace row whose time has passed and keeps one that has not', async () => {
    const [past, ahead] = [`pace:${randomUUID()}`, `pace:${randomUUID()}`];
    await keys.pace(past, 1);
    await keys.pace(ahead, 1, { holdMs: 60_000 });
    await sleep(20);
    await keys.prune();
    const rows = await pool`select key from integrations.paces where key in (${past}, ${ahead})`;
    expect(rows.map(row => row.key as string)).toEqual([ahead]);
  });
});
