import { expect, test, vi } from 'vitest';
import { defineProvider, type Paging } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { createClient, type RequestOptions } from './http.js';
import { followed, nextCursor, ownPath, pages as walkPages, walk, type Checkpoint } from './paging.js';
import { clickup } from './catalogue/clickup.js';
import { fellow } from './catalogue/fellow.js';
import { linear } from './catalogue/linear.js';
import { smartsheet } from './catalogue/smartsheet.js';
import { client, type Client } from './client.js';
import { fakeFetch, fakeProvider, sequence, type FakeCall } from './testing.js';

const cursor = { kind: 'cursor', next: 'pagination.cursor', more: 'pagination.hasMore', send: { query: 'cursor' } } as const;
test('cursor: more decides, and a blank cursor with more is cursor_missing', () => {
  expect(nextCursor(cursor, { pagination: { hasMore: true, cursor: 'c2' } })).toBe('c2');
  expect(nextCursor(cursor, { pagination: { hasMore: false, cursor: 'c2' } })).toBeNull();
  expect(() => nextCursor(cursor, { pagination: { hasMore: true, cursor: '' } })).toThrow(expect.objectContaining({ code: 'invalid_response', detail: 'cursor_missing' }));
  const bare = { kind: 'cursor', next: 'response_metadata.next_cursor', send: { query: 'cursor' } } as const;
  expect(nextCursor(bare, { response_metadata: { next_cursor: '' } })).toBeNull();
  expect(nextCursor(bare, {})).toBeNull();
});

const graph = { kind: 'nextUrl', next: '@odata.nextLink', pathPrefix: '/me/' } as const;
const BASE = 'https://graph.microsoft.com/v1.0';
test("nextUrl stays on the provider's origin and under its prefix", () => {
  expect(followed(graph, BASE, `${BASE}/me/messages?$skip=10`)).toBe('/me/messages?$skip=10');
  expect(followed(graph, BASE, undefined)).toBeNull();
  for (const link of ['https://elsewhere.test/v1.0/me/x', `${BASE}/users/x`, `${BASE}/me/%2e%2e/%2e%2e/users`,
    'http://graph.microsoft.com/v1.0/me/x', 'https://graph.microsoft.com:8443/v1.0/me/x', '//graph.microsoft.com/v1.0/me/x',
    'https://graph.microsoft.com@elsewhere.test/v1.0/me/x', 'https:\\\\elsewhere.test\\v1.0\\me\\x',
    'https://graph.microsoft.com/v1.0evil/me/x', '/v1.0/users/x', `blob:${BASE}/me/x`]) {
    expect(() => followed(graph, BASE, link)).toThrow(expect.objectContaining({ detail: 'next_link_foreign' }));
  }
  expect(ownPath(graph, BASE, `${BASE}/me/../users`)).toBeNull();
  // A path is read on the base's origin, then by the same rule.
  expect(ownPath(graph, BASE, '/v1.0/me/x')).toBe('/me/x');
  // A link the parser reads onto the same origin is a path on the base: the userinfo and the default port drop.
  for (const link of ['https://user:pass@graph.microsoft.com/v1.0/me/x', 'https://graph.microsoft.com:443/v1.0/me/x',
    'https://graph.microsoft.com\\v1.0\\me\\x']) expect(ownPath(graph, BASE, link)).toBe('/me/x');
  expect(ownPath({ kind: 'nextUrl', next: 'next' }, 'https://api.acme.test', 'blob:https://api.acme.test/me/x')).toBeNull();
  // An app's own entry may declare any prefix: the link must still sit under the base's path, as a whole segment.
  for (const pathPrefix of ['', 'me/']) expect(ownPath({ kind: 'nextUrl', next: 'next', pathPrefix }, BASE, 'https://graph.microsoft.com/v1.0evil/me/x')).toBeNull();
  expect(ownPath({ kind: 'nextUrl', next: 'next', pathPrefix: '' }, 'https://api.acme.test', 'blob:https://api.acme.test/x')).toBeNull();
});

test("nextUrl without a pathPrefix follows a link to the base's own path; with one, or beside it, it does not", () => {
  const plain = { kind: 'nextUrl', next: 'next' } as const;
  expect(ownPath(plain, 'https://api.acme.test/v1/items', 'https://api.acme.test/v1/items?page=2')).toBe('?page=2');
  expect(ownPath(plain, 'https://api.acme.test/v1', 'https://api.acme.test/v1')).toBe('');
  expect(ownPath({ ...plain, pathPrefix: '/me/' }, 'https://api.acme.test/v1', 'https://api.acme.test/v1?page=2')).toBeNull();
  for (const link of ['https://api.acme.test/v1evil', 'https://api.acme.test/v1evil?page=2']) {
    expect(ownPath(plain, 'https://api.acme.test/v1', link)).toBeNull();
  }
});

const acme = defineProvider({ id: 'acme', name: 'Acme', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' } });
const token = () => Promise.resolve('t');
test('walk sends the cursor where the shape says, and refuses one that comes back', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ paging: { after: 'a1' } }), () => Response.json({ paging: { after: 'a1' } })) }]);
  const shape = { kind: 'cursor', next: 'paging.after', send: { query: 'after' } } as const;
  const pages: unknown[] = [];
  await expect((async () => { for await (const page of walk(createClient(acme, { token, fetch: fake.fetch }), shape, '/owners', { query: { limit: '100' } })) pages.push(page); })())
    .rejects.toMatchObject({ detail: 'cursor_repeated' });
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.acme.test/owners?limit=100', 'https://api.acme.test/owners?limit=100&after=a1']);
  expect(pages).toEqual([{ paging: { after: 'a1' } }, { paging: { after: 'a1' } }]);
});

test("walk follows a next link with its own search on the client's base, and a body cursor goes in the body", async () => {
  const links = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ next: 'https://api.acme.test/v1/me/x?page=2' }), () => Response.json({})) }]);
  const pages: unknown[] = [];
  for await (const page of walk(createClient(acme, { baseUrl: 'https://api.acme.test/v1', token, fetch: links.fetch }),
    { kind: 'nextUrl', next: 'next' }, '/me/x', { query: { top: '2' } })) pages.push(page);
  expect(links.calls.map(call => call.url)).toEqual(['https://api.acme.test/v1/me/x?top=2', 'https://api.acme.test/v1/me/x?page=2']);
  expect(pages).toEqual([{ next: 'https://api.acme.test/v1/me/x?page=2' }, {}]);
  const bodies = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ next: 'b2' }), () => Response.json({})) }]);
  for await (const page of walk(createClient(acme, { token, fetch: bodies.fetch }),
    { kind: 'cursor', next: 'next', send: { body: 'start' } }, '/search', { method: 'POST', json: { q: 'x' } })) expect(page).toBeTypeOf('object');
  expect(bodies.calls.map(call => call.body)).toEqual(['{"q":"x"}', '{"q":"x","start":"b2"}']);
});

test('walk follows a next link to the base itself with its query', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ next: 'https://api.acme.test/v1/items?page=2' }),
    () => Response.json({})) }]);
  const pages: unknown[] = [];
  for await (const page of walk(createClient(acme, { baseUrl: 'https://api.acme.test/v1/items', token, fetch: fake.fetch }),
    { kind: 'nextUrl', next: 'next' }, '', { query: { top: '2' } })) pages.push(page);
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.acme.test/v1/items?top=2', 'https://api.acme.test/v1/items?page=2']);
});

test('a next-link walk with `more`: a falsy flag ends it whatever `next` holds; a truthy one with no link is cursor_missing', async () => {
  const shape = { kind: 'nextUrl', next: 'next', more: 'has_more' } as const;
  const run = async (...answers: unknown[]) => {
    const fake = fakeFetch([{ url: /https:/, respond: sequence(...answers.map(answer => () => Response.json(answer))) }]);
    const pages: unknown[] = [];
    const ended = await (async () => { for await (const page of walk(createClient(acme, { token, fetch: fake.fetch }), shape, '/accounts')) pages.push(page); })()
      .then(() => 'done', (error: unknown) => error);
    return { ended, pages: pages.length, urls: fake.calls.map(call => call.url) };
  };
  const next = 'https://api.acme.test/accounts?cursor=c2';
  expect(await run({ has_more: true, next }, { has_more: false, next: 'https://api.acme.test/accounts?cursor=c3' }))
    .toEqual({ ended: 'done', pages: 2, urls: ['https://api.acme.test/accounts', next] });
  // A falsy flag ends the walk before the link is read: a foreign one is never followed, nor refused.
  expect(await run({ has_more: false, next: 'https://evil.test/x' })).toEqual({ ended: 'done', pages: 1, urls: ['https://api.acme.test/accounts'] });
  for (const last of [{ has_more: true, next: null }, { has_more: true }]) {
    const { ended, ...rest } = await run({ has_more: true, next }, last);
    expect(ended).toMatchObject({ code: 'invalid_response', detail: 'cursor_missing' });
    expect(rest).toEqual({ pages: 1, urls: ['https://api.acme.test/accounts', next] });
  }
  // Without `more` a missing link still ends the walk, and a link with a falsy flag beside it is followed.
  const plain = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ has_more: false, next }), () => Response.json({ next: null })) }]);
  for await (const page of walk(createClient(acme, { token, fetch: plain.fetch }), { kind: 'nextUrl', next: 'next' }, '/accounts')) expect(page).toBeTypeOf('object');
  expect(plain.calls).toHaveLength(2);
});

test("a next link that leaves the base's origin or path is an error, never a request", async () => {
  for (const [baseUrl, pathPrefix, link] of [['https://api.acme.test', '/', 'https://evil.test/me/x?page=2'],
    ['https://api.acme.test/v1', '', 'https://api.acme.test/v1evil/me/x'], ['https://api.acme.test/v1', 'me/', 'https://api.acme.test/v1evil/me/x'],
    ['https://api.acme.test', '', 'blob:https://api.acme.test/x']] as const) {
    const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ next: link }) }]);
    await expect(walk(createClient(acme, { baseUrl, token, fetch: fake.fetch }), { kind: 'nextUrl', next: 'next', pathPrefix }, '/me/x').next())
      .rejects.toMatchObject({ code: 'invalid_response', detail: 'next_link_foreign' });
    expect(fake.calls.map(call => call.url)).toEqual([`${baseUrl}/me/x`]);
  }
});

const linkBase = 'https://api.k.test/v2';
const linkHeader = { kind: 'linkHeader' } as const;
/** Every request's URL and every page a walk on `linkBase` yields, or the error it ends on: each answer a body and its
 * `Link` header (none when null), or a bare status. */
