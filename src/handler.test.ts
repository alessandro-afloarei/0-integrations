import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, test, vi } from 'vitest';
import { signInWith, type Entry } from './catalogue.js';
import { github } from './catalogue/github.js';
import { gitlab } from './catalogue/gitlab.js';
import { linear } from './catalogue/linear.js';
import { zoominfo } from './catalogue/zoominfo.js';
import { ProviderHttpError } from './errors.js';
import { errorResponse, integrations, type IntegrationsConfig, type Owner } from './handler.js';
import type { Grant } from './oauth.js';
import { fakeFetch, fakeProvider, kitValues, memoryKeys, memoryStore, respondFrom, type RecordedCall, type Route } from './testing.js';
import { createVault, keySource, type NewConnection } from './vault.js';

const BASE = 'https://app.example.test/api/integrations';
const ORIGIN = 'https://app.example.test';
const ALICE: Owner = { tenantId: 'tenant-a', ownerId: 'alice' };
const BOB: Owner = { tenantId: 'tenant-a', ownerId: 'bob' };
const KEY = 'kit-good-key';
const CLIENT = { clientId: 'kit-client', clientSecret: 'kit-secret' };
const linearKey = signInWith(linear, 'key');
const gitlabKey = signInWith(gitlab, 'key');
/** Every secret of these tests, each searched for in every answer, raw, base64 and hex. */
const SECRETS = [KEY, 'kit-key-two', 'kit-secret', 'kit-refresh', 'kit-token'];

/** A fetch answering from routes and recording each request. */
function world(routes: readonly Route[]): { fetch: typeof fetch; calls: RecordedCall[] } {
  return fakeFetch(routes);
}

/** A handler over a memory store and memory keys, its session read from `x-kit-owner` (`tenant:owner`). */
function setup(entries: readonly Entry[], routes: readonly Route[] = [], extra: Partial<IntegrationsConfig> = {}) {
  const { fetch, calls } = world(routes);
  const store = memoryStore();
  const keys = memoryKeys();
  const source = keySource({ 1: randomBytes(32) });
  const revokeFailures: unknown[] = [];
  const user = vi.fn((request: Request) => {
    const [tenantId, ownerId] = (request.headers.get('x-kit-owner') ?? '').split(':');
    return Promise.resolve(tenantId && ownerId ? { tenantId, ownerId } : null);
  });
  const app = integrations({ entries, baseUrl: BASE, store, keys, keySource: source, user, returnTo: '/settings',
    onRevokeFailed: error => { revokeFailures.push(error); }, oauth: { linear: { client: CLIENT } }, fetch, ...extra });
  /** A request to the handler; every answer is checked for `no-store` and for every secret. */
  async function send(method: string, path: string, options: { owner?: Owner | null; origin?: string | null; body?: unknown; type?: string } = {}) {
    const { owner = ALICE, origin = ORIGIN, body, type = 'application/json' } = options;
    const headers = new Headers();
    if (origin !== null) headers.set('origin', origin);
    if (owner !== null) headers.set('x-kit-owner', `${owner.tenantId}:${owner.ownerId}`);
    if (body !== undefined) headers.set('content-type', type);
    const request = new Request(BASE + path, { method, headers, ...body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) } });
    const response = await app.handler(request);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expectNoSecret(`${JSON.stringify([...response.headers])}${await response.clone().text()}`);
    return Object.assign(response, { request });
  }
  /** An OAuth 2 connection kept as the callback keeps one, with this grant. */
  async function keepGrant(owner: Owner, grant: Grant): Promise<string> {
    const id = randomUUID();
    const vault = createVault({ tenantKeys: store.tenantKeys, keys: source });
    await store.connections.insert({ id, ...owner, provider: 'linear', kind: 'oauth2', account: { id: 'kit-account', name: 'kit-name' },
      values: {}, accountKey: null, sealed: await vault.seal(owner.tenantId, id, grant) });
    return id;
  }
  return { app, send, store, keys, calls, user, revokeFailures, keepGrant };
}

