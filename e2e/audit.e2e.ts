import { afterEach, beforeEach, describe, expect, inject, test, vi } from 'vitest';
import { auditTrail, type AuditEntry } from '0-integrations/audit';
import type { ConnectionCall, Owner } from '0-integrations/handler';
import { openSyncWorld } from './support/sync-world.js';

const url = inject('databaseUrl');

describe('who did what, on a real Postgres', { timeout: 30_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  let world: Awaited<ReturnType<typeof openSyncWorld>>, trail: ReturnType<typeof auditTrail>, errors: unknown[][], pending: Promise<void>[];
  let connectionId: string, owner: Owner;
  const settled = async () => { await Promise.all(pending.splice(0)); await trail.flush(); };
  const trailOf = (config: Partial<Parameters<typeof auditTrail>[0]> = {}) => auditTrail({ query: world.query, onError: (...given) => { errors.push(given); }, ...config });
  beforeEach(async () => {
    [errors, pending] = [[], []];
    world = await openSyncWorld(url, { onCall: call => { pending.push(trail.onCall(call)); }, onEvent: event => { pending.push(trail.onEvent(event)); } });
    trail = trailOf();
    ({ connectionId, owner } = await world.connect());
  });
  afterEach(async () => { await world.close(); });

  const callOf = (of: Partial<ConnectionCall>): ConnectionCall => ({ provider: 'crm', operation: 'deals.list', connectionId, ...owner, purpose: 'call', actor: null, method: 'GET', kind: 'read', path: null,
    startedAt: Date.now(), durationMs: 1, status: 200, errorCode: null, detail: null, requestId: null, requests: [{ method: 'GET', host: 'api.crm.test', startedAt: 0, durationMs: 1, status: 200 }], ...of });
  const short = (entries: readonly AuditEntry[]) => entries.map(({ actor, purpose, action, operation, times, error }) => [actor, purpose, action, operation, times, error]).reverse();

  test('a reviewer is shown who connected an account, who read and changed it, what the sync read, and who removed it', async () => {
    for (let id = 1; id <= 3; id++) world.crm.put('contacts', { id, name: 'Ana Lima', salary: 90_000 });
    const assistant = await world.app.open(world.entry, connectionId, owner, { actor: 'assistant:claude' }), job = await world.app.open(world.entry, connectionId, owner);
    for await (const contact of assistant?.contacts.list({ limit: 2 }) ?? []) expect(contact.id).toBeGreaterThan(0);
    await assistant?.request('/contacts/3?name=Ana', { method: 'PATCH', json: { salary: 1 } });
    world.crm.refuse = () => 403;
    await expect(job?.json('/contacts/3', { method: 'DELETE' })).rejects.toThrow('rejected');
    world.crm.refuse = undefined;
    await world.worker().enable(connectionId, owner, { streams: ['contacts'] });
    await world.worker().tick({ until: Date.now() + 10_000 });
    expect(await world.app.disconnect(connectionId, owner, { actor: 'support:mia' })).toBe(true);
    await settled();

    const entries = await trail.list(owner.tenantId);
    // Reads are written last, when their minute is over.
    expect(short(entries).sort()).toEqual([
      [owner.ownerId, null, 'connection.connected', null, 1, null],
      ['assistant:claude', 'call', 'data.read', 'contacts.list', 2, null],
      ['assistant:claude', 'call', 'data.written', 'PATCH', 1, null],
      [null, 'call', 'data.deleted', 'DELETE', 1, 'rejected'],
      [null, 'sync', 'data.read', 'contacts.list', 2, null],
      ['support:mia', null, 'connection.disconnected', null, 1, null],
    ].sort());
    for (const entry of entries) {
      expect(entry).toMatchObject({ tenantId: owner.tenantId, ownerId: owner.ownerId, provider: 'crm', connectionId });
      expect(Math.abs(Date.parse(entry.at) - Date.now())).toBeLessThan(20_000);
    }
    const [held] = await world.sql<{ text: string }[]>`select string_agg(a::text, ' ') as text from integrations.audit a`;
    expect(held?.text).not.toMatch(/Ana|90000|salary/u);
    expect(errors).toEqual([]);
  });

  test('what a person does on the handler\'s own routes is theirs, and what the provider did is nobody\'s', async () => {
    const apiKey = crypto.randomUUID();
    const again = await world.connect(apiKey);
    await settled();
    await world.connect(apiKey);
    await settled();
    await world.app.markNeedsReauth(again.connectionId, owner);
    await settled();
    await trail.onEvent({ type: 'connection.disconnected', provider: 'crm', connectionId: again.connectionId, ...owner, actor: null, deauthorized: true });
    await trail.onEvent({ type: 'token.refreshed', provider: 'crm', connectionId: again.connectionId, tenantId: owner.tenantId });
    await settled();
    expect(short(await trail.list(owner.tenantId, { connectionId: again.connectionId }))).toEqual([[owner.ownerId, null, 'connection.connected', null, 1, null],
      [owner.ownerId, null, 'connection.reconnected', null, 1, null], [null, null, 'connection.needs_reauth', null, 1, null], [null, null, 'connection.deauthorized', null, 1, null]]);
  });

  test('reads of one kind are counted for a minute, a change is there at once, and what never left is not there', async () => {
    await settled();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      for (let n = 0; n < 5; n++) await trail.onCall(callOf({}));
      await trail.onCall(callOf({ actor: 'user:2' }));
      await trail.onCall(callOf({ errorCode: 'rejected', status: 403 }));
      await trail.onCall(callOf({ kind: 'write', operation: 'deals.create' }));
      await trail.onCall(callOf({ kind: 'write', operation: 'deals.update', errorCode: 'rate_limited', requests: [] }));
      await trail.onCall(callOf({ purpose: 'sign_in', operation: null }));
      const written = async () => short(await trail.list(owner.tenantId)).slice(1);
      expect(await written()).toEqual([[null, 'call', 'data.written', 'deals.create', 1, null]]);
      await vi.advanceTimersByTimeAsync(60_000);
      vi.useRealTimers();
      await expect.poll(written).toEqual([[null, 'call', 'data.written', 'deals.create', 1, null], [null, 'call', 'data.read', 'deals.list', 5, null], ['user:2', 'call', 'data.read', 'deals.list', 1, null],
        [null, 'call', 'data.read', 'deals.list', 1, 'rejected']]);
    } finally { vi.useRealTimers(); }
    await trailOf({ holdMs: 0 }).onCall(callOf({ operation: 'notes.list' }));
    expect((await trail.list(owner.tenantId, { limit: 1 }))[0]?.operation).toBe('notes.list');
    // Many kinds of read at once are not held for long.
    for (let n = 0; n < 1000; n++) await trail.onCall(callOf({ operation: `kind.${String(n)}` }));
    expect((await trail.list(owner.tenantId, { limit: 1 }))[0]?.operation).toBe('kind.999');
  });

  test('a flush waits for what is being written already, whoever began it', async () => {
    await settled();
    const order: string[] = [], going: (() => void)[] = [];
    const slow = trailOf({ holdMs: 0, query: async (text, params) => { await new Promise<void>(resolve => { going.push(resolve); }); const rows = await world.query(text, params); order.push('written'); return rows; } });
    const all = [slow.onCall(callOf({ operation: 'slow.read' })), slow.onCall(callOf({ kind: 'write', operation: 'slow.write' })), slow.add({ tenantId: owner.tenantId, action: 'slow.act' }), slow.flush().then(() => { order.push('flushed'); })];
    await expect.poll(() => going.length).toBe(3);
    for (const go of going) go();
    await Promise.all(all);
    expect(order).toEqual(['written', 'written', 'written', 'flushed']);
    // One that fails is no reason to fail a flush.
    const broken = trailOf({ query: () => Promise.reject(new Error('connection lost')) });
    void broken.onCall(callOf({ kind: 'write' }));
    const refused = expect(broken.add({ tenantId: owner.tenantId, action: 'x' })).rejects.toThrow('connection lost');
    await expect(broken.flush()).resolves.toBeUndefined();
    await refused;
    expect(errors).toHaveLength(1);
    errors.length = 0;
  });

  test('a page follows the one before, and a filter and a tenant leave out the rest', async () => {
    await settled();
    await world.sql`truncate integrations.audit`;
    const theirs = { tenantId: 'another-tenant', ownerId: 'another-owner' };
    for (let n = 0; n < 5; n++) await trail.add({ tenantId: owner.tenantId, action: `step.${String(n)}`, at: new Date(Date.UTC(2027, 0, n + 1)).toISOString(), actor: n % 2 ? 'mia' : 'leo' });
    await trail.add({ ...theirs, action: 'sync.enabled', actor: 'mia', connectionId: 'c9', provider: 'crm', operation: 'contacts' });
    const actions = async (found: Promise<AuditEntry[]>) => (await found).map(({ action }) => action);
    const first = await trail.list(owner.tenantId, { limit: 2 });
    expect(first.map(({ action }) => action)).toEqual(['step.4', 'step.3']);
    expect(await actions(trail.list(owner.tenantId, { limit: 9, before: first[1]?.id ?? '' }))).toEqual(['step.2', 'step.1', 'step.0']);
    expect(await actions(trail.list(owner.tenantId, { actor: 'mia' }))).toEqual(['step.3', 'step.1']);
    expect(await actions(trail.list(owner.tenantId, { since: new Date(Date.UTC(2027, 0, 4)) }))).toEqual(['step.4', 'step.3']);
    expect(await trail.listAll({ actor: 'mia', limit: 1 })).toEqual([{ id: expect.any(String) as string, at: expect.any(String) as string, ...theirs, actor: 'mia', purpose: null, action: 'sync.enabled', provider: 'crm',
      connectionId: 'c9', operation: 'contacts', times: 1, error: null }]);
    expect(await actions(trail.list(theirs.tenantId))).toEqual(['sync.enabled']);

    for (const lost of ['', undefined, null]) await expect(trail.list(lost as string)).rejects.toThrow(new TypeError('tenant_invalid'));
    for (const limit of [0, 1.5, 1001, Number.NaN]) await expect(trail.list('t', { limit })).rejects.toThrow(new TypeError('limit_invalid'));
    for (const before of ['', '0', 'x', '1 or 1=1', '99999999999999999999']) await expect(trail.list('t', { before })).rejects.toThrow(new TypeError('before_invalid'));
    for (const holdMs of [-1, 0.5, Number.NaN, 3_600_001]) expect(() => trailOf({ holdMs })).toThrow(new TypeError('hold_invalid'));
  });

  test('a role that may only add and read is enough, and entries that could not be written are handed back', async () => {
    await settled();
    await world.sql.begin(async tx => {
      await tx`create role auditor`;
      await tx`grant usage on schema integrations to auditor`;
      await tx`grant select, insert on integrations.audit to auditor`;
      await tx`set local role auditor`;
      const narrow = auditTrail({ query: (text, params) => tx.unsafe(text, params), onError: (...given) => { errors.push(given); } });
      await narrow.onCall(callOf({ kind: 'delete', operation: 'deals.delete' }));
      await narrow.onCall(callOf({}));
      await narrow.flush();
      expect(short(await narrow.list(owner.tenantId)).slice(-2)).toEqual([[null, 'call', 'data.deleted', 'deals.delete', 1, null], [null, 'call', 'data.read', 'deals.list', 1, null]]);
      await expect(tx.savepoint(again => again`delete from integrations.audit`)).rejects.toThrow('permission denied');
      await tx`reset role`;
      await tx`drop owned by auditor`;
      await tx`drop role auditor`;
    });
    expect(errors).toEqual([]);

    const lost = new Error('connection lost'), broken = trailOf({ query: () => Promise.reject(lost) });
    await broken.onCall(callOf({ kind: 'write', operation: 'deals.create' }));
    await broken.onCall(callOf({}));
    await broken.onCall(callOf({}));
    await broken.flush();
    await broken.flush();
    expect(errors).toMatchObject([[lost, [{ action: 'data.written', operation: 'deals.create' }]], [lost, [{ action: 'data.read', operation: 'deals.list', times: 2 }]]]);
    await expect(broken.add({ tenantId: 't', action: 'x' })).rejects.toBe(lost);
  });
});
