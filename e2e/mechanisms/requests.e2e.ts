// Requests: an answer `retry.unless` names is read whole off the socket, then reported at once, never sent again; a header
// filled from a saved value goes on every call after identify, never on identify, and never with a CR or an LF in it; a
// request declared `json` reaches the socket as the two bytes `{}`, its retry too.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { saleor } from '0-integrations/catalogue/saleor';
import { finishConnect } from '0-integrations/connect';
import { openWorld, type World } from '../support/world.js';

const base = 'https://api.mech.test/v1';
const mech = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }], http: { baseUrl: base, retry: { defaultWaitMs: 300, unless: [{ status: 429, path: 'policyName', equals: 'DAILY' }] } } });
let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());

/** A 429 whose body arrives in two chunks, 200 ms apart. */
const limited = (policy: string) => (_: unknown, response: ServerResponse) => {
  response.writeHead(429, { 'content-type': 'application/json' });
  response.write('{"policyName":');
  setTimeout(() => { response.end(`"${policy}"}`); }, 200);
};

test('a daily 429 is read whole, then reported: one request at the world', async () => {
  world.serve([{ url: `${base}/items`, respond: () => Response.json({ ok: true }) }]);
  world.script(call => call.url === `${base}/items`, limited('DAILY'));
  const started = Date.now();
  await expect(client(mech, { token: 'k', fetch: world.fetch }).json('/items')).rejects.toMatchObject({ code: 'rate_limited', status: 429 });
  expect(Date.now() - started).toBeGreaterThanOrEqual(190);
  expect(world.seen).toHaveLength(1);
});

test('a secondly 429 is sent again after the declared wait', async () => {
  world.serve([{ url: `${base}/items`, respond: () => Response.json({ ok: true }) }]);
  world.script(call => call.url === `${base}/items`, limited('TEN_SECONDLY_ROLLING'));
  const started = Date.now();
  await expect(client(mech, { token: 'k', fetch: world.fetch }).json('/items')).resolves.toEqual({ ok: true });
  expect(Date.now() - started).toBeGreaterThanOrEqual(490);
  expect(world.seen).toHaveLength(2);
});

const tenanted = defineProvider({ id: 'tenanted', name: 'Tenanted', fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiSecret', title: 'API secret', secret: true }],
  auth: [{ kind: 'key', send: { header: 'api-secret' } }], save: { tenantId: 'tenants.0.id' }, identify: { request: { path: '/connections' }, id: 'tenants.0.id' },
  http: { baseUrl: base, headers: { 'api-key': '{apiKey}', 'x-tenant': '{tenantId}' } } });
const connect = () => finishConnect(tenanted, { secret: { apiSecret: 's' }, values: { apiKey: 'k' }, fetch: world.fetch });

test('identify goes without the saved header; the call after it, and its same-origin hop, carry it', async () => {
  world.serve([{ url: `${base}/connections`, respond: () => Response.json({ tenants: [{ id: 'tenant-1' }] }) },
    { url: `${base}/a`, respond: () => new Response(null, { status: 307, headers: { location: `${base}/b` } }) },
    { url: `${base}/b`, respond: request => (request.headers.get('x-tenant') === 'tenant-1' ? Response.json({ ok: true }) : Response.json({}, { status: 401 })) }]);
  const { values } = await connect();
  await expect(client(tenanted, { token: 's', fetch: world.fetch, values }).json('/a')).resolves.toEqual({ ok: true });
  expect(world.seen.map(call => [call.url, call.headers['api-key'], call.headers['x-tenant'], call.headers['api-secret']]))
    .toEqual([[`${base}/connections`, 'k', undefined, 's'], [`${base}/a`, 'k', 'tenant-1', 's'], [`${base}/b`, 'k', 'tenant-1', 's']]);
});

test.each(['tenant-1\r\nx-evil: 1', 'tenant-é'])('a saved value %j reaches no socket', async id => {
  world.serve([{ url: `${base}/connections`, respond: () => Response.json({ tenants: [{ id }] }) }, { url: /./u, respond: () => Response.json({ ok: true }) }]);
  const { values } = await connect();
  await expect(client(tenanted, { token: 's', fetch: world.fetch, values }).json('/a')).rejects.toThrow('header_value_invalid: tenanted {tenantId}');
  expect(world.seen.map(call => call.url)).toEqual([`${base}/connections`]);
});

const bodied = defineProvider({ id: 'bodied', name: 'Bodied', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: base, retry: { defaultWaitMs: 50 } }, identify: { request: { method: 'POST', path: '/me', json: true }, id: 'id' },
  operations: { 'kinds.list': { method: 'POST', kind: 'read', path: '/kinds', json: true } } });

