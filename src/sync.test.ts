import { expect, test, vi } from 'vitest';
import { defineProvider, type Entry } from './catalogue.js';
import { linear } from './catalogue/linear.js';
import { client } from './client.js';
import { GrantRevoked, ProviderHttpError, RefreshBusy } from './errors.js';
import { catalogueSource, syncWorker, type Source } from './sync.js';
import { recordHash, storedPayload } from './sync-records.js';
import { outcomeOf, pageChanges, pageItems, passOf, TurnStopped } from './sync-turn.js';
import { memoryStore } from './testing.js';
import type { Connection } from './vault.js';

const crm = defineProvider({ id: 'crm', name: 'CRM', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.crm.test' },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
  operations: {
    'contacts.list': { path: '/contacts', paging: 'cursor', records: 'items', since: { param: 'updated_since' },
      params: { updated_since: { in: 'query', type: 'string' }, org: { in: 'query', type: 'string' }, limit: { in: 'query', type: 'integer' } },
      result: { items: [{ id: 'integer' }], 'next?': 'string' } },
    'notes.list': { path: '/notes', paging: 'cursor', records: 'items', result: { items: [{ id: 'integer' }], 'next?': 'string' } },
    'contacts.get': { path: '/contacts/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'integer' } },
  } });

test.each(['deals.list', 'contacts.get', 'constructor'])('a stream over %s, which has no pages, is refused', operation => {
  expect(() => catalogueSource(crm, { things: { operation } })).toThrow(new TypeError('stream_unpaged: things'));
});

test('a stream reads changes when its operation declares since, and is stable only when stated', () => {
  const { streams, ...source } = catalogueSource(crm, { contacts: { operation: 'contacts.list', stable: true }, notes: { operation: 'notes.list' } }, { minIntervalMs: 100 });
  expect(source).toEqual({ entry: crm, minIntervalMs: 100 });
  expect(streams).toMatchObject({ contacts: { changes: true, stable: true }, notes: { changes: false, stable: false } });
});

test('a stream walks with the connection\'s arguments under its fixed ones, and looks back on a changes pass', async () => {
  const asked: Record<string, string>[] = [];
  const api = client(crm, { token: 'k', fetch: input => {
    asked.push(Object.fromEntries(new URL(new Request(input).url).searchParams));
    return Promise.resolve(Response.json({ items: [{ id: 1, undeclared: 'kept' }, { odd: true }] }, { headers: { date: 'Thu, 01 Jan 2026 10:00:01 GMT' } }));
  } });
  const { contacts } = catalogueSource(crm, { contacts: { operation: 'contacts.list', args: { limit: 50 } } }).streams;
  const { signal } = new AbortController();
  const pass = async (from: Parameters<NonNullable<typeof contacts>['pages']>[1]['from']) => {
    const pages = [];
    for await (const page of contacts.pages(api, { args: { org: 'a', limit: 1 }, from, lookbackMs: 300_000, signal })) pages.push(page);
    return pages;
  };
  const [page] = await pass(null);
  expect(page).toEqual({ raw: [{ id: 1, undeclared: 'kept' }, { odd: true }], done: true, next: expect.objectContaining({ page: null }) as unknown });
  await pass(page?.next ?? null);
  const since = new Date(Date.parse(page?.next?.since ?? '') - 300_000).toISOString().replace('.000Z', 'Z');
  expect(asked).toEqual([{ org: 'a', limit: '50' }, { org: 'a', limit: '50', updated_since: since }]);
});

const config = { app: { open: () => Promise.resolve(null) }, store: memoryStore(), query: () => Promise.reject(new Error('not asked')) };
const source: Source = catalogueSource(crm, {});

test('a worker that keeps no payload needs somewhere to send the records', () => {
  expect(() => syncWorker({ ...config, sources: [source], keep: false })).toThrow(new TypeError('on_changes_required'));
  expect(() => syncWorker({ ...config, sources: [source], keep: false, onChanges: () => Promise.resolve() })).not.toThrow();
});

test('a worker that makes webhooks needs a store that finds the connections to an account', () => {
  const { connections, tenantKeys } = memoryStore(), webhooks = { baseUrl: 'https://app.test/integrations', secrets: {} };
  expect(() => syncWorker({ ...config, sources: [source], webhooks })).not.toThrow();
  delete connections.withAccount;
  expect(() => syncWorker({ ...config, store: { connections, tenantKeys }, sources: [source], webhooks })).toThrow(new TypeError('store_account_lookup_missing'));
  expect(() => syncWorker({ ...config, store: { connections, tenantKeys }, sources: [source] })).not.toThrow();
});

test('two sources of one provider are refused', () => {
  expect(() => syncWorker({ ...config, sources: [source, catalogueSource(linear, {}), source] })).toThrow(new TypeError('source_duplicate: crm'));
});

const delivery = (entry: Entry, body: string) => ({ entry, request: { method: 'POST', url: 'https://app.test/integrations/webhooks/crm', headers: new Headers(), rawBody: new TextEncoder().encode(body) } });

test('a delivery makes the streams it names due in five seconds, for every connection to each account it names', async () => {
  const looked: string[][] = [], asked: unknown[][] = [], { connections, tenantKeys } = memoryStore();
  const connected = (id: string, tenantId: string): Connection => ({ id, tenantId, ownerId: `owner of ${id}`, provider: 'crm', kind: 'key', account: { id: 'a1', name: 'Acme' }, values: {} });
  connections.withAccount = (provider, account) => {
    looked.push([provider, account]);
    return Promise.resolve(account === 'a1' ? [connected('c1', 't1'), connected('c2', 't2')] : []);
  };
  const worker = syncWorker({ ...config, store: { connections, tenantKeys }, query: (_, params) => { asked.push(params); return Promise.resolve([]); },
    sources: [{ ...source, wakes: body => (Array.isArray(body) ? body.map(account => ({ account: String(account), streams: ['contacts', 'notes'] })) : []) }] });
  await worker.onDelivery(delivery(crm, '["a1","a2"]'));
  expect(looked).toEqual([['crm', 'a1'], ['crm', 'a2']]);
  expect(asked).toEqual([['c1', 't1', 'owner of c1', '["contacts","notes"]', 5], ['c2', 't2', 'owner of c2', '["contacts","notes"]', 5]]);
});

test('a delivery that is no JSON, that names nothing, or of a provider whose source reads no deliveries, asks the database nothing', async () => {
  const bodies: unknown[] = [];
  const worker = syncWorker({ ...config, sources: [{ ...source, wakes: body => { bodies.push(body); return []; } }, catalogueSource(linear, {})] });
  for (const [entry, body] of [[crm, 'no json'], [crm, '{"a":1}'], [linear, '{}']] as const) await worker.onDelivery(delivery(entry, body));
  expect(bodies).toEqual([undefined, { a: 1 }]);
});

test('a delivery is refused when the store cannot find the connections to an account, and only for a source that reads deliveries', async () => {
  const { connections, tenantKeys } = memoryStore();
  delete connections.withAccount;
  const worker = syncWorker({ ...config, store: { connections, tenantKeys }, sources: [{ ...source, wakes: () => [] }, catalogueSource(linear, {})] });
  await expect(worker.onDelivery(delivery(crm, '{}'))).rejects.toThrow(new TypeError('store_account_lookup_missing: crm'));
  await worker.onDelivery(delivery(linear, '{}'));
});

test.each([0, -1, 1.5, NaN, Infinity])('a concurrency of %d is refused', concurrency => {
  expect(() => syncWorker({ ...config, sources: [source], concurrency })).toThrow(new TypeError('concurrency_invalid'));
});

test.each([20, -0.1, NaN])('a hold share of %d is refused', holdShare => {
  expect(() => syncWorker({ ...config, sources: [source], holdShare })).toThrow(new TypeError('hold_share_invalid'));
});

test.each([0, 0.2, 1])('a hold share of %d is accepted', holdShare => {
  expect(() => syncWorker({ ...config, sources: [source], holdShare })).not.toThrow();
});

test.each([NaN, Infinity, -Infinity])('a tick until %d is refused', async until => {
  await expect(syncWorker({ ...config, sources: [source] }).tick({ until })).rejects.toThrow(new TypeError('until_invalid'));
});

test('a page keeps the later of two items with one id, and is incomplete with an item that has no usable id', () => {
  expect(pageItems([{ id: 7, text: 'number' }, { id: '7', text: 'string' }, { id: 8 }])).toEqual({ items: new Map([['7', { id: '7', text: 'string' }], ['8', { id: 8 }]]), incomplete: false });
  expect(pageItems([{ id: 1 }, { name: 'no id' }, { id: '' }])).toEqual({ items: new Map([['1', { id: 1 }]]), incomplete: true });
});

test('a page\'s records are new, changed or unchanged against the stored hashes', () => {
  const item = (id: number, text = 'a') => ({ id, text }), live = (hash: string) => ({ hash, deleted: false });
  const items = new Map([['1', item(1)], ['2', item(2, 'b')], ['3', item(3)], ['4', item(4)], ['5', item(5)]]);
  const stored = new Map([['2', live(recordHash(item(2)))], ['3', live(recordHash(item(3)))], ['4', { hash: recordHash(item(4)), deleted: true }], ['5', live('')]]);
  const { records, changed, seen } = pageChanges(items, stored, true);
  expect(records).toEqual([{ id: '1', raw: item(1), kind: 'new' }, { id: '2', raw: item(2, 'b'), kind: 'changed' }, { id: '4', raw: item(4), kind: 'new' }, { id: '5', raw: item(5), kind: 'changed' }]);
  expect(changed).toEqual(['1', '2', '4', '5'].map(id => ({ id, hash: recordHash(items.get(id)), payload: storedPayload(items.get(id)) })));
  expect(seen).toEqual(['3']);
  expect(pageChanges(items, stored, false).changed.map(({ payload }) => payload)).toEqual([null, null, null, null]);
});

const now = Date.parse('2026-01-02T00:00:00Z'), read = { bookmark: { page: null }, lastFullAt: '2026-01-01T00:00:01Z', fullEverySeconds: 86_400 };
test.each([
  ['changes', 'all four hold', true, {}],
  ['full', 'the stream cannot read changes', false, {}],
  ['full', 'there is no bookmark', true, { bookmark: null }],
  ['full', 'no full pass has completed', true, { lastFullAt: null }],
  ['full', 'a full pass is due', true, { lastFullAt: '2026-01-01T00:00:00Z' }],
] as const)('a new pass is %s when %s', (pass, _, changes, row) => { expect(passOf({ ...read, ...row }, changes, now)).toBe(pass); });

const first = { attempts: 0, restarts: 0, pass: 'full', bookmark: null } as const, later = { ...first, bookmark: { page: '2' } };
const http = (code: ProviderHttpError['code'], retryAfterMs: number | null = null) => new ProviderHttpError(code, 400, null, { retryAfterMs });
const repeated = new ProviderHttpError('invalid_response', null, 'cursor_repeated');
const grows = [15_000, 30_000] as const, grown = [60_000, 120_000] as const, longest = [1_800_000, 3_600_000] as const;
const startsOver = { reason: 'provider_error', counted: true, restart: true } as const;
test.each<[string, unknown, Partial<Parameters<typeof outcomeOf>[1]>, wait: number | readonly [number, number], Omit<ReturnType<typeof outcomeOf>, 'retryMs'>]>([
  ['a rate limit with a stated wait', http('rate_limited', 120_000), {}, 120_000, { reason: 'rate_limited', counted: false }],
  ['a rate limit with none', http('rate_limited'), { attempts: 9 }, 60_000, { reason: 'rate_limited', counted: false }],
  ['a rate limit that states no wait at all', http('rate_limited', 0), {}, 60_000, { reason: 'rate_limited', counted: false }],
  ['a rate limit that states a time instead of a wait', http('rate_limited', 4_102_444_800_000), {}, 86_400_000, { reason: 'rate_limited', counted: false }],
  ['a rate limit with the longest wait a header can state', http('rate_limited', Number.MAX_SAFE_INTEGER), {}, 86_400_000, { reason: 'rate_limited', counted: false }],
  ['a refused pace ask', new ProviderHttpError('rate_limited', null, 'paced', { retryAfterMs: 90_000 }), {}, 90_000, { reason: 'rate_limited', counted: false }],
  ['a provider that is down', http('unavailable'), {}, grows, { reason: 'provider_unavailable', counted: true }],
  ['a provider that is down for the third time on a saved page', http('unavailable'), { ...later, attempts: 2 }, grown, { reason: 'provider_unavailable', counted: true }],
  ['a provider that has been down for long', http('unavailable'), { attempts: 2000 }, longest, { reason: 'provider_unavailable', counted: true }],
  ['a token another process refreshes', new RefreshBusy(), {}, 5000, { reason: 'provider_unavailable', counted: false }],
  ['a revoked sign-in', new GrantRevoked(), {}, 900_000, { state: 'blocked', reason: 'reconnect_needed', counted: false }],
  ['a refused key, however often on a saved page', new ProviderHttpError('rejected', 401), { ...later, attempts: 6, restarts: 1 }, 900_000, { state: 'blocked', reason: 'reconnect_needed', counted: false }],
  ['a request the key has no right to, for the third time on a saved page', new ProviderHttpError('rejected', 403), { ...later, attempts: 2 }, grows, { ...startsOver, reason: 'access_denied' }],
  ['a request the key has no right to, the first time', new ProviderHttpError('rejected', 403), {}, grows, { reason: 'access_denied', counted: true }],
  ['a connection that needs a new sign-in', new TurnStopped('reconnect_needed'), {}, 900_000, { state: 'blocked', reason: 'reconnect_needed', counted: false }],
  ['a stream that is in no source', new TurnStopped('stream_unknown'), {}, 900_000, { state: 'blocked', reason: 'stream_unknown', counted: false }],
  ['a refused bookmark', new TypeError('from_invalid'), later, grows, { ...startsOver, counted: false }],
  ['a refused bookmark after two restarts', new TypeError('from_invalid'), { ...later, restarts: 2 }, grown, { ...startsOver, counted: false }],
  ['a refused bookmark after many', new TypeError('from_invalid'), { ...later, restarts: 2000 }, longest, { ...startsOver, counted: false }],
  ['a refused bookmark where there is none', new TypeError('from_invalid'), first, grows, { reason: 'internal_error', counted: true }],
  ['a provider error', http('request_failed'), later, grows, { reason: 'provider_error', counted: true }],
  ['a second provider error on a saved page', http('invalid_response'), { ...later, attempts: 1 }, [30_000, 60_000], { reason: 'provider_error', counted: true }],
  ['a third one on a saved page', http('request_failed'), { ...later, attempts: 2 }, grows, startsOver],
  ['a third one after two restarts', http('request_failed'), { ...later, attempts: 2, restarts: 2 }, grown, startsOver],
  ['a later one on a saved page, after an outage', http('not_found'), { ...later, attempts: 6 }, grows, startsOver],
  ['a third one on the first request of a changes pass', http('request_failed'), { pass: 'changes', bookmark: { page: null }, attempts: 2 }, grows, startsOver],
  ['a cursor that repeats, the first time', repeated, later, grows, startsOver],
  ['a cursor that repeats after two restarts', repeated, { ...later, restarts: 2 }, grown, startsOver],
  ['a cursor that repeats where there is no bookmark', repeated, first, grows, { reason: 'provider_error', counted: true }],
  ['a third one on the first page of a full pass', http('rejected'), { attempts: 2 }, grown, { reason: 'provider_error', counted: true }],
  ['a third one during a sweep, which is tried again', http('request_failed'), { ...later, pass: 'sweep', attempts: 2 }, grown, { reason: 'provider_error', counted: true }],
  ['a refused bookmark during a sweep', new TypeError('from_invalid'), { ...later, pass: 'sweep' }, grows, { reason: 'internal_error', counted: true }],
  ['a third one before any pass', http('rejected'), { pass: null, attempts: 2 }, grown, { reason: 'provider_error', counted: true }],
  ['a first page whose items all have no id', new TurnStopped('id_missing'), {}, 3_600_000, { state: 'failing', reason: 'id_missing', counted: true }],
  ['an onChanges that threw', new TurnStopped('destination_failed'), { attempts: 2 }, grown, { state: 'failing', reason: 'destination_failed', counted: true }],
  ['a lost deadlock', Object.assign(new Error('deadlock detected'), { code: '40P01' }), {}, grows, { reason: 'internal_error', counted: true }],
  ['any other error', new TypeError('x is not a function'), { ...later, attempts: 2 }, grown, { reason: 'internal_error', counted: true }],
  ['a thrown value that is no error', undefined, {}, grows, { reason: 'internal_error', counted: true }],
])('the outcome of %s', (_, error, row, wait, expected) => {
  const [from, to] = typeof wait === 'number' ? [wait, wait] : wait, random = vi.spyOn(Math, 'random');
  try {
    for (const [drawn, end] of [[0, from], [1 - Number.EPSILON, to]] as const) {
      random.mockReturnValue(drawn);
      const { retryMs, ...outcome } = outcomeOf(error, { ...first, ...row });
      expect(outcome).toEqual(expected);
      expect(retryMs).toBeCloseTo(end, 3);
    }
  } finally { random.mockRestore(); }
});