async function linkWalk(shape: Paging, answers: readonly (readonly [body: unknown, link: string | null] | number)[]) {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(...answers.map(answer => () => (typeof answer === 'number'
    ? new Response(null, { status: answer })
    : Response.json(answer[0], { headers: answer[1] === null ? {} : { link: answer[1] } })))) }]);
  const pages: unknown[] = [];
  let error: unknown;
  try {
    for await (const page of walk(createClient(acme, { baseUrl: linkBase, token, fetch: fake.fetch }), shape, '/builds', { query: { per_page: '2' } })) pages.push(page);
  } catch (caught) { error = caught; }
  return { urls: fake.calls.map(call => call.url), pages, error };
}

test("linkHeader: walks the rel=\"next\" links to the end, and a page with no header ends it", async () => {
  const walked = await linkWalk(linkHeader, [
    [[1], `<${linkBase}/builds?page=2&per_page=2>; rel="next", <${linkBase}/builds?page=3&per_page=2>; rel="last"`],
    [[2], `<${linkBase}/builds?page=1&per_page=2>; rel="prev",<${linkBase}/builds?page=3&per_page=2>; rel="next last"`],
    [[3], null]]);
  expect(walked.urls).toEqual([`${linkBase}/builds?per_page=2`, `${linkBase}/builds?page=2&per_page=2`, `${linkBase}/builds?page=3&per_page=2`]);
  expect(walked.pages).toEqual([[1], [2], [3]]);
  expect(walked.error).toBeUndefined();
  const last = await linkWalk(linkHeader, [[[1], `<${linkBase}/builds?page=1>; rel="first prev"`]]);
  expect([last.urls.length, last.error]).toEqual([1, undefined]);
});

test('linkHeader: a quoted parameter holding `<`, `,` or `; rel=next` is no link and no rel (RFC 8288 quoted-string)', async () => {
  const next = `${linkBase}/builds?page=2`;
  // A valid header whose title holds a link-like `<x>` and a `rel=next`: the real next link is followed.
  const titled = await linkWalk(linkHeader, [[[1], `<${next}>; title="see <x>, then; rel=next" ; rel=next`], [[2], null]]);
  expect([titled.urls, titled.error]).toEqual([[`${linkBase}/builds?per_page=2`, next], undefined]);
  // A prev link whose title says `rel=next` is not followed.
  const prev = await linkWalk(linkHeader, [[[1], `<${linkBase}/builds?page=0>; title="a; rel=next" ; rel="prev"`]]);
  expect([prev.urls.length, prev.error]).toEqual([1, undefined]);
});

test('linkHeader: an error answer throws, as a json call does', async () => {
  const walked = await linkWalk(linkHeader, [[[1], `<${linkBase}/builds?page=2>; rel="next"`], 404]);
  expect(walked.error).toMatchObject({ code: 'not_found' });
  expect(walked.pages).toEqual([[1]]);
});

test("a next link that leaves the base's origin or path is next_link_foreign, never a request, from a header or a body", async () => {
  for (const link of ['https://evil.test/v2/builds?page=2', '//evil.test/v2/builds', 'https://api.k.test@evil.test/v2/builds',
    '/\\evil.test/v2/builds', '/v2/../admin', '/v2/%2e%2e/admin', '/v2/%2E%2E/admin', 'v2/builds?page=2', '/v3/builds',
    'http://api.k.test/v2/builds', `${linkBase}/x/builds`]) {
    for (const [shape, answer] of [[{ kind: 'linkHeader', pathPrefix: '/builds/' }, [[1], `<${link}>; rel="next"`]],
      [{ kind: 'nextUrl', next: '_links.next', pathPrefix: '/builds/' }, [{ _links: { next: link } }, null]]] as const) {
      const walked = await linkWalk(shape, [answer, answer]);
      expect(walked.error, link).toMatchObject({ code: 'invalid_response', detail: 'next_link_foreign' });
      expect(walked.urls).toEqual([`${linkBase}/builds?per_page=2`]);
    }
  }
});

test('a next link the URL parser refuses, read once URL.canParse runs hot, is next_link_foreign and no error names it', async () => {
  // Hot, Node 22's `URL.canParse` may accept a one-byte string the parser then refuses with an error whose `input` is it.
  for (let n = 0; n < 200_000; n++) { URL.canParse(`https://warm.test/${String(n)}`); URL.canParse(`/${String(n)}`, 'https://warm.test/'); }
  const link = Buffer.from('https://秘密MARKER.api.k.test/v2/builds?page=2', 'utf8').toString('latin1');
  for (const [shape, answer] of [[linkHeader, [[1], `<${link}>; rel="next"`]], [{ kind: 'nextUrl', next: 'next' }, [{ next: link }, null]]] as const) {
    const walked = await linkWalk(shape, [answer, answer]);
    expect(walked.error).toMatchObject({ code: 'invalid_response', detail: 'next_link_foreign' });
    const { message, input, cause } = walked.error as { message: string; input?: unknown; cause?: unknown };
    expect([walked.urls.length, JSON.stringify([message, input, cause, String(cause)]).includes('MARKER')]).toEqual([1, false]);
  }
});

test("a next link that is a path resolves on the base's origin and must sit under the base's path and pathPrefix", async () => {
  // Shortcut's search: `next` is "the URL path and query string for the next page", on a base that is the origin.
  const origin = 'https://api.k.test';
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ data: [1], next: '/api/v3/search/stories?query=x&next=c2' }),
    () => Response.json({ data: [2], next: null })) }]);
  for await (const page of walk(createClient(acme, { baseUrl: origin, token, fetch: fake.fetch }),
    { kind: 'nextUrl', next: 'next' }, '/api/v3/search/stories', { query: { query: 'x' } })) expect(page).toBeTypeOf('object');
  expect(fake.calls.map(call => call.url)).toEqual([`${origin}/api/v3/search/stories?query=x`, `${origin}/api/v3/search/stories?query=x&next=c2`]);
  // On a base with a path, a path keeps the base's path and the prefix after it.
  expect(ownPath({ kind: 'linkHeader' }, linkBase, '/v2/builds?page=2')).toBe('/builds?page=2');
  expect(ownPath({ kind: 'nextUrl', next: 'next', pathPrefix: '/builds/' }, linkBase, '/v2/builds/x?page=2')).toBe('/builds/x?page=2');
  for (const link of ['/builds/x?page=2', '/v2/admin/x', '/v2x/builds/x']) {
    expect(ownPath({ kind: 'nextUrl', next: 'next', pathPrefix: '/builds/' }, linkBase, link)).toBeNull();
  }
});

test('linkHeader: a link that comes back is cursor_repeated', async () => {
  const again = `<${linkBase}/builds?page=2>; rel="next"`;
  const walked = await linkWalk(linkHeader, [[[1], again], [[2], again]]);
  expect(walked.error).toMatchObject({ code: 'invalid_response', detail: 'cursor_repeated' });
  expect(walked.urls).toEqual([`${linkBase}/builds?per_page=2`, `${linkBase}/builds?page=2`]);
});

/** Every request's URL and every page a page-number walk yields, or the error it ends on; a string answer is the JSON text. */
async function pageWalk(shape: Paging, answers: readonly unknown[], options: RequestOptions = {}) {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(...answers.map(answer => () => (typeof answer === 'string'
    ? new Response(answer, { headers: { 'content-type': 'application/json' } }) : Response.json(answer)))) }]);
  const pages: unknown[] = [];
  let error: unknown;
  try { for await (const page of walk(createClient(acme, { token, fetch: fake.fetch }), shape, '/items', options)) pages.push(page); } catch (caught) { error = caught; }
  return { urls: fake.calls.map(call => call.url), bodies: fake.calls.map(call => call.body), pages, error };
}

test('page: the first request sends no page, then 2, 3; an empty list ends the walk', async () => {
  const walked = await pageWalk({ kind: 'page', send: { query: 'page' }, list: 'result.items' },
    [{ result: { items: [1] } }, { result: { items: [2] } }, { result: { items: [] } }], { query: { status: 'active' } });
  expect(walked.urls).toEqual(['https://api.acme.test/items?status=active', 'https://api.acme.test/items?status=active&page=2',
    'https://api.acme.test/items?status=active&page=3']);
  expect(walked.pages).toEqual([{ result: { items: [1] } }, { result: { items: [2] } }, { result: { items: [] } }]);
  expect(walked.error).toBeUndefined();
});