test("identify's and a read's `json` arrive as `{}` with its type and length, and the read's retry after a 429 with the same two bytes", async () => {
  const arrived: string[][] = [];
  const answer = (status: number, body: unknown) => (request: IncomingMessage, response: ServerResponse) => {
    arrived.push([request.url ?? '', request.headers['content-type'] ?? '', request.headers['content-length'] ?? '']);
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  };
  world.script(call => call.url.startsWith(base), answer(200, { id: 'a1' }), answer(429, {}), answer(200, { ok: true }));
  await expect(finishConnect(bodied, { secret: { apiKey: 'k' }, fetch: world.fetch })).resolves.toMatchObject({ account: { id: 'a1' } });
  await expect(client(bodied, { token: 'k', fetch: world.fetch }).kinds.list()).resolves.toEqual({ ok: true });
  expect(arrived).toEqual([['/v1/me', 'application/json', '2'], ['/v1/kinds', 'application/json', '2'], ['/v1/kinds', 'application/json', '2']]);
  expect(world.seen.map(call => [call.method, call.body])).toEqual([['POST', '{}'], ['POST', '{}'], ['POST', '{}']]);
});

const named = defineProvider({ id: 'named', name: 'Named', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: base, bases: { upload: 'https://upload.mech.test' } },
  operations: { 'files.get': { base: 'upload', path: '/files/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string' } } } });

test("an operation on a named base reaches that origin with its credential, and a 307 there back to the base's origin is answered unfollowed: one request each", async () => {
  world.serve([{ url: 'https://upload.mech.test/files/f1', respond: () => Response.json({ id: 'f1' }) },
    { url: 'https://upload.mech.test/files/f2', respond: () => new Response(null, { status: 307, headers: { location: `${base}/files/f2` } }) }]);
  const api = client(named, { token: 'k', fetch: world.fetch });
  await expect(api.files.get({ id: 'f1' })).resolves.toEqual({ id: 'f1' });
  await expect(api.files.get({ id: 'f2' })).rejects.toMatchObject({ code: 'request_failed', status: 307 });
  expect(world.seen.map(call => [call.url, call.headers.authorization])).toEqual([['https://upload.mech.test/files/f1', 'Bearer k'],
    ['https://upload.mech.test/files/f2', 'Bearer k']]);
});

const tenancy = defineProvider({ id: 'tenancy', name: 'Tenancy', fields: [{ name: 'apiKey', title: 'API key', secret: true },
  { name: 'orgId', title: 'Organization', optional: true }], auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
http: { baseUrl: base, headers: { 'x-org-id': '{orgId}' } }, identify: { request: { path: '/me' } } });

test('an optional field: blank, no header of its name reaches the socket on identify or a call; given, it does on both; an LF, no socket', async () => {
  world.serve([{ url: /./u, respond: () => Response.json({}) }]);
  for (const orgId of ['', 'org-1']) {
    const { values } = await finishConnect(tenancy, { secret: { apiKey: 'k' }, values: { orgId }, fetch: world.fetch });
    await client(tenancy, { token: 'k', values, fetch: world.fetch }).json('/items');
  }
  await expect(client(tenancy, { token: 'k', values: { orgId: 'org\n1' }, fetch: world.fetch }).json('/items')).rejects.toThrow('header_value_invalid: tenancy {orgId}');
  expect(world.seen.map(call => [new URL(call.url).pathname, 'x-org-id' in call.headers ? call.headers['x-org-id'] : 'none']))
    .toEqual([['/v1/me', 'none'], ['/v1/items', 'none'], ['/v1/me', 'org-1'], ['/v1/items', 'org-1']]);
});

test("a GraphQL base whose path ends in `/` is called there: Saleor connects and walks a Relay list at `/graphql/`, never at `/graphql`", async () => {
  const at = 'https://shop.example.com/graphql/';
  let page = 0;
  world.serve([{ method: 'POST', url: (url: URL) => url.href === at, respond: async request => {
    const { query, variables } = await request.json() as { query: string; variables: { after?: string } };
    if (query.includes('app {')) return Response.json({ data: { app: { id: 'app-1', name: 'Kit app' } } });
    page += 1;
    const node = { id: `p${String(page)}`, name: 'P', slug: 'p', created: '2026-01-01', updatedAt: '2026-01-01' };
    return Response.json({ data: { products: { edges: [{ node }], pageInfo: { hasNextPage: variables.after === undefined, endCursor: 'c2' } } } });
  } }, { url: /./u, respond: () => Response.json({ error: 'not_found' }, { status: 404 }) }]);
  const values = { host: 'shop.example.com' };
  await expect(finishConnect(saleor, { secret: { accessToken: 'k' }, values, fetch: world.fetch })).resolves.toMatchObject({ account: { id: 'app-1' } });
  const ids: string[] = [];
  for await (const edge of client(saleor, { token: 'k', values, fetch: world.fetch }).products.list({ first: 1 })) ids.push(edge.node.id);
  expect([ids, world.seen.map(call => [call.method, call.url])]).toEqual([['p1', 'p2'], [['POST', at], ['POST', at], ['POST', at]]]);
});