function expectNoSecret(text: string): void {
  for (const secret of SECRETS) {
    for (const form of [secret, Buffer.from(secret).toString('base64'), Buffer.from(secret).toString('hex')]) expect(text).not.toContain(form);
  }
}

const connectKey = (send: ReturnType<typeof setup>['send'], key = KEY, owner = ALICE, values?: Record<string, string>) =>
  send('POST', '/connect/linear', { owner, body: { secret: { apiKey: key }, ...values && { values } } });

describe('integrations() refuses its config before answering', () => {
  const valid = (): IntegrationsConfig => ({ entries: [linearKey], baseUrl: BASE, store: memoryStore(), keys: memoryKeys(),
    keySource: keySource({ 1: randomBytes(32) }), user: () => Promise.resolve(null), returnTo: '/settings', onRevokeFailed: () => undefined });
  const cases: [string, Partial<IntegrationsConfig>, string][] = [
    ['plain http off loopback', { baseUrl: 'http://app.example.test/api' }, 'base_url_invalid'],
    ['a trailing slash', { baseUrl: `${BASE}/` }, 'base_url_invalid'],
    ['a query', { baseUrl: `${BASE}?a=1` }, 'base_url_invalid'],
    ['an empty query', { baseUrl: `${BASE}?` }, 'base_url_invalid'],
    ['a fragment', { baseUrl: `${BASE}#a` }, 'base_url_invalid'],
    ['credentials', { baseUrl: 'https://user:pass@app.example.test/api' }, 'base_url_invalid'],
    ['no URL', { baseUrl: 'app.example.test/api' }, 'base_url_invalid'],
    ['a returnTo of another host', { returnTo: '//evil.test/x' }, 'return_to_invalid'],
    ['a returnTo through a backslash', { returnTo: '/\\evil.test/x' }, 'return_to_invalid'],
    ['a returnTo with a tab', { returnTo: '/\t/evil.test/x' }, 'return_to_invalid'],
    ['a returnTo that is a URL', { returnTo: 'https://evil.test/x' }, 'return_to_invalid'],
    ['a relative returnTo', { returnTo: 'settings' }, 'return_to_invalid'],
    ['an entry twice', { entries: [linearKey, linearKey] }, 'entry_duplicate: linear'],
    ['an OAuth 2 entry with no client', { entries: [linear] }, 'oauth_client_missing: linear'],
    ['an OAuth 2 entry whose client is inherited', { entries: [linear], oauth: Object.create({ linear: { client: CLIENT } }) as Record<string, never> },
      'oauth_client_missing: linear'],
  ];
  for (const [name, change, code] of cases) {
    test(name, () => {
      expect(() => integrations({ ...valid(), ...change })).toThrow(new TypeError(code));
    });
  }

  test('a loopback http base and a base at the root are taken; the config is read once', () => {
    expect(() => integrations({ ...valid(), baseUrl: 'http://127.0.0.1:4000/integrations' })).not.toThrow();
    expect(() => integrations({ ...valid(), baseUrl: 'https://app.example.test' })).not.toThrow();
    let reads = 0;
    const config = { ...valid(), get baseUrl() { reads += 1; return BASE; } };
    integrations(config);
    expect(reads).toBe(1);
  });
});