test('page: zeroBased sends nothing, then 1; a body page is a number', async () => {
  const zero = await pageWalk({ kind: 'page', send: { query: 'page' }, list: 'tasks', zeroBased: true }, [{ tasks: [1] }, { tasks: [] }]);
  expect(zero.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?page=1']);
  const body = await pageWalk({ kind: 'page', send: { body: 'page' } }, [[1], []], { method: 'POST', json: { q: 'x' } });
  expect(body.bodies).toEqual(['{"q":"x"}', '{"q":"x","page":2}']);
});

test('page: a falsy more ends the walk before an empty page', async () => {
  const walked = await pageWalk({ kind: 'page', send: { query: 'page' }, list: 'data', more: 'has_more' },
    [{ data: [1], has_more: true }, { data: [2], has_more: false }, { data: [] }]);
  expect(walked.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?page=2']);
  expect(walked.error).toBeUndefined();
});

test('page: a provider that ignores the page number is page_repeated, and the repeat is never yielded', async () => {
  const walked = await pageWalk({ kind: 'page', send: { query: 'page' }, list: 'data', more: 'has_more' },
    [{ data: [1], has_more: true }, { data: [1], has_more: true }, { data: [] }]);
  expect(walked.error).toMatchObject({ code: 'invalid_response', detail: 'page_repeated' });
  expect(walked.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?page=2']);
  expect(walked.pages).toEqual([{ data: [1], has_more: true }]);
});

test('page: a provider that answers the first page again past the end is page_repeated at the first request past it, no duplicate yielded', async () => {
  const shape = { kind: 'page', send: { query: 'page' }, list: 'data' } as const;
  const pages = [[1, 2], [3, 4], [5]];
  const walkOn = async (at: (page: number) => number) => {
    const fake = fakeFetch([{ url: /https:/, respond: request =>
      Response.json({ data: pages[at(Number(new URL(request.url).searchParams.get('page') ?? 1))] ?? [] }) }]);
    const seen: unknown[] = [];
    let error: unknown;
    try { for await (const page of walk(createClient(acme, { token, fetch: fake.fetch }), shape, '/items')) seen.push(page); } catch (caught) { error = caught; }
    return { urls: fake.calls.length, seen, error };
  };
  for (const at of [(page: number) => (page > 3 ? 1 : page) - 1, (page: number) => (page - 1) % 3]) {
    const walked = await walkOn(at);
    expect(walked.error).toMatchObject({ code: 'invalid_response', detail: 'page_repeated' });
    expect([walked.urls, walked.seen]).toEqual([4, [{ data: [1, 2] }, { data: [3, 4] }, { data: [5] }]]);
  }
  // One record repeated across two pages that differ as wholes is no repeat; a one-page list ends as before.
  const shared = await pageWalk(shape, [{ data: [1, 2] }, { data: [2, 3] }, { data: [] }]);
  expect([shared.urls.length, shared.error]).toEqual([3, undefined]);
  const single = await pageWalk(shape, [{ data: [1] }, { data: [] }]);
  expect([single.urls.length, single.pages, single.error]).toEqual([2, [{ data: [1] }, { data: [] }], undefined]);
});

test('page: the first page again with its keys in another order has other JSON text, so the walk goes on to the end', async () => {
  const walked = await pageWalk({ kind: 'page', send: { query: 'page' }, list: 'data' },
    [{ data: [{ id: 1, name: 'a' }] }, { data: [{ id: 2, name: 'b' }] }, { data: [{ name: 'a', id: 1 }] }, { data: [] }]);
  expect([walked.urls.length, walked.pages.length, walked.error]).toEqual([4, 4, undefined]);
});

test('page: a missing list path, or an answer that is not a list, is invalid_response, never an empty end', async () => {
  for (const [shape, answer] of [[{ kind: 'page', send: { query: 'page' }, list: 'result.items' }, { result: {} }],
    [{ kind: 'page', send: { query: 'page' } }, { items: [1] }], [{ kind: 'page', send: { query: 'page' }, list: 'items' }, { items: 'x' }]] as const) {
    const walked = await pageWalk(shape, [answer, answer]);
    expect(walked.urls).toEqual(['https://api.acme.test/items']);
    expect(walked.pages).toEqual([]);
    expect(walked.error).toMatchObject({ code: 'invalid_response', detail: 'missing_fields' });
  }
});

const pages = { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'totalPages' } } as const;
const entries = { kind: 'page', send: { query: 'page' }, list: 'data', total: { entries: 'total' } } as const;
test('page with total: stops at the page count without asking past it, where a page past the last answers the last again', async () => {
  const last = { data: [3], totalPages: 3 };
  const walked = await pageWalk(pages, [{ data: [1], totalPages: 3 }, { data: [2], totalPages: 3 }, last, last]);
  expect(walked.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?page=2', 'https://api.acme.test/items?page=3']);
  expect([walked.pages.length, walked.error]).toEqual([3, undefined]);
  const zero = await pageWalk({ ...pages, zeroBased: true }, [{ data: [1], totalPages: 3 }, { data: [2], totalPages: 3 }, last, last]);
  expect(zero.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?page=1', 'https://api.acme.test/items?page=2']);
});
test('page with total: stops once the entries read reach the total; 0 stops after the first page; each answer\'s own total counts', async () => {
  const counted = await pageWalk(entries, [{ data: [1, 2], total: 5 }, { data: [3, 4], total: 5 }, { data: [5], total: 5 }, { data: [5], total: 5 }]);
  expect([counted.urls.length, counted.error]).toEqual([3, undefined]);
  const none = await pageWalk(entries, [{ data: [], total: 0 }, { data: [], total: 0 }]);
  expect([none.urls.length, none.error]).toEqual([1, undefined]);
  const nothing = await pageWalk(pages, [{ data: [1], totalPages: 0 }, { data: [2], totalPages: 0 }]);
  expect([nothing.urls.length, nothing.error]).toEqual([1, undefined]);
  const dropped = await pageWalk(entries, [{ data: [1, 2], total: 5 }, { data: [3, 4], total: 3 }, { data: [5], total: 3 }]);
  expect([dropped.urls.length, dropped.error]).toEqual([2, undefined]);
});
test('page with total: a total that is missing or no non-negative safe integer is missing_fields, never an end, with no request more', async () => {
  for (const total of ['"3"', '-1', '1.5', String(2 ** 53), '1e400', 'null', 'true', undefined]) {
    const answer = `{"data":[1]${total === undefined ? '' : `,"total":${total}`}}`;
    const walked = await pageWalk(entries, [answer, answer]);
    expect(walked.error, total).toMatchObject({ code: 'invalid_response', detail: 'missing_fields' });
    expect([walked.urls.length, walked.pages]).toEqual([1, []]);
  }
  const later = await pageWalk(entries, [{ data: [1], total: 5 }, { data: [2] }, { data: [3], total: 5 }]);
  expect([later.urls.length, later.pages.length, later.error]).toEqual([2, 1, expect.objectContaining({ detail: 'missing_fields' })]);
});
test('page with total: a total larger than the pages hold ends on page_repeated, or on an empty page as missing_fields', async () => {
  const repeated = await pageWalk(entries, [{ data: [1], total: 99 }, { data: [2], total: 99 }, { data: [2], total: 99 }]);
  expect([repeated.urls.length, repeated.error]).toEqual([3, expect.objectContaining({ code: 'invalid_response', detail: 'page_repeated' })]);
  const short: unknown = expect.objectContaining({ code: 'invalid_response', detail: 'missing_fields' });
  const entriesShort = await pageWalk(entries, [{ data: [1, 2], total: 7 }, { data: [3, 4], total: 7 }, { data: [], total: 7 }, { data: [], total: 7 }]);
  expect([entriesShort.urls.length, entriesShort.pages.length, entriesShort.error]).toEqual([3, 2, short]);
  const pagesShort = await pageWalk(pages, [{ data: [1], totalPages: 4 }, { data: [2], totalPages: 4 }, { data: [], totalPages: 4 }, { data: [], totalPages: 4 }]);
  expect([pagesShort.urls.length, pagesShort.pages.length, pagesShort.error]).toEqual([3, 2, short]);
  for (const [shape, first] of [[entries, { data: [], total: 3 }], [pages, { data: [], totalPages: 2 }]] as const) {
    const empty = await pageWalk(shape, [first, first]);
    expect([empty.urls.length, empty.pages, empty.error]).toEqual([1, [], short]);
  }
  // An empty first page with a count of 0, or a last counted page that is empty, ends cleanly; so does any empty page
  // of a shape without `total`.
  for (const [shape, answers] of [[entries, [{ data: [], total: 0 }]], [pages, [{ data: [], totalPages: 0 }]], [pages, [{ data: [], totalPages: 1 }]],
    [pages, [{ data: [1], totalPages: 2 }, { data: [], totalPages: 2 }]], [{ kind: 'page', send: { query: 'page' }, list: 'data' }, [{ data: [1], total: 99 }, { data: [] }]]] as const) {
    const ended = await pageWalk(shape, [...answers, { data: [9] }]);
    expect([ended.urls.length, ended.error]).toEqual([answers.length, undefined]);
  }
});
test('page with total: a record the parser skips still counts toward the entries', async () => {
  const things = defineProvider({ id: 'things', name: 'Things', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' },
    paging: { page: entries }, operations: { 'things.list': { path: '/things', paging: 'page', records: 'data', result: { data: [{ id: 'string' }] } } } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ data: [{ id: 'a' }, { id: 7 }], total: 3 }),
    () => Response.json({ data: [{ id: 'c' }], total: 3 }), () => Response.json({ data: [{ id: 'c' }], total: 3 })) }]);
  const seen: unknown[] = [];
  for await (const thing of client(things, { token, fetch: fake.fetch }).things.list()) seen.push(thing);
  expect(seen).toEqual([{ id: 'a' }, { id: 'c' }]);
  expect(fake.calls).toHaveLength(2);
});

test('Smartsheet walks sheets.list to totalPages and rows.list to totalRowCount on its fake, which answers the last page past the last', async () => {
  const answer = (count: number, size: number, each: (at: number) => unknown) => ({ query }: FakeCall) => {
    const page = Math.min(Number(query.page ?? 1), Math.ceil(count / size));
    return Array.from({ length: Math.min(size, count - (page - 1) * size) }, (_, at) => each((page - 1) * size + at));
  };
  const sheets = answer(5, 2, id => ({ id }));
  const rows = answer(3, 2, id => ({ id }));
  const values = { apiHost: 'api.smartsheet.com' };
  const fake = fakeFetch(fakeProvider(smartsheet, { key: 'k', values, operations: {
    'sheets.list': call => ({ totalPages: 3, data: sheets(call) }), 'rows.list': call => ({ totalRowCount: 3, rows: rows(call) }) } }));
  const api = client(smartsheet, { token: 'k', fetch: fake.fetch, values });
  const read = async (items: AsyncIterable<{ id: number }>) => { const ids: number[] = []; for await (const item of items) ids.push(item.id); return ids; };
  expect(await read(api.sheets.list({ pageSize: 2 }))).toEqual([0, 1, 2, 3, 4]);
  expect(await read(api.rows.list({ sheetId: 9, pageSize: 2 }))).toEqual([0, 1, 2]);
  expect(fake.calls.map(call => new URL(call.url).search)).toEqual(['?pageSize=2', '?pageSize=2&page=2', '?pageSize=2&page=3',
    '?pageSize=2', '?pageSize=2&page=2']);
});

test('offset: the first request sends no offset, then the records counted so far; an empty list ends the walk', async () => {
  const walked = await pageWalk({ kind: 'offset', send: { query: 'offset' }, list: 'items' },
    [{ items: [1, 2, 3] }, { items: [4, 5] }, { items: [] }], { query: { limit: '3' } });
  expect(walked.urls).toEqual(['https://api.acme.test/items?limit=3', 'https://api.acme.test/items?limit=3&offset=3',
    'https://api.acme.test/items?limit=3&offset=5']);
  expect(walked.pages).toEqual([{ items: [1, 2, 3] }, { items: [4, 5] }, { items: [] }]);
  expect(walked.error).toBeUndefined();
});

