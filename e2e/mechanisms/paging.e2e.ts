// Walks over real bodies: where a walk stops, what it sends, and what a page it cannot read does.
import type { ServerResponse } from 'node:http';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { sync, type Checkpoint } from '0-integrations/sync';
import { memoryLock } from '0-integrations/testing';
import { openWorld, type World } from '../support/world.js';

let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());
const any = () => true;
const body = (text: string) => (_request: unknown, response: ServerResponse) => {
  response.writeHead(200, { 'content-type': 'application/json' }).end(text);
};
const read = async (items: AsyncIterable<unknown>) => { const seen = []; for await (const item of items) seen.push(item); return seen; };

const members = defineProvider({ id: 'mech', name: 'Mechanism', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.mech.test/v1' },
  paging: { members: { kind: 'offset', send: { query: 'offset' }, list: 'members', total: { entries: 'total_items' } } },
  operations: { 'members.list': { path: '/members', paging: 'members', records: 'members',
    result: { 'members?': [{ id: 'string' }], 'total_items?': 'integer' } } } });

const api = () => client(members, { token: 'k', fetch: world.fetch });

test('an offset walk stops at the count and asks nothing past it', async () => {
  world.script(any, body('{"members":[{"id":"a"},{"id":"b"}],"total_items":3}'), body('{"members":[{"id":"c"}],"total_items":3}'), body('{"total_items":3}'));
  await expect(read(api().members.list())).resolves.toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
  expect(world.seen.map(call => new URL(call.url).search)).toEqual(['', '?offset=2']);
});

test('a page that leaves the list out, or answers it null, ends the walk once the count is reached', async () => {
  // A member removed between pages: the second page counts 2, what was read, and holds no list.
  for (const last of ['{"total_items":2}', '{"members":null,"total_items":2}']) {
    world.seen.length = 0;
    world.script(any, body('{"members":[{"id":"a"},{"id":"b"}],"total_items":3}'), body(last)); // a third request would find no route
    await expect(read(api().members.list())).resolves.toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(world.seen).toHaveLength(2);
  }
  // An empty account.
  world.seen.length = 0;
  world.script(any, body('{"total_items":0}'));
  await expect(read(api().members.list())).resolves.toEqual([]);
  expect(world.seen).toHaveLength(1);
});

test('a null list before the count is invalid_response, after the requests already made', async () => {
  world.script(any, body('{"members":[{"id":"a"}],"total_items":3}'), body('{"members":null,"total_items":3}'), body('{"members":[{"id":"b"}],"total_items":3}'));
  const seen: unknown[] = [];
  await expect((async () => { for await (const member of api().members.list()) seen.push(member); })())
    .rejects.toMatchObject({ code: 'invalid_response', detail: 'missing_fields' });
  expect([seen, world.seen.length]).toEqual([[{ id: 'a' }], 2]);
});

// The same walk with no count: only an empty list ends it, so a page that leaves the list out is malformed.
const uncounted = defineProvider({ id: 'mech', name: 'Mechanism', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.mech.test/v1' },
  paging: { members: { kind: 'offset', send: { query: 'offset' }, list: 'members' } },
  operations: { 'members.list': { path: '/members', paging: 'members', records: 'members', result: { members: [{ id: 'string' }] } } } });

test('without a count, a page that leaves the list out is invalid_response, never the end of the walk', async () => {
  world.script(any, body('{"members":[{"id":"a"}]}'), body('{"total_items":1}'), body('{"members":[]}'));
  const seen: unknown[] = [];
  await expect((async () => { for await (const member of client(uncounted, { token: 'k', fetch: world.fetch }).members.list()) seen.push(member); })())
    .rejects.toMatchObject({ code: 'invalid_response', detail: 'missing_fields' });
  expect([seen, world.seen.length]).toEqual([[{ id: 'a' }], 2]);
});

const boards = defineProvider({ id: 'mech', name: 'Mechanism', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.mech.test/v2' },
  paging: { items: { kind: 'cursor', next: 'data.boards.0.items_page.cursor', send: { variables: 'cursor' } } },
  operations: { 'items.list': { kind: 'read', paging: 'items', records: 'data.boards.0.items_page.items',
    graphql: 'query Items($cursor: String) { boards { items_page(cursor: $cursor) { cursor items { id } } } }',
    params: { limit: { in: 'variables', type: 'integer', required: true } },
    result: { data: { boards: [{ items_page: { 'cursor?': 'string', items: [{ id: 'string' }] } }] } } } } });