describe('the key connect', () => {
  test('connects a key sign-in: 201 with the connection and the account, the row of its kind, the key sealed', async () => {
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
    const response = await connectKey(t.send);
    const { connection, account } = await response.json() as { connection: string; account: unknown };
    expect([response.status, account]).toEqual([201, { id: 'kit-account', name: 'kit-name' }]);
    expect(await t.store.connections.get(connection)).toEqual({ id: connection, ...ALICE, provider: 'linear', kind: 'key',
      account: { id: 'kit-account', name: 'kit-name' }, values: {} });
    expectNoSecret(JSON.stringify(await t.store.connections.read(connection)));
  });

  test('a refused key is 401 rejected and a missing one 400, keeping nothing', async () => {
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
    const bad = await connectKey(t.send, 'kit-key-two');
    expect([bad.status, await bad.json()]).toEqual([401, { error: 'rejected' }]);
    const missing = await t.send('POST', '/connect/linear', { body: { secret: {} } });
    expect([missing.status, await missing.json()]).toEqual([400, { error: 'connect_field_required: apiKey' }]);
    const odd = await t.send('POST', '/connect/linear', { body: { secret: null, values: 'x' } });
    expect([odd.status, await odd.json()]).toEqual([400, { error: 'connect_field_required: apiKey' }]);
    expect(await t.store.connections.list(ALICE.tenantId, ALICE.ownerId)).toEqual([]);
  });

  const refusals: [string, Parameters<ReturnType<typeof setup>['send']>[2] & { path?: string }, number, string][] = [
    ['no Origin', { origin: null }, 403, 'origin_refused'],
    ['an Origin of another site', { origin: 'https://evil.test' }, 403, 'origin_refused'],
    ['an Origin of null', { origin: 'null' }, 403, 'origin_refused'],
    ['an Origin on another scheme', { origin: 'http://app.example.test' }, 403, 'origin_refused'],
    ['an Origin on another port', { origin: 'https://app.example.test:8443' }, 403, 'origin_refused'],
    ['an Origin of a subdomain', { origin: 'https://x.app.example.test' }, 403, 'origin_refused'],
    ['an Origin sent twice', { origin: `${ORIGIN}, ${ORIGIN}` }, 403, 'origin_refused'],
    ['text/plain', { type: 'text/plain' }, 415, 'json_required'],
    ['a form', { type: 'application/x-www-form-urlencoded' }, 415, 'json_required'],
    ['a JSON patch', { type: 'application/json-patch+json' }, 415, 'json_required'],
    ['no session', { owner: null }, 401, 'unauthenticated'],
    ['an unknown entry', { path: '/connect/kit-unknown' }, 404, 'provider_unknown'],
    ['a prototype key', { path: '/connect/__proto__' }, 404, 'provider_unknown'],
    ['constructor', { path: '/connect/constructor' }, 404, 'provider_unknown'],
  ];
  for (const [name, { path = '/connect/linear', ...options }, status, code] of refusals) {
    test(`${name} is ${String(status)}, with zero requests, zero rows and the body unread`, async () => {
      const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
      const response = await t.send('POST', path, { body: { secret: { apiKey: KEY } }, ...options });
      expect([response.status, await response.json()]).toEqual([status, { error: code }]);
      expect([t.calls.length, response.request.bodyUsed, await t.store.connections.list(ALICE.tenantId, ALICE.ownerId)]).toEqual([0, false, []]);
      if (status === 403) expect(t.user).not.toHaveBeenCalled();
    });
  }

  test('the Origin is the base URL\'s, never the request\'s own host', async () => {
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
    const forged = new Request('https://evil.test/api/integrations/connect/linear', { method: 'POST',
      headers: { origin: 'https://evil.test', 'content-type': 'application/json', 'x-kit-owner': 'tenant-a:alice' },
      body: JSON.stringify({ secret: { apiKey: KEY } }) });
    expect((await t.app.handler(forged)).status).toBe(403);
    expect(t.calls).toHaveLength(0);
  });

  test('a body past 1 MiB is 413 and a body that is no JSON 400, with zero requests and zero rows', async () => {
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
    const large = await t.send('POST', '/connect/linear', { body: `"${'x'.repeat(1024 * 1024 - 1)}"` });
    const broken = await t.send('POST', '/connect/linear', { body: '{not json' });
    const array = await t.send('POST', '/connect/linear', { body: '[]' });
    const charset = await t.send('POST', '/connect/linear', { body: { secret: { apiKey: KEY } }, type: 'application/json; charset=utf-8' });
    expect([large.status, await large.json(), broken.status, await broken.json(), array.status, charset.status])
      .toEqual([413, { error: 'body_too_large' }, 400, { error: 'invalid_json' }, 400, 201]);
    expect(t.calls.filter(call => call.headers.authorization === KEY)).toHaveLength(1);
  });

  test('a second connect of the same account keeps its connection, and the next call sends the second key', async () => {
    // One provider, two keys of one account: the answer chosen by the key the request carries.
    const one = respondFrom(fakeProvider(linearKey, { key: KEY }));
    const two = respondFrom(fakeProvider(linearKey, { key: 'kit-key-two' }));
    const t = setup([linearKey], [{ url: () => true, respond: async request => (await (request.headers.get('authorization') === 'kit-key-two' ? two : one)(request)) ?? Response.error() }]);
    const first = await (await connectKey(t.send)).json() as { connection: string };
    const second = await (await connectKey(t.send, 'kit-key-two')).json() as { connection: string };
    expect(second.connection).toBe(first.connection);
    expect(await t.store.connections.list(ALICE.tenantId, ALICE.ownerId)).toHaveLength(1);
    const api = await t.app.open(linearKey, first.connection, ALICE);
    await api?.issues.get({ id: 'kit-1' });
    expect(t.calls.at(-1)?.headers.authorization).toBe('kit-key-two');
  });

  test('the same account id on two typed hosts is two connections, each key sent to its own host alone', async () => {
    const hostA = { ...kitValues(gitlabKey), host: 'a.gitlab.kit.test' };
    const hostB = { ...kitValues(gitlabKey), host: 'b.gitlab.kit.test' };
    const t = setup([gitlabKey], [...fakeProvider(gitlabKey, { key: KEY, values: hostA }), ...fakeProvider(gitlabKey, { key: 'kit-key-two', values: hostB })]);
    const connect = (key: string, values: Record<string, string>) => t.send('POST', '/connect/gitlab', { body: { secret: { accessToken: key }, values } });
    const a = await (await connect(KEY, hostA)).json() as { connection: string };
    const b = await (await connect('kit-key-two', hostB)).json() as { connection: string };
    expect(a.connection).not.toBe(b.connection);
    const before = t.calls.length;
    await (await t.app.open(gitlabKey, a.connection, ALICE))?.json('/user');
    expect(t.calls.slice(before).map(call => [new URL(call.url).hostname, call.headers['private-token']])).toEqual([['a.gitlab.kit.test', KEY]]);
  });
});

