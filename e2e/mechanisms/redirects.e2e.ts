// A credential never leaves its provider's origin: redirects followed by hand, on the same origin, at most five hops.
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { openWorld, type World } from '../support/world.js';

const base = 'https://api.mech.test/v1';
const mech = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }], http: { baseUrl: base } });
const moved = (status: number, location: string) => () => new Response(null, { status, headers: { location } });
let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());

test('a same-origin 307 of a POST is followed with its body and its credential', async () => {
  world.serve([{ url: `${base}/a`, respond: moved(307, `${base}/b`) }, { url: `${base}/b`, respond: async request => Response.json(await request.json()) }]);
  await expect(client(mech, { token: 'k', fetch: world.fetch }).json('/a', { method: 'POST', json: { x: 1 } })).resolves.toEqual({ x: 1 });
  expect(world.seen.map(call => [call.url, call.body, call.headers.authorization])).toEqual([[`${base}/a`, '{"x":1}', 'Bearer k'], [`${base}/b`, '{"x":1}', 'Bearer k']]);
});

test('a redirect to another origin is not followed, and nothing reaches it', async () => {
  world.serve([{ url: `${base}/c`, respond: moved(302, 'https://other.mech.test/x') }]);
  await expect(client(mech, { token: 'k', fetch: world.fetch }).request('/c')).resolves.toMatchObject({ status: 302 });
  expect(world.seen.map(call => call.url)).toEqual([`${base}/c`]);
});

test('a sixth hop is not followed', async () => {
  world.serve([{ url: url => url.pathname.startsWith('/v1/hop/'), respond: request => moved(302, `${base}/hop/${String(Number(request.url.split('/').at(-1)) + 1)}`)() }]);
  await expect(client(mech, { token: 'k', fetch: world.fetch }).request('/hop/0')).resolves.toMatchObject({ status: 302 });
  expect(world.seen).toHaveLength(6);
});

test('a query credential is set on each hop, over the one a Location names', async () => {
  const queried = defineProvider({ ...mech, auth: [{ kind: 'key', send: { query: { api_key: '{apiKey}' } } }] });
  world.serve([{ url: `${base}/q`, respond: moved(302, `${base}/r?api_key=evil`) }, { url: `${base}/r`, respond: () => Response.json({}) }]);
  await client(queried, { token: 'k', fetch: world.fetch }).json('/q');
  expect(world.seen.map(call => new URL(call.url).searchParams.getAll('api_key'))).toEqual([['k'], ['k']]);
});

const drive = defineProvider({ ...mech, http: { baseUrl: base, headers: { 'x-entry': 'e' } },
  operations: { 'items.download': { path: '/items/{id}/content', result: 'bytes', params: { id: { in: 'path', type: 'string', required: true } } } } });

test("a download's 302 to another origin is followed on real sockets carrying no authorization, no cookie and no entry header", async () => {
  world.serve([{ url: `${base}/items/i1/content`, respond: moved(302, 'https://signed.files.test/b.bin?sig=s') },
    { url: 'https://signed.files.test/b.bin', respond: () => new Response('the bytes') }]);
  const answer = await client(drive, { token: 'k', fetch: world.fetch, headers: { cookie: 'session=1' } }).items.download({ id: 'i1' });
  await expect(answer.text()).resolves.toBe('the bytes');
  expect(world.seen.map(call => [call.url, call.headers.authorization, call.headers.cookie, call.headers['x-entry']]))
    .toEqual([[`${base}/items/i1/content`, 'Bearer k', 'session=1', 'e'], ['https://signed.files.test/b.bin?sig=s', undefined, undefined, undefined]]);
});

test("a download's 302 to an http Location is refused, and that hop is never dialled", async () => {
  world.serve([{ url: `${base}/items/i2/content`, respond: moved(302, 'http://signed.files.test/b.bin') }]);
  await expect(client(drive, { token: 'k', fetch: world.fetch }).items.download({ id: 'i2' })).rejects.toMatchObject({ code: 'request_failed', detail: 'redirect_refused' });
  expect(world.seen.map(call => call.url)).toEqual([`${base}/items/i2/content`]);
});

const signed = 'https://signed.files.test/b.bin';