test('offset: a body offset is a number beside the caller\'s own fields; a list at the top level walks', async () => {
  const records = Array.from({ length: 25 }, (_, at) => at);
  const body = await pageWalk({ kind: 'offset', send: { body: 'offset' }, list: 'data' }, [{ data: records }, { data: [] }],
    { method: 'POST', json: { limit: 25 } });
  expect(body.bodies).toEqual(['{"limit":25}', '{"limit":25,"offset":25}']);
  const top = await pageWalk({ kind: 'offset', send: { query: 'offset' } }, [[1, 2], [3], []]);
  expect(top.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?offset=2', 'https://api.acme.test/items?offset=3']);
});

test('offset: a falsy more ends the walk before an empty page; a repeat is page_repeated; a missing list is missing_fields', async () => {
  const more = await pageWalk({ kind: 'offset', send: { query: 'offset' }, list: 'data', more: 'more' },
    [{ data: [1], more: true }, { data: [2], more: false }, { data: [] }]);
  expect(more.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?offset=1']);
  expect(more.error).toBeUndefined();
  const repeated = await pageWalk({ kind: 'offset', send: { query: 'offset' }, list: 'data' }, [{ data: [1] }, { data: [1] }, { data: [] }]);
  expect(repeated.error).toMatchObject({ code: 'invalid_response', detail: 'page_repeated' });
  expect(repeated.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?offset=1']);
  expect(repeated.pages).toEqual([{ data: [1] }]);
  const missing = await pageWalk({ kind: 'offset', send: { query: 'offset' }, list: 'result.items' }, [{ result: {} }]);
  expect(missing.urls).toEqual(['https://api.acme.test/items']);
  expect(missing.error).toMatchObject({ code: 'invalid_response', detail: 'missing_fields' });
});

test('offset: a record the parser skips still counts, so the next offset never shifts', async () => {
  const things = defineProvider({ id: 'things', name: 'Things', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' },
    paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'data' } },
    operations: { 'things.list': { path: '/things', paging: 'offset', records: 'data', result: { data: [{ id: 'string' }] } } } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ data: [{ id: 'a' }, { id: 7 }, { id: 'c' }] }),
    () => Response.json({ data: [] })) }]);
  const seen: unknown[] = [];
  const skipped: unknown[] = [];
  for await (const thing of client(things, { token, fetch: fake.fetch }).things.list({}, { onSkipped: ids => skipped.push(ids) })) seen.push(thing);
  expect(seen).toEqual([{ id: 'a' }, { id: 'c' }]);
  expect(skipped).toHaveLength(1);
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.acme.test/things', 'https://api.acme.test/things?offset=3']);
});

const counted = { kind: 'offset', send: { query: 'offset' }, list: 'items', total: { entries: 'total_items' } } as const;
const missingFields: unknown = expect.objectContaining({ code: 'invalid_response', detail: 'missing_fields' });
test('offset with total: stops at the entries the answer counts, the offset growing by each list', async () => {
  const walked = await pageWalk(counted, [{ items: [1, 2], total_items: 5 }, { items: [3, 4], total_items: 5 }, { items: [5], total_items: 5 }, { items: [5], total_items: 5 }]);
  expect(walked.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?offset=2', 'https://api.acme.test/items?offset=4']);
  expect([walked.pages.length, walked.error]).toEqual([3, undefined]);
  const paged = await pageWalk({ kind: 'offset', send: { query: 'offset' }, list: 'items', total: { pages: 'totalPages' } },
    [{ items: [1], totalPages: 2 }, { items: [2], totalPages: 2 }, { items: [3], totalPages: 2 }]);
  expect([paged.urls.length, paged.error]).toEqual([2, undefined]);
});
test('with total, a list missing or null on the page that reaches the count ends the walk; before it, it is missing_fields', async () => {
  for (const last of [{ total_items: 2 }, { items: null, total_items: 2 }]) {
    // A record removed between pages: the count drops to what was read, on a page with no list.
    const ended = await pageWalk(counted, [{ items: [1, 2], total_items: 3 }, last, { items: [9], total_items: 2 }]);
    expect([ended.urls.length, ended.pages.length, ended.error]).toEqual([2, 2, undefined]);
    const past = await pageWalk(counted, [{ items: [1, 2], total_items: 4 }, { items: [3, 4], total_items: 4 }, last]);
    expect([past.urls.length, past.error]).toEqual([2, undefined]);
    const empty = await pageWalk(counted, [{ ...last, total_items: 0 }, { items: [9], total_items: 0 }]);
    expect([empty.urls.length, empty.pages.length, empty.error]).toEqual([1, 1, undefined]);
    const early = await pageWalk(counted, [{ items: [1], total_items: 3 }, { ...last, total_items: 3 }, { items: [9], total_items: 3 }]);
    expect([early.urls.length, early.pages.length, early.error]).toEqual([2, 1, missingFields]);
  }
  for (const answer of [{ items: 'x', total_items: 0 }, { items: {}, total_items: 0 }, {}, { items: null }]) {
    const malformed = await pageWalk(counted, [answer, answer]);
    expect([malformed.urls.length, malformed.pages, malformed.error]).toEqual([1, [], missingFields]);
  }
});
test('with a count of pages, the page that reaches it may leave its list out; a page before it may not', async () => {
  for (const kind of ['page', 'offset'] as const) for (const last of [{ totalPages: 2 }, { items: null, totalPages: 2 }]) {
    const pages = { kind, send: { query: kind }, list: 'items', total: { pages: 'totalPages' } } as const;
    const ended = await pageWalk(pages, [{ items: [1], totalPages: 2 }, last, { items: [9], totalPages: 2 }]);
    expect([ended.urls.length, ended.pages.length, ended.error]).toEqual([2, 2, undefined]);
    const early = await pageWalk(pages, [last, { items: [9], totalPages: 2 }]);
    expect([early.urls.length, early.pages, early.error]).toEqual([1, [], missingFields]);
  }
});
// What an app compiled without exactOptionalPropertyTypes, or written in JavaScript, may declare.
test('a first key that holds undefined sends nothing first, as the key left out', async () => {
  const firstUnset = { kind: 'offset', send: { query: 'offset' }, list: 'items', first: undefined } as unknown as Paging;
  const sent = await pageWalk(firstUnset, [{ items: [1] }, { items: [2] }, { items: [] }]);
  expect([sent.urls, sent.error]).toEqual([['https://api.acme.test/items', 'https://api.acme.test/items?offset=1', 'https://api.acme.test/items?offset=2'], undefined]);
});
test('a total key that holds undefined reads a missing or null list as malformed, as the key left out', async () => {
  const totalUnset = { kind: 'offset', send: { query: 'offset' }, list: 'items', total: undefined } as unknown as Paging;
  for (const gone of [{}, { items: null }]) {
    const walked = await pageWalk(totalUnset, [{ items: [1] }, gone]);
    expect([walked.urls.length, walked.pages.length, walked.error]).toEqual([2, 1, missingFields]);
  }
});
test('without total, a missing or null list is still missing_fields on page and offset', async () => {
  for (const kind of ['page', 'offset'] as const) {
    for (const answer of [{ total_items: 0 }, { items: null, total_items: 0 }]) {
      const walked = await pageWalk({ kind, send: { query: kind }, list: 'items' }, [answer, answer]);
      expect([walked.urls.length, walked.error]).toEqual([1, missingFields]);
    }
  }
});
test('offset with total: a count that is no non-negative safe integer is missing_fields; a repeat is page_repeated', async () => {
  for (const total of ['"3"', '-1', '1.5', String(2 ** 53), '1e400', 'null', 'true', undefined]) {
    const answer = `{"items":[1]${total === undefined ? '' : `,"total_items":${total}`}}`;
    const walked = await pageWalk(counted, [answer, answer]);
    expect([walked.urls.length, walked.pages, walked.error], total).toEqual([1, [], missingFields]);
  }
  const repeated = await pageWalk(counted, [{ items: [1], total_items: 9 }, { items: [1], total_items: 9 }]);
  expect([repeated.urls.length, repeated.error]).toEqual([2, expect.objectContaining({ code: 'invalid_response', detail: 'page_repeated' })]);
});
test('a paged operation whose last page leaves its list out yields nothing for that page and throws nothing', async () => {
  const members = defineProvider({ id: 'members', name: 'Members', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' },
    paging: { members: { kind: 'offset', send: { query: 'offset' }, list: 'members', total: { entries: 'total_items' } } },
    operations: { 'members.list': { path: '/members', paging: 'members', records: 'members', result: { 'members?': [{ id: 'string' }], 'total_items?': 'integer' } } } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ members: [{ id: 'a' }], total_items: 1 }),
    () => Response.json({ total_items: 1 })) }]);
  const seen: unknown[] = [];
  for await (const member of client(members, { token, fetch: fake.fetch }).members.list()) seen.push(member);
  expect([seen, fake.calls.length]).toEqual([[{ id: 'a' }], 1]);
  const empty = fakeFetch([{ url: /https:/, respond: () => Response.json({ members: null, total_items: 0 }) }]);
  for await (const member of client(members, { token, fetch: empty.fetch }).members.list()) seen.push(member);
  expect([seen.length, empty.calls.length]).toEqual([1, 1]);
});

test('page with first sends 1, then 2, 3; a provider that ignores it is page_repeated on the second page', async () => {
  const walked = await pageWalk({ kind: 'page', send: { query: 'page' }, list: 'data', first: 1 }, [{ data: [1] }, { data: [2] }, { data: [] }]);
  expect(walked.urls).toEqual(['https://api.acme.test/items?page=1', 'https://api.acme.test/items?page=2', 'https://api.acme.test/items?page=3']);
  const ignored = await pageWalk({ kind: 'page', send: { query: 'page' }, list: 'data', first: 1 }, [{ data: [1] }, { data: [1] }]);
  expect([ignored.urls.length, ignored.pages.length, ignored.error]).toEqual([2, 1, expect.objectContaining({ detail: 'page_repeated' })]);
});
test('offset with first sends it, then it plus the entries read, a skipped record counted; a body value is a number', async () => {
  const zero = await pageWalk({ kind: 'offset', send: { query: 'offset' }, list: 'data', first: 0 }, [{ data: [1, 2] }, { data: [3] }, { data: [] }]);
  expect(zero.urls).toEqual(['https://api.acme.test/items?offset=0', 'https://api.acme.test/items?offset=2', 'https://api.acme.test/items?offset=3']);
  const one = await pageWalk({ kind: 'offset', send: { body: 'start' }, list: 'data', first: 1 }, [{ data: [1, 2] }, { data: [3] }, { data: [] }],
    { method: 'POST', json: { size: 2 } });
  expect(one.bodies).toEqual(['{"size":2,"start":1}', '{"size":2,"start":3}', '{"size":2,"start":4}']);
  const counted = await pageWalk({ kind: 'offset', send: { query: 'offset' }, list: 'data', first: 0, total: { entries: 'total' } }, [{ data: [1, 2], total: 2 }, { data: [9], total: 2 }]);
  expect([counted.urls, counted.error]).toEqual([['https://api.acme.test/items?offset=0'], undefined]);
});
test("a raw walk with first sends it over the caller's own value of that name", async () => {
  const walked = await pageWalk({ kind: 'offset', send: { query: 'offset' }, list: 'data', first: 0 }, [{ data: [1] }, { data: [] }], { query: { offset: '7' } });
  expect(walked.urls).toEqual(['https://api.acme.test/items?offset=0', 'https://api.acme.test/items?offset=1']);
});

