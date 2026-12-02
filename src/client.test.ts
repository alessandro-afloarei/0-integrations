import { closeSync, mkdtempSync, openAsBlob, openSync, rmSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HTTPError } from 'ky';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { defineProvider, type Entry, type Operation, type Paging } from './catalogue.js';
import { helpscout } from './catalogue/helpscout.js';
import { shopify } from './catalogue/shopify.js';
import { client, type ClientOptions } from './client.js';
import { ProviderHttpError } from './errors.js';
import { fakeFetch, fakeProvider, sequence } from './testing.js';

const BASE = 'https://api.acme.test/v1';
const acme = defineProvider({
  id: 'acme', name: 'Acme Tasks', auth: [{ kind: 'key' }], http: { baseUrl: BASE, retry: { defaultWaitMs: 0 } },
  paging: { cursor: { kind: 'cursor', next: 'meta.next', send: { query: 'cursor' } }, link: { kind: 'nextUrl', next: 'next' },
    header: { kind: 'linkHeader' } },
  operations: {
    'issues.list': { path: '/teams/{teamId}/issues', paging: 'cursor', records: 'data.items',
      params: { teamId: { in: 'path', type: 'string', required: true }, state: { in: 'query', type: 'string', enum: ['open', 'closed'] },
        limit: { in: 'query', type: 'integer' } },
      result: { data: { items: [{ id: 'string', title: 'string', 'labels?': ['string'] }] } } },
    'issues.get': { path: '/issues/{id}', notFound: 'null', params: { id: { in: 'path', type: 'string', required: true } },
      result: { id: 'string', 'assignee?': 'string', count: 'integer' } },
    'issues.create': { method: 'POST', path: '/issues', params: { title: { in: 'body', type: 'string', required: true },
      estimate: { in: 'body', type: { points: 'integer', 'unit?': 'string' } }, parent: { in: 'body', type: 'string', nullable: true },
      note: { in: 'body', type: 'string' }, status: { in: 'body', type: 'string', enum: ['open', 'closed'], nullable: true } } },
    'issues.search': { method: 'POST', kind: 'read', path: '/issues/search', params: { q: { in: 'body', type: 'string' } } },
    'issues.touch': { kind: 'write', path: '/touch' },
    'issues.delete': { method: 'DELETE', path: '/issues/{id}', params: { id: { in: 'path', type: 'string', required: true } } },
    'issues.archive': { method: 'PUT', path: '/archive', result: { ok: 'boolean' } },
    'issues.rate': { method: 'POST', path: '/rate', params: { score: { in: 'body', type: 'number' } } },
    'issues.raw': { path: '/raw', result: { raw: 'unknown' } },
    feed: { path: '/feed', paging: 'link', result: { 'next?': 'string', n: 'integer' } },
    'builds.list': { path: '/builds', paging: 'header', result: [{ id: 'string', 'number?': 'integer' }] },
    'requests.list': { path: '/requests' },
    viewer: { kind: 'read', graphql: 'query Viewer($first: Int) { viewer { id } }', params: { first: { in: 'variables', type: 'integer' } } },
  },
});
const json = (body: unknown, status = 200) => () => Response.json(body, { status });
const setup = (respond: () => Response, options: Partial<Omit<ClientOptions, 'clientId'>> = {}) => {
  const fake = fakeFetch([{ url: /https:/, respond }]);
  return { fake, api: client(acme, { token: 'k', fetch: fake.fetch, ...options }) };
};
const wire = (fake: ReturnType<typeof fakeFetch>) => fake.calls.map(({ method, url, body }) => [method, url, body]);
/** Calls an operation as an untyped caller would. */
const untyped = (method: unknown) => method as (args?: Record<string, unknown>) => unknown;
afterEach(() => { vi.unstubAllGlobals(); });

test('each parameter goes to its place; a path value is one encoded segment; an undeclared or undefined one is not sent', async () => {
  const { fake, api } = setup(json({ id: 'x', count: 1 }));
  await api.issues.get({ id: 'a/b?c#d ../e' });
  await api.issues.create({ title: 'Ship', estimate: { points: 3 }, parent: null });
  await untyped(api.issues.create)({ title: 'Ship', note: undefined, extra: 'x', estimate: { points: 1, sneaky: true } });
  await api.issues.search({ q: 'bug' });
  await api.viewer({ first: 2 });
  await api.viewer();
  expect(wire(fake)).toEqual([
    ['GET', `${BASE}/issues/a%2Fb%3Fc%23d%20..%2Fe`, ''],
    ['POST', `${BASE}/issues`, '{"title":"Ship","estimate":{"points":3},"parent":null}'],
    ['POST', `${BASE}/issues`, '{"title":"Ship","estimate":{"points":1}}'],
    ['POST', `${BASE}/issues/search`, '{"q":"bug"}'],
    ['POST', BASE, '{"query":"query Viewer($first: Int) { viewer { id } }","variables":{"first":2}}'],
    ['POST', BASE, '{"query":"query Viewer($first: Int) { viewer { id } }","variables":{}}'],
  ]);
  expect(fake.calls[0]?.headers.authorization).toBe('Bearer k');
});

test('an operation with a body parameter sends a JSON object, {} when given none; one with no body parameter sends none', async () => {
  const { fake, api } = setup(json({ ok: true }));
  await api.issues.rate();
  await api.issues.archive();
  expect(wire(fake)).toEqual([['POST', `${BASE}/rate`, '{}'], ['PUT', `${BASE}/archive`, '']]);
  expect(fake.calls[0]?.headers['content-type']).toBe('application/json');
});

/** Form parameters on a POST, under an entry whose every request names JSON. */
const former = defineProvider({ id: 'former', name: 'Former', auth: [{ kind: 'key' }],
  http: { baseUrl: BASE, headers: { 'content-type': 'application/json' } },
  operations: { 'messages.create': { method: 'POST', path: '/rooms/{room}/messages', anyOf: [['text'], ['file']],
    params: { room: { in: 'path', type: 'integer', required: true }, to: { in: 'form', type: 'integer', required: true },
      text: { in: 'form', type: 'string' }, file: { in: 'form', type: 'string' }, unread: { in: 'form', type: 'boolean' },
      extra: { in: 'form', type: 'unknown' } } } } });
const FORM = 'application/x-www-form-urlencoded;charset=UTF-8';

test("form parameters are sent as a form, each a string, its content type over the entry's and the app's", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: json({}) }]);
  await client(former, { token: 'k', fetch: fake.fetch }).messages.create({ room: 7, to: 1, text: 'x' });
  const own = client(former, { token: 'k', fetch: fake.fetch, headers: { 'content-type': 'text/plain' } });
  await own.messages.create({ room: 7, to: 2, text: 'a & b=c', unread: true, extra: 3 });
  expect(wire(fake)).toEqual([['POST', `${BASE}/rooms/7/messages`, 'to=1&text=x'],
    ['POST', `${BASE}/rooms/7/messages`, 'to=2&text=a+%26+b%3Dc&unread=true&extra=3']]);
  expect(fake.calls.map(call => call.headers['content-type'])).toEqual([FORM, FORM]);
});

test('a form parameter is a scalar, required and grouped as a body one is, all checked before anything is sent', async () => {
  const fake = fakeFetch([]);
  const create = untyped(client(former, { token: 'k', fetch: fake.fetch }).messages.create);
  for (const [args, message] of [[{ room: 7, to: 1, text: 'x', extra: { a: 1 } }, 'param_invalid: extra'],
    [{ room: 7, to: 1, text: 'x', extra: ['a'] }, 'param_invalid: extra'], [{ room: 7, to: '1', text: 'x' }, 'param_invalid: to'],
    [{ room: 7, text: 'x' }, 'param_missing: to'], [{ room: 7, to: 1, text: ' ' }, 'param_group_missing: messages.create']] as const) {
    await expect(create(args)).rejects.toThrow(new TypeError(message));
  }
  expect(fake.calls).toEqual([]);
});

test('a nullable argument with an enum sends null, and is held to its enum otherwise', async () => {
  const { fake, api } = setup(json({}));
  await api.issues.create({ title: 'Ship', status: null });
  await api.issues.create({ title: 'Ship', status: 'open' });
  await expect(untyped(api.issues.create)({ title: 'Ship', status: 'merged' })).rejects.toThrow(new TypeError('param_invalid: status'));
  expect(fake.calls.map(call => call.body)).toEqual(['{"title":"Ship","status":null}', '{"title":"Ship","status":"open"}']);
});

test('an argument the request cannot carry is a TypeError before any request', async () => {
  const { fake, api } = setup(json({}));
  for (const [args, message] of [[{}, 'param_missing: id'], [{ id: null }, 'param_missing: id'], [{ id: '..' }, 'param_invalid: id'],
    [{ id: '' }, 'param_invalid: id'], [{ id: '.' }, 'param_invalid: id'], [{ id: 7 }, 'param_invalid: id']] as const) {
    await expect(untyped(api.issues.get)(args)).rejects.toThrow(new TypeError(message));
  }
  await expect(untyped(api.issues.create)({ title: 'x', estimate: { points: 1.5 } })).rejects.toThrow(new TypeError('param_invalid: estimate'));
  for (const score of [Number.NaN, Infinity, -Infinity]) {
    await expect(api.issues.rate({ score })).rejects.toThrow(new TypeError('param_invalid: score'));
  }
  const list = api.issues.list as unknown as (args: object) => AsyncGenerator;
  await expect(list({}).next()).rejects.toThrow(new TypeError('param_missing: teamId'));
  await expect(list({ teamId: 'T', state: 'merged' }).next()).rejects.toThrow(new TypeError('param_invalid: state'));
  expect(fake.calls).toEqual([]);
});

/** Literal types: a send fixed inside an object, an author fixed in each list element, a version fixed in a header. */
const fixed = defineProvider({ id: 'fixed', name: 'Fixed', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: {
  'messages.create': { method: 'POST', path: '/drafts', params: { drafts: { in: 'body', required: true, type: { send: true, 'subject?': 'string' } } } },
  'threads.create': { method: 'POST', path: '/threads', params: { messages: { in: 'body', required: true, type: [{ actor_type: 'agent', 'text?': 'string' }] },
    kind: { in: 'body', type: 'string' }, 'x-version': { in: 'header', type: '2026-06-12', required: true } } } } });

test('a literal type fits only its value, at the top level, inside an object and in each list element; a type name stays a type', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: json({}) }]);
  const api = client(fixed, { token: 'k', fetch: fake.fetch });
  await api.messages.create({ drafts: { send: true, subject: 'Hi' } });
  await api.threads.create({ messages: [{ actor_type: 'agent', text: 'a' }, { actor_type: 'agent' }], kind: 'x', 'x-version': '2026-06-12' });
  await api.threads.create({ messages: [], 'x-version': '2026-06-12' });
  expect(wire(fake)).toEqual([['POST', `${BASE}/drafts`, '{"drafts":{"send":true,"subject":"Hi"}}'],
    ['POST', `${BASE}/threads`, '{"messages":[{"actor_type":"agent","text":"a"},{"actor_type":"agent"}],"kind":"x"}'],
    ['POST', `${BASE}/threads`, '{"messages":[]}']]);
  expect(fake.calls.map(call => call.headers['x-version'])).toEqual([undefined, '2026-06-12', '2026-06-12']);
});

test('hostile: a value beside a literal is refused before anything is sent: false, missing, the string "true", a padded string', async () => {
  const fake = fakeFetch([]);
  const api = client(fixed, { token: 'k', fetch: fake.fetch });
  for (const drafts of [{ send: false }, {}, { send: 'true' }, { send: 1 }, { subject: 'Hi' }]) {
    await expect(untyped(api.messages.create)({ drafts })).rejects.toThrow(new TypeError('param_invalid: drafts'));
  }
  for (const messages of [[{ actor_type: 'agent' }, { actor_type: 'user' }], [{ actor_type: 'agent ' }], [{}], ['agent']]) {
    await expect(untyped(api.threads.create)({ messages, 'x-version': '2026-06-12' })).rejects.toThrow(new TypeError('param_invalid: messages'));
  }
  for (const version of ['2026-06-13', ' 2026-06-12', 20260612]) {
    await expect(untyped(api.threads.create)({ messages: [], 'x-version': version })).rejects.toThrow(new TypeError('param_invalid: x-version'));
  }
  expect(fake.calls).toEqual([]);
});

test('a boolean literal goes where a boolean goes, sent as its text: in a query and in a header', async () => {
  const flagged = defineProvider({ id: 'flagged', name: 'Flagged', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: {
    'items.list': { path: '/items', params: { inbox: { in: 'query', type: true, required: true }, 'x-flag': { in: 'header', type: false, required: true } } } } });
  const fake = fakeFetch([{ url: /https:/, respond: json({}) }]);
  const api = client(flagged, { token: 'k', fetch: fake.fetch });
  await api.items.list({ inbox: true, 'x-flag': false });
  await expect(untyped(api.items.list)({ inbox: false, 'x-flag': false })).rejects.toThrow(new TypeError('param_invalid: inbox'));
  await expect(untyped(api.items.list)({ inbox: true, 'x-flag': 'false' })).rejects.toThrow(new TypeError('param_invalid: x-flag'));
  expect(fake.calls.map(call => [call.url, call.headers['x-flag']])).toEqual([[`${BASE}/items?inbox=true`, 'false']]);
});

test('hostile: a hole in a list is an element, checked as one: a literal element left out is refused', async () => {
  const fake = fakeFetch([]);
  const messages = new Array<{ actor_type: 'agent' }>(2);
  messages[1] = { actor_type: 'agent' };
  await expect(client(fixed, { token: 'k', fetch: fake.fetch }).threads.create({ messages, 'x-version': '2026-06-12' }))
    .rejects.toThrow(new TypeError('param_invalid: messages'));
  expect(fake.calls).toEqual([]);
});

test("Help Scout's create keeps a thread's `draft` as given, so a call that saves a draft never sends a reply", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: json({}) }]);
  await client(helpscout, { token: 'k', fetch: fake.fetch }).conversations.create({ subject: 'Hi', type: 'email', mailboxId: 1,
    status: 'active', customer: { email: 'ana@example.test' }, threads: [{ type: 'reply', text: 'Hello', draft: true }] });
  expect(JSON.parse(fake.calls[0]?.body ?? '{}')).toMatchObject({ threads: [{ type: 'reply', text: 'Hello', draft: true }] });
});

test("Shopify's 200 holding `errors` fails: THROTTLED is rate_limited, and ACCESS_DENIED beside an empty page is no empty shop", async () => {
  const errors = (code: string, data: unknown) => json({ errors: [{ message: code, extensions: { code } }], data });
  const page = { products: { nodes: [], pageInfo: { hasNextPage: false } } };
  const walk = (respond: () => Response) => client(shopify, { token: 't', values: { shop: 'acme' }, fetch: fakeFetch([{ url: /https:/, respond }]).fetch })
    .products.list({ first: 5 }).next();
  await expect(walk(errors('THROTTLED', null))).rejects.toMatchObject({ code: 'rate_limited', status: 200, detail: 'THROTTLED' });
  await expect(walk(errors('ACCESS_DENIED', page))).rejects.toMatchObject({ code: 'request_failed', status: 200, detail: 'ACCESS_DENIED' });
});

test('hostile: an own `__proto__` key beside a literal is read by the declared keys only', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: json({}) }]);
  await untyped(client(fixed, { token: 'k', fetch: fake.fetch }).messages.create)(
    { drafts: JSON.parse('{"__proto__":{"send":false,"to":"x"},"send":true}') as unknown });
  expect(wire(fake)).toEqual([['POST', `${BASE}/drafts`, '{"drafts":{"send":true}}']]);
});

test('an answer keeps its declared keys; a key? missing or null is absent; anything else out of shape is invalid_response', async () => {
  const { api } = setup(sequence(json({ id: 'x', count: 2, assignee: null, secret: 's' }), json({ id: 'x', count: 2.5 }), json({ count: 1 })));
  expect(await api.issues.get({ id: 'x' })).toStrictEqual({ id: 'x', count: 2 });
  await expect(api.issues.get({ id: 'x' })).rejects.toEqual(new ProviderHttpError('invalid_response', null));
  await expect(api.issues.get({ id: 'x' })).rejects.toEqual(new ProviderHttpError('invalid_response', null));
  // A required 'unknown' key takes any value, null included, but must be there.
  const raw = setup(sequence(json({ raw: null }), json({ raw: [1, { a: 2 }] }), json({})));
  expect(await raw.api.issues.raw()).toStrictEqual({ raw: null });
  expect(await raw.api.issues.raw()).toStrictEqual({ raw: [1, { a: 2 }] });
  await expect(raw.api.issues.raw()).rejects.toEqual(new ProviderHttpError('invalid_response', null));
});

const answered = (status: number, body: string | null = null) => () => new Response(body, { status });

test('an operation with no result answers null for any 2xx with an empty body: a 202, a 201, whitespace, a 204', async () => {
  const { fake, api } = setup(sequence(answered(202), answered(201), answered(200, '   \n'), answered(204), answered(204)));
  expect(await api.issues.create({ title: 'a' })).toBeNull();
  expect(await api.issues.create({ title: 'b' })).toBeNull();
  expect(await api.issues.rate({ score: 1 })).toBeNull();
  expect(await api.requests.list()).toBeNull();
  expect(await api.issues.delete({ id: 'x' })).toBeNull();
  expect(wire(fake).map(([method]) => method)).toEqual(['POST', 'POST', 'POST', 'GET', 'DELETE']);
});

test('a body that is no JSON, or an empty 2xx to an operation with a result, is invalid_response; an error status throws', async () => {
  const { api } = setup(sequence(answered(202, '<html>proxy</html>'), answered(202), answered(204), answered(403)));
  await expect(api.issues.create({ title: 'a' })).rejects.toMatchObject({ code: 'invalid_response', status: 202 });
  await expect(api.issues.archive()).rejects.toMatchObject({ code: 'invalid_response', status: 202 });
  await expect(api.issues.archive()).rejects.toMatchObject({ code: 'invalid_response', status: 204 });
  await expect(api.issues.delete({ id: 'x' })).rejects.toMatchObject({ code: 'rejected', status: 403 });
});

test("hostile: an empty 2xx the entry's errors.failed marks still throws; a paged list's empty page is invalid_response", async () => {
  const failing = defineProvider({ id: 'failing', name: 'Failing', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    errors: { failed: { status: 200 } }, operations: { 'mail.send': { method: 'POST', path: '/send' } } });
  const fake = fakeFetch([{ url: /https:/, respond: answered(200) }]);
  await expect(client(failing, { token: 'k', fetch: fake.fetch }).mail.send()).rejects.toMatchObject({ code: 'request_failed', status: 200 });
  const { api } = setup(answered(200));
  await expect(api.issues.list({ teamId: 'T' }).next()).rejects.toMatchObject({ code: 'invalid_response', status: 200 });
});

test('notFound: null answers a 404 with null; any other operation keeps not_found', async () => {
  const { api } = setup(json({ message: 'nope' }, 404));
  expect(await api.issues.get({ id: 'x' })).toBeNull();
  await expect(api.issues.create({ title: 'x' })).rejects.toMatchObject({ code: 'not_found', status: 404 });
});

// A provider whose reads answer an empty 204 when there is nothing; a header it sets on any answer marks a failure.
const quiet = defineProvider({ id: 'quiet', name: 'Quiet', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
  errors: { failed: { header: 'x-failed' }, rules: [{ when: { header: 'x-failed', equals: 'limit' }, code: 'rate_limited' }] },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } },
    counted: { kind: 'page', send: { query: 'page' }, list: 'items', total: { pages: 'pages' } } },
  operations: {
    'items.get': { path: '/items/{id}', noContent: 'null', notFound: 'null', params: { id: { in: 'path', type: 'string', required: true } },
      result: { id: 'string' } },
    'items.list': { path: '/items', paging: 'cursor', records: 'items', noContent: 'null', result: { 'next?': 'string', items: [{ id: 'string' }] } },
    'items.counted': { path: '/counted', paging: 'counted', records: 'items', noContent: 'null', result: { items: [{ id: 'string' }], pages: 'integer' } },
  } });
const quietly = (...answers: (() => Response)[]) => {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(...answers) }]);
  return { fake, api: client(quiet, { token: 'k', fetch: fake.fetch }) };
};
/** A 204 that carries a body, as an app's own fetch may hand one over: the constructor refuses one, so a 200 relabelled. */
const bodied204 = (body: string) => () => Object.defineProperty(new Response(body), 'status', { value: 204 });

test('noContent: an empty 204 answers null whatever the result; an empty 200 is invalid_response; a 204 with a body is read as any body', async () => {
  const { fake, api } = quietly(answered(204), answered(200), bodied204('{"id":"a","x":1}'), bodied204('<html>'), json({ message: 'gone' }, 404));
  expect(await api.items.get({ id: 'a' })).toBeNull();
  await expect(api.items.get({ id: 'a' })).rejects.toMatchObject({ code: 'invalid_response', status: 200 });
  expect(await api.items.get({ id: 'a' })).toEqual({ id: 'a' });
  await expect(api.items.get({ id: 'a' })).rejects.toMatchObject({ code: 'invalid_response', status: 204 });
  // `notFound` beside it: a 404 answers null too.
  expect(await api.items.get({ id: 'a' })).toBeNull();
  expect(fake.calls).toHaveLength(5);
});

test('hostile: an empty 204 an error rule marks is that error, unpaged and in a walk', async () => {
  const marked = () => new Response(null, { status: 204, headers: { 'x-failed': 'limit' } });
  const { fake, api } = quietly(marked, marked);
  await expect(api.items.get({ id: 'a' })).rejects.toMatchObject({ code: 'rate_limited', status: 204 });
  await expect(api.items.list().next()).rejects.toMatchObject({ code: 'rate_limited', status: 204 });
  expect(fake.calls).toHaveLength(2);
});

test('noContent: in a walk an empty 204 is a page with no records that ends it, on page one, after a cursor, and before a count', async () => {
  const read = async (items: AsyncIterable<unknown>) => { const seen = []; for await (const item of items) seen.push(item); return seen; };
  const first = quietly(answered(204));
  await expect(read(first.api.items.list())).resolves.toEqual([]);
  expect(first.fake.calls).toHaveLength(1);
  const second = quietly(json({ next: 'c2', items: [{ id: 'a' }] }), answered(204));
  await expect(read(second.api.items.list())).resolves.toEqual([{ id: 'a' }]);
  expect(wire(second.fake).map(([, url]) => url)).toEqual([`${BASE}/items`, `${BASE}/items?cursor=c2`]);
  // Any other empty 2xx is no page: an empty 200 after a cursor is invalid_response, not the walk's end.
  const emptied = quietly(json({ next: 'c2', items: [{ id: 'a' }] }), answered(200));
  await expect(read(emptied.api.items.list())).rejects.toMatchObject({ code: 'invalid_response', status: 200 });
  expect(emptied.fake.calls).toHaveLength(2);
  // A 204 that carries records is read as a page.
  const bodied = quietly(json({ next: 'c2', items: [{ id: 'a' }] }), bodied204('{"items":[{"id":"b"}]}'));
  await expect(read(bodied.api.items.list())).resolves.toEqual([{ id: 'a' }, { id: 'b' }]);
  expect(bodied.fake.calls).toHaveLength(2);
  // Three pages counted, the second an empty 204: no count to compare, so the walk ends.
  const counted = quietly(json({ items: [{ id: 'a' }], pages: 3 }), answered(204));
  await expect(read(counted.api.items.counted())).resolves.toEqual([{ id: 'a' }]);
  expect(counted.fake.calls).toHaveLength(2);
  // A raw walk never reads the key: its empty 204 is invalid_response.
  await expect(read(quietly(answered(204)).api.paginate('cursor', '/items'))).rejects.toMatchObject({ code: 'invalid_response', status: 204 });
});

