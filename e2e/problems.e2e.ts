import { afterEach, beforeEach, describe, expect, inject, test } from 'vitest';
import type { ConnectionCall, Owner } from '0-integrations/handler';
import { problemList, type ProblemEvent } from '0-integrations/problems';
import type { Query } from '0-integrations/postgres';
import { openSyncWorld } from './support/sync-world.js';

const url = inject('databaseUrl');

describe('what is broken right now, on a real Postgres', { timeout: 30_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  type Problems = ReturnType<typeof problemList>;
  let world: Awaited<ReturnType<typeof openSyncWorld>>, problems: Problems, told: ProblemEvent[], errors: unknown[], pending: Promise<void>[], listening: boolean;
  let connectionId: string, owner: Owner;
  const keep = (report: () => Promise<void>) => { if (listening) pending.push(report()); };
  // All that was reported is written.
  const settled = async () => { while (pending.length > 0) await Promise.all(pending.splice(0)); };
  const listOf = (query: Query) => problemList({ query, onEvent: event => { told.push(event); }, onError: error => { errors.push(error); } });
  beforeEach(async () => {
    [told, errors, pending, listening] = [[], [], [], true];
    world = await openSyncWorld(url, { onCall: call => { keep(() => problems.onCall(call)); }, onEvent: event => { keep(() => problems.onEvent(event)); } });
    problems = listOf(world.query);
    ({ connectionId, owner } = await world.connect());
  });
  afterEach(async () => { await settled(); await world.close(); expect(errors).toEqual([]); });

  const worker = () => world.worker({ onEvent: event => { keep(() => problems.onEvent(event)); } });
  const due = () => world.sql`update integrations.syncs set next_run_at = now()`;
  const run = async (times = 1) => { for (let n = 0; n < times; n++) { await due(); await worker().tick({ until: Date.now() + 10_000 }); } await settled(); };
  const api = async () => {
    const client = await world.app.open(world.entry, connectionId, owner);
    if (!client) throw new Error('no connection');
    return client;
  };
  const call = async (path = '/contacts') => { await (await api()).json(path).catch(() => undefined); await settled(); };
  const short = async () => (await problems.listAll()).map(({ cause, actor, streams, operations }) => [cause, actor, streams, operations]);
  const callOf = (of: Partial<ConnectionCall>): ConnectionCall => ({ provider: 'crm', operation: 'deals.list', connectionId, ...owner, purpose: 'call', actor: null, method: 'GET', kind: 'read', path: null, startedAt: 0, durationMs: 1,
    status: 200, errorCode: null, detail: null, requestId: null, requests: [], ...of });
  const heard = () => told.splice(0).map(({ type, cause }) => `${type} ${cause}`);
  const time = expect.any(String) as string;

  test('a sign-in that has ended is one problem for the customer, however many streams wait for it, and is over once they sign in again', async () => {
    const apiKey = crypto.randomUUID();
    ({ connectionId, owner } = await world.connect(apiKey));
    await worker().enable(connectionId, owner);
    await run();
    expect([await problems.listAll(), heard()]).toEqual([[], []]);

    await world.app.markNeedsReauth(connectionId, owner);
    await run();
    expect(await problems.listAll()).toEqual([{ connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', cause: 'reconnect_needed', actor: 'customer', streams: ['contacts', 'notes'],
      operations: [], detail: null, since: time, lastSeenAt: time, closedAt: null }]);
    expect(told).toEqual([{ type: 'problem.opened', connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', cause: 'reconnect_needed', actor: 'customer', streams: [], operations: [] }]);
    told.length = 0;

    expect((await world.connect(apiKey)).connectionId).toBe(connectionId);
    await settled();
    // The streams still wait, until their next turn.
    expect(await short()).toEqual([['reconnect_needed', 'customer', ['contacts', 'notes'], []]]);
    await run();
    expect([await problems.listAll(), heard()]).toEqual([[], ['problem.closed reconnect_needed']]);
    expect(await problems.listAll({ closedAfter: new Date(Date.now() - 60_000) })).toMatchObject([{ cause: 'reconnect_needed', closedAt: time }]);
    expect(await problems.listAll({ closedAfter: new Date(Date.now() + 60_000) })).toEqual([]);
  });

  test('a stream that keeps failing says why and for whom, and the list needs to be told of nothing', async () => {
    listening = false;
    await worker().enable(connectionId, owner, { streams: ['contacts'] });
    world.crm.refuse = () => 503;
    await run(4);
    expect(await problems.listAll()).toEqual([]);
    await run();
    expect([await short(), heard()]).toEqual([[['provider_unavailable', 'provider', ['contacts'], []]], ['problem.opened provider_unavailable']]);

    world.crm.refuse = undefined;
    await run();
    expect([await problems.listAll(), heard()]).toEqual([[], ['problem.closed provider_unavailable']]);
    await world.sql`update integrations.syncs set state = 'held', held_deletions = 30`;
    expect([await short(), heard()]).toEqual([[['deletions_held', 'app', ['contacts'], []]], ['problem.opened deletions_held']]);
    expect([await short(), heard()]).toEqual([[['deletions_held', 'app', ['contacts'], []]], []]);
  });

  test('access the customer has to give is one problem for the streams and the calls that lack it, and each that works again leaves it', async () => {
    await worker().enable(connectionId, owner, { streams: ['contacts'] });
    world.crm.refuse = () => 403;
    await call('/deals');
    expect([await short(), heard()]).toEqual([[['access_denied', 'customer', [], ['GET']]], ['problem.opened access_denied']]);
    await run(5);
    expect([await short(), heard()]).toEqual([[['access_denied', 'customer', ['contacts'], ['GET']]], []]);

    world.crm.refuse = undefined;
    await run();
    // The list works again, which says nothing of the other call.
    expect([await short(), heard()]).toEqual([[['access_denied', 'customer', [], ['GET']]], []]);
    await call('/deals');
    expect([await short(), heard()]).toEqual([[], ['problem.closed access_denied']]);
  });

  test('an outage is a problem from the fifth call in a row that meets it, and a call that works ends the count and the problem', async () => {
    const down = async (times: number) => { world.crm.refuse = () => 503; for (let n = 0; n < times; n++) await call(); world.crm.refuse = undefined; };
    await down(4);
    expect(await problems.listAll()).toEqual([]);
    await call();
    await down(4);
    expect(await problems.listAll()).toEqual([]);
    world.crm.refuse = () => 503;
    await call();
    expect([await short(), heard()]).toEqual([[['provider_unavailable', 'provider', [], ['GET']]], ['problem.opened provider_unavailable']]);
    // A refused argument or a record that is not there says nothing either way.
    world.crm.refuse = () => 422;
    await call();
    expect(await problems.listAll()).toHaveLength(1);
    world.crm.refuse = undefined;
    await call('/notes');
    expect([await problems.listAll(), heard()]).toEqual([[], ['problem.closed provider_unavailable']]);
    expect(await world.sql`select count(*)::integer as rows from integrations.problems`).toEqual([{ rows: 1 }]);
  });

  test('a call that works ends a problem that another process has found', async () => {
    const other = listOf(world.query), worked = callOf({ operation: 'contacts.create' }), failed = callOf({ operation: 'contacts.create', status: 403, errorCode: 'rejected', detail: 'MISSING_SCOPES' });
    await other.onCall(failed);
    expect(await problems.listAll()).toMatchObject([{ cause: 'access_denied', operations: ['contacts.create'], detail: 'MISSING_SCOPES' }]);
    await problems.onCall({ ...worked, operation: 'contacts.list' });
    expect(await problems.listAll()).toHaveLength(1);
    await problems.onCall(worked);
    expect([await problems.listAll(), heard()]).toEqual([[], ['problem.opened access_denied', 'problem.closed access_denied']]);
    // What the library asks for itself to sign in, and a call for no connection yet, are no calls of the app.
    await problems.onCall({ ...failed, purpose: 'sign_in' });
    await problems.onCall({ ...failed, connectionId: null });
    expect(await problems.listAll()).toEqual([]);
  });

  test('a problem opens once and is over once, also where many processes report it at the same time', async () => {
    const many = Array.from({ length: 8 }, () => listOf(world.query));
    await world.app.markNeedsReauth(connectionId, owner);
    await settled();
    expect(heard()).toEqual(['problem.opened reconnect_needed']);
    await world.sql`update integrations.connections set status = 'active'`;
    await Promise.all(many.map(list => list.listAll()));
    expect(heard()).toEqual(['problem.closed reconnect_needed']);
    await world.sql`update integrations.connections set status = 'needs_reauth'`;
    await Promise.all(many.map(list => list.listAll()));
    expect(heard()).toEqual(['problem.opened reconnect_needed']);
    const report = callOf({ status: 503, errorCode: 'unavailable' });
    await Promise.all(many.map(list => list.onCall(report)));
    expect(heard()).toEqual(['problem.opened provider_unavailable']);
    await Promise.all(many.map(list => list.onCall(callOf({}))));
    expect(heard()).toEqual(['problem.closed provider_unavailable']);
  });

  test('a connection that is removed takes its problems with it, and one can be taken off by hand', async () => {
    world.crm.refuse = () => 403;
    await call();
    await world.app.markNeedsReauth(connectionId, owner);
    await settled();
    expect(await short()).toEqual([['access_denied', 'customer', [], ['GET']], ['reconnect_needed', 'customer', [], []]]);
    const close = (cause: 'access_denied' | 'reconnect_needed', who = owner) => problems.close(connectionId, who, cause);
    expect([await close('access_denied', { ...owner, ownerId: 'another-owner' }), await close('access_denied', { ...owner, tenantId: 'another-tenant' }), await close('access_denied'), await close('access_denied')]).toEqual([false, false, true, false]);
    // One that is still there opens again.
    expect(await close('reconnect_needed')).toBe(true);
    expect(await short()).toEqual([['reconnect_needed', 'customer', [], []]]);
    told.length = 0;
    await world.app.disconnect(connectionId, owner);
    await settled();
    expect([await problems.listAll(), heard()]).toEqual([[], ['problem.closed reconnect_needed']]);
  });

  test('a removed connection\'s streams are no problem, before the worker has erased them and whether or not anybody had seen one', async () => {
    listening = false;
    await worker().enable(connectionId, owner, { streams: ['contacts'] });
    world.crm.refuse = () => 403;
    await run(5);
    await world.sql`delete from integrations.connections where id = ${connectionId}`;
    for (let n = 0; n < 3; n++) expect(await problems.listAll()).toEqual([]);
    expect(heard()).toEqual([]);
    await run();
    expect([await problems.listAll(), heard(), await world.sql`select from integrations.syncs`]).toEqual([[], [], []]);
  });

  test('a sync that is only ever told to slow down is a problem, and no longer once it gets through', async () => {
    await worker().enable(connectionId, owner, { streams: ['contacts'] });
    world.crm.refuse = () => 429;
    await run(4);
    expect(await problems.list(owner)).toEqual([]);
    await run();
    expect([await short(), heard()]).toEqual([[['rate_limited', 'provider', [], ['contacts.list']]], ['problem.opened rate_limited']]);
    world.crm.refuse = undefined;
    await run();
    expect([await short(), heard()]).toEqual([[], ['problem.closed rate_limited']]);
  });

  test('a held deletion is over with the pass that deletes, without anybody asking for the list', async () => {
    for (let id = 1; id <= 30; id++) world.crm.put('contacts', { id });
    await worker().enable(connectionId, owner, { streams: ['contacts'] });
    await run();
    world.crm.clear();
    world.crm.put('contacts', { id: 1 });
    await world.sql`update integrations.syncs set last_full_at = null`;
    await run();
    expect(heard()).toEqual(['problem.opened deletions_held']);
    expect(await worker().confirmDeletions(connectionId, owner, 'contacts', 29)).toBe(true);
    await run();
    expect(heard()).toEqual(['problem.closed deletions_held']);
  });

  test('a new sign-in ends what calls were refused, and leaves the streams to their next turn', async () => {
    const apiKey = crypto.randomUUID();
    ({ connectionId, owner } = await world.connect(apiKey));
    await worker().enable(connectionId, owner, { streams: ['contacts'] });
    world.crm.refuse = () => 403;
    await call('/deals');
    await run(5);
    expect(await short()).toEqual([['access_denied', 'customer', ['contacts'], ['GET']]]);
    world.crm.refuse = undefined;
    await world.connect(apiKey);
    await settled();
    expect(await short()).toEqual([['access_denied', 'customer', ['contacts'], []]]);
    await run();
    expect([await short(), heard()]).toEqual([[], ['problem.opened access_denied', 'problem.closed access_denied']]);
  });

  test('a customer, or one connection, sees its own', async () => {
    const theirs = await world.connect(crypto.randomUUID(), { tenantId: 'another-tenant', ownerId: 'another-owner' });
    for (const each of [{ connectionId, owner }, theirs]) await world.app.markNeedsReauth(each.connectionId, each.owner);
    await settled();
    const ids = async (found: ReturnType<Problems['list']>) => (await found).map(problem => problem.connectionId);
    expect(await ids(problems.listAll())).toEqual([connectionId, theirs.connectionId]);
    expect([await ids(problems.list(owner)), await ids(problems.list(theirs.owner)), await ids(problems.list(owner, { connectionId: theirs.connectionId })), await ids(problems.list({ ...owner, ownerId: 'another-owner' })),
      await ids(problems.listAll({ tenantId: 'another-tenant' })), await ids(problems.listAll({ connectionId }))]).toEqual([[connectionId], [theirs.connectionId], [], [], [theirs.connectionId], [connectionId]]);
    // An id that got lost on the way never reads as everyone's.
    for (const lost of [{}, { tenantId: owner.tenantId }, { ownerId: owner.ownerId }, { tenantId: '', ownerId: '' }]) await expect(problems.list(lost as Owner)).rejects.toThrow(new TypeError('owner_invalid'));
    for (const tenantId of [undefined, '', null]) await expect(problems.listAll({ tenantId } as { tenantId: string })).rejects.toThrow(new TypeError('tenant_invalid'));
  });

  test('a stream that is refused has what the provider said, and is off the list once it is switched off', async () => {
    await worker().enable(connectionId, owner, { streams: ['contacts'] });
    world.crm.refuse = () => 403;
    await run(4);
    await problems.onCall(callOf({ purpose: 'sync', operation: 'contacts.list', status: 403, errorCode: 'rejected', detail: 'MISSING_SCOPES' }));
    await run();
    expect(await problems.list(owner)).toMatchObject([{ cause: 'access_denied', streams: ['contacts'], operations: [], detail: 'MISSING_SCOPES' }]);
    await worker().disable(connectionId, owner, ['contacts']);
    expect(await problems.list(owner)).toEqual([]);
  });

  test('a long outage does not write the same thing for every call', async () => {
    const down = callOf({ status: 503, errorCode: 'unavailable' }), written = async () => (await world.sql<{ times: number }[]>`select times from integrations.problems where closed_at is null`).map(({ times }) => times);
    for (let n = 0; n < 50; n++) await problems.onCall(down);
    expect(await written()).toEqual([5]);
    await problems.onCall({ ...down, operation: 'deals.get' });
    expect([await written(), (await problems.list(owner))[0]?.operations]).toEqual([[6], ['deals.list', 'deals.get']]);
    await problems.onCall(callOf({}));
    await problems.onCall(down);
    expect([await written(), await problems.list(owner)]).toEqual([[1], []]);
  });

  test('a failure that comes after another process closed the problem opens it again', async () => {
    const other = listOf(world.query), refused = callOf({ status: 403, errorCode: 'rejected' });
    await problems.onCall(refused);
    await other.onCall(callOf({}));
    expect(await problems.list(owner)).toEqual([]);
    await problems.onCall(refused);
    expect(await problems.list(owner)).toMatchObject([{ cause: 'access_denied', operations: ['deals.list'] }]);
  });

  test('a problem found while another connection\'s call has the open ones read is ended by the next call that works', async () => {
    let answer: () => void = () => undefined;
    const held = new Promise<void>(resolve => { answer = resolve; });
    const slow = listOf(async (text, params) => { const rows = await world.query(text, params); if (text.startsWith('select connection_id')) await held; return rows; });
    const elsewhere = slow.onCall(callOf({ connectionId: (await world.connect()).connectionId }));
    await slow.onCall(callOf({ status: 403, errorCode: 'rejected' }));
    answer();
    await elsewhere;
    expect(await problems.list(owner)).toHaveLength(1);
    await slow.onCall(callOf({}));
    expect(await problems.list(owner)).toEqual([]);
  });

  test('the fifth failure and a call that works, at the same moment, never leave a problem that nothing ends', async () => {
    const down = callOf({ status: 503, errorCode: 'unavailable' });
    for (let round = 0; round < 16; round++) {
      const other = listOf(world.query);
      await world.sql`truncate integrations.problems`;
      told.length = 0;
      for (let n = 0; n < 4; n++) await problems.onCall(down);
      // Both wait for the row, and go on in the order they came.
      const holding = await world.sql.reserve();
      await holding`begin`;
      await holding`select from integrations.problems for update`;
      const waiting = (count: number) => expect.poll(async () => (await world.sql`select from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`).length).toBe(count);
      const [first, second] = round % 2 === 0 ? [() => problems.onCall(down), () => other.onCall(callOf({}))] : [() => other.onCall(callOf({})), () => problems.onCall(down)];
      const both = [first()];
      await waiting(1);
      both.push(second());
      await waiting(2);
      await holding`commit`;
      holding.release();
      await Promise.all(both);
      const [open] = await world.sql<{ opened: boolean; times: number }[]>`select opened_at is not null as opened, times from integrations.problems where closed_at is null`;
      expect([undefined, { opened: false, times: 1 }]).toContainEqual(open);
      // Two processes tell it, in no order.
      expect(heard().sort()).toEqual(open ? [] : ['problem.closed provider_unavailable', 'problem.opened provider_unavailable']);
    }
  });

  test('a connection that went while nobody was told takes the problems of its calls with it', async () => {
    await problems.onCall(callOf({ status: 403, errorCode: 'rejected' }));
    expect(await problems.listAll()).toHaveLength(1);
    await world.sql`delete from integrations.connections where id = ${connectionId}`;
    expect([await problems.listAll(), heard()]).toEqual([[], ['problem.opened access_denied', 'problem.closed access_denied']]);
  });

  test('connections of a store elsewhere keep their problems until they are told of as removed', async () => {
    const elsewhere = problemList({ query: world.query, connectionsElsewhere: true, onEvent: event => { told.push(event); }, onError: error => { errors.push(error); } }), at = { connectionId: 'elsewhere' };
    await elsewhere.onCall(callOf({ ...at, status: 403, errorCode: 'rejected' }));
    await world.sql`insert into integrations.syncs (connection_id, stream, tenant_id, owner_id, provider, every_seconds, full_every_seconds, state, reason)
      values ('elsewhere', 'contacts', ${owner.tenantId}, ${owner.ownerId}, 'crm', 300, 3600, 'blocked', 'reconnect_needed')`;
    await elsewhere.onCall(callOf({ ...at, operation: 'deals.get', status: 403, errorCode: 'rejected' }));
    await elsewhere.onEvent({ type: 'connection.disconnected', provider: 'crm', ...at, ...owner, actor: null, deauthorized: false });
    for (let n = 0; n < 2; n++) expect((await elsewhere.list(owner)).map(({ cause, streams }) => [cause, streams])).toEqual([['reconnect_needed', ['contacts']]]);
    await world.sql`update integrations.syncs set reason = 'access_denied'`;
    await elsewhere.onEvent({ type: 'connection.disconnected', provider: 'crm', ...at, ...owner, actor: null, deauthorized: false });
    expect((await elsewhere.list(owner)).map(({ cause, streams, operations }) => [cause, streams, operations])).toEqual([['access_denied', ['contacts'], []]]);
    // As the worker does at the stream's next turn.
    await world.sql`delete from integrations.syncs`;
    expect(await elsewhere.list(owner)).toEqual([]);
    expect(heard()).toEqual(['problem.opened access_denied', 'problem.opened reconnect_needed', 'problem.closed access_denied', 'problem.opened access_denied', 'problem.closed reconnect_needed', 'problem.closed access_denied']);
  });

  test('a database that fails is told of, and never throws into the call or the worker', async () => {
    const lost = new Error('connection lost'), failing: unknown[] = [], broken = problemList({ query: () => Promise.reject(lost), onError: error => { failing.push(error); } });
    await broken.onEvent({ type: 'connection.needs_reauth', provider: 'crm', connectionId, ...owner, reason: 'rejected' });
    await broken.onCall(callOf({}));
    expect(failing).toEqual([lost, lost]);
    await expect(broken.listAll()).rejects.toBe(lost);
  });
});
