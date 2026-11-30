// What the sweep cannot show about the reference app: its own guards, a token entry's renewal, and its ordering.
import type { ServerResponse } from 'node:http';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider, signInWith } from '0-integrations/catalogue';
import { gitlab } from '0-integrations/catalogue/gitlab';
import { linear } from '0-integrations/catalogue/linear';
import { zoominfo } from '0-integrations/catalogue/zoominfo';
import { fakeDelivery, fakeProvider, kitValues } from '0-integrations/testing';
import { stateCookie } from '../examples/reference-app/app.js';
import { browse, GOOD_KEY, openApp, sampleArgs, sentFor } from './support/derive.js';
import { loopbackFetch, openWorld, type World } from './support/world.js';

let world: World;
const apps: { close(): Promise<void> }[] = [];
beforeEach(async () => { world = await openWorld(); });
afterEach(async () => { await Promise.all([world.close(), ...apps.splice(0).map(app => app.close())]); });
const open = async (...args: Parameters<typeof openApp> extends [World, ...infer R] ? R : never) => {
  const app = await openApp(world, ...args);
  apps.push(app);
  return app;
};
const asked = (part: string) => world.seen.filter(call => call.url.includes(part) || call.body.includes(part)).length;

test('a callback with another state, without its cookie, or a second time, is 400 and sends nothing to the token URL', async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY }));
  const app = await open([linear]);
  const start = await loopbackFetch(`${app.url}/connect/linear`);
  const consent = await world.fetch(start.headers.get('location') ?? '', { redirect: 'manual' });
  const back = new URL(consent.headers.get('location') ?? '');
  expect(back.origin).toBe(app.url);
  const cookie = start.headers.get('set-cookie')?.split(';')[0] ?? '';
  expect((await loopbackFetch(back)).status).toBe(400);
  const other = new URL(back);
  other.searchParams.set('state', 'kit-other-state');
  expect((await loopbackFetch(other, { headers: { cookie } })).status).toBe(400);
  expect(asked('grant_type=authorization_code')).toBe(0);
  const done = await loopbackFetch(back, { headers: { cookie } });
  expect([done.status, done.headers.get('set-cookie')]).toEqual([201, 'state=; Max-Age=0; HttpOnly; Path=/; SameSite=Lax']);
  // The state is used once: the same callback again never reaches the token URL.
  expect((await loopbackFetch(back, { headers: { cookie } })).status).toBe(400);
  expect(asked('grant_type=authorization_code')).toBe(1);
});

test('behind https the state cookie is a __Host- cookie, which no sibling host can set; on loopback http, its plain name', () => {
  const secure = stateCookie('https://app.example.test');
  expect([secure.set('kit-state'), secure.clear]).toEqual(['__Host-state=kit-state; Secure; HttpOnly; Path=/; SameSite=Lax',
    '__Host-state=; Max-Age=0; Secure; HttpOnly; Path=/; SameSite=Lax']);
  expect(stateCookie('http://127.0.0.1:8080').set('kit-state')).toBe('state=kit-state; HttpOnly; Path=/; SameSite=Lax');
  expect(() => stateCookie('http://app.example.test')).toThrow(new Error('the base URL is https, or http on loopback'));
});

test('an OAuth 2 connect goes to the host its client was registered on, never one the browser names', async () => {
  const oauth = signInWith(gitlab, 'oauth2');
  world.serve(fakeProvider(oauth, { key: GOOD_KEY, values: kitValues(oauth) }));
  const app = await open([oauth]);
  expect((await browse(world.fetch, `${app.url}/connect/gitlab?host=attacker.kit.test`)).status).toBe(201);
  expect(world.seen.filter(call => new URL(call.url).hostname === 'attacker.kit.test')).toEqual([]);
});