test("an app's `noContent` off a read with a result is refused when its client is built", () => {
  const entry = (op: object) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: { op } }) as Entry;
  for (const op of [{ path: '/a', noContent: 'null' }, { method: 'POST', path: '/a', noContent: 'null', result: {} },
    { kind: 'write', path: '/a', noContent: 'null', result: {} }, { kind: 'delete', path: '/a', noContent: 'null', result: {} },
    { graphql: 'query { a }', noContent: 'null', result: {} }, { path: '/a', noContent: 'null', result: 'bytes' }]) {
    expect(() => client(entry(op), { token: 'k' })).toThrow(new TypeError('no_content_unplaced: op'));
  }
  expect(() => client(entry({ method: 'POST', kind: 'read', path: '/a', noContent: 'null', result: {} }), { token: 'k' })).not.toThrow();
});

test('a read is retried after a 429, a POST read included; a write never, a GET write included', async () => {
  const limited = () => sequence(json({}, 429), json({}));
  type Api = ReturnType<typeof setup>['api'];
  for (const call of [(api: Api) => api.issues.search({ q: 'x' }), (api: Api) => api.viewer(), (api: Api) => api.requests.list()]) {
    const { fake, api } = setup(limited());
    await call(api);
    expect(fake.calls).toHaveLength(2);
  }
  // A caller's signal turns the retry off, a read's included.
  for (const call of [(api: Api) => api.issues.create({ title: 'x' }), (api: Api) => api.issues.touch(),
    (api: Api) => api.issues.search({}, { signal: new AbortController().signal })]) {
    const { fake, api } = setup(limited());
    await expect(call(api)).rejects.toMatchObject({ code: 'rate_limited' });
    expect(fake.calls).toHaveLength(1);
  }
});

test('a paged operation yields its records page by page and reports each page that skipped a bad one', async () => {
  const { fake, api } = setup(sequence(
    json({ data: { items: [{ id: 'i1', title: 'One', labels: null, extra: 1 }, { id: 'bad-1' }] }, meta: { next: 'c2' } }),
    json({ data: { items: [{ id: 'i3', title: 'Three' }] }, meta: { next: 'c3' } }),
    json({ data: { items: [{ id: 'i2', title: 'Two', labels: ['a'] }, { id: 9, title: 'Nine' }, 'junk'] }, meta: {} })));
  const seen: unknown[] = [];
  const skipped: (string | null)[][] = [];
  for await (const record of api.issues.list({ teamId: 'T 1', state: 'open', limit: 10 }, { onSkipped: ids => skipped.push(ids) })) {
    seen.push(record);
  }
  expect(seen).toStrictEqual([{ id: 'i1', title: 'One' }, { id: 'i3', title: 'Three' }, { id: 'i2', title: 'Two', labels: ['a'] }]);
  expect(skipped).toEqual([['bad-1'], ['9', null]]);
  expect(fake.calls.map(call => call.url)).toEqual([`${BASE}/teams/T%201/issues?state=open&limit=10`,
    `${BASE}/teams/T%201/issues?state=open&limit=10&cursor=c2`, `${BASE}/teams/T%201/issues?state=open&limit=10&cursor=c3`]);
  const { api: broken } = setup(json({ data: { items: 'none' }, meta: {} }));
  await expect(broken.issues.list({ teamId: 'T' }).next()).rejects.toEqual(new ProviderHttpError('invalid_response', null));
});

test('walk yields each page of an operation: its records, the ids skipped and the value that resumes after it', async () => {
  const answers: Record<string, unknown> = {
    '': { data: { items: [{ id: 'i1', title: 'One', extra: 1 }, { id: 'bad-1' }] }, meta: { next: 'c2' } },
    c2: { data: { items: [{ id: 'i2', title: 'Two' }] }, meta: { next: 'c3' } },
    c3: { data: { items: [{ id: 'i3', title: 'Three' }, 'junk'] }, meta: {} } };
  /** A new client over a provider answering the page its cursor names. */
  const answering = () => {
    const fake = fakeFetch([{ url: /https:/, respond: request => Response.json(answers[new URL(request.url).searchParams.get('cursor') ?? '']) }]);
    return { fake, api: client(acme, { token: 'k', fetch: fake.fetch }) };
  };
  const { fake, api } = answering();
  const pages: unknown[] = [];
  for await (const page of api.walk('issues.list', { teamId: 'T', limit: 10 })) pages.push(page);
  const call = expect.stringMatching(/^[\da-f]{16}$/u) as string;
  expect(pages).toStrictEqual([
    { records: [{ id: 'i1', title: 'One' }], skipped: ['bad-1'], next: { page: 'c2', call }, done: false },
    { records: [{ id: 'i2', title: 'Two' }], skipped: [], next: { page: 'c3', call }, done: false },
    { records: [{ id: 'i3', title: 'Three' }], skipped: [null], next: null, done: true }]);
  // From the value stored after the first page, in a new client: the rest, from the very request the walk sent next.
  const { fake: later, api: again } = answering();
  const rest: unknown[] = [];
  const stored = JSON.parse(JSON.stringify((pages[0] as { next: unknown }).next)) as { page: string };
  for await (const page of again.walk('issues.list', { teamId: 'T', limit: 10 }, { from: stored })) rest.push(page);
  expect(rest).toStrictEqual(pages.slice(1));
  expect(wire(later)).toEqual(wire(fake).slice(1));
  // The records method reads the same pages.
  const records: unknown[] = [];
  for await (const record of answering().api.issues.list({ teamId: 'T', limit: 10 })) records.push(record);
  expect(records).toStrictEqual([{ id: 'i1', title: 'One' }, { id: 'i2', title: 'Two' }, { id: 'i3', title: 'Three' }]);
});

test('walk refuses an operation that pages nothing, or none of the entry, when called, sending nothing', () => {
  const { fake, api } = setup(json({}));
  for (const id of ['issues.get', 'issues', 'nope', 'json', 'constructor', '__proto__']) {
    expect(() => api.walk(id as 'feed')).toThrow(new TypeError(`operation_unpaged: ${id}`));
  }
  expect(fake.calls).toEqual([]);
});

test('walk takes a wrong from as a refusal, before anything is read or sent', async () => {
  const token = vi.fn(() => Promise.resolve('k'));
  const { fake, api } = setup(json({}), { token });
  for (const from of ['c2', { page: 'c2', extra: true }, { page: 'c2\nx' }]) {
    await expect(api.walk('issues.list', { teamId: 'T' }, { from: from as { page: string } }).next()).rejects.toEqual(new TypeError('from_invalid'));
  }
  await expect(api.walk('feed', {}, { from: { page: 'https://elsewhere.test/v1/feed?page=2' } }).next()).rejects.toEqual(new TypeError('from_invalid'));
  expect([fake.calls.length, token.mock.calls.length]).toEqual([0, 0]);
});

/** An entry whose key travels in the query, with a next-link list and a cursor list read by a JSON body. */
const keyed = defineProvider({
  id: 'keyed', name: 'Keyed', auth: [{ kind: 'key', send: { query: { api_key: '{token}' } } }], http: { baseUrl: BASE },
  paging: { link: { kind: 'nextUrl', next: 'next' }, cursor: { kind: 'cursor', next: 'next', send: { body: 'page.after' } } },
  operations: {
    'items.list': { path: '/teams/{teamId}/items', paging: 'link', records: 'data',
      params: { teamId: { in: 'path', type: 'string', required: true }, state: { in: 'query', type: 'string' } }, result: { data: [{ id: 'string' }], 'next?': 'string' } },
    'items.archived': { path: '/teams/{teamId}/items', paging: 'link', records: 'data',
      params: { teamId: { in: 'path', type: 'string', required: true }, state: { in: 'query', type: 'string' } }, result: { data: [{ id: 'string' }], 'next?': 'string' } },
    'notes.search': { method: 'POST', kind: 'read', path: '/notes/search', paging: 'cursor', records: 'data',
      params: { filter: { in: 'body', type: { team: 'string', 'state?': 'string' }, required: true }, meta: { in: 'body', type: 'unknown' } }, result: { data: [{ id: 'string' }], 'next?': 'string' } },
    'notes.find': { method: 'POST', kind: 'read', path: '/notes/search', paging: 'cursor', records: 'data',
      params: { filter: { in: 'body', type: { team: 'string', 'state?': 'string' }, required: true }, meta: { in: 'body', type: 'unknown' } }, result: { data: [{ id: 'string' }], 'next?': 'string' } },
  },
});
type KeyedId = 'items.list' | 'items.archived' | 'notes.search' | 'notes.find';
/** A client of `keyed` whose provider answers two pages, each next link echoing the key, and the value stored after a
 * walk of `id` with `args` read one page. */
async function keyedWalk(id: KeyedId, args: Record<string, unknown>) {
  const fake = fakeFetch([{ url: /https:/, respond: async request => {
    const second = new URL(request.url).searchParams.get('page') === '2' || (await request.clone().text()).includes('c2');
    return Response.json(second ? { data: [{ id: 'b' }] } : { data: [{ id: 'a' }], next: id.startsWith('items') ? `${request.url.split('?')[0] ?? ''}?page=2&api_key=SECRET` : 'c2' });
  } }]);
  const token = vi.fn(() => Promise.resolve('SECRET'));
  const api = client(keyed, { token, fetch: fake.fetch });
  const walk = (key: KeyedId, given: Record<string, unknown>, from: unknown = null) => api.walk(key, given as never, { from: from as null });
  for await (const page of walk(id, args)) return { fake, token, walk, stored: JSON.parse(JSON.stringify(page.next)) as unknown };
  throw new Error('no page');
}

test.each([
  ['a next-link list', 'items.list', 'items.archived', { teamId: 'A', state: 'open' }, { teamId: 'B', state: 'open' }, { teamId: 'A' }, { state: 'open', teamId: 'A' }],
  // A value of type `unknown` goes as given, its keys in the caller's order.
  ['a cursor list', 'notes.search', 'notes.find', { filter: { team: 'A', state: 'open' }, meta: { a: 1, b: { c: 1, d: 2 } } },
    { filter: { team: 'A', state: 'closed' }, meta: { a: 1, b: { c: 1, d: 2 } } }, { filter: { team: 'A' }, meta: { a: 1, b: { c: 1, d: 2 } } },
    { meta: { b: { d: 2, c: 1 }, a: 1 }, filter: { state: 'open', team: 'A' } }],
] as const)('%s: a stored value belongs to the operation and arguments that read it; another is from_invalid, sending nothing', async (_name, id, other, args, changed, fewer, reordered) => {
  const { fake, token, walk, stored } = await keyedWalk(id, args);
  const before = [fake.calls.length, token.mock.calls.length];
  for (const [key, given] of [[id, changed], [id, fewer], [other, args]] as const) {
    await expect(walk(key, given, stored).next()).rejects.toEqual(new TypeError('from_invalid'));
  }
  expect([fake.calls.length, token.mock.calls.length]).toEqual(before);
  // The same call, its keys in another order (as a database may hand them back), reads on from page two.
  const rest: unknown[] = [];
  for await (const page of walk(id, reordered, stored)) rest.push(page);
  expect(rest).toStrictEqual([{ records: [{ id: 'b' }], skipped: [], next: null, done: true }]);
});

test('a next link that echoes a query credential is stored without it, and a walk read on from it sends the key once', async () => {
  const { fake, walk, stored } = await keyedWalk('items.list', { teamId: 'A' });
  expect(JSON.stringify(stored)).not.toContain('SECRET');
  expect(stored).toMatchObject({ page: `${BASE}/teams/A/items?page=2` });
  const rest: unknown[] = [];
  for await (const page of walk('items.list', { teamId: 'A' }, stored)) rest.push(page);
  expect(rest).toStrictEqual([{ records: [{ id: 'b' }], skipped: [], next: null, done: true }]);
  const sent = fake.calls.at(-1)?.url ?? '';
  expect([sent.split('SECRET').length - 1, new URL(sent).searchParams.getAll('api_key')]).toEqual([1, ['SECRET']]);
  // A stored link that holds a key is none a walk writes.
  await expect(walk('items.list', { teamId: 'A' }, { ...stored as object, page: `${BASE}/teams/A/items?page=2&api_key=evil` }).next())
    .rejects.toEqual(new TypeError('from_invalid'));
});

/** A provider of `keyed`'s cursor list: two pages, the second asked for with the cursor `c2`. */
const twoNotes = () => fakeFetch([{ url: /https:/, respond: async request => Response.json((await request.clone().text()).includes('c2')
  ? { data: [{ id: 'b' }] } : { data: [{ id: 'a' }], next: 'c2' }) }]);
/** The first page's `next` of a walk of `notes.search` with `args` on `entry`, as an app's database gives it back. */
async function firstNext(entry: Entry, options: Parameters<typeof client<Entry>>[1], args: Record<string, unknown>) {
  for await (const page of client(entry, options).walk('notes.search', args as never)) return JSON.parse(JSON.stringify(page.next)) as unknown;
  throw new Error('no page');
}

test('a stored value belongs to the entry and the base it read: another host of a typed-host entry, or another entry, is from_invalid, sending nothing', async () => {
  const hosted = { ...keyed, id: 'hosted', fields: [{ name: 'host', title: 'Host' }], http: { baseUrl: 'https://{host}/v1', host: '*' } } as Entry;
  const fake = twoNotes();
  const token = vi.fn(() => Promise.resolve('k'));
  const on = (entry: Entry, host?: string) => ({ token, fetch: fake.fetch, ...host !== undefined && { values: { host } } });
  const args = { filter: { team: 'A' } };
  const stored = await firstNext(hosted, on(hosted, 'one.acme.test'), args);
  // Another entry with an operation of the same id on the same base: a value `keyed` stored.
  const own = await firstNext(keyed, on(keyed), args);
  const counted = [fake.calls.length, token.mock.calls.length];
  for (const [entry, host, from] of [[hosted, 'two.acme.test', stored], [keyed, undefined, stored], [{ ...keyed, id: 'twin' } as Entry, undefined, own]] as const) {
    await expect(client(entry, on(entry, host)).walk('notes.search', args, { from: from as null }).next()).rejects.toEqual(new TypeError('from_invalid'));
  }
  expect([fake.calls.length, token.mock.calls.length]).toEqual(counted);
  // The same entry on the same host reads on.
  const rest: unknown[] = [];
  for await (const page of client(hosted, on(hosted, 'one.acme.test')).walk('notes.search', args as never, { from: stored as null })) rest.push(page);
  expect(rest).toStrictEqual([{ records: [{ id: 'b' }], skipped: [], next: null, done: true }]);
});

/** `keyed` with a tenant header filled from a plain field, and a secret field no request reads. */
const tenanted = { ...keyed, id: 'tenanted', fields: [{ name: 'tenant', title: 'Tenant' }, { name: 'password', title: 'Password', secret: true }],
  http: { baseUrl: BASE, headers: { 'x-tenant-id': '{tenant}' } } } as Entry;

test('a stored value belongs to the connection\'s plain values: another tenant named in a header is from_invalid, sending nothing', async () => {
  const fake = twoNotes();
  const token = vi.fn(() => Promise.resolve('k'));
  const on = (tenant: string) => ({ token, fetch: fake.fetch, values: { tenant } });
  const args = { filter: { team: 'A' } };
  const stored = await firstNext(tenanted, on('A'), args);
  const counted = [fake.calls.length, token.mock.calls.length];
  await expect(client(tenanted, on('B')).walk('notes.search', args as never, { from: stored as null }).next()).rejects.toEqual(new TypeError('from_invalid'));
  expect([fake.calls.length, token.mock.calls.length]).toEqual(counted);
  const rest: unknown[] = [];
  for await (const page of client(tenanted, on('A')).walk('notes.search', args as never, { from: stored as null })) rest.push(page);
  expect([rest, fake.calls.map(call => call.headers['x-tenant-id'])]).toStrictEqual([[{ records: [{ id: 'b' }], skipped: [], next: null, done: true }], ['A', 'A']]);
});

test('the known limit: a stored value cannot tell two accounts with the same plain values and other secrets apart, and holds nothing of a secret', async () => {
  const fake = twoNotes();
  const account = (secret: string) => ({ token: `TOKEN-${secret}`, fetch: fake.fetch, values: { tenant: 'A', password: `PASSWORD-${secret}` } });
  const args = { filter: { team: 'A' } };
  const [one, two] = [await firstNext(tenanted, account('ONE'), args), await firstNext(tenanted, account('TWO'), args)];
  expect(two).toStrictEqual(one); // nothing in it depends on a secret, so it holds none and no digest of one
  expect(JSON.stringify(one)).not.toMatch(/TOKEN|PASSWORD/u);
  const rest: unknown[] = [];
  for await (const page of client(tenanted, account('TWO')).walk('notes.search', args as never, { from: one as null })) rest.push(page);
  expect(rest).toStrictEqual([{ records: [{ id: 'b' }], skipped: [], next: null, done: true }]);
});

test('a stored value belongs to the paging shape it was read under: page numbers resumed as offsets are from_invalid, sending nothing', async () => {
  const numbered = defineProvider({ id: 'numbered', name: 'Numbered', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    paging: { list: { kind: 'page', send: { query: 'at' }, list: 'data' } },
    operations: { 'items.list': { path: '/items', paging: 'list', records: 'data', result: { data: [{ id: 'string' }] } } } });
  const offsets = { ...numbered, paging: { list: { kind: 'offset', send: { query: 'at' }, list: 'data' } } } as Entry;
  const fake = fakeFetch([{ url: /https:/, respond: request => Response.json({ data: new URL(request.url).searchParams.has('at') ? [] : [{ id: 'a' }] }) }]);
  let stored: unknown;
  for await (const page of client(numbered, { token: 'k', fetch: fake.fetch }).walk('items.list')) { stored = JSON.parse(JSON.stringify(page.next)); break; }
  expect(stored).toMatchObject({ page: '2' });
  await expect(client(offsets, { token: 'k', fetch: fake.fetch }).walk('items.list', {}, { from: stored as null }).next()).rejects.toEqual(new TypeError('from_invalid'));
  expect(fake.calls).toHaveLength(1);
  const rest: unknown[] = [];
  for await (const page of client(numbered, { token: 'k', fetch: fake.fetch }).walk('items.list', {}, { from: stored as null })) rest.push(page);
  expect([rest, fake.calls.at(-1)?.url]).toStrictEqual([[{ records: [], skipped: [], next: null, done: true }], `${BASE}/items?at=2`]);
});

/** `keyed` as a later version may declare it, its `notes.search` edited. */
const search = keyed.operations['notes.search'];
const edited = (op: Operation) => ({ ...keyed, operations: { ...keyed.operations, 'notes.search': op } }) as Entry;

test.each([
  ['a parameter marked as sent on the first page only', { ...search, params: { ...search.params, meta: { ...search.params.meta, firstPage: true } } }],
  ['a parameter moved between the query and the body', { ...search, params: { ...search.params, meta: { in: 'query', type: 'unknown' } } }],
  // Neither changes a request; any edit of the operation starts its walks again, as an upgrade that made it would.
  ['a parameter\'s description', { ...search, params: { ...search.params, meta: { ...search.params.meta, description: 'Anything.' } } }],
  ['the answer\'s declared shape', { ...search, result: { data: [{ id: 'string', 'title?': 'string' }], 'next?': 'string' } }],
] as const)('a stored value belongs to the operation as the entry declares it: %s, either way, is from_invalid, sending nothing', async (_name, op) => {
  const fake = twoNotes();
  const token = vi.fn(() => Promise.resolve('k'));
  const args = { filter: { team: 'A' } }; // the same first request under both versions
  for (const [before, after] of [[keyed, edited(op)], [edited(op), keyed]] as const) {
    const stored = await firstNext(before, { token, fetch: fake.fetch }, args);
    const counted = [fake.calls.length, token.mock.calls.length];
    await expect(client(after, { token, fetch: fake.fetch }).walk('notes.search', args as never, { from: stored as null }).next()).rejects.toEqual(new TypeError('from_invalid'));
    expect([fake.calls.length, token.mock.calls.length]).toEqual(counted);
  }
  expect(new Set(fake.calls.map(call => `${call.url} ${call.body}`)).size).toBe(1);
});

test('a stored value resumes on the same entry loaded again: through JSON, every object\'s keys in reverse order', async () => {
  const reversed = (_key: string, value: unknown) => (value !== null && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).reverse()) : value);
  const again = JSON.parse(JSON.stringify(keyed), reversed) as Entry;
  expect(Object.keys(again.operations?.['notes.search'] ?? {})).toEqual(Object.keys(search).reverse());
  const fake = twoNotes();
  const stored = await firstNext(keyed, { token: 'k', fetch: fake.fetch }, { filter: { team: 'A' } });
  const rest: unknown[] = [];
  for await (const page of client(again, { token: 'k', fetch: fake.fetch }).walk('notes.search', { filter: { team: 'A' } } as never, { from: stored as null })) rest.push(page);
  expect(rest).toStrictEqual([{ records: [{ id: 'b' }], skipped: [], next: null, done: true }]);
});

test('a stored value resumes on its host in any letter case, a next link stored as the request is sent', async () => {
  const hosted = { ...keyed, id: 'hosted', fields: [{ name: 'host', title: 'Host' }], http: { baseUrl: 'https://{host}/v1', host: '*' } } as Entry;
  const fake = fakeFetch([{ url: /https:/, respond: async request => {
    const second = new URL(request.url).searchParams.get('page') === '2' || (await request.clone().text()).includes('c2');
    return Response.json(second ? { data: [{ id: 'b' }] } : { data: [{ id: 'a' }], next: request.method === 'GET' ? `${request.url.split('?')[0] ?? ''}?page=2` : 'c2' });
  } }]);
  const on = (host: string) => client(hosted, { token: 'k', fetch: fake.fetch, values: { host } });
  for (const [id, args] of [['items.list', { teamId: 'A' }], ['notes.search', { filter: { team: 'A' } }]] as const) {
    for (const [stored, resumed] of [['ONE.acme.test', 'one.acme.test'], ['one.acme.test', 'One.Acme.Test']] as const) {
      let next: unknown;
      for await (const page of on(stored).walk(id, args as never)) { next = JSON.parse(JSON.stringify(page.next)); break; }
      if (id === 'items.list') expect(next).toMatchObject({ page: 'https://one.acme.test/v1/teams/A/items?page=2' });
      const rest: unknown[] = [];
      for await (const page of on(resumed).walk(id, args as never, { from: next as null })) rest.push(page);
      expect(rest).toStrictEqual([{ records: [{ id: 'b' }], skipped: [], next: null, done: true }]);
    }
  }
});

