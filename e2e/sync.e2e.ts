import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, test, vi } from 'vitest';
import { GrantRevoked, ProviderHttpError, RefreshBusy } from '0-integrations/errors';
import type { Owner } from '0-integrations/handler';
import type { Query } from '0-integrations/postgres';
import type { Checkpoint, Source, SyncChange, SyncEvent } from '0-integrations/sync';
import { queryOf } from './support/database.js';
import { openSyncWorld, pause } from './support/sync-world.js';

const url = inject('databaseUrl');

describe('the sync worker on a real Postgres', { timeout: 30_000 }, () => {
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
  afterAll(() => world.close(), 30_000);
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

  test('enable refuses arguments for a stream its source does not have, and changes nothing', async () => {
    const before = await world.syncRow(connectionId, 'contacts');
    await expect(worker.enable(connectionId, owner, { args: { contact: { org_id: 7 } }, every: 90 })).rejects.toThrow('stream_unknown: contact');
    expect(await world.syncRow(connectionId, 'contacts')).toEqual(before);
  });

  test('enable refuses arguments for a stream it is not enabling, and changes nothing', async () => {
    const both = async () => [await world.syncRow(connectionId, 'contacts'), await world.syncRow(connectionId, 'notes')], before = await both();
    await expect(worker.enable(connectionId, owner, { streams: ['notes'], args: { contacts: { org_id: 7 } }, every: 90 })).rejects.toThrow('stream_unknown: contacts');
    expect(await both()).toEqual(before);
  });

  test('enable again changes the schedule and keeps the bookmark; after disable it resumes', async () => {
    await world.sql`update integrations.syncs set bookmark = '{"page":"x"}', generation = 3, claimed_by = 'w', claimed_until = now() + interval '1 hour' where connection_id = ${connectionId}`;
    await worker.disable(connectionId, owner, ['contacts']);
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'disabled', claimed_by: 'w', claimed_until: expect.any(Date) as Date, revision: '1' });
    expect(await world.syncRow(connectionId, 'notes')).toMatchObject({ state: 'idle', claimed_by: 'w', revision: '0' });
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

  test.each([[''], ['id'], ['name', 'id']])('enable refuses to switch off %j, and a field of a stream it is not enabling, and changes nothing', async (...paths) => {
    const before = await world.syncRow(connectionId, 'contacts');
    await expect(worker.enable(connectionId, owner, { omit: { contacts: paths }, every: 90 })).rejects.toThrow(new TypeError('omit_invalid: contacts'));
    await expect(worker.enable(connectionId, owner, { streams: ['notes'], omit: { contacts: ['name'] }, every: 90 })).rejects.toThrow('stream_unknown: contacts');
    expect(await world.syncRow(connectionId, 'contacts')).toEqual(before);
  });

  test('enable with new arguments starts the stream over, and stops a worker that is mid-pass, which keeps its claim', async () => {
    const other = await world.syncRow(connectionId, 'notes');
    await world.sql`update integrations.syncs set pass = 'full', last_full_at = now(), claimed_by = 'w', claimed_until = now() + interval '1 hour'
      where connection_id = ${connectionId} and stream = 'contacts'`;
    await inAnHour();
    await worker.enable(connectionId, owner, { every: 60, args: { contacts: { org_id: 9 } } });
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ args: { org_id: 9 }, bookmark: null, pass: null, last_full_at: null, claimed_by: 'w', revision: '2', generation: '3' });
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
      { stream: 'contacts', state: 'held', reason: 'provider_error', pass: null, freshAsOf: time, nextRunAt: time, lastFullAt: time, live: 1, deleted: 1, heldDeletions: 30, incomplete: true, omit: [] },
      { stream: 'notes', state: 'idle', reason: null, pass: null, freshAsOf: null, nextRunAt: time, lastFullAt: null, live: 0, deleted: 0, heldDeletions: 0, incomplete: false, omit: [] }]);
  });

  test('confirmDeletions sweeps a held stream between passes, and never a full pass that is part way', async () => {
    await world.sql`update integrations.syncs set pass = 'full' where connection_id = ${connectionId} and stream = 'contacts'`;
    expect(await worker.confirmDeletions(connectionId, owner, 'contacts', 30)).toBe(false);
    await world.sql`update integrations.syncs set pass = null, claimed_by = 'w' where connection_id = ${connectionId} and stream = 'contacts'`;
    expect(await worker.confirmDeletions(connectionId, owner, 'contacts', 29)).toBe(false);
    expect(await worker.confirmDeletions(connectionId, owner, 'contacts', 30)).toBe(true);
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ pass: 'sweep', confirmed_generation: '3', claimed_by: 'w', revision: '3' });
    expect(await worker.confirmDeletions(connectionId, owner, 'notes', 0)).toBe(false);
  });

  test('restart starts one stream over and stops a worker that is mid-pass, which keeps its claim', async () => {
    await world.sql`update integrations.syncs set bookmark = '{"page":"x"}', claimed_by = 'w', claimed_until = now() + interval '1 hour' where connection_id = ${connectionId}`;
    expect(await worker.restart(connectionId, owner, 'contacts')).toBe(true);
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ pass: null, bookmark: null, last_full_at: null, claimed_by: 'w', revision: '4' });
    expect(await world.syncRow(connectionId, 'notes')).toMatchObject({ bookmark: { page: 'x' }, claimed_by: 'w', revision: '0' });
    expect(await worker.restart(connectionId, owner, 'deals')).toBe(false);
  });

  test('syncNow leaves a stream alone while a live worker holds it, or while it is disabled', async () => {
    await inAnHour();
    expect(await worker.syncNow(connectionId, owner, ['notes'])).toBe(0);
    await world.sql`update integrations.syncs set claimed_until = now() - interval '1 second' where connection_id = ${connectionId}`;
    expect(await worker.syncNow(connectionId, owner, ['notes'])).toBe(1);
    await worker.disable(connectionId, owner);
    await inAnHour();
    expect(await worker.syncNow(connectionId, owner)).toBe(0);
    await worker.enable(connectionId, owner);
  });

  test('a delivery makes the streams it names due in five seconds, for the connections to its account and no other, and a hundred make one run', async () => {
    const other = await world.connect();
    await worker.enable(other.connectionId, owner);
    const account = (await world.store.connections.get(connectionId))?.account?.id ?? '';
    const sources = [{ ...world.source, wakes: (body: unknown) => [{ account: String(body), streams: ['contacts'] }] }], woken = world.worker({ sources });
    const deliver = (body: string, to = woken) => to.onDelivery({ entry: world.entry,
      request: { method: 'POST', url: 'https://kit.test/integrations/webhooks/crm', headers: new Headers(), rawBody: new TextEncoder().encode(JSON.stringify(body)) } });
    const dueWithin = (seconds: number) => world.sql`select connection_id, stream from integrations.syncs where next_run_at <= now() + ${seconds} * interval '1 second'`;
    await world.sql`update integrations.syncs set next_run_at = now() + interval '1 hour', reason = null`;
    await deliver('an account nobody connected');
    expect(await dueWithin(60)).toEqual([]);
    await Promise.all(Array.from({ length: 100 }, () => deliver(account)));
    expect(await dueWithin(3)).toEqual([]);
    expect(await dueWithin(6)).toEqual([{ connection_id: connectionId, stream: 'contacts' }]);
    // One that is due sooner is left as it is, as is one that a worker is reading.
    await world.sql`update integrations.syncs set next_run_at = now() + interval '2 seconds' where connection_id = ${connectionId} and stream = 'contacts'`;
    await world.sql`update integrations.syncs set claimed_by = 'w', claimed_until = now() + interval '1 hour' where connection_id = ${other.connectionId}`;
    await deliver(account);
    await deliver((await world.store.connections.get(other.connectionId))?.account?.id ?? '');
    expect(await dueWithin(3)).toEqual([{ connection_id: connectionId, stream: 'contacts' }]);
    expect(await dueWithin(60)).toHaveLength(1);
    // And one that waits for a person, which only a call of syncNow moves.
    await world.sql`update integrations.syncs set next_run_at = now() + interval '1 hour', reason = 'reconnect_needed' where connection_id = ${connectionId}`;
    await deliver(account);
    expect(await dueWithin(60)).toEqual([]);
    expect(await worker.syncNow(connectionId, owner, ['contacts'])).toBe(1);
    // The five seconds count from the delivery, whenever the transaction it is part of began.
    await inAnHour();
    await world.sql.begin(async tx => {
      await tx`select pg_sleep(2)`;
      await deliver(account, world.worker({ sources, query: queryOf(tx) }));
    });
    expect(await dueWithin(4)).toEqual([]);
    expect(await dueWithin(6)).toEqual([{ connection_id: connectionId, stream: 'contacts' }]);
    await inAnHour();
    await worker.remove(other.connectionId, owner);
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

  test('a stream that syncNow made due is due for a claim later in the same transaction', async () => {
    await inAnHour();
    const due = await world.sql.begin(async tx => {
      await tx`select pg_sleep(0.1)`;
      expect(await world.worker({ query: queryOf(tx) }).syncNow(connectionId, owner, ['contacts'])).toBe(1);
      return [...await tx`select stream from integrations.syncs where connection_id = ${connectionId} and next_run_at <= now()`];
    });
    expect(due).toEqual([{ stream: 'contacts' }]);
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
  afterAll(() => world.close(), 30_000);
  beforeEach(async () => {
    await world.sql`truncate integrations.syncs, integrations.records`;
    world.crm.clear();
    ({ connectionId, owner } = await world.connect());
    changes = [];
    events = [];
    worker = watching();
  }, 30_000);

  type Config = NonNullable<Parameters<typeof world.worker>[0]>;
  // A worker that records what it hands over. `before` runs first, with the number of the page that has something to hand over.
  const watching = (config: Config = {}, before: (page: number) => Promise<unknown> = () => Promise.resolve()) => {
    let pages = 0;
    return world.worker({ onEvent: event => { events.push(event); },
      onChanges: async change => { changes.push(change); await before(++pages); }, ...config });
  };
  const drain = (by = worker) => by.tick({ until: Date.now() + 20_000 });
  const put = (stream: string, ...ids: number[]) => { for (const id of ids) world.crm.put(stream, { id, name: `n${String(id)}` }); };
  const sync = async (...streams: string[]) => { await worker.enable(connectionId, owner, { streams }); return drain(); };
  const due = () => world.sql`update integrations.syncs set next_run_at = now()`;
  // A worker whose source can have the provider send webhooks, with what it was asked, and the errors it reported.
  const HOOKS = { baseUrl: 'https://app.test/integrations', secrets: { crm: ['kit:new', 'kit:old'] } };
  // `during` runs while the source is asked to follow, and `after` once it has taken the webhook back.
  const followed = (config: Config = {}, fails?: Error, during?: () => Promise<unknown>, after?: () => Promise<unknown>) => {
    const asked: unknown[][] = [], errors: unknown[][] = [];
    const act = (name: string) => async (_: unknown, to: object) => {
      asked.push([name, to]);
      await (name === 'follow' ? during : after)?.();
      if (fails) throw fails;
    };
    worker = watching({ sources: [{ ...world.source, follow: act('follow'), unfollow: act('unfollow') }], webhooks: HOOKS, onError: (...given) => { errors.push(given); }, ...config });
    return { asked, errors };
  };
  const accountOf = async () => (await world.store.connections.get(connectionId))?.account?.id;

  test('before each full pass, and before no changes pass, the source is asked to have the account\'s webhooks sent to the handler, with the first of its secrets', async () => {
    const { asked, errors } = followed();
    put('contacts', 1);
    await sync('contacts');
    expect(asked).toEqual([['follow', { url: 'https://app.test/integrations/webhooks/crm', secret: 'kit:new', account: await accountOf(), signal: expect.any(AbortSignal) as AbortSignal }]]);
    await due();
    await drain();
    expect(events.map(event => event.type === 'sync.pass_completed' && event.pass)).toEqual(['full', 'changes']);
    expect(asked).toHaveLength(1);
    await worker.restart(connectionId, owner, 'contacts');
    await drain();
    expect(asked).toHaveLength(2);
    expect(errors).toEqual([]);
  });

  test('a provider that refuses the webhook is reported with its stream, and the pass goes on', async () => {
    const refused = new Error('refused'), { errors } = followed({}, refused);
    put('contacts', 1, 2);
    await sync('contacts');
    expect(errors).toEqual([[refused, { connectionId, stream: 'contacts' }]]);
    expect((await world.rows(connectionId, 'contacts')).map(({ id }) => id)).toEqual(['1', '2']);
    expect(await world.syncRow(connectionId, 'contacts')).toMatchObject({ state: 'idle', reason: null });
  });

  test('no webhook is asked for without the handler\'s address, without a secret for the provider, or of a source that cannot', async () => {
    put('contacts', 1);
    for (const config of [{ webhooks: undefined }, { webhooks: { ...HOOKS, secrets: { other: 'kit:new' } } }, { webhooks: { ...HOOKS, secrets: { crm: [] } } }, { sources: [world.source] }] as Config[]) {
      const { asked, errors } = followed(config);
      await sync('contacts');
      await worker.remove(connectionId, owner);
      expect([asked, errors]).toEqual([[], []]);
    }
  });

  test('a webhook that two connections to one account are woken by stays until the last of them is removed', async () => {
    const { asked, errors } = followed(), key = randomUUID(), second = { ...owner, ownerId: 'second' };
    const [{ connectionId: one }, { connectionId: two }] = [await world.connect(key), await world.connect(key, second)];
    put('contacts', 1);
    await worker.enable(one, owner, { streams: ['contacts'] });
    await worker.enable(two, second, { streams: ['contacts'] });
    await drain();
    const account = (await world.store.connections.get(one))?.account?.id;
    expect([(await world.store.connections.get(two))?.account?.id, asked.map(([name]) => name)]).toEqual([account, ['follow', 'follow']]);
    await worker.remove(one, owner);
    expect(asked).toHaveLength(2);
    expect(await world.rows(one, 'contacts')).toEqual([]);
    // One whose streams are all stopped counts no more.
    await worker.disable(two, second);
    await worker.enable(one, owner, { streams: ['contacts'] });
    await worker.remove(one, owner);
    expect(asked.slice(2)).toEqual([['unfollow', { url: 'https://app.test/integrations/webhooks/crm', account }]]);
    expect(errors).toEqual([]);
  });

  test('a webhook that is taken back while another connection to the account starts to be synced is made again, and a failed lookup of the connection keeps no records', async () => {
    const key = randomUUID(), second = { ...owner, ownerId: 'second' };
    const [{ connectionId: one }, { connectionId: two }] = [await world.connect(key), await world.connect(key, second)];
    // The other connection is enabled after `remove` saw the account unused, and found the webhook there before it went.
    const { asked, errors } = followed({}, undefined, undefined, () => worker.enable(two, second, { streams: ['contacts'] }));
    put('contacts', 1);
    await worker.enable(one, owner, { streams: ['contacts'] });
    await drain();
    await worker.remove(one, owner);
    const hook = { url: 'https://app.test/integrations/webhooks/crm', account: (await world.store.connections.get(one))?.account?.id };
    expect(asked.slice(1)).toEqual([['unfollow', hook], ['follow', { ...hook, secret: 'kit:new' }]]);
    expect(errors).toEqual([]);

    const down = new Error('store down'), { connections } = world.store;
    let broken = false;
    const failing = followed({ store: { ...world.store, connections: { ...connections, get: id => (broken ? Promise.reject(down) : connections.get(id)),
      withAccount: (...by) => connections.withAccount?.(...by) ?? Promise.resolve([]) } } });
    await drain();
    expect((await world.rows(two, 'contacts')).map(({ id }) => id)).toEqual(['1']);
    broken = true;
    await worker.remove(two, second);
    expect([failing.errors.at(-1), await worker.status(two, second), await world.rows(two, 'contacts')]).toEqual([[down], [], []]);
  });

  test('a webhook that is made again for a connection which is removed meanwhile is taken back again', async () => {
    const key = randomUUID(), second = { ...owner, ownerId: 'second' };
    const [{ connectionId: one }, { connectionId: two }] = [await world.connect(key), await world.connect(key, second)];
    // The other connection is enabled once the webhook is gone, and removed while it is being made again: its own removal finds none to take back.
    let step = 0;
    const { asked, errors } = followed({}, undefined, async () => { if (step === 2) { step = 3; await worker.remove(two, second); } },
      async () => { if (step === 1) { step = 2; await worker.enable(two, second, { streams: ['contacts'] }); } });
    put('contacts', 1);
    await worker.enable(one, owner, { streams: ['contacts'] });
    await drain();
    step = 1;
    await worker.remove(one, owner);
    // Taken back, made again, taken back by the other's removal, which was before it was made, and so once more at the end.
    expect(asked.slice(1).map(([name]) => name)).toEqual(['unfollow', 'follow', 'unfollow', 'unfollow']);
    expect([await worker.status(one, owner), await worker.status(two, second), errors]).toEqual([[], [], []]);
  });

  test('a turn that makes the webhook while the connection is removed takes it back itself, and one whose stream was only started over leaves it', async () => {
    put('contacts', 1);
    // Removed in the middle: `remove` has looked for the webhook already, so the turn, whose stream is gone, looks again.
    const removed = followed({}, undefined, () => worker.remove(connectionId, owner));
    await sync('contacts');
    expect(removed.asked.map(([name]) => name)).toEqual(['follow', 'unfollow', 'unfollow']);
    expect([await worker.status(connectionId, owner), removed.errors]).toEqual([[], []]);

    // Started over in the middle: the turn is stopped as well, and the stream is still read.
    let once = true;
    const restarted = followed({}, undefined, async () => { if (once) { once = false; await worker.restart(connectionId, owner, 'contacts'); } });
    await sync('contacts');
    expect(restarted.asked.map(([name]) => name)).toEqual(['follow', 'follow']);
    expect((await world.rows(connectionId, 'contacts')).map(({ id }) => id)).toEqual(['1']);
    expect(restarted.errors).toEqual([]);
  });

  test('a connection that is enabled again while its webhook is taken back keeps a webhook and its streams', async () => {
    let once = true;
    const { asked, errors } = followed({}, undefined, undefined, async () => { if (once) { once = false; await worker.enable(connectionId, owner, { streams: ['contacts'] }); } });
    put('contacts', 1);
    await sync('contacts');
    await worker.remove(connectionId, owner);
    // The streams were gone before the webhook was looked for, so nothing after it takes away what the connection was given back.
    expect(asked.map(([name]) => name)).toEqual(['follow', 'unfollow', 'follow']);
    expect((await worker.status(connectionId, owner)).map(({ stream, state }) => [stream, state])).toEqual([['contacts', 'idle']]);
    await worker.remove(connectionId, owner);
    expect([asked.at(-1)?.[0], await worker.status(connectionId, owner), errors]).toEqual(['unfollow', [], []]);
  });

  test('remove takes the webhook back, for its owner only and not for a connection that waits for a person, and a failure of that is reported with the records gone', async () => {
    const { asked } = followed();
    put('contacts', 1);
    await sync('contacts');
    await worker.remove(connectionId, { ...owner, ownerId: 'someone-else' });
    await world.store.connections.setStatus?.(connectionId, 'needs_reauth', 'rejected');
    await worker.remove(connectionId, owner);
    expect(asked.map(([name]) => name)).toEqual(['follow']);
    expect(await world.rows(connectionId, 'contacts')).toEqual([]);

    await world.store.connections.setStatus?.(connectionId, 'active', null);
    const gone = new Error('gone'), failing = followed({}, gone);
    await sync('contacts');
    await worker.remove(connectionId, owner);
    expect(failing.asked.at(-1)).toEqual(['unfollow', { url: 'https://app.test/integrations/webhooks/crm', account: await accountOf() }]);
    expect(failing.errors).toEqual([[gone, { connectionId, stream: 'contacts' }], [gone]]);
    expect(await worker.status(connectionId, owner)).toEqual([]);
  });

  const again = async () => { await due(); return drain(); };
  const ids = async (stream = 'contacts') => (await world.rows(connectionId, stream)).map(row => row.id);
  // Without the records that were handed over and whose page was never saved.
  const saved = async (stream = 'contacts') => (await world.rows(connectionId, stream)).filter(found => found.payload !== null).map(found => found.id);
  const row = (stream = 'contacts') => world.syncRow(connectionId, stream);
  const status = async () => (await worker.status(connectionId, owner))[0];
  const told = () => events.map(event => event.type);
  const runs = async (count: number) => { for (let run = 0; run < count; run++) await again(); };
  const failingEvent = () => ({ type: 'sync.failing', connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', stream: 'contacts', reason: 'provider_error' });
  // Until the next run, on the database's clock. A busy machine can take seconds to come here, so a lower bound needs some room.
  const waits = async () => Number((await world.sql`select extract(epoch from next_run_at - now()) as seconds from integrations.syncs`)[0]?.seconds);
  const between = async (from: number, to: number) => { const seconds = await waits(); expect(seconds).toBeGreaterThan(from); expect(seconds).toBeLessThanOrEqual(to); };
  // A database that refuses the first statement with each of these texts, once.
  const refusing = (...texts: string[]): Query => (text, params) => {
    const at = texts.findIndex(part => text.includes(part));
    if (at === -1) return world.query(text, params);
    texts.splice(at, 1);
    return Promise.reject(new Error('connection lost'));
  };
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
    expect(events).toEqual([{ type: 'sync.pass_completed', connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', stream: 'contacts', pass: 'full', changed: 5, deleted: 0 }]);
  });

  // Everything the database holds of the records and the streams, as text.
  const held = async () => (await world.sql`select r::text as held from integrations.records r union all select s::text from integrations.syncs s`).map(found => String(found.held)).join('\n');
  const person = (id: number, phone = 'secret-1') => ({ id, name: `n${String(id)}`, phone, custom_fields: { tier: 'gold', salary: 'secret-2' }, emails: [{ value: 'secret-3', label: 'work' }] });
  const OFF = ['phone', 'custom_fields.salary', 'emails.0.value'];

  test('a field that is switched off is never sent to the database or handed over, and a change of it alone, with no time of the record moved, is no change', async () => {
    const sent: unknown[] = [], update_time = new Date().toISOString();
    worker = watching({ query: (text, params) => { sent.push(params); return world.query(text, params); } });
    for (const id of range(3)) world.crm.put('contacts', { ...person(id), update_time });
    await worker.enable(connectionId, owner, { streams: ['contacts'], omit: { contacts: OFF } });
    await drain();
    expect((await world.rows(connectionId, 'contacts')).map(found => found.payload)).toEqual(range(3).map(id => expect.objectContaining({ id, name: `n${String(id)}`, custom_fields: { tier: 'gold' } }) as unknown));
    expect(changes.flatMap(change => change.records.map(record => record.raw))).toEqual((await world.rows(connectionId, 'contacts')).map(found => found.payload));
    expect((await status())?.omit).toEqual([...OFF].sort());

    changes.length = 0;
    world.crm.put('contacts', { ...person(1, 'secret-9'), update_time });
    await again();
    expect([changes, events.at(-1)]).toEqual([[], expect.objectContaining({ pass: 'changes', changed: 0 })]);
    world.crm.put('contacts', { ...person(1, 'secret-9'), name: 'renamed' });
    await again();
    expect(delivered()).toEqual([['1', 'changed']]);
    for (const everything of [JSON.stringify(sent), JSON.stringify(changes), await held()]) expect(everything).not.toContain('secret');
  });

  test('a field switched off later is erased before enable returns, from a record the provider no longer has too, and the app is handed each record without it', async () => {
    for (const id of range(3)) world.crm.put('contacts', person(id));
    await sync('contacts');
    expect(await held()).toContain('secret');
    world.crm.drop('contacts', 3);
    changes.length = 0;
    await worker.enable(connectionId, owner, { streams: ['contacts'], omit: { contacts: OFF } });
    expect(await held()).not.toContain('secret');
    expect((await world.rows(connectionId, 'contacts')).map(found => [found.id, (found.payload as { name: string }).name])).toEqual([['1', 'n1'], ['2', 'n2'], ['3', 'n3']]);
    await drain();
    expect(delivered()).toEqual([['1', 'changed'], ['2', 'changed']]);
    expect(JSON.stringify(changes)).not.toContain('secret');

    // Left out of a later call, as the one after a reconnect, the list stays and nothing starts over.
    const before = await row();
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    await worker.enable(connectionId, owner, { streams: ['contacts'], omit: { contacts: [...OFF, 'phone'].reverse() } });
    expect(await row()).toEqual(before);

    // An empty list switches every field on again, and the next pass fills them in.
    await worker.enable(connectionId, owner, { streams: ['contacts'], omit: { contacts: [] } });
    expect(await row()).toMatchObject({ omit: [], last_full_at: null, bookmark: null });
    await drain();
    expect((await world.rows(connectionId, 'contacts'))[0]?.payload).toMatchObject({ phone: 'secret-1', emails: [{ value: 'secret-3' }] });
  });

  test('a field switched off and on again before a pass has run comes back with the next one, and is handed over', async () => {
    world.crm.put('contacts', person(1));
    await sync('contacts');
    changes.length = 0;
    for (const paths of [OFF, []]) await worker.enable(connectionId, owner, { streams: ['contacts'], omit: { contacts: paths } });
    expect(await held()).not.toContain('secret');
    await drain();
    expect((await world.rows(connectionId, 'contacts'))[0]?.payload).toMatchObject({ phone: 'secret-1', custom_fields: { salary: 'secret-2' } });
    expect(delivered()).toEqual([['1', 'changed']]);
  });

  test('a page that is being handed over while a field is switched off is not saved with it', async () => {
    worker = watching({}, async page => { if (page === 2) await worker.enable(connectionId, owner, { streams: ['contacts'], omit: { contacts: OFF } }); });
    for (const id of range(5)) world.crm.put('contacts', person(id));
    await sync('contacts');
    await drain();
    expect(await ids()).toEqual(range(5).map(String));
    expect(await held()).not.toContain('secret');
  });

  test('a call that fails before the stored fields are erased erases them when it is repeated', async () => {
    world.crm.put('contacts', person(1));
    await sync('contacts');
    worker = watching({ query: refusing('set payload = ') });
    const off = () => worker.enable(connectionId, owner, { streams: ['contacts'], omit: { contacts: OFF } });
    await expect(off()).rejects.toThrow('connection lost');
    expect(await off()).toBe(true);
    expect(await held()).not.toContain('secret');
  });

  test('a call that fails before the stored fields are erased and is never repeated is finished by the next turn, for a record the provider no longer has too', async () => {
    for (const id of range(2)) world.crm.put('contacts', person(id));
    worker = watching({ sources: [{ ...world.source, streams: { contacts: { ...world.source.streams.contacts, stable: false } } } as Source] });
    await sync('contacts');
    world.crm.drop('contacts', 2);
    const cut = watching({ query: refusing('set payload = ') });
    await expect(cut.enable(connectionId, owner, { streams: ['contacts'], omit: { contacts: OFF } })).rejects.toThrow('connection lost');
    expect(await held()).toContain('secret');
    await drain();
    expect(await ids()).toEqual(['1', '2']);
    expect(await held()).not.toContain('secret');
  });

  test.each(['a connection that waits for a person', 'a connection that cannot be opened'])('the next turn finishes such a call for %s too, and asks the provider nothing', async waits => {
    world.crm.put('contacts', person(1));
    await sync('contacts');
    const omit = { contacts: OFF }, cut = watching({ query: refusing('set payload = ') });
    await expect(cut.enable(connectionId, owner, { streams: ['contacts'], omit })).rejects.toThrow('connection lost');
    if (waits.endsWith('person')) await world.app.markNeedsReauth(connectionId, owner);
    else worker = watching({ app: { open: () => Promise.reject(new Error('no key')) } });
    const before = world.crm.requests.length;
    await drain();
    expect(await held()).not.toContain('secret');
    expect([await ids(), world.crm.requests.length]).toEqual([['1'], before]);
    expect((await status())?.reason).toBe(waits.endsWith('person') ? 'reconnect_needed' : 'internal_error');
  });

  test('the paths are found where the source says its records have the fields', async () => {
    worker = watching({ sources: [{ ...world.source, fieldAt: path => [`custom_fields.${path}`] }] });
    world.crm.put('contacts', person(1));
    await sync('contacts');
    await worker.enable(connectionId, owner, { streams: ['contacts'], omit: { contacts: ['salary'] } });
    expect((await world.rows(connectionId, 'contacts'))[0]?.payload).toMatchObject({ phone: 'secret-1', custom_fields: { tier: 'gold' } });
    expect(await held()).not.toContain('secret-2');
    await drain();
    expect(await held()).not.toContain('secret-2');
  });

  test('remove with a list erases those kinds of record and leaves the others syncing', async () => {
    put('contacts', 1);
    put('notes', 1, 2);
    await sync('contacts', 'notes');
    await worker.remove(connectionId, { ...owner, ownerId: 'someone-else' }, ['contacts']);
    expect(await ids()).toEqual(['1']);
    await worker.remove(connectionId, owner, ['contacts']);
    expect([await ids(), await ids('notes')]).toEqual([[], ['1', '2']]);
    expect(await worker.status(connectionId, owner)).toMatchObject([{ stream: 'notes', state: 'idle', live: 2 }]);
    // One that is only stopped keeps its records too.
    await worker.disable(connectionId, owner, ['notes']);
    await sync('contacts');
    await worker.remove(connectionId, owner, ['contacts']);
    expect([await worker.status(connectionId, owner), await ids()]).toMatchObject([[{ stream: 'notes', state: 'disabled', live: 2 }], []]);
  });

  test('switching a field off does not put off the deletion of a record the last full pass missed', async () => {
    worker = watching({ sources: [{ ...world.source, streams: { contacts: { ...world.source.streams.contacts, stable: false } } } as Source] });
    for (const id of range(3)) world.crm.put('contacts', person(id));
    await sync('contacts');
    world.crm.drop('contacts', 3);
    await worker.restart(connectionId, owner, 'contacts');
    await drain();
    expect(await status()).toMatchObject({ live: 3, deleted: 0 });
    await worker.enable(connectionId, owner, { streams: ['contacts'], omit: { contacts: OFF } });
    await drain();
    expect(await status()).toMatchObject({ live: 2, deleted: 1 });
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

  // A worker whose source reads a delivery as its account's contacts having changed, and such a delivery.
  const WAKES = (body: unknown) => [{ account: String(body), streams: ['contacts'] }];
  const tell = async (by = worker) => by.onDelivery({ entry: world.entry, request: { method: 'POST', url: 'https://kit.test/integrations/webhooks/crm', headers: new Headers(),
    rawBody: new TextEncoder().encode(JSON.stringify(await accountOf())) } });

  test('a delivery during a pass has the stream read again five seconds after the pass ends, which stores what the pass was past, and the pass after that waits for its schedule', async () => {
    // While the first page is handed over, its first contact changes at the provider, which says so a hundred times.
    worker = watching({ sources: [{ ...world.source, wakes: WAKES }] }, async page => {
      if (page !== 1) return;
      world.crm.put('contacts', { id: 1, name: 'changed' });
      await Promise.all(Array.from({ length: 100 }, () => tell()));
    });
    put('contacts', 1, 2, 3);
    expect(await sync('contacts')).toEqual({ turns: 1 });
    expect((await world.rows(connectionId, 'contacts'))[0]?.payload).toMatchObject({ name: 'n1' });
    expect(await row()).toMatchObject({ pass: null, state: 'idle' });
    await between(3, 5);
    await again();
    expect((await world.rows(connectionId, 'contacts'))[0]?.payload).toMatchObject({ name: 'changed' });
    expect(told()).toEqual(['sync.pass_completed', 'sync.pass_completed']);
    await between(290, 300);
  });

  test('a pass that is under way is noted once and not moved, whatever it waits for; a turn that has no pass yet and a disabled stream are not noted', async () => {
    const sources = [{ ...world.source, wakes: WAKES }];
    worker = watching({ sources });
    put('contacts', 1);
    await sync('contacts');
    const noted = async () => (await world.sql<{ noted: boolean | null }[]>`select woken_at >= pass_started_at as noted from integrations.syncs`)[0]?.noted;
    const set = (to: string) => world.sql.unsafe(`update integrations.syncs set next_run_at = now() + interval '1 hour', ${to}`);
    const HELD = "claimed_by = 'w', claimed_until = now() + interval '1 hour'";
    // A full pass that nothing was asked of during it ends on its schedule, sweep and all.
    expect(await noted()).toBeNull();
    await between(290, 300);
    // Between two turns of a pass that waits for the provider: the wait stands.
    await set("pass = 'changes', reason = 'rate_limited'");
    await tell();
    expect(await noted()).toBe(true);
    await between(3590, 3600);
    const { woken_at: first } = await row();
    await tell();
    expect([await worker.syncNow(connectionId, owner), (await row()).woken_at]).toEqual([0, first]);
    // A note from before the pass began says nothing about it. Held by a worker, the pass is noted by the first call and by no second one.
    await set(`woken_at = pass_started_at - interval '1 second', reason = null, ${HELD}`);
    expect(await noted()).toBe(false);
    expect([await worker.syncNow(connectionId, owner), await worker.syncNow(connectionId, owner), await noted()]).toEqual([1, 0, true]);
    await between(3590, 3600);
    // A pass that waits for a person is moved by syncNow, and noted with it.
    await set("woken_at = null, reason = 'reconnect_needed', claimed_by = null, claimed_until = null");
    expect([await worker.syncNow(connectionId, owner), await noted()]).toEqual([1, true]);
    expect(await waits()).toBeLessThanOrEqual(0);
    // The note has the time of the delivery, whenever the transaction it is part of began: here before the pass did.
    await world.sql.begin(async tx => {
      await tx`select 1`;
      await set('woken_at = null, pass_started_at = clock_timestamp()');
      await tell(watching({ sources, query: queryOf(tx) }));
    });
    expect(await noted()).toBe(true);
    // The pass of a turn that has none yet begins after the call, and a disabled stream has nothing read.
    await set(`woken_at = null, reason = null, pass = null, ${HELD}`);
    await tell();
    expect([await worker.syncNow(connectionId, owner), await noted()]).toEqual([0, null]);
    await set("pass = 'changes', state = 'disabled'");
    await tell();
    expect([await worker.syncNow(connectionId, owner), await noted()]).toEqual([0, null]);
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

  test('onChanges that throws, whatever it throws, leaves the bookmark where it was, and the page is delivered again', async () => {
    put('contacts', 1, 2, 3, 4, 5);
    let afterFirstPage: unknown;
    worker = watching({}, async page => {
      if (page !== 2 && page !== 3) return;
      afterFirstPage = (await row()).bookmark;
      throw new ProviderHttpError('rate_limited', 429);
    });
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    await drain();
    expect(afterFirstPage).toMatchObject({ page: '2' });
    expect(await row()).toMatchObject({ bookmark: afterFirstPage, pass: 'full', state: 'failing', reason: 'destination_failed', attempts: 1, claimed_by: null });
    expect(await saved()).toEqual(['1', '2']);
    await again();
    expect(await row()).toMatchObject({ state: 'failing', attempts: 2 });
    await between(10, 60);
    await again();
    expect(delivered().map(([id]) => id)).toEqual(['1', '2', '3', '4', '3', '4', '3', '4', '5']);
    expect(await ids()).toEqual(['1', '2', '3', '4', '5']);
    expect(await row()).toMatchObject({ state: 'idle', reason: null, attempts: 0, generation: '1' });
    expect(told()).toEqual(['sync.failing', 'sync.recovered', 'sync.pass_completed']);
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
    expect(await saved()).toEqual(['1', '2']);
    expect(world.crm.requests).toHaveLength(2);
    expect(events).toEqual([]);
  });

  test('a turn that fails after its claim was taken writes nothing and says nothing', async () => {
    put('contacts', 1);
    let taken: Record<string, unknown> | undefined;
    worker = watching({}, async () => {
      await world.sql`update integrations.syncs set claimed_by = 'other', claimed_until = now() + interval '1 hour', revision = revision + 1`;
      taken = await row();
      throw new Error('too late');
    });
    await sync('contacts');
    expect(taken).toMatchObject({ claimed_by: 'other', state: 'syncing', reason: null });
    expect(await row()).toEqual(taken);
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
    await drain();
    expect(await row()).toMatchObject({ pass: 'full', bookmark: null, last_full_at: null, fresh_as_of: null, state: 'failing', reason: 'id_missing' });
    await between(3500, 3600);
    expect([await ids(), changes, told()]).toEqual([[], [], ['sync.failing']]);
    await again();
    expect(await row()).toMatchObject({ state: 'idle', reason: null });
    expect(told()).toEqual(['sync.failing', 'sync.recovered', 'sync.pass_completed']);
  });

  test('a changes pass whose only item has no id completes, and leaves the stream incomplete', async () => {
    put('contacts', 1);
    await sync('contacts');
    world.crm.answerNext([{ name: 'no id' }]);
    await worker.syncNow(connectionId, owner);
    await drain();
    expect(events.at(-1)).toMatchObject({ type: 'sync.pass_completed', pass: 'changes', changed: 0 });
    expect(await status()).toMatchObject({ state: 'idle', incomplete: true, live: 1 });
  });

  test('a full pass whose last page is one item with no id completes with every other record, and leaves the stream incomplete', async () => {
    put('contacts', 1, 2, 3);
    worker = watching({}, () => { world.crm.answerNext([{ name: 'no id' }]); return Promise.resolve(); });
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    await drain();
    expect(await ids()).toEqual(['1', '2']);
    expect(events).toMatchObject([{ type: 'sync.pass_completed', pass: 'full', changed: 2 }]);
    expect(await status()).toMatchObject({ state: 'idle', incomplete: true, lastFullAt: expect.any(String) as string });
  });

  test('a store that cannot answer whether the connection exists erases nothing', async () => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    await due();
    const get = vi.spyOn(world.store.connections, 'get').mockRejectedValue(new Error('store down'));
    try { await drain(); } finally { get.mockRestore(); }
    expect(await ids()).toEqual(['1', '2', '3']);
    expect(await row()).toMatchObject({ pass: null, generation: '1', reason: 'internal_error', attempts: 1 });
  });

  test('a source whose pages end without a last one does not complete the pass', async () => {
    worker = watching({ sources: [paged({ raw: [{ id: 1 }] })] });
    await worker.enable(connectionId, owner);
    await drain();
    expect(await ids()).toEqual(['1']);
    expect(await row()).toMatchObject({ pass: 'full', bookmark: { page: '2' }, fresh_as_of: null, last_full_at: null, reason: 'internal_error' });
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
    const query = world.query, asked: string[] = [];
    worker = world.worker({ query: (text, params) => { asked.push(text); return query(text, params); } });
    await sync('contacts');
    expect(await row()).toMatchObject({ state: 'idle', pass: null, generation: '1' });
    expect(asked.filter(text => text.includes('as changed'))).toEqual([]);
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
      expect(open.mock.calls.map(call => call.slice(1))).toEqual([[connectionId, owner, { purpose: 'sync' }], [connectionId, owner, { purpose: 'sync', minIntervalMs: 1 }]]);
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

  test('a rate limit runs again after the stated wait and is not counted', async () => {
    put('contacts', 1);
    world.crm.failNext(429, { 'retry-after': '120' });
    await sync('contacts');
    expect(await row()).toMatchObject({ state: 'syncing', reason: 'rate_limited', attempts: 0, claimed_by: null });
    await between(100, 120);
    expect(events).toEqual([]);
    await again();
    expect(await row()).toMatchObject({ state: 'idle', reason: null });
  });

  test('a rate limit that states an absurd wait runs again within a day, and status still answers', async () => {
    world.crm.failNext(429, { 'retry-after': '4102444800' });
    await sync('contacts');
    expect(await status()).toMatchObject({ state: 'syncing', reason: 'rate_limited' });
    await between(86_300, 86_400);
  });

  test('five failures in a row make the stream failing, and it is still retried', async () => {
    put('contacts', 1);
    world.crm.refuse = () => 500;
    await sync('contacts');
    for (const attempts of range(4)) {
      expect(await row()).toMatchObject({ state: 'syncing', reason: 'provider_unavailable', attempts });
      await again();
    }
    expect(await row()).toMatchObject({ state: 'failing', reason: 'provider_unavailable', attempts: 5 });
    await between(220, 480);
    await again();
    expect(events).toEqual([{ type: 'sync.failing', connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', stream: 'contacts', reason: 'provider_unavailable' }]);
    world.crm.refuse = undefined;
    await again();
    expect(await row()).toMatchObject({ state: 'idle', reason: null, attempts: 0 });
    expect(told()).toEqual(['sync.failing', 'sync.recovered', 'sync.pass_completed']);
  });

  test('a needs_reauth connection causes no provider calls, and resumes after a reconnect', async () => {
    const key = randomUUID();
    ({ connectionId } = await world.connect(key));
    put('contacts', 1);
    await sync('contacts');
    await world.app.markNeedsReauth(connectionId, owner);
    const before = world.crm.requests.length;
    for (const time of ['once', 'and again']) {
      expect(await worker.syncNow(connectionId, owner), time).toBe(1);
      await drain();
      expect(await status()).toMatchObject({ state: 'blocked', reason: 'reconnect_needed' });
      await between(880, 900);
    }
    expect(world.crm.requests).toHaveLength(before);
    expect((await world.connect(key)).connectionId).toBe(connectionId);
    await worker.syncNow(connectionId, owner);
    await drain();
    expect(await status()).toMatchObject({ state: 'idle', reason: null });
    expect(told()).toEqual(['sync.pass_completed', 'sync.blocked', 'sync.recovered', 'sync.pass_completed']);
  });

  test('a refused API key blocks the stream and keeps its bookmark, and syncNow goes on from there once the key is accepted again', async () => {
    put('contacts', ...range(5));
    world.crm.refuse = query => (query.get('cursor') === '2' ? 401 : undefined);
    await sync('contacts');
    await runs(5);
    expect(await row()).toMatchObject({ state: 'blocked', pass: 'full', bookmark: { page: '2' }, reason: 'reconnect_needed', attempts: 0, restarts: 0 });
    await between(850, 900);
    expect(events).toMatchObject([{ type: 'sync.blocked', reason: 'reconnect_needed' }]);
    world.crm.refuse = undefined;
    world.crm.requests.length = 0;
    expect(await worker.syncNow(connectionId, owner)).toBe(1);
    await drain();
    expect(world.crm.requests.map(request => request.query.get('cursor'))).toEqual(['2', '4']);
    expect(await ids()).toEqual(['1', '2', '3', '4', '5']);
    expect(await row()).toMatchObject({ state: 'idle', reason: null, generation: '1' });
    expect(told()).toEqual(['sync.blocked', 'sync.recovered', 'sync.pass_completed']);
  });

  test('a failing stream stays so, and says nothing, through a new pass that saves no page', async () => {
    put('contacts', 1);
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    await world.sql`update integrations.syncs set state = 'failing', attempts = 5`;
    world.crm.failNext(429);
    await drain();
    expect(await row()).toMatchObject({ state: 'failing', pass: 'full', reason: 'rate_limited', attempts: 5 });
    expect(events).toEqual([]);
    await again();
    expect(told()).toEqual(['sync.recovered', 'sync.pass_completed']);
  });

  test('a stream that is rate limited after a reconnect no longer asks for one, and has not recovered before it saves a page', async () => {
    const key = randomUUID();
    ({ connectionId } = await world.connect(key));
    put('contacts', 1);
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    await world.app.markNeedsReauth(connectionId, owner);
    await drain();
    await world.connect(key);
    world.crm.failNext(429);
    await again();
    expect(await status()).toMatchObject({ state: 'failing', reason: 'rate_limited' });
    expect(events).toMatchObject([{ type: 'sync.blocked', reason: 'reconnect_needed' }, { type: 'sync.failing', reason: 'rate_limited' }]);
    await again();
    expect(await status()).toMatchObject({ state: 'idle', reason: null });
    expect(told().slice(2)).toEqual(['sync.recovered', 'sync.pass_completed']);
  });

  test.each([
    ['a token another process refreshes', new RefreshBusy(), { state: 'idle', reason: 'provider_unavailable', attempts: 0 }, [-10, 5], ['sync.pass_completed']],
    ['a sign-in that was revoked', new GrantRevoked(), { state: 'blocked', reason: 'reconnect_needed', attempts: 0 }, [850, 900], ['sync.blocked', 'sync.recovered', 'sync.pass_completed']],
  ] as const)('%s is a wait that is not counted', async (_, error, expected, [from, to], heard) => {
    put('contacts', 1);
    const open = vi.spyOn(world.app, 'open').mockRejectedValueOnce(error);
    try {
      await sync('contacts');
      expect(await row()).toMatchObject({ ...expected, claimed_by: null });
      await between(from, to);
      expect(world.crm.requests).toEqual([]);
      await again();
    } finally { open.mockRestore(); }
    expect(await row()).toMatchObject({ state: 'idle', reason: null });
    expect(told()).toEqual(heard);
  });

  test('a provider error reaches onError with its status, and a provider that is only down or busy does not', async () => {
    const errors: unknown[] = [];
    worker = watching({ onError: error => { errors.push(error); } });
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    for (const code of [429, 503, 403]) {
      world.crm.failNext(code);
      await again();
    }
    expect(await row()).toMatchObject({ reason: 'access_denied' });
    expect(errors).toEqual([expect.any(ProviderHttpError)]);
    expect(errors).toMatchObject([{ status: 403 }]);
  });

  test('a filter the list does not have stops the stream before a request, says which one, and leaves what is stored', async () => {
    const errors: unknown[] = [];
    worker = watching({ onError: error => { errors.push(error); } });
    for (const id of range(3)) put('contacts', id + 1);
    await sync('contacts');
    const stored = () => world.sql`select id from integrations.records where connection_id = ${connectionId} and deleted_at is null order by id`, before = await stored(), asked = world.crm.requests.length;
    expect(before).toHaveLength(3);
    await worker.enable(connectionId, owner, { streams: ['contacts'], args: { contacts: { orgid: 7 } } });
    await drain();
    expect(await row()).toMatchObject({ reason: 'internal_error' });
    expect(errors).toEqual([new TypeError('param_unknown: orgid')]);
    expect([await stored(), world.crm.requests.length]).toEqual([before, asked]);
  });

  test('a key the provider refuses reaches onError as it was thrown, with its stream', async () => {
    const refused = new ProviderHttpError('rejected', 401, 'endpoint_disabled'), errors: unknown[][] = [];
    worker = watching({ sources: [{ ...world.source, streams: { ...world.source.streams, contacts: { changes: true, stable: true, pages: () => { throw refused; } } } }],
      onError: (...given) => { errors.push(given); } });
    await sync('contacts');
    expect(await row()).toMatchObject({ state: 'blocked', reason: 'reconnect_needed' });
    expect(errors).toEqual([[refused, { connectionId, stream: 'contacts' }]]);
    expect(errors[0]?.[0]).toBe(refused);
  });

  test('a refused bookmark leads to a full pass without a person', async () => {
    put('contacts', 1);
    await sync('contacts');
    await world.sql`update integrations.syncs set bookmark = '{"page":"x","call":"0000000000000000"}', pass = 'changes', state = 'syncing'`;
    await again();
    expect(await row()).toMatchObject({ state: 'syncing', pass: null, bookmark: null, reason: 'provider_error', attempts: 0, restarts: 1 });
    await between(5, 30);
    await again();
    expect(await row()).toMatchObject({ state: 'idle', pass: null, reason: null, attempts: 0, generation: '2' });
    expect(events).toMatchObject([{ pass: 'full' }, { type: 'sync.pass_completed', pass: 'full' }]);
  });

  test('a cursor the provider rejects three times leads to a full pass without a person', async () => {
    put('contacts', 1, 2, 3, 4, 5);
    world.crm.refuse = query => (query.get('cursor') === '2' ? 400 : undefined);
    await sync('contacts');
    for (const attempts of [1, 2]) {
      expect(await row()).toMatchObject({ pass: 'full', bookmark: { page: '2' }, reason: 'provider_error', attempts, generation: '1' });
      await again();
    }
    expect(await row()).toMatchObject({ state: 'syncing', pass: null, bookmark: null, reason: 'provider_error', restarts: 1 });
    expect(world.crm.requests.map(request => request.query.get('cursor'))).toEqual([null, '2', '2', '2']);
    await between(5, 30);
    world.crm.refuse = undefined;
    await again();
    expect(await row()).toMatchObject({ state: 'idle', generation: '2' });
    expect(await ids()).toEqual(['1', '2', '3', '4', '5']);
  });

  test('a list whose cursors loop starts over each time, and is failing from the second restart on', async () => {
    put('contacts', ...range(6));
    world.crm.next = query => (query.get('cursor') === '4' ? '2' : undefined);
    await sync('contacts');
    expect(world.crm.requests.map(request => request.query.get('cursor'))).toEqual([null, '2', '4']);
    expect(await row()).toMatchObject({ state: 'syncing', pass: null, bookmark: null, reason: 'provider_error', restarts: 1 });
    await between(5, 30);
    await again();
    expect(await row()).toMatchObject({ state: 'failing', pass: null, bookmark: null, reason: 'provider_error', restarts: 2 });
    await runs(2);
    expect(await row()).toMatchObject({ state: 'failing', reason: 'provider_error', restarts: 4 });
    expect(events).toEqual([failingEvent()]);
    // Once in each of the four runs.
    expect(world.crm.requests.filter(request => !request.query.has('cursor'))).toHaveLength(4);
  });

  test('a changes pass whose first request is refused three times ends in a full pass', async () => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    world.crm.refuse = query => (query.has('updated_since') ? 400 : undefined);
    for (const attempts of [1, 2]) {
      await again();
      expect(await row()).toMatchObject({ pass: 'changes', reason: 'provider_error', attempts, generation: '1' });
    }
    await runs(2);
    expect(await row()).toMatchObject({ state: 'idle', pass: null, reason: null, attempts: 0, restarts: 1, generation: '2' });
    expect(events.at(-1)).toMatchObject({ type: 'sync.pass_completed', pass: 'full' });
  });

  test.each([
    ['contacts', 'cursor', ['sync.failing', 'sync.pass_completed', 'sync.recovered', 'sync.pass_completed']],
    ['notes', 'page', ['sync.failing', 'sync.recovered', 'sync.pass_completed']],
  ])('%s whose second page is always refused is failing from the second restart on, waits longer each time, and recovers', async (stream, param, heard) => {
    put(stream, 1, 2, 3);
    world.crm.refuse = query => (query.get(param) === '2' ? 400 : undefined);
    await sync(stream);
    await runs(2);
    expect(await row(stream)).toMatchObject({ state: 'syncing', pass: null, reason: 'provider_error', restarts: 1 });
    await between(5, 30);
    await runs(3);
    expect(await row(stream)).toMatchObject({ state: 'failing', pass: null, reason: 'provider_error', restarts: 2 });
    await between(15, 60);
    await again();
    expect(await row(stream)).toMatchObject({ state: 'failing', pass: 'full', bookmark: { page: '2' }, reason: 'provider_error', attempts: 1 });
    await runs(2);
    expect(await row(stream)).toMatchObject({ state: 'failing', reason: 'provider_error', restarts: 3 });
    await between(45, 120);
    expect(events).toEqual([{ ...failingEvent(), stream }]);
    // Nine runs.
    expect(world.crm.requests.filter(request => !request.query.has(param))).toHaveLength(3);
    world.crm.refuse = undefined;
    await again();
    // A full pass says nothing about the changes a stream can read, so there the next pass decides.
    if (stream === 'contacts') {
      expect(await row(stream)).toMatchObject({ state: 'failing', pass: null, reason: 'provider_error', restarts: 3 });
      await again();
    }
    expect(await row(stream)).toMatchObject({ state: 'idle', reason: null, attempts: 0, restarts: 0 });
    expect(told()).toEqual(heard);
  });

  test('a stream whose changes are always refused while its full passes work is failing from the second restart on, and recovers with a changes pass', async () => {
    put('contacts', 1);
    await sync('contacts');
    world.crm.refuse = query => (query.has('updated_since') ? 400 : undefined);
    await runs(3);
    expect(await row()).toMatchObject({ state: 'syncing', reason: 'provider_error', restarts: 1 });
    await between(5, 30);
    await runs(4);
    expect(await row()).toMatchObject({ state: 'failing', reason: 'provider_error', restarts: 2 });
    await between(15, 60);
    await again();
    expect(await row()).toMatchObject({ state: 'failing', pass: null, reason: 'provider_error', restarts: 2, last_full_at: expect.any(Date) as Date });
    await runs(3);
    expect(await row()).toMatchObject({ state: 'failing', reason: 'provider_error', restarts: 3 });
    await between(45, 120);
    expect(events.filter(event => event.type !== 'sync.pass_completed')).toEqual([failingEvent()]);
    // The first sync, and one after each of the two restarts that ran, in twelve runs.
    expect(world.crm.requests.filter(request => !request.query.has('updated_since'))).toHaveLength(3);
    world.crm.refuse = undefined;
    await runs(2);
    expect(await row()).toMatchObject({ state: 'idle', reason: null, attempts: 0, restarts: 0 });
    expect(events.filter(event => event.type === 'sync.recovered')).toHaveLength(1);
    expect(told().slice(-2)).toEqual(['sync.recovered', 'sync.pass_completed']);
  });

  test('a source that always refuses its own bookmark takes one turn at a time, is failing from the second restart on, and recovers', async () => {
    let reads = 0, refuses = true;
    worker = watching({ sources: [{ entry: world.source.entry, streams: { contacts: { changes: false, stable: true, async *pages() {
      reads++;
      yield await Promise.resolve({ raw: [{ id: 1 }], next: refuses ? { page: '2' } : null, done: !refuses });
      throw new TypeError('from_invalid');
    } } } }] });
    await worker.enable(connectionId, owner);
    expect((await worker.tick({ until: Date.now() + 2000 })).turns).toBeLessThanOrEqual(5);
    expect(await row()).toMatchObject({ state: 'syncing', reason: 'provider_error', attempts: 0, restarts: 1 });
    await between(5, 30);
    await again();
    expect(await row()).toMatchObject({ state: 'failing', reason: 'provider_error', restarts: 2 });
    await between(15, 60);
    await again();
    expect(await row()).toMatchObject({ state: 'failing', reason: 'provider_error', restarts: 3 });
    await between(45, 120);
    expect([reads, events]).toEqual([3, [failingEvent()]]);
    refuses = false;
    await again();
    expect(await row()).toMatchObject({ state: 'idle', reason: null, restarts: 0 });
    expect(told()).toEqual(['sync.failing', 'sync.recovered', 'sync.pass_completed']);
  });

  test('a daily stream whose changes are refused each time syncNow runs it early is failing from the second restart on, and stays so through its full passes', async () => {
    put('contacts', 1);
    await worker.enable(connectionId, owner, { streams: ['contacts'], every: 86_400 });
    await drain();
    world.crm.refuse = query => (query.has('updated_since') ? 400 : undefined);
    for (const restarts of range(4)) {
      const stuck = restarts >= 2;
      // A stuck stream has a reason, which is a wait that syncNow does not cut short.
      expect(await worker.syncNow(connectionId, owner)).toBe(restarts > 2 ? 0 : 1);
      await runs(3);
      expect(await row()).toMatchObject({ state: stuck ? 'failing' : 'syncing', pass: null, bookmark: null, reason: 'provider_error', restarts });
      await again();
      expect(await row()).toMatchObject({ state: stuck ? 'failing' : 'idle', pass: null, reason: stuck ? 'provider_error' : null, restarts, generation: String(restarts + 1) });
    }
    expect(events.filter(event => event.type !== 'sync.pass_completed')).toEqual([failingEvent()]);
  });

  test('a stuck stream that is rate limited and then finishes a full pass still shows the reason it is stuck for', async () => {
    put('contacts', 1);
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    await world.sql`update integrations.syncs set state = 'failing', reason = 'provider_error', restarts = 2`;
    world.crm.failNext(429, { 'retry-after': '120' });
    await drain();
    expect(await row()).toMatchObject({ state: 'failing', pass: 'full', reason: 'rate_limited', restarts: 2 });
    await between(100, 120);
    await again();
    expect(await row()).toMatchObject({ state: 'failing', pass: null, reason: 'provider_error', restarts: 2 });
    expect(told()).toEqual(['sync.pass_completed']);
  });

  // Every run comes later than fullEvery, so no changes pass ever runs: a worker that is seldom started, and a stream that is due once a day.
  test.each([['the default schedule', {}], ['a daily one', { every: 86_400 }]])('a stream on %s that is only ever read in full recovers with the full pass after the one that worked', async (_, schedule) => {
    put('contacts', 1);
    await worker.enable(connectionId, owner, { streams: ['contacts'], ...schedule });
    await world.sql`update integrations.syncs set state = 'failing', reason = 'provider_error', restarts = 2`;
    await drain();
    expect(await row()).toMatchObject({ state: 'failing', pass: null, reason: 'provider_error', restarts: 2, generation: '1' });
    for (const generation of ['2', '3']) {
      await world.sql`update integrations.syncs set last_full_at = last_full_at - interval '25 hours', next_run_at = now() - interval '1 hour'`;
      await drain();
      expect(await row()).toMatchObject({ state: 'idle', reason: null, restarts: 0, generation });
    }
    expect(told()).toEqual(['sync.pass_completed', 'sync.recovered', 'sync.pass_completed', 'sync.pass_completed']);
  });

  test('a provider that is down three times mid-pass does not lose the bookmark', async () => {
    put('contacts', 1, 2, 3);
    world.crm.refuse = query => (query.has('cursor') ? 503 : undefined);
    await sync('contacts');
    const { bookmark } = await row();
    expect(bookmark).toMatchObject({ page: '2' });
    await again();
    await again();
    expect(await row()).toMatchObject({ pass: 'full', bookmark, reason: 'provider_unavailable', attempts: 3, generation: '1' });
  });

  test('a stream that is no longer in sources is blocked, the worker goes on, and the stream resumes once it is back', async () => {
    put('contacts', 1);
    put('notes', 1);
    await sync('contacts', 'notes');
    const { contacts } = world.source.streams;
    if (!contacts) throw new Error('missing stream');
    events.length = 0;
    await due();
    expect(await drain(watching({ sources: [{ ...world.source, streams: { contacts } }] }))).toEqual({ turns: 2 });
    expect([await row(), await row('notes')]).toMatchObject([{ state: 'idle' }, { state: 'blocked', reason: 'stream_unknown', attempts: 0 }]);
    await due();
    expect(await drain(watching({ sources: [] }))).toEqual({ turns: 2 });
    expect(await row()).toMatchObject({ state: 'blocked', reason: 'stream_unknown' });
    expect(told().filter(type => type === 'sync.blocked')).toHaveLength(2);
    expect(await worker.syncNow(connectionId, owner)).toBe(2);
    await drain();
    expect(await worker.status(connectionId, owner)).toMatchObject([{ state: 'idle', live: 1 }, { state: 'idle', live: 1 }]);
  });

  test('an unexpected error is recorded, handed to onError, and stops neither the worker nor the other streams', async () => {
    put('notes', 1);
    const error = new Error('a bug in the source'), errors: unknown[] = [];
    worker = watching({ sources: [{ ...world.source, streams: { ...world.source.streams, contacts: { changes: true, stable: true, pages: () => { throw error; } } } }],
      onError: (...given) => { errors.push(given); throw new Error('observer'); } });
    expect(await sync('contacts', 'notes')).toEqual({ turns: 2 });
    expect([await row(), await row('notes')]).toMatchObject([{ state: 'syncing', reason: 'internal_error', attempts: 1, claimed_by: null }, { state: 'idle' }]);
    expect(errors).toEqual([[error, { connectionId, stream: 'contacts' }]]);
  });

  test.each([['a page', 'with moved as', 'full', []], ['the end of a pass', 'set pass = null, fresh_as_of', 'sweep', ['1', '2', '3']]])('a database that refuses %s once costs one retry', async (_, text, pass, before) => {
    put('notes', 1, 2, 3);
    world.crm.pageSize = 3;
    worker = watching({ query: refusing(text) });
    try {
      await sync('notes');
      expect(await row('notes')).toMatchObject({ pass, reason: 'internal_error', attempts: 1, claimed_by: null });
      await between(5, 30);
      expect(await saved('notes')).toEqual(before);
      await again();
    } finally { world.crm.pageSize = 2; }
    expect(await row('notes')).toMatchObject({ state: 'idle', reason: null, generation: '1' });
    expect(await ids('notes')).toEqual(['1', '2', '3']);
  });

  test('a pass whose count fails is finished all the same, and the error is handed to onError', async () => {
    put('notes', 1, 2, 3);
    const errors: unknown[] = [];
    worker = watching({ query: refusing('as changed'), onError: (...given) => { errors.push(given); } });
    await sync('notes');
    expect(await row('notes')).toMatchObject({ state: 'idle', pass: null, reason: null, attempts: 0, last_full_at: expect.any(Date) as Date });
    expect(world.crm.requests.map(request => request.query.get('page'))).toEqual([null, '2']);
    expect(errors).toEqual([[new Error('connection lost'), { connectionId, stream: 'notes' }]]);
    expect(events).toEqual([]);
  });

  test('a stream that recovers with a pass whose count fails says so all the same', async () => {
    put('notes', 1);
    worker = watching({ query: refusing('as changed') });
    await worker.enable(connectionId, owner, { streams: ['notes'] });
    await world.sql`update integrations.syncs set state = 'failing', reason = 'provider_error', restarts = 2`;
    await drain();
    expect(await row('notes')).toMatchObject({ state: 'idle', restarts: 0 });
    expect(told()).toEqual(['sync.recovered']);
  });

  test('what onChanges throws reaches onError as it is', async () => {
    put('contacts', 1);
    const thrown = new Error('the app\'s own'), errors: unknown[][] = [];
    worker = watching({ onError: (...given) => { errors.push(given); } }, () => Promise.reject(thrown));
    await sync('contacts');
    expect(await row()).toMatchObject({ state: 'failing', reason: 'destination_failed' });
    expect(errors).toEqual([[thrown, { connectionId, stream: 'contacts' }]]);
    expect(errors[0]?.[0]).toBe(thrown);
  });

  test('a failure that cannot be written down is handed to onError too, and the stream runs again once the claim is over', async () => {
    put('contacts', 1);
    const errors: unknown[] = [];
    worker = watching({ query: refusing('with moved as', 'set reason = '), onError: error => { errors.push(error); } });
    expect(await sync('contacts')).toEqual({ turns: 1 });
    expect(errors).toEqual([new Error('connection lost'), new Error('connection lost')]);
    expect(await row()).toMatchObject({ pass: 'full', reason: null, claimed_by: expect.any(String) as string });
    await world.sql`update integrations.syncs set claimed_until = now() - interval '1 second'`;
    await drain();
    expect(await row()).toMatchObject({ state: 'idle', claimed_by: null });
  });

  test('a connection that is gone keeps its stream and records when erasing them fails, until the next turn erases them', async () => {
    put('contacts', 1);
    await sync('contacts');
    await world.app.disconnect(connectionId, owner);
    worker = watching({ query: refusing('delete from integrations.syncs') });
    await again();
    expect(await row()).toMatchObject({ reason: 'internal_error', attempts: 1, claimed_by: null });
    expect(await ids()).toEqual(['1']);
    await again();
    expect([await worker.status(connectionId, owner), await ids()]).toEqual([[], []]);
  });

  test('events carry ids, counts and reasons, and no record contents', async () => {
    world.crm.put('contacts', { id: 1, tier: 'gold' });
    worker = watching({}, page => (page === 1 ? Promise.reject(new Error('gold refused')) : Promise.resolve()));
    await sync('contacts');
    await again();
    await world.app.markNeedsReauth(connectionId, owner);
    await again();
    expect(told()).toEqual(['sync.failing', 'sync.recovered', 'sync.pass_completed', 'sync.blocked']);
    expect(JSON.stringify(events)).not.toContain('gold');
  });

  const drop = (stream: string, ...gone: number[]) => { for (const id of gone) world.crm.drop(stream, id); };
  const full = async (stream = 'contacts') => { await worker.restart(connectionId, owner, stream); return drain(); };
  const changesPass = async () => { await worker.syncNow(connectionId, owner); return drain(); };
  const confirm = (count: number, stream = 'contacts') => worker.confirmDeletions(connectionId, owner, stream, count);
  const deleted = async (stream = 'contacts') => (await world.rows(connectionId, stream)).filter(found => found.deleted).map(found => found.id);
  const handedDeleted = () => changes.flatMap(change => change.deleted);
  const heldEvents = () => events.flatMap(event => (event.type === 'sync.deletions_held' ? [event.count] : []));
  const lastThirty = range(100).slice(70);
  // 100 contacts, of which a full pass no longer finds the last 30.
  const holdThirty = async () => {
    world.crm.pageSize = 100;
    put('contacts', ...range(100));
    await sync('contacts');
    drop('contacts', ...lastThirty);
    await full();
    changes.length = 0;
  };

  test('on a stable stream, a deleted record is marked after one complete full pass, and is new when it comes back', async () => {
    put('contacts', 1, 2, 3, 4, 5);
    await sync('contacts');
    changes.length = 0;
    drop('contacts', 3);
    await changesPass();
    expect(await deleted()).toEqual([]);
    await full();
    expect((await world.rows(connectionId, 'contacts'))[2]).toEqual({ id: '3', deleted: true, payload: null });
    expect(changes).toEqual([{ connectionId, ...owner, provider: 'crm', stream: 'contacts', records: [], deleted: ['3'] }]);
    expect(await status()).toMatchObject({ state: 'idle', live: 4, deleted: 1, heldDeletions: 0 });
    expect(events.at(-1)).toMatchObject({ type: 'sync.pass_completed', pass: 'full', changed: 0, deleted: 1 });
    const { pass_started_at } = await row();
    expect(await row()).toMatchObject({ last_full_at: pass_started_at, fresh_as_of: pass_started_at });
    await full();
    expect(handedDeleted()).toEqual(['3']);
    world.crm.put('contacts', { id: 3, name: 'back' });
    await changesPass();
    expect(delivered()).toEqual([['3', 'new']]);
    expect((await world.rows(connectionId, 'contacts'))[2]).toMatchObject({ deleted: false, payload: { name: 'back' } });
  });

  test('on a stream not stated stable, it takes two full passes in a row, and the first one that missed it is remembered', async () => {
    put('notes', 1, 2, 3);
    await sync('notes');
    drop('notes', 1);
    await full('notes');
    expect([await deleted('notes'), handedDeleted()]).toEqual([[], []]);
    await full('notes');
    expect([await deleted('notes'), handedDeleted()]).toEqual([['1'], ['1']]);
    expect(await world.sql`select missing_since from integrations.records where id = '1'`).toEqual([{ missing_since: '2' }]);
  });

  test('a record missing from one pass and back in the next is not deleted, nor by the next pass that misses it', async () => {
    put('notes', 1, 2, 3);
    await sync('notes');
    drop('notes', 1);
    await full('notes');
    put('notes', 1);
    await full('notes');
    expect(await deleted('notes')).toEqual([]);
    drop('notes', 1);
    await full('notes');
    expect([await deleted('notes'), handedDeleted()]).toEqual([[], []]);
  });

  test.each([['marked deleted', 2, 'new'], ['missed once', 1, 'changed']])('a record that was %s and is handed over in a page that is never saved is not missing any more: only two more misses in a row delete it', async (_, misses, kind) => {
    put('notes', 1, 2, 3);
    await sync('notes');
    drop('notes', 2);
    for (let miss = 0; miss < misses; miss++) await full('notes');
    expect(await deleted('notes')).toEqual(misses === 2 ? ['2'] : []);
    put('notes', 2);
    changes.length = 0;
    worker = watching({}, page => (page === 1 ? Promise.reject(new Error('destination down')) : Promise.resolve()));
    await full('notes');
    expect(delivered()).toEqual([['2', kind]]);
    drop('notes', 2);
    // The rest of the pass that read it is no miss.
    await again();
    await full('notes');
    expect([await deleted('notes'), handedDeleted(), await row('notes')]).toMatchObject([[], [], { state: 'idle', pass: null }]);
    await full('notes');
    expect([await deleted('notes'), handedDeleted()]).toEqual([['2'], ['2']]);
  });

  test('a full pass that fails part way marks nothing, however often it is tried, and the one that completes does', async () => {
    put('contacts', 1, 2, 3, 4, 5);
    await sync('contacts');
    drop('contacts', 4);
    world.crm.refuse = query => (query.has('cursor') ? 500 : undefined);
    await full();
    await runs(2);
    expect(await row()).toMatchObject({ pass: 'full', bookmark: { page: '2' }, reason: 'provider_unavailable', attempts: 3 });
    expect([await deleted(), handedDeleted()]).toEqual([[], []]);
    world.crm.refuse = undefined;
    await again();
    expect([await deleted(), handedDeleted()]).toEqual([['4'], ['4']]);
  });

  test.each(['contacts', 'notes'])('a full pass over %s with an item that has no id marks and flags nothing', async stream => {
    put(stream, 1, 2, 3);
    await sync(stream);
    drop(stream, 3);
    world.crm.answerNext([{ id: 1, name: 'renamed' }, { name: 'no id' }]);
    await full(stream);
    expect((await world.rows(connectionId, stream))[0]?.payload).toEqual({ id: 1, name: 'renamed' });
    expect(await status()).toMatchObject({ state: 'idle', incomplete: true, live: 3, deleted: 0 });
    expect(await world.sql`select distinct missing_since from integrations.records`).toEqual([{ missing_since: null }]);
    expect(handedDeleted()).toEqual([]);
  });

  test('a deletion above the limit is held, raises the event, and confirmDeletions applies it with the count that was shown', async () => {
    await holdThirty();
    expect(await status()).toMatchObject({ state: 'held', heldDeletions: 30, live: 100, deleted: 0 });
    expect(events.slice(-2)).toEqual([{ type: 'sync.deletions_held', connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', stream: 'contacts', count: 30 },
      { type: 'sync.pass_completed', connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', stream: 'contacts', pass: 'full', changed: 0, deleted: 0 }]);
    for (const wrong of [0, 29, 31]) expect(await confirm(wrong)).toBe(false);
    await again();
    expect([await status(), handedDeleted()]).toMatchObject([{ state: 'held', heldDeletions: 30, live: 100 }, []]);
    world.crm.put('contacts', { id: 1, name: 'still updating' });
    await changesPass();
    expect((await world.rows(connectionId, 'contacts'))[0]?.payload).toMatchObject({ name: 'still updating' });
    expect(events.at(-1)).toMatchObject({ pass: 'changes', changed: 1 });
    const { last_full_at, fresh_as_of } = await row();
    expect(await confirm(30)).toBe(true);
    await drain();
    expect(await status()).toMatchObject({ state: 'idle', heldDeletions: 0, live: 70, deleted: 30 });
    expect(await deleted()).toEqual(lastThirty.map(String));
    expect(handedDeleted().sort()).toEqual(lastThirty.map(String).sort());
    expect(await row()).toMatchObject({ last_full_at, fresh_as_of, held_generation: null });
    expect(events.at(-1)).toMatchObject({ type: 'sync.pass_completed', pass: 'full', changed: 0, deleted: 30 });
    expect(heldEvents()).toEqual([30]);
  });

  test('a confirmed sweep took the place of the run that was due, or that a delivery asked for: the stream is read five seconds after it, and then on its schedule', async () => {
    await holdThirty();
    worker = watching({ sources: [{ ...world.source, wakes: WAKES }] });
    // Due in a moment already, so the delivery moves nothing and leaves no note.
    await world.sql`update integrations.syncs set next_run_at = now() + interval '2 seconds'`;
    await tell();
    expect((await row()).woken_at).toBeNull();
    expect(await confirm(30)).toBe(true);
    expect(await drain()).toEqual({ turns: 1 });
    expect(await status()).toMatchObject({ state: 'idle', live: 70, deleted: 30 });
    await between(3, 5);
    await again();
    expect(events.at(-1)).toMatchObject({ type: 'sync.pass_completed', pass: 'changes' });
    await between(290, 300);
  });

  test.each([
    [20, 100, {}, 'idle'], [21, 100, {}, 'held'], [21, 200, {}, 'idle'], [40, 200, {}, 'idle'], [41, 200, {}, 'held'],
    [30, 100, { holdShare: 0.3 }, 'idle'], [30, 100, { holdShare: 0 }, 'held'], [20, 100, { holdShare: 0 }, 'idle'],
  ])('%i deletions out of %i with %j leave the stream %s', async (count, of, config, state) => {
    worker = watching(config);
    world.crm.pageSize = 200;
    put('contacts', ...range(of));
    await sync('contacts');
    drop('contacts', ...range(count));
    await full();
    const held = state === 'held';
    expect(await status()).toMatchObject({ state, heldDeletions: held ? count : 0, deleted: held ? 0 : count });
    expect(handedDeleted()).toHaveLength(held ? 0 : count);
  });

  test('a held deletion is applied by a later full pass that is back under the limit', async () => {
    await holdThirty();
    put('contacts', ...lastThirty.slice(5));
    await full();
    expect(await status()).toMatchObject({ state: 'idle', heldDeletions: 0, live: 95, deleted: 5 });
    expect(await deleted()).toEqual(lastThirty.slice(0, 5).map(String));
  });

  test('a hold cannot be confirmed once a later full pass has started, or was dropped, and the next complete one holds its own', async () => {
    await holdThirty();
    world.crm.pageSize = 50;
    world.crm.refuse = query => (query.has('cursor') ? 500 : undefined);
    await full();
    expect(await row()).toMatchObject({ pass: 'full', held_deletions: 30 });
    expect(await confirm(30)).toBe(false);
    await worker.restart(connectionId, owner, 'contacts');
    expect(await status()).toMatchObject({ state: 'held', pass: null, heldDeletions: 30 });
    expect(await confirm(30)).toBe(false);
    world.crm.refuse = undefined;
    drop('contacts', 1);
    await drain();
    expect([await status(), heldEvents()]).toMatchObject([{ state: 'held', heldDeletions: 31, live: 100 }, [30, 31]]);
    expect(await confirm(30)).toBe(false);
    expect(await confirm(31)).toBe(true);
    await drain();
    expect(await status()).toMatchObject({ state: 'idle', live: 69, deleted: 31 });
  });

  test('a hold does not outlive new arguments', async () => {
    await holdThirty();
    await worker.enable(connectionId, owner, { streams: ['contacts'], args: { contacts: { limit: 100 } } });
    expect(await confirm(30)).toBe(false);
    expect([await status(), handedDeleted()]).toMatchObject([{ state: 'idle', heldDeletions: 0, live: 100, deleted: 0 }, []]);
  });

  test('a full pass with an item that has no id leaves a hold as it was, and it cannot be confirmed before a complete one', async () => {
    await holdThirty();
    world.crm.answerNext([{ id: 1 }, { name: 'no id' }]);
    await full();
    expect(await status()).toMatchObject({ state: 'held', heldDeletions: 30, live: 100, incomplete: true });
    expect(await confirm(30)).toBe(false);
    await full();
    expect(await confirm(30)).toBe(true);
    await drain();
    expect(await status()).toMatchObject({ state: 'idle', live: 70, deleted: 30, incomplete: false });
  });

  test('a confirmed sweep that finds more than was held deletes nothing, and holds again with the new count', async () => {
    world.crm.pageSize = 100;
    put('notes', ...range(100));
    await sync('notes');
    drop('notes', ...lastThirty);
    await full('notes');
    // Missing from one pass only, so not among the held: until the source states the stream stable.
    drop('notes', 1, 2, 3, 4, 5);
    await full('notes');
    expect(await status()).toMatchObject({ state: 'held', heldDeletions: 30 });
    expect(await confirm(30, 'notes')).toBe(true);
    const { notes } = world.source.streams;
    if (!notes) throw new Error('missing stream');
    worker = watching({ sources: [{ ...world.source, streams: { notes: { ...notes, stable: true } } }] });
    await drain();
    expect([await status(), handedDeleted(), heldEvents()]).toMatchObject([{ state: 'held', pass: null, heldDeletions: 35, live: 100, deleted: 0 }, [], [30, 35]]);
    expect(await confirm(30, 'notes')).toBe(false);
    expect(await confirm(35, 'notes')).toBe(true);
    await drain();
    expect(await status()).toMatchObject({ state: 'idle', live: 65, deleted: 35 });
  });

  test('a held record that a changes pass reads unchanged is not deleted when the hold is confirmed', async () => {
    const back = { id: 80, name: 'n80', update_time: new Date().toISOString() };
    world.crm.pageSize = 100;
    put('contacts', ...range(100));
    world.crm.put('contacts', back);
    await sync('contacts');
    drop('contacts', ...lastThirty);
    await full();
    changes.length = 0;
    world.crm.put('contacts', back);
    await changesPass();
    expect(changes).toEqual([]);
    expect(await status()).toMatchObject({ state: 'held', heldDeletions: 30 });
    expect(await confirm(30)).toBe(true);
    await drain();
    expect(await status()).toMatchObject({ state: 'idle', live: 71, deleted: 29 });
    expect([await deleted(), handedDeleted()].map(found => found.includes('80'))).toEqual([false, false]);
  });

  test('a held record that a changes pass handed over in a page that was never saved is not deleted when the hold is confirmed, and is by the next full pass that misses it', async () => {
    await holdThirty();
    put('contacts', 80);
    worker = watching({ query: refusing('with moved as') });
    await changesPass();
    expect(delivered()).toEqual([['80', 'changed']]);
    // The third refusal of the pass drops it, and only between passes can a hold be confirmed.
    world.crm.refuse = query => (query.has('updated_since') ? 400 : undefined);
    await runs(2);
    expect(await status()).toMatchObject({ state: 'held', pass: null, reason: 'provider_error', heldDeletions: 30 });
    changes.length = 0;
    expect(await confirm(30)).toBe(true);
    await drain();
    expect(await status()).toMatchObject({ state: 'idle', live: 71, deleted: 29 });
    expect([await deleted(), handedDeleted()].map(found => found.includes('80'))).toEqual([false, false]);
    world.crm.refuse = undefined;
    drop('contacts', 80);
    await full();
    expect([(await deleted()).includes('80'), handedDeleted().filter(id => id === '80')]).toEqual([true, ['80']]);
  });

  test('a confirmed sweep interrupted after its first batch goes on with the next turn, marks nothing twice, and ends the trouble it had', async () => {
    world.crm.pageSize = 500;
    put('contacts', ...range(2500));
    await sync('contacts');
    drop('contacts', ...range(2500));
    await full();
    expect(await status()).toMatchObject({ state: 'held', heldDeletions: 2500 });
    expect(await confirm(2500)).toBe(true);
    changes.length = 0;
    events.length = 0;
    const marks = () => world.sql<{ id: string; changed_at: Date }[]>`select id, changed_at::text, deleted_at::text from integrations.records where deleted_at is not null order by id`;
    const query = world.query, from: unknown[] = [];
    worker = watching({ query: (text, params) => { if (text.includes('order by r.id')) from.push(params[5]); return query(text, params); } },
      batch => (batch === 2 ? Promise.reject(new Error('destination down')) : Promise.resolve()));
    await drain();
    expect(await row()).toMatchObject({ pass: 'sweep', state: 'failing', reason: 'destination_failed', attempts: 1, claimed_by: null });
    const first = [...await marks()];
    expect(first).toHaveLength(1000);
    await again();
    const all = [...await marks()], before = new Set(first.map(found => found.id));
    expect(all).toHaveLength(2500);
    expect(all.filter(found => before.has(found.id))).toEqual(first);
    expect(changes.map(change => change.deleted.length)).toEqual([1000, 1000, 1000, 500]);
    expect(changes[2]?.deleted).toEqual(changes[1]?.deleted);
    expect(new Set(handedDeleted()).size).toBe(2500);
    // Each batch is read from where the one before it ended.
    const ends = changes.map(change => change.deleted.at(-1));
    expect(from).toEqual(['', ends[0], '', ends[2]]);
    expect(await row()).toMatchObject({ pass: null, state: 'idle', reason: null, held_deletions: 0 });
    expect(told()).toEqual(['sync.failing', 'sync.recovered', 'sync.pass_completed']);
    expect(await worker.syncNow(connectionId, owner)).toBe(1);
  });

  test('a confirmed sweep that had to wait for a reconnect ends that trouble too', async () => {
    const key = randomUUID();
    ({ connectionId } = await world.connect(key));
    await holdThirty();
    expect(await confirm(30)).toBe(true);
    await world.app.markNeedsReauth(connectionId, owner);
    events.length = 0;
    await drain();
    expect(await row()).toMatchObject({ pass: 'sweep', state: 'blocked', reason: 'reconnect_needed' });
    await world.connect(key);
    expect(await worker.syncNow(connectionId, owner)).toBe(1);
    await drain();
    expect(await status()).toMatchObject({ pass: null, state: 'idle', reason: null, live: 70, deleted: 30 });
    expect(told()).toEqual(['sync.blocked', 'sync.recovered', 'sync.pass_completed']);
    expect(await worker.syncNow(connectionId, owner)).toBe(1);
  });

  test('a sweep stops after turnMs and the next turn goes on, and the event counts the whole pass', async () => {
    world.crm.pageSize = 500;
    put('contacts', ...range(1200));
    await sync('contacts');
    drop('contacts', ...range(1100));
    worker = watching({ turnMs: 1, holdShare: 1 }, () => new Promise(resolve => { setTimeout(resolve, 5); }));
    events.length = 0;
    expect(await full()).toEqual({ turns: 2 });
    expect(await status()).toMatchObject({ state: 'idle', live: 100, deleted: 1100 });
    expect(handedDeleted()).toHaveLength(1100);
    expect(events).toMatchObject([{ type: 'sync.pass_completed', pass: 'full', changed: 0, deleted: 1100 }]);
  });

  test('a failed sweep that is no confirmed one is over, and the stream recovered, once the next turn finishes it', async () => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    drop('contacts', 3);
    worker = watching({}, batch => (batch === 1 ? Promise.reject(new Error('destination down')) : Promise.resolve()));
    await full();
    expect(await row()).toMatchObject({ pass: 'sweep', state: 'failing', reason: 'destination_failed' });
    const asked = world.crm.requests.length;
    await again();
    expect(world.crm.requests).toHaveLength(asked);
    expect(await row()).toMatchObject({ pass: null, state: 'idle', reason: null });
    expect([await deleted(), handedDeleted()]).toEqual([['3'], ['3', '3']]);
    expect(told().slice(-2)).toEqual(['sync.recovered', 'sync.pass_completed']);
  });

  test.each(['set pass = \'sweep\'', 'missing_since = s.generation', 'as live', 'order by r.id', 'deleted_at = now()', 'set pass = null, fresh_as_of']
    .flatMap(text => [[text, 'is refused'], [text, 'is written and its answer lost']]))('a sweep whose statement with "%s" %s ends as one that was not interrupted', async (text, how) => {
    put('notes', 1, 2, 3, 4);
    await sync('notes');
    drop('notes', 1);
    await full('notes');
    drop('notes', 2);
    const query = world.query;
    let interrupted = 0;
    worker = watching({ query: async (asked, params) => {
      if (interrupted > 0 || !asked.includes(text)) return query(asked, params);
      interrupted++;
      if (how !== 'is refused') await query(asked, params);
      throw new Error('connection lost');
    } });
    await full('notes');
    expect(interrupted).toBe(1);
    // Only where the pass was finished and the answer lost is there a new pass, the second one without note 2.
    const finished = (await row('notes')).pass === null;
    await again();
    expect(await deleted('notes')).toEqual(finished ? ['1', '2'] : ['1']);
    expect(await world.sql`select id, missing_since from integrations.records where missing_since is not null order by id`)
      .toEqual([{ id: '1', missing_since: '2' }, { id: '2', missing_since: '3' }]);
    expect(await row('notes')).toMatchObject({ pass: null, state: 'idle', reason: null, attempts: 0 });
  });

  test('a worker that loses its claim during a sweep hands over no live record', async () => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    changes.length = 0;
    const query = world.query;
    let taken = false;
    worker = watching({ query: async (text, params) => {
      if (!taken && text.includes('order by r.id')) {
        taken = true;
        // Another worker has begun a full pass, in which no record is found yet.
        await world.sql`update integrations.syncs set claimed_by = 'other', claimed_until = now() + interval '1 hour', revision = revision + 1, pass = 'full', generation = generation + 1`;
      }
      return query(text, params);
    } });
    events.length = 0;
    await full();
    expect(taken).toBe(true);
    expect([changes, events, await deleted()]).toEqual([[], [], []]);
    expect(await row()).toMatchObject({ claimed_by: 'other', pass: 'full' });
  });

  test('a worker whose claim is taken while a batch is handed over marks nothing', async () => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    drop('contacts', 3);
    worker = watching({}, () => world.sql`update integrations.syncs set claimed_by = 'other', claimed_until = now() + interval '1 hour', revision = revision + 1`);
    events.length = 0;
    await full();
    expect([await deleted(), events]).toEqual([[], []]);
    expect(await row()).toMatchObject({ claimed_by: 'other', pass: 'sweep' });
  });

  test('a turn from before a remove does nothing to the stream that was enabled again, though the same worker has it at the same revision', async () => {
    world.crm.pageSize = 6;
    put('contacts', ...range(6));
    await sync('contacts');
    drop('contacts', 1);
    changes.length = 0;
    const handing = pause(), secondPage = pause();
    worker = watching({ onChanges: async change => {
      changes.push(change);
      if (change.deleted.length > 0) await handing.wait();
      if (change.records[0]?.kind === 'changed') await secondPage.wait();
    } });
    const stale = full();
    await handing.reached;
    const { revision } = await row();
    await worker.remove(connectionId, owner);
    put('contacts', 1);
    await sync('contacts');
    world.crm.pageSize = 2;
    world.crm.put('contacts', { id: 3, name: 'renamed' });
    const later = full();
    await secondPage.reached;
    const before = await row();
    expect(before).toMatchObject({ revision, pass: 'full', bookmark: { page: '2' } });
    handing.go();
    await stale;
    expect([await deleted(), handedDeleted(), await row()]).toEqual([[], ['1'], before]);
    secondPage.go();
    await later;
    expect([await deleted(), handedDeleted(), await status()]).toMatchObject([[], ['1'], { state: 'idle', live: 6, deleted: 0 }]);
  });

  // The same content each time, so a record that comes back is unchanged.
  const same = (...given: number[]) => { for (const id of given) world.crm.put('contacts', { id, update_time: '2026-01-01T00:00:00Z' }); };
  // What an app has that does what it is told.
  const appCopy = () => {
    const has = new Set<string>();
    for (const change of changes) {
      for (const { id } of change.records) has.add(id);
      for (const id of change.deleted) has.delete(id);
    }
    return [...has].sort();
  };

  test.each<[string, () => Promise<unknown>]>([
    ['its claim ran out and a worker whose source no longer states the stream stable ended the sweep', async () => {
      await world.sql`update integrations.syncs set claimed_until = now() - interval '1 second'`;
      const { contacts } = world.source.streams;
      if (!contacts) throw new Error('missing stream');
      await drain(watching({ sources: [{ ...world.source, streams: { contacts: { ...contacts, stable: false } } }] }));
      expect(await row()).toMatchObject({ pass: null, state: 'idle' });
    }],
    ['a person called restart', () => worker.restart(connectionId, owner, 'contacts')],
  ])('deletions handed over but never marked, because %s: a record that is back unchanged is handed over again, and one that is not is deleted again', async (_, interrupt) => {
    same(1, 2, 3, 4);
    await sync('contacts');
    drop('contacts', 3, 4);
    const handing = pause();
    worker = watching({ onChanges: async change => { changes.push(change); if (change.deleted.length > 0) await handing.wait(); } });
    const handed = full();
    await handing.reached;
    await interrupt();
    expect([await deleted(), appCopy()]).toEqual([[], ['1', '2']]);
    same(3);
    handing.go();
    await handed;
    await full();
    expect(delivered().slice(4)).toEqual([['3', 'changed']]);
    expect(handedDeleted()).toEqual(['3', '4', '4']);
    expect([await deleted(), appCopy()]).toEqual([['4'], ['1', '2', '3']]);
    expect(await status()).toMatchObject({ state: 'idle', live: 3, deleted: 1 });
  });

  // An app that is slow with its first delivery: it applies what it is given only once it may go on. `log` has each hand-over and each end of one.
  const slowApp = (first: (change: SyncChange) => boolean, config: Config = {}) => {
    const slow = pause(), log: string[] = [], app = new Map<string, unknown>();
    let waited = false;
    worker = watching({ onChanges: async change => {
      const what = [...change.records.map(({ id, raw }) => `${id} ${String((raw as { name?: string }).name)}`), ...change.deleted.map(id => `${id} deleted`)].join();
      log.push(`given ${what}`);
      if (!waited && first(change)) { waited = true; await slow.wait(); }
      for (const { id, raw } of change.records) app.set(id, (raw as { name?: string }).name);
      for (const id of change.deleted) app.delete(id);
      log.push(`applied ${what}`);
    }, ...config });
    return { ...slow, log, app };
  };

  test('a deletion the app is slow to apply is over before the record that came back is handed over again', async () => {
    const put3 = () => { world.crm.put('contacts', { id: 3, name: 'n3', update_time: '2026-01-01T00:00:00Z' }); };
    world.crm.pageSize = 3;
    put('contacts', 1, 2);
    put3();
    const { reached, go, log, app } = slowApp(change => change.deleted.length > 0);
    await sync('contacts');
    drop('contacts', 3);
    log.length = 0;
    const sweeping = full();
    await reached;
    put3();
    await worker.restart(connectionId, owner, 'contacts');
    const meanwhile = await drain();
    go();
    await sweeping;
    await full();
    expect({ meanwhile, log, app: [...app.keys()] }).toEqual({ meanwhile: { turns: 0 }, log: ['given 3 deleted', 'applied 3 deleted', 'given 3 n3', 'applied 3 n3'], app: ['1', '2', '3'] });
    expect([await ids(), await deleted(), await status()]).toMatchObject([['1', '2', '3'], [], { state: 'idle' }]);
  });

  test.each<[string, () => Promise<unknown>]>([
    ['restart', () => worker.restart(connectionId, owner, 'contacts')],
    ['disable and enable', async () => {
      await worker.disable(connectionId, owner);
      await worker.enable(connectionId, owner, { streams: ['contacts'] });
    }],
    ['enable with other arguments', () => worker.enable(connectionId, owner, { streams: ['contacts'], args: { contacts: { limit: 5 } } })],
  ])('%s while the app is still applying a page starts no second turn before that is over, and the app ends with the newest version', async (_, act) => {
    world.crm.put('contacts', { id: 1, name: 'version 1' });
    const { reached, go, log, app } = slowApp(() => true);
    const first = sync('contacts');
    await reached;
    world.crm.put('contacts', { id: 1, name: 'version 2' });
    await act();
    const meanwhile = await drain(), requests = world.crm.requests.length;
    go();
    await first;
    expect({ meanwhile, requests, log, app: [...app] }).toEqual({ meanwhile: { turns: 0 }, requests: 1,
      log: ['given 1 version 1', 'applied 1 version 1', 'given 1 version 2', 'applied 1 version 2'], app: [['1', 'version 2']] });
    expect((await world.rows(connectionId, 'contacts'))[0]?.payload).toMatchObject({ name: 'version 2' });
    expect(await row()).toMatchObject({ state: 'idle', claimed_by: null });
  });

  test('a stream taken from a turn whose process is gone runs again once the claim has run out, and not before', async () => {
    put('contacts', 1);
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    await world.sql`update integrations.syncs set pass = 'full', state = 'syncing', claimed_by = 'gone', claimed_until = now() + interval '1 hour'`;
    await worker.restart(connectionId, owner, 'contacts');
    expect(await drain()).toEqual({ turns: 0 });
    await world.sql`update integrations.syncs set claimed_until = now() - interval '1 second'`;
    expect(await drain()).toEqual({ turns: 1 });
    expect([await ids(), await row()]).toMatchObject([['1'], { state: 'idle', claimed_by: null }]);
  });

  // The live records, as id and name: a handed-over record that was never saved has none.
  const table = async () => (await world.rows(connectionId, 'contacts')).filter(found => !found.deleted).map(found => [found.id, (found.payload as { name?: string } | null)?.name]);
  // One time for every version, so a record that goes back to its old content is the old record.
  const version = (id: number, name: string) => { world.crm.put('contacts', { id, name, update_time: '2026-01-01T00:00:00Z' }); };
  const settled = async (app: ReadonlyMap<string, unknown>) => {
    await runs(1);
    // Without a bookmark the next pass is a full one, and a pass that goes on where it was is over by now.
    await full();
    return { app: [...app].sort(), table: await table(), state: (await row()).state };
  };

  test('a page of the old arguments that arrives after enable with others is not handed over', async () => {
    world.crm.put('contacts', { id: 10, name: 'old', org_id: 1 });
    world.crm.put('contacts', { id: 11, name: 'new', org_id: 9 });
    const { log, app } = slowApp(() => false), answering = pause();
    world.crm.hold = answering.wait;
    const first = sync('contacts');
    await answering.reached;
    world.crm.hold = undefined;
    await worker.enable(connectionId, owner, { streams: ['contacts'], args: { contacts: { org_id: 9 } } });
    answering.go();
    await first;
    expect(await settled(app)).toEqual({ app: [['11', 'new']], table: [['11', 'new']], state: 'idle' });
    expect(log).toEqual(['given 11 new', 'applied 11 new']);
  });

  test.each<[string, () => Promise<unknown>]>([
    ['restart', () => worker.restart(connectionId, owner, 'contacts')],
    ['disable and enable', async () => {
      await worker.disable(connectionId, owner);
      await worker.enable(connectionId, owner, { streams: ['contacts'] });
    }],
    ['enable with other arguments', () => worker.enable(connectionId, owner, { streams: ['contacts'], args: { contacts: { limit: 5 } } })],
  ])('%s while the app applies a page that is then never saved: a new record that goes, one that goes back and a deleted one that came back and goes are all put right', async (_, act) => {
    world.crm.pageSize = 5;
    for (const id of [1, 2, 4]) version(id, 'first');
    const { reached, go, app } = slowApp(change => change.records.some(record => record.kind === 'changed'));
    await sync('contacts');
    drop('contacts', 4);
    await full();
    expect([await deleted(), [...app.keys()]]).toEqual([['4'], ['1', '2']]);
    version(1, 'second');
    for (const id of [3, 4]) version(id, 'first');
    const handing = full();
    await reached;
    await act();
    drop('contacts', 3, 4);
    version(1, 'first');
    go();
    await handing;
    const both = [['1', 'first'], ['2', 'first']];
    expect(await settled(app)).toEqual({ app: both, table: both, state: 'idle' });
  });

  test('a page the app was given and the database refused, whose new record is gone before the retry, leaves nothing in the app', async () => {
    world.crm.pageSize = 3;
    put('contacts', 1, 2, 3);
    const { app } = slowApp(() => false, { query: refusing('with moved as') });
    await sync('contacts');
    expect([[...app.keys()], await row()]).toMatchObject([['1', '2', '3'], { pass: 'full', bookmark: null, reason: 'internal_error' }]);
    drop('contacts', 3);
    const both = [['1', 'n1'], ['2', 'n2']];
    expect(await settled(app)).toEqual({ app: both, table: both, state: 'idle' });
  });

  test('a page that arrives after the claim ran out and another turn delivered a later version is not handed over', async () => {
    version(1, 'a');
    const { log, app } = slowApp(() => false), answering = pause();
    await sync('contacts');
    version(1, 'b');
    world.crm.hold = answering.wait;
    const stale = full();
    await answering.reached;
    world.crm.hold = undefined;
    version(1, 'c');
    await world.sql`update integrations.syncs set claimed_until = now() - interval '1 second'`;
    await drain();
    answering.go();
    await stale;
    expect(await settled(app)).toEqual({ app: [['1', 'c']], table: [['1', 'c']], state: 'idle' });
    expect(log).toEqual(['given 1 a', 'applied 1 a', 'given 1 c', 'applied 1 c']);
  });

  test('a turn whose claim was taken just before it hands a page over delivers nothing, and leaves no trace', async () => {
    put('contacts', 1, 2);
    const query = world.query;
    worker = watching({ query: async (text, params) => {
      const answer = await query(text, params);
      if (text.includes('select id, hash')) await world.sql`update integrations.syncs set claimed_by = 'other', claimed_until = now() + interval '1 hour', revision = revision + 1`;
      return answer;
    } });
    await sync('contacts');
    expect([changes, events, await ids()]).toEqual([[], [], []]);
    expect(await row()).toMatchObject({ claimed_by: 'other', bookmark: null });
  });

  test.each([['a page', 'select id, hash', 'full', []], ['a batch of a sweep', 'as live', 'sweep', [['1', 'changed']]]])('a claim that ran out just before %s is handed over, and that nobody took, writes nothing and delivers nothing, and the next turn hands it over', async (_, text, pass, before) => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    changes.length = 0;
    world.crm.put('contacts', { id: 1, name: 'renamed' });
    drop('contacts', 3);
    const query = world.query;
    let expired = false;
    worker = watching({ query: async (asked, params) => {
      const answer = await query(asked, params);
      if (!expired && asked.includes(text)) {
        expired = true;
        // Not due for an hour, so that this tick has no second turn.
        await world.sql`update integrations.syncs set claimed_until = now() - interval '1 second', next_run_at = now() + interval '1 hour'`;
      }
      return answer;
    } });
    expect(await full()).toEqual({ turns: 1 });
    expect([delivered(), handedDeleted(), await deleted()]).toEqual([before, [], []]);
    expect(await world.sql`select id from integrations.records where hash = ''`).toEqual([]);
    expect(await row()).toMatchObject({ pass, claimed_by: null, reason: null });
    await again();
    expect([delivered(), handedDeleted(), await deleted()]).toEqual([[['1', 'changed']], ['3'], ['3']]);
  });

  test('a record that was handed over, and is gone before its page is ever saved, is not counted as changed', async () => {
    put('contacts', 1, 2);
    worker = watching({ query: refusing('with moved as') });
    await sync('contacts');
    drop('contacts', 2);
    await again();
    expect(events).toMatchObject([{ type: 'sync.pass_completed', pass: 'full', changed: 1, deleted: 0 }]);
  });

  test('only a page with something to hand over costs a statement more, and none does without onChanges', async () => {
    put('contacts', 1, 2, 3);
    const query = world.query;
    const statements = async (config: Config) => {
      let asked = 0;
      await world.sql`truncate integrations.syncs, integrations.records`;
      worker = world.worker({ query: (text, params) => { asked++; return query(text, params); }, ...config });
      await sync('contacts');
      const first = asked;
      await full();
      return [first, asked - first];
    };
    const [first = 0, unchanged = 0] = await statements({});
    expect(await statements({ onChanges: () => Promise.resolve() })).toEqual([first + 2, unchanged]);
  });

  test('a turn lets go of its claim with the statement that ends it, and only an evicted one needs one more', async () => {
    put('contacts', 1, 2, 3);
    const query = world.query;
    let released = 0;
    const counted = (config: Config, before?: (page: number) => Promise<unknown>) => watching({ ...config, query: (text, params) => {
      if (text.includes('set claimed_by = null')) released++;
      return query(text, params);
    } }, before);
    // A turn that yields, one that finishes, and one whose failure is recorded.
    worker = counted({ turnMs: 0 });
    expect(await sync('contacts')).toEqual({ turns: 2 });
    world.crm.failNext(503);
    await again();
    expect([released, await row()]).toMatchObject([0, { reason: 'provider_unavailable', claimed_by: null }]);
    world.crm.put('contacts', { id: 1, name: 'renamed' });
    worker = counted({}, page => (page === 1 ? worker.restart(connectionId, owner, 'contacts') : Promise.resolve()));
    expect(await again()).toEqual({ turns: 2 });
    expect([released, await row()]).toMatchObject([1, { state: 'idle', claimed_by: null }]);
  });

  test.each([[30, 1], [1000, 2]])('a sweep of %i gone records asks for them %i times', async (count, times) => {
    world.crm.pageSize = 1000;
    put('contacts', ...range(count));
    await sync('contacts');
    drop('contacts', ...range(count));
    const query = world.query;
    let asked = 0;
    worker = watching({ holdShare: 1, query: (text, params) => {
      if (text.includes('order by r.id')) asked++;
      return query(text, params);
    } });
    await full();
    expect([asked, await status()]).toMatchObject([times, { state: 'idle', live: 0, deleted: count }]);
  });

  test('a page with no usable id asks for no hashes', async () => {
    const query = world.query, asked: string[] = [];
    worker = watching({ query: (text, params) => { asked.push(text); return query(text, params); } });
    await sync('contacts');
    world.crm.answerNext([{ name: 'no id' }]);
    await again();
    put('contacts', 1);
    await again();
    expect([asked.filter(text => text.includes('select id, hash')).length, await ids()]).toEqual([1, ['1']]);
  });

  test('a turn evicted just before it erases a connection that is gone lets the stream go, and the next one erases it', async () => {
    put('contacts', 1);
    await sync('contacts');
    await world.app.disconnect(connectionId, owner);
    const query = world.query, left: Record<string, unknown>[] = [];
    worker = watching({ query: async (text, params) => {
      const erasing = text.includes('with mine as');
      if (erasing && left.length === 0) await worker.restart(connectionId, owner, 'contacts');
      const answer = await query(text, params);
      if (erasing && left.length === 0) left.push(await row());
      return answer;
    } });
    expect(await full()).toEqual({ turns: 2 });
    expect(left).toMatchObject([{ claimed_by: expect.any(String) as string }]);
    expect([await worker.status(connectionId, owner), await ids()]).toEqual([[], []]);
  });

  // Each fenced statement of a turn, by a text only it has. With no time for a second page or batch, every turn yields too.
  test.each(['pass_started_at = now()', 'handed as', 'with moved as', 'set pass = \'sweep\'', 'missing_since = s.generation', 'order by r.id', 'deleted_at = now()',
    'set pass = null, fresh_as_of', 'set next_run_at = now(), claimed_by', 'set reason = '])('a turn evicted just before its statement with "%s" lets the stream go, and the next one ends as if nothing had happened', async text => {
    put('notes', 1, 2, 3, 4);
    await sync('notes');
    drop('notes', 1);
    await full('notes');
    put('notes', 5);
    const query = world.query;
    let evicted = 0;
    worker = watching({ turnMs: 0, query: async (asked, params) => {
      if (evicted === 0 && asked.includes(text)) {
        evicted++;
        await worker.restart(connectionId, owner, 'notes');
      }
      return query(asked, params);
    } }, page => (page === 1 && text === 'set reason = ' ? Promise.reject(new Error('destination down')) : Promise.resolve()));
    await full('notes');
    expect([evicted, await deleted('notes'), await ids('notes')]).toEqual([1, ['1'], ['1', '2', '3', '4', '5']]);
    expect(await row('notes')).toMatchObject({ pass: null, state: 'idle', reason: null, claimed_by: null, claimed_until: null });
  });

  test('a stream that cannot be let go is handed to onError, and runs again once the claim is over', async () => {
    put('contacts', 1);
    const errors: unknown[] = [];
    worker = watching({ query: refusing('set claimed_by = null'), onError: (...given) => { errors.push(given); } }, page => (page === 1 ? worker.restart(connectionId, owner, 'contacts') : Promise.resolve()));
    expect(await sync('contacts')).toEqual({ turns: 1 });
    expect(errors).toEqual([[new Error('connection lost'), { connectionId, stream: 'contacts' }]]);
    await world.sql`update integrations.syncs set claimed_until = now() - interval '1 second'`;
    expect(await drain()).toEqual({ turns: 1 });
    expect(await row()).toMatchObject({ state: 'idle', claimed_by: null });
  });

  test.each<[string, number[], () => Promise<unknown>]>([
    ['restart', [1, 999], () => worker.restart(connectionId, owner, 'contacts')],
    // The sweep goes on, and acts on what the last complete pass saw, so nothing comes back here.
    ['disable and enable', [], async () => {
      await worker.disable(connectionId, owner);
      await worker.enable(connectionId, owner, { streams: ['contacts'] });
    }],
    ['enable with new arguments', [1, 999], () => worker.enable(connectionId, owner, { streams: ['contacts'], args: { contacts: { limit: 600 } } })],
  ])('%s while a sweep is under way deletes no record the provider has, and the ones that are gone are found', async (_, back, act) => {
    world.crm.pageSize = 600;
    same(...range(1200));
    await sync('contacts');
    drop('contacts', ...range(1100));
    let deletions = 0;
    worker = watching({ holdShare: 1, onChanges: change => {
      changes.push(change);
      return change.deleted.length > 0 && ++deletions === 2 ? Promise.reject(new Error('destination down')) : Promise.resolve();
    } });
    await full();
    expect(await row()).toMatchObject({ pass: 'sweep', reason: 'destination_failed' });
    // Record 1 is marked, and 999 was only handed over.
    const marked = await deleted(), before = changes.length;
    expect([marked.length, marked.includes('1'), marked.includes('999'), handedDeleted().includes('999')]).toEqual([1000, true, false, true]);
    await act();
    same(...back);
    await again();
    const provider = [...back, ...range(1200).slice(1100)].map(String).sort();
    const live = async () => (await world.rows(connectionId, 'contacts')).filter(found => !found.deleted).map(found => found.id).sort();
    expect([await live(), appCopy()]).toEqual([provider, provider]);
    expect(changes.slice(before).flatMap(change => change.deleted).filter(id => provider.includes(id))).toEqual([]);
    expect(await status()).toMatchObject({ state: 'idle', live: provider.length, deleted: 1200 - provider.length });
    drop('contacts', 1200);
    await full();
    expect([await live(), appCopy()]).toEqual([provider.filter(id => id !== '1200'), provider.filter(id => id !== '1200')]);
  });

  test('the records marked are the ones handed over, whatever onChanges does with the list', async () => {
    put('contacts', 1, 2, 3);
    await sync('contacts');
    drop('contacts', 2, 3);
    worker = watching({ onChanges: change => { change.deleted.splice(0, 2, '1'); return Promise.resolve(); } });
    await full();
    expect(await deleted()).toEqual(['2', '3']);
  });

  test('without onChanges a deleted record is marked all the same', async () => {
    worker = world.worker();
    put('contacts', 1, 2);
    await sync('contacts');
    drop('contacts', 2);
    await full();
    expect(await deleted()).toEqual(['2']);
  });

  test('a stuck stream that reaches a hold stays failing, after disable and enable too, and is held and can be confirmed once it recovers', async () => {
    world.crm.pageSize = 100;
    put('contacts', ...range(100));
    await sync('contacts');
    world.crm.refuse = query => (query.has('updated_since') ? 400 : undefined);
    await runs(7);
    expect(await row()).toMatchObject({ state: 'failing', reason: 'provider_error', restarts: 2, pass: null });
    drop('contacts', ...lastThirty);
    await again();
    const stuck = { state: 'failing', reason: 'provider_error', heldDeletions: 30, live: 100, deleted: 0 };
    expect(await status()).toMatchObject(stuck);
    expect(told().filter(type => type !== 'sync.pass_completed')).toEqual(['sync.failing', 'sync.deletions_held']);
    await worker.disable(connectionId, owner);
    await worker.enable(connectionId, owner, { streams: ['contacts'] });
    expect(await status()).toMatchObject(stuck);
    expect(await confirm(30)).toBe(false);
    world.crm.refuse = undefined;
    await again();
    expect(await status()).toMatchObject({ state: 'held', reason: null, heldDeletions: 30 });
    expect(told().slice(-2)).toEqual(['sync.recovered', 'sync.pass_completed']);
    expect(await confirm(30)).toBe(true);
    await drain();
    expect(await status()).toMatchObject({ state: 'idle', live: 70, deleted: 30 });
  });

  test('a confirmed sweep does not forget that the stream has started over', async () => {
    await holdThirty();
    await world.sql`update integrations.syncs set restarts = 1`;
    expect(await confirm(30)).toBe(true);
    await drain();
    expect(await row()).toMatchObject({ state: 'idle', restarts: 1, held_deletions: 0 });
  });
});
