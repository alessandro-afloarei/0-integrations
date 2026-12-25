import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, test, vi } from 'vitest';
import type { Owner } from '0-integrations/handler';
import type { Query } from '0-integrations/postgres';
import { catalogueSource, type Source, type SyncChange, type SyncEvent } from '0-integrations/sync';
import { queryOf } from './support/database.js';
import { openSyncWorld, pause as openPause } from './support/sync-world.js';

const url = inject('databaseUrl');
const CLAIM_MS = 300_000;
const LONG = { timeout: 30_000, interval: 20 };

describe('many sync workers on a real Postgres', { timeout: 60_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  let world: Awaited<ReturnType<typeof openSyncWorld>>, connectionId: string, owner: Owner;
  let changes: SyncChange[], events: SyncEvent[], errors: unknown[][], cleanups: (() => unknown)[];
  beforeAll(async () => { world = await openSyncWorld(url); }, 30_000);
  afterAll(() => world.close(), 30_000);
  beforeEach(async () => {
    await world.sql`truncate integrations.syncs, integrations.records`;
    world.crm.clear();
    ({ connectionId, owner } = await world.connect());
    [changes, events, errors, cleanups] = [[], [], [], []];
  }, 30_000);
  // Whatever became of the test, nothing it held stays held and no worker goes on. All at once: a worker ends only once what it waits on is let go.
  afterEach(() => Promise.all(cleanups.map(cleanup => cleanup())), 30_000);

  type Config = NonNullable<Parameters<typeof world.worker>[0]>;
  const watching = (config: Config = {}) => world.worker({ pollMs: 20, onEvent: event => { events.push(event); }, onError: (...given) => { errors.push(given); },
    onChanges: change => { changes.push(change); return Promise.resolve(); }, ...config });
  // A worker that runs until `stop`, which settles once run has resolved.
  const running = (config: Config = {}) => {
    const abort = new AbortController(), worker = watching(config), done = worker.run(abort.signal);
    const stop = () => { abort.abort(); return done; };
    cleanups.push(stop);
    return { ...worker, abort, done, stop };
  };
  const pause = () => { const place = openPause(); cleanups.push(place.go); return place; };
  const put = (stream: string, count: number) => { for (let id = 1; id <= count; id++) world.crm.put(stream, { id, name: `n${String(id)}` }); };
  const enable = (...streams: string[]) => watching().enable(connectionId, owner, { streams });
  const row = (stream = 'contacts') => world.syncRow(connectionId, stream);
  const idle = (stream = 'contacts') => vi.waitFor(async () => { expect(await row(stream)).toMatchObject({ state: 'idle', pass: null, last_full_at: expect.any(Date) as Date, claimed_by: null }); }, LONG);
  const cursors = () => world.crm.requests.map(request => request.query.get('cursor'));
  const delivered = () => changes.map(change => change.records.map(record => record.id).join());
  const isClaim = (text: string) => text.includes('for update skip locked');
  const isHeartbeat = (text: string) => text.startsWith('update integrations.syncs set claimed_until = now()');
  // The due streams of one connection, each a walk over the same contacts.
  const manyStreams = (count: number, options?: { minIntervalMs: number }): Source =>
    catalogueSource(world.entry, Object.fromEntries(Array.from({ length: count }, (_, at) => [`s${String(at)}`, { operation: 'contacts.list' }])), options);
  const taken = () => world.sql`update integrations.syncs set claimed_by = 'other', claimed_until = now() + interval '1 hour', revision = revision + 1`;

  test('two workers on one stream: one runs it', async () => {
    put('contacts', 40);
    await enable('contacts');
    const workers = [running(), running()];
    await idle();
    await Promise.all(workers.map(worker => worker.stop()));
    expect(world.crm.requests).toHaveLength(20);
    expect(new Set(cursors()).size).toBe(20);
    expect(await world.rows(connectionId, 'contacts')).toHaveLength(40);
    expect(new Set(delivered()).size).toBe(20);
    expect([changes.length, events.length, errors]).toEqual([20, 1, []]);
  });

  test('a worker killed with SIGKILL mid-pass is replaced once its claim has run out, and the table ends equal to the provider\'s data', async () => {
    put('contacts', 200);
    await enable('contacts');
    const page = pause();
    world.crm.hold = query => (query.get('cursor') === '20' ? page.wait() : Promise.resolve());
    const child = spawn(process.execPath, [fileURLToPath(new URL('support/sync-child.mjs', import.meta.url))],
      { env: { ...world.childEnv, CLAIM_MS: '1500' }, stdio: ['pipe', 'ignore', 'pipe'] });
    const exit = once(child, 'exit');
    const kill = async () => {
      child.kill('SIGKILL');
      await exit;
      expect(() => process.kill(child.pid ?? 0, 0)).toThrow('ESRCH');
    };
    // A test that times out reaches no line of its own after that.
    cleanups.push(kill);
    let said = '';
    child.stderr.on('data', chunk => { said += String(chunk); });
    await Promise.race([page.reached, exit.then(() => { throw new Error(`the child ended by itself: ${said}`); })]);
    await kill();
    expect([child.signalCode, said]).toEqual(['SIGKILL', '']);
    const left = await row(), asked = world.crm.requests.length;
    expect(left).toMatchObject({ pass: 'full', bookmark: { page: '20' }, claimed_by: expect.any(String) as string });
    expect(await world.rows(connectionId, 'contacts')).toHaveLength(20);
    world.crm.hold = undefined;

    const query = queryOf(world.sql), claims: Record<string, unknown>[] = [];
    const next = running({ query: async (text, params) => {
      const rows = await query(text, params);
      if (isClaim(text)) claims.push(...rows);
      return rows;
    } });
    await idle();
    await next.stop();
    // On the database's clock: a claim lasts claimMs from the moment it is made.
    expect((claims[0]?.claimed_until as Date).getTime() - CLAIM_MS).toBeGreaterThanOrEqual((left.claimed_until as Date).getTime());
    expect((await world.rows(connectionId, 'contacts')).map(record => record.payload)).toEqual(world.crm.all('contacts'));
    // It went on from the page the dead worker was waiting for.
    expect(cursors().filter(cursor => cursor === '20')).toHaveLength(2);
    // Its own requests only: a child that stood still for longer than its claim may have asked for a page twice.
    expect(world.crm.requests.length - asked).toBe(90);
  });

  test('one stream of 500 pages and 50 small streams of other tenants, on 2 workers: every small stream finishes first', async () => {
    put('contacts', 1000);
    put('notes', 1);
    world.crm.hold = () => new Promise(resolve => { setTimeout(resolve, 5); });
    await enable('contacts');
    for (let tenant = 0; tenant < 50; tenant++) {
      const small = await world.connect(undefined, { tenantId: `small-${String(tenant)}`, ownerId: 'owner' });
      expect(await watching().enable(small.connectionId, small.owner, { streams: ['notes'] })).toBe(true);
    }
    const large = pause();
    const config: Config = { turnMs: 200, onEvent: event => { events.push(event); if (event.tenantId === owner.tenantId) large.go(); } };
    const workers = [running(config), running(config)];
    await large.wait();
    await Promise.all(workers.map(worker => worker.stop()));
    const completed = events.flatMap(event => (event.type === 'sync.pass_completed' ? [event.tenantId] : []));
    expect(completed).toHaveLength(51);
    expect(new Set(completed).size).toBe(51);
    expect(completed.at(-1)).toBe(owner.tenantId);
    expect(await world.rows(connectionId, 'contacts')).toHaveLength(1000);
  });

  test('with room for one turn only, a long stream that came first lets a short one through after a turn', async () => {
    put('contacts', 10);
    put('notes', 1);
    await enable('contacts', 'notes');
    await world.sql`update integrations.syncs set next_run_at = now() - interval '1 minute' where stream = 'contacts'`;
    const worker = running({ concurrency: 1, turnMs: 0 });
    await idle();
    // The event comes after the row is idle, and before the turn is over.
    await worker.stop();
    expect(events).toMatchObject([{ type: 'sync.pass_completed', stream: 'notes' }, { type: 'sync.pass_completed', stream: 'contacts', changed: 10 }]);
    expect(world.crm.requests.slice(0, 3).map(request => request.stream)).toEqual(['contacts', 'notes', 'contacts']);
  });

  test('on abort, the page in flight is saved, the claim is released, nothing more is claimed, and run resolves', async () => {
    put('contacts', 10);
    await enable('contacts', 'notes');
    await world.sql`update integrations.syncs set next_run_at = now() - interval '1 minute' where stream = 'contacts'`;
    const page = pause();
    world.crm.hold = query => (query.get('cursor') === '2' ? page.wait() : Promise.resolve());
    const worker = running({ concurrency: 1 });
    let resolved = false;
    void worker.done.then(() => { resolved = true; });
    await page.reached;
    worker.abort.abort();
    expect(await row()).toMatchObject({ claimed_by: expect.any(String) as string, bookmark: { page: '2' } });
    expect(resolved).toBe(false);
    page.go();
    await expect(worker.done).resolves.toBeUndefined();
    expect(await row()).toMatchObject({ claimed_by: null, claimed_until: null, pass: 'full', state: 'syncing', reason: null, attempts: 0, bookmark: { page: '4' } });
    expect((await world.rows(connectionId, 'contacts')).map(record => record.payload)).toEqual(world.crm.all('contacts').slice(0, 4));
    expect(cursors()).toEqual([null, '2']);
    expect(await row('notes')).toMatchObject({ revision: '0', claimed_by: null });
    expect(errors).toEqual([]);
    await running().stop();
  });

  test('on abort during a sweep, the batch in hand is marked, and another worker goes on from there', async () => {
    world.crm.pageSize = 500;
    put('contacts', 1500);
    await enable('contacts');
    await watching().tick({ until: Date.now() + 30_000 });
    for (let id = 1; id <= 1200; id++) world.crm.drop('contacts', id);
    await watching().restart(connectionId, owner, 'contacts');
    changes = [];
    const batch = pause();
    const worker = running({ holdShare: 1, onChanges: async change => { changes.push(change); await batch.wait(); } });
    await batch.reached;
    worker.abort.abort();
    batch.go();
    await worker.done;
    expect(await row()).toMatchObject({ pass: 'sweep', claimed_by: null, reason: null });
    expect((await world.rows(connectionId, 'contacts')).filter(record => record.deleted)).toHaveLength(1000);
    running({ holdShare: 1 });
    await idle();
    expect(changes.map(change => change.deleted.length)).toEqual([1000, 200]);
  });

  test('a stream claimed just as the signal aborts is let go with nothing asked of the provider', async () => {
    put('contacts', 1);
    await enable('contacts');
    const query = queryOf(world.sql);
    const worker = running({ query: async (text, params) => {
      const rows = await query(text, params);
      if (isClaim(text) && rows.length > 0) worker.abort.abort();
      return rows;
    } });
    await worker.done;
    expect(await row()).toMatchObject({ claimed_by: null, revision: '1', pass: null });
    expect([world.crm.requests, errors]).toEqual([[], []]);
  });

  test('a worker with nothing due stops waiting at once on abort, and one whose signal is aborted already claims nothing', async () => {
    let polls = 0;
    const query: Query = (text, params) => { polls++; return queryOf(world.sql)(text, params); };
    // An hour: only the abort can end it within the time this test has.
    const worker = running({ pollMs: 3_600_000, query });
    await vi.waitFor(() => { expect(polls).toBe(1); }, LONG);
    await worker.stop();
    await watching({ query }).run(AbortSignal.abort());
    expect(polls).toBe(1);
  });

  test('syncNow makes an idle stream run at the next poll', async () => {
    put('contacts', 1);
    await enable('contacts');
    const worker = running({ pollMs: 100 });
    await idle();
    const before = world.crm.requests.length;
    expect(await worker.syncNow(connectionId, owner, ['contacts'])).toBe(1);
    await vi.waitFor(() => { expect(world.crm.requests.length).toBeGreaterThan(before); }, { timeout: 10_000, interval: 20 });
  });

  test('concurrency 4 runs 4 streams at once and never a fifth, each under a claim of its own and none twice', async () => {
    put('contacts', 1);
    const sources = [manyStreams(6)], first = pause();
    await watching({ sources }).enable(connectionId, owner);
    let claims = 0, now = 0, most = 0;
    world.crm.hold = async () => { most = Math.max(most, ++now); await first.wait(); now--; };
    running({ sources, concurrency: 4, query: (text, params) => { if (isClaim(text)) claims++; return queryOf(world.sql)(text, params); } });
    await vi.waitFor(() => { expect(world.crm.requests).toHaveLength(4); }, LONG);
    expect(claims).toBe(4);
    expect(await world.sql`select count(distinct claimed_by)::integer as claims, max(revision)::integer as most from integrations.syncs where claimed_by is not null`).toEqual([{ claims: 4, most: 1 }]);
    first.go();
    await vi.waitFor(() => { expect(events).toHaveLength(6); }, LONG);
    expect([most, new Set(events.map(event => event.stream)).size, world.crm.requests.length]).toEqual([4, 6, 6]);
  });

  test('20 turns on one connection share its pace', async () => {
    put('contacts', 4);
    const sources = [manyStreams(20, { minIntervalMs: 100 })];
    await watching({ sources }).enable(connectionId, owner);
    const started = performance.now();
    running({ sources, concurrency: 20 });
    await vi.waitFor(() => { expect(events).toHaveLength(20); }, LONG);
    const sent = world.crm.requests.map(request => request.at);
    expect(sent).toHaveLength(40);
    // From the start and with a limit of 15, not 11, for the reasons in pace.e2e.ts: a request a busy machine delays bunches with the next ones.
    expect((sent.at(-1) ?? 0) - started).toBeGreaterThanOrEqual(39 * 100 - 100);
    expect(Math.max(...sent.map((from, at) => sent.slice(at).filter(time => time < from + 1000).length))).toBeLessThanOrEqual(15);
  });

  test('a claim the database refuses is handed to onError with no stream, and run carries on', async () => {
    put('contacts', 1);
    await enable('contacts');
    const down = new Error('connection lost');
    let refused = false;
    running({ query: (text, params) => {
      if (refused || !isClaim(text)) return queryOf(world.sql)(text, params);
      refused = true;
      return Promise.reject(down);
    } });
    await idle();
    expect(errors).toEqual([[down]]);
  });

  test('a heartbeat comes by itself while a turn waits', async () => {
    put('contacts', 1);
    await enable('contacts');
    const handing = pause();
    running({ claimMs: 1500, onChanges: () => handing.wait() });
    await handing.reached;
    const seen = new Set<number>();
    await vi.waitFor(async () => { seen.add(((await row()).claimed_until as Date).getTime()); expect(seen.size).toBeGreaterThan(3); }, LONG);
  });

  // From here a heartbeat comes when the test says so, however busy the machine is: only the timer of the heartbeat is an interval.
  describe('the heartbeat', () => {
    beforeEach(() => { vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] }); });
    afterEach(() => { vi.useRealTimers(); });
    const beat = () => { vi.advanceTimersByTime(CLAIM_MS / 3); };
    const tick = (config: Config = {}) => watching(config).tick({ until: Date.now() + 30_000 });
    const claimedFor = async () => Number((await world.sql`select extract(epoch from claimed_until - now()) as seconds from integrations.syncs`)[0]?.seconds);

    test.each<[string, (place: ReturnType<typeof pause>) => Config, () => Promise<unknown>]>([
      ['a page', place => { world.crm.hold = place.wait; return {}; }, () => Promise.resolve()],
      ['onChanges', place => ({ onChanges: async change => { changes.push(change); await place.wait(); } }), () => Promise.resolve()],
      ['a batch of a sweep', place => ({ onChanges: async change => { changes.push(change); if (change.deleted.length > 0) await place.wait(); } }), async () => {
        await tick();
        world.crm.drop('contacts', 5);
        await watching().restart(connectionId, owner, 'contacts');
      }],
    ])('a turn that waits on %s for longer than its claim keeps the claim, and a second worker beside it runs nothing', async (_, waits, before) => {
      put('contacts', 5);
      await enable('contacts');
      await before();
      const place = pause(), handed = changes.length;
      const first = tick(waits(place));
      await place.reached;
      const { claimed_by } = await row();
      await world.sql`update integrations.syncs set claimed_until = now() - interval '1 second'`;
      beat();
      await vi.waitFor(async () => { expect(await claimedFor()).toBeGreaterThan(200); }, LONG);
      let polls = 0;
      running({ query: (text, params) => { if (isClaim(text)) polls++; return queryOf(world.sql)(text, params); } });
      await vi.waitFor(() => { expect(polls).toBeGreaterThan(3); }, LONG);
      expect(await row()).toMatchObject({ claimed_by });
      const requests = world.crm.requests.length;
      place.go();
      expect(await first).toEqual({ turns: 1 });
      await idle();
      const deletion = changes.at(-1)?.deleted.length === 1;
      expect(changes.slice(handed).map(change => [...change.records.map(record => record.id), ...change.deleted].join())).toEqual(deletion ? ['5'] : ['1,2', '3,4', '5']);
      expect([world.crm.requests.length - requests, errors]).toEqual([deletion ? 0 : 2, []]);
      expect(vi.getTimerCount()).toBe(0);
    });

    test('a turn that was evicted keeps its claim alive until its onChanges has returned, and lets go then', async () => {
      put('contacts', 1);
      await enable('contacts');
      const handing = pause(), first = tick({ onChanges: async change => { changes.push(change); if (changes.length === 1) await handing.wait(); } });
      await handing.reached;
      await watching().restart(connectionId, owner, 'contacts');
      await world.sql`update integrations.syncs set claimed_until = now() - interval '1 second'`;
      beat();
      await vi.waitFor(async () => { expect(await claimedFor()).toBeGreaterThan(200); }, LONG);
      expect(await tick()).toEqual({ turns: 0 });
      handing.go();
      expect(await first).toEqual({ turns: 2 });
      expect(changes).toHaveLength(2);
      expect(await row()).toMatchObject({ state: 'idle', claimed_by: null });
    });

    test('a worker that lost its claim stops the request in flight, writes nothing, delivers nothing and reports nothing', async () => {
      put('contacts', 10);
      await enable('contacts');
      const page = pause();
      world.crm.hold = query => (query.get('cursor') === '2' ? page.wait() : Promise.resolve());
      const first = tick();
      await page.reached;
      await taken();
      const before = await row(), records = await world.rows(connectionId, 'contacts');
      beat();
      // The provider has not answered, and does not before the turn is over.
      expect(await first).toEqual({ turns: 1 });
      page.go();
      expect(before).toMatchObject({ claimed_by: 'other', bookmark: { page: '2' } });
      expect(await row()).toEqual(before);
      expect([records.length, await world.rows(connectionId, 'contacts')]).toEqual([2, records]);
      expect([delivered(), events, errors, vi.getTimerCount()]).toEqual([['1,2'], [], [], 0]);
    });

    test('a turn that lost its claim still hands what onChanges threw to onError', async () => {
      put('contacts', 1);
      await enable('contacts');
      const handing = pause(), thrown = new Error('the app\'s own'), query = queryOf(world.sql);
      let answered = 0;
      const first = tick({ onChanges: async () => { await handing.wait(); throw thrown; },
        query: async (text, params) => { const rows = await query(text, params); if (isHeartbeat(text)) answered++; return rows; } });
      await handing.reached;
      await taken();
      const before = await row();
      beat();
      await vi.waitFor(() => { expect(answered).toBe(1); }, LONG);
      handing.go();
      await first;
      expect([errors, events, await row()]).toEqual([[[thrown, { connectionId, stream: 'contacts' }]], [], before]);
    });

    test('a heartbeat that fails says nothing about the claim: the turn goes on, and the error is handed to onError', async () => {
      put('contacts', 5);
      await enable('contacts');
      const page = pause(), down = new Error('connection lost');
      world.crm.hold = page.wait;
      let refused = 0;
      const first = tick({ query: (text, params) => (isHeartbeat(text) && refused++ < 2 ? Promise.reject(down) : queryOf(world.sql)(text, params)) });
      await page.reached;
      for (let beats = 0; beats < 2; beats++) beat();
      await vi.waitFor(() => { expect(errors).toHaveLength(2); }, LONG);
      page.go();
      expect(await first).toEqual({ turns: 1 });
      expect(errors).toEqual(Array(2).fill([down, { connectionId, stream: 'contacts' }]));
      expect(delivered()).toEqual(['1,2', '3,4', '5']);
      expect(await row()).toMatchObject({ state: 'idle', reason: null, attempts: 0 });
    });

    test('a heartbeat refused after its turn has ended is not handed to onError: run has resolved, and the app may have closed its pool', async () => {
      put('contacts', 1);
      await enable('contacts');
      const handing = pause(), beating = pause();
      const worker = running({ onChanges: handing.wait, query: async (text, params) => {
        if (!isHeartbeat(text)) return queryOf(world.sql)(text, params);
        await beating.wait();
        throw new Error('pool closed');
      } });
      await handing.reached;
      beat();
      await beating.reached;
      handing.go();
      await idle();
      await worker.stop();
      beating.go();
      await new Promise(resolve => { setImmediate(resolve); });
      expect(errors).toEqual([]);
    });

    test.each<[string, () => Promise<never>]>([
      ['fails', () => Promise.reject(new Error('connection lost'))],
      ['is never answered', () => new Promise<never>(() => undefined)],
    ])('where every heartbeat %s for as long as a claim lasts, the turn stops and delivers nothing, and that is no failure of the stream', async (_, answer) => {
      put('contacts', 1);
      await enable('contacts');
      const page = pause();
      world.crm.hold = page.wait;
      const first = tick({ query: (text, params) => (isHeartbeat(text) ? answer() : queryOf(world.sql)(text, params)) });
      await page.reached;
      world.crm.hold = undefined;
      for (let beats = 0; beats < 3; beats++) beat();
      // It lets go of the claim, which nobody took, and the next turn reads the page again.
      expect(await first).toEqual({ turns: 2 });
      page.go();
      expect([delivered(), cursors()]).toEqual([['1'], [null, null]]);
      expect(events).toMatchObject([{ type: 'sync.pass_completed' }]);
      expect(await row()).toMatchObject({ state: 'idle', reason: null, attempts: 0 });
      expect(errors.filter(([error]) => (error as Error).message !== 'connection lost')).toEqual([]);
    });

    test('a process that stood still for longer than its claim hands over nothing from before', async () => {
      put('contacts', 1);
      await enable('contacts');
      const page = pause();
      world.crm.hold = page.wait;
      const first = tick();
      await page.reached;
      // The page and the end of the pause arrive together, before any heartbeat.
      const clock = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + CLAIM_MS);
      try {
        page.go();
        expect(await first).toEqual({ turns: 2 });
      } finally { clock.mockRestore(); }
      expect([delivered(), cursors(), errors]).toEqual([['1'], [null, null], []]);
    });

    test('a claim left to run out, because the failure could not be written, is not kept alive', async () => {
      put('contacts', 1);
      await enable('contacts');
      await tick({ query: (text, params) => (['with moved as', 'set reason = '].some(part => text.includes(part)) ? Promise.reject(new Error('connection lost')) : queryOf(world.sql)(text, params)) });
      expect(errors).toHaveLength(2);
      expect(await row()).toMatchObject({ claimed_by: expect.any(String) as string });
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