test("a disconnect revokes with the entry's own app key: the revoke carries it, and the connection is forgotten", async () => {
  // An OAuth 2 entry whose every request, its revoke sent as a request among them, carries the app's own key.
  const keyed = defineProvider({ id: 'appkeyed', name: 'App keyed', scopes: { default: [] }, auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.appkeyed.kit.test/authorize',
    tokenUrl: 'https://auth.appkeyed.kit.test/token' }], revoke: { request: { method: 'POST', path: '/revoke' } },
    http: { baseUrl: 'https://api.appkeyed.kit.test', headers: { 'x-app-key': '{appKey}' } }, identify: { request: { path: '/me' }, id: 'id' } });
  world.serve(fakeProvider(keyed, { key: GOOD_KEY }));
  const app = await open([keyed]);
  const { connection } = await (await browse(world.fetch, `${app.url}/connect/appkeyed`)).json() as { connection: string };
  const before = world.seen.length;
  const gone = await app.send('DELETE', `/connections/${connection}`);
  const revoke = world.seen.slice(before).filter(call => call.url.endsWith('/revoke'));
  const again = await app.send('DELETE', `/connections/${connection}`);
  expect([gone.status, revoke.map(call => call.headers['x-app-key']), again.status]).toEqual([204, ['kit-app-key'], 404]);
});

test('three calls at once on an expiring grant refresh it once, under the lock', async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY, expiresIn: 30 }));
  const app = await open([linear]);
  const { connection } = await (await browse(world.fetch, `${app.url}/connect/linear`)).json() as { connection: string };
  const before = world.seen.length;
  // A call that is one request (no paging), so two requests at the world are the two other calls.
  const get = linear.operations['issues.get'];
  const sent = sentFor(get);
  // The first refresh is held until the two other calls, finding the lock taken, have called on the grant still held;
  // it then answers a grant that lives past the 15-minute refresh margin, so no call refreshes again. The wait ends at
  // 2 s, failing the held call, or once the response closes (a failed test's sockets), so no timer outlives the test.
  world.script(call => call.body.includes('grant_type=refresh_token'), (_request, response) => void (async () => {
    const until = Date.now() + 2000;
    const waiting = () => world.seen.slice(before).filter(sent).length < 2;
    while (!response.closed && Date.now() < until && waiting()) await new Promise(resolve => { setTimeout(resolve, 5); });
    if (waiting()) { response.destroy(); return; }
    response.writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ access_token: GOOD_KEY, token_type: 'bearer', refresh_token: 'kit-refresh', expires_in: 3600 }));
  })());
  const calls = await Promise.all([1, 2, 3].map(() => app.send('POST', `/connections/${connection}/calls/issues.get`, sampleArgs(get))));
  expect([calls.map(call => call.status), asked('grant_type=refresh_token')]).toEqual([[200, 200, 200], 1]);
});

test('the call route reaches declared operations only, and reads a capped JSON body', async () => {
  const key = signInWith(linear, 'key');
  world.serve(fakeProvider(key, { key: GOOD_KEY }));
  const app = await open([key]);
  const { connection } = await (await app.send('POST', '/connect/linear', { secret: GOOD_KEY })).json() as { connection: string };
  const before = world.seen.length;
  for (const raw of ['json', 'request', 'paginate', 'constructor']) {
    const answer = await app.send('POST', `/connections/${connection}/calls/${raw}`, '/anything');
    expect([answer.status, await answer.json()]).toEqual([404, { error: 'operation_unknown' }]);
  }
  expect(world.seen.length).toBe(before);
  const large = await app.send('POST', '/connect/linear', { secret: GOOD_KEY, pad: 'x'.repeat(1024 * 1024) });
  const malformed = await loopbackFetch(`${app.url}/connect/linear`, { method: 'POST', body: '{not json' });
  expect([large.status, malformed.status, await malformed.json()]).toEqual([413, 400, { error: 'invalid_json' }]);
});

test('ZoomInfo, a token entry: connect, a call, and a new token once the one held is near its end', async () => {
  const values = kitValues(zoominfo);
  world.serve(fakeProvider(zoominfo, { key: GOOD_KEY, values, expiresIn: 30 }));
  const app = await open([zoominfo]);
  const { connection } = await (await app.send('POST', '/connect/zoominfo', { secret: GOOD_KEY, values })).json() as { connection: string };
  const search = { data: { type: 'CompanySearch', attributes: {} } };
  expect((await app.send('POST', `/connections/${connection}/calls/companies.search`, search)).status).toBe(200);
  const tokens = asked('/oauth/v1/token');
  expect((await app.send('POST', `/connections/${connection}/calls/companies.search`, search)).status).toBe(200);
  expect(asked('/oauth/v1/token')).toBe(tokens + 1);
});