const render = { kind: 'last', next: 'cursor', send: { query: 'cursor' } } as const;
test('last: the first request sends no cursor, then the last record\'s; an empty list ends the walk', async () => {
  const walked = await pageWalk(render, [[{ deploy: { id: 'd1' }, cursor: 'c1' }, { deploy: { id: 'd2' }, cursor: 'c2' }],
    [{ deploy: { id: 'd3' }, cursor: 'c3' }], []], { query: { limit: '2' } });
  expect(walked.urls).toEqual(['https://api.acme.test/items?limit=2', 'https://api.acme.test/items?limit=2&cursor=c2',
    'https://api.acme.test/items?limit=2&cursor=c3']);
  expect(walked.pages).toHaveLength(3);
  expect(walked.error).toBeUndefined();
});

// What a spread config, or JavaScript, may hand the engine: a `total` on a shape that reads none.
test('last: a stray total reads a missing list as malformed, as the key left out', async () => {
  for (const total of [{ entries: 'n' }, undefined]) {
    const stray = { kind: 'last', next: 'id', send: { query: 'after' }, list: 'data', total } as unknown as Paging;
    const walked = await pageWalk(stray, [{ data: [{ id: 'a' }], n: 1 }, { n: 1 }]);
    expect([walked.urls.length, walked.pages.length, walked.error]).toEqual([2, 1, expect.objectContaining({ detail: 'missing_fields' })]);
  }
});

test('last: a stray first sends nothing first, as the key left out', async () => {
  const stray = { kind: 'last', next: 'id', send: { query: 'after' }, list: 'data', first: 1 } as unknown as Paging;
  const walked = await pageWalk(stray, [{ data: [{ id: 'a' }] }, { data: [] }]);
  expect([walked.urls, walked.error]).toEqual([['https://api.acme.test/items', 'https://api.acme.test/items?after=a'], undefined]);
});
test('page: a first beside zeroBased is the zeroBased walk, as the first left out', async () => {
  const both = { kind: 'page', send: { query: 'page' }, list: 'items', zeroBased: true, first: 1 } as unknown as Paging;
  const walked = await pageWalk(both, [{ items: [1] }, { items: [2] }, { items: [] }]);
  expect([walked.urls, walked.error]).toEqual([['https://api.acme.test/items', 'https://api.acme.test/items?page=1', 'https://api.acme.test/items?page=2'], undefined]);
});

test('last: a falsy more ends the walk; a truthy more with no value is cursor_missing; without more a record with no value ends it', async () => {
  const more = { kind: 'last', next: 'id', send: { query: 'after' }, list: 'data', more: 'has_more' } as const;
  const ended = await pageWalk(more, [{ data: [{ id: 'a' }], has_more: true }, { data: [{ id: 'b' }], has_more: false }, { data: [] }]);
  expect([ended.urls, ended.error]).toEqual([['https://api.acme.test/items', 'https://api.acme.test/items?after=a'], undefined]);
  const missing = await pageWalk(more, [{ data: [{ id: 'a' }, {}], has_more: true }]);
  expect(missing.error).toMatchObject({ code: 'invalid_response', detail: 'cursor_missing' });
  const bare = await pageWalk(render, [[{ cursor: 'c1' }, { deploy: {} }], [{ cursor: 'c9' }]]);
  expect([bare.urls, bare.error]).toEqual([['https://api.acme.test/items'], undefined]);
});

test('last: a value that comes back is cursor_repeated; a page equal to the one before is page_repeated; a missing list is missing_fields', async () => {
  const again = await pageWalk(render, [[{ cursor: 'c1' }], [{ id: 2, cursor: 'c1' }], []]);
  expect(again.error).toMatchObject({ code: 'invalid_response', detail: 'cursor_repeated' });
  expect(again.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?cursor=c1']);
  const repeated = await pageWalk(render, [[{ cursor: 'c1' }], [{ cursor: 'c1' }], []]);
  expect(repeated.error).toMatchObject({ code: 'invalid_response', detail: 'page_repeated' });
  expect(repeated.pages).toHaveLength(1);
  const missing = await pageWalk({ ...render, list: 'data' }, [{ items: [{ cursor: 'c1' }] }]);
  expect([missing.urls.length, missing.error]).toEqual([1, expect.objectContaining({ code: 'invalid_response', detail: 'missing_fields' })]);
});

test('last: a body value goes in the body; a record the parser skips still gives the cursor', async () => {
  const body = await pageWalk({ kind: 'last', next: 'id', send: { body: 'starting_after' } }, [[{ id: 'r1' }], []], { method: 'POST', json: { q: 'x' } });
  expect(body.bodies).toEqual(['{"q":"x"}', '{"q":"x","starting_after":"r1"}']);
  const things = defineProvider({ id: 'things', name: 'Things', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' },
    paging: { last: render }, operations: { 'things.list': { path: '/things', paging: 'last', result: [{ id: 'string', cursor: 'string' }] } } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json([{ id: 'a', cursor: 'c1' }, { id: 7, cursor: 'c2' }]),
    () => Response.json([])) }]);
  const seen: unknown[] = [];
  for await (const thing of client(things, { token, fetch: fake.fetch }).things.list()) seen.push(thing);
  expect(seen).toEqual([{ id: 'a', cursor: 'c1' }]);
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.acme.test/things', 'https://api.acme.test/things?cursor=c2']);
});

test('a cursor that is a positive whole number is sent as its digits; 0, any other number, or false ends the walk', async () => {
  const numeric = { kind: 'cursor', next: 'pagination.next', send: { query: 'until' } } as const;
  expect(nextCursor(numeric, { pagination: { next: 42 } })).toBe('42');
  expect(nextCursor({ ...numeric, more: 'more' }, { more: true, pagination: { next: 42 } })).toBe('42');
  for (const next of [0, -1, 1.5, false, Number.MAX_SAFE_INTEGER + 1]) expect(nextCursor(numeric, { pagination: { next } })).toBeNull();
  const walked = await pageWalk(numeric, [{ pagination: { next: 1700000000000 } }, { pagination: { next: null } }]);
  expect(walked.urls).toEqual(['https://api.acme.test/items', 'https://api.acme.test/items?until=1700000000000']);
  const last = await pageWalk({ kind: 'last', next: 'id', send: { query: 'after' } }, [[{ id: 42 }], [{ id: -1 }]]);
  expect([last.urls, last.error]).toEqual([['https://api.acme.test/items', 'https://api.acme.test/items?after=42'], undefined]);
});

test('ClickUp tasks.list, through client() and raw paginate: { tasks: [] } ends cleanly, {} fails loudly', async () => {
  const run = async (last: unknown, read: (api: Client<typeof clickup>) => AsyncGenerator) => {
    const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ tasks: [{ id: 't1' }] }), () => Response.json(last)) }]);
    const seen: unknown[] = [];
    try { for await (const item of read(client(clickup, { token, fetch: fake.fetch }))) seen.push(item); } catch (error) { return { seen, error }; }
    return { seen, error: undefined };
  };
  for (const read of [(api: Client<typeof clickup>) => api.tasks.list({ list_id: 5 }),
    (api: Client<typeof clickup>) => api.paginate('page', '/list/5/task')]) {
    expect((await run({ tasks: [] }, read)).error).toBeUndefined();
    const broken = await run({}, read);
    expect(broken.seen).toHaveLength(1);
    expect(broken.error).toMatchObject({ code: 'invalid_response' });
  }
});

/** Linear's `issues.list` walked on a stub: each request's JSON body, every issue's id, and the error it ends on. */
async function linearIssues(...answers: readonly unknown[]) {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(...answers.map(answer => () => Response.json(answer))) }]);
  const ids: string[] = [];
  let error: unknown;
  try { for await (const item of client(linear, { token: 'k', fetch: fake.fetch }).issues.list({ teamId: 't1', first: 2 })) ids.push(item.id); } catch (caught) { error = caught; }
  return { bodies: fake.calls.map(call => JSON.parse(call.body) as { query: string; variables: unknown }), ids, error };
}
const linearIssue = (id: string) => ({ id, title: 'T', url: 'https://linear.app/x', state: { id: 's', name: 'Todo' }, team: { id: 't1' },
  createdAt: '2026-01-01', updatedAt: '2026-01-01' });
const issuesPage = (ids: readonly string[], hasNextPage: boolean, endCursor?: unknown) =>
  ({ data: { issues: { nodes: ids.map(linearIssue), pageInfo: { hasNextPage, endCursor } } } });

test("variables: Linear's issues.list sends no after first, then the end cursor in its variables, the query unchanged", async () => {
  const walked = await linearIssues(issuesPage(['a', 'b'], true, 'c2'), issuesPage(['c'], false, 'c3'));
  expect(walked.error).toBeUndefined();
  expect(walked.ids).toEqual(['a', 'b', 'c']);
  expect(walked.bodies.map(body => body.variables)).toEqual([{ teamId: 't1', first: 2 }, { teamId: 't1', first: 2, after: 'c2' }]);
  expect(walked.bodies[1]?.query).toBe(walked.bodies[0]?.query);
});

test('variables: a blank or object end cursor with hasNextPage is cursor_missing; one that comes back is cursor_repeated', async () => {
  for (const endCursor of ['', null, { id: 'c2' }]) {
    const walked = await linearIssues(issuesPage(['a'], true, endCursor));
    expect([walked.bodies.length, walked.error]).toEqual([1, expect.objectContaining({ code: 'invalid_response', detail: 'cursor_missing' })]);
  }
  const again = await linearIssues(issuesPage(['a'], true, 'c2'), issuesPage(['b'], true, 'c2'));
  expect([again.bodies.length, again.error]).toEqual([2, expect.objectContaining({ code: 'invalid_response', detail: 'cursor_repeated' })]);
});

test("variables: a 2xx with errors fails through the entry's errors.failed before any cursor is read", async () => {
  const walked = await linearIssues({ errors: [{ message: 'x', extensions: { code: 'RATELIMITED' } }], ...issuesPage(['a'], true, 'c2') });
  expect([walked.bodies.length, walked.ids, walked.error]).toEqual([1, [], expect.objectContaining({ code: 'request_failed', detail: 'RATELIMITED' })]);
});

