import { afterAll, beforeAll, beforeEach, describe, expect, inject, test, vi } from 'vitest';
import type { ProviderHttpError } from '0-integrations/errors';
import type { Owner } from '0-integrations/handler';
import type { Checkpoint, Source, SyncChange, SyncEvent } from '0-integrations/sync';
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

describe('a turn of the sync worker on a real Postgres', { timeout: 30_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  let world: Awaited<ReturnType<typeof openSyncWorld>>, worker: ReturnType<typeof world.worker>, connectionId: string, owner: Owner;
  let changes: SyncChange[], events: SyncEvent[];
  beforeAll(async () => { world = await openSyncWorld(url); }, 30_000);
  afterAll(() => world.close());
  beforeEach(async () => {
    await world.sql`truncate integrations.syncs, integrations.records`;
    world.crm.clear();
    ({ connectionId, owner } = await world.connect());
    changes = [];
    events = [];
    worker = watching();
  });

  type Config = NonNullable<Parameters<typeof world.worker>[0]>;
  // A worker that records what it hands over. `before` runs first, with the number of the page that has something to hand over.
  const watching = (config: Config = {}, before: (page: number) => Promise<unknown> = () => Promise.resolve()) => {
    let pages = 0;
    return world.worker({ onEvent: event => { events.push(event); },
      onChanges: async change => { changes.push(change); await before(++pages); }, ...config });
  };
  const drain = (by = worker) => by.tick({ until: Date.now() + 20_000 });
  // Whether a failing turn rejects is not what these tests are about.
  const attempt = (by = worker) => drain(by).catch(() => undefined);
  const put = (stream: string, ...ids: number[]) => { for (const id of ids) world.crm.put(stream, { id, name: `n${String(id)}` }); };
  const sync = async (...streams: string[]) => { await worker.enable(connectionId, owner, { streams }); return drain(); };
  // Due, and free: until a failed turn releases its claim, the claim would keep the stream for five minutes.
  const due = () => world.sql`update integrations.syncs set next_run_at = now(), claimed_by = null, claimed_until = null`;
  const ids = async (stream = 'contacts') => (await world.rows(connectionId, stream)).map(row => row.id);
  const row = (stream = 'contacts') => world.syncRow(connectionId, stream);
  const status = async () => (await worker.status(connectionId, owner))[0];
  const delivered = () => changes.flatMap(change => change.records.map(({ id, kind }) => [id, kind]));
  const range = (count: number) => Array.from({ length: count }, (_, at) => at + 1);
  // A source of one stream, contacts, that yields these pages. Only a page marked done says that it is the last.
  const paged = (...pages: { raw: unknown[]; done?: true }[]): Source => ({ entry: world.source.entry, streams: { contacts: { changes: false, stable: true,
    async *pages() { for (const [at, { raw, done = false }] of pages.entries()) yield await Promise.resolve({ raw, next: done ? null : { page: String(at + 2) }, done }); } } } });

  test('a first sync copies every record with every field, and hands each one over as new', async () => {
    for (const id of range(5)) world.crm.put('contacts', { id, name: `n${String(id)}`, custom_fields: { tier: 'gold' }, undeclared: id });
    expect(await sync('contacts')).toEqual({ turns: 1 });
    const rows = await world.rows(connectionId, 'contacts');
    expect(rows.map(found => found.id)).toEqual(['1', '2', '3', '4', '5']);
    expect(rows[0]?.payload).toMatchObject({ id: 1, custom_fields: { tier: 'gold' }, undeclared: 1 });
    expect(await row()).toMatchObject({ state: 'idle', pass: null, generation: '1', claimed_by: null });
    expect(await status()).toMatchObject({ stream: 'contacts', live: 5, deleted: 0, freshAsOf: expect.any(String) as string, lastFullAt: expect.any(String) as string });
    expect(changes.map(({ records, ...change }) => ({ ...change, ids: records.map(record => record.id) }))).toEqual([['1', '2'], ['3', '4'], ['5']]
      .map(page => ({ connectionId, ...owner, provider: 'crm', stream: 'contacts', deleted: [], ids: page })));
    expect(changes[0]?.records[0]).toEqual({ id: '1', kind: 'new', raw: rows[0]?.payload });
    expect(events).toEqual([{ type: 'sync.pass_completed', connectionId, tenantId: owner.tenantId, provider: 'crm', stream: 'contacts', pass: 'full', changed: 5, deleted: 0 }]);
  });

  test('a changes pass over unchanged records writes no rows', async () => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    const versions = async () => [...await world.sql`select id, xmin::text from integrations.records order by id`], before = await versions();
    changes.length = 0;
    await worker.syncNow(connectionId, owner);
    expect(await drain()).toEqual({ turns: 1 });
    expect(await versions()).toEqual(before);
    expect(world.crm.requests.at(-1)?.query.get('updated_since')).toBeTruthy();
    expect(changes).toEqual([]);
    expect(events.at(-1)).toMatchObject({ pass: 'changes', changed: 0 });
  });

  test('a changes pass that reads an unchanged record the last full pass missed brings it to this generation', async () => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    await world.sql`update integrations.records set generation = 0, missing_since = 1 where id = '2'`;
    await worker.syncNow(connectionId, owner);
    await drain();
    expect(await world.sql`select distinct generation, missing_since from integrations.records`).toEqual([{ generation: '1', missing_since: null }]);
  });

  test('a full pass whose worker died after the last page and before the end completes on the next turn, and delivers nothing again', async () => {
    put('contacts', 1, 2, 3);
    put('notes', 1, 2, 3);
    await sync('contacts', 'notes');
    changes.length = 0;
    await world.sql`update integrations.syncs set pass = 'full', state = 'syncing', last_full_at = null, next_run_at = now()`;
    await drain();
    for (const stream of ['contacts', 'notes']) {
      expect(await row(stream)).toMatchObject({ pass: null, state: 'idle', generation: '1', last_full_at: expect.any(Date) as Date });
      expect(await ids(stream)).toEqual(['1', '2', '3']);
    }
    expect(changes).toEqual([]);
  });

  test('a changed record is delivered once, a full pass over unchanged records delivers nothing, and a deleted one comes back as new', async () => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    changes.length = 0;
    world.crm.put('contacts', { id: 2, name: 'renamed' });
    await worker.syncNow(connectionId, owner);
    await drain();
    expect(delivered()).toEqual([['2', 'changed']]);
    expect((await world.rows(connectionId, 'contacts'))[1]?.payload).toMatchObject({ name: 'renamed' });
    changes.length = 0;
    await worker.restart(connectionId, owner, 'contacts');
    await drain();
    expect(changes).toEqual([]);
    expect(await world.sql`select distinct generation from integrations.records`).toEqual([{ generation: '2' }]);
    await world.sql`update integrations.records set deleted_at = now(), payload = null where id = '3'`;
    await worker.syncNow(connectionId, owner);
    await drain();
    expect(delivered()).toEqual([['3', 'new']]);
    expect((await world.rows(connectionId, 'contacts'))[2]).toMatchObject({ deleted: false, payload: { id: 3 } });
  });

  test('a record changed just before a pass but visible only after it arrives with the next pass', async () => {
    put('contacts', 1);
    await sync('contacts');
    world.crm.put('contacts', { id: 9, update_time: new Date(Date.parse(String((await status())?.freshAsOf)) - 5000).toISOString() });
    await worker.syncNow(connectionId, owner);
    await drain();
    expect(events.at(-1)).toMatchObject({ pass: 'changes', changed: 1 });
    expect(await ids()).toEqual(['1', '9']);
  });

  test('a full pass starts a generation from the first page, and a changes pass goes on from the bookmark in the same one', async () => {
    put('contacts', 1);
    const started: Record<string, unknown>[] = [];
    worker = watching({}, async () => { started.push(await row()); });
    await sync('contacts');
    const { bookmark } = await row();
    expect(bookmark).toMatchObject({ page: null, since: expect.any(String) as string });
    put('contacts', 2);
    await worker.syncNow(connectionId, owner);
    await drain();
    await world.sql`update integrations.syncs set last_full_at = now() - interval '24 hours', next_run_at = now()`;
    world.crm.put('contacts', { id: 1, name: 'renamed' });
    await drain();
    expect(started).toMatchObject([{ pass: 'full', bookmark: null, generation: '1' }, { pass: 'changes', bookmark, generation: '1' }, { pass: 'full', bookmark: null, generation: '2' }]);
  });

  test('onChanges that throws leaves the bookmark where it was, and the page is delivered again', async () => {
    put('contacts', 1, 2, 3, 4, 5);
    let afterFirstPage: unknown;
    worker = watching({}, async page => {
      if (page !== 2) return;
      afterFirstPage = (await row()).bookmark;
      throw new Error('destination down');
    });
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    await attempt();
    expect(afterFirstPage).toMatchObject({ page: '2' });
    expect(await row()).toMatchObject({ bookmark: afterFirstPage, pass: 'full' });
    expect(await ids()).toEqual(['1', '2']);
    await due();
    await drain();
    expect(delivered().map(([id]) => id)).toEqual(['1', '2', '3', '4', '3', '4', '5']);
    expect(await ids()).toEqual(['1', '2', '3', '4', '5']);
    expect(await row()).toMatchObject({ state: 'idle', generation: '1' });
  });

  test('the same id twice in one page is saved once, with the later item', async () => {
    const answer = async (...texts: string[]) => {
      changes.length = 0;
      world.crm.answerNext(texts.map(text => ({ id: 1, text })));
      await worker.restart(connectionId, owner, 'notes');
      await drain();
      return [(await world.rows(connectionId, 'notes')).map(found => found.payload), changes.flatMap(change => change.records)];
    };
    await worker.enable(connectionId, owner, { streams: ['notes'] });
    const second = { id: 1, text: 'second' };
    expect(await answer('first', 'second')).toEqual([[second], [{ id: '1', kind: 'new', raw: second }]]);
    expect(await answer('third', 'second')).toEqual([[second], []]);
  });

  test('a NUL character in a string does not stop the stream or make the record look changed, and the hash still sees it', async () => {
    world.crm.put('notes', { id: 2, text: 'a\u0000b', update_time: '2026-01-01T00:00:00Z' });
    await sync('notes');
    expect((await world.rows(connectionId, 'notes'))[0]?.payload).toMatchObject({ text: 'ab' });
    changes.length = 0;
    await worker.restart(connectionId, owner, 'notes');
    await drain();
    expect(changes).toEqual([]);
    world.crm.put('notes', { id: 2, text: 'ab', update_time: '2026-01-01T00:00:00Z' });
    await worker.restart(connectionId, owner, 'notes');
    await drain();
    expect(delivered()).toEqual([['2', 'changed']]);
  });

  test('keep: false stores ids and hashes with no payload, and hands the records over', async () => {
    put('contacts', 1, 2, 3);
    worker = watching({ keep: false });
    await sync('contacts');
    expect(await world.rows(connectionId, 'contacts')).toEqual(['1', '2', '3'].map(id => ({ id, payload: null, deleted: false })));
    expect(changes[0]?.records[0]).toMatchObject({ id: '1', raw: { id: 1, name: 'n1' } });
    changes.length = 0;
    await worker.restart(connectionId, owner, 'contacts');
    await drain();
    expect(changes).toEqual([]);
  });

  test('the payload stored is what the provider sent, whatever onChanges does with the record', async () => {
    put('contacts', 1);
    worker = watching({ onChanges: change => { for (const { raw } of change.records) (raw as { name: string }).name = 'mine'; return Promise.resolve(); } });
    await sync('contacts');
    expect((await world.rows(connectionId, 'contacts'))[0]?.payload).toMatchObject({ name: 'n1' });
  });

  test('a turn stops after turnMs and the next one continues from the bookmark, and the event counts the whole pass', async () => {
    put('contacts', ...range(20));
    worker = watching({ turnMs: 1 }, () => new Promise(resolve => { setTimeout(resolve, 5); }));
    expect((await sync('contacts')).turns).toBeGreaterThan(1);
    expect(await world.rows(connectionId, 'contacts')).toHaveLength(20);
    expect(world.crm.requests).toHaveLength(10);
    expect(new Set(world.crm.requests.map(request => request.query.get('cursor'))).size).toBe(10);
    expect(events).toMatchObject([{ type: 'sync.pass_completed', pass: 'full', changed: 20 }]);
  });

  test('tick claims nothing past its deadline, and a turn under way ends with the page in flight', async () => {
    put('contacts', 1, 2, 3, 4, 5);
    const until = Date.now() + 60_000;
    let clock: { mockRestore: () => void } | undefined;
    worker = watching({}, () => { clock = vi.spyOn(Date, 'now').mockReturnValue(until); return Promise.resolve(); });
    await worker.enable(connectionId, owner);
    try { expect(await worker.tick({ until })).toEqual({ turns: 1 }); } finally { clock?.mockRestore(); }
    expect(world.crm.requests).toHaveLength(1);
    expect(await world.sql`select pass, claimed_by from integrations.syncs where next_run_at <= now() order by pass nulls last`)
      .toEqual([{ pass: 'full', claimed_by: null }, { pass: null, claimed_by: null }]);
  });

  test('a page extends the claim', async () => {
    put('contacts', 1, 2, 3);
    const long = () => world.sql`select from integrations.syncs where claimed_until > now() + interval '9 minutes'`;
    let extended = 0;
    worker = watching({ claimMs: 600_000 }, async page => {
      if (page === 1) await world.sql`update integrations.syncs set claimed_until = now() + interval '1 minute'`;
      else extended = (await long()).length;
    });
    await sync('contacts');
    expect(extended).toBe(1);
  });

  test('a turn whose claim was taken while it had a page in hand writes nothing more', async () => {
    put('contacts', 1, 2, 3, 4, 5);
    let taken: Record<string, unknown> | undefined;
    worker = watching({}, async page => {
      if (page !== 2) return;
      await world.sql`update integrations.syncs set claimed_by = 'other', claimed_until = now() + interval '1 hour', revision = revision + 1`;
      taken = await row();
    });
    await sync('contacts');
    expect(taken).toMatchObject({ claimed_by: 'other', bookmark: { page: '2' } });
    expect(await row()).toEqual(taken);
    expect(await ids()).toEqual(['1', '2']);
    expect(world.crm.requests).toHaveLength(2);
    expect(events).toEqual([]);
  });

  test('an item with no id leaves the others saved, and the stream incomplete until a full pass without one', async () => {
    world.crm.answerNext([{ id: 1 }, { name: 'no id' }]);
    await sync('contacts');
    expect(await ids()).toEqual(['1']);
    expect(await status()).toMatchObject({ state: 'idle', incomplete: true, lastFullAt: expect.any(String) as string });
    await worker.syncNow(connectionId, owner);
    await drain();
    expect(events.at(-1)).toMatchObject({ pass: 'changes' });
    expect(await status()).toMatchObject({ incomplete: true });
    await worker.restart(connectionId, owner, 'contacts');
    await drain();
    expect(await status()).toMatchObject({ incomplete: false });
  });

  test('a page whose items all have no id does not pass for an empty one', async () => {
    world.crm.answerNext([{ name: 'no id' }, { id: null }]);
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    await attempt();
    expect(await row()).toMatchObject({ pass: 'full', bookmark: null, last_full_at: null, fresh_as_of: null });
    expect([await ids(), changes, events]).toEqual([[], [], []]);
  });

  test('a changes pass whose only item has no id completes, and leaves the stream incomplete', async () => {
    put('contacts', 1);
    await sync('contacts');
    world.crm.answerNext([{ name: 'no id' }]);
    await worker.syncNow(connectionId, owner);
    await attempt();
    expect(events.at(-1)).toMatchObject({ type: 'sync.pass_completed', pass: 'changes', changed: 0 });
    expect(await status()).toMatchObject({ state: 'idle', incomplete: true, live: 1 });
  });

  test('a full pass whose last page is one item with no id completes with every other record, and leaves the stream incomplete', async () => {
    put('contacts', 1, 2, 3);
    worker = watching({}, () => { world.crm.answerNext([{ name: 'no id' }]); return Promise.resolve(); });
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    await attempt();
    expect(await ids()).toEqual(['1', '2']);
    expect(events).toMatchObject([{ type: 'sync.pass_completed', pass: 'full', changed: 2 }]);
    expect(await status()).toMatchObject({ state: 'idle', incomplete: true, lastFullAt: expect.any(String) as string });
  });

  test('a store that cannot answer whether the connection exists erases nothing', async () => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    await due();
    const get = vi.spyOn(world.store.connections, 'get').mockRejectedValue(new Error('store down'));
    try { await attempt(); } finally { get.mockRestore(); }
    expect(await ids()).toEqual(['1', '2', '3']);
    expect(await row()).toMatchObject({ pass: null, generation: '1' });
  });

  test('a source whose pages end without a last one does not complete the pass', async () => {
    worker = watching({ sources: [paged({ raw: [{ id: 1 }] })] });
    await worker.enable(connectionId, owner);
    await attempt();
    expect(await ids()).toEqual(['1']);
    expect(await row()).toMatchObject({ pass: 'full', bookmark: { page: '2' }, fresh_as_of: null, last_full_at: null });
    expect(events).toEqual([]);
  });

  test.each([['changed content', 'b', [['1', 'new'], ['1', 'changed']]], ['the same content', 'a', [['1', 'new']]]])('one id on two pages of one pass, the second with %s', async (_, text, handed) => {
    worker = watching({ sources: [paged({ raw: [{ id: 1, text: 'a' }] }, { raw: [{ id: 1, text }], done: true })] });
    await worker.enable(connectionId, owner);
    await drain();
    expect(delivered()).toEqual(handed);
    expect((await world.rows(connectionId, 'contacts')).map(found => found.payload)).toEqual([{ id: 1, text }]);
  });

  test('the ids 7 and \'7\' in one page are one record, with the later item', async () => {
    world.crm.answerNext([{ id: 7, text: 'number' }, { id: '7', text: 'string' }]);
    await sync('contacts');
    expect(await world.rows(connectionId, 'contacts')).toEqual([{ id: '7', payload: { id: '7', text: 'string' }, deleted: false }]);
    expect(delivered()).toEqual([['7', 'new']]);
  });

  test('without a listener a pass is not counted', async () => {
    put('contacts', 1);
    const query = queryOf(world.sql), asked: string[] = [];
    worker = world.worker({ query: (text, params) => { asked.push(text); return query(text, params); } });
    await sync('contacts');
    expect(await row()).toMatchObject({ state: 'idle', pass: null, generation: '1' });
    expect(asked.filter(text => text.includes('as changed'))).toEqual([]);
  });

  test('a confirmed hold is kept, and claimed once, while there is no sweep', async () => {
    put('contacts', 1);
    await sync('contacts');
    await world.sql`update integrations.syncs set state = 'held', held_deletions = 30, held_generation = generation, next_run_at = now() + interval '1 hour'`;
    expect(await worker.confirmDeletions(connectionId, owner, 'contacts', 30)).toBe(true);
    const { revision } = await row();
    await attempt();
    expect(await row()).toMatchObject({ pass: 'sweep', held_deletions: 30, confirmed_generation: '1', revision: String(Number(revision) + 1) });
  });

  test('an empty account completes its first pass', async () => {
    await sync('contacts', 'notes');
    expect(await worker.status(connectionId, owner)).toMatchObject([{ state: 'idle', live: 0, freshAsOf: expect.any(String) as string }, { state: 'idle', freshAsOf: expect.any(String) as string }]);
    expect(changes).toEqual([]);
  });

  test('the arguments of the stream and the interval of its source reach the client', async () => {
    const open = vi.spyOn(world.app, 'open');
    try {
      for (const minIntervalMs of [undefined, 1]) {
        worker = watching({ sources: [{ ...world.source, ...minIntervalMs !== undefined && { minIntervalMs } }] });
        await worker.enable(connectionId, owner, { streams: ['contacts'], args: { contacts: { limit: minIntervalMs ?? 7 } } });
        await drain();
      }
      expect(open.mock.calls.map(call => call.slice(1))).toEqual([[connectionId, owner, {}], [connectionId, owner, { minIntervalMs: 1 }]]);
    } finally { open.mockRestore(); }
    expect(world.crm.requests.map(request => request.query.get('limit'))).toEqual(['7', '1']);
  });

  test('an onEvent that throws or rejects does not stop the worker', async () => {
    for (const onEvent of [() => { throw new Error('observer'); }, () => Promise.reject(new Error('observer'))]) {
      worker = watching({ onEvent });
      await worker.enable(connectionId, owner, { streams: ['contacts'] });
      await worker.restart(connectionId, owner, 'contacts');
      expect(await drain()).toEqual({ turns: 1 });
      expect(await row()).toMatchObject({ state: 'idle', claimed_by: null });
    }
  });

  test('a connection that is gone has its syncs and records removed at the next due time, disabled streams too, and no provider call', async () => {
    put('contacts', 1);
    put('notes', 1);
    await sync('contacts', 'notes');
    await worker.disable(connectionId, owner, ['notes']);
    const other = await world.connect();
    await worker.enable(other.connectionId, owner, { streams: ['notes'] });
    await drain();
    await world.app.disconnect(connectionId, owner);
    world.crm.requests.length = 0;
    expect(await drain()).toEqual({ turns: 0 });
    await due();
    expect(await drain()).toEqual({ turns: 2 });
    expect(await world.sql`select connection_id, stream from integrations.syncs`).toEqual([{ connection_id: other.connectionId, stream: 'notes' }]);
    expect(await world.sql`select connection_id from integrations.records`).toEqual([{ connection_id: other.connectionId }]);
    expect(world.crm.requests.map(request => request.stream)).toEqual(['notes']);
  });

  test('a connection the app does not open for the stream\'s owner is gone too', async () => {
    put('contacts', 1);
    await sync('contacts');
    await due();
    await drain(watching({ app: { open: () => Promise.resolve(null) } }));
    expect([await worker.status(connectionId, owner), await ids()]).toEqual([[], []]);
  });
});
