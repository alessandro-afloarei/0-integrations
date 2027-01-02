import { createHmac } from 'node:crypto';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, test } from 'vitest';
import { eventOutbox, type OutgoingEvent, type Receiver } from '0-integrations/events';
import { verifyWebhook } from '0-integrations/webhooks';
import { queryOf, testDatabase } from './support/database.js';
import { openSyncWorld, pause } from './support/sync-world.js';

const url = inject('databaseUrl');
const secretOf = (text: string) => `whsec_${Buffer.from(text).toString('base64')}`;
const OPS = 'https://ops.app.test/events', CRM = 'https://crm.app.test/hooks';
const SECRETS = { [OPS]: secretOf('the secret of the ops receiver'), [CRM]: secretOf('the secret of the crm receiver') };
const completed: OutgoingEvent = { type: 'sync.pass_completed', connectionId: 'c1', tenantId: 't1', ownerId: 'o1', provider: 'crm', stream: 'contacts', pass: 'full', changed: 3, deleted: 0 };
const held: OutgoingEvent = { type: 'sync.deletions_held', connectionId: 'c1', tenantId: 't1', ownerId: 'o1', provider: 'crm', stream: 'contacts', count: 30 };

describe('the events sent out, on a real Postgres', { timeout: 30_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  let own: Awaited<ReturnType<typeof testDatabase>>, sql: postgres.Sql;
  beforeAll(async () => { own = await testDatabase(url); sql = postgres(own.url, { max: 6 }); }, 30_000);
  afterAll(async () => { await sql.end(); await own.drop(); });
  beforeEach(() => sql`truncate integrations.outbox`);

  type Call = { url: string; id: string; headers: Headers; body: string };
  // What a request of the outbox is: to an address given as text, with a body of text.
  const callOf = (input: Parameters<typeof fetch>[0], init?: RequestInit): Call => {
    const headers = new Headers(init?.headers);
    return { url: typeof input === 'string' ? input : '', id: headers.get('webhook-id') ?? '', headers, body: typeof init?.body === 'string' ? init.body : '' };
  };
  // The receivers: each answers with its status, or throws what it is given, and keeps what it was sent.
  const world = (answers: Record<string, number | Error | (() => Promise<Response>)> = {}) => {
    const calls: Call[] = [], errors: unknown[][] = [];
    const fetch: typeof globalThis.fetch = async (input, init) => {
      const call = callOf(input, init);
      calls.push(call);
      const answer = answers[call.url] ?? 200;
      if (answer instanceof Error) throw answer;
      return typeof answer === 'number' ? new Response(null, { status: answer }) : answer();
    };
    const outbox = (receivers: readonly Receiver[] = [{ url: OPS, secret: SECRETS[OPS] }], config: { timeoutMs?: number; pollMs?: number } = {}) =>
      eventOutbox({ query: queryOf(sql), receivers, fetch, onError: (...given) => { errors.push(given); }, ...config });
    return { calls, errors, answers, outbox };
  };
  const rows = () => sql<{ id: string; receiver: string; type: string; attempts: number; error: string | null; wait: number; failed: boolean; claimed: boolean }[]>`
    select id, receiver, type, attempts, last_error as error, round(extract(epoch from next_try_at - now()))::integer as wait, failed_at is not null as failed,
      claimed_until is not null as claimed from integrations.outbox order by created_at, receiver`;
  const drain = (outbox: ReturnType<ReturnType<typeof world>['outbox']>) => outbox.tick({ until: Date.now() + 20_000 });
  const due = () => sql`update integrations.outbox set next_try_at = now() where failed_at is null`;

  test('an event is kept for each receiver that wants its type, and sent as a Standard Webhook that the library\'s own check and one made by hand accept', async () => {
    const { calls, errors, outbox } = world();
    const events = outbox([{ url: OPS, secret: SECRETS[OPS] }, { url: CRM, secret: SECRETS[CRM], types: ['sync.deletions_held'] }]);
    await events.add(completed);
    await events.add(held);
    expect((await rows()).map(({ receiver, type, attempts, failed }) => [receiver, type, attempts, failed]))
      .toEqual([[OPS, 'sync.pass_completed', 0, false], [CRM, 'sync.deletions_held', 0, false], [OPS, 'sync.deletions_held', 0, false]]);
    // A tick whose time is up sends nothing.
    expect(await events.tick({ until: Date.now() - 1 })).toEqual({ deliveries: 0 });
    const before = Date.now();
    expect(await drain(events)).toEqual({ deliveries: 3 });
    expect(await rows()).toEqual([]);
    expect(calls.map(call => [call.url, (JSON.parse(call.body) as { type: string }).type]).sort()).toEqual([[CRM, 'sync.deletions_held'], [OPS, 'sync.deletions_held'], [OPS, 'sync.pass_completed']]);
    const [first] = calls.filter(call => call.body.includes('pass_completed'));
    if (!first) throw new Error('nothing was sent');
    const sent = JSON.parse(first.body) as { type: string; timestamp: string; data: unknown };
    expect(sent).toEqual({ type: 'sync.pass_completed', timestamp: expect.any(String) as string, data: completed });
    expect(Math.abs(Date.parse(sent.timestamp) - before)).toBeLessThan(10_000);
    expect(first.headers.get('content-type')).toBe('application/json');
    // The same event has one id at every receiver.
    const [atOps, atCrm] = [OPS, CRM].map(to => calls.find(call => call.url === to && call.body.includes('deletions_held'))?.id);
    expect(atOps).toMatch(/^[0-9a-f-]{36}$/u);
    expect(atCrm).toBe(atOps);
    expect(first.id).not.toBe(atOps);
    for (const call of calls) {
      const request = { method: 'POST', url: call.url, headers: call.headers, rawBody: new TextEncoder().encode(call.body) }, secret = SECRETS[call.url as keyof typeof SECRETS];
      expect(verifyWebhook({ kind: 'standard' }, request, secret)).toBe(true);
      expect(verifyWebhook({ kind: 'standard' }, request, secretOf('another secret'))).toBe(false);
      // As the specification has it: the id, the time in seconds and the body, joined by dots, with the bytes of the secret, in base64 after `v1,`.
      const timestamp = call.headers.get('webhook-timestamp') ?? '';
      expect(Math.abs(Number(timestamp) * 1000 - before)).toBeLessThan(10_000);
      expect(call.headers.get('webhook-signature')).toBe(`v1,${createHmac('sha256', Buffer.from(secret.slice(6), 'base64')).update(`${call.id}.${timestamp}.${call.body}`).digest('base64')}`);
    }
    expect(errors).toEqual([]);
  });

  test('an event no receiver wants is not kept', async () => {
    const { outbox } = world();
    await outbox([{ url: OPS, secret: SECRETS[OPS], types: ['sync.failing'] }]).add(completed);
    await outbox([]).add(completed);
    expect(await rows()).toEqual([]);
  });

  test('a receiver that is down gets the event once it is back, with the same id, after waits that grow from 5 seconds to 4 hours', async () => {
    const { calls, errors, answers, outbox } = world({ [OPS]: 503 }), events = outbox();
    await events.add(completed);
    const waits: number[] = [];
    for (let attempt = 1; attempt <= 8; attempt++) {
      expect(await drain(events), String(attempt)).toEqual({ deliveries: 1 });
      const [row] = await rows();
      expect(row).toMatchObject({ attempts: attempt, error: 'status_503', failed: false, claimed: false });
      waits.push(row?.wait ?? 0);
      // Nothing is due before its time.
      expect(await drain(events)).toEqual({ deliveries: 0 });
      await due();
    }
    expect(waits).toEqual([5, 20, 80, 320, 1280, 5120, 14_400, 14_400]);
    answers[OPS] = 200;
    expect(await drain(events)).toEqual({ deliveries: 1 });
    expect(await rows()).toEqual([]);
    expect(new Set(calls.map(call => call.id)).size).toBe(1);
    expect(calls).toHaveLength(9);
    expect(errors).toEqual([]);
  });

  test.each([
    ['a receiver that cannot be reached', new TypeError('fetch failed'), 'unreachable'],
    ['a receiver that sends elsewhere', 302, 'status_302'],
    ['a receiver that refuses', 400, 'status_400'],
  ] as const)('%s is tried again', async (_name, answer, error) => {
    const { outbox } = world({ [OPS]: answer }), events = outbox();
    await events.add(completed);
    await drain(events);
    expect(await rows()).toMatchObject([{ attempts: 1, error, wait: 5 }]);
  });

  test('a receiver that does not answer in time is given up on for this try, and its redirect is not followed', async () => {
    const waiting = pause(), seen: RequestInit[] = [];
    const events = eventOutbox({ query: queryOf(sql), receivers: [{ url: OPS, secret: SECRETS[OPS] }], timeoutMs: 200, onError: () => undefined,
      fetch: (_input, init) => { seen.push(init ?? {}); return new Promise<Response>((_resolve, reject) => { init?.signal?.addEventListener('abort', () => { void waiting.wait(); reject(init.signal?.reason as Error); }); }); } });
    await events.add(completed);
    await drain(events);
    await waiting.reached;
    expect(seen).toMatchObject([{ method: 'POST', redirect: 'manual' }]);
    expect(await rows()).toMatchObject([{ attempts: 1, error: 'timeout', wait: 5 }]);
  });

  test('while a receiver fails, its other events wait with it for up to a minute at a time, and another receiver\'s go on', async () => {
    const { calls, outbox, answers } = world({ [OPS]: 500 });
    const events = outbox([{ url: OPS, secret: SECRETS[OPS] }, { url: CRM, secret: SECRETS[CRM] }]);
    for (const event of [completed, held, completed]) await events.add(event);
    // One try at the receiver that fails, and the three for the other.
    expect(await drain(events)).toEqual({ deliveries: 4 });
    expect(calls.filter(call => call.url === OPS)).toHaveLength(1);
    expect((await rows()).map(({ receiver, attempts, wait }) => [receiver, attempts, wait])).toEqual([[OPS, 1, 5], [OPS, 0, 5], [OPS, 0, 5]]);
    // After a longer wait of its own, the one that was tried holds the others for a minute, and none that waits longer already.
    await sql`update integrations.outbox set attempts = 4, next_try_at = now() where attempts = 1`;
    await sql`update integrations.outbox set next_try_at = now() + interval '2 hours' where id = (select id from integrations.outbox where attempts = 0 limit 1)`;
    expect(await drain(events)).toEqual({ deliveries: 1 });
    expect((await rows()).map(({ attempts, wait }) => [attempts, wait]).sort()).toEqual([[0, 60], [0, 7200], [5, 1280]]);
    // Back up, it gets each as it comes due.
    answers[OPS] = 200;
    await due();
    expect(await drain(events)).toEqual({ deliveries: 3 });
    expect(await rows()).toEqual([]);
  });

  test('an event is held no later than the end of its day, so that one behind a receiver that fails at every new event still gets its last try and is given up', async () => {
    const { errors, outbox } = world({ [OPS]: 500 }), events = outbox();
    await events.add(completed);
    const [{ id } = { id: '' }] = await rows();
    // Its day ends in three seconds, and a newer event fails first: the hold of five seconds ends with the day.
    await sql`update integrations.outbox set created_at = now() - interval '24 hours' + interval '3 seconds', next_try_at = now() + interval '1 second'`;
    await events.add(held);
    expect(await drain(events)).toEqual({ deliveries: 1 });
    expect((await rows()).map(({ attempts, wait }) => [attempts, wait])).toEqual([[0, 3], [1, 5]]);
    // Once its day is over, the next failure of a newer event does not move it: it is due, tried, and given up.
    await sql`update integrations.outbox set created_at = now() - interval '25 hours', next_try_at = now() + interval '1 second' where id = ${id}`;
    await sql`update integrations.outbox set next_try_at = now() where id <> ${id}`;
    expect(await drain(events)).toEqual({ deliveries: 1 });
    expect((await rows()).map(({ attempts, wait }) => [attempts, wait])).toEqual([[0, 1], [2, 20]]);
    await sql`update integrations.outbox set next_try_at = now() where id = ${id}`;
    expect(await drain(events)).toEqual({ deliveries: 1 });
    expect((await rows())[0]).toMatchObject({ attempts: 1, failed: true });
    expect(errors).toEqual([[new Error('event_undelivered: status_500'), { id, receiver: OPS, type: 'sync.pass_completed' }]]);
  });

  test('an event whose next try would come more than a day after it is given up: it stays, is told to onError once, and is not tried again', async () => {
    const { calls, errors, outbox } = world({ [OPS]: 500 }), events = outbox();
    await events.add(completed);
    await events.add(held);
    const [{ id } = { id: '' }] = await rows();
    // The first has had 23 hours and 59 minutes and seven tries, so its next wait of 4 hours ends past the day. The second, from now, goes on.
    await sql`update integrations.outbox set created_at = now() - interval '23 hours 59 minutes', attempts = 7 where id = ${id}`;
    expect(await drain(events)).toEqual({ deliveries: 1 });
    expect((await rows()).map(({ attempts, failed, error }) => [attempts, failed, error])).toEqual([[8, true, 'status_500'], [0, false, null]]);
    expect(errors).toEqual([[new Error('event_undelivered: status_500'), { id, receiver: OPS, type: 'sync.pass_completed' }]]);
    await sql`update integrations.outbox set next_try_at = now()`;
    expect(await drain(events)).toEqual({ deliveries: 1 });
    expect((await rows()).map(({ attempts, failed }) => [attempts, failed])).toEqual([[8, true], [1, false]]);
    expect(calls).toHaveLength(2);
    expect(errors).toHaveLength(1);
    // One that still fits in the day by a minute is not given up.
    await sql`update integrations.outbox set created_at = now() - interval '23 hours 54 minutes', attempts = 3, next_try_at = now() where failed_at is null`;
    await drain(events);
    expect((await rows())[1]).toMatchObject({ attempts: 4, failed: false, wait: 320 });
  });

  test('an event for a receiver that is no longer configured is given up at once, without a request', async () => {
    const { calls, errors, outbox } = world();
    await outbox().add(completed);
    const [{ id } = { id: '' }] = await rows();
    expect(await drain(outbox([{ url: CRM, secret: SECRETS[CRM] }]))).toEqual({ deliveries: 1 });
    expect(await rows()).toMatchObject([{ failed: true, error: 'receiver_unknown', attempts: 1 }]);
    expect([calls, errors]).toEqual([[], [[new Error('event_undelivered: receiver_unknown'), { id, receiver: OPS, type: 'sync.pass_completed' }]]]);
  });

  test('two processes never send one event at the same moment, and a process that died with it leaves it to the next once its claim has run out', async () => {
    const reached = pause();
    const { calls, outbox, answers } = world();
    answers[OPS] = async () => { await reached.wait(); return new Response(null, { status: 200 }); };
    const events = outbox();
    await events.add(completed);
    const first = drain(events);
    await reached.reached;
    expect(await rows()).toMatchObject([{ claimed: true, attempts: 0 }]);
    expect(await drain(outbox())).toEqual({ deliveries: 0 });
    // As after a crash: the claim runs out and nothing was written.
    await sql`update integrations.outbox set claimed_until = now() - interval '1 second'`;
    answers[OPS] = 200;
    expect(await drain(outbox())).toEqual({ deliveries: 1 });
    reached.go();
    // The first one's delete finds no row, which is no failure.
    expect(await first).toEqual({ deliveries: 1 });
    expect(calls).toHaveLength(2);
    expect(await rows()).toEqual([]);
  });

  test('a try that outlived its claim writes nothing over what the process that took the event after it has written', async () => {
    const reached = pause();
    const { errors, outbox, answers } = world();
    answers[OPS] = async () => { await reached.wait(); return new Response(null, { status: 500 }); };
    await outbox().add(completed);
    const stale = drain(outbox());
    await reached.reached;
    await outbox().add(held);
    // Its claim runs out while its request is under way. Another process takes the event, fails too, and gives it up: its day is over.
    await sql`update integrations.outbox set claimed_until = now() - interval '1 second', created_at = now() - interval '24 hours' where type = 'sync.pass_completed'`;
    answers[OPS] = 503;
    expect(await drain(outbox())).toEqual({ deliveries: 1 });
    // The receiver's other event comes due in a second, which a failure written now would put off to five.
    await sql`update integrations.outbox set next_try_at = now() + interval '1 second' where type = 'sync.deletions_held'`;
    const after = (await rows()).map(({ wait, ...row }) => ({ ...row, soon: wait <= 1 }));
    expect(after).toMatchObject([{ attempts: 1, failed: true, error: 'status_503' }, { attempts: 0, failed: false, soon: true }]);
    reached.go();
    expect(await stale).toEqual({ deliveries: 1 });
    expect((await rows()).map(({ wait, ...row }) => ({ ...row, soon: wait <= 1 }))).toEqual(after);
    expect(errors).toHaveLength(1);
  });

  test('a failure holds the receiver\'s other events without waiting for one that another process is writing to', async () => {
    const { outbox } = world({ [OPS]: 500 }), events = outbox(), locked = pause(), release = pause();
    await events.add(completed);
    await events.add(held);
    const [first, second] = await rows();
    // The second is due in a moment, so the first one's failure would hold it. Another process is in the middle of writing to it.
    await sql`update integrations.outbox set next_try_at = now() + interval '3 seconds' where id = ${second?.id ?? ''}`;
    const other = sql.begin(async tx => {
      await tx`select 1 from integrations.outbox where id = ${second?.id ?? ''} for update`;
      locked.go();
      await release.wait();
    });
    await locked.wait();
    const draining = drain(events);
    const drained = await Promise.race([draining, new Promise<string>(resolve => { setTimeout(() => { resolve('waited for the other process'); }, 2000); })]);
    release.go();
    await Promise.all([other, draining]);
    expect(drained).toEqual({ deliveries: 1 });
    expect((await rows()).map(({ id, attempts }) => [id, attempts])).toEqual([[first?.id, 1], [second?.id, 0]]);
  });

  test('run sends what comes until it is stopped, lets the request under way end, and reports a database that fails without stopping', async () => {
    const reached = pause();
    const { calls, errors, outbox, answers } = world();
    const events = outbox(undefined, { pollMs: 20 }), stop = new AbortController(), running = events.run(stop.signal);
    await events.add(completed);
    await expect.poll(() => calls.length, { timeout: 10_000 }).toBe(1);
    await expect.poll(async () => (await rows()).length).toBe(0);
    answers[OPS] = async () => { await reached.wait(); return new Response(null, { status: 200 }); };
    await events.add(held);
    await reached.reached;
    stop.abort();
    let ended = false;
    void running.then(() => { ended = true; });
    await new Promise(resolve => { setTimeout(resolve, 100); });
    expect(ended).toBe(false);
    reached.go();
    await running;
    expect([await rows(), calls.length, errors]).toEqual([[], 2, []]);

    const lost = new Error('connection lost'), failing: unknown[] = [], again = new AbortController();
    const broken = eventOutbox({ query: () => Promise.reject(lost), receivers: [{ url: OPS, secret: SECRETS[OPS] }], pollMs: 20, onError: error => { failing.push(error); if (failing.length === 3) again.abort(); } });
    await broken.add(completed);
    await broken.run(again.signal);
    expect(failing).toEqual([lost, lost, lost]);
    await expect(broken.tick({ until: Date.now() + 1000 })).rejects.toBe(lost);
    await expect(broken.tick({ until: Number.NaN })).rejects.toThrow(new TypeError('until_invalid'));
  });

  test('given to the sync worker as onEvent, it sends what the worker reports', async () => {
    const sync = await openSyncWorld(url);
    try {
      const calls: Call[] = [], errors: unknown[][] = [];
      const events = eventOutbox({ query: sync.query, receivers: [{ url: OPS, secret: SECRETS[OPS] }], onError: (...given) => { errors.push(given); },
        fetch: (input, init) => { calls.push(callOf(input, init)); return Promise.resolve(new Response(null, { status: 204 })); } });
      const worker = sync.worker({ onEvent: events.add }), { connectionId, owner } = await sync.connect();
      sync.crm.put('contacts', { id: 1 });
      await worker.enable(connectionId, owner, { streams: ['contacts'] });
      await worker.tick({ until: Date.now() + 20_000 });
      await expect.poll(async () => (await sync.sql`select 1 from integrations.outbox`).length, { timeout: 10_000 }).toBe(1);
      expect(await events.tick({ until: Date.now() + 20_000 })).toEqual({ deliveries: 1 });
      expect(calls.map(call => JSON.parse(call.body) as unknown)).toEqual([{ type: 'sync.pass_completed', timestamp: expect.any(String) as string,
        data: { type: 'sync.pass_completed', connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', stream: 'contacts', pass: 'full', changed: 1, deleted: 0 } }]);
      expect(errors).toEqual([]);
    } finally {
      await sync.close();
    }
  });
});
