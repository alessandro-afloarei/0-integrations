import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, test, vi } from 'vitest';
import { signInWith, type Entry } from './catalogue.js';
import { amazons3 } from './catalogue/amazons3.js';
import { clover } from './catalogue/clover.js';
import { cronofy } from './catalogue/cronofy.js';
import { fastspring } from './catalogue/fastspring.js';
import { github } from './catalogue/github.js';
import { gitlab } from './catalogue/gitlab.js';
import { kustomeruser } from './catalogue/kustomeruser.js';
import { linear } from './catalogue/linear.js';
import { mattermost } from './catalogue/mattermost.js';
import { pydio } from './catalogue/pydio.js';
import { quickbooks } from './catalogue/quickbooks.js';
import { remote } from './catalogue/remote.js';
import { shipbob } from './catalogue/shipbob.js';
import { shopify } from './catalogue/shopify.js';
import { slack } from './catalogue/slack.js';
import { square } from './catalogue/square.js';
import { timely } from './catalogue/timely.js';
import { typeform } from './catalogue/typeform.js';
import { zendesk } from './catalogue/zendesk.js';
import { zettle } from './catalogue/zettle.js';
import { zohobooks } from './catalogue/zohobooks.js';
import { zoominfo } from './catalogue/zoominfo.js';
import type { Keys } from './credentials.js';
import { ProviderHttpError, SecretUnavailable } from './errors.js';
import { errorResponse, integrations, type Delivery, type IntegrationsConfig, type Owner } from './handler.js';
import type { Grant } from './oauth.js';
import { fakeDelivery, fakeFetch, fakeProvider, kitValues, memoryKeys, memoryStore, respondFrom, type Route } from './testing.js';
import { createVault, keySource, type NewConnection, type Sealed } from './vault.js';

const BASE = 'https://app.example.test/api/integrations';
const ORIGIN = 'https://app.example.test';
const FORM = 'application/x-www-form-urlencoded';
const ALICE: Owner = { tenantId: 'tenant-a', ownerId: 'alice' };
const BOB: Owner = { tenantId: 'tenant-a', ownerId: 'bob' };
const KEY = 'kit-good-key';
const CLIENT = { clientId: 'kit-client', clientSecret: 'kit-secret' };
const linearKey = signInWith(linear, 'key');
/** Cronofy's data centre, the app's own, as an entry that declared no default for it. */
const cronofyNoDefault = { ...cronofy, fields: cronofy.fields.map(field => ({ ...field, default: undefined })) } as unknown as Entry;
/** Cronofy's data centre as an app's own entry might declare it, `optional` beside `app`. */
const cronofyOptional = { ...cronofy, fields: cronofy.fields.map(field => ({ ...field, default: undefined, choices: undefined, optional: true })) } as unknown as Entry;
/** An app's own entry, key sign-in first, whose key reads a field marked `app`. */
const keyReadsApp: Entry = { id: 'k', name: 'K', http: { baseUrl: 'https://api.k.test' }, auth: [{ kind: 'key' }],
  fields: [{ name: 'apiKey', title: 'Key', secret: true }, { name: 'region', title: 'Region', app: true }] };
const gitlabKey = signInWith(gitlab, 'key');
/** Every secret of these tests, each searched for in every answer, raw, base64 and hex. */
const SECRETS = [KEY, 'kit-key-two', 'kit-secret', 'kit-refresh', 'kit-token', 'kit-code'];