describe('the providers and connections routes', () => {
  test('the providers list: the configured entries, each with its sign-in kind and fields, 401 without a session', async () => {
    const t = setup([linear, zoominfo]);
    const response = await t.send('GET', '/providers');
    const list = await response.json() as { id: string; kind: string; fields: unknown[] }[];
    expect(list.map(({ id, kind, fields }) => [id, kind, fields.length])).toEqual([['linear', 'oauth2', 0], ['zoominfo', 'token', zoominfo.fields.length]]);
    expect((await t.send('GET', '/providers', { owner: null })).status).toBe(401);
  });

  test('the connections list is the owner\'s alone, with no values and no secret', async () => {
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
    const { connection } = await (await connectKey(t.send)).json() as { connection: string };
    await connectKey(t.send, KEY, BOB);
    const mine = await t.send('GET', '/connections');
    expect(await mine.json()).toEqual([{ id: connection, provider: 'linear', kind: 'key', account: { id: 'kit-account', name: 'kit-name' } }]);
    expect((await t.send('GET', '/connections', { owner: null })).status).toBe(401);
  });

  test('another owner\'s DELETE is 404 with nothing read or sent, and the row stays', async () => {
    const t = setup([linear], fakeProvider(linear, { key: KEY, client: CLIENT }));
    const connection = await t.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
    const read = vi.spyOn(t.store.connections, 'read');
    for (const owner of [BOB, { tenantId: 'tenant-b', ownerId: 'alice' }]) {
      const response = await t.send('DELETE', `/connections/${connection}`, { owner });
      expect([response.status, await response.json()]).toEqual([404, { error: 'connection_unknown' }]);
    }
    expect([t.calls.length, read.mock.calls.length, (await t.store.connections.get(connection))?.id]).toEqual([0, 0, connection]);
    expect((await t.send('DELETE', `/connections/${connection}`, { origin: null })).status).toBe(403);
    expect(await t.store.connections.get(connection)).not.toBeNull();
  });

  test('the owner\'s DELETE of an OAuth 2 connection revokes its grant once, then removes it', async () => {
    const t = setup([linear], fakeProvider(linear, { key: KEY, client: CLIENT }));
    const connection = await t.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
    const response = await t.send('DELETE', `/connections/${connection}`);
    expect([response.status, t.calls.map(call => new URL(call.url).pathname), await t.store.connections.get(connection)]).toEqual([204, ['/oauth/revoke'], null]);
    expect(t.revokeFailures).toEqual([]);
  });

  test('a revoke the provider refuses is reported once, and the connection is still removed', async () => {
    const t = setup([linear], [{ url: /\/oauth\/revoke$/u, respond: () => new Response(null, { status: 500 }) }, ...fakeProvider(linear, { key: KEY, client: CLIENT })]);
    const connection = await t.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
    expect((await t.send('DELETE', `/connections/${connection}`)).status).toBe(204);
    expect([await t.store.connections.get(connection), t.revokeFailures.length, t.revokeFailures[0] instanceof ProviderHttpError]).toEqual([null, 1, true]);
  });

  test('an unknown path, method or entry is 404 route_unknown', async () => {
    const t = setup([linearKey]);
    for (const [method, path] of [['GET', '/nothing'], ['POST', '/providers'], ['GET', '/connect/linear'], ['GET', '/providers/'],
      ['GET', '/connections/x/y'], ['GET', '/%E0%A4%A']] as const) {
      const response = await t.send(method, path);
      expect([method, path, response.status, await response.json()]).toEqual([method, path, 404, { error: 'route_unknown' }]);
    }
    const outside = await t.app.handler(new Request('https://app.example.test/other/providers', { headers: { 'x-kit-owner': 'tenant-a:alice' } }));
    expect(outside.status).toBe(404);
  });
});

