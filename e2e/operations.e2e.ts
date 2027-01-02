import { afterEach, beforeEach, describe, expect, inject, test } from 'vitest';
import { auditTrail, type AuditEntry } from '0-integrations/audit';
import type { Owner } from '0-integrations/handler';
import { operationsHandler, type ConnectionDetail, type Operator, type Page, type WatchedConnection, type WatchedProblem } from '0-integrations/operations';
import { problemList } from '0-integrations/problems';
import { openSyncWorld } from './support/sync-world.js';

const url = inject('databaseUrl');
// Whichever of the answers it is.
type Body = Page<WatchedConnection & AuditEntry> & ConnectionDetail & readonly WatchedProblem[];
const BASE = 'https://app.test/api/operations';

describe('what the operator screens ask, on a real Postgres', { timeout: 30_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  let world: Awaited<ReturnType<typeof openSyncWorld>>, handle: ReturnType<typeof operationsHandler>, by: Operator | null, pending: Promise<unknown>[], ids: { ana: string; eve: string };
  let observers: { problems: ReturnType<typeof problemList>; audit: ReturnType<typeof auditTrail> } | undefined;
  const ana: Owner = { tenantId: 'acme', ownerId: 'ana' }, eve: Owner = { tenantId: 'other', ownerId: 'eve' };
  beforeEach(async () => {
    [pending, observers, by] = [[], undefined, { name: 'support:mia' }];
    world = await openSyncWorld(url, { onCall: call => { if (observers) pending.push(observers.problems.onCall(call), observers.audit.onCall(call)); }, onEvent: event => { if (observers) pending.push(observers.problems.onEvent(event), observers.audit.onEvent(event)); } });
    const onError = (error: unknown) => { throw error; };
    observers = { problems: problemList({ query: world.query, onError }), audit: auditTrail({ query: world.query, onError, holdMs: 0 }) };
    ids = { ana: (await world.connect(`key-of-ana-${crypto.randomUUID()}`, ana)).connectionId, eve: (await world.connect(`key-of-eve-${crypto.randomUUID()}`, eve)).connectionId };
    await Promise.all(pending.splice(0));
    handle = operationsHandler({ baseUrl: BASE, query: world.query, operator: () => Promise.resolve(by), ...observers, worker: world.worker(), entries: [{ id: 'crm', name: 'The CRM' }] });
  });
  afterEach(async () => { await Promise.all(pending.splice(0)); await world.close(); });

  const ask = async (path: string, body?: unknown, origin: string | null = 'https://app.test') => {
    const response = await handle(new Request(`${BASE}${path}`, { ...body !== undefined && { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }, headers: origin === null ? {} : { origin } })), text = await response.text();
    expect(response.headers.get('cache-control')).toBe('no-store');
    return { status: response.status, text, body: (text === '' ? null : JSON.parse(text)) as Body };
  };
  const log = async (path = '/log') => (await ask(path)).body.items.map(({ tenantId, actor, action, operation, error }) => [tenantId, actor, action, operation, error]);

  test('an operator finds a connection by what they know of it, and sees no secret and no value of a customer', async () => {
    await world.sql`update integrations.connections set account_name = 'Acme GmbH 100%', "values" = '{"host":"private.acme.test"}' where id = ${ids.ana}`;
    const found = async (search: string) => (await ask(`/connections?${new URLSearchParams(search).toString()}`)).body.items.map(({ id }) => id);
    expect((await found('')).sort()).toEqual([ids.ana, ids.eve].sort());
    for (const search of ['gmbh', 'ACME', '100%', 'ana', ids.ana.slice(0, 13)]) expect(await found(`search=${encodeURIComponent(search)}`), search).toEqual([ids.ana]);
    for (const search of ['%', '_', "' or 1=1 --"]) expect((await found(`search=${encodeURIComponent(search)}`)).length, search).toBeLessThan(2);
    await world.app.markNeedsReauth(ids.eve, eve);
    expect([await found('status=needs_reauth'), await found('status=active'), (await found('status=odd')).length]).toEqual([[ids.eve], [ids.ana], 2]);
    const { text, body } = await ask('/connections?search=acme');
    expect(body.items[0]).toMatchObject({ id: ids.ana, ...ana, provider: 'crm', providerName: 'The CRM', status: 'active', account: { name: 'Acme GmbH 100%' } });
    for (const hidden of ['private.acme.test', 'sealed', 'ciphertext', 'values']) expect(text).not.toContain(hidden);
  });

  test('a long list comes in pages, each connection once', async () => {
    await world.sql`insert into integrations.connections (id, tenant_id, owner_id, provider, kind, "values", sealed) select 'many-' || n, 'many', 'm', 'crm', 'key', '{}', '{}' from generate_series(1, 120) n`;
    const seen: string[] = [];
    for (let next: string | null = '', pages = 0; next !== null; pages++) {
      const { body }: { body: Body } = await ask(`/connections?search=many${next === '' ? '' : `&after=${encodeURIComponent(next)}`}`);
      seen.push(...body.items.map(({ id }) => id));
      next = body.next;
      if (pages > 5) throw new Error('no end');
    }
    expect([seen.length, new Set(seen).size]).toEqual([120, 120]);
  });

  test('a problem says what it is and whose, its connection shows the streams, and an operator acts on both with their name in the log', async () => {
    for (let id = 1; id <= 30; id++) world.crm.put('contacts', { id });
    await world.worker().enable(ids.ana, ana, { streams: ['contacts'] });
    await world.worker().tick({ until: Date.now() + 10_000 });
    world.crm.clear();
    world.crm.put('contacts', { id: 1 });
    await world.sql`update integrations.syncs set last_full_at = null, next_run_at = now()`;
    await world.worker().tick({ until: Date.now() + 10_000 });
    const { body: problems } = await ask('/problems');
    expect(problems).toMatchObject([{ ...ana, connectionId: ids.ana, providerName: 'The CRM', cause: 'deletions_held', actor: 'app', streams: ['contacts'] }]);
    const detail = async () => (await ask(`/connections/${ids.ana}`)).body;
    expect(await detail()).toMatchObject({ connection: { id: ids.ana }, streams: [{ stream: 'contacts', state: 'held', heldDeletions: 29 }], problems: [{ cause: 'deletions_held' }] });

    expect(await ask(`/connections/${ids.ana}/deletions`, { stream: 'contacts', count: 28 })).toMatchObject({ status: 409, body: { error: 'deletions_changed' } });
    expect((await ask(`/connections/${ids.ana}/deletions`, { stream: 'contacts', count: 29 })).status).toBe(204);
    await world.worker().tick({ until: Date.now() + 10_000 });
    expect([(await world.rows(ids.ana, 'contacts')).filter(({ deleted }) => deleted).length, (await ask('/problems')).body]).toEqual([29, []]);
    await world.sql`update integrations.syncs set next_run_at = now() + interval '1 hour'`;
    expect((await ask(`/connections/${ids.ana}/sync`, {})).body).toEqual({ moved: 1 });
    expect(await world.sql`select stream from integrations.syncs where next_run_at <= now()`).toEqual([{ stream: 'contacts' }]);

    world.crm.refuse = () => 403;
    await (await world.app.open(world.entry, ids.ana, ana))?.json('/deals').catch(() => undefined);
    await Promise.all(pending.splice(0));
    expect((await ask(`/connections/${ids.ana}/problems`, { cause: 'access_denied' })).status).toBe(204);
    expect(await ask(`/connections/${ids.ana}/problems`, { cause: 'access_denied' })).toMatchObject({ status: 404, body: { error: 'problem_unknown' } });
    expect((await log(`/log?connection=${ids.ana}`)).filter(([, actor]) => actor === 'support:mia')).toEqual([['problem.closed', 'access_denied', 'problem_unknown'], ['problem.closed', 'access_denied', null], ['problem.closed', 'access_denied', null], ['sync.asked', null, null],
      ['sync.deletions_confirmed', 'contacts', null], ['sync.deletions_confirmed', 'contacts', 'deletions_changed'], ['sync.deletions_confirmed', 'contacts', null]].map(what => ['acme', 'support:mia', ...what]));
  });

  test('where the log cannot be written nothing is done', async () => {
    const done: string[] = [], act = (what: string) => () => { done.push(what); return Promise.resolve(true); };
    const audit = { ...auditTrail({ query: world.query, onError: () => undefined }), add: () => Promise.reject(new Error('no log')) };
    handle = operationsHandler({ baseUrl: BASE, query: world.query, operator: () => Promise.resolve(by), audit, problems: { listAll: () => Promise.resolve([]), close: act('close') },
      worker: { status: () => Promise.resolve([]), syncNow: () => { done.push('sync'); return Promise.resolve(1); }, confirmDeletions: act('deletions') } });
    for (const [what, body] of [['sync', {}], ['deletions', { stream: 'contacts', count: 1 }], ['problems', { cause: 'access_denied' }]] as const) await expect(ask(`/connections/${ids.ana}/${what}`, body)).rejects.toThrow('no log');
    expect(done).toEqual([]);
  });

  test('an operator of one customer sees and changes that customer\'s only', async () => {
    for (const [id, owner] of [[ids.ana, ana], [ids.eve, eve]] as const) { await world.worker().enable(id, owner, { streams: ['contacts'] }); await world.app.markNeedsReauth(id, owner); }
    await Promise.all(pending.splice(0));
    by = { name: 'admin of acme', tenantId: 'acme' };
    expect((await ask('/connections')).body.items.map(({ id }) => id)).toEqual([ids.ana]);
    expect((await ask('/connections?search=eve')).body.items).toEqual([]);
    expect((await ask('/problems')).body.map(({ tenantId }) => tenantId)).toEqual(['acme']);
    expect(new Set((await log()).map(([tenantId]) => tenantId))).toEqual(new Set(['acme']));
    expect(await log(`/log?connection=${ids.eve}`)).toEqual([]);
    const before = await world.syncRow(ids.eve, 'contacts');
    for (const [path, body] of [['', undefined], ['/sync', {}], ['/deletions', { stream: 'contacts', count: 0 }], ['/problems', { cause: 'reconnect_needed' }]] as const) {
      expect(await ask(`/connections/${ids.eve}${path}`, body), path).toMatchObject({ status: 404, body: { error: 'connection_unknown' } });
    }
    expect(await world.syncRow(ids.eve, 'contacts')).toEqual(before);
    by = { name: 'support:mia' };
    expect((await ask('/problems')).body).toHaveLength(2);
  });

  test('nobody else gets an answer, and a page elsewhere cannot act with an operator\'s session', async () => {
    for (const who of [null, { name: '' }, { name: 'x', tenantId: '' }, { name: 'x', tenantId: undefined }, { name: 'x', tenantId: null }] as unknown as (Operator | null)[]) {
      by = who;
      for (const path of ['/problems', '/connections', '/log', `/connections/${ids.ana}`]) expect(await ask(path)).toMatchObject({ status: 403, body: { error: 'operator_refused' } });
      expect((await ask(`/connections/${ids.ana}/sync`, {})).status).toBe(403);
    }
    by = { name: 'support:mia' };
    for (const origin of [null, 'https://evil.test', 'null', 'https://app.test.evil.test']) expect(await ask(`/connections/${ids.ana}/sync`, {}, origin)).toMatchObject({ status: 403, body: { error: 'origin_refused' } });
    for (const path of ['', '/', '/else', '/connections/a/b/c', `/connections/${ids.ana}/sync`]) expect((await ask(path)).status, path).toBe(404);
    expect((await ask(`/connections/${ids.ana}`, {})).status).toBe(404);
    expect(await ask('/connections/%E0%A4%A')).toMatchObject({ status: 404 });
    expect(await ask(`/connections/${ids.ana}/problems`, 'not json')).toMatchObject({ status: 400, body: { error: 'invalid_json' } });
    expect((await ask(`/connections/${ids.ana}/deletions`, { stream: 'contacts', count: '1' })).status).toBe(404);
    expect(await ask('/log?before=x')).toMatchObject({ status: 400, body: { error: 'before_invalid' } });
  });

  test('without a worker the rest works', async () => {
    handle = operationsHandler({ baseUrl: `${BASE}/`, query: world.query, operator: () => Promise.resolve(by), problems: problemList({ query: world.query, onError: () => undefined }), audit: auditTrail({ query: world.query, onError: () => undefined }) });
    expect((await ask(`/connections/${ids.ana}`)).body).toMatchObject({ connection: { providerName: 'crm' }, streams: [], problems: [] });
    expect((await ask(`/connections/${ids.ana}/sync`, {})).status).toBe(404);
  });
});