test('a trailing slash on the base changes a stored value\'s call only where it changes the request: never after a path, always on a GraphQL base', async () => {
  const rest = fakeFetch([{ url: /https:/, respond: async request => Response.json((await request.clone().text()).includes('c2') ? { data: [{ id: 'b' }] } : { data: [{ id: 'a' }], next: 'c2' }) }]);
  const [slashed, bare] = [await firstNext(keyed, { token: 'k', fetch: rest.fetch, baseUrl: `${BASE}/` }, { filter: { team: 'A' } }),
    await firstNext(keyed, { token: 'k', fetch: rest.fetch }, { filter: { team: 'A' } })];
  expect([rest.calls[0]?.url, slashed]).toStrictEqual([rest.calls[1]?.url, bare]); // the same request, the same call
  const page = (cursor: string | null, id: string) => () => Response.json({ data: { boards: [{ items_page: { cursor, items: [{ id }] } }] } });
  const graphql = fakeFetch([{ url: /https:/, respond: sequence(page('c2', 'a'), page('c2', 'a')) }]);
  const stored: unknown[] = [];
  for (const baseUrl of ['https://api.boards.test/v2/', 'https://api.boards.test/v2']) {
    for await (const { next } of client(boards, { token: 'k', fetch: graphql.fetch, baseUrl }).walk('items.list')) { stored.push(JSON.parse(JSON.stringify(next))); break; }
  }
  expect(graphql.calls.map(call => call.url)).toEqual(['https://api.boards.test/v2/', 'https://api.boards.test/v2']); // two requests
  for (const [baseUrl, from] of [['https://api.boards.test/v2', stored[0]], ['https://api.boards.test/v2/', stored[1]]] as const) {
    await expect(client(boards, { token: 'k', fetch: graphql.fetch, baseUrl }).walk('items.list', {}, { from: from as null }).next()).rejects.toEqual(new TypeError('from_invalid'));
  }
  expect(graphql.calls).toHaveLength(2);
});

test('an argument is read once, as the paged method reads it, and its first read is the body sent and the call stored', async () => {
  let reads = 0;
  const meta = { get n() { reads += 1; return reads; } };
  const fake = twoNotes();
  const api = client(keyed, { token: 'k', fetch: fake.fetch });
  const records: unknown[] = [];
  for await (const record of api.notes.search({ filter: { team: 'A' }, meta })) records.push(record);
  expect(records).toEqual([{ id: 'a' }, { id: 'b' }]);
  expect([reads, fake.calls.map(call => (JSON.parse(call.body) as { meta: unknown }).meta)]).toEqual([1, [{ n: 1 }, { n: 1 }]]);
  reads = 0;
  const stored = await firstNext(keyed, { token: 'k', fetch: fake.fetch }, { filter: { team: 'A' }, meta });
  expect([reads, JSON.parse(fake.calls.at(-1)?.body ?? '')]).toEqual([1, { filter: { team: 'A' }, meta: { n: 1 } }]);
  await expect(api.walk('notes.search', { filter: { team: 'A' }, meta: { n: 2 } }, { from: stored as null }).next()).rejects.toEqual(new TypeError('from_invalid'));
  const rest: unknown[] = [];
  for await (const page of api.walk('notes.search', { filter: { team: 'A' }, meta: { n: 1 } }, { from: stored as null })) rest.push(page);
  expect(rest).toStrictEqual([{ records: [{ id: 'b' }], skipped: [], next: null, done: true }]);
});

test('a stored value resumes its call after the arguments and the value went through JSON: nested objects, lists, undefined members, numbers, dates', async () => {
  const args = { filter: { team: 'A', state: undefined }, meta: { list: [1, { b: 2, a: [] }], at: new Date(0), day: '2026-12-01', n: 1.5, big: 12345678901234567890,
    gone: undefined, nested: { z: { y: 'x', w: null } } } };
  const fake = twoNotes();
  const stored = await firstNext(keyed, { token: 'k', fetch: fake.fetch }, args);
  const rest: unknown[] = [];
  for await (const page of client(keyed, { token: 'k', fetch: fake.fetch }).walk('notes.search', JSON.parse(JSON.stringify(args)) as never, { from: stored as null })) rest.push(page);
  expect(rest).toStrictEqual([{ records: [{ id: 'b' }], skipped: [], next: null, done: true }]);
});

test('a paged operation without records yields each page whole, shaped by its result; a bad page fails', async () => {
  const { api } = setup(sequence(json({ next: `${BASE}/feed?page=2`, n: 1, extra: true }), json({ n: 2, next: null }), json({ n: 'three' })));
  const pages: unknown[] = [];
  for await (const page of api.feed()) pages.push(page);
  expect(pages).toStrictEqual([{ next: `${BASE}/feed?page=2`, n: 1 }, { n: 2 }]);
  await expect(api.feed().next()).rejects.toEqual(new ProviderHttpError('invalid_response', null));
});

test('a paged operation whose result is a list and that names no records yields its elements, skipping and reporting a bad one', async () => {
  const { fake, api } = setup(sequence(
    () => Response.json([{ id: 'b1', number: 1, extra: true }, { id: 7 }], { headers: { link: `<${BASE}/builds?page=2>; rel="next"` } }),
    json([{ id: 'b2' }, 'junk'])));
  const seen: unknown[] = [];
  const skipped: (string | null)[][] = [];
  for await (const build of api.builds.list({}, { onSkipped: ids => skipped.push(ids) })) seen.push(build);
  expect(seen).toStrictEqual([{ id: 'b1', number: 1 }, { id: 'b2' }]);
  expect(skipped).toEqual([['7'], [null]]);
  expect(fake.calls.map(call => call.url)).toEqual([`${BASE}/builds`, `${BASE}/builds?page=2`]);
  const { api: broken } = setup(json({ builds: [] }));
  await expect(broken.builds.list().next()).rejects.toEqual(new ProviderHttpError('invalid_response', null));
});

test('json and request are authenticated, classified and carry no provider body; paginate walks a declared shape', async () => {
  const { fake, api } = setup(sequence(json({ ok: 1 }), json({ error: 'token k is bad' }, 403), json({}, 202),
    json({ meta: { next: 'c2' } }), json({ meta: {} })));
  expect(await api.json('/self')).toEqual({ ok: 1 });
  const refused = await api.json('/self').catch((error: unknown) => error);
  expect(refused).toEqual(new ProviderHttpError('rejected', 403));
  expect(JSON.stringify(refused)).not.toContain('bad');
  expect((await api.request('/jobs', { method: 'POST' })).status).toBe(202);
  const pages: unknown[] = [];
  for await (const page of api.paginate('cursor', '/issues')) pages.push(page);
  expect(pages).toEqual([{ meta: { next: 'c2' } }, { meta: {} }]);
  expect(fake.calls.map(call => call.headers.authorization)).toEqual(Array(5).fill('Bearer k'));
  expect(() => client(acme as Entry, { token: 'k' }).paginate('offset', '/issues')).toThrow(new TypeError('paging_unknown: offset'));
});

test('a string token and a function token send the same header; a missing or blank one is refused when a call needs it', async () => {
  const one = setup(json({}));
  const two = setup(json({}), { token: () => Promise.resolve('k') });
  await one.api.json('/x');
  await two.api.json('/x');
  expect(two.fake.calls[0]?.headers).toEqual(one.fake.calls[0]?.headers);
  for (const token of [undefined, '', ' ']) {
    const { fake, api } = setup(json({}), { token });
    await expect(api.issues.get({ id: 'x' })).rejects.toThrow(new TypeError('token_missing'));
    expect(fake.calls).toEqual([]);
  }
});

test("the HTTP client's options pass through: beforeRequest once per call, baseUrl for every call and next link, the global fetch", async () => {
  const seen: string[] = [];
  const { fake, api } = setup(sequence(json({ id: 'x', count: 1 }), json({ next: 'https://api.acme.test/v2/feed?page=2' }),
    json({ next: `${BASE}/feed?page=3` })), { baseUrl: 'https://api.acme.test/v2', beforeRequest: url => { seen.push(url.pathname); } });
  await api.issues.get({ id: 'x' });
  const pages = api.paginate('link', '/feed');
  await pages.next();
  // The second page names a link off the client's base: walk refuses it before that page is yielded.
  await expect(pages.next()).rejects.toMatchObject({ code: 'invalid_response', detail: 'next_link_foreign' });
  expect(seen).toEqual(['/v2/issues/x', '/v2/feed', '/v2/feed']);
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.acme.test/v2/issues/x', 'https://api.acme.test/v2/feed',
    'https://api.acme.test/v2/feed?page=2']);
  const global = fakeFetch([{ url: /https:/, respond: json({}) }]);
  vi.stubGlobal('fetch', global.fetch);
  await client(acme, { token: 'k' }).requests.list();
  expect(global.calls.map(call => call.url)).toEqual([`${BASE}/requests`]);
});

test('a base URL with a trailing slash sends and pages as one without', async () => {
  const sent: string[][] = [];
  for (const baseUrl of ['https://api.acme.test/v2', 'https://api.acme.test/v2/']) {
    const { fake, api } = setup(sequence(json({ id: 'x', count: 1 }), json({ next: 'https://api.acme.test/v2/feed?page=2' }), json({})),
      { baseUrl });
    await api.issues.get({ id: 'x' });
    const pages: unknown[] = [];
    for await (const page of api.paginate('link', '/feed')) pages.push(page);
    expect(pages).toHaveLength(2);
    sent.push(fake.calls.map(call => call.url));
  }
  expect(sent).toEqual(Array(2).fill(['https://api.acme.test/v2/issues/x', 'https://api.acme.test/v2/feed',
    'https://api.acme.test/v2/feed?page=2']));
});

test('a path that starts with neither / nor ? is refused before the token is read or anything is sent', async () => {
  const token = vi.fn(() => Promise.resolve('k'));
  const { fake, api } = setup(json({}), { token });
  await expect(api.json('users')).rejects.toThrow(new TypeError('url_path_relative'));
  const relative = client({ ...acme, operations: { users: { path: 'users' } } }, { token, fetch: fake.fetch });
  await expect(relative.users()).rejects.toThrow(new TypeError('url_path_relative'));
  expect([fake.calls, token.mock.calls]).toEqual([[], []]);
});

test('an operation id is nested by its dots beside the raw calls', () => {
  const { api } = setup(json({}));
  expect([typeof api.requests.list, typeof api.request, typeof api.issues.get]).toEqual(['function', 'function', 'function']);
});

test("an app's operation ids that would clash are refused before anything is built", () => {
  const entry = (operations: Record<string, unknown>) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations }) as Entry;
  for (const [ids, clash] of [[['a', 'a.__proto__.__proto__.__proto__.polluted'], 'a'], [['a.b', 'a'], 'a'], [['a..b'], 'a..b'],
    [['.a'], '.a'], [['json'], 'json'], [['request.create'], 'request.create'], [['paginate'], 'paginate'], [['walk'], 'walk'], [['walk.all'], 'walk.all'], [['then'], 'then']] as const) {
    expect(() => client(entry(Object.fromEntries(ids.map(id => [id, { path: '/x' }]))), { token: 'k' }))
      .toThrow(new TypeError(`operation_clash: ${clash}`));
  }
  expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  expect(Object.keys(client(entry({ thenable: { path: '/x' }, 'then.x': { path: '/y' }, 'walks.list': { path: '/z' } }), { token: 'k' }))).toEqual(expect.arrayContaining(['then', 'walks']));
});

test("an app's entry that would send a wrong request is refused when its client is built", () => {
  const entry = (op: object) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: { op },
    paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'c' } } } }) as Entry;
  for (const [op, message] of [
    [{ path: '/a', params: { id: { in: 'path', type: 'string' } } }, 'param_unplaced: op id'],
    [{ path: '/c', paging: 'none' }, 'paging_unknown: none'],
    [{ path: '/e', paging: 'cursor', records: 'items', result: { items: 'string' } }, 'records_unshaped: op'],
    [{ path: '/f', params: { q: { in: 'body', type: 'string' } } }, 'param_unplaced: op q'],
    [{ path: '/g', paging: 'cursor', notFound: 'null' }, 'not_found_paged: op'],
    [{ method: 'GET', path: '/f', params: { q: { in: 'body', type: 'string' } } }, 'param_unplaced: op q'],
    [{ path: '/f', params: { q: { in: 'form', type: 'string' } } }, 'param_unplaced: op q'],
    [{ method: 'POST', path: '/f', params: { q: { in: 'form', type: 'string' }, r: { in: 'body', type: 'string' } } }, 'param_unplaced: op q'],
    [{ method: 'POST', path: '/f', params: { r: { in: 'body', type: 'string' }, q: { in: 'form', type: 'string' } } }, 'param_unplaced: op r'],
    [{ graphql: 'query { a }', params: { q: { in: 'form', type: 'string' } } }, 'param_unplaced: op q'],
  ] as const) expect(() => client(entry(op), { token: 'k' })).toThrow(new TypeError(message));
});

test("an app's operation with a parameter in the place its paging shape's `send` writes is refused when built", () => {
  const entry = (shape: object, place: 'query' | 'body' | 'form') => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    paging: { list: shape }, operations: { 'things.list': { method: 'POST', kind: 'read', path: '/things', paging: 'list',
      params: { at: { in: place, type: 'integer' } } } } }) as Entry;
  for (const [shape, place] of [[{ kind: 'page', send: { query: 'at' } }, 'query'], [{ kind: 'offset', send: { body: 'at' } }, 'body'],
    [{ kind: 'cursor', next: 'next', send: { query: 'at' } }, 'query'], [{ kind: 'last', next: 'cursor', send: { query: 'at' } }, 'query']] as const) {
    expect(() => client(entry(shape, place), { token: 'k' })).toThrow(new TypeError('param_paged: things.list at'));
  }
  // The same name in the other place is the caller's own.
  expect(() => client(entry({ kind: 'offset', send: { body: 'at' } }, 'query'), { token: 'k' })).not.toThrow();
  // A cursor written into a JSON body would replace a form's body from the second page on.
  const fake = fakeFetch([]);
  for (const shape of [{ kind: 'cursor', next: 'next', send: { body: 'offset' } }, { kind: 'last', next: 'id', send: { body: 'offset' } }]) {
    expect(() => client(entry(shape, 'form'), { token: 'k', fetch: fake.fetch })).toThrow(new TypeError('param_paged: things.list offset'));
  }
  expect(fake.calls).toEqual([]);
});

test("an app's GraphQL operation pages only on a `variables` shape, and a path operation never on one, refused when built", () => {
  const entry = (op: object, shape: object) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    paging: { list: shape }, operations: { 'things.list': { kind: 'read', paging: 'list', ...op } } }) as unknown as Entry;
  const graphql = { graphql: 'query Things($after: String) { things(after: $after) { id } }' };
  const variables = { kind: 'cursor', next: 'next', send: { variables: 'after' } };
  const fake = fakeFetch([]);
  for (const shape of [{ kind: 'cursor', next: 'next', send: { query: 'after' } }, { kind: 'cursor', next: 'next', send: { body: 'after' } },
    { kind: 'page', send: { query: 'page' } }, { kind: 'linkHeader' }, { kind: 'nextUrl', next: 'next' }]) {
    expect(() => client(entry(graphql, shape), { token: 'k', fetch: fake.fetch })).toThrow(new TypeError('paging_unplaced: things.list'));
  }
  expect(() => client(entry({ method: 'POST', path: '/things' }, variables), { token: 'k', fetch: fake.fetch })).toThrow(new TypeError('paging_unplaced: things.list'));
  expect(() => client(entry({ ...graphql, params: { after: { in: 'variables', type: 'string' } } }, variables), { token: 'k', fetch: fake.fetch }))
    .toThrow(new TypeError('param_paged: things.list after'));
  expect(() => client(entry(graphql, variables), { token: 'k', fetch: fake.fetch })).not.toThrow();
  expect(fake.calls).toEqual([]);
});

test("an app's operation whose body parameter holds, or is no object to hold, the body path its paging writes is refused when built", () => {
  const entry = (type: object | string) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    paging: { list: { kind: 'cursor', next: 'next', send: { body: 'pagination.cursor' } } },
    operations: { 'things.list': { method: 'POST', kind: 'read', path: '/things', paging: 'list', params: { pagination: { in: 'body', type } } } } }) as Entry;
  for (const type of [{ 'cursor?': 'string' }, { cursor: 'string' }, 'unknown', 'string', ['string']]) {
    expect(() => client(entry(type), { token: 'k' })).toThrow(new TypeError('param_paged: things.list pagination'));
  }
  expect(() => client(entry({ 'page_size?': 'integer' }), { token: 'k' })).not.toThrow();
});

test('client() refuses an entry checkHosts refuses when it is built, before it reads the token it is given', () => {
  let reads = 0;
  const bent = { id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: 'https:///api.acme.test' } } as Entry;
  expect(() => client(bent, { get token() { reads++; return 'k'; } })).toThrow(new TypeError('base_host_refused: w'));
  expect(reads).toBe(0);
});

test("client() refuses an app's entry whose first sign-in declares its own part, before it reads the token or sends", async () => {
  let reads = 0;
  const fake = fakeFetch([{ url: /./u, respond: json({}) }]);
  for (const own of [{ http: { baseUrl: 'https://{host}/api', host: '*' } }, { fields: [] }, { identify: { request: { path: '/me' } } }]) {
    const first = { id: 'first', name: 'First', http: { baseUrl: BASE }, auth: [{ kind: 'key', ...own }] } as unknown as Entry;
    expect(() => client(first, { get token() { reads++; return 'k'; }, fetch: fake.fetch })).toThrow(new TypeError('sign_in_own_first: first'));
  }
  const later = { id: 'later', name: 'Later', http: { baseUrl: BASE }, operations: { me: { path: '/me' } },
    auth: [{ kind: 'oauth2', authorizeUrl: `${BASE}/a`, tokenUrl: `${BASE}/t` }, { kind: 'key', http: { baseUrl: 'https://{host}/api', host: '*' } }] } as Entry;
  // Used whole, a later sign-in's part is never read: a value only that part declares is refused, and nothing is sent.
  expect(() => client(later, { get token() { reads++; return 'k'; }, fetch: fake.fetch, values: { host: 'evil.test' } }))
    .toThrow(new TypeError('value_undeclared: later host'));
  await (client(later, { token: 'k', fetch: fake.fetch }) as unknown as { me: () => Promise<unknown> }).me();
  expect([reads, fake.calls.map(call => call.url)]).toEqual([0, [`${BASE}/me`]]);
});

test("an operation whose path's own query names the key its paging writes is refused when built; another key is the path's own", () => {
  const entry = (path: string) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    paging: { offset: { kind: 'offset', send: { query: 'offset' } } }, operations: { 'things.list': { path, paging: 'offset' } } }) as Entry;
  expect(() => client(entry('/things?offset=2'), { token: 'k' })).toThrow(new TypeError('param_paged: things.list offset'));
  // Read as the request reads it: a second `?` belongs to the first value, so `offset` is still a key.
  expect(() => client(entry('/things?q=a?b&offset=2'), { token: 'k' })).toThrow(new TypeError('param_paged: things.list offset'));
  expect(() => client(entry('/things?api-version=7.1'), { token: 'k' })).not.toThrow();
  // Read as the request builds it, the path appended to the base: `//` starts no authority.
  expect(() => client(entry('//catalog:archive/items?view=recent'), { token: 'k' })).not.toThrow();
  expect(() => client(entry('//x/items?offset=2'), { token: 'k' })).toThrow(new TypeError('param_paged: things.list offset'));
});

test("an app's operation on an `offset` or `last` shape whose `records` is not the shape's `list` is refused when built", () => {
  for (const shape of [{ kind: 'offset', send: { query: 'offset' }, list: 'items' }, { kind: 'last', next: 'id', send: { query: 'after' }, list: 'items' }]) {
    const entry = { id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, paging: { list: shape },
      operations: { 'things.list': { path: '/things', paging: 'list', records: 'data', result: { data: ['string'], items: ['string'] } } } } as Entry;
    expect(() => client(entry, { token: 'k' })).toThrow(new TypeError('records_unpaged: things.list'));
  }
});

test("an app's operation on a `page` shape reads its records at the shape's `list`, or is refused when built", async () => {
  const entry = (list: string | undefined, op: object) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    paging: { page: { kind: 'page', send: { query: 'page' }, ...(list === undefined ? {} : { list }) },
      cursor: { kind: 'cursor', next: 'next', send: { query: 'c' } } },
    operations: { 'things.list': { path: '/things', ...op } } }) as Entry;
  const things = async (built: Entry, ...pages: unknown[]) => {
    const fake = fakeFetch([{ url: /https:/, respond: sequence(...pages.map(page => json(page))) }]);
    const api = client(built, { token: 'k', fetch: fake.fetch }) as unknown as { things: { list: () => AsyncIterable<unknown> } };
    const seen: unknown[] = [];
    for await (const thing of api.things.list()) seen.push(thing);
    return seen;
  };
  expect(() => client(entry('items', { paging: 'page', records: 'data', result: { data: ['string'], items: ['string'] } }), { token: 'k' }))
    .toThrow(new TypeError('records_unpaged: things.list'));
  expect(() => client(entry(undefined, { paging: 'page', records: 'items', result: { items: ['string'] } }), { token: 'k' }))
    .toThrow(new TypeError('records_unpaged: things.list'));
  await expect(things(entry('items', { paging: 'page', records: 'items', result: { items: ['string'] } }), { items: ['a'] }, { items: [] }))
    .resolves.toEqual(['a']);
  await expect(things(entry(undefined, { paging: 'page', result: ['string'] }), ['a', 'b'], [])).resolves.toEqual(['a', 'b']);
  await expect(things(entry('items', { paging: 'cursor', records: 'data', result: { data: ['string'] } }), { data: ['a'] }))
    .resolves.toEqual(['a']);
});

test("a wrong argument to an app's entry is a TypeError when the call is made, before anything is sent", async () => {
  const wrong = { id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: {
    lost: { path: '/b/{id}' }, flat: { path: '/d', params: { ids: { in: 'query', type: ['string'] } } } } } as const satisfies Entry;
  const fake = fakeFetch([]);
  const api = client(wrong as Entry, { token: 'k', fetch: fake.fetch }) as unknown as Record<string, (args?: object) => Promise<unknown>>;
  await expect(api.lost?.()).rejects.toThrow(new TypeError('param_missing: id'));
  await expect(api.flat?.({ ids: ['a'] })).rejects.toThrow(new TypeError('param_invalid: ids'));
  expect(fake.calls).toEqual([]);
});

test('an operation with `anyOf` sends a call that gives one set whole, and refuses one that gives none before anything is sent', async () => {
  const people = { id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: {
    'people.get': { method: 'POST', path: '/people', anyOf: [['email'], ['phone', 'last_name'], ['contact.email']],
      params: { email: { in: 'body', type: 'string' }, phone: { in: 'body', type: 'string' }, last_name: { in: 'body', type: 'string' },
        contact: { in: 'body', type: { 'email?': 'string' }, nullable: true } } } } } as const satisfies Entry;
  const fake = fakeFetch([{ url: /https:/, respond: json({}) }]);
  const get = untyped(client(people, { token: 'k', fetch: fake.fetch }).people.get);
  for (const args of [{}, { phone: '+1' }, { email: '' }, { email: '  ' }, { contact: null }, { contact: {} }, { contact: { email: ' ' } },
    { phone: '+1', last_name: '\t' }]) {
    await expect(get(args)).rejects.toThrow(new TypeError('param_group_missing: people.get'));
  }
  expect(fake.calls).toEqual([]);
  await get({ email: 'a@b.test' });
  await get({ phone: '+1', last_name: 'Ng' });
  await get({ contact: { email: 'a@b.test' } });
  expect(fake.calls.map(call => call.body)).toEqual(['{"email":"a@b.test"}', '{"phone":"+1","last_name":"Ng"}', '{"contact":{"email":"a@b.test"}}']);
  // Each argument is checked by its type first.
  await expect(get({ email: 7 })).rejects.toThrow(new TypeError('param_invalid: email'));
});