/** A handler over a memory store and memory keys, its session read from `x-kit-owner` (`tenant:owner`). */
function setup(entries: readonly Entry[], routes: readonly Route[] = [], extra: Partial<IntegrationsConfig> = {}) {
  const { fetch, calls } = fakeFetch(routes);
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
  async function send(method: string, path: string, options: { owner?: Owner | null; origin?: string | null; body?: unknown; type?: string; cookie?: string } = {}) {
    const { owner = ALICE, origin = ORIGIN, body, type = 'application/json', cookie } = options;
    const headers = new Headers();
    if (origin !== null) headers.set('origin', origin);
    if (owner !== null) headers.set('x-kit-owner', `${owner.tenantId}:${owner.ownerId}`);
    if (body !== undefined) headers.set('content-type', type);
    if (cookie !== undefined) headers.set('cookie', cookie);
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
  return { app, send, store, keys, source, fetch, calls, user, revokeFailures, keepGrant };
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
    ['a key source writing format 1', { keySource: { ...keySource({ 1: randomBytes(32) }), writeFormat: 1 } }, 'key_format_unsupported'],
    ['an entry twice', { entries: [linearKey, linearKey] }, 'entry_duplicate: linear'],
    ['an OAuth 2 entry with no client', { entries: [linear] }, 'oauth_client_missing: linear'],
    ['an OAuth 2 entry whose client is inherited', { entries: [linear], oauth: Object.create({ linear: { client: CLIENT } }) as Record<string, never> },
      'oauth_client_missing: linear'],
    // A host with no pattern is the app's alone: the person can never give it, so the config must.
    ['Mattermost with no host', { entries: [mattermost], oauth: { mattermost: { client: CLIENT } } }, 'oauth_value_missing: mattermost host'],
    ['Pydio Cells with no host', { entries: [pydio], oauth: { pydio: { client: CLIENT, values: { other: 'x' } } } }, 'oauth_value_missing: pydio host'],
    ['Mattermost with an empty host', { entries: [mattermost], oauth: { mattermost: { client: CLIENT, values: { host: '' } } } }, 'oauth_value_missing: mattermost host'],
    // A required field pinned empty would land connect_field_required on every person: the app's mistake, thrown here.
    ['Shopify with an empty shop', { entries: [shopify], oauth: { shopify: { client: CLIENT, values: { shop: '' } } } }, 'oauth_value_missing: shopify shop'],
    // A pin of spaces alone is as empty to the engine, which reads a blank value as none.
    ['Shopify with a blank shop', { entries: [shopify], oauth: { shopify: { client: CLIENT, values: { shop: '   ' } } } }, 'oauth_value_missing: shopify shop'],
    ['Mattermost with a blank host', { entries: [mattermost], oauth: { mattermost: { client: CLIENT, values: { host: ' ' } } } }, 'oauth_value_missing: mattermost host'],
    // A field only the app sets, with no default: no person can give it, so the config must.
    ...([['no', undefined], ['an empty', ''], ['a blank', '  ']] as const).map(([what, apiHost]): [string, Partial<IntegrationsConfig>, string] => [
      `Cronofy without its default and with ${what} data centre`, { entries: [cronofyNoDefault],
        oauth: { cronofy: { client: CLIENT, ...apiHost !== undefined && { values: { apiHost } } } } }, 'oauth_value_missing: cronofy apiHost']),
    // The app's own entry with a field only the app sets in the wrong place: refused here, before a person is offered it.
    ...([['unset', undefined], ['empty', ''], ['blank', ' '], ['pinned', 'api.cronofy.com']] as const).map(([how, apiHost]): [string, Partial<IntegrationsConfig>, string] => [
      `an own entry whose field only the app sets is optional, ${how}`, { entries: [cronofyOptional],
        oauth: { cronofy: { client: CLIENT, ...apiHost !== undefined && { values: { apiHost } } } } }, 'app_field_unplaced: cronofy']),
    ['an own entry whose key sign-in reads a field only the app sets', { entries: [keyReadsApp] }, 'app_field_unplaced: k'],
  ];
  for (const [name, change, code] of cases) {
    test(name, () => {
      expect(() => integrations({ ...valid(), ...change })).toThrow(new TypeError(code));
    });
  }

  test('the config is copied: a later change to its OAuth clients changes nothing', async () => {
    const oauth = { linear: { client: { ...CLIENT } } };
    const app = integrations({ ...valid(), entries: [linear], user: () => Promise.resolve(ALICE), oauth });
    oauth.linear.client.clientId = 'kit-changed';
    const start = await app.handler(new Request(`${BASE}/connect/linear`, { method: 'POST', headers: { origin: ORIGIN } }));
    expect(new URL(start.headers.get('location') ?? '').searchParams.get('client_id')).toBe(CLIENT.clientId);
  });

  test('a host with no pattern set by the config, or one with a default, is taken', () => {
    expect(() => integrations({ ...valid(), entries: [mattermost, gitlab], oauth: { mattermost: { client: CLIENT, values: { host: 'chat.kit.test' } }, gitlab: { client: CLIENT } } }))
      .not.toThrow();
  });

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
    expect([missing.status, await missing.json()]).toEqual([400, { error: 'connect_field_required', field: 'apiKey' }]);
    const odd = await t.send('POST', '/connect/linear', { body: { secret: null, values: 'x' } });
    expect([odd.status, await odd.json()]).toEqual([400, { error: 'connect_field_required', field: 'apiKey' }]);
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
    // Two Content-Type headers reach the handler joined by a comma: one body has one type.
    ['JSON beside a second type', { type: 'application/json, text/plain' }, 415, 'json_required'],
    ['JSON with a charset beside a second type', { type: 'application/json; charset=utf-8, text/plain' }, 415, 'json_required'],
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

  test('a typed plain value its header cannot carry is 400 header_value_invalid; a key with a line break or a NUL is 502 request_failed as the request is built; nothing sent or kept', async () => {
    const t = setup([linearKey, amazons3]);
    const typed = await t.send('POST', '/connect/amazons3', { body: { secret: { secretAccessKey: KEY }, values: { ...kitValues(amazons3), accessKeyId: 'AKIA\r\nX' } } });
    expect([typed.status, await typed.json()]).toEqual([400, { error: 'header_value_invalid' }]);
    for (const key of [`${KEY}\r\nx-kit: 1`, `${KEY}\u0000`]) {
      const pasted = await connectKey(t.send, key);
      expect([pasted.status, await pasted.json()]).toEqual([502, { error: 'request_failed' }]);
    }
    expect([t.calls.length, await t.store.connections.list(ALICE.tenantId, ALICE.ownerId)]).toEqual([0, []]);
  });

  test('a field the engine refuses is named, as the entry declares it: left blank, off its choices, or no text; nothing sent or kept', async () => {
    const t = setup([amazons3]);
    const values = kitValues(amazons3);
    const cases: [unknown, string, string][] = [
      [{ secret: {}, values }, 'connect_field_required', 'secretAccessKey'],
      [{ secret: { secretAccessKey: 7 }, values }, 'connect_field_invalid', 'secretAccessKey'],
      [{ secret: { secretAccessKey: KEY }, values: { ...values, bucket: ' ' } }, 'connect_field_required', 'bucket'],
      [{ secret: { secretAccessKey: KEY }, values: { ...values, accessKeyId: 7 } }, 'connect_field_invalid', 'accessKeyId'],
    ];
    for (const [body, error, field] of cases) {
      const answer = await t.send('POST', '/connect/amazons3', { body });
      expect([answer.status, await answer.text()]).toEqual([400, JSON.stringify({ error, field })]);
    }
    expect([t.calls.length, await t.store.connections.list(ALICE.tenantId, ALICE.ownerId)]).toEqual([0, []]);
  });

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

  test('a session object\'s other fields never reach a row: two people connect and reconnect, each keeping their own id and key', async () => {
    const one = respondFrom(fakeProvider(linearKey, { key: KEY }));
    const two = respondFrom(fakeProvider(linearKey, { key: 'kit-key-two' }));
    // `user()` answers the app's whole session object, as `request => session(request)` does.
    const t = setup([linearKey], [{ url: () => true, respond: async request => (await (request.headers.get('authorization') === 'kit-key-two' ? two : one)(request)) ?? Response.error() }],
      { user: request => {
        const [tenantId = '', ownerId = ''] = (request.headers.get('x-kit-owner') ?? '').split(':');
        return Promise.resolve({ tenantId, ownerId, id: 'kit-session', kind: 'key', sealed: { ciphertext: 'kit' }, provider: 'other', version: 9 });
      } });
    const connectionOf = async (key: string, owner: Owner) => (await (await connectKey(t.send, key, owner)).json() as { connection: string }).connection;
    const alice = await connectionOf(KEY, ALICE);
    const bob = await connectionOf('kit-key-two', BOB);
    expect(await connectionOf(KEY, ALICE)).toBe(alice);
    expect(new Set([alice, bob, 'kit-session']).size).toBe(3);
    for (const [connection, owner, key] of [[alice, ALICE, KEY], [bob, BOB, 'kit-key-two']] as const) {
      expect(await t.store.connections.get(connection)).toEqual({ id: connection, ...owner, provider: 'linear', kind: 'key', account: { id: 'kit-account', name: 'kit-name' }, values: {} });
      await (await t.app.open(linearKey, connection, owner))?.issues.get({ id: 'kit-1' });
      expect(t.calls.at(-1)?.headers.authorization).toBe(key);
    }
  });

  test('the session\'s two ids are read once: a session whose ids change on each read connects and disconnects for its first answer', async () => {
    /** A session whose each id answers Alice's on its first read and another's on every later one. */
    const shifting = () => {
      const reads = { tenantId: 0, ownerId: 0 };
      const read = (name: keyof Owner, other: string) => { reads[name] += 1; return reads[name] === 1 ? ALICE[name] : other; };
      return { get tenantId() { return read('tenantId', 'tenant-x'); }, get ownerId() { return read('ownerId', 'mallory'); } };
    };
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }), { user: () => Promise.resolve(shifting()) });
    const { connection } = await (await connectKey(t.send)).json() as { connection: string };
    expect(await t.store.connections.get(connection)).toMatchObject(ALICE);
    await (await t.app.open(linearKey, connection, ALICE))?.issues.get({ id: 'kit-1' });
    expect(t.calls.at(-1)?.headers.authorization).toBe(KEY);
    expect([(await t.send('GET', '/connections')).status, (await t.send('DELETE', `/connections/${connection}`)).status]).toEqual([200, 204]);
    expect(await t.store.connections.get(connection)).toBeNull();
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

  test('the providers list: an OAuth 2 entry\'s fields are those a person gives, as declared; a pinned one and a host with no pattern never, nor any config value', async () => {
    const fieldsOf = async (oauth: NonNullable<IntegrationsConfig['oauth']>) => {
      const t = setup([linear, shopify, cronofy, gitlab], [], { oauth });
      const text = await (await t.send('GET', '/providers')).text();
      expect([text.includes('kit-client'), text.includes('kit-own')]).toEqual([false, false]);
      return (JSON.parse(text) as { id: string; fields: unknown[] }[]).map(({ id, fields }) => [id, fields]);
    };
    const clients = { linear: { client: CLIENT }, shopify: { client: CLIENT }, gitlab: { client: CLIENT } };
    expect(await fieldsOf({ ...clients, cronofy: { client: CLIENT, values: { apiHost: 'api-de.cronofy.com' } }, gitlab: { client: CLIENT, values: { host: 'kit-own.gitlab.test' } } }))
      .toEqual([['linear', []], ['shopify', shopify.fields], ['cronofy', []], ['gitlab', []]]);
    // Cronofy's data centre is the app's own registration (`app`): never listed, pinned or not.
    expect(await fieldsOf({ ...clients, cronofy: { client: CLIENT } })).toEqual([['linear', []], ['shopify', shopify.fields], ['cronofy', []], ['gitlab', []]]);
  });

  test('the providers list: a key sign-in lists its own fields, where the OAuth 2 sign-in of the same entry lists no field only the app sets', async () => {
    const t = setup([signInWith(square, 'key')]);
    expect((await (await t.send('GET', '/providers')).json() as { fields: unknown[] }[]).map(listed => listed.fields)).toEqual([square.auth[1].fields]);
    const oauth = setup([square], [], { oauth: { square: { client: CLIENT } } });
    expect((await (await oauth.send('GET', '/providers')).json() as { fields: unknown[] }[]).map(listed => listed.fields)).toEqual([[]]);
    // Remote's environment: the person's for the API token, the app's for the OAuth 2 sign-in.
    const remoteKey = setup([signInWith(remote, 'key')]);
    expect((await (await remoteKey.send('GET', '/providers')).json() as { fields: unknown[] }[]).map(listed => listed.fields)).toEqual([remote.auth[1].fields]);
    const remoteOauth = setup([remote], [], { oauth: { remote: { client: CLIENT } } });
    expect((await (await remoteOauth.send('GET', '/providers')).json() as { fields: unknown[] }[]).map(listed => listed.fields)).toEqual([[]]);
  });

  test('a key sign-in takes the environment its OAuth 2 sign-in leaves to the app: Remote\'s sandbox token is kept with the sandbox host', async () => {
    const remoteKey = signInWith(remote, 'key');
    const sandbox = { host: 'gateway.remote-sandbox.com' };
    const t = setup([remoteKey], fakeProvider(remoteKey, { key: KEY, values: sandbox }));
    const answer = await t.send('POST', '/connect/remote', { body: { secret: { apiToken: KEY }, values: sandbox } });
    expect(answer.status).toBe(201);
    expect((await t.store.connections.list(ALICE.tenantId, ALICE.ownerId)).map(row => row.values)).toEqual([sandbox]);
    expect(t.calls.map(call => new URL(call.url).host)).toEqual(['gateway.remote-sandbox.com']);
  });

  test('the providers list: an OAuth 2 sign-in\'s consent line as the entry declares it; none where it declares none, nor on a key or token sign-in', async () => {
    const listOf = async (entries: readonly Entry[]) => {
      const t = setup(entries, [], { oauth: { linear: { client: CLIENT }, shopify: { client: CLIENT } } });
      return (await (await t.send('GET', '/providers')).json() as Record<string, unknown>[]).map(listed => [listed.id, Object.hasOwn(listed, 'help'), listed.help]);
    };
    expect(shopify.auth[0].help.length).toBeGreaterThan(0);
    expect(await listOf([shopify, linear, zoominfo, amazons3])).toEqual([['shopify', true, shopify.auth[0].help], ['linear', false, undefined],
      ['zoominfo', false, undefined], ['amazons3', false, undefined]]);
    // The key sign-in of an entry whose OAuth 2 sign-in has a consent line.
    expect(await listOf([signInWith(shopify, 'key')])).toEqual([['shopify', false, undefined]]);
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

  test('a DELETE whose grant cannot be read is thrown, the same object: nothing revoked, reported or removed', async () => {
    const t = setup([linear], fakeProvider(linear, { key: KEY, client: CLIENT }));
    const connection = await t.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
    const down = new Error('store down');
    vi.spyOn(t.store.connections, 'read').mockRejectedValue(down);
    await expect(t.send('DELETE', `/connections/${connection}`)).rejects.toBe(down);
    expect([t.calls.length, t.revokeFailures.length, (await t.store.connections.get(connection))?.id]).toEqual([0, 0, connection]);
  });

  test('a DELETE of an OAuth 2 connection whose entry or sign-in is no longer configured removes it for its owner alone, the revoke reported, nothing sent', async () => {
    for (const [entries, code] of [[[github], 'provider_unknown: linear'], [[linearKey], 'sign_in_unknown: linear oauth2']] as const) {
      const saved = setup([linear], fakeProvider(linear, { key: KEY, client: CLIENT }));
      const connection = await saved.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
      // The same stores under a config that no longer has linear's OAuth 2 sign-in.
      const reported: unknown[] = [];
      const later = integrations({ entries, baseUrl: BASE, store: saved.store, keys: saved.keys, keySource: saved.source, user: saved.user,
        returnTo: '/settings', onRevokeFailed: error => { reported.push(error); }, oauth: { github: { client: CLIENT } }, fetch: saved.fetch });
      const remove = (owner: Owner) => later.handler(new Request(`${BASE}/connections/${connection}`,
        { method: 'DELETE', headers: { origin: ORIGIN, 'x-kit-owner': `${owner.tenantId}:${owner.ownerId}` } }));
      const theirs = await remove(BOB);
      expect([theirs.status, await theirs.json(), reported.length, (await saved.store.connections.get(connection))?.id]).toEqual([404, { error: 'connection_unknown' }, 0, connection]);
      expect([(await remove(ALICE)).status, await saved.store.connections.get(connection), saved.calls.length]).toEqual([204, null, 0]);
      expect([reported, reported[0] instanceof TypeError]).toEqual([[new TypeError(code)], true]);
    }
  });

  test('a DELETE of an OAuth 2 connection whose sign-in is configured but its client is not removes it, the revoke reported, nothing sent', async () => {
    // An app's own entry whose first sign-in is a key: its OAuth 2 client is not required, and here not given.
    const keyFirst: Entry = { ...linear, auth: [linear.auth[1], linear.auth[0]] };
    const t = setup([keyFirst], [], { oauth: {} });
    const grant = { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null };
    const [routed, called] = [await t.keepGrant(ALICE, grant), await t.keepGrant(ALICE, grant)];
    expect((await t.send('DELETE', `/connections/${routed}`)).status).toBe(204);
    expect(await t.app.disconnect(called, ALICE)).toBe(true);
    expect([await t.store.connections.get(routed), await t.store.connections.get(called), t.calls.length, t.revokeFailures])
      .toEqual([null, null, 0, [new TypeError('oauth_client_missing: linear'), new TypeError('oauth_client_missing: linear')]]);
  });

  test('a key connection has no revoke: deleted, configured or not, it reports nothing and sends nothing', async () => {
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
    const { connection } = await (await connectKey(t.send)).json() as { connection: string };
    const { connection: other } = await (await connectKey(t.send, KEY, BOB)).json() as { connection: string };
    const before = t.calls.length;
    expect((await t.send('DELETE', `/connections/${connection}`)).status).toBe(204);
    const later = integrations({ entries: [github], baseUrl: BASE, store: t.store, keys: t.keys, keySource: t.source, user: t.user, returnTo: '/settings',
      onRevokeFailed: error => { t.revokeFailures.push(error); }, oauth: { github: { client: CLIENT } }, fetch: t.fetch });
    expect(await later.disconnect(other, BOB)).toBe(true);
    expect([t.calls.length - before, t.revokeFailures, await t.store.connections.get(connection), await t.store.connections.get(other)]).toEqual([0, [], null, null]);
  });

  test('a hook that throws as an unconfigured connection is deleted has its own error thrown once the row is removed', async () => {
    const hook = new Error('report_failed');
    const t = setup([linearKey], [], { onRevokeFailed: () => { throw hook; } });
    const connection = await t.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
    await expect(t.app.disconnect(connection, ALICE)).rejects.toBe(hook);
    expect([t.calls.length, await t.store.connections.get(connection)]).toEqual([0, null]);
  });

  test('a hook that throws as a revoke fails has its own error thrown once the row is removed', async () => {
    const hook = new TypeError('report_failed');
    const t = setup([linear], [{ url: /\/oauth\/revoke$/u, respond: () => new Response(null, { status: 500 }) }, ...fakeProvider(linear, { key: KEY, client: CLIENT })],
      { onRevokeFailed: () => { throw hook; } });
    const connection = await t.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
    await expect(t.send('DELETE', `/connections/${connection}`)).rejects.toBe(hook);
    expect(await t.store.connections.get(connection)).toBeNull();
  });

  test.each([['zendesk', zendesk, { subdomain: 'acme' }], ['kustomeruser', kustomeruser, { org: 'acme' }], ['zettle', zettle, {}]] as const)(
    'a DELETE of a %s connection whose revoke answers 204 No Content deletes it, nothing reported', async (id, entry, values) => {
      const t = setup([entry], [{ method: 'DELETE', url: /https:/u, respond: () => new Response(null, { status: 204 }) }], { oauth: { [id]: { client: CLIENT } } });
      const connection = randomUUID();
      const vault = createVault({ tenantKeys: t.store.tenantKeys, keys: t.source });
      await t.store.connections.insert({ id: connection, ...ALICE, provider: id, kind: 'oauth2', account: { id: 'kit-account', name: 'kit-name' },
        values, accountKey: null, sealed: await vault.seal(ALICE.tenantId, connection, { accessToken: 'kit-token', refreshToken: 'kit-refresh', expiresAt: null }) });
      expect((await t.send('DELETE', `/connections/${connection}`)).status).toBe(204);
      expect([t.calls.map(call => [call.method, call.headers.authorization]), t.revokeFailures, await t.store.connections.get(connection)])
        .toEqual([[['DELETE', 'Bearer kit-token']], [], null]);
    });

  /** A connection whose sealed grant the vault cannot open: sealed for another connection's id. */
  async function keepUnreadable(t: ReturnType<typeof setup>): Promise<string> {
    const id = randomUUID();
    const vault = createVault({ tenantKeys: t.store.tenantKeys, keys: t.source });
    await t.store.connections.insert({ id, ...ALICE, provider: 'linear', kind: 'oauth2', account: { id: 'kit-account', name: 'kit-name' }, values: {},
      accountKey: null, sealed: await vault.seal(ALICE.tenantId, randomUUID(), { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null }) });
    return id;
  }

  test('a DELETE whose grant the vault cannot open reports `SecretUnavailable` and deletes the connection, nothing sent', async () => {
    const t = setup([linear], fakeProvider(linear, { key: KEY, client: CLIENT }));
    const connection = await keepUnreadable(t);
    expect((await t.send('DELETE', `/connections/${connection}`)).status).toBe(204);
    expect([t.calls.length, t.revokeFailures.length, t.revokeFailures[0] instanceof SecretUnavailable, await t.store.connections.get(connection)])
      .toEqual([0, 1, true, null]);
  });

  test('a hook that throws as an unreadable grant is reported has its own error thrown once the row is removed', async () => {
    const hook = new Error('report_failed');
    const t = setup([linear], fakeProvider(linear, { key: KEY, client: CLIENT }), { onRevokeFailed: () => { throw hook; } });
    const connection = await keepUnreadable(t);
    await expect(t.app.disconnect(connection, ALICE)).rejects.toBe(hook);
    expect([t.calls.length, await t.store.connections.get(connection)]).toEqual([0, null]);
  });

  test('a grant read slower than the budget counts against it: at 10 s `unavailable` reported and the connection deleted, nothing sent after', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      // An app's own fetch that answers whatever its signal says: nothing reaches it once the budget is spent.
      const sent = vi.fn<typeof fetch>(() => Promise.resolve(new Response(null, { status: 200 })));
      const t = setup([linear], [], { fetch: sent });
      const connection = await t.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
      const read = t.store.connections.read.bind(t.store.connections);
      // The store's read answers at 20 s, with the row as it was when asked.
      vi.spyOn(t.store.connections, 'read').mockImplementation(id => { const row = read(id);
        return new Promise(resolve => { setTimeout(() => { resolve(row); }, 20_000); }); });
      const done = t.app.disconnect(connection, ALICE);
      await vi.advanceTimersByTimeAsync(9_999);
      expect([t.revokeFailures.length, (await t.store.connections.get(connection))?.id]).toEqual([0, connection]);
      await vi.advanceTimersByTimeAsync(1);
      expect(await done).toBe(true);
      await vi.advanceTimersByTimeAsync(60_000);
      expect([sent.mock.calls.length, t.revokeFailures, await t.store.connections.get(connection)]).toEqual([0, [new ProviderHttpError('unavailable', null)], null]);
    } finally {
      vi.useRealTimers();
    }
  });

  test('a revoke the provider never answers holds a DELETE 10 s at most: the request aborted, `unavailable` reported, the connection deleted', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const seen: AbortSignal[] = [];
      const hang = { url: /\/oauth\/revoke$/u, respond: (request: Request) => new Promise<Response>((_, reject) => {
        seen.push(request.signal);
        request.signal.addEventListener('abort', () => { reject(new Error('aborted')); }, { once: true });
      }) };
      const t = setup([linear], [hang, ...fakeProvider(linear, { key: KEY, client: CLIENT })]);
      const connection = await t.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
      const done = t.app.disconnect(connection, ALICE);
      await vi.advanceTimersByTimeAsync(9_999);
      expect([seen.length, seen[0]?.aborted, t.revokeFailures.length, (await t.store.connections.get(connection))?.id]).toEqual([1, false, 0, connection]);
      await vi.advanceTimersByTimeAsync(1);
      expect(await done).toBe(true);
      expect([seen[0]?.aborted, t.revokeFailures, await t.store.connections.get(connection)])
        .toEqual([true, [new ProviderHttpError('unavailable', null)], null]);
    } finally {
      vi.useRealTimers();
    }
  });

  test("a revoke is sent once, never again after a wait (Slack's GET `auth.revoke` answering 429, `Retry-After: 50`): its limit reported at once", async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const busy = { url: /https:/u, respond: () => new Response(null, { status: 429, headers: { 'retry-after': '50' } }) };
      const t = setup([slack], [busy], { oauth: { slack: { client: CLIENT } } });
      const connection = randomUUID();
      const vault = createVault({ tenantKeys: t.store.tenantKeys, keys: t.source });
      await t.store.connections.insert({ id: connection, ...ALICE, provider: 'slack', kind: 'oauth2', account: { id: 'kit-account', name: 'kit-name' },
        values: { domain: 'slack.com' }, accountKey: null, sealed: await vault.seal(ALICE.tenantId, connection, { accessToken: 'kit-token', refreshToken: null, expiresAt: null }) });
      expect(await t.app.disconnect(connection, ALICE)).toBe(true);
      await vi.advanceTimersByTimeAsync(60_000);
      expect([t.calls.length, t.revokeFailures, await t.store.connections.get(connection)])
        .toEqual([1, [expect.objectContaining({ code: 'rate_limited', status: 429 })], null]);
    } finally {
      vi.useRealTimers();
    }
  });

  test('a disconnect whose remove failed is resumable: the second removes the row, its failed revoke reported and never blocking', async () => {
    let revokes = 0;
    // The grant revoked by the first; a provider refusing the second revoke of it.
    const revoke = { url: /\/oauth\/revoke$/u, respond: () => { revokes += 1; return new Response(null, { status: revokes === 1 ? 200 : 400 }); } };
    const t = setup([linear], [revoke, ...fakeProvider(linear, { key: KEY, client: CLIENT })]);
    const connection = await t.keepGrant(ALICE, { accessToken: KEY, refreshToken: 'kit-refresh', expiresAt: null });
    const down = new Error('store down');
    vi.spyOn(t.store.connections, 'remove').mockRejectedValueOnce(down);
    await expect(t.app.disconnect(connection, ALICE)).rejects.toBe(down);
    expect([revokes, t.revokeFailures.length, (await t.store.connections.get(connection))?.id]).toEqual([1, 0, connection]);
    expect(await t.app.disconnect(connection, ALICE)).toBe(true);
    expect([revokes, t.revokeFailures.length, t.revokeFailures[0] instanceof ProviderHttpError, await t.store.connections.get(connection)]).toEqual([2, 1, true, null]);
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

  test('open of a key connection reads its key: one stored empty is refused there, nothing sent', async () => {
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
    const id = randomUUID();
    const vault = createVault({ tenantKeys: t.store.tenantKeys, keys: t.source });
    await t.store.connections.insert({ id, ...ALICE, provider: 'linear', kind: 'key', account: null, values: {}, accountKey: null,
      sealed: await vault.seal(ALICE.tenantId, id, { apiKey: '' }) });
    await expect(t.app.open(linearKey, id, ALICE)).rejects.toThrow(SecretUnavailable);
    expect(t.calls).toHaveLength(0);
  });

  test('a connection sealed in format 1 still opens', async () => {
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
    const id = randomUUID();
    const old = createVault({ tenantKeys: t.store.tenantKeys, keys: { ...t.source, writeFormat: 1 } });
    const sealed = await old.seal(ALICE.tenantId, id, { apiKey: KEY });
    await t.store.connections.insert({ id, ...ALICE, provider: 'linear', kind: 'key', account: null, values: {}, accountKey: null, sealed });
    await (await t.app.open(linearKey, id, ALICE))?.issues.get({ id: 'kit-1' });
    expect([sealed.format, t.calls.at(-1)?.headers.authorization]).toEqual([1, KEY]);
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

  test('a token connection opened three times asks for one token; after a reconnect, for a new one; another owner opens nothing', async () => {
    const values = kitValues(zoominfo);
    const t = setup([zoominfo], fakeProvider(zoominfo, { key: KEY, values }));
    const { connection } = await (await t.send('POST', '/connect/zoominfo', { body: { secret: { clientSecret: KEY }, values } })).json() as { connection: string };
    const tokens = () => t.calls.filter(call => call.url.endsWith('/oauth/v1/token')).length;
    const before = tokens();
    const search = { data: { type: 'CompanySearch', attributes: {} } };
    const call = async () => { await (await t.app.open(zoominfo, connection, ALICE))?.companies.search(search)[Symbol.asyncIterator]().next(); };
    for (let time = 0; time < 3; time += 1) await call();
    expect(tokens() - before).toBe(1);
    // A reconnect of the same account: its secret replaced, its version moved.
    const vault = createVault({ tenantKeys: t.store.tenantKeys, keys: t.source });
    const { version = 0 } = await t.store.connections.read(connection) ?? {};
    expect(await t.store.connections.replace(connection, await vault.seal(ALICE.tenantId, connection, { clientSecret: KEY }), version)).toBe(true);
    await call();
    expect(tokens() - before).toBe(2);
    expect(await t.app.open(zoominfo, connection, BOB)).toBeNull();
  });

  test('an older read of a token connection that ends late never replaces the newer source kept', async () => {
    const values = kitValues(zoominfo);
    const t = setup([zoominfo], fakeProvider(zoominfo, { key: KEY, values }));
    const { connection } = await (await t.send('POST', '/connect/zoominfo', { body: { secret: { clientSecret: KEY }, values } })).json() as { connection: string };
    const tokens = () => t.calls.filter(call => call.url.endsWith('/oauth/v1/token')).length;
    const search = { data: { type: 'CompanySearch', attributes: {} } };
    const call = async () => { await (await t.app.open(zoominfo, connection, ALICE))?.companies.search(search)[Symbol.asyncIterator]().next(); };
    // The first open's read held until the secret is replaced and the new version opened.
    const read = t.store.connections.read.bind(t.store.connections);
    let release = () => {};
    let entered = () => {};
    const inside = new Promise<void>(resolve => { entered = resolve; });
    vi.spyOn(t.store.connections, 'read').mockImplementationOnce(async id => {
      const row = await read(id);
      entered();
      await new Promise<void>(resolve => { release = resolve; });
      return row;
    });
    const stale = t.app.open(zoominfo, connection, ALICE);
    await inside;
    const vault = createVault({ tenantKeys: t.store.tenantKeys, keys: t.source });
    const { version = 0 } = await read(connection) ?? {};
    expect(await t.store.connections.replace(connection, await vault.seal(ALICE.tenantId, connection, { clientSecret: KEY }), version)).toBe(true);
    await call();
    const before = tokens();
    release();
    await stale;
    await call();
    expect(tokens()).toBe(before);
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

describe('the OAuth 2 start and callback', () => {
  const COOKIE = '__Host-integrations-connect';
  const CLEAR = `${COOKIE}=; Max-Age=0; Secure; HttpOnly; Path=/; SameSite=Lax`;
  /** A handler for OAuth 2 entries whose keys record every add. */
  function oauthApp(entries: readonly Entry[] = [linear, github], extra: Partial<IntegrationsConfig> = {}, ...values: Record<string, string>[]) {
    const memory = memoryKeys();
    const added: [string, string][] = [];
    const keys: Keys = { add: (key, value, ttl) => { added.push([key, value]); return memory.add(key, value, ttl); }, take: (key, value) => memory.take(key, value) };
    // A provider for each set of values: one shop and another are two hosts of one entry.
    const t = setup(entries, entries.flatMap(entry => (values.length > 0 ? values : [undefined]).flatMap(each => fakeProvider(entry, { key: KEY, client: CLIENT, ...each && { values: each } }))),
      { keys, oauth: Object.fromEntries(entries.map(entry => [entry.id, { client: CLIENT }])), ...extra });
    const exchanges = () => t.calls.filter(call => /\/(?:oauth\/token|access_token|connect\/token)$/u.test(new URL(call.url).pathname)).length;
    const rows = async () => (await Promise.all([ALICE, BOB].map(owner => t.store.connections.list(owner.tenantId, owner.ownerId)))).flat().length;
    return { ...t, memory, added, exchanges, rows };
  }
  /** A start and the consent the provider plays: the callback's path under the base, its state and the state cookie. */
  async function begin(t: Pick<ReturnType<typeof setup>, 'send' | 'fetch'>, id = 'linear', form?: string) {
    const start = await t.send('POST', `/connect/${id}`, form === undefined ? {} : { body: form, type: FORM });
    const back = (await t.fetch(start.headers.get('location') ?? '', { redirect: 'manual' })).headers.get('location') ?? '';
    return { back: back.slice(BASE.length), state: new URL(back).searchParams.get('state') ?? '', cookie: start.headers.get('set-cookie')?.split(';')[0] ?? '' };
  }
  const landing = (response: Response) => [response.status, response.headers.get('location'), response.headers.get('set-cookie')];

  test('the start is a 303 to the provider, its state 256 random bits in a __Host- cookie, nothing sent', async () => {
    const t = oauthApp();
    const start = await t.send('POST', '/connect/linear');
    const authorize = new URL(start.headers.get('location') ?? '');
    const state = authorize.searchParams.get('state') ?? '';
    expect([start.status, authorize.searchParams.get('redirect_uri'), authorize.searchParams.get('code_challenge_method'), /^[\w-]{43}$/u.test(state)])
      .toEqual([303, `${BASE}/callback/linear`, 'S256', true]);
    expect(start.headers.get('set-cookie')).toBe(`${COOKIE}=${state}; Secure; HttpOnly; Path=/; SameSite=Lax`);
    expect([t.calls.length, t.added.map(([key]) => key)]).toEqual([0, [`connect:${state}`]]);
    const form = await oauthApp([shipbob]).send('POST', '/connect/shipbob');
    expect(form.headers.get('set-cookie')).toMatch(new RegExp(`^${COOKIE}=[\\w-]{43}; Secure; HttpOnly; Path=/; SameSite=None$`, 'u'));
    const loopback = integrations({ entries: [linear], baseUrl: 'http://127.0.0.1:4000/integrations', store: memoryStore(), keys: memoryKeys(),
      keySource: keySource({ 1: randomBytes(32) }), user: () => Promise.resolve(ALICE), returnTo: '/', onRevokeFailed: () => undefined, oauth: { linear: { client: CLIENT } } });
    const local = await loopback.handler(new Request('http://127.0.0.1:4000/integrations/connect/linear', { method: 'POST', headers: { origin: 'http://127.0.0.1:4000' } }));
    expect(local.headers.get('set-cookie')).toMatch(/^integrations-connect=[\w-]{43}; HttpOnly; Path=\/; SameSite=Lax$/u);
  });

  test('a start without Origin, without a session, or refused by its config keeps nothing and sends nothing', async () => {
    const t = oauthApp([gitlab], { oauth: { gitlab: { client: CLIENT, values: { host: 'Not A Host' } } } }, { host: 'kit.gitlab.test' });
    const answers = [await t.send('POST', '/connect/gitlab', { origin: null }), await t.send('POST', '/connect/gitlab', { owner: null })];
    expect(await Promise.all(answers.map(async answer => [answer.status, await answer.json()])))
      .toEqual([[403, { error: 'origin_refused' }], [401, { error: 'unauthenticated' }]]);
    expect(landing(await t.send('POST', '/connect/gitlab'))).toEqual([303, `${ORIGIN}/settings?error=base_value_invalid&provider=gitlab`, null]);
    expect([t.added.length, t.calls.length]).toEqual([0, 0]);
  });

  test('the connect in flight is kept sealed: no verifier and no value in any encoding, opened under its own state alone', async () => {
    const values = { host: 'kit-own.gitlab.test' };
    const t = oauthApp([gitlab], { oauth: { gitlab: { client: CLIENT, values } } }, values);
    const { state } = await begin(t, 'gitlab');
    const [[key, stored] = ['', '']] = t.added;
    const { tenantId, sealed } = JSON.parse(stored) as { tenantId: string; sealed: Sealed };
    const vault = createVault({ tenantKeys: t.store.tenantKeys, keys: t.source });
    const pending = await vault.open(tenantId, key, sealed) as { codeVerifier: string; values: Record<string, string> };
    expect([key, tenantId, pending.values, typeof pending.codeVerifier]).toEqual([`connect:${state}`, ALICE.tenantId, values, 'string']);
    for (const secret of [pending.codeVerifier, values.host]) {
      for (const form of [secret, Buffer.from(secret).toString('base64'), Buffer.from(secret).toString('hex')]) expect(stored).not.toContain(form);
    }
    await expect(vault.open(tenantId, 'connect:kit-other-state', sealed)).rejects.toThrow(SecretUnavailable);
  });

  test('a connect in flight moved under another state does not open: the vault refuses it, nothing sent', async () => {
    const t = oauthApp();
    const a = await begin(t);
    const b = await begin(t);
    const value = await t.memory.take(`connect:${a.state}`) ?? '';
    await t.memory.take(`connect:${b.state}`);
    await t.memory.add(`connect:${b.state}`, value, 600);
    // Only the keys store's own contents moved can do this: the vault's refusal is the app's to see.
    await expect(t.send('GET', b.back, { origin: null, cookie: b.cookie })).rejects.toThrow(SecretUnavailable);
    expect([t.exchanges(), await t.rows()]).toEqual([0, 0]);
  });

  test('a kept value that is no JSON is a mismatch, nothing sent', async () => {
    const t = oauthApp();
    const { back, cookie, state } = await begin(t);
    await t.memory.take(`connect:${state}`);
    await t.memory.add(`connect:${state}`, '{not json', 600);
    expect(landing(await t.send('GET', back, { origin: null, cookie }))).toEqual([303, `${ORIGIN}/settings?error=state_mismatch&provider=linear`, CLEAR]);
    expect([t.exchanges(), await t.rows()]).toEqual([0, 0]);
  });

  test('a tenant-key store failing as the callback opens the connect in flight is thrown, the same object, no landing answered', async () => {
    const t = oauthApp();
    const { back, cookie } = await begin(t);
    // Another instance: its vault has no tenant key cached, so it reads the store.
    const other = integrations({ entries: [linear, github], baseUrl: BASE, store: t.store, keys: t.memory, keySource: t.source, user: t.user,
      returnTo: '/settings', onRevokeFailed: () => undefined, oauth: { linear: { client: CLIENT }, github: { client: CLIENT } }, fetch: t.fetch });
    const error = new SyntaxError('store: decoder failed');
    vi.spyOn(t.store.tenantKeys, 'read').mockRejectedValue(error);
    await expect(other.handler(new Request(BASE + back, { headers: { cookie } }))).rejects.toBe(error);
    expect(t.exchanges()).toBe(0);
  });

  test('a failed sign-in whose revoke fails reports it once and lands on the refusal; a hook that throws has its own error thrown', async () => {
    const failing = [{ url: /\/graphql$/u, respond: () => new Response(null, { status: 401 }) }, { url: /\/oauth\/revoke$/u, respond: () => new Response(null, { status: 500 }) }];
    const reported: unknown[] = [];
    const t = setup([linear], [...failing, ...fakeProvider(linear, { key: KEY, client: CLIENT })], { onRevokeFailed: error => { reported.push(error); } });
    const { back, cookie } = await begin(t);
    expect(landing(await t.send('GET', back, { origin: null, cookie }))).toEqual([303, `${ORIGIN}/settings?error=rejected&provider=linear`, CLEAR]);
    expect([reported.length, reported[0] instanceof ProviderHttpError]).toEqual([1, true]);
    // The hook's own error, shaped as a provider's: the app's, never answered as the provider's.
    const hook = new ProviderHttpError('rate_limited', 429);
    const h = setup([linear], [...failing, ...fakeProvider(linear, { key: KEY, client: CLIENT })], { onRevokeFailed: () => { throw hook; } });
    const again = await begin(h);
    await expect(h.send('GET', again.back, { origin: null, cookie: again.cookie })).rejects.toBe(hook);
  });

  test('the callback connects for the starter, clears the cookie and lands on returnTo; replayed, it is a mismatch', async () => {
    const t = oauthApp();
    const { back, cookie } = await begin(t);
    const done = await t.send('GET', back, { origin: null, cookie });
    const connection = new URL(done.headers.get('location') ?? '', ORIGIN).searchParams.get('connected') ?? '';
    expect(landing(done)).toEqual([303, `${ORIGIN}/settings?connected=${connection}&provider=linear`, CLEAR]);
    expect(await t.store.connections.get(connection)).toEqual({ id: connection, ...ALICE, provider: 'linear', kind: 'oauth2',
      account: { id: 'kit-account', name: 'kit-name' }, values: {} });
    expect(landing(await t.send('GET', back, { origin: null, cookie }))).toEqual([303, `${ORIGIN}/settings?error=state_mismatch&provider=linear`, CLEAR]);
    expect(t.exchanges()).toBe(1);
  });

  test('the landing is the absolute URL on the base\'s origin: a returnTo whose path normalizes to two slashes never yields //', async () => {
    const t = oauthApp([linear], { returnTo: '/.//evil.test/x' });
    const { back, cookie } = await begin(t);
    const location = (await t.send('GET', back, { origin: null, cookie: `${cookie}x` })).headers.get('location') ?? '';
    expect([location, new URL(location, 'https://elsewhere.test').origin]).toEqual([`${ORIGIN}//evil.test/x?error=state_mismatch&provider=linear`, ORIGIN]);
  });

  test('a callback with no session saves the connection for the person who started it, keeping returnTo\'s own query', async () => {
    const t = oauthApp([linear], { returnTo: '/settings?tab=apps' });
    const { back, cookie } = await begin(t);
    const done = await t.send('GET', back, { origin: null, cookie, owner: null });
    expect(done.headers.get('location')).toMatch(/^https:\/\/app\.example\.test\/settings\?tab=apps&connected=[\w-]+&provider=linear$/u);
    expect((await t.store.connections.list(ALICE.tenantId, ALICE.ownerId)).length).toBe(1);
  });

  type Begun = Awaited<ReturnType<typeof begin>>;
  const mismatches: [string, (c: Begun) => [string, { cookie?: string; owner?: Owner }], string, boolean][] = [
    ['no state', c => [c.back.replace(/&?state=[^&]*/u, ''), { cookie: c.cookie }], 'state_mismatch', false],
    ['a blank state', c => [c.back.replace(/state=[^&]*/u, 'state='), { cookie: `${COOKIE}=` }], 'state_mismatch', false],
    ['an unknown state', c => [c.back.replace(/state=[^&]*/u, 'state=kit-other-state'), { cookie: `${COOKIE}=kit-other-state` }], 'state_mismatch', false],
    ['another route\'s entry', c => [c.back.replace('/callback/linear', '/callback/github'), { cookie: c.cookie }], 'state_mismatch', true],
    ['no cookie', c => [c.back, {}], 'state_mismatch', true],
    ['another cookie', c => [c.back, { cookie: `${COOKIE}=kit-other-state` }], 'state_mismatch', true],
    // The cookie's exact pair: an app cookie echoing a URL value can carry a state another person started.
    ['the state under another cookie\'s name', c => [c.back, { cookie: `kit=${c.state}` }], 'state_mismatch', true],
    ['a cookie whose value begins with the state', c => [c.back, { cookie: `${COOKIE}=${c.state}x` }], 'state_mismatch', true],
    ['the cookie inside another cookie\'s value', c => [c.back, { cookie: `utm=${COOKIE}=${c.state}` }], 'state_mismatch', true],
    ['a session of another person', c => [c.back, { cookie: c.cookie, owner: BOB }], 'user_mismatch', true],
    ['no code', c => [c.back.replace(/code=[^&]*&/u, ''), { cookie: c.cookie }], 'denied', true],
    ['the provider\'s refusal', c => [c.back.replace(/code=[^&]*/u, 'error=access_denied'), { cookie: c.cookie }], 'denied', true],
    ['an error of markup', c => [c.back.replace(/code=[^&]*/u, 'error=%3Cscript%3E'), { cookie: c.cookie }], 'denied', true],
  ];
  for (const [name, make, code, spends] of mismatches) {
    test(`${name}: error=${code}, the code never exchanged${spends ? ', the state spent' : ''}`, async () => {
      const t = oauthApp();
      const begun = await begin(t);
      const [path, options] = make(begun);
      expect(landing(await t.send('GET', path, { origin: null, ...options }))).toEqual([303, `${ORIGIN}/settings?error=${code}&provider=${/\/callback\/(\w+)/u.exec(path)?.[1] ?? ''}`, CLEAR]);
      expect([t.exchanges(), await t.rows()]).toEqual([0, 0]);
      // The right callback afterwards: refused once the state is spent, else it connects.
      await t.send('GET', begun.back, { origin: null, cookie: begun.cookie });
      expect([t.exchanges(), await t.rows()]).toEqual(spends ? [0, 0] : [1, 1]);
    });
  }

  test('a state not of the issued shape is a mismatch with nothing looked up, and the right callback still connects', async () => {
    const t = oauthApp();
    const begun = await begin(t);
    const take = vi.spyOn(t.memory, 'take');
    for (const state of ['x'.repeat(10 * 1024), '%00', 'a'.repeat(42), 'a'.repeat(44), `${begun.state.slice(1)}.`, '']) {
      const path = begun.back.replace(/state=[^&]*/u, `state=${state}`);
      expect(landing(await t.send('GET', path, { origin: null, cookie: `${COOKIE}=${state}` }))).toEqual([303, `${ORIGIN}/settings?error=state_mismatch&provider=linear`, CLEAR]);
    }
    expect(take).not.toHaveBeenCalled();
    expect((await t.send('GET', begun.back, { origin: null, cookie: begun.cookie })).headers.get('location')).toMatch(/^https:\/\/app\.example\.test\/settings\?connected=/u);
  });

  test('a callback to an entry not configured for OAuth 2 is 404, its state untouched', async () => {
    const t = oauthApp([linear, zoominfo], {}, kitValues(zoominfo));
    const { back, cookie } = await begin(t);
    for (const id of ['kit-unknown', '__proto__', 'constructor', 'zoominfo']) {
      const refused = await t.send('GET', back.replace('/callback/linear', `/callback/${id}`), { origin: null, cookie });
      expect([refused.status, await refused.json()]).toEqual([404, { error: 'provider_unknown' }]);
    }
    expect((await t.send('GET', back, { origin: null, cookie })).headers.get('location')).toMatch(/^https:\/\/app\.example\.test\/settings\?connected=/u);
  });

  test('a callback after ten minutes is a mismatch, the code never exchanged', async () => {
    const t = oauthApp();
    const { back, cookie } = await begin(t);
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 601_000);
      expect(landing(await t.send('GET', back, { origin: null, cookie }))).toEqual([303, `${ORIGIN}/settings?error=state_mismatch&provider=linear`, CLEAR]);
    } finally { vi.useRealTimers(); }
    expect(t.exchanges()).toBe(0);
  });

  test('a form-post callback connects from its form; one posted as JSON is a mismatch', async () => {
    const t = oauthApp([shipbob]);
    const { back, cookie } = await begin(t, 'shipbob');
    const [path = '', query = ''] = back.split('?');
    const json = await t.send('POST', path, { origin: null, cookie, body: Object.fromEntries(new URLSearchParams(query)) });
    expect(json.headers.get('location')).toBe(`${ORIGIN}/settings?error=state_mismatch&provider=shipbob`);
    const done = await t.send('POST', path, { origin: null, cookie, body: query, type: 'application/x-www-form-urlencoded' });
    expect([done.headers.get('location')?.startsWith(`${ORIGIN}/settings?connected=`), done.headers.get('set-cookie'), t.exchanges()])
      .toEqual([true, `${COOKIE}=; Max-Age=0; Secure; HttpOnly; Path=/; SameSite=None`, 1]);
  });

  test('a form-post callback reads its body no further than 1 MiB: past it, a mismatch, nothing exchanged', async () => {
    const t = oauthApp([shipbob]);
    const { back, cookie } = await begin(t, 'shipbob');
    const [path = '', query = ''] = back.split('?');
    // The right form first, then padding: read whole, it would connect.
    const total = 4 * 1024 * 1024;
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({ pull(controller) {
      if (pulled >= total) { controller.close(); return; }
      controller.enqueue(new TextEncoder().encode(pulled === 0 ? `${query}&pad=` : 'a'.repeat(64 * 1024)));
      pulled += 64 * 1024;
    } });
    const answer = await t.app.handler(new Request(BASE + path, { method: 'POST', body, duplex: 'half',
      headers: { cookie, 'content-type': 'application/x-www-form-urlencoded', 'x-kit-owner': 'tenant-a:alice' } }));
    expect([answer.headers.get('location'), pulled < total, t.exchanges()]).toEqual([`${ORIGIN}/settings?error=state_mismatch&provider=shipbob`, true, 0]);
  });

  test('a key and an OAuth 2 connection of one account and values are two connections: the sign-in is part of the account', async () => {
    const t = oauthApp([linear]);
    const { back, cookie } = await begin(t);
    expect((await t.send('GET', back, { origin: null, cookie })).headers.get('location')).toMatch(/^https:\/\/app\.example\.test\/settings\?connected=/u);
    const keyed = integrations({ entries: [linearKey], baseUrl: BASE, store: t.store, keys: t.memory, keySource: t.source, user: t.user, returnTo: '/settings',
      onRevokeFailed: () => undefined, fetch: fakeFetch(fakeProvider(linearKey, { key: 'kit-key-two' })).fetch });
    const connected = await keyed.handler(new Request(`${BASE}/connect/linear`, { method: 'POST', body: JSON.stringify({ secret: { apiKey: 'kit-key-two' } }),
      headers: { origin: ORIGIN, 'content-type': 'application/json', 'x-kit-owner': 'tenant-a:alice' } }));
    expect(connected.status).toBe(201);
    expect((await t.store.connections.list(ALICE.tenantId, ALICE.ownerId)).map(({ kind, account }) => [kind, account?.id])).toEqual([['oauth2', 'kit-account'], ['key', 'kit-account']]);
  });

  test('returnTo, redirect_uri, host and next in a request are ignored, and so is the request\'s own host', async () => {
    const t = oauthApp();
    const smuggled = 'returnTo=%2F%2Fevil.test&redirect_uri=https%3A%2F%2Fevil.test%2Fcb&host=evil.test&next=%2F%2Fevil.test';
    const start = await t.send('POST', `/connect/linear?${smuggled}`);
    const forged = await t.app.handler(new Request(`https://evil.test/api/integrations/connect/linear?${smuggled}`,
      { method: 'POST', headers: { origin: ORIGIN, 'x-kit-owner': 'tenant-a:alice' } }));
    for (const answer of [start, forged]) expect(new URL(answer.headers.get('location') ?? '').searchParams.get('redirect_uri')).toBe(`${BASE}/callback/linear`);
    // In the body they are no field of the entry's: refused, nothing kept.
    const before = t.added.length;
    expect(landing(await t.send('POST', '/connect/linear', { body: smuggled, type: FORM }))).toEqual([303, `${ORIGIN}/settings?error=value_undeclared&provider=linear`, null]);
    expect(t.added.length).toBe(before);
    const { back, cookie } = await begin(t);
    expect((await t.send('GET', `${back}&${smuggled}`, { origin: null, cookie })).headers.get('location')).toMatch(/^https:\/\/app\.example\.test\/settings\?connected=[\w-]+&provider=linear$/u);
  });

  test('a value the callback carries that a person changed lands on its refusal, the cookie cleared, nothing sent and nothing kept', async () => {
    const t = oauthApp([quickbooks]);
    const begun = await begin(t, 'quickbooks');
    const before = t.calls.length;
    const changed = begun.back.replace(/realmId=[^&]*/u, 'realmId=..');
    expect(landing(await t.send('GET', changed, { origin: null, cookie: begun.cookie }))).toEqual([303, `${ORIGIN}/settings?error=base_value_invalid&provider=quickbooks`, CLEAR]);
    expect([t.calls.length - before, await t.rows(), t.revokeFailures]).toEqual([0, 0, []]);
    // The state was spent: the callback as the provider sent it is a mismatch.
    expect(landing(await t.send('GET', begun.back, { origin: null, cookie: begun.cookie }))).toEqual([303, `${ORIGIN}/settings?error=state_mismatch&provider=quickbooks`, CLEAR]);
    expect([t.calls.length - before, await t.rows()]).toEqual([0, 0]);
  });

  test('a refusal of the app\'s own config at the callback is thrown, the same object, never landed', async () => {
    const t = oauthApp([quickbooks]);
    const { back, cookie } = await begin(t, 'quickbooks');
    // The app redeployed between the start and the callback, its client id now blank.
    const later = integrations({ entries: [quickbooks], baseUrl: BASE, store: t.store, keys: t.memory, keySource: t.source, user: t.user, returnTo: '/settings',
      onRevokeFailed: () => undefined, oauth: { quickbooks: { client: { ...CLIENT, clientId: '' } } }, fetch: t.fetch });
    const before = t.calls.length;
    const thrown = await later.handler(new Request(BASE + back, { headers: { cookie } })).catch((error: unknown) => error);
    expect([thrown instanceof TypeError, (thrown as TypeError).message.split(':')[0], t.calls.length - before, await t.rows()])
      .toEqual([true, 'template_missing', 0, 0]);
  });

  test('a code the provider refuses lands on error=rejected, keeping nothing; a store failing during the save is thrown', async () => {
    const t = oauthApp();
    const begun = await begin(t);
    const refused = await t.send('GET', begun.back.replace('code=kit-code', 'code=kit-wrong'), { origin: null, cookie: begun.cookie });
    expect([refused.headers.get('location'), await t.rows()]).toEqual([`${ORIGIN}/settings?error=rejected&provider=linear`, 0]);
    // The state was spent by the refused exchange: the right code sent with it again is a mismatch, never exchanged.
    const retried = await t.send('GET', begun.back, { origin: null, cookie: begun.cookie });
    expect([retried.headers.get('location'), t.exchanges(), await t.rows()]).toEqual([`${ORIGIN}/settings?error=state_mismatch&provider=linear`, 1, 0]);
    const other = oauthApp();
    const again = await begin(other);
    vi.spyOn(other.store.connections, 'insert').mockRejectedValue(new Error('store down'));
    await expect(other.send('GET', again.back, { origin: null, cookie: again.cookie })).rejects.toThrow('store down');
  });

  test('a shop a person posts is the authorize host, the callback connects on it, and another shop of the same account is a second connection', async () => {
    const t = oauthApp([shopify], {}, { shop: 'kit-shop' }, { shop: 'kit-other' });
    const first = await begin(t, 'shopify', 'shop=kit-shop');
    expect(t.calls.map(call => new URL(call.url).origin + new URL(call.url).pathname)).toEqual(['https://kit-shop.myshopify.com/admin/oauth/authorize']);
    const done = await t.send('GET', first.back, { origin: null, cookie: first.cookie });
    const connection = new URL(done.headers.get('location') ?? '').searchParams.get('connected') ?? '';
    expect(landing(done)).toEqual([303, `${ORIGIN}/settings?connected=${connection}&provider=shopify`, CLEAR]);
    expect(await t.store.connections.get(connection)).toMatchObject({ provider: 'shopify', kind: 'oauth2', values: { shop: 'kit-shop' } });
    const second = await begin(t, 'shopify', 'shop=kit-other');
    await t.send('GET', second.back, { origin: null, cookie: second.cookie });
    expect((await t.store.connections.list(ALICE.tenantId, ALICE.ownerId)).map(row => row.values)).toEqual([{ shop: 'kit-shop' }, { shop: 'kit-other' }]);
  });

  test('a chosen field left blank starts on its default; a path value goes as one encoded segment', async () => {
    const start = await oauthApp([typeform], {}, kitValues(typeform)).send('POST', '/connect/typeform', { body: 'apiHost=', type: FORM });
    expect([start.status, new URL(start.headers.get('location') ?? '').host]).toEqual([303, 'api.typeform.com']);
    const t = oauthApp([timely], {}, { accountId: '12/34' });
    const { back, cookie } = await begin(t, 'timely', 'accountId=12%2F34');
    expect((await t.send('GET', back, { origin: null, cookie })).headers.get('location')).toMatch(/\?connected=[\w-]+&provider=timely$/u);
    expect(t.calls.filter(call => call.url.startsWith('https://api.timelyapp.com/1.1/12%2F34/')).length).toBeGreaterThan(0);
  });

  test('a form type with a charset or in capitals is the form; an empty body of any type or none is a start with no values', async () => {
    const t = oauthApp([shopify], {}, kitValues(shopify));
    for (const type of [`${FORM}; charset=UTF-8`, FORM.toUpperCase()]) {
      expect(new URL((await t.send('POST', '/connect/shopify', { body: 'shop=kit-shop', type })).headers.get('location') ?? '').host).toBe('kit-shop.myshopify.com');
    }
    const linearApp = oauthApp();
    const empty = [await linearApp.send('POST', '/connect/linear'), await linearApp.send('POST', '/connect/linear', { body: '' }),
      await linearApp.app.handler(new Request(`${BASE}/connect/linear`, { method: 'POST', body: new Uint8Array(), headers: { origin: ORIGIN, 'x-kit-owner': 'tenant-a:alice' } }))];
    expect(empty.map(answer => [answer.status, new URL(answer.headers.get('location') ?? '').host])).toEqual(Array(3).fill([303, 'linear.app']));
  });

  test('a body\'s type is one media type: the form beside a second type, or a type that only begins or ends like it, is 415 form_required, nothing kept', async () => {
    const t = oauthApp([shopify], {}, kitValues(shopify));
    for (const type of [`${FORM}, application/json`, `${FORM}; charset=utf-8, application/json`, `${FORM}-evil`, `text/plain; ${FORM}`]) {
      const answer = await t.send('POST', '/connect/shopify', { body: 'shop=kit-shop', type });
      expect([type, answer.status, await answer.json(), answer.headers.get('set-cookie')]).toEqual([type, 415, { error: 'form_required' }, null]);
    }
    expect([t.added.length, t.calls.length]).toEqual([0, 0]);
    for (const type of [`${FORM}; charset=utf-8`, 'Application/X-WWW-Form-URLencoded', `  ${FORM}  ;  charset=utf-8  `]) {
      expect(new URL((await t.send('POST', '/connect/shopify', { body: 'shop=kit-shop', type })).headers.get('location') ?? '').host).toBe('kit-shop.myshopify.com');
    }
  });

  test('a body that is not empty and carries no type is 415 form_required, nothing kept', async () => {
    const t = oauthApp([shopify], {}, kitValues(shopify));
    const answer = await t.app.handler(new Request(`${BASE}/connect/shopify`, { method: 'POST', body: new TextEncoder().encode('shop=kit-shop'),
      headers: { origin: ORIGIN, 'x-kit-owner': 'tenant-a:alice' } }));
    expect([answer.status, await answer.json(), answer.headers.get('set-cookie'), t.added.length, t.calls.length]).toEqual([415, { error: 'form_required' }, null, 0, 0]);
  });

  // Each refused before anything is kept or sent: a 303 to returnTo with the code and the entry alone, no cookie set.
  const pinnedCronofy = { oauth: { cronofy: { client: CLIENT, values: { apiHost: 'api-de.cronofy.com' } } } };
  const offChoiceCronofy = { oauth: { cronofy: { client: CLIENT, values: { apiHost: 'api.kit.test' } } } };
  const twoChoices = { ...linear, fields: ['alpha', 'beta'].map(name => ({ name, title: name, choices: ['kit-a'] })) } as unknown as Entry;
  // A refusal of a field the sign-in declares names it, after the entry: the entry's own name, never the request's text.
  const refusedStarts: [string, Entry, string, string, (string | undefined)?, Partial<IntegrationsConfig>?][] = [
    ['a shop with a path', shopify, 'shop=kit-evil.test%2Fx', 'base_value_invalid'],
    ['a shop with userinfo', shopify, 'shop=kit-a%40evil.test', 'base_value_invalid'],
    ['a shop left out', shopify, '', 'connect_field_required', 'shop'],
    ['a shop given twice', shopify, 'shop=kit-shop&shop=kit-other', 'connect_field_invalid', 'shop'],
    ['a redirect_uri beside a shop', shopify, 'shop=kit-shop&redirect_uri=https%3A%2F%2Fkit-evil.test%2Fcb', 'value_undeclared'],
    ['a client_id', shopify, 'shop=kit-shop&client_id=kit-evil-client', 'value_undeclared'],
    ['a state', shopify, 'shop=kit-shop&state=kit-evil-state', 'value_undeclared'],
    ['a returnTo', shopify, 'shop=kit-shop&returnTo=%2F%2Fkit-evil.test', 'value_undeclared'],
    ['__proto__', shopify, '__proto__=kit-evil-proto', 'value_undeclared'],
    ['constructor', shopify, 'constructor=kit-evil-ctor', 'value_undeclared'],
    ['an empty name', shopify, '=kit-evil-empty', 'value_undeclared'],
    ['a choice not listed', typeform, 'apiHost=api.typeform.eu', 'connect_field_invalid', 'apiHost'],
    ['a secret field', typeform, 'accessToken=kit-evil-token', 'value_undeclared'],
    ['a paired host as the choice', clover, 'apiHost=www.clover.com', 'connect_field_invalid', 'apiHost'],
    ['a paired host by name', clover, 'webHost=www.eu.clover.com', 'value_undeclared'],
    ['a saved key', zohobooks, 'apiDomain=www.zohoapis.eu', 'value_undeclared'],
    ['a path value of ..', timely, 'accountId=..', 'base_value_invalid'],
    ['a host with no pattern', gitlab, 'host=attacker.kit.test', 'value_undeclared'],
    ['a field the config pins', cronofy, 'apiHost=api.cronofy.com', 'value_undeclared', undefined, pinnedCronofy],
    // The app's pin off its choices names no field: the screen never drew it. The person's own choice off them is named.
    ['a pin off its choices', cronofy, '', 'connect_field_invalid', undefined, offChoiceCronofy],
    ['a choice off the list', clover, 'apiHost=api.kit.test', 'connect_field_invalid', 'apiHost'],
    // A field only the app sets is never the person's, unpinned too, a choice it lists included.
    ['a field only the app sets', cronofy, 'apiHost=api.cronofy.com', 'value_undeclared'],
    ['Slack\'s domain, a field only the app sets', slack, 'domain=slack-gov.com', 'value_undeclared'],
    ['Remote\'s environment, a field only the app sets', remote, 'host=gateway.remote-sandbox.com', 'value_undeclared'],
    // Two fields refused by the start's own check: the first in the order the form sent them.
    ['two fields refused', twoChoices, 'alpha=kit-a&beta=kit-a%01&alpha=kit-a', 'connect_field_invalid', 'beta'],
    ['a value on an entry with no field', linear, 'kit=kit-evil-value', 'value_undeclared'],
    // No host, path segment or choice holds a control character: refused before the engine sees it.
    ['a value with U+0001', timely, 'accountId=kit-acct%01id', 'connect_field_invalid', 'accountId'],
    ['a value with a tab', timely, 'accountId=kit-acct%09id', 'connect_field_invalid', 'accountId'],
    ['a value with CR/LF', timely, 'accountId=kit-acct%0D%0Aid', 'connect_field_invalid', 'accountId'],
    ['a value with U+007F', timely, 'accountId=kit-acct%7Fid', 'connect_field_invalid', 'accountId'],
  ];
  for (const [name, entry, form, code, field, extra = {}] of refusedStarts) {
    test(`${entry.id}, ${name}: error=${code}${field === undefined ? '' : `, field=${field}`}, nothing kept, sent or set`, async () => {
      const t = oauthApp([entry], extra, kitValues(entry));
      // The landing's entry, code and field are the route's and the handler's, never the request's query.
      const answer = await t.send('POST', `/connect/${entry.id}?provider=kit-evil&error=kit-evil&field=kit-evil`, { body: form, type: FORM });
      expect(landing(answer)).toEqual([303, `${ORIGIN}/settings?error=${code}&provider=${entry.id}${field === undefined ? '' : `&field=${field}`}`, null]);
      expect([t.added.length, t.calls.length]).toEqual([0, 0]);
      // Nothing the person sent comes back: every name and value of the form, the long ones, looked for in the answer;
      // the field named is the entry's own.
      const text = `${JSON.stringify([...answer.headers])}${await answer.text()}`;
      for (const part of [...new URLSearchParams(form)].flat().filter(each => each.length > 6 && each !== field)) expect(text).not.toContain(part);
    });
  }

  test('the field a start\'s refusal names is added once, encoded, after the entry: the handler\'s own refusal and the engine\'s', async () => {
    const odd = 'kit &#=\n+%';
    const own = { ...linear, fields: [{ name: odd, title: 'Kit', choices: ['kit-a'] }] } as unknown as Entry;
    const t = oauthApp([own]);
    const key = encodeURIComponent(odd);
    for (const form of [`${key}=kit-b`, `${key}=kit-a&${key}=kit-a`, `${key}=kit%01a`]) {
      const location = new URL((await t.send('POST', '/connect/linear', { body: form, type: FORM })).headers.get('location') ?? '');
      expect([form, [...location.searchParams]]).toEqual([form, [['error', 'connect_field_invalid'], ['provider', 'linear'], ['field', odd]]]);
      expect(location.search).toBe(`?error=connect_field_invalid&provider=linear&field=${new URLSearchParams({ field: odd }).toString().slice('field='.length)}`);
    }
    expect([t.added.length, t.calls.length]).toEqual([0, 0]);
  });

  test('a landing keeps returnTo\'s own query, but its field is the handler\'s: the one refused, else none', async () => {
    const t = oauthApp([shopify], { returnTo: '/settings?field=unrelated&keep=1' }, { shop: 'kit-shop' });
    const location = async (answer: Promise<Response>) => (await answer).headers.get('location');
    expect(await location(t.send('POST', '/connect/shopify', { body: '', type: FORM })))
      .toBe(`${ORIGIN}/settings?field=shop&keep=1&error=connect_field_required&provider=shopify`);
    expect(await location(t.send('POST', '/connect/shopify', { body: 'kit=kit-x', type: FORM })))
      .toBe(`${ORIGIN}/settings?keep=1&error=value_undeclared&provider=shopify`);
    const refused = await begin(t, 'shopify', 'shop=kit-shop');
    expect(await location(t.send('GET', refused.back, { origin: null, cookie: `${refused.cookie}x` })))
      .toBe(`${ORIGIN}/settings?keep=1&error=state_mismatch&provider=shopify`);
    const done = await begin(t, 'shopify', 'shop=kit-shop');
    expect(await location(t.send('GET', done.back, { origin: null, cookie: done.cookie })))
      .toMatch(/^https:\/\/app\.example\.test\/settings\?keep=1&connected=[\w-]+&provider=shopify$/u);
  });

  test('a landing\'s outcome is the handler\'s: a success removes an error returnTo carries, an error a connected', async () => {
    const location = async (answer: Promise<Response>) => (await answer).headers.get('location');
    const failing = oauthApp([shopify], { returnTo: '/settings?connected=old&keep=1' }, { shop: 'kit-shop' });
    expect(await location(failing.send('POST', '/connect/shopify', { body: 'kit=kit-x', type: FORM })))
      .toBe(`${ORIGIN}/settings?keep=1&error=value_undeclared&provider=shopify`);
    const refused = await begin(failing, 'shopify', 'shop=kit-shop');
    expect(await location(failing.send('GET', refused.back, { origin: null, cookie: `${refused.cookie}x` })))
      .toBe(`${ORIGIN}/settings?keep=1&error=state_mismatch&provider=shopify`);
    const passing = oauthApp([shopify], { returnTo: '/settings?error=old&keep=1' }, { shop: 'kit-shop' });
    const done = await begin(passing, 'shopify', 'shop=kit-shop');
    expect(await location(passing.send('GET', done.back, { origin: null, cookie: done.cookie })))
      .toMatch(/^https:\/\/app\.example\.test\/settings\?keep=1&connected=[\w-]+&provider=shopify$/u);
  });

  for (const pin of ['', ' ']) {
    test(`a pin of ${JSON.stringify(pin)} is still a pin: the field is not listed, a posted one is value_undeclared, and the start takes the default`, async () => {
      const t = oauthApp([typeform], { oauth: { typeform: { client: CLIENT, values: { apiHost: pin } } } }, kitValues(typeform));
      expect(((await (await t.send('GET', '/providers')).json()) as { fields: unknown[] }[]).map(listed => listed.fields)).toEqual([[]]);
      expect(landing(await t.send('POST', '/connect/typeform', { body: 'apiHost=api.eu.typeform.com', type: FORM })))
        .toEqual([303, `${ORIGIN}/settings?error=value_undeclared&provider=typeform`, null]);
      expect([t.added.length, t.calls.length]).toEqual([0, 0]);
      expect(new URL((await t.send('POST', '/connect/typeform')).headers.get('location') ?? '').host).toBe('api.typeform.com');
    });
  }

  test('a host with no pattern, and a field only the app sets, start on their default; a pinned choice starts on its own paired host', async () => {
    const own = await oauthApp([gitlab], {}, kitValues(gitlab)).send('POST', '/connect/gitlab');
    const unpinned = await oauthApp([cronofy], {}, kitValues(cronofy)).send('POST', '/connect/cronofy');
    const pinned = await oauthApp([cronofy], pinnedCronofy, kitValues(cronofy)).send('POST', '/connect/cronofy');
    const environment = await oauthApp([remote], {}, kitValues(remote)).send('POST', '/connect/remote');
    expect([own, unpinned, pinned, environment].map(answer => new URL(answer.headers.get('location') ?? '').host))
      .toEqual(['gitlab.com', 'app.cronofy.com', 'app-de.cronofy.com', 'gateway.remote.com']);
  });

  test('a field only the app sets, pinned: the start, the code exchange and the connection kept all use the pin', async () => {
    const t = oauthApp([cronofy], pinnedCronofy, { apiHost: 'api-de.cronofy.com' });
    const { back, cookie } = await begin(t, 'cronofy');
    expect(landing(await t.send('GET', back, { origin: null, cookie }))[1]).toMatch(/^https:\/\/app\.example\.test\/settings\?connected=[\w-]+&provider=cronofy$/u);
    expect(t.calls.map(call => new URL(call.url).host)).toContain('api-de.cronofy.com');
    expect(t.calls.every(call => ['app-de.cronofy.com', 'api-de.cronofy.com'].includes(new URL(call.url).host))).toBe(true);
    expect((await t.store.connections.list(ALICE.tenantId, ALICE.ownerId)).map(row => row.values)).toEqual([{ apiHost: 'api-de.cronofy.com' }]);
  });

  test('a shop beside parameters in the query: the redirect URI, the client and the landing stay the config\'s', async () => {
    const t = oauthApp([shopify], {}, { shop: 'kit-shop' });
    const smuggled = 'redirect_uri=https%3A%2F%2Fevil.test%2Fcb&client_id=kit-evil&returnTo=%2F%2Fevil.test&state=kit-evil';
    const start = await t.send('POST', `/connect/shopify?${smuggled}`, { body: 'shop=kit-shop', type: FORM });
    const authorize = new URL(start.headers.get('location') ?? '');
    expect([authorize.host, authorize.searchParams.get('redirect_uri'), authorize.searchParams.get('client_id'), authorize.searchParams.getAll('state').length])
      .toEqual(['kit-shop.myshopify.com', `${BASE}/callback/shopify`, CLIENT.clientId, 1]);
    const back = (await t.fetch(authorize.href, { redirect: 'manual' })).headers.get('location') ?? '';
    const cookie = start.headers.get('set-cookie')?.split(';')[0] ?? '';
    expect((await t.send('GET', back.slice(BASE.length), { origin: null, cookie })).headers.get('location')).toMatch(/^https:\/\/app\.example\.test\/settings\?connected=[\w-]+&provider=shopify$/u);
  });

  test('the callback finishes with the values sealed at the start, never one its request carries; the kept record holds the shop in no encoding', async () => {
    const t = oauthApp([shopify], {}, { shop: 'kit-a' }, { shop: 'kit-b' });
    const { back, cookie } = await begin(t, 'shopify', 'shop=kit-a');
    const stored = t.added[0]?.[1] ?? '';
    for (const form of ['kit-a', Buffer.from('kit-a').toString('base64'), Buffer.from('kit-a').toString('hex')]) expect(stored).not.toContain(form);
    const done = await t.send('GET', `${back}&shop=kit-b`, { origin: null, cookie });
    const connection = new URL(done.headers.get('location') ?? '').searchParams.get('connected') ?? '';
    expect([...new Set(t.calls.map(call => new URL(call.url).hostname))]).toEqual(['kit-a.myshopify.com']);
    expect((await t.store.connections.get(connection))?.values).toEqual({ shop: 'kit-a' });
  });

  test('a form post from another origin is 403 and with no session 401, the body never read', async () => {
    const t = oauthApp([shopify], {}, kitValues(shopify));
    const post = (headers: Record<string, string>) => t.app.handler(new Request(`${BASE}/connect/shopify`, { method: 'POST', duplex: 'half',
      body: new ReadableStream({ pull() { throw new Error('kit: the body was read'); } }), headers: { 'content-type': FORM, ...headers } }));
    const answers = [await post({ origin: 'https://evil.test', 'x-kit-owner': 'tenant-a:alice' }), await post({ origin: ORIGIN })];
    expect(await Promise.all(answers.map(async answer => [answer.status, await answer.json()]))).toEqual([[403, { error: 'origin_refused' }], [401, { error: 'unauthenticated' }]]);
    expect([t.user.mock.calls.length, t.added.length, t.calls.length]).toEqual([1, 0, 0]);
  });

  test('a body past 2 KiB is 413, read no further, nothing kept; one of 2 KiB is kept, its connect in flight well under 8 KiB', async () => {
    const t = oauthApp([shopify], {}, kitValues(shopify));
    const shop = (bytes: number) => `shop=${'a'.repeat(bytes - 'shop='.length)}`;
    const large = await t.send('POST', '/connect/shopify', { body: shop(2049), type: FORM });
    expect([large.status, await large.json(), t.added.length]).toEqual([413, { error: 'body_too_large' }, 0]);
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({ pull(controller) { pulled += 1024; controller.enqueue(new TextEncoder().encode('a'.repeat(1024))); } });
    const streamed = await t.app.handler(new Request(`${BASE}/connect/shopify`, { method: 'POST', body, duplex: 'half',
      headers: { origin: ORIGIN, 'content-type': FORM, 'x-kit-owner': 'tenant-a:alice' } }));
    expect([streamed.status, pulled <= 4096, t.added.length]).toEqual([413, true, 0]);
    const kept = await t.send('POST', '/connect/shopify', { body: shop(2048), type: FORM });
    expect([kept.status, t.added.length, (t.added[0]?.[1] ?? '').length < 8192]).toEqual([303, 1, true]);
  });

  test('a 2 KiB form keeps its connect in flight under 8 KiB, whatever its bytes: one a value JSON would escape or no UTF-8 would hold is refused', async () => {
    const t = oauthApp([timely], {}, kitValues(timely));
    const post = (byte: number) => t.app.handler(new Request(`${BASE}/connect/timely`, { method: 'POST',
      body: new Uint8Array([...new TextEncoder().encode('accountId='), ...new Array<number>(2048 - 'accountId='.length).fill(byte)]),
      headers: { origin: ORIGIN, 'content-type': FORM, 'x-kit-owner': 'tenant-a:alice' } }));
    for (const byte of [0x01, 0x1f, 0xff]) {
      expect(landing(await post(byte))).toEqual([303, `${ORIGIN}/settings?error=connect_field_invalid&provider=timely&field=accountId`, null]);
    }
    expect([t.added.length, t.calls.length]).toEqual([0, 0]);
    // A quote is the most a kept value grows by now: two bytes in JSON for one in the form.
    expect((await post(0x22)).status).toBe(303);
    const size = new TextEncoder().encode(t.added[0]?.[1] ?? '').length;
    expect([t.added.length, size > 5000 && size < 8192]).toEqual([1, true]);
  });

  test('a body of another type is 415 form_required once the session is read, the body read no further than 2 KiB', async () => {
    const t = oauthApp([shopify], {}, kitValues(shopify));
    for (const [type, body] of [['application/json', '{"shop":"kit-shop"}'], ['text/plain', 'shop=kit-shop'], ['multipart/form-data; boundary=x', '--x--']] as const) {
      const answer = await t.send('POST', '/connect/shopify', { body, type });
      expect([type, answer.status, await answer.json()]).toEqual([type, 415, { error: 'form_required' }]);
    }
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({ pull(controller) { pulled += 1024; controller.enqueue(new TextEncoder().encode('a'.repeat(1024))); } });
    const endless = await t.app.handler(new Request(`${BASE}/connect/shopify`, { method: 'POST', body, duplex: 'half',
      headers: { origin: ORIGIN, 'content-type': 'application/json', 'x-kit-owner': 'tenant-a:alice' } }));
    expect([endless.status, pulled <= 4096]).toEqual([413, true]);
    expect([t.user.mock.calls.length, t.added.length, t.calls.length]).toEqual([4, 0, 0]);
  });

  test('an id configured for nothing is 404 provider_unknown whatever it is sent, its body unread; with no session, 401', async () => {
    const t = oauthApp([shopify], {}, kitValues(shopify));
    for (const options of [{ body: 'shop=kit-shop', type: FORM }, { body: '{"secret":{}}' }, {}]) {
      const answer = await t.send('POST', '/connect/kit-unknown', options);
      expect([answer.status, await answer.json(), answer.request.bodyUsed]).toEqual([404, { error: 'provider_unknown' }, false]);
    }
    const anonymous = await t.send('POST', '/connect/kit-unknown', { owner: null, body: 'shop=kit-shop', type: FORM });
    expect([anonymous.status, await anonymous.json(), anonymous.request.bodyUsed]).toEqual([401, { error: 'unauthenticated' }, false]);
    expect([t.added.length, t.calls.length]).toEqual([0, 0]);
  });

  test('a refusal of the app\'s own entry at the start is thrown, never landed', async () => {
    const own = { ...linear, auth: [{ ...linear.auth[0], fields: [] }] } as unknown as Entry;
    const t = oauthApp([own]);
    await expect(t.send('POST', '/connect/linear')).rejects.toThrow('sign_in_own_first: linear');
    expect(t.added.length).toBe(0);
  });
});

describe('the webhook route', () => {
  /** A handler taking the entries' webhooks (a secret for each unless `secrets` says), recording each delivery and key. */
  function hooks(entries: readonly Entry[], onDelivery?: (delivery: Delivery) => Promise<void>, secrets?: Record<string, string>) {
    const memory = memoryKeys();
    const added: [string, string, number][] = [];
    const taken: string[] = [];
    const keys: Keys = { add: (key, value, ttl) => { added.push([key, value, ttl]); return memory.add(key, value, ttl); },
      take: (key, value) => { taken.push(key); return memory.take(key, value); } };
    const deliveries: Delivery[] = [];
    const t = setup(entries, [], { keys, oauth: Object.fromEntries(entries.map(({ id }) => [id, { client: CLIENT }])), webhooks: {
      secrets: secrets ?? Object.fromEntries(entries.flatMap(({ id, webhook }) => (webhook ? [[id, fakeDelivery(webhook, { url: BASE }).secret]] : []))),
      onDelivery: onDelivery ?? (delivery => { deliveries.push(delivery); return Promise.resolve(); }) } });
    /** The handler's answer, checked for `no-store`. */
    const deliver = async (request: Request) => {
      const answer = await t.app.handler(request);
      expect(answer.headers.get('cache-control')).toBe('no-store');
      return answer;
    };
    return { ...t, memory, added, taken, deliveries, deliver };
  }
  /** A delivery that can be sent again: the same bytes and headers each time. */
  const copies = async (request: Request) => {
    const bytes = new Uint8Array(await request.clone().arrayBuffer());
    return () => new Request(request.url, { method: 'POST', headers: request.headers, body: bytes });
  };
  const signedFor = (secret: string) => (body: string) => new Request(`${BASE}/webhooks/fastspring`,
    { method: 'POST', headers: { 'x-fs-signature': createHmac('sha256', secret).update(body).digest('base64') }, body });
  /** A FastSpring delivery of these event ids, signed: the same request each time it is asked for. */
  const fastspringOf = () => {
    const signed = signedFor(fakeDelivery(fastspring.webhook, { url: BASE }).secret);
    return (...ids: string[]) => signed(JSON.stringify({ events: ids.map(id => ({ id })) }));
  };
  /** A delivery id's claim or done key, as the handler derives it. */
  const keyOf = (kind: 'claim' | 'done', entry: string, id: string) => `webhook:${kind}:${createHash('sha256').update(JSON.stringify([entry, id])).digest('base64url')}`;
  /** A promise and its resolve, for a step a test holds open. */
  const held = () => { let open = () => {}; const until = new Promise<void>(resolve => { open = resolve; }); return { until, open }; };

  test('a signed delivery reaches the app once, its raw bytes and its URL on the base, never the request\'s host; replayed, it is not', async () => {
    const t = hooks([shipbob]);
    const { request } = fakeDelivery(shipbob.webhook, { url: `${BASE}/webhooks/shipbob`, body: { kit: true } });
    const bytes = new Uint8Array(await request.clone().arrayBuffer());
    const elsewhere = new Request('https://evil.test/api/integrations/webhooks/shipbob?kit=1', { method: 'POST', headers: request.headers, body: bytes });
    const first = await t.deliver(elsewhere);
    expect([first.status, await first.text()]).toEqual([200, '']);
    const [delivery] = t.deliveries;
    expect([delivery?.entry.id, delivery?.request.url, delivery?.request.method, delivery?.events, Buffer.from(delivery?.request.rawBody ?? []).equals(bytes)])
      .toEqual(['shipbob', `${BASE}/webhooks/shipbob?kit=1`, 'POST', [{ id: 'kit-delivery', duplicate: false }], true]);
    for (let time = 0; time < 2; time += 1) {
      const again = await t.deliver(request.clone());
      expect([again.status, await again.text(), t.deliveries.length]).toEqual([200, '', 1]);
    }
    // Claimed for five minutes under the request's token, then marked done for a week; a duplicate's mark is kept again.
    const claim = [keyOf('claim', 'shipbob', 'kit-delivery'), 'token', 300];
    const done = [keyOf('done', 'shipbob', 'kit-delivery'), '', 604_800];
    expect(t.added.map(([key, value, ttl]) => [key, /^[\w-]{36}$/u.test(value) ? 'token' : value, ttl])).toEqual([claim, done, claim, done, claim, done]);
    expect(await t.memory.take(done[0] as string)).toBe('');
    expect(t.calls.length).toBe(0);
  });

  test('a tampered delivery is 401 with no body, keeping nothing and calling nothing; signed right afterwards it is delivered', async () => {
    const t = hooks([shipbob]);
    const { request } = fakeDelivery(shipbob.webhook, { url: `${BASE}/webhooks/shipbob`, body: { kit: true } });
    const bytes = new Uint8Array(await request.clone().arrayBuffer());
    const refused = await t.deliver(new Request(request.url, { method: 'POST', headers: request.headers, body: bytes.map((byte, at) => (at === 1 ? byte ^ 1 : byte)) }));
    expect([refused.status, await refused.text(), t.added.length, t.taken.length, t.deliveries.length]).toEqual([401, '', 0, 0, 0]);
    expect([(await t.deliver(request)).status, t.deliveries.length]).toEqual([200, 1]);
  });

  test('a delivery that declares no id reaches the app each time, keeping nothing', async () => {
    const t = hooks([linear]);
    for (let time = 0; time < 2; time += 1) expect((await t.deliver(fakeDelivery(linear.webhook, { url: `${BASE}/webhooks/linear` }).request)).status).toBe(200);
    expect([t.deliveries.map(delivery => delivery.events), t.added.length]).toEqual([[[{ id: null, duplicate: false }], [{ id: null, duplicate: false }]], 0]);
  });

  test('a delivery of many events is deduped event by event; an event with no id never is; all duplicates call nothing', async () => {
    const t = hooks([fastspring]);
    const signed = signedFor(fakeDelivery(fastspring.webhook, { url: BASE }).secret);
    const three = JSON.stringify({ events: [{ id: 'e-1' }, { id: 12 }, {}] });
    for (const body of [three, three, JSON.stringify({ events: [{ id: 'e-1' }, { id: 12 }] })]) expect((await t.deliver(signed(body))).status).toBe(200);
    expect(t.deliveries.map(delivery => delivery.events)).toEqual([
      [{ id: 'e-1', duplicate: false }, { id: '12', duplicate: false }, { id: null, duplicate: false }],
      [{ id: 'e-1', duplicate: true }, { id: '12', duplicate: true }, { id: null, duplicate: false }]]);
    expect(new Set(t.added.map(([key]) => key)).size).toBe(4);
  });

  test("an app that throws has its own error thrown, after the ids that delivery kept are freed: the retry reaches it, the next does not", async () => {
    const seen: Delivery['events'][] = [];
    const down = new Error('app down');
    const t = hooks([fastspring], delivery => { seen.push(delivery.events); return seen.length === 2 ? Promise.reject(down) : Promise.resolve(); });
    const signed = signedFor(fakeDelivery(fastspring.webhook, { url: BASE }).secret);
    const a = JSON.stringify({ events: [{ id: 'a' }] });
    const both = JSON.stringify({ events: [{ id: 'a' }, { id: 'b' }] });
    const answers = [];
    for (const body of [a, both, both, both]) answers.push(await t.deliver(signed(body)).catch((error: unknown) => error));
    expect(answers[1]).toBe(down);
    expect(await Promise.all(answers.filter(answer => answer !== down).map(async answer => [(answer as Response).status, await (answer as Response).text()])))
      .toEqual([[200, ''], [200, ''], [200, '']]);
    expect(seen).toEqual([[{ id: 'a', duplicate: false }], [{ id: 'a', duplicate: true }, { id: 'b', duplicate: false }],
      [{ id: 'a', duplicate: true }, { id: 'b', duplicate: false }]]);
  });

  const failures: [string, () => Promise<string | null>][] = [['rejects', () => Promise.reject(new Error('keys down'))],
    ['throws at once', () => { throw new Error('keys down'); }]];
  for (const [how, failing] of failures) {
    test(`a release that ${how} never replaces the app's own error`, async () => {
      const down = new Error('app down');
      const t = hooks([shipbob], () => Promise.reject(down));
      const take = t.memory.take.bind(t.memory);
      vi.spyOn(t.memory, 'take').mockImplementation((key, value) => (key.startsWith('webhook:claim:') ? failing() : take(key, value)));
      await expect(t.deliver(fakeDelivery(shipbob.webhook, { url: `${BASE}/webhooks/shipbob`, body: { kit: true } }).request)).rejects.toBe(down);
    });
  }

  test('a 503 frees its own claims: once the copy in progress returns, the retry delivers the new event alone', async () => {
    let finish = () => {};
    let entered = () => {};
    const inside = new Promise<void>(resolve => { entered = resolve; });
    const t = hooks([fastspring], delivery => {
      t.deliveries.push(delivery);
      if (t.deliveries.length > 1) return Promise.resolve();
      entered();
      return new Promise<void>(resolve => { finish = resolve; });
    });
    const signed = signedFor(fakeDelivery(fastspring.webhook, { url: BASE }).secret);
    const first = t.deliver(signed(JSON.stringify({ events: [{ id: 'b' }] })));
    await inside;
    const both = JSON.stringify({ events: [{ id: 'a' }, { id: 'b' }] });
    expect((await t.deliver(signed(both))).status).toBe(503);
    finish();
    expect([(await first).status, (await t.deliver(signed(both))).status]).toEqual([200, 200]);
    expect(t.deliveries.map(delivery => delivery.events)).toEqual([[{ id: 'b', duplicate: false }], [{ id: 'a', duplicate: false }, { id: 'b', duplicate: true }]]);
  });

  test('a release frees only its own claim: a request whose lease ran out never frees the claim of the one after it', async () => {
    let fail: (error: Error) => void = () => undefined;
    let entered = () => {};
    let inside = new Promise<void>(resolve => { entered = resolve; });
    // The first throws when told; the second never ends; any later one returns.
    const t = hooks([fastspring], delivery => {
      t.deliveries.push(delivery);
      entered();
      if (t.deliveries.length === 1) return new Promise<void>((_, reject) => { fail = reject; });
      return t.deliveries.length === 2 ? new Promise<void>(() => undefined) : Promise.resolve();
    });
    const signed = signedFor(fakeDelivery(fastspring.webhook, { url: BASE }).secret);
    const copy = () => signed(JSON.stringify({ events: [{ id: 'a' }] }));
    const first = t.deliver(copy()).catch((error: unknown) => error);
    await inside;
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 301_000);
      inside = new Promise<void>(resolve => { entered = resolve; });
      void t.deliver(copy()); // claims once the first's lease ran out, and is still in onDelivery
      await inside;
      const down = new Error('app down');
      fail(down);
      expect(await first).toBe(down);
      expect([(await t.deliver(copy())).status, t.deliveries.length]).toEqual([503, 2]);
    } finally { vi.useRealTimers(); }
  });

  test('a claim the keys store fails frees the claims already made and throws the store\'s error; the retry delivers every event', async () => {
    const t = hooks([fastspring]);
    const signed = signedFor(fakeDelivery(fastspring.webhook, { url: BASE }).secret);
    const down = new Error('keys down');
    const real = t.memory.add.bind(t.memory);
    let adds = 0;
    const add = vi.spyOn(t.memory, 'add').mockImplementation((key, value, ttl) => { adds += 1; return adds === 2 ? Promise.reject(down) : real(key, value, ttl); });
    const two = JSON.stringify({ events: [{ id: 'a' }, { id: 'b' }] });
    await expect(t.deliver(signed(two))).rejects.toBe(down);
    add.mockRestore();
    expect((await t.deliver(signed(two))).status).toBe(200);
    expect(t.deliveries.map(delivery => delivery.events)).toEqual([[{ id: 'a', duplicate: false }, { id: 'b', duplicate: false }]]);
  });

  test('a copy that comes while the first is in onDelivery is 503 delivery_in_progress, not delivered; once the first returns, a copy is a duplicate', async () => {
    let finish = () => {};
    let entered = () => {};
    const inside = new Promise<void>(resolve => { entered = resolve; });
    const t = hooks([shipbob], delivery => { t.deliveries.push(delivery); entered(); return new Promise<void>(resolve => { finish = resolve; }); });
    const copy = await copies(fakeDelivery(shipbob.webhook, { url: `${BASE}/webhooks/shipbob`, body: { kit: true } }).request);
    const first = t.deliver(copy());
    await inside;
    const during = await t.deliver(copy());
    expect([during.status, await during.json(), t.deliveries.length]).toEqual([503, { error: 'delivery_in_progress' }, 1]);
    finish();
    expect([(await first).status, (await t.deliver(copy())).status, t.deliveries.length]).toEqual([200, 200, 1]);
  });

  test('a process that dies inside onDelivery loses nothing: once the five-minute lease runs out the provider\'s retry is delivered', async () => {
    let entered = () => {};
    const inside = new Promise<void>(resolve => { entered = resolve; });
    // FastSpring signs the body alone, so the same delivery still verifies five minutes later.
    const t = hooks([fastspring], delivery => {
      t.deliveries.push(delivery);
      entered();
      return t.deliveries.length === 1 ? new Promise<void>(() => undefined) : Promise.resolve(); // the first never ends
    });
    const signed = signedFor(fakeDelivery(fastspring.webhook, { url: BASE }).secret);
    const copy = () => signed(JSON.stringify({ events: [{ id: 'a' }] }));
    void t.deliver(copy());
    await inside;
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 299_000);
      expect((await t.deliver(copy())).status).toBe(503);
      vi.setSystemTime(Date.now() + 2000);
      expect([(await t.deliver(copy())).status, t.deliveries.length]).toEqual([200, 2]);
    } finally { vi.useRealTimers(); }
  });

  test('a delivery with one event done and one new hands the app the new one alone; both are done afterwards', async () => {
    const t = hooks([fastspring]);
    const signed = signedFor(fakeDelivery(fastspring.webhook, { url: BASE }).secret);
    for (const ids of [['a'], ['a', 'b'], ['b'], ['a', 'b']]) expect((await t.deliver(signed(JSON.stringify({ events: ids.map(id => ({ id })) })))).status).toBe(200);
    expect(t.deliveries.map(delivery => delivery.events)).toEqual([[{ id: 'a', duplicate: false }], [{ id: 'a', duplicate: true }, { id: 'b', duplicate: false }]]);
  });

  test('an id twice in one delivery is one claim: delivered once, its second a duplicate, and done afterwards', async () => {
    const t = hooks([fastspring]);
    const signed = signedFor(fakeDelivery(fastspring.webhook, { url: BASE }).secret);
    const twice = JSON.stringify({ events: [{ id: 'a' }, { id: 'a' }] });
    expect([(await t.deliver(signed(twice))).status, (await t.deliver(signed(twice))).status]).toEqual([200, 200]);
    expect(t.deliveries.map(delivery => delivery.events)).toEqual([[{ id: 'a', duplicate: false }, { id: 'a', duplicate: true }]]);
  });

  test('a key is the hash of the entry and id serialized as a pair: one length for any id, two ids never one key', async () => {
    const t = hooks([fastspring]);
    const ids = ['kit', 'x'.repeat(10_000), String.fromCharCode(0xd800), String.fromCharCode(0xfffd)];
    expect((await t.deliver(fastspringOf()(...ids))).status).toBe(200);
    expect(t.added.filter(([, value]) => value === '').map(([key]) => key)).toEqual(ids.map(id => keyOf('done', 'fastspring', id)));
    expect(new Set(t.added.map(([key]) => key.length))).toEqual(new Set([57, 56]));
    expect(t.deliveries[0]?.events.map(event => event.duplicate)).toEqual([false, false, false, false]);
    expect(keyOf('done', 'a:b', 'c')).not.toBe(keyOf('done', 'a', 'b:c'));
  });

  test('two copies at once: one reaches the app, the other is 503; a copy after the first returned is a duplicate, its mark kept', async () => {
    const t = hooks([fastspring], async delivery => { t.deliveries.push(delivery); await new Promise(resolve => { setTimeout(resolve, 5); }); });
    const copy = fastspringOf();
    const statuses = (await Promise.all([t.deliver(copy('a')), t.deliver(copy('a'))])).map(answer => answer.status);
    expect([statuses.toSorted(), t.deliveries.length]).toEqual([[200, 503], 1]);
    expect([(await t.deliver(copy('a'))).status, t.deliveries.length]).toEqual([200, 1]);
    expect([await t.memory.take(keyOf('claim', 'fastspring', 'a')), await t.memory.take(keyOf('done', 'fastspring', 'a'))]).toEqual([null, '']);
  });

  // Where a copy could slip between two store calls: holding the claim, it is 503 at each of them, never delivered.
  const pauses: [string, 'add' | 'take', (key: string, value: string | undefined, found?: unknown) => boolean, boolean][] = [
    ['after the done mark is taken to be kept again', 'take', (key, _, found) => key.startsWith('webhook:done:') && found === '', true],
    ['as the done mark is added, the claim not yet freed', 'add', (key, value, found) => key.startsWith('webhook:done:') && found === undefined, false],
    ['as the claim is freed, the done mark added', 'take', (key, _, found) => key.startsWith('webhook:claim:') && found === undefined, false],
  ];
  for (const [when, method, pausesAt, seenBefore] of pauses) {
    test(`a copy that arrives ${when} is 503`, async () => {
      const t = hooks([fastspring]);
      const copy = fastspringOf();
      if (seenBefore) await t.deliver(copy('a'));
      const pause = held();
      const resume = held();
      let armed = true;
      const { add, take } = { add: t.memory.add.bind(t.memory), take: t.memory.take.bind(t.memory) };
      /** The store call, held open before it runs or after it answers where the case says. */
      const pausing = async <R>(kind: typeof method, key: string, value: string | undefined, call: () => Promise<R>) => {
        const hold = async (found?: R) => { if (kind === method && armed && pausesAt(key, value, found)) { armed = false; pause.open(); await resume.until; } };
        await hold();
        const found = await call();
        await hold(found);
        return found;
      };
      vi.spyOn(t.memory, 'take').mockImplementation((key, value) => pausing('take', key, value, () => take(key, value)));
      vi.spyOn(t.memory, 'add').mockImplementation((key, value, ttl) => pausing('add', key, value, () => add(key, value, ttl)));
      const first = t.deliver(copy('a'));
      await pause.until;
      const during = await t.deliver(copy('a'));
      resume.open();
      expect([during.status, (await first).status, (await t.deliver(copy('a'))).status, t.deliveries.length]).toEqual([503, 200, 200, 1]);
    });
  }

  test('an app that throws frees the claim: its own error out, the retry delivered', async () => {
    const down = new Error('app down');
    let calls = 0;
    const t = hooks([fastspring], () => { calls += 1; return calls === 1 ? Promise.reject(down) : Promise.resolve(); });
    const copy = fastspringOf();
    await expect(t.deliver(copy('a'))).rejects.toBe(down);
    expect([await t.memory.add(keyOf('claim', 'fastspring', 'a'), 'probe', 1), await t.memory.take(keyOf('claim', 'fastspring', 'a'))]).toEqual([true, 'probe']);
    expect([(await t.deliver(copy('a'))).status, calls]).toEqual([200, 2]);
  });

  test('a first copy that ends after its lease frees nothing of the next holder\'s, and its mark makes later copies duplicates', async () => {
    const gates = [held(), held()];
    const inside = [held(), held()];
    const t = hooks([fastspring], async delivery => {
      const at = t.deliveries.push(delivery) - 1;
      inside[at]?.open();
      await gates[at]?.until;
    });
    const copy = fastspringOf();
    const first = t.deliver(copy('a'));
    await inside[0]?.until;
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 301_000);
      const second = t.deliver(copy('a'));
      await inside[1]?.until;
      gates[0]?.open();
      expect((await first).status).toBe(200);
      expect((await t.deliver(copy('a'))).status).toBe(503); // the second still holds its claim
      gates[1]?.open();
      expect([(await second).status, (await t.deliver(copy('a'))).status, t.deliveries.length]).toEqual([200, 200, 2]);
    } finally { vi.useRealTimers(); }
  });

  test('a delivery with one id done, one new and one another request holds is 503: the new one\'s claim freed, the done one still done', async () => {
    const gate = held();
    const inside = held();
    const t = hooks([fastspring], async delivery => {
      t.deliveries.push(delivery);
      if (delivery.events[0]?.id === 'c') { inside.open(); await gate.until; }
    });
    const copy = fastspringOf();
    await t.deliver(copy('a'));
    const holding = t.deliver(copy('c'));
    await inside.until;
    expect((await t.deliver(copy('a', 'b', 'c'))).status).toBe(503);
    expect([await t.memory.take(keyOf('claim', 'fastspring', 'b')), await t.memory.take(keyOf('claim', 'fastspring', 'a'))]).toEqual([null, null]);
    expect(await t.memory.take(keyOf('done', 'fastspring', 'a'))).toBe('');
    gate.open();
    expect((await holding).status).toBe(200);
  });

  test('the 500th of 1,000 claims failing frees the 499 made and throws the store\'s error; the retry delivers all 1,000', async () => {
    const t = hooks([fastspring]);
    const down = new Error('keys down');
    const add = t.memory.add.bind(t.memory);
    let claims = 0;
    const spy = vi.spyOn(t.memory, 'add').mockImplementation((key, value, ttl) =>
      (key.startsWith('webhook:claim:') && (claims += 1) === 500 ? Promise.reject(down) : add(key, value, ttl)));
    const ids = Array.from({ length: 1000 }, (_, at) => String(at));
    await expect(t.deliver(fastspringOf()(...ids))).rejects.toBe(down);
    expect(t.taken.filter(key => key.startsWith('webhook:claim:'))).toHaveLength(499);
    spy.mockRestore();
    expect((await t.deliver(fastspringOf()(...ids))).status).toBe(200);
    expect(t.deliveries.map(delivery => delivery.events.filter(event => !event.duplicate).length)).toEqual([1000]);
  });

  test('a done mark the store fails to add after the app returned throws the store\'s error, the claim freed: a later copy is delivered again', async () => {
    const t = hooks([fastspring]);
    const down = new Error('keys down');
    const add = t.memory.add.bind(t.memory);
    const spy = vi.spyOn(t.memory, 'add').mockImplementation((key, value, ttl) => (key.startsWith('webhook:done:') ? Promise.reject(down) : add(key, value, ttl)));
    const copy = fastspringOf();
    await expect(t.deliver(copy('a'))).rejects.toBe(down);
    spy.mockRestore();
    expect([(await t.deliver(copy('a'))).status, t.deliveries.length]).toEqual([200, 2]);
  });

  test('a body past 1 MiB is 413, read no further than the cap, calling nothing', async () => {
    const t = hooks([shipbob]);
    const total = 4 * 1024 * 1024;
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({ pull(controller) {
      if (pulled >= total) { controller.close(); return; }
      pulled += 64 * 1024;
      controller.enqueue(new Uint8Array(64 * 1024));
    } });
    const answer = await t.deliver(new Request(`${BASE}/webhooks/shipbob`, { method: 'POST', body, duplex: 'half' }));
    expect([answer.status, await answer.json(), t.deliveries.length, pulled < total]).toEqual([413, { error: 'body_too_large' }, 0, true]);
  });

  test('a declared challenge is answered as the entry declares, calling nothing and keeping nothing', async () => {
    const t = hooks([slack]);
    const answer = await t.deliver(fakeDelivery(slack.webhook, { url: `${BASE}/webhooks/slack`, challenge: true }).request);
    expect([answer.status, (await answer.text()).includes('kit-challenge'), t.deliveries.length, t.added.length]).toEqual([200, true, 0, 0]);
  });

  test('an entry with no webhook or no secret, an unknown id or a prototype key is 404 webhook_unknown, its body unread', async () => {
    const t = hooks([shipbob, fastspring, zoominfo], undefined, { shipbob: fakeDelivery(shipbob.webhook, { url: BASE }).secret });
    for (const id of ['fastspring', 'zoominfo', 'kit-unknown', '__proto__', 'constructor']) {
      const request = new Request(`${BASE}/webhooks/${id}`, { method: 'POST', body: '{}' });
      const answer = await t.deliver(request);
      expect([id, answer.status, await answer.json(), request.bodyUsed]).toEqual([id, 404, { error: 'webhook_unknown' }, false]);
    }
    const none = setup([shipbob], [], { oauth: { shipbob: { client: CLIENT } } });
    expect((await none.send('POST', '/webhooks/shipbob', { body: {} })).status).toBe(404);
    expect([t.added.length, t.deliveries.length]).toEqual([0, 0]);
  });
});

