import { expect, test } from 'vitest';
import { defineProvider } from './catalogue.js';
import { linear } from './catalogue/linear.js';
import { client } from './client.js';
import { catalogueSource, passOf, syncWorker, type Source } from './sync.js';
import { memoryStore } from './testing.js';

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
    for await (const page of contacts?.pages(api, { args: { org: 'a', limit: 1 }, from, lookbackMs: 300_000, signal }) ?? []) pages.push(page);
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

test('two sources of one provider are refused', () => {
  expect(() => syncWorker({ ...config, sources: [source, catalogueSource(linear, {}), source] })).toThrow(new TypeError('source_duplicate: crm'));
});

test.each([NaN, Infinity, -Infinity])('a tick until %d is refused', async until => {
  await expect(syncWorker({ ...config, sources: [source] }).tick({ until })).rejects.toThrow(new TypeError('until_invalid'));
});

const now = Date.parse('2026-01-02T00:00:00Z'), read = { bookmark: { page: null }, lastFullAt: '2026-01-01T00:00:01Z', fullEverySeconds: 86_400 };
test.each([
  ['changes', 'all four hold', true, {}],
  ['full', 'the stream cannot read changes', false, {}],
  ['full', 'there is no bookmark', true, { bookmark: null }],
  ['full', 'no full pass has completed', true, { lastFullAt: null }],
  ['full', 'a full pass is due', true, { lastFullAt: '2026-01-01T00:00:00Z' }],
] as const)('a new pass is %s when %s', (pass, _, changes, row) => { expect(passOf({ ...read, ...row }, changes, now)).toBe(pass); });