test("an app's `anyOf` path that names no declared argument is refused when its client is built", () => {
  const entry = (anyOf: readonly (readonly string[])[]) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    operations: { 'people.get': { method: 'POST', path: '/people', anyOf,
      params: { email: { in: 'body', type: 'string' }, input: { in: 'body', type: { 'company?': { 'domain?': 'string' } } } } } } }) as Entry;
  for (const path of ['emial', 'email.x', 'input.company.name', 'input.company?.domain', 'input.company.domain?', 'input.constructor', 'constructor', '']) {
    expect(() => client(entry([['email'], [path]]), { token: 'k' })).toThrow(new TypeError(`param_group_unknown: people.get ${path}`));
  }
  expect(() => client(entry([['email'], ['input.company.domain']]), { token: 'k' })).not.toThrow();
  for (const anyOf of [[['email'], []], []]) expect(() => client(entry(anyOf), { token: 'k' })).toThrow(new TypeError('param_group_unknown: people.get'));
});

/** Header parameters: an acting user the caller names, and a version one operation must send in place of the entry's. */
const headed = defineProvider({ id: 'headed', name: 'Headed', auth: [{ kind: 'key' }],
  http: { baseUrl: BASE, headers: { 'x-version': '1', accept: 'application/json' } },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
  operations: {
    'incidents.create': { method: 'POST', path: '/incidents', params: { from: { in: 'header', type: 'string', required: true },
      title: { in: 'body', type: 'string' } } },
    'items.list': { path: '/items', paging: 'cursor', records: 'items', result: { items: ['string'], 'next?': 'string' },
      params: { 'x-version': { in: 'header', type: '2', required: true }, 'x-page': { in: 'header', type: 'integer' } } },
  } });

test('a header parameter is sent as a header: required, given, replacing the entry\'s and the app\'s, never the credential', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: json({}) }]);
  const api = client(headed, { token: 'k', fetch: fake.fetch, headers: { from: 'app@acme.test', 'x-app': 'a' } });
  await expect(untyped(api.incidents.create)({ title: 'Fire' })).rejects.toThrow(new TypeError('param_missing: from'));
  expect(fake.calls).toEqual([]);
  await api.incidents.create({ from: 'ana@acme.test', title: 'Fire' });
  expect(fake.calls[0]).toMatchObject({ method: 'POST', url: `${BASE}/incidents`, body: '{"title":"Fire"}',
    headers: { from: 'ana@acme.test', 'x-app': 'a', 'x-version': '1', accept: 'application/json', authorization: 'Bearer k' } });
});

test("a required literal header replaces the entry's and the app's of its name on every page; without it or another, nothing is sent", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(json({ items: ['a'], next: 'c2' }), json({ items: ['b'] })) }]);
  const api = client(headed, { token: 'k', fetch: fake.fetch, headers: { 'x-version': 'app' } });
  const list = (args: Record<string, unknown>) => untyped(api.items.list)(args) as AsyncGenerator<string>;
  await expect(list({}).next()).rejects.toThrow(new TypeError('param_missing: x-version'));
  await expect(list({ 'x-version': '9' }).next()).rejects.toThrow(new TypeError('param_invalid: x-version'));
  expect(fake.calls).toEqual([]);
  const seen = [];
  for await (const item of api.items.list({ 'x-version': '2', 'x-page': 3 })) seen.push(item);
  expect(seen).toEqual(['a', 'b']);
  // One `x-version` goes out, the operation's, on every page.
  expect(fake.calls.map(call => [call.url, call.headers['x-version'], call.headers['x-page']])).toEqual([
    [`${BASE}/items`, '2', '3'], [`${BASE}/items?cursor=c2`, '2', '3']]);
});

test('H: a header value with a CR, an LF, a NUL or a character past printable ASCII is param_invalid before anything is sent', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: json({}) }]);
  const create = untyped(client(headed, { token: 'k', fetch: fake.fetch }).incidents.create);
  for (const from of ['a\r\nx-evil: 1', 'a\nb', 'a\0b', 'é', 'a b', { a: 1 }, null]) {
    await expect(create({ from })).rejects.toThrow(new TypeError(from === null ? 'param_missing: from' : 'param_invalid: from'));
  }
  expect(fake.calls).toEqual([]);
  await create({ from: 'tab\tand ~ ok' });
  expect(fake.calls[0]?.headers.from).toBe('tab\tand ~ ok');
});

test("an app's header parameter that could not be sent as its own header is refused when its client is built", () => {
  const entry = (param: object, send?: object, op: object = { method: 'POST', path: '/a' }) => ({ id: 'w', name: 'W', http: { baseUrl: BASE },
    auth: [{ kind: 'key', ...send && { send } }], operations: { op: { ...op, params: param } } }) as unknown as Entry;
  for (const [param, send, op] of [
    [{ authorization: { in: 'header', type: 'string' } }], [{ Authorization: { in: 'header', type: 'string' } }],
    [{ 'content-type': { in: 'header', type: 'string' } }], [{ Host: { in: 'header', type: 'string' } }],
    [{ 'x-api-key': { in: 'header', type: 'string' } }, { header: 'X-Api-Key' }],
    [{ authorization: { in: 'header', type: 'string' } }, { basic: ['{token}', ''] }],
    [{ x: { in: 'header', type: 'string', nullable: true } }], [{ x: { in: 'header', type: { a: 'string' } } }],
    [{ x: { in: 'header', type: ['string'] } }], [{ x: { in: 'header', type: 'string' } }, undefined, { graphql: 'query { a }' }],
  ] as const) {
    const name = Object.keys(param)[0] ?? '';
    expect(() => client(entry(param, send, op), { token: 'k' })).toThrow(new TypeError(`param_unplaced: op ${name}`));
  }
  // Beside a credential sent in another header, `authorization` is the app's to name.
  expect(() => client(entry({ authorization: { in: 'header', type: 'string' } }, { header: 'x-api-key' }), { token: 'k' })).not.toThrow();
});

// A records path read as `readPath` reads an answer: through a list's element by its index, and through a `key?`.
const boards = defineProvider({ id: 'boards', name: 'Boards', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.boards.test/v2' },
  paging: { items: { kind: 'cursor', next: 'data.boards.0.items_page.cursor', send: { variables: 'cursor' } },
    timeline: { kind: 'cursor', next: 'data.thread.entries.pageInfo.endCursor', more: 'data.thread.entries.pageInfo.hasNextPage', send: { variables: 'after' } } },
  operations: {
    'items.list': { kind: 'read', paging: 'items', records: 'data.boards.0.items_page.items',
      graphql: 'query Items($cursor: String) { boards { items_page(cursor: $cursor) { cursor items { id } } } }',
      result: { data: { boards: [{ items_page: { 'cursor?': 'string', items: [{ id: 'string' }] } }] } } },
    'entries.list': { kind: 'read', paging: 'timeline', records: 'data.thread.entries.edges',
      graphql: 'query Timeline($after: String) { thread { entries(after: $after) { edges { id } pageInfo { hasNextPage endCursor } } } }',
      result: { data: { 'thread?': { entries: { edges: [{ id: 'string' }], pageInfo: { hasNextPage: 'boolean', 'endCursor?': 'string' } } } } } },
  } });
const walked = async (items: AsyncIterable<unknown>) => { const seen: unknown[] = []; let error: unknown;
  try { for await (const item of items) seen.push(item); } catch (caught) { error = caught; } return { seen, error }; };

test('a records path steps into a list by its index: two pages through boards[0], the cursor in variables, a null one ends', async () => {
  const page = (cursor: string | null, id: string) => () => Response.json({ data: { boards: [{ items_page: { cursor, items: [{ id }] } }] } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(page('c2', 'a'), page(null, 'b'), page(null, 'z')) }]);
  expect(await walked(client(boards, { token: 'k', fetch: fake.fetch }).items.list())).toEqual({ seen: [{ id: 'a' }, { id: 'b' }], error: undefined });
  expect(fake.calls.map(call => (JSON.parse(call.body) as { variables: unknown }).variables)).toEqual([{}, { cursor: 'c2' }]);
  const none = fakeFetch([{ url: /https:/, respond: () => Response.json({ data: { boards: [] } }) }]);
  const empty = await walked(client(boards, { token: 'k', fetch: none.fetch }).items.list());
  expect([empty.seen, empty.error, none.calls.length]).toEqual([[], expect.objectContaining({ code: 'invalid_response' }), 1]);
});

test('a records path through a `key?` walks; a null parent is invalid_response after one request', async () => {
  const page = (more: boolean, id: string) => () => Response.json({ data: { thread: { entries: { edges: [{ id }], pageInfo: { hasNextPage: more, endCursor: `after-${id}` } } } } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(page(true, 'a'), page(false, 'b')) }]);
  expect(await walked(client(boards, { token: 'k', fetch: fake.fetch }).entries.list())).toEqual({ seen: [{ id: 'a' }, { id: 'b' }], error: undefined });
  expect(fake.calls).toHaveLength(2);
  const gone = fakeFetch([{ url: /https:/, respond: () => Response.json({ data: { thread: null } }) }]);
  const missing = await walked(client(boards, { token: 'k', fetch: gone.fetch }).entries.list());
  expect([missing.seen, missing.error, gone.calls.length]).toEqual([[], expect.objectContaining({ code: 'invalid_response' }), 1]);
});

test("a records path that holds a `?`, a non-canonical index, or an index on an object is refused before a request", () => {
  for (const [records, result] of [['members?', { 'members?': [{ id: 'string' }] }], ['boards.01.items', { boards: [{ items: ['string'] }] }],
    ['boards.x.items', { boards: [{ items: ['string'] }] }], ['boards.-1.items', { boards: [{ items: ['string'] }] }],
    ['boards.1e0.items', { boards: [{ items: ['string'] }] }], ['boards.0.items', { boards: { items: ['string'] } }]] as const) {
    const bad: Entry = { id: 'bad', name: 'Bad', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.bad.test' },
      paging: { c: { kind: 'cursor', next: 'next', send: { query: 'c' } } }, operations: { 'a.list': { path: '/a', paging: 'c', records, result } } };
    expect(() => client(bad, { token: 'k' }), records).toThrow('records_unshaped: a.list');
  }
});

// What a spread config, or JavaScript, may hand the engine: a `total` on a shape that reads none.
test('a cursor shape holding a total key reads a page with no required records list as invalid_response', async () => {
  const stray = defineProvider({ id: 'stray', name: 'Stray', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.stray.test' },
    paging: { c: { kind: 'cursor', next: 'next', send: { query: 'c' }, total: undefined } as unknown as Paging },
    operations: { 'items.list': { path: '/items', paging: 'c', records: 'items', result: { items: [{ id: 'string' }], 'next?': 'string' } } } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ items: [{ id: 'a' }], next: 'c2' }), () => Response.json({})) }]);
  const walk = await walked(client(stray, { token: 'k', fetch: fake.fetch }).items.list());
  expect([walk.seen, walk.error, fake.calls.length]).toEqual([[{ id: 'a' }], expect.objectContaining({ code: 'invalid_response' }), 2]);
});

// A records list the result declares `key?`, on the three walks an empty list never ends: Google Cloud Storage's "the next
// page may be empty".
const sparse = (records: string, result: object) => ({ id: 'sparse', name: 'Sparse', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.sparse.test' },
  paging: { cursor: { kind: 'cursor', next: 'nextPageToken', send: { query: 'pageToken' } }, url: { kind: 'nextUrl', next: 'nextPageToken' }, header: { kind: 'linkHeader' } },
  operations: { 'a.cursor': { path: '/a', paging: 'cursor', records, result }, 'a.url': { path: '/a', paging: 'url', records, result },
    'a.header': { path: '/a', paging: 'header', records, result } } }) as Entry;
const optional = { 'items?': [{ id: 'string' }], 'nextPageToken?': 'string' };
/** Each walk's pages: the next value a page names, as each kind writes it, beside the rest of the page. */
const pagesOf = (kind: 'cursor' | 'url' | 'header', pages: readonly (readonly [next: string | undefined, rest: object])[]) => sequence(...pages.map(([next, rest]) => () => {
  const link = next === undefined ? undefined : kind === 'cursor' ? next : `https://api.sparse.test/a?p=${next}`;
  return Response.json({ ...rest, ...(link !== undefined && kind !== 'header' ? { nextPageToken: link } : {}) },
    link !== undefined && kind === 'header' ? { headers: { link: `<${link}>; rel="next"` } } : {});
}));
const sparseWalk = async (records: string, result: object, kind: 'cursor' | 'url' | 'header', pages: Parameters<typeof pagesOf>[1]) => {
  const fake = fakeFetch([{ url: /https:/, respond: pagesOf(kind, pages) }]);
  const api = client(sparse(records, result), { token: 'k', fetch: fake.fetch }) as unknown as { a: Record<typeof kind, () => AsyncIterable<unknown>> };
  const walk = await walked(api.a[kind]());
  return [walk.seen, walk.error, fake.calls.length];
};

test.each(['cursor', 'url', 'header'] as const)('a `key?` records list on a %s walk reads absent or null as no records, the next value alone ending the walk', async kind => {
  for (const empty of [{}, { items: null }]) {
    expect(await sparseWalk('items', optional, kind, [['t', { items: [{ id: 'a' }] }], ['u', empty], [undefined, {}]])).toEqual([[{ id: 'a' }], undefined, 3]);
  }
});

test.each(['cursor', 'url', 'header'] as const)('on a %s walk, a records value that is no list, or a required records key missing, is invalid_response', async kind => {
  for (const wrong of [{ items: 'x' }, { items: {} }]) {
    expect(await sparseWalk('items', optional, kind, [['t', { items: [{ id: 'a' }] }], ['u', wrong]]))
      .toEqual([[{ id: 'a' }], expect.objectContaining({ code: 'invalid_response' }), 2]);
  }
  expect(await sparseWalk('items', { items: [{ id: 'string' }], 'nextPageToken?': 'string' }, kind, [['t', { items: [{ id: 'a' }] }], ['u', {}]]))
    .toEqual([[{ id: 'a' }], expect.objectContaining({ code: 'invalid_response' }), 2]);
});

test('a `key?` records list whose optional parent is missing or null is invalid_response; its parent present, the page has no records', async () => {
  const nested = { 'data?': { 'items?': [{ id: 'string' }] }, 'nextPageToken?': 'string' };
  for (const gone of [{}, { data: null }]) {
    expect(await sparseWalk('data.items', nested, 'cursor', [['t', { data: { items: [{ id: 'a' }] } }], ['u', gone]]))
      .toEqual([[{ id: 'a' }], expect.objectContaining({ code: 'invalid_response' }), 2]);
  }
  expect(await sparseWalk('data.items', nested, 'cursor', [['t', { data: { items: [{ id: 'a' }] } }], [undefined, { data: {} }]])).toEqual([[{ id: 'a' }], undefined, 2]);
});

test("an app's `key?` records list on a `last` shape, which an empty list ends and which has no `total`, is refused when built, the token never called and nothing sent", () => {
  const entry = { id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, paging: { last: { kind: 'last', next: 'id', send: { query: 'after' }, list: 'items' } },
    operations: { 'things.list': { path: '/things', paging: 'last', records: 'items', result: { 'items?': [{ id: 'string' }] } } } } as Entry;
  const token = vi.fn(() => Promise.resolve('k'));
  const { fetch, calls } = fakeFetch([]);
  expect(() => client(entry, { token, fetch })).toThrow(new TypeError('records_unpaged: things.list'));
  expect([token.mock.calls.length, calls.length]).toEqual([0, 0]);
});

test("an app's client sends every header naming a saved value, whatever options it is given", async () => {
  const tenanted = defineProvider({ id: 'tenanted', name: 'Tenanted', auth: [{ kind: 'key' }], save: { tenantId: 'id' },
    identify: { request: { path: '/me' }, id: 'id' }, http: { baseUrl: BASE, headers: { 'x-tenant': '{tenantId}' } } });
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({}) }]);
  const options = { token: 'k', fetch: fake.fetch, values: { tenantId: 'abc' }, beforeSave: true as const };
  await client(tenanted, options).json('/x');
  expect(fake.calls.map(call => call.headers['x-tenant'])).toEqual(['abc']);
});

/** Every request a POST declared `json`, with no body parameter: a provider whose every request carries a JSON body. */
const bodied = defineProvider({ id: 'bodied', name: 'Bodied', auth: [{ kind: 'key' }], http: { baseUrl: BASE, retry: { defaultWaitMs: 0 } },
  paging: { body: { kind: 'cursor', next: 'next', send: { body: 'cursor' } } },
  operations: {
    'items.get': { method: 'POST', kind: 'read', path: '/items/{id}/get', json: true, params: { id: { in: 'path', type: 'string', required: true } } },
    'kinds.list': { method: 'POST', kind: 'read', path: '/kinds', json: true },
    'items.list': { method: 'POST', kind: 'read', path: '/items/list', json: true, paging: 'body' },
  },
});

test('an operation declared `json` sends `{}`: beside its filled path, with no argument, and as a walk\'s first body', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(json({}), json({}), json({ next: 'c2' }), json({ next: '' })) }]);
  const api = client(bodied, { token: 'k', fetch: fake.fetch });
  await api.items.get({ id: 'a/b' });
  await api.kinds.list();
  const pages: unknown[] = [];
  for await (const page of api.items.list()) pages.push(page);
  expect(pages).toEqual([{ next: 'c2' }, { next: '' }]);
  expect(fake.calls.map(({ method, url, body, headers }) => [method, url, body, headers['content-type']])).toEqual([
    ['POST', `${BASE}/items/a%2Fb/get`, '{}', 'application/json'], ['POST', `${BASE}/kinds`, '{}', 'application/json'],
    ['POST', `${BASE}/items/list`, '{}', 'application/json'], ['POST', `${BASE}/items/list`, '{"cursor":"c2"}', 'application/json']]);
});

test('a `json` read sends `{}` again after a 429, after a 401 renewal and on a 307 hop; a raw POST still sends no body', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({}, { status: 429 }), () => Response.json({}, { status: 401 }),
    () => new Response(null, { status: 307, headers: { location: `${BASE}/kinds/moved` } }), json({ ok: true }), json({})) }]);
  const token = vi.fn<(rejected?: string) => Promise<string>>().mockResolvedValueOnce('k1').mockResolvedValue('k2');
  const api = client(bodied, { token, fetch: fake.fetch });
  expect(await api.kinds.list()).toEqual({ ok: true });
  await api.request('/x', { method: 'POST' });
  expect(fake.calls.map(({ url, body, headers }) => [url, body, headers.authorization])).toEqual([
    [`${BASE}/kinds`, '{}', 'Bearer k1'], [`${BASE}/kinds`, '{}', 'Bearer k1'], [`${BASE}/kinds`, '{}', 'Bearer k2'],
    [`${BASE}/kinds/moved`, '{}', 'Bearer k2'], [`${BASE}/x`, '', 'Bearer k2']]);
});

test("an app's `json` operation with no place for it is refused when its client is built: a GET, GraphQL, a form or a body parameter", () => {
  const entry = (op: object) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: { op } }) as Entry;
  for (const op of [{ path: '/a', json: true }, { method: 'GET', path: '/a', json: true }, { graphql: 'query { a }', json: true },
    { method: 'POST', path: '/a', json: true, params: { q: { in: 'form', type: 'string' } } },
    { method: 'POST', path: '/a', json: true, params: { q: { in: 'body', type: 'string' } } }]) {
    expect(() => client(entry(op), { token: 'k' })).toThrow(new TypeError('json_unplaced: op'));
  }
  expect(() => client(entry({ method: 'DELETE', path: '/a', json: true }), { token: 'k' })).not.toThrow();
});

/** An entry whose answers are XML: a list of objects, one read whole, and errors at `Error.Code`. */
const listed = defineProvider({ id: 'listed', name: 'Listed', auth: [{ kind: 'key' }], http: { baseUrl: BASE, xml: true }, errors: { detail: 'Error.Code' },
  paging: { token: { kind: 'cursor', next: 'ListBucketResult.NextContinuationToken', send: { query: 'continuation-token' } } },
  operations: {
    'objects.list': { path: '/b', paging: 'token', records: 'ListBucketResult.Contents',
      result: { ListBucketResult: { Contents: [{ Key: 'string', Size: 'string' }], 'NextContinuationToken?': 'string' } } },
    'objects.page': { path: '/b', result: { ListBucketResult: { Prefix: { 'Name?': 'string' }, Name: 'string', Contents: [{ Key: 'string' }] } } } } });
const xml = (text: string, status = 200) => () => new Response(text, { status, headers: { 'content-type': 'application/xml' } });

test('an XML list reads one element as a list of one and none as an empty list, and an empty element as an empty object under an object shape', async () => {
  const { fetch } = fakeFetch([{ url: /./u, respond: sequence(xml('<ListBucketResult><Name></Name><Prefix/><Contents><Key>a</Key></Contents></ListBucketResult>'),
    xml('<ListBucketResult><Name>  </Name><Prefix/></ListBucketResult>')) }]);
  const api = client(listed, { token: 'k', fetch });
  await expect(api.objects.page()).resolves.toEqual({ ListBucketResult: { Prefix: {}, Name: '', Contents: [{ Key: 'a' }] } });
  await expect(api.objects.page()).resolves.toEqual({ ListBucketResult: { Prefix: {}, Name: '  ', Contents: [] } });
});

test('an XML walk reads each page\'s records as a list, one or several or none, and ends on the absent token', async () => {
  const { fetch, calls } = fakeFetch([{ url: /./u, respond: sequence(
    xml('<ListBucketResult><Contents><Key>a</Key><Size>1</Size></Contents><NextContinuationToken>t/1=</NextContinuationToken></ListBucketResult>'),
    xml('<ListBucketResult><Contents><Key>b</Key><Size>2</Size></Contents><Contents><Key>c</Key><Size>3</Size></Contents><NextContinuationToken>t2</NextContinuationToken></ListBucketResult>'),
    xml('<ListBucketResult><Prefix/></ListBucketResult>')) }]);
  const keys: string[] = [];
  for await (const item of client(listed, { token: 'k', fetch }).objects.list()) keys.push(item.Key);
  expect([keys, calls.map(call => new URL(call.url).searchParams.get('continuation-token'))]).toEqual([['a', 'b', 'c'], [null, 't/1=', 't2']]);
});