test('a GraphQL walk reads its records inside a list element and sends the cursor as a JSON variable, until a null one', async () => {
  world.script(any, body('{"data":{"boards":[{"items_page":{"cursor":"c-2","items":[{"id":"a"}]}}]}}'),
    body('{"data":{"boards":[{"items_page":{"cursor":null,"items":[{"id":"b"}]}}]}}'));
  await expect(read(client(boards, { token: 'k', fetch: world.fetch }).items.list({ limit: 1 }))).resolves.toEqual([{ id: 'a' }, { id: 'b' }]);
  expect(world.seen.map(call => [call.method, (JSON.parse(call.body) as { variables: unknown }).variables]))
    .toEqual([['POST', { limit: 1 }], ['POST', { limit: 1, cursor: 'c-2' }]]);
});

// A provider that answers its whole list when no first value arrives, and pages when one does.
const messages = defineProvider({ id: 'mech', name: 'Mechanism', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.mech.test' },
  paging: { query: { kind: 'offset', send: { query: 'offset' }, list: 'Messages', first: 0, total: { entries: 'TotalCount' } },
    body: { kind: 'offset', send: { body: 'start' }, list: 'Messages', first: 1, total: { entries: 'TotalCount' } } },
  operations: {
    'messages.list': { path: '/messages', paging: 'query', records: 'Messages', result: { Messages: [{ id: 'string' }], TotalCount: 'integer' } },
    'messages.search': { method: 'POST', kind: 'read', path: '/search', paging: 'body', records: 'Messages',
      params: { size: { in: 'body', type: 'integer', required: true } }, result: { Messages: [{ id: 'string' }], TotalCount: 'integer' } } } });
const all = ['a', 'b', 'c'].map(id => ({ id }));
const pageOf = (from: number | undefined) => Response.json({ Messages: from === undefined ? all : all.slice(from, from + 2), TotalCount: 3 });

test('a walk with first sends it on the first request, as a query string or a JSON number, and stops at the count', async () => {
  world.serve([{ url: url => url.pathname === '/messages', respond: request => { const offset = new URL(request.url).searchParams.get('offset'); return pageOf(offset === null ? undefined : Number(offset)); } },
    { url: url => url.pathname === '/search', respond: async request => { const { start } = await request.json() as { start?: number }; return pageOf(start === undefined ? undefined : start - 1); } }]);
  const api = client(messages, { token: 'k', fetch: world.fetch });
  await expect(read(api.messages.list())).resolves.toEqual(all);
  await expect(read(api.messages.search({ size: 2 }))).resolves.toEqual(all);
  expect(world.seen.map(call => `${new URL(call.url).search}${call.body}`)).toEqual(['?offset=0', '?offset=2', '{"size":2,"start":1}', '{"size":2,"start":3}']);
});

const flagged = defineProvider({ id: 'flagged', name: 'Flagged', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.mech.test' },
  paging: { next: { kind: 'nextUrl', next: 'next', more: 'has_more' } },
  operations: { 'accounts.list': { path: '/accounts', paging: 'next', records: 'data', result: { data: [{ id: 'string' }] } } } });

test('a next-link walk with `more` stops on `has_more: false` though page two still names a link', async () => {
  world.script(any, body('{"has_more":true,"next":"https://api.mech.test/accounts?cursor=c2","data":[{"id":"a"}]}'),
    body('{"has_more":false,"next":"https://api.mech.test/accounts?cursor=c3","data":[{"id":"b"}]}'),
    body('{"has_more":false,"next":null,"data":[{"id":"c"}]}'));
  await expect(read(client(flagged, { token: 'k', fetch: world.fetch }).accounts.list())).resolves.toEqual([{ id: 'a' }, { id: 'b' }]);
  expect(world.seen.map(call => call.url)).toEqual(['https://api.mech.test/accounts', 'https://api.mech.test/accounts?cursor=c2']);
});