test("a download's hop to another origin carries no query credential, and a name of it the Location repeats is dropped", async () => {
  const queried = defineProvider({ ...drive, auth: [{ kind: 'key', send: { query: { api_key: '{apiKey}' } } }] });
  world.serve([{ url: `${base}/items/i3/content`, respond: moved(302, `${signed}?api_key=echo&sig=s`) }, { url: signed, respond: () => new Response('the bytes') }]);
  await expect((await client(queried, { token: 's3cr3t-Key', fetch: world.fetch }).items.download({ id: 'i3' })).text()).resolves.toBe('the bytes');
  expect(world.seen.map(call => call.url)).toEqual([`${base}/items/i3/content?api_key=s3cr3t-Key`, `${signed}?sig=s`]);
});

// base64('s3cr3t-Key:'), what a Basic sign-in of that key sends.
const basic = defineProvider({ ...drive, auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }] });
test.each([['the token', drive, `${signed}?t=s3cr3t-Key`], ['the Basic value it sent', basic, `${signed}?a=czNjcjN0LUtleTo%3D`]] as const)(
  'a download moved to another origin by a Location holding %s is refused, and that host is never dialled', async (_, entry, location) => {
    world.serve([{ url: `${base}/items/i4/content`, respond: moved(302, location) }, { url: signed, respond: () => new Response('the bytes') }]);
    await expect(client(entry, { token: 's3cr3t-Key', fetch: world.fetch }).items.download({ id: 'i4' }))
      .rejects.toMatchObject({ code: 'request_failed', detail: 'redirect_refused' });
    expect(world.seen.map(call => call.url)).toEqual([`${base}/items/i4/content`]);
  });

test.each([401, 404])("a %i the other host answers a download's hop is request_failed redirect_host_answered, never the provider's: two requests", async status => {
  const lenient = defineProvider({ ...drive, operations: { 'items.download': { ...drive.operations['items.download'], notFound: 'null' } } });
  world.serve([{ url: `${base}/items/i5/content`, respond: moved(302, signed) }, { url: signed, respond: () => Response.json({ error: 'gone' }, { status }) }]);
  await expect(client(lenient, { token: 'k', fetch: world.fetch }).items.download({ id: 'i5' }))
    .rejects.toMatchObject({ code: 'request_failed', status, detail: 'redirect_host_answered' });
  expect(world.seen.map(call => call.url)).toEqual([`${base}/items/i5/content`, signed]);
});

test("a POST download's 307 to another origin is refused, its body never sent there", async () => {
  const exporting = defineProvider({ ...drive, operations: { 'items.export': { method: 'POST', kind: 'read', path: '/items/{id}/export', result: 'bytes', json: true,
    params: { id: { in: 'path', type: 'string', required: true } } } } });
  world.serve([{ url: `${base}/items/i6/export`, respond: moved(307, signed) }, { url: signed, respond: () => new Response('the bytes') }]);
  await expect(client(exporting, { token: 'k', fetch: world.fetch }).items.export({ id: 'i6' }))
    .rejects.toMatchObject({ code: 'request_failed', detail: 'redirect_refused' });
  expect(world.seen.map(call => call.url)).toEqual([`${base}/items/i6/export`]);
});

test("a download's hop whose other host resets the connection is request_failed redirect_host_answered, never the provider unavailable: two requests", async () => {
  world.serve([{ url: `${base}/items/i7/content`, respond: moved(302, signed) }]);
  world.script(call => call.url === signed, (_request, response) => { response.socket?.destroy(); });
  await expect(client(drive, { token: 'k', fetch: world.fetch }).items.download({ id: 'i7' }))
    .rejects.toMatchObject({ code: 'request_failed', status: null, detail: 'redirect_host_answered' });
  expect(world.seen.map(call => call.url)).toEqual([`${base}/items/i7/content`, signed]);
});

test.each([['a percent escape', 'k%2Fy', `${signed}?t=k%2Fy`], ['surrounding whitespace, which the header drops', ' k3y ', `${signed}?t=k3y`]])(
  'a download whose credential holds %s, moved away by a Location holding it as sent, is refused, and that host is never dialled', async (_, token, location) => {
    world.serve([{ url: `${base}/items/i8/content`, respond: moved(302, location) }, { url: signed, respond: () => new Response('the bytes') }]);
    await expect(client(drive, { token, fetch: world.fetch }).items.download({ id: 'i8' })).rejects.toMatchObject({ code: 'request_failed', detail: 'redirect_refused' });
    expect(world.seen.map(call => call.url)).toEqual([`${base}/items/i8/content`]);
  });