test('a delivery is verified before its id is remembered: a tampered one neither passes nor marks the id', async () => {
  const hooked = defineProvider({ id: 'hooked', name: 'Hooked', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
    http: { baseUrl: 'https://api.hooked.test' }, webhook: { kind: 'hmac', header: 'x-sig', deliveryId: { header: 'x-id' } } });
  const { secret } = fakeDelivery(hooked.webhook, { url: 'http://127.0.0.1/webhooks/hooked' });
  const app = await open([hooked], { hooked: secret });
  const { request } = fakeDelivery(hooked.webhook, { url: `${app.url}/webhooks/hooked`, body: { kit: true } });
  const body = await request.text();
  const post = async (sent: string) => {
    const answer = await loopbackFetch(request.url, { method: 'POST', headers: request.headers, body: sent });
    return [answer.status, answer.status === 200 ? await answer.json() : null];
  };
  const tampered = body.replace('true', 'false');
  expect(await post(tampered)).toEqual([401, null]);
  expect(await post(body)).toEqual([200, { duplicate: false }]);
  expect(await post(body)).toEqual([200, { duplicate: true }]);
  expect(await post(tampered)).toEqual([401, null]);
});

const stored = defineProvider({ id: 'stored', name: 'Stored', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.stored.test/v1' }, identify: { request: { path: '/bucket' } },
  operations: {
    'objects.create': { method: 'POST', kind: 'write', path: '/object/{bucket}/{path}', result: { Key: 'string' },
      params: { bucket: { in: 'path', type: 'string', required: true }, path: { in: 'path', type: 'string', required: true, segments: true },
        file: { in: 'body', type: 'bytes', required: true } } },
    'objects.download': { path: '/object/authenticated/{bucket}/{path}', result: 'bytes',
      params: { bucket: { in: 'path', type: 'string', required: true }, path: { in: 'path', type: 'string', required: true, segments: true } } },
  } });

test("the call route's bytes path: a 'bytes' argument goes as its base64 text and reaches the provider as those bytes; a download comes back as its bytes", async () => {
  world.serve(fakeProvider(stored, { key: GOOD_KEY }));
  const app = await open([stored]);
  const { connection } = await (await app.send('POST', '/connect/stored', { secret: GOOD_KEY })).json() as { connection: string };
  const bytes = Buffer.from([0, 255, 128, 10, 13, 0xc3]);
  const uploaded = await app.send('POST', `/connections/${connection}/calls/objects.create`, { bucket: 'b', path: 'a/b.bin', file: bytes.toString('base64') });
  expect([uploaded.status, await uploaded.json()]).toEqual([200, { Key: 'kit-1' }]);
  const upload = world.seen.find(call => call.method === 'POST');
  expect([upload?.url, upload?.headers['content-type'], [...upload?.bytes ?? []]]).toEqual(['https://api.stored.test/v1/object/b/a/b.bin', 'application/octet-stream', [...bytes]]);
  const downloaded = await app.send('POST', `/connections/${connection}/calls/objects.download`, { bucket: 'b', path: 'a/b.bin' });
  expect([downloaded.status, downloaded.headers.get('content-type'), [...new Uint8Array(await downloaded.arrayBuffer())]]).toEqual([200, 'application/octet-stream', [...bytes]]);
  expect(world.seen.map(call => new URL(call.url).origin).slice(-2)).toEqual(['https://api.stored.test', 'https://download.kit.test']);
});

test('a download forwards its length only while it counts the bytes forwarded: never beside a body fetch decoded', async () => {
  world.serve(fakeProvider(stored, { key: GOOD_KEY }));
  const app = await open([stored]);
  const { connection } = await (await app.send('POST', '/connect/stored', { secret: GOOD_KEY })).json() as { connection: string };
  const file = Buffer.from('kit file, '.repeat(2400));
  const packed = gzipSync(file);
  const answer = (headers: Record<string, string>, body: Buffer) => (_request: unknown, response: ServerResponse) => {
    response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': String(body.length), ...headers }).end(body);
  };
  world.script(call => call.url.startsWith('https://download.kit.test/'), answer({}, file), answer({ 'content-encoding': 'gzip' }, packed));
  const download = async () => {
    const got = await app.send('POST', `/connections/${connection}/calls/objects.download`, { bucket: 'b', path: 'a/b.bin' });
    return [got.status, got.headers.get('content-length'), Buffer.from(await got.arrayBuffer()).equals(file)];
  };
  expect(await download()).toEqual([200, String(file.length), true]);
  // Fetch decodes the gzip body but keeps the provider's length, which counts the compressed bytes.
  expect(await download()).toEqual([200, null, true]);
});