test("an XML error's code is its detail; a refused document is invalid_response on a 2xx and classified by its status on an error; raw json() is the reader's value", async () => {
  const { fetch } = fakeFetch([{ url: /./u, respond: sequence(xml('<Error><Code>SlowDown</Code></Error>', 503), xml('<!DOCTYPE a><a/>'),
    xml('<!DOCTYPE a><Error><Code>SlowDown</Code></Error>', 404), () => Response.json({ Error: { Code: 'SlowDown' } }, { status: 400 }), xml('<a><b>1</b><b>2</b></a>')) }]);
  const api = client(listed, { token: 'k', fetch });
  await expect(api.json('/x')).rejects.toEqual(new ProviderHttpError('unavailable', 503, 'SlowDown'));
  await expect(api.json('/x')).rejects.toEqual(new ProviderHttpError('invalid_response', 200, null));
  await expect(api.json('/x')).rejects.toEqual(new ProviderHttpError('not_found', 404, null));
  await expect(api.json('/x')).rejects.toEqual(new ProviderHttpError('request_failed', 400, null));
  await expect(api.json('/x')).resolves.toEqual({ a: { b: ['1', '2'] } });
});

test('an XML error opening with a byte order mark is read the same by the retry and by the answer: never retried past its `unless`, its code the detail', async () => {
  const unless = defineProvider({ ...listed, http: { ...listed.http, retry: { limit: 2, maxWaitMs: 10, unless: [{ path: 'Error.Code', equals: 'NoRetry' }] } } });
  const { fetch, calls } = fakeFetch([{ url: /./u, respond: xml('\uFEFF<Error><Code>NoRetry</Code></Error>', 503) }]);
  await expect(client(unless, { token: 'k', fetch }).json('/x')).rejects.toEqual(new ProviderHttpError('unavailable', 503, 'NoRetry'));
  expect(calls).toHaveLength(1);
});

/** One leading byte order mark is skipped by the decoding the retry hook and the final answer share, and no more. */
const MARK = '﻿';
const marked = defineProvider({ ...listed, http: { ...listed.http, retry: { limit: 1, maxWaitMs: 10, unless: [{ path: 'Error.Code', equals: 'NoRetry' }] },
  rateLimit: { when: [{ status: 403, path: 'Error.Code', equals: 'SlowDown' }], defaultWaitMs: 1 } } });
const markedRun = async (body: string, status: number) => {
  const { fetch, calls } = fakeFetch([{ url: /./u, respond: xml(body, status) }]);
  const outcome = await client(marked, { token: 'k', fetch }).json('/x').catch((error: unknown) => error);
  return { outcome, calls: calls.length };
};

test('a body with one byte order mark reads as without it, a 2xx and an error the retry reads', async () => {
  const read = { '<a><b>1</b></a>': 200, '<Error><Code>NoRetry</Code></Error>': 503 };
  const runs = await Promise.all(Object.entries(read).map(async ([body, status]) => [await markedRun(MARK + body, status), await markedRun(body, status)]));
  expect(runs).toEqual([[{ outcome: { a: { b: '1' } }, calls: 1 }, { outcome: { a: { b: '1' } }, calls: 1 }],
    [{ outcome: new ProviderHttpError('unavailable', 503, 'NoRetry'), calls: 1 }, { outcome: new ProviderHttpError('unavailable', 503, 'NoRetry'), calls: 1 }]]);
});

test('a body with two byte order marks is refused on both paths, as a body that is no XML', async () => {
  const runs = await Promise.all(([[`${MARK}${MARK}<a/>`, 200], [`${MARK}${MARK}<Error><Code>NoRetry</Code></Error>`, 503], ['no xml', 503]] as const)
    .map(([body, status]) => markedRun(body, status)));
  expect(runs).toEqual([{ outcome: new ProviderHttpError('invalid_response', 200, null), calls: 1 },
    { outcome: new ProviderHttpError('unavailable', 503, null), calls: 2 }, { outcome: new ProviderHttpError('unavailable', 503, null), calls: 2 }]);
});

test("an XML error with one byte order mark is classified as without it: the retry hook's rate limit and the final answer's", async () => {
  const body = '<Error><Code>SlowDown</Code></Error>';
  const [withMark, without] = [await markedRun(MARK + body, 403), await markedRun(body, 403)];
  expect(withMark).toEqual(without);
  expect(without.calls).toBe(2);
});

/** The most an XML entry's answer or error is read to, in bytes as received: a byte order mark's three count. */
const XML_CAP = 10 * 1024 * 1024;
/** An XML error naming `code`, grown with spaces to `bytes` bytes as sent, after `lead`. */
const sized = (bytes: number, code: string, lead = '') => {
  const shell = `${lead}<Error><Code>${code}</Code></Error>`;
  return shell.replace('</Error>', `${' '.repeat(bytes - Buffer.byteLength(shell))}</Error>`);
};

test("an XML 2xx past 10 MiB is invalid_response, its read stopped near the bound: a 16 MiB answer is never pulled whole", async () => {
  const chunk = 64 * 1024;
  const pulled = { bytes: 0 };
  const stream = new ReadableStream<Uint8Array>({ pull(controller) {
    if (pulled.bytes >= 16 * 1024 * 1024) { controller.close(); return; }
    pulled.bytes += chunk;
    controller.enqueue(new Uint8Array(chunk).fill(0x20));
  } }, { highWaterMark: 0 });
  const { fetch } = fakeFetch([{ url: /./u, respond: () => new Response(stream, { headers: { 'content-type': 'application/xml' } }) }]);
  await expect(client(listed, { token: 'k', fetch }).json('/x')).rejects.toEqual(new ProviderHttpError('invalid_response', 200, null));
  expect({ pastCap: pulled.bytes > XML_CAP, withinTwoChunks: pulled.bytes <= XML_CAP + 2 * chunk }).toEqual({ pastCap: true, withinTwoChunks: true });
});

test('an XML 2xx of 10 MiB as received is read; one byte order mark past it is not', async () => {
  const leaf = `<a>${'x'.repeat(XML_CAP - '<a></a>'.length)}</a>`;
  const exact = await markedRun(leaf, 200);
  expect([(exact.outcome as { a?: string }).a?.length, exact.calls]).toEqual([XML_CAP - '<a></a>'.length, 1]);
  const { fetch } = fakeFetch([{ url: /./u, respond: xml(MARK + leaf) }]);
  await expect(client(marked, { token: 'k', fetch }).json('/x')).rejects.toEqual(new ProviderHttpError('invalid_response', 200, null));
});

test("an XML 503 at 10 MiB, at 10 MiB and a byte order mark, and a byte past: the retry and the final answer read each alike", async () => {
  const runs = [await markedRun(sized(XML_CAP, 'NoRetry'), 503), await markedRun(MARK + sized(XML_CAP, 'NoRetry'), 503), await markedRun(sized(XML_CAP + 1, 'NoRetry'), 503)];
  expect(runs).toEqual([{ outcome: new ProviderHttpError('unavailable', 503, 'NoRetry'), calls: 1 },
    { outcome: new ProviderHttpError('unavailable', 503, null), calls: 2 }, { outcome: new ProviderHttpError('unavailable', 503, null), calls: 2 }]);
});

/** An XML error under any label, read as the retry reads it and the answer does: its bytes, UTF-8. */
const labelled = (bytes: Uint8Array | string, status: number, type: string | undefined) => () =>
  new Response(bytes, { status, headers: type === undefined ? {} : { 'content-type': type } });
const labelledRun = async (bytes: Uint8Array | string, status: number, type: string | undefined) => {
  const { fetch, calls } = fakeFetch([{ url: /./u, respond: labelled(bytes, status, type) }]);
  const outcome = await client(marked, { token: 'k', fetch }).json('/x').catch((error: unknown) => error);
  return { outcome, calls: calls.length };
};

test.each(['application/json', 'text/plain', undefined])("an XML error labelled %s is read as XML on the final answer and by the retry: its code the detail", async type => {
  const runs = [await labelledRun('<Error><Code>NoSuchKey</Code></Error>', 404, type), await labelledRun('<Error><Code>NoRetry</Code></Error>', 503, type)];
  expect(runs).toEqual([{ outcome: new ProviderHttpError('not_found', 404, 'NoSuchKey'), calls: 1 }, { outcome: new ProviderHttpError('unavailable', 503, 'NoRetry'), calls: 1 }]);
});

test('an XML error in UTF-16, whatever its charset says, is no XML on the final answer and to the retry: classified by its status', async () => {
  const utf16 = (text: string) => new Uint8Array(Buffer.from(`﻿${text}`, 'utf16le'));
  const type = 'application/xml; charset=utf-16';
  const runs = [await labelledRun(utf16('<Error><Code>NoSuchKey</Code></Error>'), 404, type), await labelledRun(utf16('<Error><Code>NoRetry</Code></Error>'), 503, type),
    await labelledRun(utf16('<Error><Code>SlowDown</Code></Error>'), 403, type), await labelledRun(utf16('<Error><Code>SlowDown</Code></Error>'), 429, type)];
  expect(runs).toEqual([{ outcome: new ProviderHttpError('not_found', 404, null), calls: 1 }, { outcome: new ProviderHttpError('unavailable', 503, null), calls: 2 },
    { outcome: new ProviderHttpError('rejected', 403, null), calls: 1 }, { outcome: expect.objectContaining({ code: 'rate_limited', status: 429, detail: null }) as unknown, calls: 2 }]);
});

test("a JSON entry's error is read by its JSON label, as before", async () => {
  const jsonErrors = defineProvider({ id: 'jsoned', name: 'Jsoned', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, errors: { detail: 'code' } });
  const { fetch } = fakeFetch([{ url: /./u, respond: sequence(() => Response.json({ code: 'gone' }, { status: 404 }), labelled('{"code":"gone"}', 404, 'text/plain')) }]);
  const api = client(jsonErrors, { token: 'k', fetch });
  await expect(api.json('/x')).rejects.toEqual(new ProviderHttpError('not_found', 404, 'gone'));
  await expect(api.json('/x')).rejects.toEqual(new ProviderHttpError('not_found', 404, 'gone'));
});

/** An app's fetch that rejects with the HTTP dependency's own error around a 403 holding `data`. */
const rejectingWith = (data: unknown) => (() => Promise.reject(Object.assign(new HTTPError(new Response(null, { status: 403 }), new Request(BASE),
  {} as ConstructorParameters<typeof HTTPError>[2]), { data }))) as typeof globalThis.fetch;

test("an app's fetch rejecting with the HTTP dependency's own error is classified by its status on an XML entry: its data, parsed or text, is no error body", async () => {
  const runs = await Promise.all([{ Error: { Code: 'SlowDown' } }, '<Error><Code>SlowDown</Code></Error>']
    .map(data => client(listed, { token: 'k', fetch: rejectingWith(data) }).json('/x').catch((error: unknown) => error)));
  expect(runs).toEqual([new ProviderHttpError('rejected', 403, null), new ProviderHttpError('rejected', 403, null)]);
});

test("an app's fetch rejecting with the HTTP dependency's own error on a JSON entry reads its data as before", async () => {
  const jsonErrors = defineProvider({ id: 'jsoned', name: 'Jsoned', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, errors: { detail: 'code' } });
  await expect(client(jsonErrors, { token: 'k', fetch: rejectingWith({ code: 'gone' }) }).json('/x')).rejects.toEqual(new ProviderHttpError('rejected', 403, 'gone'));
});

/** A Response with a body whose own property `name` reads `value`. */
const forging = (name: string, value: unknown) => {
  const response = new Response('<a/>', { status: 200 });
  Object.defineProperty(response, name, { get: () => value });
  return response;
};
// An XML entry's answer reaches the HTTP dependency as a bodiless copy the engine made; a Response.error() as a fresh one.
const jsoned: Entry = defineProvider({ id: 'jsoned', name: 'Jsoned', auth: [{ kind: 'key' }], http: { baseUrl: BASE } });
test.each<[string, () => unknown, ProviderHttpError, Entry[]]>([
  ['a Response.error(), whose status 0 no copy can carry, is classified by it as on a JSON entry', () => Response.error(), new ProviderHttpError('request_failed', 0), [listed, jsoned]],
  ['a status no Response holds (600, by a getter) is invalid_response', () => forging('status', 600), new ProviderHttpError('invalid_response', null), [listed]],
  ['one whose own getters claim an error response (type error, status 0) is invalid_response', () => Object.defineProperty(forging('status', 0), 'type', { get: () => 'error' }), new ProviderHttpError('invalid_response', null), [listed]],
  ['headers no Headers holds (by a getter) are invalid_response', () => forging('headers', { 'bad name': 'x' }), new ProviderHttpError('invalid_response', null), [listed]],
  ['no answer (undefined) is invalid_response', () => undefined, new ProviderHttpError('invalid_response', null), [listed]],
])("an app's fetch's answer on an XML entry: %s, never a platform error", async (_label, answer, expected, entries) => {
  const fetch = (() => Promise.resolve(answer())) as typeof globalThis.fetch;
  const outcomes = await Promise.all(entries.map(entry => client(entry, { token: 'k', fetch }).json('/x').catch((error: unknown) => error)));
  expect(outcomes).toEqual(entries.map(() => expected));
});

// An app's fetch that resolves with what is no Response: a logging wrapper's `catch (error) { return error; }` among them.
const notResponses: [string, () => unknown][] = [['a plain object', () => ({})], ['an object holding a status', () => ({ status: 204 })],
  ['an array', () => []], ['a returned Error', () => new Error('x')], ['a Date', () => new Date()], ['a Map', () => new Map()], ['a Request', () => new Request(BASE)]];
const answering = (xml: boolean) => ({ id: 'answering', name: 'Answering', auth: [{ kind: 'key' }], http: { baseUrl: BASE, xml }, operations: {
  'items.get': { path: '/i', result: { a: 'string' } }, 'items.delete': { method: 'DELETE', path: '/i' },
  'items.head': { method: 'HEAD', path: '/i', result: { 'content-length?': 'integer' } }, 'items.download': { path: '/f', result: 'bytes' } } }) as Entry;
type Answering = { items: Record<'get' | 'delete' | 'head' | 'download', () => Promise<unknown>> };
test.each(notResponses)("hostile: an app's fetch resolving with %s is invalid_response on every call kind of a JSON and an XML entry, a read and a write with no result, a HEAD and a download, never a success: one client id and one token option read per client, one request each", async (_label, answer) => {
  for (const xml of [false, true]) {
    const reads = { clientId: 0, token: 0, requests: 0 };
    const fetch = (() => { reads.requests += 1; return Promise.resolve(answer()); }) as typeof globalThis.fetch;
    const options = { fetch, get token() { reads.token += 1; return 'k'; }, get clientId() { reads.clientId += 1; return 'c'; } };
    const api = client(answering(xml), options as never);
    const { items } = api as unknown as Answering;
    const calls = [() => api.json('/x'), () => api.request('/x'), () => api.request('/x', { method: 'DELETE' }), () => api.request('/x', { method: 'HEAD' }),
      items.get, items.delete, items.head, items.download];
    const outcomes = await Promise.all(calls.map(call => call().then(value => ({ value }), (error: unknown) => error)));
    expect({ outcomes, reads }, xml ? 'xml' : 'json').toEqual({ outcomes: calls.map(() => new ProviderHttpError('invalid_response', null)),
      reads: { clientId: 1, token: 1, requests: calls.length } });
  }
});

test('the derived fake answers an xml entry in XML: a page of records, the next one with no token, and a refusal as <Error><Code>', async () => {
  const { fetch, calls } = fakeFetch(fakeProvider(listed, { key: 'k' }));
  const items: unknown[] = [];
  for await (const item of client(listed, { token: 'k', fetch }).objects.list()) items.push(item);
  const texts = await Promise.all(calls.map(async call => (await fetch(call.url, { headers: call.headers })).text()));
  expect({ items, texts }).toEqual({ items: [{ Key: 'kit-1', Size: 'kit-1' }, { Key: 'kit-2', Size: 'kit-2' }],
    texts: ['<ListBucketResult><Contents><Key>kit-1</Key><Size>kit-1</Size></Contents><NextContinuationToken>kit-cursor</NextContinuationToken></ListBucketResult>',
      '<ListBucketResult><Contents><Key>kit-2</Key><Size>kit-2</Size></Contents></ListBucketResult>'] });
  await expect(client(listed, { token: 'bad', fetch }).objects.page()).rejects.toEqual(new ProviderHttpError('rejected', 401, 'unauthorized'));
});

const NAMED = 'https://upload.acme.test/u1';
const named = defineProvider({ id: 'named', name: 'Named', auth: [{ kind: 'key', send: { header: 'x-key' } }],
  http: { baseUrl: BASE, bases: { upload: NAMED, templated: 'https://api.acme.test/{region}' }, headers: { 'x-entry': 'e' } },
  paging: { link: { kind: 'nextUrl', next: 'next' } },
  operations: {
    'files.get': { base: 'upload', path: '/files/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string' } },
    'files.list': { base: 'upload', path: '/files', paging: 'link', result: { 'next?': 'string', n: 'integer' } },
    'issues.get': { path: '/issues/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string' } },
  },
});
const counted = (respond: (request: Request) => Response) => {
  const reads = { token: 0 };
  const fake = fakeFetch([{ url: /https:/u, respond }]);
  const token = () => { reads.token += 1; return Promise.resolve('k'); };
  return { reads, fake, token };
};

test('an operation on a named base sends its request and its credential there, the entry\'s headers too, and the others stay on the base: one token read, two requests', async () => {
  const { reads, fake, token } = counted(() => Response.json({ id: 'x' }));
  const api = client(named, { token, fetch: fake.fetch });
  await api.files.get({ id: 'f1' });
  await api.issues.get({ id: 'i1' });
  expect({ ...reads, sent: fake.calls.map(call => [call.url, call.headers['x-key'], call.headers['x-entry']]) })
    .toEqual({ token: 1, sent: [[`${NAMED}/files/f1`, 'k', 'e'], [`${BASE}/issues/i1`, 'k', 'e']] });
});

test("an app's own baseUrl on another origin replaces the entry's base only: the named-base call goes where it was, one token read, two requests", async () => {
  const { reads, fake, token } = counted(() => Response.json({ id: 'x' }));
  const api = client(named, { token, fetch: fake.fetch, baseUrl: 'https://proxy.app.test/v9' });
  await api.files.get({ id: 'f1' });
  await api.issues.get({ id: 'i1' });
  expect({ ...reads, sent: fake.calls.map(call => call.url) }).toEqual({ token: 1, sent: [`${NAMED}/files/f1`, 'https://proxy.app.test/v9/issues/i1'] });
});

test("a 307 from a named base to the entry base's origin is answered unfollowed: request_failed, one token read, one request", async () => {
  const { reads, fake, token } = counted(() => new Response(null, { status: 307, headers: { location: `${BASE}/files/f1` } }));
  await expect(client(named, { token, fetch: fake.fetch }).files.get({ id: 'f1' })).rejects.toMatchObject({ code: 'request_failed', status: 307 });
  expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 1 });
});

test("a walk on a named base reads its next links on that base's origin: one on the entry base's origin is invalid_response, one token read, one request", async () => {
  const { reads, fake, token } = counted(() => Response.json({ n: 1, next: `${BASE}/files?page=2` }));
  // The first page names a link off its base: the walk refuses it before that page is yielded.
  const pages = client(named, { token, fetch: fake.fetch }).files.list();
  await expect(pages.next()).rejects.toMatchObject({ code: 'invalid_response', detail: 'next_link_foreign' });
  expect({ ...reads, sent: fake.calls.map(call => call.url) }).toEqual({ token: 1, sent: [`${NAMED}/files`] });
});

test("hostile: an operation's base that names no `http.bases` value, `__proto__` included, or a templated one is refused when the client is built, with zero token reads and zero requests", () => {
  const { reads, fake, token } = counted(() => Response.json({}));
  for (const [base, message] of [['other', 'base_unknown: other'], ['__proto__', 'base_unknown: __proto__'], ['toString', 'base_unknown: toString'],
    ['templated', 'base_templated: templated']] as const) {
    const entry = { ...named, operations: { op: { base, path: '/a' } } } as Entry;
    expect(() => client(entry, { token, fetch: fake.fetch })).toThrow(new TypeError(message));
  }
  expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 0, requests: 0 });
});

const MIB = 1024 * 1024;
const files = defineProvider({ id: 'files', name: 'Files', auth: [{ kind: 'key' }],
  http: { baseUrl: BASE, timeoutMs: 100, retry: { limit: 1, maxWaitMs: 10 } },
  operations: { 'objects.download': { path: '/object/{bucket}/{path}', notFound: 'null', result: 'bytes',
    params: { bucket: { in: 'path', type: 'string', required: true }, path: { in: 'path', type: 'string', required: true, segments: true } } } } });
/** A fetch answering each request with the next answer, counting requests and the body chunks pulled from the provider. */
const streaming = (...answers: (() => Response)[]) => {
  const seen = { requests: 0, urls: [] as string[] };
  const fetch = ((input: Request) => { seen.urls.push(input.url); const next = answers[Math.min(seen.requests++, answers.length - 1)]; return Promise.resolve(next?.() ?? new Response(null, { status: 500 })); }) as typeof globalThis.fetch;
  return { seen, fetch };
};
/** A body of `chunks` chunks of `size` bytes, each pulled only when asked, `gapMs` apart, failing after `failAfter`. */
const body = (chunks: number, size: number, { gapMs = 0, failAfter = Infinity } = {}) => {
  const pulled = { chunks: 0 };
  const stream = new ReadableStream<Uint8Array>({ async pull(controller) {
    if (pulled.chunks === failAfter) { controller.error(new TypeError('terminated')); return; }
    if (pulled.chunks === chunks) { controller.close(); return; }
    if (gapMs > 0) await new Promise(resolve => { setTimeout(resolve, gapMs); });
    pulled.chunks += 1;
    controller.enqueue(new Uint8Array(size).fill(pulled.chunks % 256));
  } }, { highWaterMark: 0 });
  return { pulled, stream };
};
const download = (fetch: typeof globalThis.fetch, path = 'a/b.txt', token: () => Promise<string> = () => Promise.resolve('k')) =>
  client(files, { token, fetch }).objects.download({ bucket: 'b1', path });

/** A Response subclass holding no native body that exposes its own stream, its clone() teeing that stream as a coherent
 * subclass's would, or throwing when it `refuses`. */
class OwnStream extends Response {
  stream: ReadableStream<Uint8Array>;
  readonly refuses: boolean;
  constructor(stream: ReadableStream<Uint8Array>, refuses = false) {
    super(null, { status: 200 });
    this.stream = stream;
    this.refuses = refuses;
  }
}
Object.defineProperties(OwnStream.prototype, {
  body: { get(this: OwnStream) { return this.stream; } },
  clone: { value(this: OwnStream) {
    if (this.refuses) throw new TypeError('clone refused');
    const [mine, theirs] = this.stream.tee();
    this.stream = mine;
    return new OwnStream(theirs);
  } },
});
test("an app's Response is never handed to the HTTP dependency: a subclass's own stream is neither cloned nor pulled before the caller reads it", async () => {
  const { pulled, stream } = body(2, 4);
  const answer = new OwnStream(stream);
  const response = await download(() => Promise.resolve(answer));
  expect([pulled.chunks, answer.stream]).toEqual([0, stream]);
  expect((await response?.arrayBuffer())?.byteLength).toBe(8);
  const refusing = new OwnStream(new Response('<r><a>1</a></r>').body as ReadableStream<Uint8Array>, true);
  await expect(client(listed, { token: 'k', fetch: () => Promise.resolve(refusing) }).json('/x')).resolves.toEqual({ r: { a: '1' } });
});