describe('open and disconnect', () => {
  test('open answers a typed client whose call carries the key, and null for another owner, tenant or entry', async () => {
    const t = setup([linearKey, zoominfo], fakeProvider(linearKey, { key: KEY }));
    const { connection } = await (await connectKey(t.send)).json() as { connection: string };
    const api = await t.app.open(linearKey, connection, ALICE);
    expect(await api?.issues.get({ id: 'kit-1' })).toBeDefined();
    expect(t.calls.at(-1)?.headers.authorization).toBe(KEY);
    const before = t.calls.length;
    for (const [entry, id, owner] of [[linearKey, randomUUID(), ALICE], [linearKey, connection, BOB], [linearKey, connection, { tenantId: 'tenant-b', ownerId: 'alice' }],
      [zoominfo, connection, ALICE]] as const) {
      expect(await t.app.open(entry, id, owner)).toBeNull();
    }
    expect(t.calls.length).toBe(before);
  });

  test('open of an entry not configured throws before the store is read; a key connection under an OAuth 2 narrowing throws, sending nothing', async () => {
    const t = setup([signInWith(linear, 'oauth2')], fakeProvider(linearKey, { key: KEY }));
    const get = vi.spyOn(t.store.connections, 'get');
    await expect(t.app.open(github, 'any', ALICE)).rejects.toThrow(new TypeError('provider_unknown: github'));
    expect(get).not.toHaveBeenCalled();
    const id = randomUUID();
    const vault = createVault({ tenantKeys: t.store.tenantKeys, keys: keySource({ 1: randomBytes(32) }) });
    const row: NewConnection = { id, ...ALICE, provider: 'linear', kind: 'key', account: null, values: {}, accountKey: null, sealed: await vault.seal(ALICE.tenantId, id, { apiKey: KEY }) };
    await t.store.connections.insert(row);
    const read = vi.spyOn(t.store.connections, 'read');
    await expect(t.app.open(linear, id, ALICE)).rejects.toThrow(new TypeError('sign_in_unknown: linear key'));
    expect([t.calls.length, read.mock.calls.length]).toEqual([0, 0]);
  });

  test('open on an expiring grant refreshes it once, under the lock on the keys', async () => {
    const order: string[] = [];
    const keys = memoryKeys();
    const watched = { add: (key: string, value: string, ttl: number) => { order.push(`add ${key.split(':')[0] ?? ''}`); return keys.add(key, value, ttl); },
      take: (key: string, value?: string) => { order.push(`take ${key.split(':')[0] ?? ''}`); return keys.take(key, value); } };
    const routes = fakeProvider(linear, { key: KEY, client: CLIENT });
    const t = setup([linear], [{ url: /\/oauth\/token$/u, respond: request => { order.push('refresh'); return respondFrom(routes)(request).then(answer => answer ?? Response.error()); } }, ...routes],
      { keys: watched });
    const connection = await t.keepGrant(ALICE, { accessToken: 'kit-old', refreshToken: 'kit-refresh', expiresAt: new Date(Date.now() - 1000).toISOString() });
    const api = await t.app.open(linear, connection, ALICE);
    await api?.issues.get({ id: 'kit-1' });
    expect(order).toEqual(['add lock', 'refresh', 'take lock']);
    expect(t.calls.at(-1)?.headers.authorization).toBe(`Bearer ${KEY}`);
    expect((await t.store.connections.read(connection))?.version).toBe(2);
  });

  test('a token connection opened once asks for one token while it lives, over two calls', async () => {
    const values = kitValues(zoominfo);
    const t = setup([zoominfo], fakeProvider(zoominfo, { key: KEY, values }));
    const { connection } = await (await t.send('POST', '/connect/zoominfo', { body: { secret: { clientSecret: KEY }, values } })).json() as { connection: string };
    const before = t.calls.length;
    const api = await t.app.open(zoominfo, connection, ALICE);
    const search = { data: { type: 'CompanySearch', attributes: {} } };
    for (let call = 0; call < 2; call += 1) await api?.companies.search(search)[Symbol.asyncIterator]().next();
    expect(t.calls.slice(before).filter(call => call.url.endsWith('/oauth/v1/token'))).toHaveLength(1);
  });

  test('disconnect answers false for another owner, reading and sending nothing', async () => {
    const t = setup([linear], fakeProvider(linear, { key: KEY, client: CLIENT }));
    const connection = await t.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
    const read = vi.spyOn(t.store.connections, 'read');
    expect([await t.app.disconnect(connection, BOB), await t.app.disconnect(randomUUID(), ALICE)]).toEqual([false, false]);
    expect([read.mock.calls.length, t.calls.length]).toEqual([0, 0]);
    expect(await t.app.disconnect(connection, ALICE)).toBe(true);
  });
});

