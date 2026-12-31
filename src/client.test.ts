import { describe, expect, test } from 'vitest';
import { defineProvider, signInWith, type Entry, type Param, type SinceValue } from './catalogue.js';
import { encharge } from './catalogue/encharge.js';
import { helpscout } from './catalogue/helpscout.js';
import { hunter } from './catalogue/hunter.js';
import { rocketreach } from './catalogue/rocketreach.js';
import { sevenshifts } from './catalogue/sevenshifts.js';
import { stripe } from './catalogue/stripe.js';
import { zohocrm } from './catalogue/zohocrm.js';
import { zoom } from './catalogue/zoom.js';
import { client, rawOf, type Misread } from './client.js';
import type { PaceAsk } from './credentials.js';
import { paginate } from './paginate.js';
import { type Checkpoint, sync } from './sync.js';
import { fakeFetch, memoryLock, sequence } from './testing.js';

const acme = defineProvider({
  id: 'acme', name: 'Acme',
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.acme.test/v1' },
  paging: {
    cursor: { kind: 'cursor', next: 'meta.next', send: { query: 'cursor' } },
    page: { kind: 'page', send: { query: 'page' }, list: 'items', total: { pages: 'pages' } },
    offset: { kind: 'offset', send: { query: 'offset' }, list: 'items', total: { entries: 'total' } },
    last: { kind: 'last', next: 'id', send: { query: 'after' }, list: 'items' },
    nextUrl: { kind: 'nextUrl', next: 'next' },
    linkHeader: { kind: 'linkHeader' },
  },
  operations: {
    'items.cursor': { path: '/cursor', paging: 'cursor', records: 'items', since: { param: 'updated' },
      params: { updated: { in: 'query', type: 'string' }, init: { in: 'query', type: 'string', firstPage: true } },
      result: { items: [{ id: 'string' }], meta: { 'next?': 'string' } } },
    'items.page': { path: '/page', paging: 'page', records: 'items', result: { items: [{ id: 'string' }], pages: 'integer' } },
    'items.offset': { path: '/offset', paging: 'offset', records: 'items', result: { items: [{ id: 'string' }], total: 'integer' } },
    'items.last': { path: '/last', paging: 'last', records: 'items', result: { items: [{ id: 'string' }] } },
    'items.nextUrl': { path: '/next-url', paging: 'nextUrl', records: 'items', result: { items: [{ id: 'string' }], 'next?': 'string' } },
    'items.link': { path: '/link', paging: 'linkHeader', records: 'items', result: { items: [{ id: 'string' }] } },
    'items.get': { path: '/items/{id}', notFound: 'null', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string' } },
    'items.empty': { path: '/empty', noContent: 'null', result: { id: 'string' } },
    'items.create': { method: 'POST', path: '/items', params: { title: { in: 'body', type: 'string', required: true }, tag: { in: 'header', type: 'string' } }, result: { id: 'string' } },
    'items.upload': { method: 'POST', path: '/upload', multipart: true, params: { name: { in: 'form', type: 'string', required: true }, file: { in: 'form', type: 'bytes', required: true } }, result: { ok: 'boolean' } },
    'items.head': { method: 'HEAD', path: '/items/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { 'content-length?': 'integer', 'etag?': 'string' } },
    'items.download': { path: '/items/{id}/raw', params: { id: { in: 'path', type: 'string', required: true } }, result: 'bytes' },
    viewer: { graphql: 'query($n: Int) { viewer(n: $n) { id } }', params: { n: { in: 'variables', type: 'integer' } }, result: { data: { viewer: { id: 'string' } } } },
  },
});

const collect = async <T>(iter: AsyncIterable<T>) => { const out: T[] = []; for await (const item of iter) out.push(item); return out; };

describe('client operations, paging & sync', () => {
  test('CRUD, notFound, noContent, HEAD, multipart upload, download & GraphQL', async () => {
    const { fetch, calls } = fakeFetch([
      { method: 'GET', url: 'https://api.acme.test/v1/items/missing', respond: () => Response.json({ error: 'nope' }, { status: 404 }) },
      { method: 'GET', url: 'https://api.acme.test/v1/items/1', respond: () => Response.json({ id: '1' }) },
      { method: 'GET', url: 'https://api.acme.test/v1/empty', respond: () => new Response(null, { status: 204 }) },
      { method: 'POST', url: 'https://api.acme.test/v1/items', respond: () => Response.json({ id: '2' }) },
      { method: 'POST', url: 'https://api.acme.test/v1/upload', respond: () => Response.json({ ok: true }) },
      { method: 'HEAD', url: 'https://api.acme.test/v1/items/1', respond: () => new Response(null, { headers: { 'content-length': '42', etag: '"e1"' } }) },
      { method: 'GET', url: 'https://api.acme.test/v1/items/1/raw', respond: () => new Response('raw-data', { status: 200 }) },
      { method: 'POST', url: 'https://api.acme.test/v1', respond: () => Response.json({ data: { viewer: { id: 'u1' } } }) },
    ]);
    const api = client(acme, { token: 'k', fetch });
    expect(await api.items.get({ id: 'missing' })).toBeNull();
    expect(await api.items.get({ id: '1' })).toEqual({ id: '1' });
    expect(await api.items.empty()).toBeNull();
    expect(await api.items.create({ title: 'hi', tag: 't1' })).toEqual({ id: '2' });
    expect(calls.at(-1)?.headers.tag).toBe('t1');
    expect(await api.items.upload({ name: 'doc', file: new File(['abc'], 'a.txt', { type: 'text/plain' }) })).toEqual({ ok: true });
    expect(calls.at(-1)?.headers['content-type']).toMatch(/^multipart\/form-data; boundary=/u);
    expect(await api.items.head({ id: '1' })).toEqual({ 'content-length': 42, etag: '"e1"' });
    expect(await (await api.items.download({ id: '1' })).text()).toBe('raw-data');
    expect(await api.viewer({ n: 5 })).toEqual({ data: { viewer: { id: 'u1' } } });
  });

  test('all six paging kinds walk to completion and respect firstPage params', async () => {
    const { fetch, calls } = fakeFetch([
      { method: 'GET', url: 'https://api.acme.test/v1/cursor', respond: req => {
        const c = new URL(req.url).searchParams.get('cursor');
        return Response.json(c ? { items: [{ id: '2' }], meta: {} } : { items: [{ id: '1' }], meta: { next: 'c2' } });
      } },
      { method: 'GET', url: 'https://api.acme.test/v1/page', respond: req => {
        const p = Number(new URL(req.url).searchParams.get('page') ?? '1');
        return Response.json({ items: [{ id: `p${String(p)}` }], pages: 2 });
      } },
      { method: 'GET', url: 'https://api.acme.test/v1/offset', respond: req => {
        const o = Number(new URL(req.url).searchParams.get('offset') ?? '0');
        return Response.json({ items: [{ id: `o${String(o)}` }], total: 2 });
      } },
      { method: 'GET', url: 'https://api.acme.test/v1/last', respond: req => {
        const a = new URL(req.url).searchParams.get('after');
        return Response.json({ items: a === 'l2' ? [] : [{ id: a ? 'l2' : 'l1' }] });
      } },
      { method: 'GET', url: 'https://api.acme.test/v1/next-url', respond: req => {
        const p = new URL(req.url).searchParams.get('p');
        return Response.json(p ? { items: [{ id: 'n2' }] } : { items: [{ id: 'n1' }], next: 'https://api.acme.test/v1/next-url?p=2' });
      } },
      { method: 'GET', url: 'https://api.acme.test/v1/link', respond: req => {
        const p = new URL(req.url).searchParams.get('p');
        return Response.json({ items: [{ id: p ? 'h2' : 'h1' }] }, p ? {} : { headers: { link: '<https://api.acme.test/v1/link?p=2>; rel="next"' } });
      } },
    ]);
    const api = client(acme, { token: 'k', fetch });
    expect(await collect(api.items.cursor({ init: 'yes' }))).toEqual([{ id: '1' }, { id: '2' }]);
    expect(new URL(calls[0]?.url ?? '').searchParams.get('init')).toBe('yes');
    expect(new URL(calls[1]?.url ?? '').searchParams.get('init')).toBeNull();
    expect(await collect(api.items.page())).toEqual([{ id: 'p1' }, { id: 'p2' }]);
    expect(await collect(api.items.offset())).toEqual([{ id: 'o0' }, { id: 'o1' }]);
    expect(await collect(api.items.last())).toEqual([{ id: 'l1' }, { id: 'l2' }]);
    expect(await collect(api.items.nextUrl())).toEqual([{ id: 'n1' }, { id: 'n2' }]);
    expect(await collect(api.items.link())).toEqual([{ id: 'h1' }, { id: 'h2' }]);
  });

  test('an argument the operation does not declare is refused before anything is sent, by its name', async () => {
    const { fetch, calls } = fakeFetch([{ method: 'POST', url: 'https://api.acme.test/v1/items', respond: () => Response.json({ id: 'a' }) }]);
    const api = client(acme, { token: 'k', fetch }), loose = (args: object) => args as never;
    // Told of `title` alone, a person would look for what they did send.
    await expect(api.items.create(loose({ titel: 't' }))).rejects.toThrow(new TypeError('param_unknown: titel'));
    await expect(api.items.create(loose({ title: 't', note: null }))).rejects.toThrow('param_unknown: note');
    await expect(api.items.create(loose({ title: 't', constructor: 'x' }))).rejects.toThrow('param_unknown: constructor');
    await expect(collect(api.items.cursor(loose({ ini: 'yes' })))).rejects.toThrow('param_unknown: ini');
    await expect(api.walk('items.page', loose({ since: 1 })).next()).rejects.toThrow('param_unknown: since');
    expect(calls).toEqual([]);
    await expect(api.items.create(loose({ title: 't', note: undefined }))).resolves.toMatchObject({ id: 'a' });
  });

  test('walk checkpoints resume cleanly and sync enforces locks and deadlines', async () => {
    const { fetch } = fakeFetch([
      { method: 'GET', url: 'https://api.acme.test/v1/cursor', respond: sequence(
        () => Response.json({ items: [{ id: '1' }], meta: { next: 'c2' } }),
        () => Response.json({ items: [{ id: '2' }], meta: {} }),
      ) },
    ]);
    const api = client(acme, { token: 'k', fetch });
    const lock = memoryLock();
    const seen: string[] = [];
    const first = await sync({
      client: api, operation: 'items.cursor', from: null, lock, key: 'job', until: Date.now() - 1,
      onPage: () => Promise.resolve(),
    });
    expect(first).toEqual({ next: null, done: false });
    const done = await sync({
      client: api, operation: 'items.cursor', from: null, lock, key: 'job', until: Date.now() + 60_000,
      onPage: page => { seen.push(...page.records.map(r => r.id)); return Promise.resolve(); },
    });
    expect(done).toMatchObject({ done: true, next: null });
    expect(seen).toEqual(['1', '2']);
    const busy = await lock('job', 60, () => sync({
      client: api, operation: 'items.cursor', from: null, lock, key: 'job', until: Date.now() + 60_000,
      onPage: () => Promise.resolve(),
    }));
    expect(busy).toBe('busy');
    for (const until of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      await expect(sync({ client: api, operation: 'items.cursor', from: null, lock, key: 'job', until, onPage: () => Promise.resolve() }))
        .rejects.toThrow('until_invalid');
    }
  });

  test.each([['A', 'A'], ['A', 'B', 'A']])('a cycle starting %s, %s never delivers the offending page', async (...cursors: string[]) => {
    let count = 0;
    const api = client(acme, { token: 'k', fetch: () => Promise.resolve(Response.json({
      items: [{ id: String(count) }], meta: { next: cursors[count++] },
    })) });
    const saved: string[] = [];
    await expect(sync({ client: api, operation: 'items.cursor', from: null, key: 'job', lock: memoryLock(), until: Date.now() + 60_000,
      onPage: page => { saved.push(JSON.stringify([page.records[0]?.id, page.next])); return Promise.resolve(); },
    })).rejects.toMatchObject({ detail: 'cursor_repeated' });
    expect(saved.map(row => JSON.parse(row) as unknown)).toMatchObject(cursors.slice(0, -1).map((page, index) => [String(index), { page }]));
  });

  test.each([undefined, null, 0, 'false', true])('Stripe rejects a malformed continuation before delivering the page (%s)', async has_more => {
    const data = has_more === true ? [] : [{ id: 'cus_1' }];
    const api = client(stripe, { token: 'k', fetch: () => Promise.resolve(Response.json({ data, has_more })) });
    await expect(api.walk('customers.list').next()).rejects.toMatchObject({ code: 'invalid_response' });
  });

  test('the limit of a call reaches one answer, a list and a walk, and no checkpoint', async () => {
    const eager = defineProvider({ ...acme, http: { ...acme.http, retry: { limit: 1, maxWaitMs: 1, defaultWaitMs: 1 } } }), body = { items: [{ id: 'a' }], meta: { next: 'n' } };
    const sent = async (run: (api: ReturnType<typeof client<typeof eager>>) => Promise<unknown>) => {
      let count = 0;
      const end = await run(client(eager, { token: 'k', fetch: () => { count += 1; return Promise.resolve(count === 1 ? new Response('{}', { status: 503 }) : Response.json({ id: 'a', ...body })); } })).then(() => 'done', () => 'failed');
      return [end, count];
    };
    const refused = (retry?: { limit: number }) => { let count = 0; return client(eager, { token: 'k', fetch: () => { count += 1; return Promise.resolve(count === 1 ? new Response('{}', { status: 429 }) : Response.json({ id: 'a' })); } })
      .items.create({ title: 't' }, retry && { retry }).then(() => ['done', count], () => ['failed', count]); };
    expect([await refused(), await refused({ limit: 0 })]).toEqual([['done', 2], ['failed', 1]]);
    // A bookmark of a list that may not be repeated, from before a refused call was sent again, still fits.
    const spent = defineProvider({ ...eager, operations: { 'people.search': { method: 'POST', path: '/people', kind: 'write', paging: 'cursor', records: 'items', result: { items: [{ id: 'string' }], meta: { 'next?': 'string' } } } } });
    let asked = 0;
    const search = client(spent, { token: 'k', fetch: () => { asked += 1; return Promise.resolve(asked === 1 ? new Response('{}', { status: 429 }) : Response.json(body)); } });
    const { value: found } = await search.walk('people.search').next();
    expect([asked, found?.next]).toEqual([2, { page: 'n', call: 'fc252237a13c3734' }]);
    const retry = { limit: 0 };
    expect(await Promise.all([sent(api => api.items.get({ id: 'a' })), sent(api => api.items.get({ id: 'a' }, { retry })), sent(api => api.items.cursor({}, { retry }).next()), sent(api => api.walk('items.cursor', {}, { retry }).next())]))
      .toEqual([['done', 2], ['failed', 1], ['failed', 1], ['failed', 1]]);
    // A walk goes on from a page that was read with another limit.
    const pages = [body, { items: [], meta: {} }], api = client(eager, { token: 'k', fetch: () => Promise.resolve(Response.json(pages.shift())) }), { value } = await api.walk('items.cursor', {}, { retry: { limit: 3 } }).next();
    await expect(api.walk('items.cursor', {}, { from: value?.next ?? null }).next()).resolves.toMatchObject({ value: { done: true } });
  });

  test('a lookup that is paid for is a write, though it is a GET: sent again when it was refused, and never when it may have been charged', async () => {
    type Asked = { token: string; retry: { limit: number; maxWaitMs: number }; fetch: () => Promise<Response> };
    const lookups = [(api: Asked) => client(rocketreach, api).people.get({ email: 'a@b.test' }), (api: Asked) => client(hunter, api).people.search({ domain: 'a.test' }).next()];
    for (const lookup of lookups) {
      const count = async (answer: () => Promise<Response>) => { let sent = 0; await lookup({ token: 'k', retry: { limit: 1, maxWaitMs: 1 }, fetch: () => { sent += 1; return answer(); } }).catch(() => undefined); return sent; };
      expect([await count(() => Promise.resolve(new Response('{}', { status: 503 }))), await count(() => Promise.reject(new TypeError('fetch failed'))), await count(() => Promise.resolve(new Response('{}', { status: 429 })))]).toEqual([1, 1, 2]);
    }
  });

  test('the limit of a client holds for all its calls, and one that cannot be is refused as it is made', async () => {
    const eager = defineProvider({ ...acme, http: { ...acme.http, retry: { limit: 1, maxWaitMs: 1, defaultWaitMs: 1 } } });
    const count = async (retry?: { limit: number }) => {
      let sent = 0;
      await client(eager, { token: 'k', retry, fetch: () => { sent += 1; return Promise.resolve(new Response('{}', { status: 429 })); } }).items.create({ title: 't' }).catch(() => undefined);
      return sent;
    };
    expect([await count(), await count({ limit: 0 }), await count({ limit: 3 })]).toEqual([2, 1, 4]);
    expect(() => client(eager, { token: 'k', retry: { limit: 11 } })).toThrow(new TypeError('retry_invalid'));
  });

  describe('a write with a key', () => {
    const shop = defineProvider({ ...acme, http: { ...acme.http, retry: { limit: 1, maxWaitMs: 1, defaultWaitMs: 1 } }, operations: {
      'orders.create': { method: 'POST', path: '/orders', kind: 'write', once: { name: 'idempotency-key', max: 20 }, params: { name: { in: 'body', type: 'string', required: true } }, result: { id: 'string' } },
      'orders.sync': { method: 'PUT', path: '/sync', once: { name: 'retry-key', uuid: true }, result: { id: 'string' } },
      'orders.old': { method: 'POST', path: '/old', once: { name: 'request_id' }, params: { name: { in: 'body', type: 'string' }, request_id: { in: 'body', type: 'string' } }, result: { id: 'string' } },
      'orders.plain': { method: 'POST', path: '/plain', params: { name: { in: 'body', type: 'string' } }, result: { id: 'string' } },
    } });
    const answering = (...answers: (Response | Error)[]) => {
      const sent: { key: string | null; body: string }[] = [];
      const api = client(shop, { token: 'k', headers: { 'x-app': '1' }, fetch: async input => {
        const request = input as Request, next = answers.shift() ?? Response.json({ id: 'o1' });
        sent.push({ key: request.headers.get('idempotency-key') ?? request.headers.get('retry-key'), body: await request.text() });
        if (next instanceof Error) throw next;
        return next;
      } });
      return { api, sent };
    };
    const lost = () => new TypeError('fetch failed', { cause: Object.assign(new Error('x'), { syscall: 'read' }) }), uuid = '123e4567-e89b-12d3-a456-426614174000';

    test('goes where the provider takes it: the header of that name, or the argument', async () => {
      const { api, sent } = answering();
      await api.orders.create({ name: 'a' }, { idempotencyKey: 'order-7' });
      await api.orders.sync({}, { idempotencyKey: uuid });
      await api.orders.old({ name: 'a' }, { idempotencyKey: 'order-7', extra: { more: 1 } });
      await api.orders.old({ name: 'a', request_id: 'mine' });
      await api.orders.create({ name: 'a' });
      expect(sent).toEqual([{ key: 'order-7', body: '{"name":"a"}' }, { key: uuid, body: '' }, { key: null, body: '{"name":"a","request_id":"order-7","more":1}' }, { key: null, body: '{"name":"a","request_id":"mine"}' }, { key: null, body: '{"name":"a"}' }]);
    });

    test('takes the place of an argument the entry requires', async () => {
      const sent: string[] = [], strict = defineProvider({ ...shop, operations: { 'orders.create': { method: 'POST', path: '/orders', once: { name: 'request_id' },
        params: { name: { in: 'body', type: 'string', required: true }, request_id: { in: 'body', type: 'string', required: true } }, result: { id: 'string' } } } });
      const { orders } = client(strict, { token: 'k', fetch: async input => { sent.push(await (input as Request).text()); return Response.json({ id: 'o1' }); } });
      await orders.create({ name: 'a' }, { idempotencyKey: 'order-7' });
      await orders.create({ name: 'a', request_id: 'mine' });
      // @ts-expect-error neither given
      await expect(orders.create({ name: 'a' })).rejects.toThrow('param_missing: request_id');
      // @ts-expect-error another argument is still required
      await expect(orders.create({}, { idempotencyKey: 'order-7' })).rejects.toThrow('param_missing: name');
      expect(sent).toEqual(['{"name":"a","request_id":"order-7"}', '{"name":"a","request_id":"mine"}']);
    });

    test('is sent again by itself with the same key where its answer was lost, and without one it is not', async () => {
      for (const first of [lost, () => new Response('{}', { status: 502 })]) {
        const keyed = answering(first()), argued = answering(first()), bare = answering(first());
        await expect(keyed.api.orders.create({ name: 'a' }, { idempotencyKey: 'order-7' })).resolves.toEqual({ id: 'o1' });
        await expect(argued.api.orders.old({ request_id: 'mine' })).resolves.toEqual({ id: 'o1' });
        await expect(bare.api.orders.create({ name: 'a' })).rejects.toMatchObject({ outcome: 'unknown' });
        expect([keyed.sent.map(({ key }) => key), argued.sent.length, bare.sent.length]).toEqual([['order-7', 'order-7'], 2, 1]);
        // One that is not among the arguments themselves is not sent.
        const inherited = answering(first());
        await expect(inherited.api.orders.old(Object.create({ request_id: 'mine' }) as object)).rejects.toMatchObject({ outcome: 'unknown' });
        expect(inherited.sent).toHaveLength(1);
        // An argument that is no key the provider could know it by.
        for (const request_id of ['', ' ', 'x'.repeat(256)]) {
          const blank = answering(first());
          await expect(blank.api.orders.old({ request_id })).rejects.toMatchObject({ outcome: 'unknown' });
          expect(blank.sent).toHaveLength(1);
        }
      }
    });

    test('is refused before it is sent where the provider takes no key, or not this one', async () => {
      const { api, sent } = answering();
      const refused = async (call: Promise<unknown>, reason: string) => { await expect(call).rejects.toThrow(new TypeError(reason)); };
      // @ts-expect-error the provider takes none
      await refused(api.orders.plain({ name: 'a' }, { idempotencyKey: 'k' }), 'idempotency_key_unsupported: orders.plain');
      for (const key of ['', 'x'.repeat(21), 'has a space', 'line\n', 'è', 7 as unknown as string]) await refused(api.orders.create({ name: 'a' }, { idempotencyKey: key }), 'idempotency_key_invalid: orders.create');
      await refused(api.orders.sync({}, { idempotencyKey: 'order-7' }), 'idempotency_key_invalid: orders.sync');
      await refused(api.orders.old({ request_id: 'mine' }, { idempotencyKey: 'other' }), 'idempotency_key_twice: orders.old');
      // A list takes none either, and says so to a caller without types.
      const list = client(acme, { token: 'k', fetch: () => Promise.reject(new Error('sent')) }), keyed = { idempotencyKey: 'k' } as object;
      await refused(list.items.cursor({}, keyed).next(), 'idempotency_key_unsupported: items.cursor');
      await refused(list.walk('items.cursor', {}, keyed).next(), 'idempotency_key_unsupported: items.cursor');
      expect(sent).toEqual([]);
      await expect(api.orders.old({}, { idempotencyKey: 'x'.repeat(255) })).resolves.toEqual({ id: 'o1' });
      await refused(api.orders.old({}, { idempotencyKey: 'x'.repeat(256) }), 'idempotency_key_invalid: orders.old');
    });

    test.each<[string, object]>([['a read', { path: '/x', once: { name: 'k' } }], ['a search', { method: 'POST', kind: 'read', path: '/x', once: { name: 'k' } }], ['GraphQL', { graphql: 'mutation { a }', kind: 'write', once: { name: 'k' } }],
      ['the credential\'s header', { method: 'POST', path: '/x', once: { name: 'authorization' } }], ['no header name', { method: 'POST', path: '/x', once: { name: 'a key' } }],
      ['a parameter in the address', { method: 'POST', path: '/x', once: { name: 'k' }, params: { k: { in: 'query', type: 'string' } } }], ['a number', { method: 'POST', path: '/x', once: { name: 'k' }, params: { k: { in: 'body', type: 'integer' } } }],
      ['a header that is a parameter by another spelling', { method: 'POST', path: '/x', once: { name: 'k' }, params: { K: { in: 'header', type: 'string' } } }],
      ['one of two parameters that are one header', { method: 'POST', path: '/x', once: { name: 'k' }, params: { k: { in: 'header', type: 'string' }, K: { in: 'header', type: 'string' } } }]])('cannot be declared on %s', (_, op) => {
      expect(() => client(defineProvider({ ...acme, operations: { 'x.y': op } } as Entry), { token: 'k' })).toThrow(new TypeError('once_unplaced: x.y'));
    });
  });

  describe('a record that is not as declared', () => {
    const deals = defineProvider({ ...acme, operations: {
      'deals.list': { path: '/deals', paging: 'cursor', records: 'items', result: { items: [{ id: 'string', 'amount?': 'number', 'count?': 'integer', 'open?': 'boolean', 'kind?': 'DEAL',
        'owner?': { id: 'string', 'email?': 'string' }, 'lines?': [{ sku: 'string', 'price?': 'number' }] }], meta: { 'next?': 'string' } } },
      'deals.get': { path: '/deal', result: { deal: { id: 'string', lines: [{ price: 'number' }] } } },
      'things.list': { path: '/things', paging: 'cursor', result: { total: 'integer' } },
      'list.get': { path: '/list', result: ['string'] },
    } });
    const answering = (body: unknown) => client(deals, { token: 'k', fetch: () => Promise.resolve(Response.json(body)) });
    const listing = (...items: unknown[]) => answering({ items, meta: {} });
    const pageOf = async (items: unknown[], lenient?: boolean) => {
      const { value } = await listing(...items).walk('deals.list', {}, lenient === undefined ? {} : { lenient }).next();
      return { records: value?.records, skipped: value?.skipped, misread: value?.misread };
    };
    const why = (id: string | null, field: string, expected: string, got: string, skipped = true): Misread => ({ id, field, expected, got, skipped });

    test.each<[unknown, Misread]>([
      [{ id: 'a', amount: 'secret' }, why('a', 'amount', 'number', 'text')],
      [{ id: 7 }, why('7', 'id', 'text', 'number')],
      [{ amount: 1 }, why(null, 'id', 'text', 'missing')],
      [{ id: null }, why(null, 'id', 'text', 'null')],
      [{ id: 'a', count: 1.5 }, why('a', 'count', 'integer', 'number')],
      [{ id: 'a', open: 'yes' }, why('a', 'open', 'boolean', 'text')],
      [{ id: 'a', kind: 'secret' }, why('a', 'kind', '"DEAL"', 'text')],
      [{ id: 'a', owner: 'secret' }, why('a', 'owner', 'object', 'text')],
      [{ id: 'a', owner: ['secret'] }, why('a', 'owner', 'object', 'list')],
      [{ id: 'a', owner: { id: 'u', email: { secret: 1 } } }, why('a', 'owner.email', 'text', 'object')],
      [{ id: 'a', lines: { 0: 'secret' } }, why('a', 'lines', 'list', 'object')],
      [{ id: 'a', lines: [{ sku: 's' }, { sku: 's', price: true }] }, why('a', 'lines.1.price', 'number', 'boolean')],
      [{ id: 'a', lines: [{ sku: 's' }, null] }, why('a', 'lines.1', 'object', 'null')],
      ['secret', why(null, '', 'object', 'text')],
    ])('is left out with the field, what was declared and the kind of what came, and never the value: %j', async (record, expected) => {
      const page = await pageOf([{ id: 'ok' }, record]);
      expect(page).toEqual({ records: [{ id: 'ok' }], skipped: [expected.id], misread: [expected] });
      expect(JSON.stringify(page)).not.toContain('secret');
      expect(await pageOf([{ id: 'ok' }, record], false)).toEqual(page);
    });

    test('is kept without its odd optional fields where the call is lenient, each reported, and is still left out for one it must have', async () => {
      const odd = { id: 'a', amount: 'secret', count: 2, owner: { id: 'u', email: 5 }, lines: [{ sku: 's', price: 'secret' }, { sku: 't', price: 3 }] };
      expect(await pageOf([odd, { id: 'ok', amount: 1 }], true)).toEqual({ skipped: [],
        records: [{ id: 'a', count: 2, owner: { id: 'u' }, lines: [{ sku: 's' }, { sku: 't', price: 3 }] }, { id: 'ok', amount: 1 }],
        misread: [why('a', 'amount', 'number', 'text', false), why('a', 'owner.email', 'text', 'number', false), why('a', 'lines.0.price', 'number', 'text', false)] });
      // What must be there in an optional object or list takes that whole field with it, and what was already left out inside it is told no more.
      expect(await pageOf([{ id: 'a', owner: { email: 5 }, lines: [{ sku: 's', price: 'x' }, { price: 3 }] }], true)).toEqual({ skipped: [], records: [{ id: 'a' }],
        misread: [why('a', 'owner.id', 'text', 'missing', false), why('a', 'lines.1.sku', 'text', 'missing', false)] });
      // The one reason of a record that is left out, though optional fields before it were odd too.
      const late = defineProvider({ ...deals, operations: { 'deals.list': { path: '/deals', paging: 'cursor', records: 'items', result: { items: [{ 'amount?': 'number', id: 'string' }], meta: { 'next?': 'string' } } } } });
      const { value } = await client(late, { token: 'k', fetch: () => Promise.resolve(Response.json({ items: [{ id: 7, amount: 'x' }], meta: {} })) }).walk('deals.list', {}, { lenient: true }).next();
      expect(value).toMatchObject({ records: [], skipped: ['7'], misread: [why('7', 'id', 'text', 'number')] });
    });

    test('the declaration is read once a page, however many records it has', async () => {
      let read = 0;
      const item = { get id() { read += 1; return 'string' as const; } };
      const counted = defineProvider({ ...acme, operations: { 'deals.list': { path: '/deals', paging: 'cursor', records: 'items', result: { items: [item], meta: { 'next?': 'string' } } } } });
      const readFor = async (count: number) => {
        const walk = client(counted, { token: 'k', fetch: () => Promise.resolve(Response.json({ items: Array.from({ length: count }, () => ({ id: 'a' })), meta: {} })) }).walk('deals.list');
        read = 0;
        expect((await walk.next()).value).toMatchObject({ misread: [] });
        return read;
      };
      expect(await readFor(500)).toBe(await readFor(1));
    });

    test('a record with very many odd fields is told of each', async () => {
      const { misread } = await pageOf([{ id: 'a', lines: Array.from({ length: 200_000 }, () => ({ sku: 's', price: 'x' })) }], true);
      expect([misread?.length, misread?.at(-1)?.field]).toEqual([200_000, 'lines.199999.price']);
    });

    test('kept without a field, it still has all that was sent in `rawOf` and in `raw`', async () => {
      const odd = { id: 'a', amount: 'x', owner: { id: 'u', email: 5 } };
      const { value } = await listing(odd).walk('deals.list', {}, { lenient: true }).next(), [record] = value?.records ?? [];
      expect([value?.raw, record && rawOf(record), record?.owner && rawOf(record.owner)]).toEqual([[odd], odd, odd.owner]);
    });

    test('is told to `onMisread` of a list, once a page that has any, and to `onSkipped` only when it is left out', async () => {
      const items = [{ id: 'a', amount: 'x' }, { id: 7 }, { id: 'ok' }], told: unknown[] = [];
      const read = async (lenient?: boolean, records: unknown[] = items) => {
        told.length = 0;
        const ids: string[] = [];
        for await (const { id } of listing(...records).deals.list({}, { ...lenient !== undefined && { lenient }, onMisread: found => { told.push(found); }, onSkipped: left => { told.push(left); } })) ids.push(id);
        return [ids, ...told];
      };
      expect(await read()).toEqual([['ok'], ['a', '7'], [why('a', 'amount', 'number', 'text'), why('7', 'id', 'text', 'number')]]);
      expect(await read(true)).toEqual([['a', 'ok'], ['7'], [why('a', 'amount', 'number', 'text', false), why('7', 'id', 'text', 'number')]]);
      expect(await read(true, [items[0]])).toEqual([['a'], [why('a', 'amount', 'number', 'text', false)]]);
      expect(await read(true, [items[2]])).toEqual([['ok']]);
    });

    test('reaches `sync` page by page, and `lenient` with it', async () => {
      const pagesOf = async (lenient?: boolean) => {
        const pages: unknown[] = [];
        await sync({ client: listing({ id: 'a', amount: 'x' }), operation: 'deals.list', ...lenient !== undefined && { lenient }, from: null, key: 'job', lock: memoryLock(), until: Date.now() + 60_000,
          onPage: ({ records, misread }) => { pages.push([records, misread.map(({ field, skipped }) => [field, skipped])]); return Promise.resolve(); } });
        return pages;
      };
      expect([await pagesOf(), await pagesOf(true)]).toEqual([[[[], [['amount', true]]]], [[[{ id: 'a' }], [['amount', false]]]]]);
    });

    test('is named by the error of a call that answers with one', async () => {
      const refused = (detail: string) => ({ code: 'invalid_response', status: null, detail });
      await expect(answering({ deal: { id: 'a', lines: [{ price: 1 }, { price: 'secret' }] } }).deals.get()).rejects.toMatchObject(refused('deal.lines.1.price: expected number, got text'));
      await expect(answering(['a', null]).list.get()).rejects.toMatchObject(refused('1: expected text, got null'));
      await expect(answering('secret').deals.get()).rejects.toMatchObject(refused('answer: expected object, got text'));
      await expect(answering({ total: 'secret' }).walk('things.list').next()).rejects.toMatchObject(refused('total: expected integer, got text'));
    });
  });

  describe('a walk page carries raw', () => {
    const raws = defineProvider({ ...acme, operations: {
      'items.list': acme.operations['items.cursor'],
      'things.list': { path: '/things', paging: 'cursor', result: { id: 'string' } },
      'maybe.list': { path: '/maybe', paging: 'cursor', records: 'items', result: { 'items?': [{ id: 'string' }], meta: { 'next?': 'string' } } },
    } });
    const answering = (body: unknown) => client(raws, { token: 'k', fetch: () => Promise.resolve(Response.json(body)) });

    test('keeps undeclared fields and the items that fail their shape', async () => {
      const api = answering({ items: [{ id: 'a', custom: { tier: 'gold' } }, { id: 7 }, { id: 'c' }], meta: { next: null } });
      const { value: page } = await api.walk('items.list').next();
      expect(page?.records).toEqual([{ id: 'a' }, { id: 'c' }]);
      expect(page?.skipped).toHaveLength(1);
      expect(page?.raw).toEqual([{ id: 'a', custom: { tier: 'gold' } }, { id: 7 }, { id: 'c' }]);
    });

    test('an empty page has an empty raw list', async () => {
      const { value: page } = await answering({ items: [], meta: { next: null } }).walk('items.list').next();
      expect(page?.raw).toEqual([]);
    });

    test('an operation with no records path puts each answer in raw', async () => {
      const { value: page } = await answering({ id: 'a', extra: 1 }).walk('things.list').next();
      expect(page?.raw).toEqual([{ id: 'a', extra: 1 }]);
    });

    test('an optional list that is absent adds nothing to raw', async () => {
      const { value: page } = await answering({ meta: {} }).walk('maybe.list').next();
      expect(page).toMatchObject({ records: [], raw: [], done: true });
    });

    test('an XML walk keeps the items as the XML reader produced them', async () => {
      const xml = defineProvider({ ...acme, http: { ...acme.http, xml: true }, operations: {
        'counts.list': { path: '/cursor', paging: 'cursor', records: 'Result.Item', result: { Result: { Item: [{ id: 'string', count: 'integer' }], 'next?': 'string' } } },
      } });
      const body = '<Result><Item><id>a</id><count>42</count></Item><Item><id>b</id><count>7</count></Item></Result>';
      const api = client(xml, { token: 'k', fetch: () => Promise.resolve(new Response(body, { headers: { 'content-type': 'application/xml' } })) });
      const { value: page } = await api.walk('counts.list').next();
      expect(page?.raw).toEqual([{ id: 'a', count: '42' }, { id: 'b', count: '7' }]);
      expect(page?.records).toEqual([{ id: 'a', count: 42 }, { id: 'b', count: 7 }]);
    });
  });

  test('Zoho CRM uses the first page token, resumes across the 2,000-record boundary and keeps the filters', async () => {
    const sent: URLSearchParams[] = [];
    const open = () => client(zohocrm, {
      token: 'k', values: { accountsHost: 'accounts.zoho.com', apiDomain: 'https://www.zohoapis.com' },
      fetch: (url, init) => {
        sent.push(new URL(new Request(url, init).url).searchParams);
        const n = sent.length;
        const data = Array.from({ length: n === 11 ? 1 : 200 }, (_, i) => ({ id: String(200 * (n - 1) + i + 1) }));
        return Promise.resolve(Response.json({ data, info: { more_records: n < 11, next_page_token: n < 11 ? `token+${String(n)}` : null } }));
      },
    });
    const args = { fields: 'Last_Name', per_page: 200 };
    const seen: string[] = [];
    let checkpoint = '';
    for await (const page of open().walk('contacts.list', args)) {
      seen.push(...page.records.map(item => item.id));
      if (sent.length === 10) { checkpoint = JSON.stringify(page.next); break; }
    }
    const last = await open().walk('contacts.list', args, { from: JSON.parse(checkpoint) as Checkpoint }).next();
    expect(last.value).toMatchObject({ records: [{ id: '2001' }], done: true, next: null });
    expect(new Set(seen).size).toBe(2000);
    expect(sent.map(params => Object.fromEntries(params))).toEqual(Array.from({ length: 11 },
      (_, n) => ({ fields: 'Last_Name', per_page: '200', ...n > 0 && { page_token: `token+${String(n)}` } })));
  });

  test('old checkpoints migrate on resume and editorial edits keep new checkpoints usable', async () => {
    const fake = fakeFetch([{ url: /cursor/u, respond: sequence(
      () => Response.json({ items: [], meta: { next: 'new' } }), () => Response.json({ items: [], meta: {} }),
    ) }]);
    const options = { token: 'k', fetch: fake.fetch };
    const args = { init: 'yes' };
    const id = 'items.cursor';
    // Serialized by 0.17.0 for the same operation and filters.
    const old = { page: null, since: '2025-01-01T00:00:00Z', call: 'e62aa97def1064e9' };
    const resumed = await client(acme, options).walk(id, args, { from: old }).next();
    const from = resumed.value?.next ?? null;
    expect(from).toMatchObject({ page: 'new', since: old.since });
    const op = acme.operations[id];
    const edited = { ...acme, operations: { [id]: { ...op, docs: 'https://acme.test/docs',
      params: { ...op.params, init: { ...op.params.init, description: 'First request only' } } } } };
    await expect(client(edited, options).walk(id, args, { from }).next()).resolves.toMatchObject({ value: { done: true } });
    const changed = { ...edited, paging: { cursor: { ...acme.paging.cursor, next: 'meta.after' } } };
    await expect(client(changed, options).walk(id, args, { from }).next()).rejects.toThrow('from_invalid');
    await expect(client(acme, options).walk(id, { init: 'other' }, { from: old }).next()).rejects.toThrow('from_invalid');
    expect(fake.calls).toHaveLength(2);
  });

  test('a walk waits on the shared pace before every page', async () => {
    const asked: PaceAsk[] = [];
    const fake = fakeFetch([{ url: /cursor/u, respond: sequence(
      () => Response.json({ items: [{ id: 'a' }], meta: { next: 'b' } }), () => Response.json({ items: [{ id: 'b' }], meta: {} }),
    ) }]);
    const api = client(acme, { token: 'k', fetch: fake.fetch, pace: ask => { asked.push(ask); return Promise.resolve(0); } });
    expect(await collect(api.walk('items.cursor'))).toHaveLength(2);
    expect(asked).toEqual([{ maxWaitMs: 60_000 }, { maxWaitMs: 60_000 }]);
  });

  test.each([['modifiedSince', true], ['modified_since', true], ['modifiedSince', false], ['modified_since', false]] as const)(
    '%s checkpoints survive restart with manual seed = %s', async (param, seeded) => {
      const date = '2025-01-01T00:00:00Z';
      const headers = { date: 'Wed, 01 Jan 2025 12:00:00 GMT' };
      const customers = param === 'modifiedSince';
      const fake = fakeFetch([{ url: /customers|time_punches/u, respond: sequence(
        () => Response.json(customers
          ? { _embedded: { customers: [{ id: 1 }] }, _links: { next: { href: '/v3/customers?cursor=b' } } }
          : { data: [{ id: 1 }], meta: { cursor: { next: 'b' } } }, { headers }),
        ...[2, 3].map(id => () => Response.json(customers ? { _embedded: { customers: [{ id }] } } : { data: [{ id }] }, { headers })),
      ) }]);
      const options = { token: 'k', fetch: fake.fetch };
      const read = async (from: Checkpoint | null, seed?: string, filter = 1) => {
        const page = customers
          ? await client(helpscout, options).walk('customers.list', { firstName: String(filter), ...seed && { modifiedSince: seed } }, { from }).next()
          : await client(sevenshifts, options).walk('timePunches.list', { company_id: 1, user_id: filter, ...seed && { modified_since: seed } }, { from }).next();
        if (page.done) throw new Error('missing page');
        return { ids: page.value.records.map(record => record.id), next: JSON.parse(JSON.stringify(page.value.next)) as Checkpoint };
      };
      const seed = seeded ? date : undefined;
      const first = await read(null, seed);
      expect(first.ids).toEqual([1]);
      await expect(read(first.next, seeded ? undefined : date)).rejects.toThrow('from_invalid');
      await expect(read(first.next, seed, 2)).rejects.toThrow('from_invalid');
      const last = await read(first.next, seed);
      expect(last.ids).toEqual([2]);
      expect(last.next.page).toBeNull();
      expect(last.next.since).toBeTypeOf('string');
      await expect(read(last.next, date)).rejects.toThrow(`param_invalid: ${param}`);
      await expect(read(last.next, undefined, 2)).rejects.toThrow('from_invalid');
      expect((await read(last.next)).ids).toEqual([3]);
      expect(fake.calls.map(call => new URL(call.url).searchParams.get(param))).toEqual([seed ?? null, customers ? null : seed ?? null, last.next.since]);
    });

  test('a seed alone yields the same next query as an unseeded 0.17.0 checkpoint', async () => {
    const headers = { date: 'Wed, 01 Jan 2025 12:00:00 GMT' };
    const fake = fakeFetch([{ url: /customers/u, respond: () => Response.json({ _embedded: { customers: [] } }, { headers }) }]);
    const api = client(helpscout, { token: 'k', fetch: fake.fetch });
    const first = await api.walk('customers.list', { modifiedSince: '2025-01-01' }).next();
    const old = { page: null, call: '39d3b138e5441b63', since: '2025-01-01T11:59:58Z' };
    for (const from of [first.value?.next ?? null, old]) await api.walk('customers.list', {}, { from }).next();
    expect(fake.calls.map(call => new URL(call.url).searchParams.get('modifiedSince'))).toEqual(['2025-01-01', first.value?.next?.since, old.since]);
  });

  test('a body seed can be dropped on completion, while a field named docs remains bound', async () => {
    const entry = defineProvider({ ...acme, operations: {
      'items.list': { ...acme.operations['items.cursor'], method: 'POST', kind: 'read',
        params: { updated: { in: 'body', type: 'string' }, docs: { in: 'body', type: 'string' } } },
    } });
    const fake = fakeFetch([{ url: /cursor/u, respond: () => Response.json({ items: [], meta: {} }, { headers: { date: new Date().toUTCString() } }) }]);
    const api = client(entry, { token: 'k', fetch: fake.fetch });
    const first = await api.walk('items.list', { updated: '2025-01-01', docs: 'a' }).next();
    const from = first.value?.next ?? null;
    await expect(api.walk('items.list', { docs: 'b' }, { from }).next()).rejects.toThrow('from_invalid');
    await api.walk('items.list', { docs: 'a' }, { from }).next();
    expect(JSON.parse(fake.calls[1]?.body ?? '')).toEqual({ docs: 'a', updated: from?.since });
  });

  const looking = defineProvider({ ...acme, operations: {
    'items.list': { ...acme.operations['items.cursor'], since: { param: 'updated_since' }, params: { updated_since: { in: 'query', type: 'string' } } },
  } });

  // A completed checkpoint takes its `call` from a real walk; `since` is then pinned so the shifted time is exact.
  const lookingBack = async () => {
    const fake = fakeFetch([{ url: /cursor/u, respond: sequence(
      () => Response.json({ items: [], meta: {} }, { headers: { date: 'Thu, 01 Jan 2026 09:00:00 GMT' } }),
      () => Response.json({ items: [], meta: { next: 'b' } }), () => Response.json({ items: [], meta: {} }), () => Response.json({ items: [], meta: {} }),
    ) }]);
    const api = client(looking, { token: 'k', fetch: fake.fetch });
    const sent = () => fake.calls.slice(1).map(call => new URL(call.url).searchParams.get('updated_since'));
    const completed = await api.walk('items.list').next();
    const from = { page: null, ...completed.value?.next, since: '2026-01-01T10:00:00Z' };
    return { api, sent, from, pages: api.walk('items.list', {}, { from, lookbackMs: 300_000 }) };
  };

  test('a changes walk with a lookback asks from that much earlier and saves the unshifted time', async () => {
    const { sent, from, pages } = await lookingBack();
    const [first, last] = await collect(pages);
    expect(sent()).toEqual(['2026-01-01T09:55:00Z', '2026-01-01T09:55:00Z']);
    expect(first?.next).toMatchObject({ page: 'b', since: '2026-01-01T10:00:00Z' });
    // No Date header on this pass, so the completed checkpoint keeps the previous bound, unshifted.
    expect(last?.next).toEqual(from);
  });

  test('resuming mid-pass with the same lookback sends the same time', async () => {
    const { api, sent, pages } = await lookingBack();
    const first = await pages.next();
    await api.walk('items.list', {}, { from: first.value?.next ?? null, lookbackMs: 300_000 }).next();
    expect(sent()).toEqual(['2026-01-01T09:55:00Z', '2026-01-01T09:55:00Z']);
  });

  const united = (unit: 'epochSeconds' | 'epochMs' | 'date', place: 'query' | 'body' = 'query') => defineProvider({ ...acme, operations: {
    'items.list': { ...acme.operations['items.cursor'], ...place === 'body' && { method: 'POST', kind: 'read' }, since: { param: 'updated', unit },
      params: { updated: { in: place, type: unit === 'date' ? 'string' : 'integer' } } },
  } });

  // Only the first answer has a `Date`: it gives the finished walk its stored value, and the changes walk after it then keeps the time it was given.
  const dated = () => sequence(() => Response.json({ items: [], meta: {} }, { headers: { date: 'Thu, 01 Jan 2026 09:00:00 GMT' } }), () => Response.json({ items: [], meta: {} }));
  test.each([['epochSeconds', '2026-01-01T10:00:00Z', 0, '1767261600'], ['epochMs', '2026-01-01T10:00:00Z', 0, '1767261600000'],
    ['epochSeconds', '2026-01-01T10:00:00Z', 300_500, '1767261299'], ['date', '2026-01-01T12:00:00Z', 0, '2026-01-01'],
    ['date', '2026-01-01T11:59:59Z', 0, '2025-12-31'], ['date', '2026-01-02T12:00:00Z', 300_000, '2026-01-01']] as const)(
    'a changes walk sends the time as %s: %s less %d ms is %s', async (unit, since, lookbackMs, sent) => {
      const fake = fakeFetch([{ url: /cursor/u, respond: dated() }]);
      const api = client(united(unit), { token: 'k', fetch: fake.fetch });
      const completed = await api.walk('items.list').next();
      const [last] = await collect(api.walk('items.list', {}, { from: { page: null, ...completed.value?.next, since }, lookbackMs }));
      // The stored time keeps its form, whatever the provider is sent.
      expect([new URL(fake.calls[1]?.url ?? '').searchParams.get('updated'), last?.next?.since]).toEqual([sent, since]);
      // Where the day begins last, 12 hours behind UTC, it has still begun by the time asked from.
      if (unit === 'date') expect(Date.parse(`${sent}T00:00:00-12:00`)).toBeLessThanOrEqual(Date.parse(since) - lookbackMs);
    });

  test('a time in the body is sent as a number where the unit is one', async () => {
    const fake = fakeFetch([{ url: /cursor/u, respond: dated() }]);
    const api = client(united('epochSeconds', 'body'), { token: 'k', fetch: fake.fetch });
    const completed = await api.walk('items.list').next();
    await api.walk('items.list', {}, { from: { page: null, ...completed.value?.next, since: '2026-01-01T10:00:00Z' } }).next();
    expect(JSON.parse(fake.calls[1]?.body ?? '')).toEqual({ updated: 1_767_261_600 });
  });

  test.each([['epochSeconds', 'string'], ['epochMs', 'string'], ['date', 'integer'], [undefined, 'integer']] as const)(
    'a time as %s on a %s parameter is refused', (unit, type) => {
      const entry = { ...acme, operations: { 'items.list': { ...acme.operations['items.cursor'], since: { param: 'updated', ...unit && { unit } },
        params: { updated: { in: 'query', type } } } } } as Entry;
      expect(() => client(entry, { token: 'k', fetch: fakeFetch([]).fetch })).toThrow('since_unplaced: items.list');
    });

  describe('a time inside a larger value', () => {
    const SINCE = '2026-01-01T10:00:00Z';
    const shaped = (param: Param, value: SinceValue) => defineProvider({ ...acme,
      paging: { cursor: { kind: 'cursor', next: 'meta.next', send: param.in === 'query' ? { query: 'cursor' } : param.in === 'variables' ? { variables: 'after' } : { body: 'cursor' } } },
      operations: { 'items.list': { ...param.in === 'variables' ? { graphql: 'query Items($filter: Filter, $after: String) { items }' } : { path: '/items', method: param.in === 'query' ? 'GET' : 'POST' },
        kind: 'read', paging: 'cursor', records: 'items', params: { filter: param }, result: { items: [{ id: 'string' }] }, since: { param: 'filter', value } } } });
    const page = (next?: string) => () => Response.json({ items: [{ id: 'i' }], meta: { next } }, { headers: { date: 'Thu, 01 Jan 2026 09:00:00 GMT' } });
    type Walks = { walk(id: string, args: object, options?: { from?: unknown; lookbackMs?: number }): AsyncGenerator<{ next: Record<string, unknown> | null; done: boolean }> };
    // A finished walk, then a changes walk of two pages from it.
    const read = async (param: Param, value: SinceValue, args: object = {}) => {
      const fake = fakeFetch([{ url: /./u, respond: sequence(page(), page('p2'), page()) }]);
      const api = client(shaped(param, value), { token: 'k', fetch: fake.fetch }) as unknown as Walks;
      const [completed] = await collect(api.walk('items.list', args));
      const sent = () => fake.calls.map(({ url, body }) => (param.in === 'query' ? Object.fromEntries(new URL(url).searchParams)
        : param.in === 'variables' ? (JSON.parse(body) as { variables: unknown }).variables : JSON.parse(body === '' ? '{}' : body) as unknown));
      return { api, sent, completed };
    };

    test('is sent as the declared text, on every page', async () => {
      const { api, sent, completed } = await read({ in: 'query', type: 'string' }, 'updated.GE:"{since}"');
      await collect(api.walk('items.list', {}, { from: { ...completed?.next, since: SINCE }, lookbackMs: 60_000 }));
      expect(sent()).toEqual([{}, { filter: 'updated.GE:"2026-01-01T09:59:00Z"' }, { filter: 'updated.GE:"2026-01-01T09:59:00Z"', cursor: 'p2' }]);
    });

    test('is sent on the first page only where the parameter is, also when the walk stopped in between', async () => {
      const { api, sent, completed } = await read({ in: 'query', type: 'string', firstPage: true }, 'updated:{since}');
      const { value } = await api.walk('items.list', {}, { from: { ...completed?.next, since: SINCE } }).next() as { value: { next: Record<string, unknown> } };
      expect(value.next).toMatchObject({ page: 'p2', since: SINCE });
      const [last] = await collect(api.walk('items.list', {}, { from: value.next }));
      expect([sent(), last?.next]).toMatchObject([[{}, { filter: `updated:${SINCE}` }, { cursor: 'p2' }], { page: null }]);
    });

    test.each(['body', 'variables'] as const)('is joined with the other conditions the call gives in %s, on every page', async place => {
      const args = { filter: { status: ['open'], updated: { before: 'x' } } };
      const { api, sent, completed } = await read({ in: place, type: 'unknown' }, { updated: { after: '{since}' }, sort: 'UPDATED' }, args);
      await collect(api.walk('items.list', args, { from: { ...completed?.next, since: SINCE } }));
      const joined = { filter: { status: ['open'], updated: { before: 'x', after: SINCE }, sort: 'UPDATED' } };
      expect(sent()).toEqual([args, joined, { ...joined, [place === 'body' ? 'cursor' : 'after']: 'p2' }]);
    });

    test.each([['query', 'string', 'updated:{since}', 'status:open'], ['body', 'unknown', { updated: { after: '{since}' } }, { updated: { after: '2020-01-01' } }],
      ['body', 'unknown', { updated: { after: '{since}' } }, { updated: 'today' }], ['body', 'unknown', { updated: { after: '{since}' } }, 7],
      ['variables', 'unknown', { updated: { after: '{since}' } }, { updated: null }]] as const)(
      'gives way to a value of the call\'s own in the same place: %s %s %j beside %j reads the whole list each time', async (place, type, value, own) => {
        const { api, sent, completed } = await read({ in: place, type }, value, { filter: own });
        expect(completed).toMatchObject({ next: null, done: true });
        await collect(api.walk('items.list', { filter: own }, { from: completed?.next ?? null }));
        expect(sent()).toMatchObject([{ filter: own }, { filter: own }, { filter: own }]);
        await expect(api.walk('items.list', { filter: own }, { from: { page: null, since: SINCE } }).next()).rejects.toThrow('from_invalid');
      });

    test.each<[string, Param, SinceValue]>([['no place for the time', { in: 'query', type: 'string' }, 'updated'], ['two places', { in: 'query', type: 'string' }, '{since}/{since}'],
      ['a text for an integer', { in: 'query', type: 'integer' }, 'updated:{since}'], ['an object in the query', { in: 'query', type: 'unknown' }, { after: '{since}' }],
      ['an object for a string', { in: 'body', type: 'string' }, { after: '{since}' }], ['a text for an object', { in: 'body', type: 'unknown' }, 'updated:{since}'],
      ['a required parameter', { in: 'body', type: 'unknown', required: true }, { after: '{since}' }]])('is refused with %s', (_, param, value) => {
      expect(() => client(shaped(param, value), { token: 'k', fetch: fakeFetch([]).fetch })).toThrow('since_unplaced: items.list');
    });

    test('a GraphQL variable without a value is refused', () => {
      const entry = shaped({ in: 'variables', type: 'string' }, '{since}');
      const { 'items.list': op } = entry.operations;
      expect(() => client({ ...entry, operations: { 'items.list': { ...op, since: { param: 'filter' } } } }, { token: 'k', fetch: fakeFetch([]).fetch })).toThrow('since_unplaced: items.list');
    });
  });

  test.each([-1, 1.5, 86_400_001, Number.NaN])('a lookback of %s is refused', async lookbackMs => {
    const fake = fakeFetch([]);
    await expect(client(looking, { token: 'k', fetch: fake.fetch }).walk('items.list', {}, { from: null, lookbackMs }).next()).rejects.toThrow('lookback_invalid');
    await expect(client(acme, { token: 'k', fetch: fake.fetch }).walk('items.page', {}, { lookbackMs }).next()).rejects.toThrow('lookback_invalid');
    expect(fake.calls).toHaveLength(0);
  });

  test('paginate yields pages until cursor is null and rejects loops', async () => {
    const pages = await collect(paginate(c => Promise.resolve(c === undefined ? { items: [1], skipped: [], cursor: 'n' } : { items: [2], skipped: [], cursor: null })));
    expect(pages.map(p => p.items)).toEqual([[1], [2]]);
    const loop = paginate(() => Promise.resolve({ items: [1], skipped: [], cursor: 'same' }), 'same');
    await expect(loop.next()).rejects.toMatchObject({ detail: 'cursor_repeated' });
  });

  test('whole JSON array request bodies send the array directly, survive paged firstPage cleanup, and reject invalid placements', async () => {
    const { fetch, calls } = fakeFetch([
      { method: 'POST', url: 'https://api.encharge.io/v1/people', respond: () => Response.json({ users: [{ id: 'u1', email: 'a@b.test' }, null] }) },
    ]);
    const api = client(encharge, { token: 'ekey', fetch });
    expect(await api.people.create({ people: [{ email: 'a@b.test', firstName: 'Ada', trackingConsent: 'denied', customTier: 'pro' }, { userId: 'u-2', name: 'Grace' }] }))
      .toEqual({ users: [{ id: 'u1', email: 'a@b.test' }, null] });
    expect(JSON.parse(calls[0]?.body ?? '')).toEqual([{ email: 'a@b.test', firstName: 'Ada', trackingConsent: 'denied', customTier: 'pro' }, { userId: 'u-2', name: 'Grace' }]);
    expect(calls[0]?.headers['content-type']).toBe('application/json');
    await expect(api.people.create({ people: 'not-an-array' as unknown as unknown[] })).rejects.toThrow('param_invalid');

    const oauthOnlyKey = defineProvider({
      id: 'oauthonly', name: 'OAuthOnly',
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://o.test/a', tokenUrl: 'https://o.test/t', headers: { 'x-staging': '{appKey}' } }],
      http: { baseUrl: 'https://api.o.test' },
      operations: { 'ping.get': { path: '/ping', result: { ok: 'boolean' } } },
    });
    const oFake = fakeFetch([{ method: 'GET', url: 'https://api.o.test/ping', respond: () => Response.json({ ok: true }) }]);
    expect(await client(oauthOnlyKey, { token: 'tok', fetch: oFake.fetch }).ping.get()).toEqual({ ok: true });

    const batch = defineProvider({
      id: 'batch', name: 'Batch', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.batch.test' },
      paging: { cur: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
      operations: {
        'rows.push': { method: 'POST', path: '/{org}/rows',
          params: { org: { in: 'path', type: 'string', required: true }, dryRun: { in: 'query', type: 'boolean' }, trace: { in: 'header', type: 'string' },
            rows: { in: 'body', type: [{ id: 'string' }], whole: true } },
          result: { ok: 'boolean' } },
        'rows.search': { method: 'POST', path: '/rows/search', paging: 'cur', records: 'items',
          params: { init: { in: 'query', type: 'string', firstPage: true }, ids: { in: 'body', type: ['string'], whole: true, required: true } },
          result: { items: [{ id: 'string' }], 'next?': 'string' } },
      },
    });
    const batchFake = fakeFetch([
      { method: 'POST', url: 'https://api.batch.test/acme/rows', respond: () => Response.json({ ok: true }) },
      { method: 'POST', url: 'https://api.batch.test/rows/search', respond: req => {
        const c = new URL(req.url).searchParams.get('cursor');
        return Response.json(c ? { items: [{ id: '2' }] } : { items: [{ id: '1' }], next: 'p2' });
      } },
    ]);
    const batchApi = client(batch, { token: 'k', fetch: batchFake.fetch });
    await batchApi.rows.push({ org: 'acme', dryRun: true, trace: 'tr1', rows: [{ id: 'r1' }] });
    expect([batchFake.calls[0]?.url, batchFake.calls[0]?.headers.trace, JSON.parse(batchFake.calls[0]?.body ?? '')])
      .toEqual(['https://api.batch.test/acme/rows?dryRun=true', 'tr1', [{ id: 'r1' }]]);
    await batchApi.rows.push({ org: 'acme' });
    expect(batchFake.calls[1]?.body).toBe('');
    expect(await collect(batchApi.rows.search({ init: 'yes', ids: ['x'] }))).toEqual([{ id: '1' }, { id: '2' }]);
    const searchCalls = batchFake.calls.slice(2);
    expect(searchCalls.map(c => [new URL(c.url).searchParams.get('init'), JSON.parse(c.body) as unknown])).toEqual([['yes', ['x']], [null, ['x']]]);

    const badEntries = [
      defineProvider({ id: 'b1', name: 'B1', auth: [{ kind: 'key' }], http: { baseUrl: 'https://b.test' },
        operations: { 'x.create': { method: 'POST', path: '/x', params: { items: { in: 'body', type: { id: 'string' }, whole: true } } } } }),
      defineProvider({ id: 'b2', name: 'B2', auth: [{ kind: 'key' }], http: { baseUrl: 'https://b.test' },
        operations: { 'x.create': { method: 'POST', path: '/x', params: { items: { in: 'body', type: ['string'], whole: true }, extra: { in: 'body', type: 'string' } } } } }),
      defineProvider({ id: 'b3', name: 'B3', auth: [{ kind: 'key' }], http: { baseUrl: 'https://b.test' },
        operations: { 'x.create': { method: 'POST', path: '/x', json: true, params: { items: { in: 'body', type: ['string'], whole: true } } } } }),
      defineProvider({ id: 'b4', name: 'B4', auth: [{ kind: 'key' }], http: { baseUrl: 'https://b.test' },
        paging: { p: { kind: 'cursor', next: 'next', send: { body: 'cursor' } } },
        operations: { 'x.list': { method: 'POST', path: '/x', paging: 'p', params: { items: { in: 'body', type: ['string'], whole: true } } } } }),
    ];
    for (const bad of badEntries) expect(() => client(bad, { token: 'k' })).toThrow();
  });
});

describe('Zoom meetings.delete', () => {
  test('sends DELETE with its query, reads a 404 as done and retries a 503, which a landed first try answers 404', async () => {
    const { fetch, calls } = fakeFetch([
      { method: 'DELETE', url: /\/meetings\/1(\?|$)/u, respond: () => new Response(null, { status: 204 }) },
      { method: 'DELETE', url: /\/meetings\/2(\?|$)/u, respond: () => Response.json({ code: 3001, message: 'Meeting does not exist: 2.' }, { status: 404 }) },
      { method: 'DELETE', url: /\/meetings\/3(\?|$)/u, respond: sequence(
        () => Response.json({}, { status: 503, headers: { 'retry-after': '0' } }),
        () => Response.json({ code: 3001, message: 'Meeting does not exist: 3.' }, { status: 404 }),
      ) },
    ]);
    const api = client(signInWith(zoom, 'oauth2'), { token: 't', fetch });
    expect(await api.meetings.delete({ meetingId: 1, schedule_for_reminder: false })).toBeNull();
    expect(calls[0]?.url).toBe('https://api.zoom.us/v2/meetings/1?schedule_for_reminder=false');
    expect(await api.meetings.delete({ meetingId: 2 })).toBeNull();
    expect(await api.meetings.delete({ meetingId: 3 })).toBeNull();
    expect(calls.filter(call => call.url.includes('/meetings/3'))).toHaveLength(2);
  });
});

describe('what client keeps of a declaration', () => {
  const answers = (body: unknown) => (): Promise<Response> => Promise.resolve(Response.json(body));

  test('a caller\'s own declaration is left as it is, and so is a sign-in picked from a bundled one', () => {
    const operation = { path: '/v1', result: { ok: 'boolean' as const } };
    const custom = defineProvider({ id: 'custom', name: 'Custom', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' }, operations: { ping: operation } });
    operation.path = '/v2';
    expect(custom.operations.ping.path).toBe('/v2');
    expect(Object.isFrozen(signInWith(stripe, 'key'))).toBe(false);
  });

  test('a caller\'s entry is read again at each use: nothing kept for a frozen one hides a change to it', async () => {
    const bases: Record<string, string> = { alt: 'https://old.acme.test' };
    const result: { ok: 'string' | 'boolean' } = { ok: 'string' };
    const mutable: Entry = { id: 'mutable', name: 'Mutable', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test', bases },
      operations: { 'alt.get': { path: '/x', base: 'alt', result } } };
    const seen: string[] = [];
    const fetch: typeof globalThis.fetch = input => { seen.push(String(input instanceof Request ? input.url : input)); return answers({ ok: true })(); };
    const get = (api: unknown) => (api as { alt: { get(): Promise<unknown> } }).alt.get();
    const first = client(mutable, { token: 't', fetch });
    await expect(get(first)).rejects.toMatchObject({ code: 'invalid_response' });
    result.ok = 'boolean';
    await expect(get(first)).resolves.toEqual({ ok: true });
    bases.alt = 'https://new.acme.test';
    await get(client(mutable, { token: 't', fetch }));
    expect(seen).toEqual(['https://old.acme.test/x', 'https://old.acme.test/x', 'https://new.acme.test/x']);
  });

  test('an answer\'s `__proto__` key is kept as its own property', async () => {
    const entry: Entry = { id: 'proto', name: 'Proto', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' },
      operations: { get: { path: '/x', result: { ['__proto__']: 'string' } } } };
    const api = client(entry, { token: 't', fetch: () => Promise.resolve(new Response('{"__proto__":"own"}')) }) as unknown as { get(): Promise<object> };
    const answer = await api.get();
    expect(Object.getOwnPropertyDescriptor(answer, '__proto__')?.value).toBe('own');
    expect(Object.getPrototypeOf(answer)).toBe(Object.prototype);
  });
});

describe('fields the entry does not declare', () => {
  const crm = defineProvider({ id: 'crm', name: 'CRM', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.crm.test' }, paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
    operations: {
      'people.get': { path: '/people/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { data: { id: 'string', 'org?': { name: 'string' }, 'tags?': [{ id: 'string' }] } } },
      'people.list': { path: '/people', paging: 'cursor', records: 'items', result: { items: [{ id: 'string' }] } },
      'people.create': { method: 'POST', path: '/people', params: { name: { in: 'body', type: 'string', required: true }, notify: { in: 'body', type: false }, any: { in: 'body', type: 'unknown' },
        org: { in: 'body', type: { 'name?': 'string', mode: 'draft' } }, site: { in: 'body', type: { 'url?': 'string' } } }, result: { id: 'string' } },
      'people.update': { method: 'PATCH', path: '/people/{id}', params: { id: { in: 'path', type: 'string', required: true }, name: { in: 'body', type: 'string' } } },
      'people.form': { method: 'POST', path: '/form', params: { name: { in: 'form', type: 'string' } } },
      'people.graph': { graphql: 'mutation($input: Person!) { save(input: $input) { id } }', params: { input: { in: 'variables', type: { name: 'string' } } } },
      'people.replace': { method: 'PUT', path: '/people', params: { all: { in: 'body', type: ['unknown'], whole: true } } },
      'people.fixed': { method: 'POST', path: '/fixed', json: true, params: { dry: { in: 'query', type: 'boolean' } } },
      'people.head': { method: 'HEAD', path: '/people', result: { 'etag?': 'string' } },
    } });
  const crmWith = (answer: unknown) => {
    const fake = fakeFetch([{ url: /./u, respond: () => Response.json(answer) }]);
    return { api: client(crm, { token: 'k', fetch: fake.fetch }), sent: () => JSON.parse(fake.calls.at(-1)?.body ?? '') as unknown, calls: fake.calls };
  };

  test('are in `rawOf` a typed record and each object in it, and not in the record', async () => {
    const data = { id: 'p1', cf_tier: 'gold', org: { name: 'Lumen', cf_size: 7 }, tags: [{ id: 't1', cf_hue: 'red' }] };
    const answer = await crmWith({ data, trace: 'x' }).api.people.get({ id: 'p1' });
    expect(answer).toEqual({ data: { id: 'p1', org: { name: 'Lumen' }, tags: [{ id: 't1' }] } });
    expect([rawOf(answer), rawOf(answer.data), rawOf(answer.data.org ?? {}), rawOf(answer.data.tags?.[0] ?? {})]).toEqual([{ data, trace: 'x' }, data, data.org, data.tags[0]]);
    expect([rawOf({ ...answer.data }), rawOf(structuredClone(answer.data))]).toEqual([undefined, undefined]);
  });

  test('are in `rawOf` each record of a list, the same object as in the `raw` of its page', async () => {
    const items = [{ id: 'p1', cf_tier: 'gold' }, { cf_tier: 'none' }, { id: 'p3', cf_tier: 'silver' }];
    const { api } = crmWith({ items });
    expect((await collect(api.people.list())).map(person => [person, rawOf(person)])).toEqual([[{ id: 'p1' }, items[0]], [{ id: 'p3' }, items[2]]]);
    const [page] = await collect(api.walk('people.list'));
    expect(page?.records.map(person => page.raw.indexOf(rawOf(person)))).toEqual([0, 2]);
  });

  test('are not kept for the headers of a HEAD request', async () => {
    const { api } = { api: client(crm, { token: 'k', fetch: () => Promise.resolve(new Response(null, { headers: { etag: 'e', 'set-cookie': 's=1' } })) }) };
    const headers = await api.people.head();
    expect([headers, rawOf(headers)]).toEqual([{ etag: 'e' }, undefined]);
  });

  test('are sent beside the arguments with `extra`, also inside a declared object, which is left as it was', async () => {
    const { api, sent } = crmWith({ id: 'p1' });
    const args = { name: 'Ana', org: { name: 'Lumen', mode: 'draft' as const } };
    await api.people.create(args, { extra: { cf_tier: 'gold', cf_list: [1, null], left_out: undefined, org: { cf_size: 7 }, ['__proto__']: 'own' } });
    expect(sent()).toEqual(JSON.parse('{"name":"Ana","org":{"name":"Lumen","mode":"draft","cf_size":7},"cf_tier":"gold","cf_list":[1,null],"__proto__":"own"}'));
    expect(args).toEqual({ name: 'Ana', org: { name: 'Lumen', mode: 'draft' } });
    await api.people.update({ id: 'p1' }, { extra: { cf_tier: null, id: 'body' } });
    expect(sent()).toEqual({ cf_tier: null, id: 'body' });
    await api.people.graph({ input: { name: 'Ana' } }, { extra: { input: { cf_tier: 'gold' } } });
    expect(sent()).toMatchObject({ variables: { input: { name: 'Ana', cf_tier: 'gold' } } });
  });

  test('begin a declared object the call leaves out only where it needs nothing of its own', async () => {
    const { api, sent, calls } = crmWith({ id: 'p1' });
    await api.people.create({ name: 'Ana' }, { extra: { site: { cf_rank: 1 } } });
    expect(sent()).toEqual({ name: 'Ana', site: { cf_rank: 1 } });
    await expect(api.people.create({ name: 'Ana' }, { extra: { org: { cf_size: 7 } } })).rejects.toThrow('extra_declared: org');
    await expect(api.people.graph({}, { extra: { input: { cf_tier: 'gold' } } })).rejects.toThrow('extra_declared: input');
    expect(calls).toHaveLength(1);
  });

  test('are sent in a form as text', async () => {
    const { api, calls } = crmWith({});
    await api.people.form({ name: 'Ana' }, { extra: { 'metadata[tier]': 'gold', cf_size: 7, cf_vip: false, left_out: undefined } });
    expect(Object.fromEntries(new URLSearchParams(calls[0]?.body))).toEqual({ name: 'Ana', 'metadata[tier]': 'gold', cf_size: '7', cf_vip: 'false' });
    await expect(api.people.form({}, { extra: { metadata: { tier: 'gold' } } })).rejects.toThrow('extra_invalid: metadata');
  });

  test.each([[{ notify: true }, 'notify'], [{ name: 'Rui' }, 'name'], [{ any: 1 }, 'any'], [{ org: { mode: 'live' } }, 'org.mode'], [{ org: { name: 'x' } }, 'org.name'], [{ org: 'x' }, 'org'], [{ org: null }, 'org']])(
    'cannot take the place of a declared one: %j', async (extra, name) => {
      const { api, calls } = crmWith({ id: 'p1' });
      await expect(api.people.create({ name: 'Ana', org: { mode: 'draft' } }, { extra })).rejects.toThrow(`extra_declared: ${name}`);
      expect(calls).toHaveLength(0);
    });

  test('are the whole body of a call that has none of its own', async () => {
    const { api, sent } = crmWith({});
    await api.people.fixed({ dry: true }, { extra: { cf_tier: 'gold' } });
    expect(sent()).toEqual({ cf_tier: 'gold' });
  });

  test.each([[{ toJSON: () => ({ notify: true }) }, 'toJSON'], [{ org: { toJSON: () => ({ mode: 'live' }) } }, 'org.toJSON']])('cannot write the body anew: %o', async (extra, name) => {
    const { api, calls } = crmWith({ id: 'p1' });
    await expect(api.people.create({ name: 'Ana', org: { mode: 'draft' } }, { extra })).rejects.toThrow(`extra_invalid: ${name}`);
    expect(calls).toHaveLength(0);
  });

  test('are refused where a call sends no such body', async () => {
    const { api, calls } = crmWith({});
    // @ts-expect-error a read has nowhere to put them
    await expect(api.people.get({ id: 'p1' }, { extra: { cf: 1 } })).rejects.toThrow('extra_unplaced: people.get');
    // @ts-expect-error nor has a body that is one array
    await expect(api.people.replace({ all: [] }, { extra: { cf: 1 } })).rejects.toThrow('extra_unplaced: people.replace');
    const { items } = client(acme, { token: 'k', fetch: fakeFetch([]).fetch });
    // @ts-expect-error nor has an upload
    await expect(items.upload({ name: 'a', file: new Blob(['a']) }, { extra: { cf: 1 } })).rejects.toThrow('extra_unplaced: items.upload');
    expect(calls).toHaveLength(0);
  });
});