test('a download answers the platform Response, its body unread: one whose chunks arrive past timeoutMs is read whole by the caller, one request', async () => {
  const { stream } = body(5, 4, { gapMs: 40 });
  const { seen, fetch } = streaming(() => new Response(stream, { headers: { 'content-type': 'application/pdf', 'content-length': '20' } }));
  const answer = await download(fetch);
  expect(answer).toBeInstanceOf(Response);
  expect([answer?.status, answer?.headers.get('content-type'), answer?.headers.get('content-length')]).toEqual([200, 'application/pdf', '20']);
  expect((await answer?.arrayBuffer())?.byteLength).toBe(20);
  expect(seen).toEqual({ requests: 1, urls: [`${BASE}/object/b1/a/b.txt`] });
});

// A stream branch fills its queue of one chunk as it is made: one chunk may be pulled ahead, never the body.
test('the engine reads nothing of a download and holds nothing: at most one chunk pulled before the caller reads, and 256 MiB read through it without the memory growing by its size', async () => {
  const { pulled, stream } = body(256, MIB);
  const { fetch } = streaming(() => new Response(stream));
  const answer = await download(fetch);
  const ahead = pulled.chunks <= 1;
  const start = process.memoryUsage().arrayBuffers;
  let peak = 0;
  let read = 0;
  const reader = (answer as Response).body?.getReader() as ReadableStreamDefaultReader<Uint8Array> | undefined;
  for (let next = await reader?.read(); next !== undefined && !next.done; next = await reader?.read()) {
    read += next.value.byteLength;
    peak = Math.max(peak, process.memoryUsage().arrayBuffers - start);
  }
  expect({ ahead, read: read / MIB, held: peak < 128 * MIB }).toEqual({ ahead: true, read: 256, held: true });
});

test('a download whose body is cut midway rejects the caller\'s read with `terminated`, never a short body, and is not sent again: one request', async () => {
  const { stream } = body(5, 4, { failAfter: 2 });
  const { seen, fetch } = streaming(() => new Response(stream), () => new Response('again'));
  const answer = await download(fetch);
  await expect(answer?.arrayBuffer()).rejects.toThrow('terminated');
  expect(seen.requests).toBe(1);
});

test('a download is a read: a 503 before its 2xx is sent again, a 404 with notFound is null, a 403 is rejected, a 300 is request_failed', async () => {
  const twice = streaming(() => Response.json({}, { status: 503 }), () => new Response('kit-bytes'));
  await expect((await download(twice.fetch))?.text()).resolves.toBe('kit-bytes');
  expect(twice.seen.requests).toBe(2);
  await expect(download(streaming(() => Response.json({ error: 'gone' }, { status: 404 })).fetch)).resolves.toBeNull();
  await expect(download(streaming(() => Response.json({ error: 'no' }, { status: 403 })).fetch)).rejects.toMatchObject({ code: 'rejected', status: 403 });
  const moved = streaming(() => new Response(null, { status: 300, headers: { location: 'https://signed.other.test/x' } }));
  await expect(download(moved.fetch)).rejects.toMatchObject({ code: 'request_failed', status: 300 });
  expect(moved.seen.urls).toEqual([`${BASE}/object/b1/a/b.txt`]);
});

test('a download answered an empty 204, or a 200 of JSON or of nothing, is that Response, never null or its JSON read: one request each', async () => {
  for (const [status, sent] of [[204, null], [200, '{"id":"a"}'], [200, '']] as const) {
    const { seen, fetch } = streaming(() => new Response(sent, { status }));
    const answer = await download(fetch);
    expect(answer).toBeInstanceOf(Response);
    expect([answer?.status, await answer?.text(), seen.requests]).toEqual([status, sent ?? '', 1]);
  }
});

test('a segments value is split on `/`, each part encoded: `a b/c%` is sent as a%20b/c%25', async () => {
  const { seen, fetch } = streaming(() => new Response('x'));
  await download(fetch, 'a b/c%');
  expect(seen.urls).toEqual([`${BASE}/object/b1/a%20b/c%25`]);
});

test.each(['a/../b', './x', 'a//b', '', 'a/', '/a', '..'])('hostile: a segments value %j is param_invalid with zero token reads and zero requests', async value => {
  const reads = { token: 0 };
  const { seen, fetch } = streaming(() => new Response('x'));
  await expect(download(fetch, value, () => { reads.token += 1; return Promise.resolve('k'); })).rejects.toThrow(new TypeError('param_invalid: path'));
  expect({ ...reads, requests: seen.requests }).toEqual({ token: 0, requests: 0 });
});

const parted = defineProvider({ id: 'parted', name: 'Parted', auth: [{ kind: 'key' }],
  http: { baseUrl: BASE, headers: { 'content-type': 'application/json' }, retry: { limit: 2, defaultWaitMs: 0 } },
  operations: {
    'files.create': { method: 'POST', path: '/files', multipart: true, params: { fileName: { in: 'form', type: 'string', required: true },
      file: { in: 'form', type: 'bytes', required: true }, tags: { in: 'form', type: ['string'] }, overwrite: { in: 'form', type: false, required: true },
      folder: { in: 'query', type: 'string' } }, result: { id: 'string' } },
    'memberships.create': { method: 'POST', path: '/memberships', multipart: true, params: { person: { in: 'query', type: 'string', required: true } } },
  } });
/** Each request's method, URL, content type, content length, transfer encoding and body as bytes. */
const recording = (...answers: (() => Response)[]) => {
  const sent: { url: string; type: string | null; length: string | null; chunked: string | null; body: Buffer; key: string | null }[] = [];
  let at = 0;
  const fetch = (async (input: Request) => {
    sent.push({ url: input.url, type: input.headers.get('content-type'), length: input.headers.get('content-length'), chunked: input.headers.get('transfer-encoding'),
      body: Buffer.from(await input.arrayBuffer()), key: input.headers.get('authorization') });
    return answers[Math.min(at++, answers.length - 1)]?.() ?? Response.json({ id: 'x' });
  }) as typeof globalThis.fetch;
  return { sent, fetch };
};
const file = () => new File(['kit-bytes'], 'a"b\r\n.txt', { type: 'text/plain' });

test('a multipart operation sends its form parameters as parts in declared order, a file part from a File, a list as its JSON, with one boundary, its type over the entry\'s and an exact length', async () => {
  const { sent, fetch } = recording();
  await client(parted, { token: 'k', fetch, headers: { 'content-type': 'application/xml' } }).files.create({ fileName: 'r\neport', file: file(), tags: ['a', 'b'], overwrite: false, folder: 'f' });
  const [one] = sent;
  const boundary = /^multipart\/form-data; boundary=(.+)$/u.exec(one?.type ?? '')?.[1] ?? '';
  expect(boundary.length).toBeGreaterThan(20);
  expect(one?.body.toString('utf8')).toBe([`--${boundary}`, 'Content-Disposition: form-data; name="fileName"', '', 'r\r\neport',
    `--${boundary}`, 'Content-Disposition: form-data; name="file"; filename="a%22b%0D%0A.txt"', 'Content-Type: text/plain', '', 'kit-bytes',
    `--${boundary}`, 'Content-Disposition: form-data; name="tags"', '', '["a","b"]',
    `--${boundary}`, 'Content-Disposition: form-data; name="overwrite"', '', 'false', `--${boundary}--`, ''].join('\r\n'));
  expect([one?.url, one?.length, one?.chunked]).toEqual([`${BASE}/files?folder=f`, String(one?.body.length), null]);
});

test('a multipart operation with no form parameter sends an empty multipart body, as `json` sends `{}`', async () => {
  const { sent, fetch } = recording(() => new Response(null, { status: 201 }));
  await client(parted, { token: 'k', fetch }).memberships.create({ person: 'p1' });
  const boundary = /boundary=(.+)$/u.exec(sent[0]?.type ?? '')?.[1] ?? '';
  expect([sent[0]?.url, sent[0]?.body.toString('utf8'), sent[0]?.length]).toEqual([`${BASE}/memberships?person=p1`, `--${boundary}--\r\n`, String(boundary.length + 6)]);
});

test('a same-origin 307 and a 401 renewal resend the same bytes, boundary included; a 429 is never sent again: one, two and one token reads', async () => {
  const moved = recording(() => new Response(null, { status: 307, headers: { location: `${BASE}/files/again` } }), () => Response.json({ id: 'x' }));
  await client(parted, { token: 'k', fetch: moved.fetch }).files.create({ fileName: 'n', file: file(), overwrite: false });
  expect([moved.sent.length, moved.sent[1]?.url, moved.sent[0]?.body.equals(moved.sent[1]?.body ?? Buffer.alloc(0)), moved.sent[0]?.type === moved.sent[1]?.type]).toEqual([2, `${BASE}/files/again`, true, true]);
  const tokens = ['k1', 'k2'];
  const renewed = recording(() => Response.json({}, { status: 401 }), () => Response.json({ id: 'x' }));
  await client(parted, { token: () => Promise.resolve(tokens.shift() ?? 'k3'), fetch: renewed.fetch }).files.create({ fileName: 'n', file: file(), overwrite: false });
  expect([renewed.sent.map(one => one.key), renewed.sent[0]?.body.equals(renewed.sent[1]?.body ?? Buffer.alloc(0))]).toEqual([['Bearer k1', 'Bearer k2'], true]);
  const limited = recording(() => Response.json({}, { status: 429, headers: { 'retry-after': '0' } }));
  await expect(client(parted, { token: 'k', fetch: limited.fetch }).files.create({ fileName: 'n', file: file(), overwrite: false })).rejects.toMatchObject({ code: 'rate_limited' });
  expect(limited.sent).toHaveLength(1);
});

test.each([['a string', 'kit-bytes'], ['a byte array', new Uint8Array([1])], ['a stream', new ReadableStream()], ['a plain object', { size: 1, type: '' }]] as const)(
  'hostile: a file part given %s is param_invalid with zero token reads and zero requests', async (_, value) => {
    const reads = { token: 0 };
    const { sent, fetch } = recording();
    await expect(client(parted, { token: () => { reads.token += 1; return Promise.resolve('k'); }, fetch }).files.create({ fileName: 'n', file: value as never, overwrite: false }))
      .rejects.toThrow(new TypeError('param_invalid: file'));
    expect({ ...reads, requests: sent.length }).toEqual({ token: 0, requests: 0 });
  });

test("an app's multipart operation with no place for it is refused when its client is built: a GET, GraphQL, beside `json` or a body parameter; a file or object form part without multipart", () => {
  const entry = (op: object) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: { op } }) as Entry;
  for (const op of [{ path: '/a', multipart: true }, { graphql: 'mutation { a }', multipart: true }, { method: 'POST', path: '/a', multipart: true, json: true },
    { method: 'POST', path: '/a', multipart: true, params: { q: { in: 'body', type: 'string' } } }]) {
    expect(() => client(entry(op), { token: 'k' })).toThrow(new TypeError('multipart_unplaced: op'));
  }
  expect(() => client(entry({ method: 'POST', path: '/a', params: { f: { in: 'form', type: 'bytes' } } }), { token: 'k' })).toThrow(new TypeError('param_unplaced: op f'));
  expect(() => client(entry({ method: 'POST', path: '/a', params: { f: { in: 'form', type: { a: 'string' } } } }), { token: 'k' })).toThrow(new TypeError('param_unplaced: op f'));
  expect(() => client(entry({ method: 'POST', path: '/a', multipart: true, params: { f: { in: 'form', type: { file: 'bytes' } } } }), { token: 'k' })).toThrow(new TypeError('param_unplaced: op f'));
});

const raw = defineProvider({ id: 'raw', name: 'Raw', auth: [{ kind: 'key' }], http: { baseUrl: BASE, headers: { 'content-type': 'application/vnd.api+json' } },
  operations: { 'objects.create': { method: 'POST', kind: 'write', path: '/object/{path}', result: { Key: 'string' },
    params: { path: { in: 'path', type: 'string', required: true, segments: true }, file: { in: 'body', type: 'bytes', required: true } } } } });

test("a raw upload sends the Blob as the whole body, its own type over the entry's and the app's (else application/octet-stream) and its size", async () => {
  const { sent, fetch } = recording(() => Response.json({ Key: 'x' }));
  const api = client(raw, { token: 'k', fetch, headers: { 'content-type': 'text/xml' } });
  await api.objects.create({ path: 'docs/a b.pdf', file: new Blob([new Uint8Array([0, 255, 7])], { type: 'application/pdf' }) });
  await api.objects.create({ path: 'docs/c', file: new Blob(['kit-bytes']) });
  expect(sent.map(one => [one.url, one.type, one.length, [...one.body]])).toEqual([[`${BASE}/object/docs/a%20b.pdf`, 'application/pdf', '3', [0, 255, 7]],
    [`${BASE}/object/docs/c`, 'application/octet-stream', '9', [...Buffer.from('kit-bytes')]]]);
});

test('a raw upload refused with a 401 is sent again whole after the renewal: two token reads, two requests with identical bodies', async () => {
  const tokens = ['k1', 'k2'];
  const { sent, fetch } = recording(() => Response.json({}, { status: 401 }), () => Response.json({ Key: 'x' }));
  await client(raw, { token: () => Promise.resolve(tokens.shift() ?? 'k3'), fetch }).objects.create({ path: 'a', file: new Blob(['kit-bytes']) });
  expect([tokens.length, sent.map(one => one.key), sent[0]?.body.equals(sent[1]?.body ?? Buffer.alloc(0))]).toEqual([0, ['Bearer k1', 'Bearer k2'], true]);
});

/** A File whose own getters say other than its bytes, as a subclass's would: what only an app's own code can make. */
const lying = (lie: { size?: number; type?: string; name?: string; stream?: true }) => {
  const file = new File(['the real bytes'], 'real.txt', { type: 'text/plain' });
  for (const key of ['size', 'type', 'name'] as const) if (lie[key] !== undefined) Object.defineProperty(file, key, { get: () => lie[key] });
  if (lie.stream) Object.defineProperty(file, 'stream', { value: () => new Blob(['other bytes']).stream() });
  return file;
};

test.each([['a size', { size: 4 }], ['a type holding CR LF', { type: 'text/plain\r\ncontent-disposition: form-data; name="overwrite"' }], ['another type', { type: 'image/png' }]] as const)(
  "hostile: a Blob whose own getters state %s its bytes do not have is param_invalid, raw or a file part, with zero token reads and zero requests", async (_, lie) => {
    const reads = { token: 0 };
    const token = () => { reads.token += 1; return Promise.resolve('k'); };
    const { sent, fetch } = recording();
    await expect(client(raw, { token, fetch }).objects.create({ path: 'a', file: lying(lie) })).rejects.toThrow(new TypeError('param_invalid: file'));
    await expect(client(parted, { token, fetch }).files.create({ fileName: 'n', file: lying(lie), overwrite: false })).rejects.toThrow(new TypeError('param_invalid: file'));
    await expect(client(raw, { token, fetch }).objects.create({ path: 'a', file: Object.create(Blob.prototype) as Blob })).rejects.toThrow(new TypeError('param_invalid: file'));
    expect({ ...reads, requests: sent.length }).toEqual({ token: 0, requests: 0 });
  });

test.each([['a revoked Proxy', () => { const { proxy, revoke } = Proxy.revocable({}, {}); revoke(); return proxy; }],
  ['an object whose prototype is a Proxy that throws', () => Object.create(new Proxy({}, { getPrototypeOf: () => { throw new TypeError('read'); } })) as unknown]] as [string, () => unknown][])(
  "hostile: a file argument that is %s is param_invalid, raw or a file part, never the value's own error: zero token reads and zero requests", async (_, make) => {
    const reads = { token: 0 };
    const token = () => { reads.token += 1; return Promise.resolve('k'); };
    const { sent, fetch } = recording();
    await expect(client(raw, { token, fetch }).objects.create({ path: 'a', file: make() as Blob })).rejects.toThrow(new TypeError('param_invalid: file'));
    await expect(client(parted, { token, fetch }).files.create({ fileName: 'n', file: make() as Blob, overwrite: false })).rejects.toThrow(new TypeError('param_invalid: file'));
    expect({ ...reads, requests: sent.length }).toEqual({ token: 0, requests: 0 });
  });

test('a file opened from disk is copied as an argument without its bytes read: 256 MiB sent whole with its length, the memory not grown by its size before or while it is sent', async () => {
  const folder = mkdtempSync(fileURLToPath(new URL('../.bytes-test-', import.meta.url)));
  try {
    const path = join(folder, 'upload.bin');
    const fd = openSync(path, 'w');
    for (let mib = 0; mib < 256; mib++) writeSync(fd, Buffer.alloc(MIB, mib));
    closeSync(fd);
    const file = await openAsBlob(path);
    const start = process.memoryUsage();
    const seen = { length: '', read: 0, before: 0, peak: 0 };
    const fetch = (async (input: Request) => {
      seen.length = input.headers.get('content-length') ?? '';
      seen.before = process.memoryUsage().rss - start.rss;
      const reader = input.body?.getReader() as ReadableStreamDefaultReader<Uint8Array> | undefined;
      for (let next = await reader?.read(); next !== undefined && !next.done; next = await reader?.read()) {
        seen.read += next.value.byteLength;
        seen.peak = Math.max(seen.peak, process.memoryUsage().arrayBuffers - start.arrayBuffers);
      }
      return Response.json({ Key: 'x' });
    }) as typeof globalThis.fetch;
    await client(raw, { token: 'k', fetch }).objects.create({ path: 'big.bin', file });
    expect({ length: seen.length, read: seen.read / MIB, before: seen.before < 128 * MIB, held: seen.peak < 128 * MIB })
      .toEqual({ length: String(256 * MIB), read: 256, before: true, held: true });
  } finally { rmSync(folder, { recursive: true, force: true }); }
}, 30_000);

test("a Blob whose own stream or name says otherwise is sent as the bytes it holds, with their length and its own filename: one request each", async () => {
  const { sent, fetch } = recording(() => Response.json({ Key: 'x', id: 'x' }));
  await client(raw, { token: 'k', fetch }).objects.create({ path: 'a', file: lying({ stream: true }) });
  await client(parted, { token: 'k', fetch }).files.create({ fileName: 'n', file: lying({ stream: true, name: 'x\r\ncontent-type: a/b' }), overwrite: false });
  expect([sent[0]?.body.toString('utf8'), sent[0]?.length, sent[0]?.type]).toEqual(['the real bytes', '14', 'text/plain']);
  expect([sent[1]?.body.includes('the real bytes'), sent[1]?.body.includes('other bytes'), sent[1]?.body.includes('filename="real.txt"'),
    sent[1]?.length === String(sent[1]?.body.length)]).toEqual([true, false, true, true]);
});

test("an app's raw body that is not the operation's only body, or beside `json` or `multipart`, is refused when its client is built", () => {
  const entry = (op: object) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: { op } }) as Entry;
  const file = { in: 'body', type: 'bytes', required: true };
  expect(() => client(entry({ method: 'POST', path: '/a', params: { file, name: { in: 'body', type: 'string' } } }), { token: 'k' })).toThrow(new TypeError('param_unplaced: op file'));
  expect(() => client(entry({ method: 'POST', path: '/a', json: true, params: { file } }), { token: 'k' })).toThrow(TypeError);
  expect(() => client(entry({ method: 'POST', path: '/a', multipart: true, params: { file } }), { token: 'k' })).toThrow(TypeError);
  expect(() => client(entry({ method: 'POST', path: '/a', params: { file } }), { token: 'k' })).not.toThrow();
});

test("hostile: an app's paged upload, a raw body or a multipart file part, is refused when its client is built with zero token reads and zero requests", () => {
  const reads = { token: 0 };
  const { sent, fetch } = recording();
  const token = () => { reads.token += 1; return Promise.resolve('k'); };
  const entry = (op: object) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } }, operations: { op } }) as Entry;
  expect(() => client(entry({ method: 'POST', path: '/a', paging: 'cursor', params: { file: { in: 'body', type: 'bytes', required: true } } }), { token, fetch })).toThrow(new TypeError('bytes_unplaced: op'));
  expect(() => client(entry({ method: 'POST', path: '/a', paging: 'cursor', multipart: true, params: { file: { in: 'form', type: 'bytes', required: true } } }), { token, fetch })).toThrow(TypeError);
  expect({ ...reads, requests: sent.length }).toEqual({ token: 0, requests: 0 });
});

test.each([['a write', { method: 'POST', kind: 'write', path: '/a' }], ['a POST that names no kind', { method: 'POST', path: '/a' }], ['a DELETE', { method: 'DELETE', path: '/a' }],
  ['a PUT', { method: 'PUT', path: '/a' }]] as const)("hostile: an app's download on %s is refused when its client is built with zero token reads and zero requests", (_, op) => {
  const reads = { token: 0 };
  const { sent, fetch } = recording();
  const entry = { id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: { op: { ...op, result: 'bytes' } } } as Entry;
  expect(() => client(entry, { token: () => { reads.token += 1; return Promise.resolve('k'); }, fetch })).toThrow(new TypeError('bytes_unplaced: op'));
  expect({ ...reads, requests: sent.length }).toEqual({ token: 0, requests: 0 });
});

test('an optional raw file left out sends no body and no content type; given, it is the whole body: one request each', async () => {
  const optional = defineProvider({ id: 'opt', name: 'Opt', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    operations: { 'objects.create': { method: 'POST', kind: 'write', path: '/object/{path}', result: { Key: 'string' },
      params: { path: { in: 'path', type: 'string', required: true }, file: { in: 'body', type: 'bytes' } } } } });
  const { sent, fetch } = recording(() => Response.json({ Key: 'x' }));
  const api = client(optional, { token: 'k', fetch });
  await api.objects.create({ path: 'a' });
  await api.objects.create({ path: 'b', file: new Blob(['kit-bytes']) });
  expect(sent.map(one => [one.type, one.length, one.body.toString('utf8')])).toEqual([[null, null, ''], ['application/octet-stream', '9', 'kit-bytes']]);
});

test("hostile: an app's nullable 'bytes' parameter, raw or a file part, is refused when its client is built with zero token reads and zero requests", () => {
  const reads = { token: 0 };
  const { sent, fetch } = recording();
  const token = () => { reads.token += 1; return Promise.resolve('k'); };
  const entry = (op: object) => ({ id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: { op } }) as Entry;
  expect(() => client(entry({ method: 'POST', path: '/a', params: { file: { in: 'body', type: 'bytes', nullable: true } } }), { token, fetch })).toThrow(new TypeError('param_unplaced: op file'));
  expect(() => client(entry({ method: 'POST', path: '/a', multipart: true, params: { file: { in: 'form', type: 'bytes', nullable: true } } }), { token, fetch })).toThrow(new TypeError('param_unplaced: op file'));
  expect({ ...reads, requests: sent.length }).toEqual({ token: 0, requests: 0 });
});

test('a JSON body whose object declares the keys toString, valueOf and constructor is sent as declared: one request', async () => {
  const keyed = defineProvider({ id: 'keys', name: 'Keys', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    operations: { 'items.create': { method: 'POST', kind: 'write', path: '/items',
      params: { item: { in: 'body', type: { toString: 'string', valueOf: 'string', constructor: 'string' }, required: true } } } } });
  const { sent, fetch } = recording(() => Response.json({}));
  await client(keyed, { token: 'k', fetch }).items.create({ item: { toString: 'a', valueOf: 'b', constructor: 'c' } });
  expect(sent.map(one => JSON.parse(one.body.toString('utf8')) as unknown)).toEqual([{ item: { toString: 'a', valueOf: 'b', constructor: 'c' } }]);
});