test('variables: a page number is sent as a number beside the caller\'s variables', async () => {
  const boards = defineProvider({ id: 'boards', name: 'Boards', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test/graphql' },
    paging: { page: { kind: 'page', send: { variables: 'page' }, list: 'data.boards' } },
    operations: { 'boards.list': { kind: 'read', graphql: 'query Boards($limit: Int, $page: Int) { boards(limit: $limit, page: $page) { id } }',
      params: { limit: { in: 'variables', type: 'integer' } }, paging: 'page', records: 'data.boards', result: { data: { boards: [{ id: 'string' }] } } } } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ data: { boards: [{ id: 'a' }] } }), () => Response.json({ data: { boards: [] } })) }]);
  for await (const board of client(boards, { token, fetch: fake.fetch }).boards.list({ limit: 5 })) expect(board).toEqual({ id: 'a' });
  expect(fake.calls.map(call => (JSON.parse(call.body) as { variables: unknown }).variables)).toEqual([{ limit: 5 }, { limit: 5, page: 2 }]);
});

test('variables: a raw paginate writes into the body\'s variables, made when missing; a body or variables that is no object is request_failed, nothing sent', async () => {
  const shape = { kind: 'cursor', next: 'next', send: { variables: 'after' } } as const;
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ next: 'c2' }), () => Response.json({})) }]);
  for await (const page of walk(createClient(acme, { token, fetch: fake.fetch }), shape, '', { method: 'POST', json: { query: 'q' } })) expect(page).toBeTypeOf('object');
  expect(fake.calls.map(call => call.body)).toEqual(['{"query":"q"}', '{"query":"q","variables":{"after":"c2"}}']);
  for (const json of ['query { a }', { query: 'q', variables: 'x' }, { query: 'q', variables: ['x'] }, ['q']]) {
    const none = fakeFetch([{ url: /https:/, respond: () => Response.json({ next: 'c2' }) }]);
    await expect(walk(createClient(acme, { token, fetch: none.fetch }), shape, '', { method: 'POST', json }).next())
      .rejects.toMatchObject({ code: 'request_failed' });
    expect(none.calls).toEqual([]);
  }
});

test("body path: Fellow's recordings.list sends no cursor first, then pagination.cursor beside the caller's page_size; a null cursor ends", async () => {
  const answer = (id: string, cursor: string | null) => Response.json({ recordings: { page_info: { cursor, page_size: 1 }, data: [{ id }] } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => answer('a', 'c2'), () => answer('b', null)) }]);
  const ids: string[] = [];
  for await (const recording of client(fellow, { token: 'k', fetch: fake.fetch, values: { subdomain: 'acme' } })
    .recordings.list({ pagination: { page_size: 20 } })) ids.push(recording.id);
  expect(ids).toEqual(['a', 'b']);
  expect(fake.calls.map(call => call.body)).toEqual(['{"pagination":{"page_size":20}}', '{"pagination":{"page_size":20,"cursor":"c2"}}']);
});

test("body path: the walk copies each object on the way, so the caller's are never changed; a page number there is a number", async () => {
  const pagination = { page_size: 20 };
  const json = { q: 'x', pagination };
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ next: 'c2' }), () => Response.json({})) }]);
  for await (const page of walk(createClient(acme, { token, fetch: fake.fetch }), { kind: 'cursor', next: 'next', send: { body: 'pagination.cursor' } },
    '/x', { method: 'POST', json })) expect(page).toBeTypeOf('object');
  expect(json).toEqual({ q: 'x', pagination: { page_size: 20 } });
  expect(json.pagination).toBe(pagination);
  const teamleader = await pageWalk({ kind: 'page', send: { body: 'page.number' }, list: 'data' }, [{ data: [1] }, { data: [] }],
    { method: 'POST', json: { page: { size: 50 } } });
  expect(teamleader.bodies).toEqual(['{"page":{"size":50}}', '{"page":{"size":50,"number":2}}']);
  const made = await pageWalk({ kind: 'page', send: { body: 'page.number' }, list: 'data' }, [{ data: [1] }, { data: [] }], { method: 'POST' });
  expect(made.bodies).toEqual(['', '{"page":{"number":2}}']);
});

test('hostile: a body path never writes to a prototype, and a value on the way that is no object is request_failed, nothing sent', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ next: 'c2' }), () => Response.json({})) }]);
  for await (const page of walk(createClient(acme, { token, fetch: fake.fetch }), { kind: 'cursor', next: 'next', send: { body: '__proto__.polluted' } },
    '/x', { method: 'POST', json: {} })) expect(page).toBeTypeOf('object');
  expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  for (const json of [{ pagination: 'x' }, { pagination: ['x'] }, { pagination: 5 }]) {
    const none = fakeFetch([{ url: /https:/, respond: () => Response.json({ next: 'c2' }) }]);
    await expect(walk(createClient(acme, { token, fetch: none.fetch }), { kind: 'cursor', next: 'next', send: { body: 'pagination.cursor' } },
      '/x', { method: 'POST', json }).next()).rejects.toMatchObject({ code: 'request_failed' });
    expect(none.calls).toEqual([]);
  }
});

/** An operation on `shape` with a first-page `filters` and an every-page `max` in `place`, walked through `client()` with
 * `args`: each request's URL and body, what was yielded, and the error it ends on. */
async function firstPageWalk(shape: Paging, place: 'query' | 'body', args: Record<string, unknown>, answers: readonly unknown[]) {
  const entry = defineProvider({ id: 'firsts', name: 'Firsts', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' }, paging: { list: shape },
    operations: { 'items.list': { method: place === 'body' ? 'POST' : 'GET', kind: 'read', path: '/items', paging: 'list',
      ...('list' in shape ? { records: shape.list } : {}), params: { filters: { in: place, type: 'unknown', firstPage: true }, max: { in: place, type: 'integer' } } } } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(...answers.map(answer => () => Response.json(answer))) }]);
  const seen: unknown[] = [];
  let error: unknown;
  try { for await (const item of client(entry, { token, fetch: fake.fetch }).items.list(args)) seen.push(item); } catch (caught) { error = caught; }
  return { urls: fake.calls.map(call => call.url), bodies: fake.calls.map(call => call.body), seen, error };
}

test('firstPage: a query parameter goes on the first request only; every later one carries the next value and the rest', async () => {
  const cursorShape = { kind: 'cursor', next: 'next', send: { query: 'page' } } as const;
  const walked = await firstPageWalk(cursorShape, 'query', { filters: 'x:eq:1', max: 5 }, [{ next: 'P2' }, { next: 'P3' }, { next: null }]);
  expect(walked.urls).toEqual(['https://api.acme.test/items?filters=x%3Aeq%3A1&max=5', 'https://api.acme.test/items?max=5&page=P2',
    'https://api.acme.test/items?max=5&page=P3']);
  // Not given, nothing changes.
  const plain = await firstPageWalk(cursorShape, 'query', { max: 5 }, [{ next: 'P2' }, { next: null }]);
  expect(plain.urls).toEqual(['https://api.acme.test/items?max=5', 'https://api.acme.test/items?max=5&page=P2']);
});

test('firstPage: a body parameter goes on the first request only; a body whose only parameter is first-page is the next value alone after', async () => {
  const bodyCursor = { kind: 'cursor', next: 'next', send: { body: 'cursor' } } as const;
  const walked = await firstPageWalk(bodyCursor, 'body', { filters: { after: '2026-01-01' }, max: 5 }, [{ next: 'C2' }, { next: null }]);
  expect(walked.bodies).toEqual(['{"filters":{"after":"2026-01-01"},"max":5}', '{"max":5,"cursor":"C2"}']);
  const entry = defineProvider({ id: 'firsts', name: 'Firsts', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' }, paging: { list: bodyCursor },
    operations: { 'items.list': { method: 'POST', kind: 'read', path: '/items', paging: 'list',
      params: { filter: { in: 'body', type: 'unknown', firstPage: true } } } } });
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ next: 'C2' }), () => Response.json({})) }]);
  for await (const page of client(entry, { token, fetch: fake.fetch }).items.list({ filter: { a: 1 } })) expect(page).toBeTypeOf('object');
  expect(fake.calls.map(call => call.body)).toEqual(['{"filter":{"a":1}}', '{"cursor":"C2"}']);
});

test('firstPage: on page, offset and last as on cursor; with `first`, the first request carries both', async () => {
  for (const [shape, answers, second] of [
    [{ kind: 'page', send: { query: 'page' }, list: 'data' }, [{ data: [1] }, { data: [] }], 'https://api.acme.test/items?max=5&page=2'],
    [{ kind: 'offset', send: { query: 'offset' }, list: 'data' }, [{ data: [1] }, { data: [] }], 'https://api.acme.test/items?max=5&offset=1'],
    [{ kind: 'last', next: 'id', send: { query: 'after' } }, [[{ id: 'a' }], []], 'https://api.acme.test/items?max=5&after=a'],
  ] as const) {
    const walked = await firstPageWalk(shape, 'query', { filters: 'f', max: 5 }, answers);
    expect(walked.urls, shape.kind).toEqual(['https://api.acme.test/items?filters=f&max=5', second]);
  }
  const first = await firstPageWalk({ kind: 'page', send: { query: 'page' }, list: 'data', first: 1 }, 'query', { filters: 'f', max: 5 }, [{ data: [1] }, { data: [] }]);
  expect(first.urls).toEqual(['https://api.acme.test/items?filters=f&max=5&page=1', 'https://api.acme.test/items?max=5&page=2']);
});

test('firstPage: an empty 204 on the first page is the whole walk; a raw paginate sends what it is given on every page', async () => {
  const entry = defineProvider({ id: 'firsts', name: 'Firsts', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' },
    paging: { list: { kind: 'cursor', next: 'next', send: { query: 'page' } } },
    operations: { 'items.list': { path: '/items', paging: 'list', noContent: 'null', result: { 'items?': ['string'] }, records: 'items',
      params: { filters: { in: 'query', type: 'string', firstPage: true } } } } });
  const fake = fakeFetch([{ url: /https:/, respond: () => new Response(null, { status: 204 }) }]);
  const seen: unknown[] = [];
  for await (const item of client(entry, { token, fetch: fake.fetch }).items.list({ filters: 'f' })) seen.push(item);
  expect([seen, fake.calls.map(call => call.url)]).toEqual([[], ['https://api.acme.test/items?filters=f']]);
  const raw = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ next: 'P2' }), () => Response.json({})) }]);
  for await (const page of client(entry, { token, fetch: raw.fetch }).paginate('list', '/items', { query: { filters: 'f' } })) expect(page).toBeTypeOf('object');
  expect(raw.calls.map(call => call.url)).toEqual(['https://api.acme.test/items?filters=f', 'https://api.acme.test/items?filters=f&page=P2']);
});

