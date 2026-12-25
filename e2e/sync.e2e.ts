import { afterAll, beforeAll, describe, expect, inject, test } from 'vitest';
import type { ProviderHttpError } from '0-integrations/errors';
import type { Owner } from '0-integrations/handler';
import type { Checkpoint } from '0-integrations/sync';
import { queryOf } from './support/database.js';
import { openSyncWorld } from './support/sync-world.js';

const url = inject('databaseUrl');

describe('the sync worker on a real Postgres', () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  let world: Awaited<ReturnType<typeof openSyncWorld>>, worker: ReturnType<typeof world.worker>, connectionId: string, owner: Owner;
  beforeAll(async () => {
    world = await openSyncWorld(url);
    worker = world.worker();
    ({ connectionId, owner } = await world.connect());
  }, 30_000);
  afterAll(() => world.close());
  const inAnHour = () => world.sql`update integrations.syncs set next_run_at = now() + interval '1 hour', reason = null where connection_id = ${connectionId}`;

  test('the fake CRM is walked through its source: cursors, page numbers, changes, a failure', async () => {
    const api = await world.app.open(world.source.entry, connectionId, owner);
    if (!api) throw new Error('missing connection');
    const { contacts, notes } = world.source.streams;
    const walk = async (stream: typeof contacts, from: Checkpoint | null = null) => {
      const pages = [];
      for await (const page of stream?.pages(api, { args: {}, from, lookbackMs: 0, signal: new AbortController().signal }) ?? []) pages.push(page);
      return { ids: pages.map(page => page.raw.map(item => (item as { id: number }).id)), raw: pages.flatMap(page => page.raw), next: pages.at(-1)?.next ?? null };
    };
    for (const id of [10, 9, 2, 1, 3]) world.crm.put('contacts', { id, tier: 'gold', update_time: '2026-01-01T00:00:00Z' });
    for (const id of [1, 2, 3]) world.crm.put('notes', { id });
    const full = await walk(contacts);
    expect(full.ids).toEqual([[1, 2], [3, 9], [10]]);
    expect(full.raw[0]).toEqual({ id: 1, tier: 'gold', update_time: '2026-01-01T00:00:00Z' });
    expect((await walk(notes)).ids).toEqual([[1, 2], [3]]);
    world.crm.put('contacts', { id: 9, tier: 'silver' });
    world.crm.drop('contacts', 1);
    expect((await walk(contacts, full.next)).ids).toEqual([[9]]);
    expect(world.crm.requests.map(({ stream, query }) => [stream, query.get('cursor') ?? query.get('page'), query.has('updated_since')])).toEqual([
      ['contacts', null, false], ['contacts', '2', false], ['contacts', '9', false], ['notes', null, false], ['notes', '2', false], ['contacts', null, true]]);
    world.crm.failNext(429, { 'retry-after': '120' });
    await expect(walk(contacts)).rejects.toMatchObject({ code: 'rate_limited', retryAfterMs: 120_000 } satisfies Partial<ProviderHttpError>);
    expect((await walk(contacts)).ids).toEqual([[2, 3], [9, 10]]);
    expect(world.crm.requests).toHaveLength(9);
  });

  test('enable makes one due row per stream, with the defaults', async () => {
    expect(await worker.enable(connectionId, owner)).toBe(true);
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ every_seconds: 300, full_every_seconds: 86_400, state: 'idle', pass: null, bookmark: null,
      tenant_id: owner.tenantId, owner_id: owner.ownerId, provider: 'crm', args: {} });
    expect(await world.syncRow(connectionId, 'notes')).toMatchObject({ every_seconds: 3600 });
    expect(await world.sql`select stream from integrations.syncs where next_run_at <= now() order by stream`).toEqual([{ stream: 'contacts' }, { stream: 'notes' }]);
  });

  test('enable refuses a connection of another owner and a provider with no source', async () => {
    expect(await worker.enable(connectionId, { ...owner, ownerId: 'someone-else' })).toBe(false);
    expect(await worker.enable(connectionId, { ...owner, tenantId: 'other' })).toBe(false);
    expect(await worker.enable('missing', owner)).toBe(false);
    expect(await world.worker({ sources: [] }).enable(connectionId, owner)).toBe(false);
  });

  test.each([{ every: 59 }, { every: 600, fullEvery: 300 }, { every: 60.5 }, { every: NaN }, { fullEvery: Infinity }])('enable refuses %j', async options => {
    await expect(worker.enable(connectionId, owner, options)).rejects.toThrow('every_invalid');
  });

  test('enable refuses a stream its source does not have, and changes none of the others', async () => {
    await expect(worker.enable(connectionId, owner, { streams: ['notes', 'deals'], every: 90 })).rejects.toThrow('stream_unknown: deals');
    expect(await world.syncRow(connectionId, 'notes')).toMatchObject({ every_seconds: 3600 });
  });

  test('enable again changes the schedule and keeps the bookmark; after disable it resumes', async () => {
    await world.sql`update integrations.syncs set bookmark = '{"page":"x"}', generation = 3, claimed_by = 'w', claimed_until = now() + interval '1 hour' where connection_id = ${connectionId}`;
    await worker.disable(connectionId, owner, ['contacts']);
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'disabled', claimed_by: null, claimed_until: null });
    expect(await world.syncRow(connectionId, 'notes')).toMatchObject({ state: 'idle', claimed_by: 'w' });
    await worker.enable(connectionId, owner, { every: 120 });
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'idle', every_seconds: 120, bookmark: { page: 'x' }, generation: '3' });
    expect(await world.syncRow(connectionId, 'notes')).toMatchObject({ claimed_by: 'w', bookmark: { page: 'x' } });
  });

  test('a shorter schedule brings the next run forward, and the same one leaves it alone', async () => {
    const wait = async () => Math.round((Date.parse((await worker.status(connectionId, owner))[0]?.nextRunAt ?? '') - Date.now()) / 60_000);
    await inAnHour();
    await worker.enable(connectionId, owner, { every: 120 });
    expect(await wait()).toBeGreaterThan(50);
    await worker.enable(connectionId, owner, { every: 60 });
    expect(await wait()).toBeLessThanOrEqual(1);
  });

  test('enable with new arguments starts the stream over, and takes it from a worker that is mid-pass', async () => {
    const other = await world.syncRow(connectionId, 'notes');
    await world.sql`update integrations.syncs set pass = 'full', last_full_at = now(), claimed_by = 'w', claimed_until = now() + interval '1 hour'
      where connection_id = ${connectionId} and stream = 'contacts'`;
    await inAnHour();
    await worker.enable(connectionId, owner, { every: 60, args: { contacts: { org_id: 9 } } });
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ args: { org_id: 9 }, bookmark: null, pass: null, last_full_at: null, claimed_by: null, generation: '3' });
    expect(await world.sql`select stream from integrations.syncs where next_run_at <= now()`).toEqual([{ stream: 'contacts' }]);
    expect(await world.syncRow(connectionId, 'notes')).toMatchObject({ bookmark: other.bookmark });
  });

  test('no function touches a connection for another owner', async () => {
    await world.sql`insert into integrations.records (connection_id, stream, id, tenant_id, hash, payload, generation, deleted_at) values
      (${connectionId}, 'contacts', '1', ${owner.tenantId}, 'h', '{}', 1, null), (${connectionId}, 'contacts', '2', ${owner.tenantId}, 'h', null, 1, now())`;
    await inAnHour();
    await world.sql`update integrations.syncs set state = 'held', held_deletions = 30, held_generation = generation where connection_id = ${connectionId} and stream = 'contacts'`;
    const all = () => world.sql`select s.*, (select count(*) from integrations.records) as records from integrations.syncs s order by stream`;
    const before = [...await all()];
    for (const other of [{ ...owner, tenantId: 'other' }, { ...owner, ownerId: 'someone-else' }]) {
      expect(await worker.status(connectionId, other)).toEqual([]);
      expect(await worker.syncNow(connectionId, other)).toBe(0);
      expect(await worker.restart(connectionId, other, 'contacts')).toBe(false);
      expect(await worker.confirmDeletions(connectionId, other, 'contacts', 30)).toBe(false);
      await worker.disable(connectionId, other);
      await worker.remove(connectionId, other);
    }
    expect([...await all()]).toEqual(before);
  });

  test('status has one entry per stream, with its counts and its times as ISO strings', async () => {
    const time = expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/u) as string;
    await world.sql`update integrations.syncs set fresh_as_of = now(), last_full_at = now(), reason = 'provider_error', incomplete = true where connection_id = ${connectionId} and stream = 'contacts'`;
    expect(await worker.status(connectionId, owner)).toEqual([
      { stream: 'contacts', state: 'held', reason: 'provider_error', pass: null, freshAsOf: time, nextRunAt: time, lastFullAt: time, live: 1, deleted: 1, heldDeletions: 30, incomplete: true },
      { stream: 'notes', state: 'idle', reason: null, pass: null, freshAsOf: null, nextRunAt: time, lastFullAt: null, live: 0, deleted: 0, heldDeletions: 0, incomplete: false }]);
  });

  test('confirmDeletions sweeps a held stream between passes, and never a full pass that is part way', async () => {
    await world.sql`update integrations.syncs set pass = 'full' where connection_id = ${connectionId} and stream = 'contacts'`;
    expect(await worker.confirmDeletions(connectionId, owner, 'contacts', 30)).toBe(false);
    await world.sql`update integrations.syncs set pass = null, claimed_by = 'w' where connection_id = ${connectionId} and stream = 'contacts'`;
    expect(await worker.confirmDeletions(connectionId, owner, 'contacts', 29)).toBe(false);
    expect(await worker.confirmDeletions(connectionId, owner, 'contacts', 30)).toBe(true);
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ pass: 'sweep', confirmed_generation: '3', claimed_by: null });
    expect(await worker.confirmDeletions(connectionId, owner, 'notes', 0)).toBe(false);
  });

  test('restart starts one stream over and takes it from a worker that is mid-pass', async () => {
    await world.sql`update integrations.syncs set bookmark = '{"page":"x"}', claimed_by = 'w', claimed_until = now() + interval '1 hour' where connection_id = ${connectionId}`;
    expect(await worker.restart(connectionId, owner, 'contacts')).toBe(true);
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ pass: null, bookmark: null, last_full_at: null, claimed_by: null });
    expect(await world.syncRow(connectionId, 'notes')).toMatchObject({ bookmark: { page: 'x' }, claimed_by: 'w' });
    expect(await worker.restart(connectionId, owner, 'deals')).toBe(false);
  });

  test('syncNow leaves a stream alone while a live worker holds it, or while it is disabled', async () => {
    await inAnHour();
    expect(await worker.syncNow(connectionId, owner, ['notes'])).toBe(0);
    await world.sql`update integrations.syncs set claimed_until = now() - interval '1 second' where connection_id = ${connectionId} and stream = 'notes'`;
    expect(await worker.syncNow(connectionId, owner, ['notes'])).toBe(1);
    await worker.disable(connectionId, owner);
    await inAnHour();
    expect(await worker.syncNow(connectionId, owner)).toBe(0);
    await worker.enable(connectionId, owner);
  });

  test('a hundred syncNow calls leave one row due once', async () => {
    await inAnHour();
    const changed = await Promise.all(Array.from({ length: 100 }, () => worker.syncNow(connectionId, owner, ['contacts'])));
    expect(changed.reduce((sum, n) => sum + n, 0)).toBe(1);
  });

  test('a syncNow that began before another one made the row due changes nothing', async () => {
    await inAnHour();
    const changed = await world.sql.begin(async tx => {
      await tx`select 1`;
      const other = await worker.syncNow(connectionId, owner, ['contacts']);
      return [other, await world.worker({ query: queryOf(tx) }).syncNow(connectionId, owner, ['contacts'])];
    });
    expect(changed).toEqual([1, 0]);
  });

  test('remove erases the syncs and the records, and none of another connection', async () => {
    const other = await world.connect();
    await worker.enable(other.connectionId, owner);
    await world.sql`insert into integrations.records (connection_id, stream, id, tenant_id, hash, generation) values (${other.connectionId}, 'contacts', '1', ${owner.tenantId}, 'h', 1)`;
    await worker.remove(connectionId, owner);
    expect(await worker.status(connectionId, owner)).toEqual([]);
    expect(await world.rows(connectionId, 'contacts')).toEqual([]);
    expect(await worker.status(other.connectionId, owner)).toMatchObject([{ stream: 'contacts', live: 1 }, { stream: 'notes', live: 0 }]);
  });
});