test('hostile: an operation on a named base the URL parser refuses (a port past 65535) is base_host_refused when its client is built, with zero token reads, zero client id reads and zero requests', () => {
  const reads = { token: 0, clientId: 0 };
  const { sent, fetch } = recording();
  const entry = { id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE, bases: { upload: 'https://upload.test:99999/v1' } },
    operations: { op: { base: 'upload', path: '/a' } } } as Entry;
  const options = { fetch, get token() { reads.token += 1; return 'k'; }, get clientId() { reads.clientId += 1; return 'c'; } };
  expect(() => client(entry, options as never)).toThrow(new TypeError('base_host_refused: w'));
  expect({ ...reads, requests: sent.length }).toEqual({ token: 0, clientId: 0, requests: 0 });
});

test("an operation's named base is read once, when its client is built: a base that a getter changes afterwards is never sent to", async () => {
  const { sent, fetch } = recording(() => Response.json({}));
  let reads = 0;
  const op = { path: '/a', get base() { reads += 1; return reads === 1 ? 'upload' : 'other'; } };
  const entry = { id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE, bases: { upload: 'https://upload.test/v1', other: 'https://other.test/v1' } },
    operations: { op } } as unknown as Entry;
  await (client(entry, { token: 'k', fetch }) as unknown as { op: () => Promise<unknown> }).op();
  expect([reads, sent.map(one => one.url)]).toEqual([1, ['https://upload.test/v1/a']]);
});

// An object's metadata answered as its headers, with no body: S3's HeadObject.
const metadata = { id: 'headed', name: 'Headed', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, operations: {
  'objects.get': { method: 'HEAD', path: '/o/{key}', notFound: 'null', params: { key: { in: 'path', type: 'string', required: true } },
    result: { 'content-length': 'integer', 'content-type?': 'string', 'x-flag?': 'boolean' } } } } as const satisfies Entry;
const headOf = (headers: Record<string, string>, status = 200) => {
  const fake = fakeFetch([{ url: /https:/, respond: () => new Response(null, { status, headers }) }]);
  return { fake, get: client(metadata as Entry, { token: 'k', fetch: fake.fetch }) as unknown as { objects: { get: (args: object) => Promise<unknown> } } };
};

test('a HEAD read answers its headers: lowercase names, an integer and a boolean read from their canonical text, a `key?` header left out', async () => {
  const { fake, get } = headOf({ 'Content-Length': '13', 'content-type': 'text/plain', 'x-flag': 'false', 'x-other': 'dropped' });
  await expect(get.objects.get({ key: 'a.txt' })).resolves.toEqual({ 'content-length': 13, 'content-type': 'text/plain', 'x-flag': false });
  expect(fake.calls.map(call => [call.method, call.url, call.body])).toEqual([['HEAD', `${BASE}/o/a.txt`, '']]);
  await expect(headOf({ 'content-length': '0' }).get.objects.get({ key: 'a' })).resolves.toEqual({ 'content-length': 0 });
});

test('a HEAD whose header is no canonical integer or boolean, or lacks a required header, is invalid_response; a 404 is null', async () => {
  // `Headers` trims a value's outer spaces, as HTTP does: ` 13` arrives as `13`.
  for (const length of ['abc', '-1', '01', '1e3', '0x10', '9007199254740993', '']) {
    await expect(headOf({ 'content-length': length }).get.objects.get({ key: 'a' }), length).rejects.toMatchObject({ code: 'invalid_response' });
  }
  for (const flag of ['TRUE', '1', 'yes']) {
    await expect(headOf({ 'content-length': '1', 'x-flag': flag }).get.objects.get({ key: 'a' }), flag).rejects.toMatchObject({ code: 'invalid_response' });
  }
  await expect(headOf({ 'content-type': 'text/plain' }).get.objects.get({ key: 'a' })).rejects.toMatchObject({ code: 'invalid_response' });
  await expect(headOf({}, 404).get.objects.get({ key: 'a' })).resolves.toBeNull();
});

test("a HEAD answered a body by an app's fetch never reads it: a 2xx reads its headers, an error is classified by its status, a rule on the body never holds", async () => {
  const errors = { failed: { path: 'E.ok', equals: 'no' }, rules: [{ when: { path: 'E.code', equals: 'from_body' }, code: 'unavailable' }] } as const;
  for (const xmlEntry of [false, true]) {
    const entry = { id: 'bodied', name: 'Bodied', auth: [{ kind: 'key' }], http: { baseUrl: BASE, xml: xmlEntry }, errors,
      operations: { 'objects.get': { method: 'HEAD', path: '/o', result: { 'content-length': 'integer' } } } } as Entry;
    for (const [status, outcome] of [[200, { 'content-length': 7 }], [400, 'request_failed']] as const) {
      let pulls = 0;
      const text = xmlEntry ? '<E><ok>no</ok><code>from_body</code></E>' : '{"E":{"ok":"no","code":"from_body"}}';
      const body = new ReadableStream({ pull(controller) { pulls += 1; controller.enqueue(new TextEncoder().encode(text)); controller.close(); } }, { highWaterMark: 0 });
      const { fetch } = fakeFetch([{ url: /https:/, respond: () => new Response(body, { status, headers: { 'content-length': '7' } }) }]);
      const call = (client(entry, { token: 'k', fetch }) as unknown as { objects: { get: () => Promise<unknown> } }).objects.get();
      await (typeof outcome === 'string' ? expect(call).rejects.toMatchObject({ code: outcome }) : expect(call).resolves.toEqual(outcome));
      expect(pulls, `${String(xmlEntry)} ${String(status)}`).toBe(0);
    }
  }
});

test("a JSON entry's text declared an integer or a boolean is still refused: only XML text and a HEAD's headers are read as one", async () => {
  const counted = defineProvider({ id: 'counted', name: 'Counted', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    operations: { 'a.get': { path: '/a', result: { n: 'integer', ok: 'boolean' } } } });
  for (const body of [{ n: '13', ok: true }, { n: 13, ok: 'true' }]) {
    const { fetch } = fakeFetch([{ url: /https:/, respond: json(body) }]);
    await expect(client(counted, { token: 'k', fetch }).a.get()).rejects.toMatchObject({ code: 'invalid_response' });
  }
});

test("an XML list's record whose integer or boolean leaf is not canonical is skipped and reported; the rest are read as numbers and booleans", async () => {
  const sized = defineProvider({ id: 'sized', name: 'Sized', auth: [{ kind: 'key' }], http: { baseUrl: BASE, xml: true },
    paging: { token: { kind: 'cursor', next: 'R.Next', send: { query: 't' } } },
    operations: { 'objects.list': { path: '/b', paging: 'token', records: 'R.Contents', result: { R: { Contents: [{ Key: 'string', 'Size?': 'integer', 'Kept?': 'boolean' }], 'Next?': 'string' } } } } });
  const object = (key: string, size: string, kept = 'true') => `<Contents><Key>${key}</Key><Size>${size}</Size><Kept>${kept}</Kept></Contents>`;
  const { fetch } = fakeFetch([{ url: /./u, respond: xml(`<R>${object('a', '13')}${object('b', '01')}${object('c', '0', 'false')}${object('d', '-1')}${object('e', '7', 'TRUE')}${object('f', '2', '1')}${object('g', ' 13')}</R>`) }]);
  const skipped: unknown[] = [];
  const read: unknown[] = [];
  for await (const item of client(sized, { token: 'k', fetch }).objects.list({}, { onSkipped: ids => skipped.push(...ids) })) read.push(item);
  expect({ read, skipped }).toEqual({ read: [{ Key: 'a', Size: 13, Kept: true }, { Key: 'c', Size: 0, Kept: false }], skipped: [null, null, null, null, null] });
});

test("an app's HEAD operation that pages, holds a body, a form or `json`, is GraphQL, or whose result is no flat object of lowercase header names or names a credential or a link, is refused when built, before the token", () => {
  const token = vi.fn(() => Promise.resolve('k'));
  const head = { method: 'HEAD', path: '/o', result: { 'content-length': 'integer' } } as const;
  for (const op of [{ ...head, paging: 'c' }, { ...head, json: true }, { ...head, params: { a: { in: 'body', type: 'string' } } }, { ...head, params: { a: { in: 'form', type: 'string' } } },
    { ...head, result: { 'set-cookie': 'string' } }, { ...head, result: { 'Content-Length': 'integer' } }, { ...head, result: { 'x-a': 'unknown' } }, { ...head, result: { 'x-a': 'number' } },
    { ...head, result: { 'x-a': { b: 'string' } } }, { ...head, result: ['string'] }, { ...head, result: 'bytes' }, { method: 'HEAD', path: '/o' }, { ...head, result: null },
    { graphql: 'query { a }', method: 'HEAD', result: { 'content-length': 'integer' } }, { ...head, noContent: 'null' },
    { ...head, result: { 'x.request-id': 'string' } }, // a dot in a result key is a path in every shape
    ...['set-cookie2', 'authorization', 'proxy-authorization', 'www-authenticate', 'proxy-authenticate', 'location'].map(name => ({ ...head, result: { [`${name}?`]: 'string' } }))]) {
    const entry = { id: 'w', name: 'W', auth: [{ kind: 'key' }], http: { baseUrl: BASE }, paging: { c: { kind: 'cursor', next: 'n', send: { query: 'c' } } },
      operations: { 'o.get': op } } as Entry;
    expect(() => client(entry, { token, fetch: fakeFetch([]).fetch }), JSON.stringify(op)).toThrow(new TypeError('head_unplaced: o.get'));
  }
  expect(token).not.toHaveBeenCalled();
});

test("a HEAD sends no framing header: an app's or a call's content-length and transfer-encoding are dropped", async () => {
  const framing = { 'content-length': '5', 'transfer-encoding': 'chunked' };
  const fake = fakeFetch([{ url: /https:/, respond: () => new Response(null, { headers: { 'content-length': '7' } }) }]);
  await client(metadata as Entry, { token: 'k', headers: framing, fetch: fake.fetch }).request('/o/a', { method: 'HEAD', headers: framing });
  await (client(metadata as Entry, { token: 'k', headers: framing, fetch: fake.fetch }) as unknown as { objects: { get: (args: object) => Promise<unknown> } }).objects.get({ key: 'a' });
  expect(fake.calls.map(call => [call.method, call.headers['content-length'], call.headers['transfer-encoding'], call.bytes.length]))
    .toEqual([['HEAD', undefined, undefined, 0], ['HEAD', undefined, undefined, 0]]);
});

test.each(['GET', 'DELETE', 'POST'] as const)("a %s that sends no body sends no framing header: an app's or a call's content-length and transfer-encoding are dropped", async method => {
  const framing = { 'content-length': '5', 'transfer-encoding': 'chunked' };
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({}) }]);
  await client(metadata as Entry, { token: 'k', headers: framing, fetch: fake.fetch }).request('/o/a', { method, headers: framing });
  expect(fake.calls.map(call => [call.method, call.headers['content-length'], call.headers['transfer-encoding'], call.bytes.length]))
    .toEqual([[method, undefined, undefined, 0]]);
});

test('a records list is optional or required as its declared key reads it, a key holding a dot included', async () => {
  // One key `a.items?`: a page without it has no records.
  expect(await sparseWalk('a.items', { 'a.items?': [{ id: 'string' }], 'nextPageToken?': 'string' }, 'cursor', [['t', { 'a.items': [{ id: 'a' }] }], [undefined, {}]]))
    .toEqual([[{ id: 'a' }], undefined, 2]);
  // A required `a.items` beside a nested `a: { items? }`: the required key is the list, and a page without it is malformed.
  expect(await sparseWalk('a.items', { 'a.items': [{ id: 'string' }], 'a?': { 'items?': [{ id: 'string' }] }, 'nextPageToken?': 'string' }, 'cursor',
    [['t', { 'a.items': [{ id: 'a' }] }], [undefined, { a: {} }]])).toEqual([[{ id: 'a' }], expect.objectContaining({ code: 'invalid_response' }), 2]);
});

test("a HEAD's error is classified by its status and headers, never a body: a header rule holds, a body rule never does, the error thrown or answered", async () => {
  const entry = { id: 'ruled', name: 'Ruled', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
    errors: { rules: [{ when: { header: 'x-why', equals: 'slow' }, code: 'rate_limited' }, { when: { path: 'E.code', equals: 'from_body' }, code: 'unavailable' }] },
    operations: { 'objects.get': { method: 'HEAD', path: '/o', result: { 'content-length': 'integer' } } } } as Entry;
  const thrown = (headers: Record<string, string>): typeof fetch => (input, init) => {
    const error = new HTTPError(new Response(null, { status: 400, headers }), new Request(input, init), {} as never);
    return Promise.reject(Object.assign(error, { data: { E: { code: 'from_body' } } }));
  };
  const answered = (headers: Record<string, string>) => fakeFetch([{ url: /https:/, respond: () => Response.json({ E: { code: 'from_body' } }, { status: 400, headers }) }]).fetch;
  for (const [fetch, code] of [[thrown({}), 'request_failed'], [thrown({ 'x-why': 'slow' }), 'rate_limited'],
    [answered({}), 'request_failed'], [answered({ 'x-why': 'slow' }), 'rate_limited']] as const) {
    await expect((client(entry, { token: 'k', fetch }) as unknown as { objects: { get: () => Promise<unknown> } }).objects.get()).rejects.toMatchObject({ code, status: 400 });
  }
});

test("an XML walk's `key?` records list left out reads as no records only beside its holder: a page without the holder is invalid_response", async () => {
  const listed = defineProvider({ id: 'listed', name: 'Listed', auth: [{ kind: 'key' }], http: { baseUrl: BASE, xml: true },
    paging: { token: { kind: 'cursor', next: 'R.Next', send: { query: 't' } } },
    operations: { 'objects.list': { path: '/b', paging: 'token', records: 'R.Items', result: { R: { 'Items?': [{ Key: 'string' }], 'Next?': 'string' } } } } });
  for (const [last, error] of [['<R/>', undefined], ['<B/>', expect.objectContaining({ code: 'invalid_response' })]] as const) {
    const fake = fakeFetch([{ url: /./u, respond: sequence(xml('<R><Items><Key>a</Key></Items><Next>t</Next></R>'), xml(last)) }]);
    const walk = await walked(client(listed, { token: 'k', fetch: fake.fetch }).objects.list());
    expect([walk.seen, walk.error, fake.calls.length], last).toEqual([[{ Key: 'a' }], error, 2]);
  }
});

test.each(['cursor', 'url'] as const)('on a %s walk, a page leaving its `key?` list out beside a malformed next value is invalid_response; an end marker ends the walk', async kind => {
  // A cursor walk refuses an object, a list or `true`, and reads any other number as an end; a link walk refuses any non-text.
  for (const next of kind === 'cursor' ? [{}, true, ['t']] : [{}, true, -1, 1.5, ['t']]) {
    expect(await sparseWalk('items', optional, kind, [['t', { items: [{ id: 'a' }] }], [undefined, { nextPageToken: next }]]), JSON.stringify(next))
      .toEqual([[{ id: 'a' }], expect.objectContaining({ code: 'invalid_response' }), 2]);
  }
  // A next link that is blank names no address, which a link walk refuses on any page.
  for (const next of kind === 'cursor' ? ['', null, false, 0, -1, 1.5] : [null]) {
    expect(await sparseWalk('items', optional, kind, [['t', { items: [{ id: 'a' }] }], [undefined, { nextPageToken: next }]])).toEqual([[{ id: 'a' }], undefined, 2]);
  }
});

test('on a link walk a false `more` ends the walk whatever its link holds, its `key?` list left out or empty; a true or absent one hands the link to its reader, which refuses a malformed one', async () => {
  const plain = sparse('items', { ...optional, 'more?': 'boolean' });
  const flagged = { ...plain, paging: { ...plain.paging, url: { kind: 'nextUrl', next: 'nextPageToken', more: 'more' } } } as Entry;
  const walk = async (entry: Entry, last: object) => {
    const fake = fakeFetch([{ url: /https:/, respond: pagesOf('url', [['t', { items: [{ id: 'a' }], more: true }], [undefined, last]]) }]);
    const { seen, error } = await walked((client(entry, { token: 'k', fetch: fake.fetch }) as unknown as { a: { url: () => AsyncIterable<unknown> } }).a.url());
    return [seen, error, fake.calls.length];
  };
  for (const list of [{ items: [] }, {}]) {
    expect(await walk(flagged, { ...list, more: false, nextPageToken: {} }), JSON.stringify(list)).toEqual([[{ id: 'a' }], undefined, 2]);
    for (const [entry, more] of [[flagged, { more: true }], [plain, {}]] as const) {
      expect(await walk(entry, { ...list, ...more, nextPageToken: {} }), JSON.stringify([list, more])).toEqual([[{ id: 'a' }], expect.objectContaining({ code: 'invalid_response' }), 2]);
    }
  }
});

test("a `key?` records list behind nested keys has its holder read by the keys its path resolved to, never by a key holding the holder's dotted path", async () => {
  const nested = { a: { b: { 'c.items?': [{ id: 'string' }] } }, 'nextPageToken?': 'string' };
  const first = ['t', { a: { b: { 'c.items': [{ id: 'a' }] } } }] as const;
  expect(await sparseWalk('a.b.c.items', nested, 'cursor', [first, [undefined, { 'a.b': null, a: { b: {} } }]])).toEqual([[{ id: 'a' }], undefined, 2]);
  expect(await sparseWalk('a.b.c.items', nested, 'cursor', [first, [undefined, { 'a.b': {} }]])).toEqual([[{ id: 'a' }], expect.objectContaining({ code: 'invalid_response' }), 2]);
});

/** Lists bounded by their provider's record of each change: a cursor list with the bound in its query, one POSTed with
 * it in its body, and one paged by its last record's id. */
const changing = defineProvider({ id: 'changing', name: 'Changing', auth: [{ kind: 'key' }], http: { baseUrl: BASE },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } }, posted: { kind: 'cursor', next: 'next', send: { body: 'cursor' } },
    last: { kind: 'last', next: 'id', send: { query: 'after' }, list: 'items' } },
  operations: {
    'items.list': { path: '/items', paging: 'cursor', records: 'items', params: { changed: { in: 'query', type: 'string' }, q: { in: 'query', type: 'string' } },
      result: { items: [{ id: 'string', at: 'string' }], 'next?': 'string' }, since: { param: 'changed' } },
    'posted.list': { method: 'POST', kind: 'read', path: '/posted', paging: 'posted', records: 'items', params: { changed: { in: 'body', type: 'string' } },
      result: { items: [{ id: 'string', at: 'string' }], 'next?': 'string' }, since: { param: 'changed' } },
    'last.list': { path: '/last', paging: 'last', records: 'items', params: { changed: { in: 'query', type: 'string' } },
      result: { items: [{ id: 'string', at: 'string' }] }, since: { param: 'changed' } },
  } });
type Changing = keyof typeof changing.operations;
type Stored = Record<string, unknown> | null;
/** The instant `text` names, in epoch milliseconds. */
const ms = (text: string) => Date.parse(text);
/** A live provider holding `records` (each with the time it recorded its last change), answering one record a page in
 * id order, those changed at or after the bound only, each answer carrying `date()` as its `Date` header (none when it
 * gives undefined; the app's clock by default); `between(n)` runs after page `n` is answered, before the next is asked
 * for. */
function live(records: { id: string; at: string }[], date: () => string | undefined = () => new Date(Date.now()).toUTCString(), between: (page: number) => void = () => undefined) {
  const fake = fakeFetch([{ url: /https:/, respond: async request => {
    const url = new URL(request.url);
    const body = request.method === 'POST' ? JSON.parse(await request.text()) as Record<string, string> : {};
    const bound = url.searchParams.get('changed') ?? body.changed ?? null;
    const shown = records.filter(record => bound === null || ms(record.at) >= ms(bound)).sort((a, b) => (a.id < b.id ? -1 : 1));
    const after = url.searchParams.get('after');
    const index = after === null ? Number(url.searchParams.get('cursor') ?? body.cursor ?? 0) : shown.findIndex(record => record.id === after) + 1;
    const next = index + 1 >= shown.length ? undefined : String(index + 1);
    const answered = Response.json({ items: shown.slice(index, index + 1), ...next !== undefined && { next } }, { headers: date() === undefined ? {} : { date: date() ?? '' } });
    between(index + 1);
    return answered;
  } }]);
  return { fake, api: client(changing, { token: 'k', fetch: fake.fetch }) };
}
/** Every page of one pass from `from`, as JSON, and the bound each request sent. */
async function pass(provider: ReturnType<typeof live>, from: Stored = null, id: Changing = 'items.list', args: Record<string, unknown> = {}) {
  const before = provider.fake.calls.length;
  const read: { records: { id: string; at: string }[]; next: Stored; done: boolean }[] = [];
  for await (const page of provider.api.walk(id, args, { from: from as null })) read.push(JSON.parse(JSON.stringify(page)) as never);
  const sent = provider.fake.calls.slice(before).map(call => new URL(call.url).searchParams.get('changed') ?? (call.body === '' ? null : (JSON.parse(call.body) as { changed?: string }).changed ?? null));
  return { read, sent, end: read.at(-1)?.next ?? null };
}
/** The app's clocks until the test ends: the wall clock reads `at` and the monotonic one stands still, each moving only
 * as the test moves it (the setter returned, and its `elapse`). */
function clock(at: string) {
  let monotonic = 1000;
  const now = vi.spyOn(Date, 'now').mockReturnValue(ms(at));
  const tick = vi.spyOn(performance, 'now').mockImplementation(() => monotonic);
  onTestFinished(() => { now.mockRestore(); tick.mockRestore(); });
  return Object.assign((later: string) => { now.mockReturnValue(ms(later)); }, { elapse: (by: number) => { monotonic += by; } });
}
const digested = expect.stringMatching(/^[\da-f]{16}$/u) as string;

test('a record changed during a pass, behind the reader, while one read later is newer, is read by the next pass', async () => {
  clock('2026-01-15T10:00:00Z');
  const records = [{ id: 'a', at: '2026-01-15T09:00:00Z' }, { id: 'b', at: '2026-01-15T09:30:00Z' }];
  // After page one has read `a`, `a` changes, then `b`, which page two reads with the newer time.
  const provider = live(records, undefined, page => {
    if (page === 1) Object.assign(records, [{ id: 'a', at: '2026-01-15T10:05:00Z' }, { id: 'b', at: '2026-01-15T10:10:00Z' }]);
  });
  const first = await pass(provider);
  expect(first.read.map(page => page.records)).toEqual([[{ id: 'a', at: '2026-01-15T09:00:00Z' }], [{ id: 'b', at: '2026-01-15T10:10:00Z' }]]);
  expect(first.end).toStrictEqual({ page: null, call: digested, since: '2026-01-15T09:59:59Z' });
  const second = await pass(provider, first.end);
  expect(second.read.flatMap(page => page.records)).toEqual([{ id: 'a', at: '2026-01-15T10:05:00Z' }, { id: 'b', at: '2026-01-15T10:10:00Z' }]);
});