test('firstPage: refused when built where no later page can leave it out, and beside a body cursor written inside it', () => {
  const entry = (op: object, shape: object = { kind: 'cursor', next: 'next', send: { query: 'page' } }) => ({ id: 'firsts', name: 'Firsts',
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' }, paging: { list: shape },
    operations: { 'items.list': { method: 'POST', kind: 'read', path: '/items/{id}', ...op } } }) as unknown as Parameters<typeof client>[0];
  const first = (place: string) => ({ params: { id: { in: 'path', type: 'string' }, f: { in: place, type: 'string', firstPage: true } } });
  for (const op of [first('query'), { paging: 'list', ...first('header') }, { paging: 'list', ...first('form') },
    { paging: 'list', params: { id: { in: 'path', type: 'string', firstPage: true } } }]) {
    expect(() => client(entry(op), { token })).toThrow(new TypeError(`param_first_unplaced: items.list ${'f' in op.params ? 'f' : 'id'}`));
  }
  for (const shape of [{ kind: 'linkHeader' }, { kind: 'nextUrl', next: 'next' }]) {
    expect(() => client(entry({ paging: 'list', ...first('query') }, shape), { token })).toThrow(new TypeError('param_first_unplaced: items.list f'));
  }
  const graphql = { id: 'firsts', name: 'Firsts', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' },
    paging: { list: { kind: 'cursor', next: 'next', send: { variables: 'after' } } },
    operations: { 'items.list': { graphql: 'query { items { id } }', paging: 'list', params: { f: { in: 'variables', type: 'string', firstPage: true } } } } };
  expect(() => client(graphql as unknown as Parameters<typeof client>[0], { token })).toThrow(new TypeError('param_first_unplaced: items.list f'));
  // The walk writes its cursor inside `filter`: dropping `filter` would drop the cursor's holder.
  expect(() => client(entry({ path: '/items', paging: 'list', params: { filter: { in: 'body', type: { 'after?': 'string' }, firstPage: true } } },
    { kind: 'cursor', next: 'next', send: { body: 'filter.cursor' } }), { token })).toThrow(new TypeError('param_paged: items.list filter'));
  expect(() => client(entry({ path: '/items', paging: 'list', params: { f: { in: 'query', type: 'string', firstPage: true } } }), { token })).not.toThrow();
});

test('a next value that is an object, a list or `true` is invalid_response, the page refused whole and nothing more asked; every end marker still ends', async () => {
  const shape = { kind: 'cursor', next: 'next', send: { query: 'cursor' } } as const;
  const walked = async (next: unknown) => {
    const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ items: ['a'], ...(next === undefined ? {} : { next }) }), () => Response.json({ items: ['b'] })) }]);
    const seen: unknown[] = [];
    let error: unknown;
    try { for await (const page of walk(createClient(acme, { token, fetch: fake.fetch }), shape, '/items')) seen.push(page); } catch (caught) { error = caught; }
    return { urls: fake.calls.map(call => call.url), seen, error };
  };
  for (const next of [{}, [], true, { id: 'c2' }, ['c2']]) {
    expect(await walked(next), JSON.stringify(next)).toEqual({ urls: ['https://api.acme.test/items'], seen: [], error: new ProviderHttpError('invalid_response', null) });
  }
  for (const next of [false, 0, -1, 1.5, 2 ** 53 + 1, '', null, undefined]) {
    expect(await walked(next), String(next)).toEqual({ urls: ['https://api.acme.test/items'], seen: [{ items: ['a'], ...(next === undefined ? {} : { next }) }], error: undefined });
  }
  for (const [next, sent] of [['0', '0'], ['x', 'x'], [7, '7']] as const) {
    expect((await walked(next)).urls).toEqual(['https://api.acme.test/items', `https://api.acme.test/items?cursor=${sent}`]);
  }
});

test('with `more`, the order stays: a falsy one ends the walk first, a truthy one with an object is cursor_missing; `last` refuses an object; XML text is unchanged', () => {
  const flagged = { kind: 'cursor', next: 'next', more: 'more', send: { query: 'cursor' } } as const;
  expect(() => nextCursor(flagged, { more: true, next: {} })).toThrow(expect.objectContaining({ code: 'invalid_response', detail: 'cursor_missing' }));
  expect(nextCursor(flagged, { more: false, next: {} })).toBeNull();
  const last = { kind: 'last', next: 'c', send: { query: 'after' } } as const;
  expect(() => nextCursor(last, [{ c: 'a' }, { c: {} }], { c: {} })).toThrow(new ProviderHttpError('invalid_response', null));
  expect(nextCursor(last, [{ id: 'a' }], { id: 'a' })).toBeNull();
  expect(nextCursor({ kind: 'cursor', next: 'Result.Next', send: { query: 'n' } }, { Result: { Next: 'tok' } })).toBe('tok');
});

const resumeBase = 'https://api.acme.test/v1';
const asked = (url: URL, name: string) => url.searchParams.get(name);
/** Each shape's provider: three pages of one record, then the end, the page a request asks for read where the shape
 * sends it; `past`, a stored next value whose page is empty and names none. */
const RESUMED: readonly { name: string; shape: Paging; respond: (url: URL) => Response; past: Checkpoint }[] = [
  { name: 'cursor', shape: { kind: 'cursor', next: 'next', send: { query: 'cursor' } }, past: { page: 'c4' }, respond: url => {
    const n = Number(asked(url, 'cursor')?.slice(1) ?? 1);
    return Response.json({ data: n <= 3 ? [n] : [], next: n < 3 ? `c${String(n + 1)}` : '' });
  } },
  { name: 'page with total entries', shape: { kind: 'page', send: { query: 'page' }, list: 'data', total: { entries: 'total' } },
    past: { page: '4', read: 3 }, respond: url => {
      const n = Number(asked(url, 'page') ?? 1);
      return Response.json({ data: n <= 3 ? [n] : [], total: 3 });
    } },
  { name: 'page, zero-based, with total pages', shape: { kind: 'page', send: { query: 'page' }, list: 'data', zeroBased: true, total: { pages: 'pages' } },
    past: { page: '3', read: 3 }, respond: url => {
      const n = Number(asked(url, 'page') ?? 0) + 1;
      return Response.json({ data: n <= 3 ? [n] : [], pages: 3 });
    } },
  { name: 'offset with total pages', shape: { kind: 'offset', send: { query: 'offset' }, list: 'data', total: { pages: 'pages' } },
    past: { page: '3', read: 3 }, respond: url => {
      const n = Number(asked(url, 'offset') ?? 0) + 1;
      return Response.json({ data: n <= 3 ? [n] : [], pages: 3 });
    } },
  { name: 'offset', shape: { kind: 'offset', send: { query: 'offset' }, list: 'data' }, past: { page: '3' }, respond: url => {
    const n = Number(asked(url, 'offset') ?? 0) + 1;
    return Response.json({ data: n <= 3 ? [n] : [] });
  } },
  { name: 'last', shape: { kind: 'last', next: 'id', send: { query: 'after' }, list: 'data' }, past: { page: '3' }, respond: url => {
    const n = Number(asked(url, 'after') ?? 0) + 1;
    return Response.json({ data: n <= 3 ? [{ id: String(n) }] : [] });
  } },
  { name: 'linkHeader', shape: { kind: 'linkHeader' }, past: { page: `${resumeBase}/items?page=4` }, respond: url => {
    const n = Number(asked(url, 'page') ?? 1);
    return Response.json(n <= 3 ? [n] : [], n < 3 ? { headers: { link: `<${resumeBase}/items?page=${String(n + 1)}>; rel="next"` } } : {});
  } },
  { name: 'nextUrl', shape: { kind: 'nextUrl', next: 'next', pathPrefix: '/items' }, past: { page: `${resumeBase}/items?page=4` }, respond: url => {
    const n = Number(asked(url, 'page') ?? 1);
    return Response.json({ data: n <= 3 ? [n] : [], next: n < 3 ? `${resumeBase}/items?page=${String(n + 1)}` : null });
  } },
];

/** A walk's pages (each its answers and the value that resumes after it) and the requests it sent, stopped after `stop`
 * pages, or the error it ended on. A shape that writes its next value gets a first-page parameter, `since`. */
async function resumed(shape: Paging, respond: (url: URL) => Response, from?: Checkpoint | null, stop = Infinity) {
  const fake = fakeFetch([{ url: /https:/, respond: request => respond(new URL(request.url)) }]);
  const tokens = vi.fn(token);
  const read: { items: unknown[]; next: Checkpoint | null }[] = [];
  let error: unknown;
  try {
    for await (const page of walkPages(createClient(acme, { baseUrl: resumeBase, token: tokens, fetch: fake.fetch }), shape, '/items',
      { query: { q: 'x', since: '1' } }, undefined, 'send' in shape ? ['since'] : [], from)) {
      read.push(page);
      if (read.length >= stop) break;
    }
  } catch (caught) { error = caught; }
  return { sent: fake.calls.map(({ method, url, body }) => ({ method, url, body })), read, error, tokens: tokens.mock.calls.length };
}

test.each(RESUMED)('$name: a walk stopped after any page resumes from its stored next value as the unbroken walk reads on', async ({ shape, respond }) => {
  const whole = await resumed(shape, respond);
  expect(whole.error).toBeUndefined();
  expect(whole.read.at(-1)?.next).toBeNull();
  // Its answers are today's walk's, page by page.
  const today: unknown[] = [];
  const fake = fakeFetch([{ url: /https:/, respond: request => respond(new URL(request.url)) }]);
  for await (const answer of walk(createClient(acme, { baseUrl: resumeBase, token, fetch: fake.fetch }), shape, '/items',
    { query: { q: 'x', since: '1' } }, undefined, 'send' in shape ? ['since'] : [])) today.push(answer);
  expect(whole.read.flatMap(page => page.items)).toEqual(today);
  expect(whole.sent).toEqual(fake.calls.map(({ method, url, body }) => ({ method, url, body })));
  for (let k = 1; k < whole.read.length; k += 1) {
    const stopped = await resumed(shape, respond, undefined, k);
    // Stored as an app's database gives it back.
    const stored = JSON.parse(JSON.stringify(stopped.read.at(-1)?.next)) as Checkpoint;
    const rest = await resumed(shape, respond, stored);
    expect(rest.error).toBeUndefined();
    expect([...stopped.read, ...rest.read]).toEqual(whole.read);
    // From page k + 1 on, the very requests the unbroken walk sent: a resumed page is a later page.
    expect(rest.sent).toEqual(whole.sent.slice(k));
  }
});