describe('the field a connect\'s refusal names', () => {
  const REFUSED = ['connect_field_required', 'connect_field_invalid', 'value_undeclared', 'base_value_invalid', 'base_host_refused',
    'header_value_invalid', 'param_missing', 'param_invalid', 'param_group_missing'];
  /** An entry whose fields throw `error` as the engine reads their choices, inside the one library call a route makes:
   * what an app's own getter, or a store or hook below it, may throw, whatever its words. */
  const throwing = (entry: Entry, error: unknown) => ({ ...entry,
    fields: (entry.fields ?? []).map(field => Object.defineProperty({ ...field }, 'choices', { get() { throw error; } })) }) as Entry;
  /** The key connect's answer as its status and its exact body. */
  const keyAnswer = async (error: unknown) => {
    const answer = await setup([throwing(linearKey, error)]).send('POST', '/connect/linear', { body: { secret: { apiKey: KEY } } });
    return [answer.status, await answer.text()];
  };
  /** The OAuth 2 start's landing. */
  const startLanding = async (error: unknown) => {
    const answer = await setup([throwing({ ...timely, fields: [...timely.fields, { name: 'kitSecret', title: 'Kit', secret: true }] }, error)], [],
      { oauth: { timely: { client: CLIENT } } })
      .send('POST', '/connect/timely', { body: 'accountId=kit-acct', type: FORM });
    return [answer.status, answer.headers.get('location'), answer.headers.get('set-cookie')];
  };
  const landed = (query: string) => [303, `${ORIGIN}/settings?${query}`, null];

  test('a refusal of a field the sign-in declares names it: the key connect in its body, the start on its landing', async () => {
    for (const code of ['connect_field_required', 'connect_field_invalid']) {
      expect(await keyAnswer(new TypeError(`${code}: apiKey`))).toEqual([400, JSON.stringify({ error: code, field: 'apiKey' })]);
      expect(await startLanding(new TypeError(`${code}: accountId`))).toEqual(landed(`error=${code}&provider=timely&field=accountId`));
    }
  });

  // Words that only imitate a refusal of a declared field: a store's or a hook's, another entry's or sign-in's field, a
  // name with a URL's or a line's delimiters, a long one. Each is answered as its code alone, its text nowhere.
  const imitations = ['store: row 7 secret', 'shop', 'apiKey&field=kit', 'apiKey=kit', 'apiKey#kit', 'apiKey\nkit', 'apiKey ', ' apiKey',
    'apiKey: kit', 'accountId&x', 'APIKEY', 'a'.repeat(300), ''];
  test('a refusal whose words name no field the sign-in declares is answered as its code alone, the words nowhere', async () => {
    for (const code of ['connect_field_required', 'connect_field_invalid']) {
      // The key sign-in declares apiKey alone; the OAuth 2 one, accountId: each other's field is none of its own.
      for (const words of [...imitations, 'accountId']) {
        expect([words, ...await keyAnswer(new TypeError(`${code}: ${words}`))]).toEqual([words, 400, JSON.stringify({ error: code })]);
      }
      // An OAuth 2 sign-in reads its plain fields alone: a secret field beside them is none of its own.
      for (const words of [...imitations.map(each => each.replace('apiKey', 'accountId')), 'apiKey', 'kitSecret']) {
        expect([words, ...await startLanding(new TypeError(`${code}: ${words}`))]).toEqual([words, ...landed(`error=${code}&provider=timely`)]);
      }
      // The code with no detail, or with no space after its colon.
      expect(await keyAnswer(new TypeError(code))).toEqual([400, JSON.stringify({ error: code })]);
      expect(await keyAnswer(new TypeError(`${code}:apiKey`))).toEqual([400, JSON.stringify({ error: code })]);
    }
  });

  test('every other refusal is answered as main answers it, its code alone, even when its detail is a declared field', async () => {
    for (const code of REFUSED.filter(each => !each.startsWith('connect_field_'))) {
      expect([code, ...await keyAnswer(new TypeError(`${code}: apiKey`))]).toEqual([code, 400, JSON.stringify({ error: code })]);
      expect([code, ...await startLanding(new TypeError(`${code}: accountId`))]).toEqual([code, ...landed(`error=${code}&provider=timely`)]);
    }
  });

  test('an error not the library\'s own is thrown, the same object, whatever its words', async () => {
    const errors = [new Error('connect_field_invalid: apiKey'), new RangeError('connect_field_required: accountId'), new TypeError('kit: apiKey'),
      Object.defineProperty(new TypeError('x'), 'message', { get: () => 'connect_field_invalid: apiKey' }),
      Object.defineProperty(new TypeError('x'), 'message', { get: () => 'connect_field_invalid: accountId' })];
    for (const error of errors) {
      await expect(keyAnswer(error)).rejects.toBe(error);
      await expect(startLanding(error)).rejects.toBe(error);
    }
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

  test('a library TypeError answers its code alone, never its detail; any other error is thrown to the app', async () => {
    const refused = errorResponse(new TypeError('base_value_invalid: gitlab {host}'));
    expect([refused.status, await refused.json()]).toEqual([400, { error: 'base_value_invalid' }]);
    const bare = errorResponse(new TypeError('connect_field_required'));
    expect([bare.status, await bare.json()]).toEqual([400, { error: 'connect_field_required' }]);
    for (const error of [new Error('store down'), new TypeError("Cannot read properties of undefined (reading 'kit-secret')"), 'text']) {
      expect(() => errorResponse(error)).toThrow();
    }
  });

  // What a person typed into a connect form or sent as an operation's arguments.
  for (const code of ['connect_field_required', 'connect_field_invalid', 'value_undeclared', 'base_value_invalid', 'base_host_refused',
    'header_value_invalid', 'param_missing', 'param_invalid', 'param_group_missing']) {
    test(`a person's ${code} answers 400 with that code alone`, async () => {
      const response = errorResponse(new TypeError(`${code}: kit-detail`));
      expect([response.status, await response.json()]).toEqual([400, { error: code }]);
    });
  }

  test('any other TypeError is thrown, however its message is shaped: a long word, a secret, a store\'s code, the app\'s own config', () => {
    const appSide = ['oauth_client_missing: linear', 'provider_unknown: linear', 'sign_in_unknown: linear oauth2', 'template_missing: linear {clientSecret}',
      'return_to_invalid', 'key_format_unsupported', 'client_id_invalid: linear', 'redirect_uri_required: linear', 'connect_secret_field_missing: own',
      'oauth_options_required', 'code_verifier_required', 'token_missing', 'url_outside_origin', 'base_unknown: eu', 'terminated', 'body_length_mismatch'];
    for (const message of ['a'.repeat(200), 'sk_live_abcdef0123456789', 'store: x', 'param_invalidx', 'param_invalid x', ...appSide]) {
      const error = new TypeError(message);
      expect(() => errorResponse(error), message).toThrow(error);
    }
  });

  test('a TypeError whose message is no string, or whose message getter throws, is thrown itself, the same object', () => {
    const shaped = (message: PropertyDescriptor) => Object.defineProperty(new TypeError('param_invalid: kit'), 'message', message);
    const errors = [shaped({ value: 7 }), shaped({ value: Symbol('param_invalid') }), shaped({ value: { split: () => ['param_invalid'] } }),
      shaped({ get() { throw new Error('getter'); } }), shaped({ get: () => 'param_invalid: kit' })];
    for (const error of errors) {
      let thrown: unknown;
      try { errorResponse(error); } catch (caught) { thrown = caught; }
      expect(thrown).toBe(error);
    }
  });

  // A code-shaped TypeError of the app's own: answered, its text would reach the browser.
  const theirs: [string, (t: ReturnType<typeof setup>, error: TypeError) => Promise<unknown>][] = [
    ['the store\'s insert', (t, error) => { vi.spyOn(t.store.connections, 'insert').mockRejectedValue(error); return connectKey(t.send); }],
    ['the store\'s get', async (t, error) => {
      const { connection } = await (await connectKey(t.send)).json() as { connection: string };
      vi.spyOn(t.store.connections, 'get').mockRejectedValue(error);
      return t.send('DELETE', `/connections/${connection}`);
    }],
    ['the store\'s remove', async (t, error) => {
      const { connection } = await (await connectKey(t.send)).json() as { connection: string };
      vi.spyOn(t.store.connections, 'remove').mockRejectedValue(error);
      return t.send('DELETE', `/connections/${connection}`);
    }],
    ['the keys store\'s add', (t, error) => { vi.spyOn(t.keys, 'add').mockRejectedValue(error); return t.send('POST', '/connect/github'); }],
    ['the keys store\'s take', async (t, error) => {
      const start = await t.send('POST', '/connect/github');
      const state = new URL(start.headers.get('location') ?? '').searchParams.get('state') ?? '';
      vi.spyOn(t.keys, 'take').mockRejectedValue(error);
      return t.send('GET', `/callback/github?code=kit-code&state=${state}`, { origin: null, cookie: start.headers.get('set-cookie')?.split(';')[0] ?? '' });
    }],
    ['user()', (t, error) => { t.user.mockRejectedValue(error); return t.send('GET', '/connections'); }],
  ];
  for (const [name, fail] of theirs) {
    test(`a TypeError of ${name} is thrown to the app, the same object, never answered`, async () => {
      const t = setup([linearKey, github], fakeProvider(linearKey, { key: KEY }), { oauth: { github: { client: CLIENT } } });
      const error = new TypeError('store: row 7 secret');
      await expect(fail(t, error)).rejects.toBe(error);
    });
  }

  test('a store that fails during the key connect is thrown to the app, never answered', async () => {
    const t = setup([linearKey], fakeProvider(linearKey, { key: KEY }));
    vi.spyOn(t.store.connections, 'insert').mockRejectedValue(new Error('store down'));
    await expect(connectKey(t.send)).rejects.toThrow('store down');
  });
});