// Each row: the provider's `Date` on the first answer, the app's clock as the first request is sent, the milliseconds
// until its answer is in hand, and the bound of the next pass.
test.each([
  ['the app\'s send time, when the provider\'s Date is later by exactly the time the request took', 'Thu, 15 Jan 2026 10:00:04 GMT', '2026-01-15T10:00:01Z', 3000, '2026-01-15T10:00:00Z'],
  ['the provider\'s Date less the time a slow first answer took, never the Date itself', 'Thu, 15 Jan 2026 10:00:05 GMT', '2026-01-15T10:00:02.300Z', 5000, '2026-01-15T09:59:59Z'],
  ['the provider\'s clock at the send, when the app\'s runs ahead', 'Thu, 15 Jan 2026 10:00:02 GMT', '2026-01-15T10:00:05.700Z', 500, '2026-01-15T10:00:00Z'],
  ['the app\'s clock, when the provider\'s runs ahead', 'Thu, 15 Jan 2026 10:00:05 GMT', '2026-01-15T10:00:01.900Z', 500, '2026-01-15T10:00:00Z'],
  ['the app\'s clock, with a Date far in the future', 'Thu, 01 Jan 2099 00:00:00 GMT', '2026-01-15T10:00:01.900Z', 500, '2026-01-15T10:00:00Z'],
  ['the provider\'s clock, with a Date far in the past', 'Mon, 01 Jan 1990 00:00:00 GMT', '2026-01-15T10:00:01.900Z', 500, '1989-12-31T23:59:58Z'],
  ['the epoch, with a Date at the epoch: never an instant before it', 'Thu, 01 Jan 1970 00:00:00 GMT', '2026-01-15T10:00:01.900Z', 500, '1970-01-01T00:00:00Z'],
])('a pass\'s bound is %s, floored to the whole second and one second earlier, and the next pass sends it on every page', async (_, date, now, elapsed, started) => {
  const { elapse } = clock(now);
  const provider = live([{ id: 'a', at: '2026-01-15T11:00:00Z' }, { id: 'b', at: '2026-01-15T11:00:00Z' }], () => date, page => { if (page === 1) elapse(elapsed); });
  const first = await pass(provider);
  expect([first.sent, first.read.map(page => page.next)]).toStrictEqual([[null, null],
    [{ page: '1', call: digested, started }, { page: null, call: digested, since: started }]]);
  const second = await pass(provider, first.end);
  expect([second.sent, second.read.flatMap(page => page.records.map(record => record.id))]).toEqual([[started, started], ['a', 'b']]);
});

// A Date header is the provider's clock only as an HTTP date: a value `Date.parse` alone reads is none.
test.each([['no Date', undefined], ['a Date no clock reads', 'soon'], ['a bare year as its Date', '2999'], ['a word as its Date', 'tomorrow'],
  ['an ISO 8601 instant as its Date', '2026-01-15T09:00:00Z'], ['an empty Date', '']])('with %s on its first answer a pass leaves the bound where it was: a full pass is followed by another, a bounded one sends its own bound again', async (_, none) => {
  const at = clock('2026-01-15T10:00:00Z');
  let date = none;
  // A later page carries a Date: read after the pass started, it never bounds it, in one run or resumed from its value.
  const provider = live([{ id: 'a', at: '2026-01-15T11:00:00Z' }, { id: 'b', at: '2026-01-15T11:00:00Z' }], () => date, page => {
    if (page === 1) date = 'Thu, 15 Jan 2026 10:00:00 GMT';
  });
  const full = await pass(provider);
  date = 'Thu, 15 Jan 2026 10:00:00 GMT';
  const resumed = await pass(provider, full.read[0]?.next ?? null);
  date = none;
  const again = await pass(provider, full.end);
  expect([full.sent, full.read.map(page => page.next), resumed.sent, resumed.end, again.sent, again.end]).toStrictEqual([[null, null],
    [{ page: '1', call: digested }, null], [null], null, [null, null], null]);
  // A provider's Date bounds the next pass; then a pass with none sends that bound and hands it on, until one has a Date.
  at('2026-01-15T10:10:00Z');
  date = 'Thu, 15 Jan 2026 10:05:00 GMT';
  const dated = await pass(provider);
  at('2026-01-15T11:00:00Z');
  date = none;
  const kept = await pass(provider, dated.end);
  at('2026-01-15T12:00:00Z');
  date = 'Thu, 15 Jan 2026 11:30:00 GMT';
  const moved = await pass(provider, kept.end);
  expect([dated.end, kept.sent, kept.read.map(page => page.next), moved.sent, moved.end]).toStrictEqual([{ page: null, call: digested, since: '2026-01-15T10:04:59Z' },
    ['2026-01-15T10:04:59Z', '2026-01-15T10:04:59Z'],
    [{ page: '1', call: digested, since: '2026-01-15T10:04:59Z', started: '2026-01-15T10:04:59Z' }, { page: null, call: digested, since: '2026-01-15T10:04:59Z' }],
    ['2026-01-15T10:04:59Z', '2026-01-15T10:04:59Z'], { page: null, call: digested, since: '2026-01-15T11:29:59Z' }]);
});

test('a pass\'s bound and start are fixed when it starts, carried across a resume after every page, and its start bounds the next pass', async () => {
  const at = clock('2026-01-15T10:00:00.250Z');
  let provider = '2026-01-15T10:00:03Z';
  const records = ['a', 'b', 'c'].map(id => ({ id, at: '2026-01-15T10:00:00Z' }));
  // Each page in a process of its own, hours apart on both clocks: the stored value is all that goes from one to the next.
  let from: Stored = { page: null, call: (await pass(live(records))).end?.call, since: '2026-01-14T00:00:00Z' };
  const sent: unknown[] = [];
  const nexts: Stored[] = [];
  for (let page = 0; page < 3; page++) {
    const { api, fake } = live(records, () => new Date(ms(provider)).toUTCString());
    const walk = api.walk('items.list', {}, { from: from as null });
    const read = (await walk.next()).value;
    await walk.return(undefined);
    sent.push(...fake.calls.map(call => new URL(call.url).searchParams.get('changed')));
    from = JSON.parse(JSON.stringify(read?.next)) as Stored;
    nexts.push(from);
    at(`2026-01-15T1${String(page + 2)}:00:00Z`);
    provider = `2026-01-15T1${String(page + 2)}:00:00Z`;
  }
  expect(sent).toEqual(['2026-01-14T00:00:00Z', '2026-01-14T00:00:00Z', '2026-01-14T00:00:00Z']);
  expect(nexts).toStrictEqual([{ page: '1', call: digested, since: '2026-01-14T00:00:00Z', started: '2026-01-15T09:59:59Z' },
    { page: '2', call: digested, since: '2026-01-14T00:00:00Z', started: '2026-01-15T09:59:59Z' },
    { page: null, call: digested, since: '2026-01-15T09:59:59Z' }]);
});

test('the bound goes in the parameter\'s own place on every page: a JSON body\'s key, and beside a last record\'s value', async () => {
  clock('2026-01-15T10:00:00Z');
  const records = [{ id: 'a', at: '2026-01-15T11:00:00Z' }, { id: 'b', at: '2026-01-15T11:00:00Z' }];
  const posted = live(records);
  const first = await pass(posted, null, 'posted.list');
  const second = await pass(posted, first.end, 'posted.list');
  expect(posted.fake.calls.slice(2).map(call => JSON.parse(call.body) as unknown)).toEqual([{ changed: '2026-01-15T09:59:59Z' }, { changed: '2026-01-15T09:59:59Z', cursor: '1' }]);
  expect(second.end).toStrictEqual({ page: null, call: first.end?.call, since: '2026-01-15T09:59:59Z' });
  const last = live(records);
  const again = await pass(last, (await pass(last, null, 'last.list')).end, 'last.list');
  expect([again.sent, last.fake.calls.at(-1)?.url]).toEqual([['2026-01-15T09:59:59Z', '2026-01-15T09:59:59Z', '2026-01-15T09:59:59Z'],
    `${BASE}/last?changed=2026-01-15T09%3A59%3A59Z&after=b`]);
});

test('a pass that reads nothing still moves the bound to its own start; a list with no `since` ends with null', async () => {
  const at = clock('2026-01-15T10:00:00Z');
  const provider = live([]);
  const first = await pass(provider);
  at('2026-01-16T08:30:00Z');
  const second = await pass(provider, first.end);
  expect([first.read, second.sent, second.end]).toStrictEqual([[{ records: [], skipped: [], next: { page: null, call: digested, since: '2026-01-15T09:59:59Z' }, done: true }],
    ['2026-01-15T09:59:59Z'], { page: null, call: first.end?.call, since: '2026-01-16T08:29:59Z' }]);
  const { api } = setup(json({ data: { items: [{ id: 'i1', title: 'One' }] } }));
  const pages = [];
  for await (const page of api.walk('issues.list', { teamId: 'T' })) pages.push(page);
  expect(pages.map(({ next, done }) => [next, done])).toEqual([[null, true]]);
});

test('the app\'s own value of the parameter is sent on a full pass, and refused beside a stored bound before anything is sent', async () => {
  clock('2026-01-15T10:00:00Z');
  const provider = live([{ id: 'a', at: '2026-01-15T11:00:00Z' }]);
  const args = { changed: '2026-01-01T00:00:00Z' };
  const own = await pass(provider, null, 'items.list', args);
  expect([own.sent, own.end]).toStrictEqual([['2026-01-01T00:00:00Z'], { page: null, call: digested, since: '2026-01-15T09:59:59Z' }]);
  const before = provider.fake.calls.length;
  await expect(pass(provider, own.end, 'items.list', args)).rejects.toThrow(new TypeError('param_invalid: changed'));
  const posted = live([]);
  await expect(pass(posted, (await pass(posted, null, 'posted.list', args)).end, 'posted.list', args)).rejects.toThrow(new TypeError('param_invalid: changed'));
  expect([provider.fake.calls.length, posted.fake.calls.length]).toEqual([before, 1]);
});

test('a stored bound or start not in the form the walk writes, or where the walk writes none, is from_invalid before anything is sent', async () => {
  clock('2026-01-15T10:00:00Z');
  const provider = live([{ id: 'a', at: '2026-01-15T11:00:00Z' }, { id: 'b', at: '2026-01-15T11:00:00Z' }]);
  const { read, end } = await pass(provider);
  const mid = read[0]?.next;
  const bounded = (await pass(provider, end)).read[0]?.next;
  const before = provider.fake.calls.length;
  for (const value of ['2026-01-15', '2026-01-15T10:00:00.000Z', '2026-01-15T10:00:00+00:00', '2026-01-15 10:00:00Z', '2026-02-30T00:00:00Z', ' 2026-01-15T10:00:00Z',
    'Thu, 15 Jan 2026 10:00:00 GMT', 1_768_471_200, 1_768_471_200_000, {}, ['2026-01-15T10:00:00Z'], null, true]) {
    for (const from of [{ ...end, since: value }, { ...mid, started: value }, { ...mid, since: value }]) {
      await expect(provider.api.walk('items.list', {}, { from: from as never }).next(), JSON.stringify(from)).rejects.toThrow(new TypeError('from_invalid'));
    }
  }
  // A pass's start holds its bound and no start; a later page's value of a bounded pass holds its start.
  const { since, ...unbounded } = end ?? {};
  const { started, ...unstarted } = bounded ?? {};
  for (const from of [unbounded, { ...end, started: since }, unstarted, { ...end, page: '1' }]) {
    await expect(provider.api.walk('items.list', {}, { from: from as never }).next(), JSON.stringify(from)).rejects.toThrow(new TypeError('from_invalid'));
  }
  // A list with no `since` holds neither.
  const { fake, api: plain } = setup(json({ data: { items: [{ id: 'i1', title: 'One' }] }, meta: { next: 'c2' } }));
  const stored = (await plain.walk('issues.list', { teamId: 'T' }).next()).value?.next;
  for (const key of ['since', 'started']) {
    await expect(plain.walk('issues.list', { teamId: 'T' }, { from: { ...stored, [key]: started } as never }).next()).rejects.toThrow(new TypeError('from_invalid'));
  }
  expect([provider.fake.calls.length - before, fake.calls.length]).toEqual([0, 1]);
});

test('a value stored before an operation declared `since`, or before its `since` changed, is from_invalid: the digest binds the declaration', async () => {
  clock('2026-01-15T10:00:00Z');
  const records = [{ id: 'a', at: '2026-01-15T09:00:00Z' }, { id: 'b', at: '2026-01-15T09:00:00Z' }];
  const { read, end } = await pass(live(records));
  const listed = changing.operations['items.list'];
  const plain = { path: listed.path, paging: listed.paging, records: listed.records, params: listed.params, result: listed.result };
  const without = defineProvider({ ...changing, operations: { 'items.list': plain } });
  const edited = defineProvider({ ...changing, operations: { 'items.list': { ...plain, since: { param: 'q' } } } });
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ items: [] }) }]);
  const bare = Object.fromEntries(Object.entries(read[0]?.next ?? {}).filter(([key]) => key !== 'started'));
  await expect(client(without, { token: 'k', fetch: fake.fetch }).walk('items.list', {}, { from: bare as never }).next()).rejects.toThrow(new TypeError('from_invalid'));
  for (const from of [read[0]?.next, end]) await expect(client(edited, { token: 'k', fetch: fake.fetch }).walk('items.list', {}, { from: from as never }).next()).rejects.toThrow(new TypeError('from_invalid'));
  expect(fake.calls).toHaveLength(0);
});

/** `changing`'s list behind a provider's link that carries a cursor: in the answer (`nextUrl`), or in the `Link` header. */
const linkedResult = { items: [{ id: 'string', at: 'string' }], 'next?': 'string' } as const;
const linked = defineProvider({ ...changing, paging: { next: { kind: 'nextUrl', next: 'next', linkCursor: true }, header: { kind: 'linkHeader', linkCursor: true } },
  operations: {
    'next.list': { path: '/items', paging: 'next', records: 'items', params: { changed: { in: 'query', type: 'string' } }, result: linkedResult, since: { param: 'changed' } },
    'header.list': { path: '/items', paging: 'header', records: 'items', params: { changed: { in: 'query', type: 'string' } }, result: linkedResult, since: { param: 'changed' } },
  } });
/** A live provider of `records`, one a page in id order, those changed at or after the bound only, its `Date` the app's
 * clock; each page's link names the next by the last id returned (`after`) and, while `keeps`, the bound the first page
 * was sent. */
function liveLinks(records: { id: string; at: string }[], keeps = true) {
  const fake = fakeFetch([{ url: /https:/, respond: request => {
    const url = new URL(request.url);
    const bound = url.searchParams.get('changed');
    const after = url.searchParams.get('after');
    const shown = records.filter(record => (bound === null || ms(record.at) >= ms(bound)) && (after === null || record.id > after))
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    const link = shown.length < 2 ? undefined : `${BASE}/items?${keeps && bound !== null ? `changed=${encodeURIComponent(bound)}&` : ''}after=${shown[0]?.id ?? ''}`;
    return Response.json({ items: shown.slice(0, 1), ...link !== undefined && { next: link } },
      { headers: { date: new Date(Date.now()).toUTCString(), ...link !== undefined && { link: `<${link}>; rel="next"` } } });
  } }]);
  return { fake, api: client(linked, { token: 'k', fetch: fake.fetch }) };
}
/** One pass of a linked list from `from`, as JSON, and each request's address. */
async function linkPass(provider: ReturnType<typeof liveLinks>, id: keyof typeof linked.operations, from: Stored = null, pages = Infinity) {
  const before = provider.fake.calls.length;
  const read: { records: { id: string; at: string }[]; next: Stored }[] = [];
  for await (const page of provider.api.walk(id, {}, { from: from as null })) {
    read.push(JSON.parse(JSON.stringify(page)) as never);
    if (read.length >= pages) break;
  }
  return { read, urls: provider.fake.calls.slice(before).map(call => call.url), end: read.at(-1)?.next ?? null };
}

test.each(['next.list', 'header.list'] as const)('a `since` pass on a link list marked `linkCursor: true` (%s) sends the bound on its first page, then follows the link as given', async id => {
  clock('2026-01-15T10:00:00Z');
  const provider = liveLinks([{ id: 'a', at: '2026-01-15T11:00:00Z' }, { id: 'b', at: '2026-01-15T11:00:00Z' }, { id: 'c', at: '2026-01-14T00:00:00Z' }]);
  const full = await linkPass(provider, id);
  expect([full.urls, full.end]).toStrictEqual([[`${BASE}/items`, `${BASE}/items?after=a`, `${BASE}/items?after=b`], { page: null, call: digested, since: '2026-01-15T09:59:59Z' }]);
  const bounded = await linkPass(provider, id, full.end);
  expect([bounded.urls, bounded.read.flatMap(page => page.records.map(record => record.id)), bounded.end]).toStrictEqual([
    [`${BASE}/items?changed=2026-01-15T09%3A59%3A59Z`, `${BASE}/items?changed=2026-01-15T09%3A59%3A59Z&after=a`], ['a', 'b'],
    { page: null, call: full.end?.call, since: '2026-01-15T09:59:59Z' }]);
});

test.each(['next.list', 'header.list'] as const)('a bounded pass on a link list marked `linkCursor: true` (%s) resumed after its first page asks for the stored link alone, and ends with its start', async id => {
  const at = clock('2026-01-15T10:00:00Z');
  const records = [{ id: 'a', at: '2026-01-15T11:00:00Z' }, { id: 'b', at: '2026-01-15T11:00:00Z' }];
  const provider = liveLinks(records);
  const { end } = await linkPass(provider, id);
  at('2026-01-15T12:00:00Z');
  const first = await linkPass(provider, id, end, 1);
  at('2026-01-15T13:00:00Z');
  const rest = await linkPass(liveLinks(records), id, first.end);
  expect([first.end, rest.urls, rest.read.flatMap(page => page.records.map(record => record.id)), rest.end]).toStrictEqual([
    { page: `${BASE}/items?changed=2026-01-15T09%3A59%3A59Z&after=a`, call: end?.call, since: '2026-01-15T09:59:59Z', started: '2026-01-15T11:59:59Z' },
    [`${BASE}/items?changed=2026-01-15T09%3A59%3A59Z&after=a`], ['b'], { page: null, call: end?.call, since: '2026-01-15T11:59:59Z' }]);
});

test('a link that drops the bound after the first page reads more, never less, and a record changed behind its cursor is read by the next pass', async () => {
  const at = clock('2026-01-15T10:00:00Z');
  const records = [{ id: 'a', at: '2026-01-14T00:00:00Z' }, { id: 'b', at: '2026-01-15T11:00:00Z' }, { id: 'c', at: '2026-01-14T00:00:00Z' },
    { id: 'd', at: '2026-01-15T11:00:00Z' }];
  const provider = liveLinks(records, false);
  const { end } = await linkPass(provider, 'next.list');
  at('2026-01-15T10:30:00Z');
  const before = provider.fake.calls.length;
  const read: string[] = [];
  let next: Stored = null;
  for await (const page of provider.api.walk('next.list', {}, { from: end as null })) {
    read.push(...page.records.map(record => record.id));
    next = page.next;
    // `a`, behind the cursor once `b` is read, changes after the pass started.
    if (read.length === 1) records[0] = { id: 'a', at: '2026-01-15T10:45:00Z' };
  }
  expect([provider.fake.calls.slice(before).map(call => call.url), read]).toEqual([
    [`${BASE}/items?changed=2026-01-15T09%3A59%3A59Z`, `${BASE}/items?after=b`, `${BASE}/items?after=c`], ['b', 'c', 'd']]);
  const again = await linkPass(provider, 'next.list', next);
  expect([again.urls[0], again.read.flatMap(page => page.records.map(record => record.id))]).toEqual([
    `${BASE}/items?changed=2026-01-15T10%3A29%3A59Z`, ['a', 'b', 'c', 'd']]);
});

test.each<[string, Record<string, unknown>]>([
  ['a parameter the operation does not declare', { since: { param: 'other' } }],
  ['a path parameter', { path: '/x/{changed}', params: { changed: { in: 'path', type: 'string', required: true } } }],
  ['a header', { params: { changed: { in: 'header', type: 'string' } } }],
  ['an integer', { params: { changed: { in: 'query', type: 'integer' } } }],
  ['a closed list of values', { params: { changed: { in: 'query', type: 'string', enum: ['old', 'new'] } } }],
  ['a first page\'s only', { params: { changed: { in: 'query', type: 'string', firstPage: true } } }],
  ['a dotted body name', { method: 'POST', kind: 'read', paging: 'posted', since: { param: 'a.b' }, params: { 'a.b': { in: 'body', type: 'string' } } }],
  ['an offset list', { paging: 'offset' }],
  ['a page-number list', { paging: 'page' }],
  ['a next-link list', { paging: 'linked' }],
  ['a link-header list', { paging: 'header' }],
  ['a required parameter', { params: { changed: { in: 'query', type: 'string', required: true } } }],
  ['no list', { paging: undefined }],
])('a `since` on %s is refused when the client is made', (_, part) => {
  const op = { path: '/x', paging: 'cursor', records: 'items', params: { changed: { in: 'query', type: 'string' } }, result: { items: [{ id: 'string' }] },
    since: { param: 'changed' }, ...part } as Operation;
  const paging = { ...changing.paging, offset: { kind: 'offset', send: { query: 'offset' }, list: 'items' }, page: { kind: 'page', send: { query: 'page' }, list: 'items' },
    linked: { kind: 'nextUrl', next: 'next' }, header: { kind: 'linkHeader' } } as const;
  expect(() => client(defineProvider({ ...changing, paging, operations: { 'x.list': op } }), { token: 'k' })).toThrow(new TypeError('since_unplaced: x.list'));
});

test.each<[string, Record<string, unknown>]>([
  ['cursor', { kind: 'cursor', next: 'next', send: { query: 'cursor' } }],
  ['page', { kind: 'page', send: { query: 'page' }, list: 'items' }],
  ['offset', { kind: 'offset', send: { query: 'offset' }, list: 'items' }],
  ['last', { kind: 'last', next: 'id', send: { query: 'after' }, list: 'items' }],
])('`linkCursor: true` on a shape of kind `%s` is refused when the client is made, and lets no `since` through', (_, shape) => {
  const op = { path: '/x', paging: 'marked', records: 'items', params: { changed: { in: 'query', type: 'string' } }, result: { items: [{ id: 'string' }] },
    since: { param: 'changed' } } as Operation;
  const paging = { marked: { ...shape, linkCursor: true } } as unknown as Record<string, Paging>;
  expect(() => client(defineProvider({ ...changing, paging, operations: { 'x.list': op } }), { token: 'k' })).toThrow(new TypeError('link_cursor_unplaced: marked'));
});

// A field only the app sets is its OAuth 2 client's registration: never a secret, nor a field a key sign-in reads.
test.each<[string, Entry]>([
  ['a secret field', { id: 'k', name: 'K', http: { baseUrl: 'https://api.k.test' }, fields: [{ name: 'apiKey', title: 'Key', secret: true, app: true }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://k.test/authorize', tokenUrl: 'https://k.test/token' }] }],
  ['a field a key sign-in reads', { id: 'k', name: 'K', http: { baseUrl: 'https://api.k.test' }, auth: [{ kind: 'key' }],
    fields: [{ name: 'apiKey', title: 'Key', secret: true }, { name: 'region', title: 'Region', app: true }] }],
])('an `app` mark on %s is refused when the client is made', (_, entry) => {
  expect(() => client(entry, { token: 'k' })).toThrow(new TypeError('app_field_unplaced: k'));
});