const quiet = defineProvider({ id: 'quiet', name: 'Quiet', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.mech.test' },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
  operations: { 'rooms.list': { path: '/rooms', paging: 'cursor', records: 'rooms', noContent: 'null', result: { 'next?': 'string', rooms: [{ id: 'string' }] } },
    'rooms.get': { path: '/room', noContent: 'null', result: { id: 'string' } } } });
/** An answer with no body: its status and an explicit zero length, as a provider frames a 204. */
const empty = (status: number) => (_request: unknown, response: ServerResponse) => { response.writeHead(status, { 'content-length': '0' }).end(); };

test('noContent: a walk whose second page is a real 204 yields the first page, after two requests; unpaged, a 204 is null and an empty 200 is not', async () => {
  world.script(any, body('{"next":"c2","rooms":[{"id":"a"}]}'), empty(204), empty(204), empty(200));
  const api = client(quiet, { token: 'k', fetch: world.fetch });
  await expect(read(api.rooms.list())).resolves.toEqual([{ id: 'a' }]);
  expect(world.seen.map(call => new URL(call.url).search)).toEqual(['', '?cursor=c2']);
  await expect(api.rooms.get()).resolves.toBeNull();
  await expect(api.rooms.get()).rejects.toMatchObject({ code: 'invalid_response', status: 200 });
  expect(world.seen).toHaveLength(4);
});

// A cursor walk whose page may hold no records: "Note that the next page may be empty." Only the next value ends it.
const sparse = (items: 'items' | 'items?') => defineProvider({ id: 'sparse', name: 'Sparse', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.mech.test' },
  paging: { token: { kind: 'cursor', next: 'nextPageToken', send: { query: 'pageToken' } } },
  operations: { 'objects.list': { path: '/o', paging: 'token', records: 'items', result: { [items]: [{ id: 'string' }], 'nextPageToken?': 'string' } } } });

test('a `key?` records list left out of a page is no records: the walk reads three pages, the third naming no next value', async () => {
  world.script(any, body('{"items":[{"id":"a"}],"nextPageToken":"t"}'), body('{"nextPageToken":"u"}'), body('{}'));
  await expect(read(client(sparse('items?'), { token: 'k', fetch: world.fetch }).objects.list())).resolves.toEqual([{ id: 'a' }]);
  expect(world.seen.map(call => new URL(call.url).search)).toEqual(['', '?pageToken=t', '?pageToken=u']);
});

test('a required records list left out of a page is invalid_response at that page', async () => {
  world.script(any, body('{"items":[{"id":"a"}],"nextPageToken":"t"}'), body('{"nextPageToken":"u"}'), body('{}'));
  const seen: unknown[] = [];
  await expect((async () => { for await (const item of client(sparse('items'), { token: 'k', fetch: world.fetch }).objects.list()) seen.push(item); })())
    .rejects.toMatchObject({ code: 'invalid_response' });
  expect([seen, world.seen.length]).toEqual([[{ id: 'a' }], 2]);
});

// A filter the provider refuses beside its next value: BILL's "do not set any `filters` and `sort` parameters" on
// `?page={nextPage_value}&max=5`, and a body that "cannot both" hold `cursor` and `filter`.
const filtered = defineProvider({ id: 'filtered', name: 'Filtered', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.mech.test' },
  paging: { page: { kind: 'cursor', next: 'nextPage', send: { query: 'page' } }, cursor: { kind: 'cursor', next: 'nextCursor', send: { body: 'cursor' } } },
  operations: {
    'customers.list': { path: '/customers', paging: 'page', records: 'results', result: { results: [{ id: 'string' }], 'nextPage?': 'string' },
      params: { filters: { in: 'query', type: 'string', firstPage: true }, max: { in: 'query', type: 'integer' } } },
    'transactions.list': { method: 'POST', kind: 'read', path: '/transactions', paging: 'cursor', records: 'transactions',
      result: { transactions: [{ id: 'string' }], 'nextCursor?': 'string' },
      params: { filter: { in: 'body', type: { after: 'string' }, firstPage: true }, limit: { in: 'body', type: 'integer' } } } } });