test.each(RESUMED)('$name: a resume at a value whose page is empty and names none reads that page and ends', async ({ shape, respond, past }) => {
  const given = (await resumed(shape, respond, undefined, 1)).read[0]?.next;
  const rest = await resumed(shape, respond, { ...given, ...past });
  expect([rest.error, rest.sent.length, rest.read.at(-1)?.next]).toEqual([undefined, 1, null]);
});

test.each(RESUMED)('$name: a null or missing from starts at the first page', async ({ shape, respond }) => {
  const whole = await resumed(shape, respond);
  expect((await resumed(shape, respond, null)).sent).toEqual(whole.sent);
  expect((await resumed(shape, respond, { page: null })).sent).toEqual(whole.sent);
});

test('a total list resumed mid-way stops at the total: the count read so far is carried in the stored value', async () => {
  const { shape, respond } = RESUMED[1] as (typeof RESUMED)[number];
  const first = await resumed(shape, respond, undefined, 1);
  expect(first.read[0]?.next).toMatchObject({ page: '2', read: 1 });
  // A count restarted at 0 reads past the end, and an empty page before the count is reached is malformed.
  const lost = await resumed(shape, respond, { ...first.read[0]?.next, page: '2', read: 0 });
  expect(lost.error).toMatchObject({ code: 'invalid_response', detail: 'missing_fields' });
});

/** A job that reads one page a run and stores the page's `next` as JSON, for up to five runs: the pages each run handed
 * out, and the error a run ended on. */
async function oneAPage(shape: Paging, respond: (url: URL) => Response) {
  const handed: number[] = [];
  let from: Checkpoint | null = null;
  for (let run = 0; run < 5; run += 1) {
    const { read, error } = await resumed(shape, respond, from, 1);
    handed.push(read.length);
    if (error !== undefined) return { handed, error };
    from = JSON.parse(JSON.stringify(read[0]?.next ?? null)) as Checkpoint | null;
    if (from === null) break;
  }
  return { handed, error: undefined };
}

test.each([
  ['cursor', { kind: 'cursor', next: 'next', send: { query: 'cursor' } }, () => Response.json({ data: [1], next: 'c2' }), 'cursor_repeated'],
  ['last', { kind: 'last', next: 'id', send: { query: 'after' }, list: 'data' }, () => Response.json({ data: [{ id: '2' }] }), 'page_repeated'],
  ['linkHeader', { kind: 'linkHeader' }, () => Response.json([1], { headers: { link: `<${resumeBase}/items?page=2>; rel="next"` } }), 'cursor_repeated'],
  ['nextUrl', { kind: 'nextUrl', next: 'next' }, () => Response.json({ next: `${resumeBase}/items?page=2` }), 'cursor_repeated'],
] as const)('%s: a job reading one page a run from a provider whose next value never moves fails on its first resumed run, handing out nothing', async (_name, shape, respond, detail) => {
  const job = await oneAPage(shape, respond);
  expect(job.error).toMatchObject({ code: 'invalid_response', detail });
  expect(job.handed).toEqual([1, 0]);
});

test.each([
  ['page, ignoring the value', { kind: 'page', send: { query: 'page' }, list: 'data' }, () => Response.json({ data: [1] }), [1, 0]],
  ['offset, ignoring the value', { kind: 'offset', send: { query: 'offset' }, list: 'data' }, () => Response.json({ data: [1] }), [1, 0]],
  // Two pages, then every page past the end answered as the last.
  ['page, clamping a page past the end to its last', { kind: 'page', send: { query: 'page' }, list: 'data' },
    (url: URL) => Response.json({ data: [Math.min(Number(asked(url, 'page') ?? 1), 2)] }), [1, 1, 0]],
] as const)('%s: a job reading one page a run fails page_repeated on the first run that reads the page before again', async (_name, shape, respond, handed) => {
  const job = await oneAPage(shape, respond);
  expect(job.error).toMatchObject({ code: 'invalid_response', detail: 'page_repeated' });
  expect(job.handed).toEqual(handed);
});

/** A page-number list whose pages hold `records` in order, one a page, then an empty page. */
const sequenced = (records: readonly string[]) => (url: URL) => Response.json({ data: records.slice(Number(asked(url, 'page') ?? 1) - 1).slice(0, 1) });

test.each([
  // The unbroken walk refuses a list that comes back to its first page, and reads on through a page met earlier.
  ['A → B → A → B', ['A', 'B', 'A', 'B'], [2, 'page_repeated'], [1, 1, 0]],
  ['A → B → C → B', ['A', 'B', 'C', 'B'], [5, undefined], [1, 1, 1, 1, 1]],
] as const)('%s: a walk resumed after any page, or read one page a run, refuses what the unbroken walk refuses and nothing more', async (_name, records, unbroken, handed) => {
  const shape: Paging = { kind: 'page', send: { query: 'page' }, list: 'data' };
  const respond = sequenced(records);
  const whole = await resumed(shape, respond);
  expect([whole.read.length, (whole.error as { detail?: string } | undefined)?.detail]).toEqual(unbroken);
  const items = (read: readonly { items: unknown[] }[]) => read.flatMap(page => page.items);
  for (let k = 1; k < whole.read.length || (k === whole.read.length && whole.error !== undefined); k += 1) {
    const stopped = await resumed(shape, respond, undefined, k);
    const rest = await resumed(shape, respond, JSON.parse(JSON.stringify(stopped.read.at(-1)?.next)) as Checkpoint);
    expect([items([...stopped.read, ...rest.read]), rest.error], `after ${String(k)}`).toEqual([items(whole.read), whole.error]);
  }
  const job = await oneAPage(shape, respond);
  expect([job.handed, job.error]).toEqual([handed, whole.error]);
});

test.each(RESUMED)('$name: a from no walk gives is from_invalid, before anything is read or sent', async ({ shape, respond }) => {
  const numbered = shape.kind === 'page' || shape.kind === 'offset';
  const counted = numbered && shape.total !== undefined;
  const listed = numbered || shape.kind === 'last';
  const given = JSON.parse(JSON.stringify((await resumed(shape, respond, undefined, 1)).read[0]?.next)) as Checkpoint;
  const { read, seen, ...bare } = given;
  const malformed: unknown[] = ['c2', 'x'.repeat(1 << 20), 7, true, [], [given.page], [given], { page: 7 }, { ...given, page: undefined }, {},
    { ...given, read: -1 }, { ...given, read: 1.5 }, { ...given, read: '1' }, { ...given, read: Number.NaN },
    { ...given, headers: { authorization: 'Bearer x' } }, { ...given, call: 'x' }, { ...given, seen: 'x' }, { ...given, seen: 1234567890123456 }, { ...given, first: 'x' }, { ...given, first: 1234567890123456 },
    // A start from the first page carries nothing else: a count with it would end a `total` list early.
    { page: null, read: 3 }, { page: null, seen: '0123456789abcdef' }, JSON.parse(`{"page":${JSON.stringify(given.page)},"__proto__":{"read":1}}`)];
  // Each key a walk writes on this shape is there, and no other.
  if (counted) malformed.push({ ...bare, seen });
  else malformed.push({ ...given, read: 1 });
  if (listed) malformed.push({ ...bare, ...counted && { read } });
  else malformed.push({ ...given, seen: '0123456789abcdef' });
  // A page or offset list's value is the number its walk wrote, in canonical digits.
  // Two keys joined into one name stand for neither.
  const others = Object.keys(given).filter(key => key !== 'page').sort();
  if (others.length > 1) malformed.push({ page: given.page, ...Object.fromEntries(others.slice(0, -2).map(key => [key, given[key as keyof Checkpoint]])), [others.slice(-2).join()]: 1 });
  if (numbered) for (const page of ['c2', '-1', '1e3', '007', '2.0', ' 2', '9'.repeat(17), '9'.repeat(400), `${resumeBase}/items`]) malformed.push({ ...given, page });
  for (const from of malformed) {
    const rest = await resumed(shape, respond, from as Checkpoint);
    expect(rest.error, JSON.stringify(from).slice(0, 80)).toEqual(new TypeError('from_invalid'));
    expect([rest.sent.length, rest.tokens]).toEqual([0, 0]);
  }
});

test.each(RESUMED.filter(({ shape }) => shape.kind === 'linkHeader' || shape.kind === 'nextUrl'))('$name: a stored link that is not the very one a walk writes is from_invalid, sending nothing', async ({ shape, respond }) => {
  // Another origin, scheme or host, a path off the base (dot segments, encoded or not) or a base that moved since, no
  // URL, or a link the walk would have written otherwise (a case, userinfo, a control character, a space).
  for (const page of ['https://elsewhere.test/v1/items?page=2', 'http://api.acme.test/v1/items?page=2', '//elsewhere.test/v1/items',
    `${resumeBase}/../items`, `${resumeBase}/items/%2e%2e/%2e%2e/admin`, 'https://api.acme.test/v1evil/items', 'https://api.acme.test/v2/items?page=2',
    'https://api.acme.test@elsewhere.test/v1/items', 'javascript:alert(1)', '/items?page=2', '?page=2', '', `https://elsewhere.test/${'a'.repeat(1 << 20)}`,
    'HTTPS://API.ACME.TEST/v1/items?page=2', 'https://u:p@api.acme.test/v1/items?page=2', `${resumeBase}/items?page=2\tx`,
    `${resumeBase}/items?page=2\r\nx-evil: 1`, `${resumeBase}/items?page=2 x`, `${resumeBase}null`, shape.kind === 'nextUrl' ? `${resumeBase}/other` : 'not a url']) {
    const rest = await resumed(shape, respond, { page });
    expect(rest.error, page.slice(0, 80)).toEqual(new TypeError('from_invalid'));
    expect([rest.sent.length, rest.tokens]).toEqual([0, 0]);
  }
});

test.each(RESUMED.filter(({ shape }) => shape.kind === 'cursor' || shape.kind === 'last'))('$name: a stored cursor holding control characters, as a provider may name one, is read on from', async ({ shape, respond }) => {
  const given = (await resumed(shape, respond, undefined, 1)).read[0]?.next;
  const page = '2\t\r\nx\u0085 ';
  const rest = await resumed(shape, respond, { ...given, page });
  expect(rest.error).toBeUndefined();
  expect(new URL(rest.sent[0]?.url ?? '').searchParams.get('send' in shape && 'query' in shape.send ? shape.send.query : '')).toBe(page);
});
