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
  const short = async () => (await problems.list()).map(({ cause, actor, streams, operations }) => [cause, actor, streams, operations]);
  const heard = () => told.splice(0).map(({ type, cause }) => `${type} ${cause}`);
  const time = expect.any(String) as string;

  test('a sign-in that has ended is one problem for the customer, however many streams wait for it, and is over once they sign in again', async () => {
    const apiKey = crypto.randomUUID();
    ({ connectionId, owner } = await world.connect(apiKey));
    await worker().enable(connectionId, owner);
    await run();
    expect([await problems.list(), heard()]).toEqual([[], []]);

    await world.app.markNeedsReauth(connectionId, owner);
    await run();
    expect(await problems.list()).toEqual([{ connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', cause: 'reconnect_needed', actor: 'customer', streams: ['contacts', 'notes'],
      operations: [], detail: null, since: time, lastSeenAt: time, closedAt: null }]);
    expect(told).toEqual([{ type: 'problem.opened', connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', cause: 'reconnect_needed', actor: 'customer', streams: [], operations: [] }]);
    told.length = 0;

    expect((await world.connect(apiKey)).connectionId).toBe(connectionId);
    await settled();
    // The streams still wait, until their next turn.
    expect(await short()).toEqual([['reconnect_needed', 'customer', ['contacts', 'notes'], []]]);
    await run();
    expect([await problems.list(), heard()]).toEqual([[], ['problem.closed reconnect_needed']]);
    expect(await problems.list({ closedAfter: new Date(Date.now() - 60_000) })).toMatchObject([{ cause: 'reconnect_needed', closedAt: time }]);
    expect(await problems.list({ closedAfter: new Date(Date.now() + 60_000) })).toEqual([]);
  });

  test('a stream that keeps failing says why and for whom, and the list needs to be told of nothing', async () => {
    listening = false;
    await worker().enable(connectionId, owner, { streams: ['contacts'] });
    world.crm.refuse = () => 503;
    await run(4);
    expect(await problems.list()).toEqual([]);
    await run();
    expect([await short(), heard()]).toEqual([[['provider_unavailable', 'provider', ['contacts'], []]], ['problem.opened provider_unavailable']]);

    world.crm.refuse = undefined;
    await run();
    expect([await problems.list(), heard()]).toEqual([[], ['problem.closed provider_unavailable']]);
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
    expect([await short(), heard()]).toEqual([[['access_denied', 'customer', ['contacts'], ['GET', 'contacts.list']]], []]);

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
    expect(await problems.list()).toEqual([]);
    await call();
    await down(4);
    expect(await problems.list()).toEqual([]);
    world.crm.refuse = () => 503;
    await call();
    expect([await short(), heard()]).toEqual([[['provider_unavailable', 'provider', [], ['GET']]], ['problem.opened provider_unavailable']]);
    // A refused argument or a record that is not there says nothing either way.
    world.crm.refuse = () => 422;
    await call();
    expect(await problems.list()).toHaveLength(1);
    world.crm.refuse = undefined;
    await call('/notes');
    expect([await problems.list(), heard()]).toEqual([[], ['problem.closed provider_unavailable']]);
    expect(await world.sql`select count(*)::integer as rows from integrations.problems`).toEqual([{ rows: 1 }]);
  });

  test('a call that works ends a problem that another process has found', async () => {
    const other = listOf(world.query), report = { provider: 'crm', operation: 'contacts.create', connectionId, ...owner, purpose: 'call', method: 'POST', path: '/contacts', startedAt: 0, durationMs: 1, requestId: null, requests: [] } as const;
    const failed: ConnectionCall = { ...report, status: 403, errorCode: 'rejected', detail: 'MISSING_SCOPES' }, worked: ConnectionCall = { ...report, status: 200, errorCode: null, detail: null };
    await other.onCall(failed);
    expect(await problems.list()).toMatchObject([{ cause: 'access_denied', operations: ['contacts.create'], detail: 'MISSING_SCOPES' }]);
    await problems.onCall({ ...worked, operation: 'contacts.list' });
    expect(await problems.list()).toHaveLength(1);
    await problems.onCall(worked);
    expect([await problems.list(), heard()]).toEqual([[], ['problem.opened access_denied', 'problem.closed access_denied']]);
    // What the library asks for itself to sign in, and a call for no connection yet, are no calls of the app.
    await problems.onCall({ ...failed, purpose: 'sign_in' });
    await problems.onCall({ ...failed, connectionId: null });
    expect(await problems.list()).toEqual([]);
  });

  test('a problem opens once and is over once, also where many processes report it at the same time', async () => {
    const many = Array.from({ length: 8 }, () => listOf(world.query));
    await world.app.markNeedsReauth(connectionId, owner);
    await settled();
    expect(heard()).toEqual(['problem.opened reconnect_needed']);
    await world.sql`update integrations.connections set status = 'active'`;
    await Promise.all(many.map(list => list.list()));
    expect(heard()).toEqual(['problem.closed reconnect_needed']);
    await world.sql`update integrations.connections set status = 'needs_reauth'`;
    await Promise.all(many.map(list => list.list()));
    expect(heard()).toEqual(['problem.opened reconnect_needed']);
    const report = { provider: 'crm', operation: 'deals.list', connectionId, ...owner, purpose: 'call', method: 'GET', path: null, startedAt: 0, durationMs: 1, requestId: null, requests: [], status: 503, errorCode: 'unavailable', detail: null } as const;
    await Promise.all(many.map(list => list.onCall(report)));
    expect(heard()).toEqual(['problem.opened provider_unavailable']);
    await Promise.all(many.map(list => list.onCall({ ...report, status: 200, errorCode: null })));
    expect(heard()).toEqual(['problem.closed provider_unavailable']);
  });

  test('a connection that is removed takes its problems with it, and one can be taken off by hand', async () => {
    world.crm.refuse = () => 403;
    await call();
    await world.app.markNeedsReauth(connectionId, owner);
    await settled();
    expect(await short()).toEqual([['access_denied', 'customer', [], ['GET']], ['reconnect_needed', 'customer', [], []]]);
    expect([await problems.close(connectionId, 'access_denied'), await problems.close(connectionId, 'access_denied')]).toEqual([true, false]);
    // One that is still there opens again.
    expect(await problems.close(connectionId, 'reconnect_needed')).toBe(true);
    expect(await short()).toEqual([['reconnect_needed', 'customer', [], []]]);
    told.length = 0;
    await world.app.disconnect(connectionId, owner);
    await settled();
    expect([await problems.list(), heard()]).toEqual([[], ['problem.closed reconnect_needed']]);
  });

  test('a customer, or one connection, sees its own', async () => {
    const theirs = await world.connect(crypto.randomUUID(), { tenantId: 'another-tenant', ownerId: 'another-owner' });
    for (const each of [{ connectionId, owner }, theirs]) await world.app.markNeedsReauth(each.connectionId, each.owner);
    await settled();
    const ids = async (...given: Parameters<Problems['list']>) => (await problems.list(...given)).map(problem => problem.connectionId);
    expect(await ids()).toEqual([connectionId, theirs.connectionId]);
    expect([await ids({ tenantId: 'another-tenant' }), await ids({ ownerId: owner.ownerId }), await ids({ connectionId }), await ids({ tenantId: owner.tenantId, ownerId: 'another-owner' })])
      .toEqual([[theirs.connectionId], [connectionId], [connectionId], []]);
  });

  test('a database that fails is told of, and never throws into the call or the worker', async () => {
    const lost = new Error('connection lost'), failing: unknown[] = [], broken = problemList({ query: () => Promise.reject(lost), onError: error => { failing.push(error); } });
    await broken.onEvent({ type: 'connection.needs_reauth', provider: 'crm', connectionId, ...owner, reason: 'rejected' });
    await broken.onCall({ provider: 'crm', operation: 'x', connectionId, ...owner, purpose: 'call', method: 'GET', path: null, startedAt: 0, durationMs: 1, requestId: null, requests: [], status: 200, errorCode: null, detail: null });
    expect(failing).toEqual([lost, lost]);
    await expect(broken.list()).rejects.toBe(lost);
  });
});