describe('errorResponse', () => {
  test('a provider error answers its code alone, with its status', async () => {
    const statuses = { rejected: 401, rate_limited: 429, not_found: 404, unavailable: 502, request_failed: 502, invalid_response: 502 } as const;
    for (const [code, status] of Object.entries(statuses)) {
      const response = errorResponse(new ProviderHttpError(code as keyof typeof statuses, 500, 'kit-secret in a detail'));
      expect([response.status, await response.json(), response.headers.get('cache-control')]).toEqual([status, { error: code }, 'no-store']);
    }
    const limited = errorResponse(new ProviderHttpError('rate_limited', 429, null, { retryAfterMs: 1500 }));
    expect(limited.headers.get('retry-after')).toBe('2');
  });

  test('a library TypeError answers its code; any other error is thrown to the app', async () => {
    const refused = errorResponse(new TypeError('base_value_invalid: gitlab {host}'));
    expect([refused.status, await refused.json()]).toEqual([400, { error: 'base_value_invalid: gitlab {host}' }]);
    for (const error of [new Error('store down'), new TypeError("Cannot read properties of undefined (reading 'kit-secret')"), 'text']) {
      expect(() => errorResponse(error)).toThrow();
    }
  });

  test('a store that fails during the key connect is thrown to the app, never answered', async () => {
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
    vi.spyOn(t.store.connections, 'insert').mockRejectedValue(new Error('store down'));
    await expect(connectKey(t.send)).rejects.toThrow('store down');
  });
});
