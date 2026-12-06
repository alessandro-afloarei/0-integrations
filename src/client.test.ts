import { describe, expect, test } from 'vitest';
import { defineProvider } from './catalogue.js';
import { client } from './client.js';
import { paginate } from './paginate.js';
import { sync } from './sync.js';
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
    // Busy lock returns 'busy'
    const busy = await lock('job', 60, () => sync({
      client: api, operation: 'items.cursor', from: null, lock, key: 'job', until: Date.now() + 60_000,
      onPage: () => Promise.resolve(),
    }));
    expect(busy).toBe('busy');
    await expect(sync({ client: api, operation: 'items.cursor', from: null, lock, key: 'job', until: Number.NaN, onPage: () => Promise.resolve() }))
      .rejects.toThrow('until_invalid');
  });

  test('paginate yields pages until cursor is null and rejects loops', async () => {
    const pages = await collect(paginate(c => Promise.resolve(c === undefined ? { items: [1], skipped: [], cursor: 'n' } : { items: [2], skipped: [], cursor: null })));
    expect(pages.map(p => p.items)).toEqual([[1], [2]]);
    await expect(collect(paginate(() => Promise.resolve({ items: [1], skipped: [], cursor: 'same' })))).rejects.toThrow();
  });
});