const refused = Response.json({ error: 'cursorAndFilterBothProvided' }, { status: 400 });

test('firstPage: a filter goes on the first request only, so a provider that refuses it beside its next value answers every page', async () => {
  world.serve([
    { url: /\/customers/u, respond: request => {
      const query = new URL(request.url).searchParams;
      return query.has('filters') && query.has('page') ? refused.clone()
        : Response.json(query.has('page') ? { results: [{ id: 'c2' }] } : { results: [{ id: 'c1' }], nextPage: 'P2' });
    } },
    { url: /\/transactions/u, respond: async request => {
      const sent = await request.json() as Record<string, unknown>;
      return 'filter' in sent && 'cursor' in sent ? refused.clone()
        : Response.json('cursor' in sent ? { transactions: [{ id: 't2' }] } : { transactions: [{ id: 't1' }], nextCursor: 'C2' });
    } },
  ]);
  const api = client(filtered, { token: 'k', fetch: world.fetch });
  await expect(read(api.customers.list({ filters: 'name:eq:Acme', max: 5 }))).resolves.toEqual([{ id: 'c1' }, { id: 'c2' }]);
  await expect(read(api.transactions.list({ filter: { after: '2026-01-01' }, limit: 5 }))).resolves.toEqual([{ id: 't1' }, { id: 't2' }]);
  expect(world.seen.map(call => [new URL(call.url).search, call.body])).toEqual([['?filters=name%3Aeq%3AAcme&max=5', ''], ['?max=5&page=P2', ''],
    ['', '{"filter":{"after":"2026-01-01"},"limit":5}'], ['', '{"limit":5,"cursor":"C2"}']]);
});

const accounts = defineProvider({ id: 'mech', name: 'Mechanism', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.mech.test' },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
  operations: { 'accounts.list': { path: '/accounts', paging: 'cursor', records: 'data', result: { data: [{ id: 'string' }] } } } });

test('a next value that is an object is invalid_response after the pages before it, and nothing more is asked', async () => {
  world.script(any, body('{"next":"c2","data":[{"id":"a"}]}'), body('{"next":{},"data":[{"id":"b"}]}'), body('{"data":[{"id":"c"}]}'));
  const seen: unknown[] = [];
  await expect((async () => { for await (const account of client(accounts, { token: 'k', fetch: world.fetch }).accounts.list()) seen.push(account); })())
    .rejects.toMatchObject({ code: 'invalid_response' });
  expect([seen, world.seen.map(call => new URL(call.url).search)]).toEqual([[{ id: 'a' }], ['', '?cursor=c2']]);
});

test('sync rejects a loop even at its deadline, then resumes from the last saved page', async () => {
  const stale = body('{"next":"A","data":[{"id":"stale"}]}');
  world.script(any, body('{"next":"A","data":[{"id":"a"}]}'), body('{"next":"B","data":[{"id":"b"}]}'),
    (request, response) => {
      vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 120_000);
      stale(request, response);
    }, body('{"next":"B","data":[{"id":"repeat"}]}'), body('{"data":[{"id":"c"}]}'));
  const saved: [string | undefined, Checkpoint | null][] = [];
  const run = () => sync({ client: client(accounts, { token: 'k', fetch: world.fetch }), operation: 'accounts.list',
    lock: memoryLock(), key: 'accounts', until: Date.now() + 60_000, from: saved.at(-1)?.[1] ?? null,
    onPage: page => {
      saved.push([page.records[0]?.id, JSON.parse(JSON.stringify(page.next)) as Checkpoint | null]);
      return Promise.resolve();
    } });
  try {
    await expect(run()).rejects.toMatchObject({ detail: 'cursor_repeated' });
  } finally {
    vi.restoreAllMocks();
  }
  await expect(run()).rejects.toMatchObject({ detail: 'cursor_repeated' });
  await expect(run()).resolves.toEqual({ done: true, next: null });
  expect(saved.map(([id, next]) => [id, next?.page ?? null])).toEqual([['a', 'A'], ['b', 'B'], ['c', null]]);
  expect(world.seen.map(call => new URL(call.url).search)).toEqual(['', '?cursor=A', '?cursor=B', '?cursor=B', '?cursor=B']);
});
