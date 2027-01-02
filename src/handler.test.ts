import { createHash, createHmac, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import { defineProvider, signInWith, type Entry, type Webhook } from './catalogue.js';
import { exa } from './catalogue/exa.js';
import { firecrawl } from './catalogue/firecrawl.js';
import { granola } from './catalogue/granola.js';
import { netlify } from './catalogue/netlify.js';
import { slack } from './catalogue/slack.js';
import { unipile } from './catalogue/unipile.js';
import { saleor } from './catalogue/saleor.js';
import { wix } from './catalogue/wix.js';
import { zoom } from './catalogue/zoom.js';
import { ConnectionChanged, GrantRevoked, ProviderHttpError, SecretUnavailable } from './errors.js';
import type { Keys, PaceAsk } from './credentials.js';
import { errorResponse, integrations, type IntegrationEvent } from './handler.js';
import { postgresKeys, postgresStore, type Query } from './postgres.js';
import { redisKeys, type Command } from './redis.js';
import { checkConnectionStore, checkKeys, fakeDelivery, fakeFetch, fakeProvider, memoryKeys, memoryStore } from './testing.js';
import { createVault, keySource } from './vault.js';
import { accountSecret, challengeAnswer, deliveryId, eventIds, newWebhookSecret, readCappedBody, verifyWebhook, webhookAccount } from './webhooks.js';

const keyB64 = () => randomBytes(32).toString('base64');

const acme = defineProvider({
  id: 'acme', name: 'Acme', categories: ['tasks'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [
    { kind: 'oauth2', authorizeUrl: 'https://acme.test/auth', tokenUrl: 'https://acme.test/token' },
    { kind: 'key' },
  ],
  scopes: { default: ['read'] },
  revoke: { url: 'https://acme.test/revoke', token: ['refresh'] },
  http: { baseUrl: 'https://api.acme.test' },
  identify: { request: { path: '/me' }, id: 'id', name: 'name' },
  operations: { 'items.list': { path: '/items', result: [{ id: 'string' }] } },
  webhook: {
    kind: 'hmac', header: 'x-sig', prefix: 'sha256=', signed: '{timestamp}.{body}',
    timestamp: { header: 'x-ts' }, deliveryId: { header: 'x-id' },
    challenge: { when: { path: 'type', equals: 'ping' }, echo: 'challenge' },
  },
});

describe('webhooks', () => {
  const schemes: [string, Webhook][] = [
    ['hmac', acme.webhook],
    ['standard', { kind: 'standard', deliveryId: { header: 'webhook-id' } }],
    ['ed25519', { kind: 'ed25519', header: 'x-ed', signed: '{timestamp}{body}', timestamp: { header: 'x-ts' } }],
    ['publicKey-pem', { kind: 'publicKey', header: 'x-rsa', algorithm: 'rsa-sha256' }],
    ['publicKey-jwks', { kind: 'publicKey', header: 'x-rsa', algorithm: 'rsa-sha512', keyId: 'x-kid' }],
    ['token', { kind: 'token', header: 'x-tok' }],
    ['basic', { kind: 'basic' }],
  ];

  test('a basic webhook whose entry says where a delivery names its account lets that account\'s own password in for its deliveries only', () => {
    const scheme: Webhook = { kind: 'basic', account: ['meta.company', 'meta.owner'] }, mine = accountSecret('kit:shared', '7:12');
    const sent = (pair: string, body: unknown, given: Webhook = scheme, secret: string | string[] = 'kit:shared') => verifyWebhook(given, { method: 'POST', url: 'https://app.test/wh',
      headers: new Headers({ authorization: `Basic ${btoa(pair)}` }), rawBody: new TextEncoder().encode(typeof body === 'string' ? body : JSON.stringify(body)) }, secret);
    // The same user, another password, which is not the entry's and differs by account.
    expect(mine).toMatch(/^kit:[\w-]{43}$/u);
    expect(new Set([mine, 'kit:shared', accountSecret('kit:shared', '7:13'), accountSecret('kit:other', '7:12')]).size).toBe(4);
    // The user is up to the first colon, and the rest is the key.
    expect(accountSecret('kit:pass:word', '7:12')).toBe(`kit:${createHmac('sha256', 'pass:word').update('7:12').digest('base64url')}`);
    expect([sent(mine, { meta: { company: '7', owner: '12' } }), sent(mine, { meta: { company: 7, owner: 12 } })]).toEqual([true, true]);
    // Read from account 7:12 at the provider, it lets in no delivery that names another account, or none, and none of an entry that names no account.
    for (const body of [{ meta: { company: '7', owner: '13' } }, { meta: { company: '8', owner: '12' } }, { meta: { company: '7' } }, { meta: { company: '7:12' } }, {}, 'no json']) {
      expect([sent(mine, body), sent('kit:shared', body)]).toEqual([false, true]);
    }
    expect(sent(mine, { meta: { company: '7', owner: '12' } }, { kind: 'basic' })).toBe(false);
    // The password made from any of the entry's secrets, as while one is replaced by another.
    expect(sent(mine, { meta: { company: '7', owner: '12' } }, scheme, ['kit:next', 'kit:shared'])).toBe(true);
    expect(sent(mine, { meta: { company: '7', owner: '12' } }, scheme, ['kit:next'])).toBe(false);
    // Not where the delivery could act as another account's: a deauthorization names its account elsewhere, and an id that does not begin with the account
    // (one of each event of a list, one in a header, one of the body with the account left out or not first) could be the id of another account's delivery.
    const paths = ['meta.company', 'meta.owner'], body = { meta: { company: '7', owner: '12' }, id: 'x', events: [{ id: 'another account\'s' }], event: 'gone', target: '8:1' };
    const apart: Webhook[] = [{ ...scheme, deauthorize: { when: { path: 'event', equals: 'gone' }, account: 'target' } }, { ...scheme, deliveryId: { body: [...paths], each: 'events' } },
      { ...scheme, deliveryId: { header: 'x-id' } }, { ...scheme, deliveryId: { body: ['id'] } }, { ...scheme, deliveryId: { body: ['id', ...paths] } }, { ...scheme, deliveryId: { body: ['meta.company', 'id'] } }];
    for (const given of apart) expect([sent(mine, body, given), sent('kit:shared', body, given), webhookAccount(given, body)]).toEqual([false, true, null]);
    for (const given of [scheme, { ...scheme, deliveryId: { body: [...paths, 'id'] } }, { ...scheme, deliveryId: { body: [...paths] } }] satisfies Webhook[]) {
      expect([sent(mine, body, given), webhookAccount(given, body)]).toEqual([true, '7:12']);
    }
    expect(webhookAccount(scheme, { meta: { company: '7', owner: 12 } })).toBe('7:12');
    expect([webhookAccount({ kind: 'basic' }, { meta: { company: '7', owner: 12 } }), webhookAccount(scheme, null)]).toEqual([null, null]);
  });

  test.each(schemes)('verifies valid %s delivery and rejects tampering / replay', async (_name, scheme) => {
    const now = Date.now();
    const { secret, request } = fakeDelivery(scheme, { url: 'https://app.test/wh', body: { ok: true }, at: now });
    const rawBody = new Uint8Array(await request.arrayBuffer());
    const input = { method: request.method, url: request.url, headers: request.headers, rawBody };
    expect(verifyWebhook(scheme, input, secret)).toBe(true);
    expect(verifyWebhook(scheme, input, 'wrong-secret')).toBe(false);
    if (scheme.kind !== 'token' && scheme.kind !== 'basic') {
      expect(verifyWebhook(scheme, { ...input, rawBody: new TextEncoder().encode('{"ok":false}') }, secret)).toBe(false);
    }
    if (scheme.kind === 'hmac' || scheme.kind === 'standard' || scheme.kind === 'ed25519') {
      const old = fakeDelivery(scheme, { url: 'https://app.test/wh', body: { ok: true }, at: now - 600_000 });
      expect(verifyWebhook(scheme, { method: old.request.method, url: old.request.url, headers: old.request.headers, rawBody: new Uint8Array(await old.request.arrayBuffer()) }, old.secret)).toBe(false);
    }
  });

  test('challengeAnswer, deliveryId, eventIds & readCappedBody', async () => {
    const { secret, request } = fakeDelivery(acme.webhook, { url: 'https://app.test/wh', challenge: true });
    const rawBody = new Uint8Array(await request.arrayBuffer());
    const req = { method: request.method, url: request.url, headers: request.headers, rawBody };
    const ans = challengeAnswer(acme.webhook, req, secret);
    expect(ans?.status).toBe(200);
    expect(await ans?.json()).toEqual({ challenge: 'kit-challenge' });
    expect(deliveryId(acme.webhook, req)).toBe('kit-delivery');
    const batch: Webhook = { kind: 'token', header: 'x-t', deliveryId: { body: ['id'], each: 'events' } };
    expect(eventIds(batch, { method: 'POST', url: 'https://app.test/wh', headers: new Headers(), rawBody: new TextEncoder().encode(JSON.stringify({ events: [{ id: 'e1' }, { id: 'e2' }] })) })).toEqual(['e1', 'e2']);
    expect(await readCappedBody(new Request('https://x.test', { method: 'POST', body: 'abc' }), 10)).toEqual(Buffer.from('abc'));
    expect(await readCappedBody(new Request('https://x.test', { method: 'POST', body: 'abcdef' }), 3)).toBeNull();
  });

  test('verifies rotated secret lists and rejects empty or wrong lists across schemes', async () => {
    for (const [, scheme] of schemes) {
      const { secret, request } = fakeDelivery(scheme, { url: 'https://app.test/wh', body: { ok: true } });
      const req = { method: request.method, url: request.url, headers: request.headers, rawBody: new Uint8Array(await request.arrayBuffer()) };
      expect(verifyWebhook(scheme, req, ['wrong-new', secret])).toBe(true);
      expect(verifyWebhook(scheme, req, [secret, 'wrong-old'])).toBe(true);
      expect(verifyWebhook(scheme, req, ['wrong-1', 'wrong-2'])).toBe(false);
      expect(verifyWebhook(scheme, req, [])).toBe(false);
    }
    const ch = fakeDelivery(acme.webhook, { url: 'https://app.test/wh', challenge: true });
    const req = { method: ch.request.method, url: ch.request.url, headers: ch.request.headers, rawBody: new Uint8Array(await ch.request.arrayBuffer()) };
    expect(challengeAnswer(acme.webhook, req, ['old-secret', ch.secret])?.status).toBe(200);
    expect(challengeAnswer(acme.webhook, req, [])).toBeNull();
    const unsignedHook: Webhook = { kind: 'hmac', header: 'x-sig', challenge: { echo: { query: 'challenge' }, text: true, unsigned: true } };
    expect(challengeAnswer(unsignedHook, { method: 'GET', url: 'https://app.test/wh?challenge=hi', headers: new Headers(), rawBody: new Uint8Array() }, [])).toBeNull();
    expect(challengeAnswer(unsignedHook, { method: 'GET', url: 'https://app.test/wh?challenge=hi', headers: new Headers(), rawBody: new Uint8Array() }, 's')?.status).toBe(200);
  });
});

describe('handler, stores & testing contracts', () => {
  test.each([
    [exa, null], [granola, null],
    [signInWith(firecrawl, 'key'), 'https://api.firecrawl.dev/v2/team/credit-usage'],
    [unipile, 'https://api.unipile.com/v2/accounts/?limit=1'],
  ] as const)('key sign-in records whether the provider accepted the key (%s)', async (entry, url) => {
    const store = memoryStore();
    const baseUrl = 'https://app.test/api';
    const owner = { tenantId: 't', ownerId: 'o' };
    const requests: string[] = [];
    const app = integrations({
      entries: [entry], baseUrl, store, keys: memoryKeys(), keySource: keySource({ 1: keyB64() }),
      user: () => Promise.resolve(owner), returnTo: '/settings', onRevokeFailed: () => undefined,
      fetch: (input, init) => {
        const request = new Request(input, init);
        requests.push(`${request.method} ${request.url}`);
        const good = request.headers.get('authorization') === 'Bearer good' || request.headers.get('x-api-key') === 'good';
        return Promise.resolve(good ? Response.json({ success: true }) : Response.json({}, { status: 401 }));
      },
    });
    const save = (apiKey: string) => app.handler(new Request(`${baseUrl}/connect/${entry.id}`, {
      method: 'POST', headers: { origin: 'https://app.test', 'content-type': 'application/json' }, body: JSON.stringify({ secret: { apiKey } }),
    }));
    if (url) {
      expect((await save('bad')).status).toBe(401);
      expect(await store.connections.list('t', 'o')).toEqual([]);
    }
    const answer = await save('good');
    const { connection, unverified } = await answer.json() as { connection: string; unverified?: true };
    expect([answer.status, unverified, requests]).toEqual([201, url ? undefined : true, url ? [`GET ${url}`, `GET ${url}`] : []]);
    const listed = await (await app.handler(new Request(`${baseUrl}/connections`))).json() as { id: string; unverified?: true }[];
    expect([listed[0]?.id, listed[0]?.unverified]).toEqual([connection, unverified]);
  });

  test.each([
    ['missing_scope', 200], ['token_revoked', 200], ['token_revoked', 401],
    ['reconnected', 200], ['reconnected', 401], ['refreshed', 200],
  ] as const)('an API refusal updates only the rejected grant (%s, HTTP %i)', async (failure, status) => {
    const owner = { tenantId: 'team', ownerId: 'user' };
    const store = memoryStore();
    const keys = keySource({ 1: keyB64() });
    const vault = createVault({ tenantKeys: store.tenantKeys, keys });
    const expired = failure === 'refreshed';
    const sealed = await vault.seal(owner.tenantId, 'row', { accessToken: 'value',
      refreshToken: expired ? 'refresh' : null, expiresAt: expired ? new Date(0).toISOString() : null });
    // A custom store may advance its version by more than one.
    const replace = store.connections.replace.bind(store.connections);
    if (expired) store.connections.replace = async (id, value, version) =>
      await replace(id, value, version) && replace(id, value, version + 1);
    await store.connections.insert({ id: 'row', ...owner, provider: 'slack', kind: 'oauth2', account: null, accountKey: null, values: { domain: 'slack.com' }, sealed });
    const app = integrations({
      entries: [slack], baseUrl: 'https://app.test/api', store, keys: memoryKeys(), keySource: keys,
      oauth: { slack: { client: { clientId: 'id', clientSecret: 'secret' } } },
      user: () => Promise.resolve(owner), returnTo: '/settings', onRevokeFailed: () => undefined,
      fetch: async input => {
        if (new Request(input).url.endsWith('/oauth.v2.access')) return Response.json({ ok: true, access_token: 'fresh', expires_in: 3600 });
        if (failure === 'reconnected') await store.connections.replace('row', sealed, 1, { unverified: false });
        return Response.json({ ok: false, error: failure === 'missing_scope' ? failure : 'token_revoked' }, { status });
      },
    });
    const api = await app.open(slack, 'row', owner);
    await expect(api?.json('/auth.test')).rejects.toThrow(failure === 'missing_scope' ? ProviderHttpError : GrantRevoked);
    if (expired) expect((await store.connections.read('row'))?.version).toBe(3);
    expect(await store.connections.get('row')).toMatchObject(failure === 'token_revoked' || expired
      ? { status: 'needs_reauth', lastError: 'grant_revoked' } : { status: 'active', lastError: null });
  });

  describe('open shares the connection pace', () => {
    const owner = { tenantId: 'team', ownerId: 'user' };
    const paced = (minIntervalMs?: number, auth: Entry['auth'][0] = { kind: 'key' }) => defineProvider({
      id: 'paced', name: 'Paced', categories: ['tasks'], fields: [{ name: 'apiKey', title: 'API key', secret: true }],
      auth: [auth], http: { baseUrl: 'https://api.paced.test', ...minIntervalMs === undefined ? {} : { minIntervalMs } },
    });
    const setup = async (entry: ReturnType<typeof paced>, keys: Keys = memoryKeys(), answer = () => Response.json({})) => {
      const store = memoryStore();
      const keySecret = keySource({ 1: keyB64() });
      const { kind } = entry.auth[0];
      const sealed = await createVault({ tenantKeys: store.tenantKeys, keys: keySecret }).seal(owner.tenantId, 'row',
        kind === 'oauth2' ? { accessToken: 'k', refreshToken: null, expiresAt: null } : { apiKey: 'k' });
      await store.connections.insert({ id: 'row', ...owner, provider: 'paced', kind, account: null, accountKey: null, values: {}, sealed });
      const sent: number[] = [];
      const app = integrations({
        entries: [entry], baseUrl: 'https://app.test/api', store, keys, keySource: keySecret,
        user: () => Promise.resolve(owner), returnTo: '/settings', onRevokeFailed: () => undefined,
        ...kind === 'oauth2' && { oauth: { paced: { client: { clientId: 'id', clientSecret: 'secret' } } } },
        fetch: () => { sent.push(Date.now()); return Promise.resolve(answer()); },
      });
      return { app, sent };
    };
    const key = 'pace:paced:row';
    const asked = (pace: { mock: { calls: [key: string, intervalMs: number, ask?: PaceAsk | undefined][] } }) => pace.mock.calls.map(([k, intervalMs, ask]) => ({ key: k, intervalMs, ask }));
    const call = (intervalMs: number, ask: PaceAsk = { maxWaitMs: 60_000 }) => ({ key, intervalMs, ask });
    const recordedKeys = () => {
      const keys = memoryKeys();
      const answers: number[] = [];
      const store = keys.pace.bind(keys);
      const pace = vi.spyOn(keys, 'pace').mockImplementation(async (...args) => { const answer = await store(...args); answers.push(answer); return answer; });
      return { keys, pace, answers };
    };

    test('two clients opened for one connection share its pace', async () => {
      const entry = paced(150);
      const { keys, pace, answers } = recordedKeys();
      const { app } = await setup(entry, keys);
      const [first, second] = await Promise.all([app.open(entry, 'row', owner), app.open(entry, 'row', owner)]);
      await Promise.all([first?.json('/a'), second?.json('/b')]);
      expect(asked(pace)).toEqual([call(150), call(150)]);
      const [none, left] = answers.sort((a, b) => a - b);
      expect(none).toBe(0);
      expect(left).toBeGreaterThan(0);
      expect(left).toBeLessThanOrEqual(150);
    });

    test('the fourth argument of open overrides the entry interval', async () => {
      const { keys, pace } = recordedKeys();
      const bare = paced();
      await (await (await setup(bare, keys)).app.open(bare, 'row', owner, { minIntervalMs: 150 }))?.json('/a');
      expect(asked(pace)).toEqual([call(150)]);
      pace.mockClear();
      const slow = paced(500);
      await (await (await setup(slow, keys)).app.open(slow, 'row', owner, { minIntervalMs: 150 }))?.json('/a');
      expect(asked(pace)).toEqual([call(150)]);
    });

    test.each([[150.5, 151], [200_000_000, 86_400_000]])('an interval of %d reaches the store as %d', async (interval, stored) => {
      const entry = paced(interval);
      const { keys, pace } = recordedKeys();
      const { app } = await setup(entry, keys);
      await expect((await app.open(entry, 'row', owner))?.json('/a')).resolves.toEqual({});
      expect(asked(pace)).toEqual([call(stored)]);
    });

    test.each([
      { kind: 'oauth2', authorizeUrl: 'https://paced.test/auth', tokenUrl: 'https://paced.test/token' },
      { kind: 'token', request: { url: 'https://paced.test/token', body: { key: '{apiKey}' } } },
    ] as const)('a $kind connection shares the pace too', async auth => {
      const entry = paced(150, auth);
      const { keys, pace } = recordedKeys();
      const { app } = await setup(entry, keys, () => Response.json({ access_token: 't', token_type: 'bearer', expires_in: 3600 }));
      await (await app.open(entry, 'row', owner))?.json('/a');
      expect(asked(pace)).toEqual([call(150)]);
    });

    test.each([
      [undefined, { minIntervalMs: 0 }],
      [150, { minIntervalMs: 0 }],
      [undefined, undefined],
    ])('a connection with no interval, or an option of 0, asks the store nothing (entry interval %s, options %j)', async (declared, options) => {
      const entry = paced(declared);
      const { keys, pace } = recordedKeys();
      const { app, sent } = await setup(entry, keys);
      await expect((await app.open(entry, 'row', owner, options))?.json('/a')).resolves.toEqual({});
      expect(pace).not.toHaveBeenCalled();
      expect(sent).toHaveLength(1);
    });

    test.each([
      ['the entry', 150, undefined],
      ['the option', undefined, { minIntervalMs: 150 }],
    ])('a store with no pace keeps the local clock on the interval of %s', async (_from, declared, options) => {
      const entry = paced(declared);
      const { add, get, take, prune } = memoryKeys();
      const { app, sent } = await setup(entry, { add, get, take, prune });
      const api = await app.open(entry, 'row', owner, options);
      const started = Date.now();
      await api?.json('/a');
      await api?.json('/b');
      expect((sent[1] ?? 0) - started).toBeGreaterThanOrEqual(140);
    });

    test('a rate limit on one client holds the pace for the others', async () => {
      const entry = paced(50);
      const { keys, pace, answers } = recordedKeys();
      const { app } = await setup(entry, keys, () => new Response(null, { status: 429, headers: { 'retry-after': '2' } }));
      const first = await app.open(entry, 'row', owner);
      await expect(first?.json('/a', { method: 'POST', json: {} })).rejects.toMatchObject({ code: 'rate_limited' });
      expect(asked(pace)).toEqual([call(50), call(50, { holdMs: 2000 })]);
      const waiting = new AbortController();
      const second = (await app.open(entry, 'row', owner))?.json('/b', { signal: waiting.signal });
      await vi.waitFor(() => { expect(answers).toHaveLength(3); });
      expect(answers[2]).toBeGreaterThan(1500);
      waiting.abort();
      await expect(second).rejects.toMatchObject({ code: 'unavailable' });
    });

    test('the retries an app opens a client with are those of its calls', async () => {
      const entry = defineProvider({ ...paced(), http: { baseUrl: 'https://api.paced.test', retry: { limit: 1, maxWaitMs: 1, defaultWaitMs: 1 } } });
      const { app, sent } = await setup(entry, memoryKeys(), () => new Response(null, { status: 429 }));
      for (const [options, total] of [[{}, 2], [{ retry: { limit: 0 } }, 3], [{ retry: { limit: 3 } }, 7]] as const) {
        await expect((await app.open(entry, 'row', owner, options))?.json('/a', { method: 'POST', json: {} })).rejects.toMatchObject({ code: 'rate_limited' });
        expect(sent).toHaveLength(total);
      }
    });

    test('callers that give up under overload leave a queue no longer than the accepted wait', async () => {
      const entry = defineProvider({ ...paced(), http: { baseUrl: 'https://api.paced.test', minIntervalMs: 50, retry: { limit: 0, maxWaitMs: 500 } } });
      const { keys, answers } = recordedKeys();
      const { app, sent } = await setup(entry, keys);
      const api = await app.open(entry, 'row', owner);
      const giveUp = new AbortController();
      const calls = Promise.allSettled(Array.from({ length: 60 }, async () => api?.json('/a', { signal: giveUp.signal })));
      await vi.waitFor(() => { expect(answers).toHaveLength(60); });
      setTimeout(() => { giveUp.abort(); }, 100);
      const ended = await calls;
      const refused = ended.filter(call => call.status === 'rejected' && call.reason instanceof ProviderHttpError && call.reason.detail === 'paced');
      expect(refused.length).toBeGreaterThanOrEqual(40);
      expect(answers.filter(wait => wait > 500)).toHaveLength(refused.length);
      expect(sent).toHaveLength(ended.filter(call => call.status === 'fulfilled').length);
      // An accepted wait of 500 ms and one 50 ms slot make the queue at most 550 ms long. Sixty slots would be 3,000.
      await new Promise(resolve => { setTimeout(resolve, 700); });
      await expect(api?.json('/last')).resolves.toEqual({});
      expect(answers.at(-1)).toBe(0);
    });
  });

  test('integrations() OAuth 2 connect, open, webhooks & disconnect', async () => {
    const client = { clientId: 'cid', clientSecret: 'csec' };
    const keyAcme = signInWith(acme, 'key');
    const { fetch } = fakeFetch([
      ...fakeProvider(acme, { key: 'oauth-tok', client }),
      ...fakeProvider(keyAcme, { key: 'api-key-1' }),
    ]);
    const delivered: unknown[] = [];
    const whSecret = fakeDelivery(acme.webhook, { url: 'https://app.test/api/webhooks/acme' }).secret;
    const owner = { tenantId: 't1', ownerId: 'u1' };
    let signedIn: typeof owner | null = owner;
    const app = integrations({
      entries: [acme],
      baseUrl: 'https://app.test/api',
      store: memoryStore(),
      keys: memoryKeys(),
      keySource: keySource({ 1: keyB64() }),
      oauth: { acme: { client } },
      webhooks: { secrets: { acme: whSecret }, onDelivery: d => { delivered.push(d); return Promise.resolve(); } },
      user: () => Promise.resolve(signedIn),
      returnTo: '/settings',
      onRevokeFailed: () => undefined,
      fetch,
    });

    signedIn = null;
    expect((await app.handler(new Request('https://app.test/api/providers'))).status).toBe(401);
    signedIn = owner;

    expect(await (await app.handler(new Request('https://app.test/api/providers'))).json()).toMatchObject([{ id: 'acme', kind: 'oauth2' }]);

    const startRes = await app.handler(new Request('https://app.test/api/connect/acme', { method: 'POST', headers: { origin: 'https://app.test' } }));
    expect(startRes.status).toBe(303);
    const cookie = (startRes.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const consentRes = await fetch(startRes.headers.get('location') ?? '');
    const cbRes = await app.handler(new Request(consentRes.headers.get('location') ?? '', { headers: { cookie } }));
    expect(cbRes.status).toBe(303);
    expect(cbRes.headers.get('location')).toContain('provider=acme');
    expect(cbRes.headers.get('location')).toContain('connected=');
    const conns = await (await app.handler(new Request('https://app.test/api/connections'))).json() as { id: string }[];
    expect(conns).toHaveLength(1);
    const api = await app.open(acme, conns[0]?.id ?? '', owner);
    expect(await api?.items.list()).toEqual([{ id: 'kit-1' }]);

    const ch = fakeDelivery(acme.webhook, { url: 'https://app.test/api/webhooks/acme', challenge: true });
    expect(await (await app.handler(ch.request)).json()).toEqual({ challenge: 'kit-challenge' });
    const ev = fakeDelivery(acme.webhook, { url: 'https://app.test/api/webhooks/acme', body: { id: 1 } });
    expect((await app.handler(ev.request.clone())).status).toBe(200);
    expect((await app.handler(ev.request.clone())).status).toBe(200);
    expect(delivered).toHaveLength(1);

    expect((await app.handler(new Request(`https://app.test/api/connections/${conns[0]?.id ?? ''}`, { method: 'DELETE', headers: { origin: 'https://app.test' } }))).status).toBe(204);
    expect(await app.open(acme, conns[0]?.id ?? '', owner)).toBeNull();
    expect(errorResponse(new ProviderHttpError('rate_limited', 429)).status).toBe(429);
    const refused = errorResponse(new TypeError('param_unknown: titel'));
    expect([refused.status, await refused.json()]).toEqual([400, { error: 'param_unknown' }]);
    expect(() => errorResponse(new Error('x'))).toThrow('x');
  });

  test('operational lifecycle: health/re-auth, observability events, rotated webhooks, key pruning, and KEK rotation', async () => {
    const client = { clientId: 'cid', clientSecret: 'csec' };
    const tokenEntry = defineProvider({
      id: 'tok', name: 'Tok', fields: [{ name: 'apiKey', title: 'Key', secret: true }],
      auth: [{ kind: 'token', request: { url: 'https://tok.test/oauth/token', body: { key: '{apiKey}' } } }],
      http: { baseUrl: 'https://api.tok.test' },
      identify: { request: { path: '/me' }, id: 'id', name: 'name' },
      operations: { 'ping.get': { path: '/ping', result: { ok: 'boolean' } } },
    });
    const anonOAuth = defineProvider({
      id: 'anon', name: 'Anon',
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://anon.test/auth', tokenUrl: 'https://anon.test/token' }],
      scopes: { default: ['read'] },
      http: { baseUrl: 'https://{endpoint}', host: '*.anon.test' },
      save: { endpoint: 'tokenAnswer.endpoint' },
    });
    const fieldedOAuth = defineProvider({
      id: 'shop', name: 'Shop',
      fields: [{ name: 'site', title: 'Site' }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://{site}.shop.test/auth', tokenUrl: 'https://{site}.shop.test/token' }],
      scopes: { default: ['read'] },
      http: { baseUrl: 'https://{site}.shop.test', host: '*.shop.test' },
    });
    let refreshMode: 'ok' | 'transient' | 'revoked' = 'ok';
    let tokenFail = false;
    let acmeAccountId = 'kit-account';
    let anonEndpoint = 'tenant-a.anon.test';
    const baseRoutes = fakeProvider(acme, { key: 'oauth-tok', client, expiresIn: 0 });
    const tokRoutes = fakeProvider(tokenEntry, { key: 'tok-secret' });
    const anonRoutes = fakeProvider(anonOAuth, { key: 'anon-tok', client, expiresIn: 0, values: { endpoint: 'tenant-a.anon.test' } });
    const shopRoutes = fakeProvider(fieldedOAuth, { key: 'shop-tok', client, expiresIn: 0, values: { site: 'my-store' } });
    const { fetch, calls } = fakeFetch([
      {
        method: 'GET',
        url: 'https://api.acme.test/me',
        respond: () => Response.json({ id: acmeAccountId, name: 'Kit' }),
      },
      {
        method: 'POST',
        url: 'https://anon.test/token',
        respond: () => Response.json({ access_token: 'anon-tok', token_type: 'bearer', refresh_token: 'kit-refresh', expires_in: 3600, endpoint: anonEndpoint }),
      },
      {
        method: 'POST',
        url: 'https://acme.test/token',
        respond: async req => {
          const cloned = req.clone();
          const text = await cloned.text();
          if (text.includes('grant_type=refresh_token')) {
            if (refreshMode === 'transient') return Response.json({ error: 'temporarily_unavailable' }, { status: 503 });
            if (refreshMode === 'revoked') return Response.json({ error: 'invalid_grant' }, { status: 400 });
            return Response.json({ access_token: 'oauth-tok', token_type: 'bearer', refresh_token: 'kit-refresh', expires_in: 3600 });
          }
          const matched = baseRoutes.find(r => r.method === 'POST' && typeof r.url === 'function' && r.url(new URL(req.url)));
          return matched ? matched.respond(req) : Response.json({ error: 'missing' }, { status: 500 });
        },
      },
      {
        method: 'POST',
        url: 'https://tok.test/oauth/token',
        respond: async req => {
          if (tokenFail) return Response.json({ error: 'invalid_client' }, { status: 401 });
          const matched = tokRoutes.find(r => r.method === 'POST' && typeof r.url === 'function' && r.url(new URL(req.url)));
          return matched ? matched.respond(req) : Response.json({ error: 'missing' }, { status: 500 });
        },
      },
      ...baseRoutes,
      ...tokRoutes,
      ...anonRoutes,
      ...shopRoutes,
    ]);

    const store = memoryStore();
    const keys = memoryKeys();
    const k1 = keyB64(), k2 = keyB64();
    const events: IntegrationEvent[] = [];
    let observerMode: 'ok' | 'throw' | 'reject' = 'ok';
    const whSecret = fakeDelivery(acme.webhook, { url: 'https://app.test/api/webhooks/acme' }).secret;
    let deliveryFail = false;
    const owner = { tenantId: 't1', ownerId: 'u1' };
    const otherOwner = { tenantId: 't2', ownerId: 'u2' };
    let currentOwner = owner;
    const makeApp = (ks = keySource({ 1: k1 }), customStore = store) => integrations({
      entries: [acme, tokenEntry, anonOAuth, fieldedOAuth],
      baseUrl: 'https://app.test/api',
      store: customStore,
      keys,
      keySource: ks,
      oauth: { acme: { client }, anon: { client }, shop: { client } },
      webhooks: {
        secrets: { acme: ['rotated-new-secret', whSecret] },
        onDelivery: () => (deliveryFail ? Promise.reject(new ProviderHttpError('forged-secret-code' as 'unavailable', 500)) : Promise.resolve()),
      },
      user: () => Promise.resolve(currentOwner),
      returnTo: '/settings',
      onRevokeFailed: () => undefined,
      onEvent: event => {
        events.push(event);
        if (observerMode === 'throw') throw new Error('observer_boom');
        if (observerMode === 'reject') return Promise.reject(new Error('async_observer_boom'));
      },
      fetch,
    });
    expect(() => integrations({
      entries: [acme], baseUrl: 'https://app.test/api', store, keys, keySource: keySource({ 1: k1 }), oauth: { acme: { client } },
      webhooks: { secrets: { acme: [] }, onDelivery: () => Promise.resolve() }, user: () => Promise.resolve(owner), returnTo: '/s', onRevokeFailed: () => undefined,
    })).toThrow('webhook_secret_invalid');
    const app = makeApp();

    const connectOAuth = async (providerId = 'acme', reconnect?: string, form?: string) => {
      const suffix = reconnect === undefined ? '' : `?reconnect=${encodeURIComponent(reconnect)}`;
      const headers: Record<string, string> = { origin: 'https://app.test', ...form === undefined ? {} : { 'content-type': 'application/x-www-form-urlencoded' } };
      const start = await app.handler(new Request(`https://app.test/api/connect/${providerId}${suffix}`, { method: 'POST', headers, ...form === undefined ? {} : { body: form } }));
      if (start.headers.get('location')?.startsWith('https://app.test/settings')) return start.headers.get('location') ?? '';
      const cookie = (start.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
      const consent = await fetch(start.headers.get('location') ?? '');
      const cb = await app.handler(new Request(consent.headers.get('location') ?? '', { headers: { cookie } }));
      return cb.headers.get('location') ?? '';
    };

    const connId = new URL(await connectOAuth()).searchParams.get('connected') ?? '';
    let listed = await (await app.handler(new Request('https://app.test/api/connections'))).json() as { id: string; status: string; lastError: string | null; lastRefreshedAt: string | null }[];
    expect(listed[0]).toMatchObject({ id: connId, status: 'active', lastError: null, lastRefreshedAt: null });

    observerMode = 'throw';
    expect(await (await app.open(acme, connId, owner))?.items.list()).toEqual([{ id: 'kit-1' }]);
    observerMode = 'reject';
    listed = await (await app.handler(new Request('https://app.test/api/connections'))).json() as typeof listed;
    expect(listed[0]?.status).toBe('active');
    expect(listed[0]?.lastRefreshedAt).toEqual(expect.any(String));

    await connectOAuth();
    observerMode = 'ok';
    refreshMode = 'transient';
    await expect((await app.open(acme, connId, owner))?.items.list()).rejects.toThrow(ProviderHttpError);
    expect((await store.connections.get(connId))?.status).toBe('active');

    refreshMode = 'revoked';
    await expect((await app.open(acme, connId, owner))?.items.list()).rejects.toThrow(GrantRevoked);
    listed = await (await app.handler(new Request('https://app.test/api/connections'))).json() as typeof listed;
    expect(listed[0]).toMatchObject({ id: connId, status: 'needs_reauth', lastError: 'grant_revoked' });

    refreshMode = 'ok';
    const revokesBefore = calls.filter(c => c.url === 'https://acme.test/revoke').length;
    acmeAccountId = 'different-account';
    expect(await connectOAuth('acme', connId)).toContain('error=account_mismatch');
    expect((await store.connections.get(connId))?.status).toBe('needs_reauth');
    expect(calls.filter(c => c.url === 'https://acme.test/revoke').length).toBe(revokesBefore + 1);
    acmeAccountId = 'kit-account';
    const reconnectedId = new URL(await connectOAuth('acme', connId)).searchParams.get('connected') ?? '';
    expect(reconnectedId).toBe(connId);
    listed = await (await app.handler(new Request('https://app.test/api/connections'))).json() as typeof listed;
    expect(listed[0]).toMatchObject({ id: connId, status: 'active', lastError: null });

    const anonId = new URL(await connectOAuth('anon')).searchParams.get('connected') ?? '';
    expect(await app.markNeedsReauth(anonId, owner, 'grant_revoked')).toBe(true);
    anonEndpoint = 'tenant-b.anon.test';
    expect(await connectOAuth('anon', anonId)).toContain('error=account_mismatch');
    expect((await store.connections.get(anonId))?.status).toBe('needs_reauth');
    anonEndpoint = 'tenant-a.anon.test';
    expect(new URL(await connectOAuth('anon', anonId)).searchParams.get('connected')).toBe(anonId);
    expect((await store.connections.list(owner.tenantId, owner.ownerId)).filter(c => c.provider === 'anon')).toHaveLength(1);
    expect((await store.connections.get(anonId))?.status).toBe('active');
    expect(await connectOAuth('anon', 'missing-id')).toContain('error=connection_unknown');

    const shopId = new URL(await connectOAuth('shop', undefined, 'site=my-store')).searchParams.get('connected') ?? '';
    expect(await app.markNeedsReauth(shopId, owner, 'grant_revoked')).toBe(true);
    expect(new URL(await connectOAuth('shop', shopId)).searchParams.get('connected')).toBe(shopId);
    expect((await store.connections.get(shopId))?.status).toBe('active');

    await expect(app.markNeedsReauth(connId, owner, 'arbitrary-secret' as 'reauth_required')).rejects.toThrow('reauth_reason_invalid');
    expect(await app.markNeedsReauth(connId, otherOwner, 'reauth_required')).toBe(false);
    expect(await app.markNeedsReauth(connId, owner, 'reauth_required', { expectedVersion: 999 })).toBe(false);
    expect(await app.markNeedsReauth(connId, owner, 'reauth_required')).toBe(true);
    expect((await store.connections.get(connId))?.lastError).toBe('reauth_required');
    const noStatusConnections = { ...store.connections, get: () => Promise.reject(new Error('should_not_read')), read: () => Promise.reject(new Error('should_not_read')) };
    delete noStatusConnections.setStatus;
    expect(await makeApp(keySource({ 1: k1 }), { ...store, connections: noStatusConnections }).markNeedsReauth(connId, owner, 'reauth_required')).toBe(false);

    currentOwner = otherOwner;
    const tokRes = await app.handler(new Request('https://app.test/api/connect/tok', {
      method: 'POST', headers: { origin: 'https://app.test', 'content-type': 'application/json' },
      body: JSON.stringify({ secret: { apiKey: 'tok-secret' } }),
    }));
    const { connection: tokId } = await tokRes.json() as { connection: string };
    tokenFail = true;
    await expect((await app.open(tokenEntry, tokId, otherOwner))?.ping.get()).rejects.toThrow(ProviderHttpError);
    expect(await store.connections.get(tokId)).toMatchObject({ status: 'needs_reauth', lastError: 'rejected' });
    const failingStatusStore = { ...store, connections: { ...store.connections, setStatus: () => Promise.reject(new Error('db_down_secret')) } };
    await expect((await makeApp(keySource({ 1: k1 }), failingStatusStore).open(tokenEntry, tokId, otherOwner))?.ping.get()).rejects.toThrow(ProviderHttpError);
    tokenFail = false;

    const ev = fakeDelivery(acme.webhook, { url: 'https://app.test/api/webhooks/acme', body: { id: 1 } });
    expect((await app.handler(ev.request.clone())).status).toBe(200);
    expect((await app.handler(ev.request.clone())).status).toBe(200);
    expect((await app.handler(new Request('https://app.test/api/webhooks/acme', { method: 'POST', headers: { 'x-sig': 'bad', 'x-ts': '1' }, body: '{}' }))).status).toBe(401);
    deliveryFail = true;
    const ev2 = fakeDelivery(acme.webhook, { url: 'https://app.test/api/webhooks/acme', body: { id: 2 } });
    ev2.request.headers.set('x-id', 'kit-delivery-fail');
    await expect(app.handler(ev2.request)).rejects.toThrow(ProviderHttpError);
    expect(events.find(event => event.type === 'webhook.failed')).toEqual({ type: 'webhook.failed', provider: 'acme', errorCode: 'unknown' });

    await keys.add('ephemeral:1', 'v', 1);
    await new Promise(resolve => { setTimeout(resolve, 1100); });
    expect(await app.pruneKeys()).toBeGreaterThanOrEqual(1);

    const rotatedApp = makeApp(keySource({ 1: k1, 2: k2 }));
    expect(await rotatedApp.rewrapAllTenantKeys()).toEqual({ rotated: 2, skipped: 0, conflicts: 0 });
    expect(await rotatedApp.rewrapAllTenantKeys()).toEqual({ rotated: 0, skipped: 2, conflicts: 0 });
    const k3 = keyB64();
    const conflictStore = { ...store, tenantKeys: { ...store.tenantKeys, replace: () => Promise.resolve(false) } };
    expect(await makeApp(keySource({ 1: k1, 2: k2, 3: k3 }), conflictStore).rewrapAllTenantKeys()).toEqual({ rotated: 0, skipped: 0, conflicts: 2 });
    const v2OnlyApp = makeApp(keySource({ 2: k2 }));
    expect(await (await v2OnlyApp.open(tokenEntry, tokId, otherOwner))?.ping.get()).toEqual({ ok: true });

    expect(await app.disconnect(connId, owner)).toBe(true);
    expect(events.map(e => e.type)).toEqual(expect.arrayContaining([
      'connection.connected', 'token.refreshed', 'token.refresh_failed', 'connection.needs_reauth',
      'connection.status_update_failed', 'webhook.delivered', 'webhook.rejected', 'webhook.failed', 'connection.disconnected',
    ]));
    const serialized = JSON.stringify(events);
    for (const secret of ['oauth-tok', 'kit-refresh', 'csec', 'tok-secret', whSecret, 'rotated-new-secret', 'forged-secret-code', 'db_down_secret']) {
      expect(serialized).not.toContain(secret);
    }
  }, 15_000);

  describe('an API key the provider refuses', () => {
    const owner = { tenantId: 't1', ownerId: 'u1' };
    const keyed = signInWith(acme, 'key');
    const setup = async (entry: Entry, me: () => Response) => {
      const store = memoryStore(), events: IntegrationEvent[] = [], asked: string[] = [];
      let revoked = false;
      const app = integrations({ entries: [entry], baseUrl: 'https://app.test/api', store, keys: memoryKeys(), keySource: keySource({ 1: keyB64() }),
        user: () => Promise.resolve(owner), returnTo: '/', onRevokeFailed: () => undefined, onEvent: event => { events.push(event); },
        fetch: (url, init) => {
          const { pathname } = new URL(new Request(url, init).url);
          if (revoked) asked.push(pathname);
          return Promise.resolve(!revoked ? Response.json({ id: 'a1' }) : pathname === '/me' ? me() : new Response(null, { status: 401 }));
        } });
      const answer = await app.handler(new Request('https://app.test/api/connect/acme', { method: 'POST',
        headers: { origin: 'https://app.test', 'content-type': 'application/json' }, body: JSON.stringify({ secret: { apiKey: 'key-1' } }) }));
      const { connection } = await answer.json() as { connection: string };
      revoked = true;
      return { asked, open: async () => await app.open(entry, connection, owner), health: async () => {
        const row = await store.connections.get(connection);
        return [row?.status ?? 'active', row?.lastError ?? null, events.filter(event => event.type === 'connection.needs_reauth').length];
      } };
    };

    test('needs_reauth is set once the sign-in check refuses it too, and is not checked again', async () => {
      const { asked, open, health } = await setup(keyed, () => new Response(null, { status: 401 }));
      const api = await open();
      await expect(api?.json('/items')).rejects.toMatchObject({ code: 'rejected', status: 401 });
      expect(await health()).toEqual(['needs_reauth', 'rejected', 1]);
      await expect(api?.json('/items')).rejects.toMatchObject({ status: 401 });
      await expect((await open())?.json('/items')).rejects.toMatchObject({ status: 401 });
      expect(await health()).toEqual(['needs_reauth', 'rejected', 1]);
      expect(asked).toEqual(['/items', '/me', '/items', '/items']);
    });

    test.each<[string, Entry, () => Response]>([
      ['one endpoint refuses it, and the sign-in check accepts it', keyed, () => Response.json({ id: 'a1' })],
      ['the sign-in check cannot tell', keyed, () => new Response(null, { status: 503 })],
      ['the entry has no sign-in check', { ...keyed, identify: undefined } as unknown as Entry, () => new Response(null, { status: 401 })],
    ])('the connection stays active when %s', async (_, entry, me) => {
      const { open, health } = await setup(entry, me);
      await expect((await open())?.json('/items')).rejects.toMatchObject({ code: 'rejected', status: 401 });
      expect(await health()).toEqual(['active', null, 0]);
    });
  });

  test('checkConnectionStore catches an adapter that ignores the key check during reconnect', async () => {
    const store = memoryStore();
    const replace = store.connections.replace.bind(store.connections);
    store.connections.replace = (id, value, version) => replace(id, value, version);
    await expect(checkConnectionStore(store)).rejects.toThrow('a checked reconnect left the key unverified');
  });

  test('memoryStore, memoryKeys & redisKeys pass contracts', async () => {
    const shared = memoryKeys();
    await Promise.all([checkKeys(shared), checkKeys(shared)]);
    await checkConnectionStore(memoryStore());

    const paced = memoryKeys();
    await paced.pace('past', 1);
    await paced.pace('ahead', 1, { holdMs: 60_000 });
    await new Promise(resolve => { setTimeout(resolve, 10); });
    expect(await paced.prune()).toBe(1);
    expect(await paced.pace('ahead', 1, { maxWaitMs: 1 })).toBeGreaterThan(1);

    const kv = new Map<string, string>();
    const run: Command = ([cmd, ...args]) => {
      if (cmd === 'SET') {
        const [k = '', v = ''] = args;
        if (kv.has(k)) return Promise.resolve(null);
        kv.set(k, v);
        return Promise.resolve('OK');
      }
      if (cmd === 'EVAL') {
        const k = args[2] ?? '', expected = args[3];
        const v = kv.get(k) ?? null;
        if (v === null || (expected !== undefined && v !== expected)) return Promise.resolve(null);
        kv.delete(k);
        return Promise.resolve(v);
      }
      return Promise.resolve(null);
    };
    const rk = redisKeys(run);
    for (const ttl of [0, -1, 1.5, Number.NaN]) {
      await expect(memoryKeys().add('bad', '1', ttl)).rejects.toThrow('ttl_invalid');
      await expect(rk.add('bad', '1', ttl)).rejects.toThrow('ttl_invalid');
    }
    expect(await rk.add('a', '1', 60)).toBe(true);
    expect(await rk.add('a', '2', 60)).toBe(false);
    expect(await rk.take('a', 'wrong')).toBeNull();
    expect(await rk.take('a', '1')).toBe('1');
    expect(await rk.take('a')).toBeNull();
  });

  test('postgresStore & postgresKeys (PGlite) pass contracts and apply follow-on migration idempotently', async () => {
    type PGlite = { exec(sql: string): Promise<unknown>; query(text: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[] }>; close(): Promise<void> };
    const pgliteMod = '@electric-sql/pglite';
    const { PGlite } = await import(/* @vite-ignore */ pgliteMod) as { PGlite: new () => PGlite };
    const db = new PGlite();
    try {
      await db.exec(readFileSync(new URL('postgres.sql', import.meta.url), 'utf8'));
      await db.exec(`insert into integrations.connections (id, tenant_id, owner_id, provider, kind, "values", sealed)
        values ('legacy', 'team', 'owner', 'exa', 'key', '{}', '{}')`);
      for (const file of ['002', '003', '004', '005', '006', '007', '008', '009', '010', '011'].map(number => `postgres-${number}.sql`)) {
        const sql = readFileSync(new URL(file, import.meta.url), 'utf8');
        await db.exec(sql);
        await db.exec(sql);
      }
      const query: Query = async (text, params) => (await db.query(text, [...params])).rows;
      const store = postgresStore(query);
      expect(await store.connections.get('legacy')).toMatchObject({ provider: 'exa', status: 'active', unverified: true });
      const pgKeys = postgresKeys(query);
      for (const ttl of [0, -1, 1.5, Number.NaN, 2_147_483_648]) {
        await expect(pgKeys.add('bad', '1', ttl)).rejects.toThrow('ttl_invalid');
      }
      await checkKeys(pgKeys);
      expect(await pgKeys.prune()).toBeGreaterThanOrEqual(0);
      await checkConnectionStore(store);
    } finally {
      await db.close();
    }
  }, 15_000);

  test('JWT / JWS webhooks verify HS256, RS256 detached JWKS, ES256, and body-JWT, and reject forged/expired/confused tokens', async () => {
    const b64u = (v: unknown) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
    const req = async (request: Request) => ({ method: request.method, url: request.url, headers: request.headers, rawBody: new Uint8Array(await request.clone().arrayBuffer()) });

    for (const hook of [netlify.webhook, saleor.webhook, wix.webhook]) {
      const { secret, request } = fakeDelivery(hook, { url: 'https://app.test/wh', body: { id: 'evt-1', event: 'deploy' } });
      const delivery = await req(request);
      expect(verifyWebhook(hook, delivery, secret)).toBe(true);
      expect(verifyWebhook(hook, delivery, ['wrong-secret', secret])).toBe(true);
      expect(verifyWebhook(hook, delivery, 'wrong-secret')).toBe(false);
      const tampered = new Uint8Array([...delivery.rawBody, 0x20]);
      expect(verifyWebhook(hook, { ...delivery, rawBody: tampered }, secret)).toBe(false);
    }

    const esHookPem: Webhook = { kind: 'jwt', header: 'authorization', prefix: 'Bearer ', algorithm: 'es256', bodyHash: { claim: 'body_sha256' }, toleranceSeconds: 60 };
    const esHookJwks: Webhook = { kind: 'jwt', header: 'x-jws', algorithm: 'es256', detached: true, keyId: true };
    for (const hook of [esHookPem, esHookJwks]) {
      const { secret, request } = fakeDelivery(hook, { url: 'https://app.test/wh', body: { ok: true } });
      expect(verifyWebhook(hook, await req(request), secret)).toBe(true);
      if ('prefix' in hook && hook.prefix) {
        const noPrefix = new Headers(request.headers);
        noPrefix.set(hook.header, (noPrefix.get(hook.header) ?? '').slice(hook.prefix.length));
        expect(verifyWebhook(hook, { ...(await req(request)), headers: noPrefix }, secret)).toBe(false);
      }
    }

    const wixWithId: Webhook = { kind: 'jwt', algorithm: 'rs256', deliveryId: { body: ['id'] } };
    const wixBatched: Webhook = { kind: 'jwt', algorithm: 'rs256', deliveryId: { body: ['eid'], each: 'events' } };
    const wixDel = fakeDelivery(wixWithId, { url: 'https://app.test/wh', body: {} });
    expect(deliveryId(wixWithId, await req(wixDel.request))).toBe('kit-delivery');
    const wixBatchDel = fakeDelivery(wixBatched, { url: 'https://app.test/wh', body: {} });
    expect(eventIds(wixBatched, await req(wixBatchDel.request))).toEqual(['kit-delivery-1', 'kit-delivery-2']);

    const hsSecret = 'hs-webhook-secret';
    const rawBody = Buffer.from('{"a":1}');
    const bodySha = createHash('sha256').update(rawBody).digest('hex');
    const now = Math.floor(Date.now() / 1000);
    const makeHs = (header: Record<string, unknown>, payload: Record<string, unknown>, sigOverride?: string) => {
      const input = `${b64u(header)}.${b64u(payload)}`;
      const sig = sigOverride ?? createHmac('sha256', hsSecret).update(input).digest('base64url');
      return { method: 'POST', url: 'https://app.test/wh', headers: new Headers({ 'x-webhook-signature': `${input}.${sig}` }), rawBody };
    };
    expect(verifyWebhook(netlify.webhook, makeHs({ alg: 'HS256' }, { iss: 'netlify', sha256: bodySha, iat: now, exp: now + 60 }), hsSecret)).toBe(true);
    expect(verifyWebhook(netlify.webhook, makeHs({ alg: 'none' }, { iss: 'netlify', sha256: bodySha, iat: now }), '')).toBe(false);
    expect(verifyWebhook(netlify.webhook, makeHs({ alg: 'RS256' }, { iss: 'netlify', sha256: bodySha, iat: now }), hsSecret)).toBe(false);
    expect(verifyWebhook(netlify.webhook, makeHs({ alg: 'HS256', b64: false }, { iss: 'netlify', sha256: bodySha, iat: now }), hsSecret)).toBe(false);
    expect(verifyWebhook(netlify.webhook, makeHs({ alg: 'HS256', crit: ['exp'] }, { iss: 'netlify', sha256: bodySha, iat: now }), hsSecret)).toBe(false);
    expect(verifyWebhook(netlify.webhook, makeHs({ alg: 'HS256' }, { iss: 'evil', sha256: bodySha, iat: now }), hsSecret)).toBe(false);
    expect(verifyWebhook(netlify.webhook, makeHs({ alg: 'HS256' }, { iss: 'netlify', sha256: bodySha, exp: now - 120 }), hsSecret)).toBe(false);
    expect(verifyWebhook(netlify.webhook, makeHs({ alg: 'HS256' }, { iss: 'netlify', sha256: bodySha, nbf: now + 120 }), hsSecret)).toBe(false);
    expect(verifyWebhook(netlify.webhook, makeHs({ alg: 'HS256' }, { iss: 'netlify', sha256: bodySha, iat: now - 600 }), hsSecret)).toBe(false);
    expect(verifyWebhook(netlify.webhook, makeHs({ alg: 'HS256' }, { iss: 'netlify', sha256: '0'.repeat(64), iat: now }), hsSecret)).toBe(false);

    const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const rsaPem = rsa.publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const confusedInput = `${b64u({ alg: 'HS256' })}.${b64u({ iat: now })}`;
    const confusedSig = createHmac('sha256', rsaPem).update(confusedInput).digest('base64url');
    expect(verifyWebhook(wix.webhook, { method: 'POST', url: 'https://app.test/wh', headers: new Headers(), rawBody: Buffer.from(`${confusedInput}.${confusedSig}`) }, rsaPem)).toBe(false);

    const encJwks = JSON.stringify({ keys: [{ ...rsa.publicKey.export({ format: 'jwk' }), kid: 'k1', use: 'enc' }] });
    const algJwks = JSON.stringify({ keys: [{ ...rsa.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS512' }] });
    const goodJwks = JSON.stringify({ keys: [{ ...rsa.publicKey.export({ format: 'jwk' }), kid: 'k1', use: 'sig', alg: 'RS256' }] });
    const rawDetHeader = b64u({ alg: 'RS256', kid: 'k1', b64: false, crit: ['b64'] });
    const rawDetSig = sign('sha256', Buffer.concat([Buffer.from(`${rawDetHeader}.`), rawBody]), rsa.privateKey).toString('base64url');
    const rawDetDelivery = { method: 'POST', url: 'https://app.test/wh', headers: new Headers({ 'saleor-signature': `${rawDetHeader}..${rawDetSig}` }), rawBody };
    expect(verifyWebhook(saleor.webhook, rawDetDelivery, goodJwks)).toBe(true);
    expect(verifyWebhook(saleor.webhook, rawDetDelivery, encJwks)).toBe(false);
    expect(verifyWebhook(saleor.webhook, rawDetDelivery, algJwks)).toBe(false);
    const b64DetHeader = b64u({ alg: 'RS256', kid: 'k1' });
    const b64DetSig = sign('sha256', Buffer.from(`${b64DetHeader}.${rawBody.toString('base64url')}`), rsa.privateKey).toString('base64url');
    const b64DetDelivery = { method: 'POST', url: 'https://app.test/wh', headers: new Headers({ 'saleor-signature': `${b64DetHeader}..${b64DetSig}` }), rawBody };
    expect(verifyWebhook(saleor.webhook, b64DetDelivery, goodJwks)).toBe(false);
    expect(verifyWebhook({ kind: 'jwt', header: 'saleor-signature', algorithm: 'rs256', detached: true, keyId: true }, b64DetDelivery, goodJwks)).toBe(true);
    expect(verifyWebhook({ kind: 'jwt', header: 'saleor-signature', algorithm: 'rs256', detached: true, keyId: true }, rawDetDelivery, goodJwks)).toBe(false);
    const badCritHeader = b64u({ alg: 'RS256', kid: 'k1', b64: false, crit: ['b64', 'exp'] });
    const badCritSig = sign('sha256', Buffer.concat([Buffer.from(`${badCritHeader}.`), rawBody]), rsa.privateKey).toString('base64url');
    expect(verifyWebhook(saleor.webhook, { method: 'POST', url: 'https://app.test/wh', headers: new Headers({ 'saleor-signature': `${badCritHeader}..${badCritSig}` }), rawBody }, goodJwks)).toBe(false);

    expect(verifyWebhook({ kind: 'jwt', algorithm: 'rs256', detached: true } as unknown as Webhook, rawDetDelivery, rsaPem)).toBe(false);
    expect(verifyWebhook({ kind: 'jwt', header: 'x-webhook-signature', algorithm: 'hs256' } as unknown as Webhook, makeHs({ alg: 'HS256' }, { iat: now }), hsSecret)).toBe(false);
    expect(verifyWebhook({ kind: 'jwt', header: 'x-sig', algorithm: 'hs256', keyId: true, detached: true }, rawDetDelivery, hsSecret)).toBe(false);
    expect(verifyWebhook({ ...netlify.webhook, toleranceSeconds: -1 }, makeHs({ alg: 'HS256' }, { iss: 'netlify', sha256: bodySha, iat: now }), hsSecret)).toBe(false);
  });
});

describe('Zoom webhook: endpoint validation and deauthorization', () => {
  const url = 'https://app.test/api/webhooks/zoom';
  const sealed = { ciphertext: 'AA==', iv: 'AQEBAQEBAQEBAQEB', authTag: 'AgICAgICAgICAgICAgICAg==', kekVersion: 1, dekVersion: 1, format: 2 } as const;
  const zoomApp = (secret: string | readonly string[], store = memoryStore(), keys = memoryKeys(), deliver = () => Promise.resolve()) => {
    const events: IntegrationEvent[] = [];
    const delivered: unknown[] = [];
    const app = integrations({
      entries: [zoom], baseUrl: 'https://app.test/api', store, keys, keySource: keySource({ 1: keyB64() }),
      oauth: { zoom: { client: { clientId: 'cid', clientSecret: 'csec' } } },
      webhooks: { secrets: { zoom: secret }, onDelivery: d => { delivered.push(d); return deliver(); } },
      user: () => Promise.resolve(null), returnTo: '/settings', onRevokeFailed: () => undefined, onEvent: event => { events.push(event); },
      fetch: () => Promise.reject(new Error('no request leaves a deauthorization')),
    });
    return { app, store, events, delivered };
  };

  test('answers url_validation with the plainToken and its HMAC under the secret that signed it, and only when signed', async () => {
    const { secret, request } = fakeDelivery(zoom.webhook, { url, challenge: true });
    const encryptedToken = createHmac('sha256', secret).update('kit-challenge').digest('hex');
    const { app } = zoomApp(['old-secret', secret]);
    const answer = await app.handler(request.clone());
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ plainToken: 'kit-challenge', encryptedToken });
    const forged = new Request(request.clone(), { headers: { ...Object.fromEntries(request.headers), 'x-zm-signature': 'v0=00' } });
    expect((await zoomApp(secret).app.handler(forged)).status).toBe(401);
  });

  test('app_deauthorized removes every owner\'s OAuth 2 connection to that Zoom user, revokes nothing, and still delivers once', async () => {
    const store = memoryStore();
    const row = (id: string, ownerId: string, kind: 'oauth2' | 'token', account: string) => store.connections.insert({ id, tenantId: ownerId, ownerId,
      provider: 'zoom', kind, account: { id: account, name: account }, values: {}, accountKey: `${kind}:${account}`, sealed });
    await row('a', 'u1', 'oauth2', 'zoom-user');
    await row('b', 'u2', 'oauth2', 'zoom-user');
    await row('c', 'u3', 'oauth2', 'someone-else');
    await row('d', 'u1', 'token', 'zoom-user');
    const body = { event: 'app_deauthorized', payload: { user_id: 'zoom-user', account_id: 'acct', client_id: 'cid', signature: 'sig-1' } };
    const { request, secret } = fakeDelivery(zoom.webhook, { url, body });
    const { app, events, delivered } = zoomApp(secret, store);
    expect((await app.handler(request.clone())).status).toBe(200);
    expect(await store.connections.get('a')).toBeNull();
    expect(await store.connections.get('b')).toBeNull();
    expect(await store.connections.get('c')).not.toBeNull();
    expect(await store.connections.get('d')).not.toBeNull();
    expect(events.filter(event => event.type === 'connection.disconnected')).toEqual([
      { type: 'connection.disconnected', provider: 'zoom', connectionId: 'a', tenantId: 'u1', ownerId: 'u1', actor: null, deauthorized: true },
      { type: 'connection.disconnected', provider: 'zoom', connectionId: 'b', tenantId: 'u2', ownerId: 'u2', actor: null, deauthorized: true },
    ]);
    expect((await app.handler(request.clone())).status).toBe(200);
    expect(delivered).toHaveLength(1);
    const other = fakeDelivery(zoom.webhook, { url, body: { event: 'meeting.started', payload: { user_id: 'someone-else' } } });
    expect((await app.handler(other.request)).status).toBe(200);
    expect(await store.connections.get('c')).not.toBeNull();
  });

  test('refuses a store that cannot find connections by account once a Zoom webhook secret is set', () => {
    const store = memoryStore();
    delete store.connections.withAccount;
    expect(() => zoomApp('s', store)).toThrow('store_account_lookup_missing: zoom');
  });

  const grant = (id: string) => ({ id, tenantId: 't', ownerId: id, provider: 'zoom', kind: 'oauth2' as const,
    account: { id: 'user', name: 'User' }, values: {}, accountKey: 'account', sealed });

  test.each(['', null, 0, '2026-02-30T00:00:00Z'])('a malformed deauthorization time (%j) cannot remove a grant', async deauthorization_time => {
    const store = memoryStore();
    await store.connections.insert(grant('new'));
    const { request, secret } = fakeDelivery(zoom.webhook, { url, body: { event: 'app_deauthorized',
      payload: { user_id: 'user', deauthorization_time } } });
    const { app, delivered } = zoomApp(secret, store);
    await expect(app.handler(request)).rejects.toThrow('deauthorization_time_invalid');
    expect(await store.connections.get('new')).not.toBeNull();
    expect(delivered).toHaveLength(0);
  });

  test.each(['missing', 'future'])('a notice with a %s time protects a reconnect during the first store read', async time => {
    const now = Date.now(), store = memoryStore(), keys = memoryKeys();
    const { request, secret } = fakeDelivery(zoom.webhook, { url, body: { event: 'app_deauthorized',
      payload: { user_id: 'user', ...time === 'future' && { deauthorization_time: new Date(now + 1000).toISOString() } } } });
    const clock = vi.spyOn(performance, 'now').mockReturnValue(now - performance.timeOrigin);
    try {
      await store.connections.insert(grant('old'));
      await store.connections.insert(grant('same-id'));
      const get = keys.get;
      vi.spyOn(keys, 'get').mockImplementationOnce(async key => {
        clock.mockReturnValue(now + 0.5 - performance.timeOrigin);
        await store.connections.replace('same-id', sealed, 1, { unverified: false });
        return get(key);
      });
      const { app } = zoomApp(secret, store, keys);
      expect((await app.handler(request)).status).toBe(200);
      expect(await store.connections.get('old')).toBeNull();
      expect(await store.connections.get('same-id')).toMatchObject({ status: 'active' });
    } finally { clock.mockRestore(); }
  });

  test('a partial cleanup retries its original cutoff and never delivers before the store succeeds', async () => {
    const now = performance.now(), store = memoryStore(), keys = memoryKeys();
    const { request, secret } = fakeDelivery(zoom.webhook, { url, body: { event: 'app_deauthorized', payload: { user_id: 'user' } } });
    const clock = vi.spyOn(performance, 'now').mockReturnValue(now);
    try {
      for (const id of ['one', 'two', 'three']) await store.connections.insert(grant(id));
      const remove = store.connections.remove.bind(store.connections);
      store.connections.remove = async (...args) => {
        if (args[0] === 'two') {
          clock.mockReturnValue(now + 100);
          await store.connections.replace('two', sealed, 1, { unverified: false });
          throw new Error('store unavailable');
        }
        return remove(...args);
      };
      const first = zoomApp(secret, store, keys);
      await expect(first.app.handler(request.clone())).rejects.toThrow('store unavailable');
      expect(first.delivered).toHaveLength(0);
      expect(await store.connections.get('one')).toBeNull();
      store.connections.remove = remove;
      await store.connections.insert(grant('new'));
      const next = zoomApp(secret, store, keys);
      expect((await next.app.handler(request)).status).toBe(200);
      expect((await store.connections.withAccount?.('zoom', 'user'))?.map(row => row.id)).toEqual(['two', 'new']);
      expect(next.delivered).toHaveLength(1);
    } finally { clock.mockRestore(); }
  });

  test('a retry on a new worker reruns the callback without removing a new grant, even without an event time', async () => {
    const { request, secret } = fakeDelivery(zoom.webhook, { url, body: { event: 'app_deauthorized', payload: { user_id: 'user' } } });
    const store = memoryStore(), keys = memoryKeys();
    await store.connections.insert(grant('original'));
    const first = zoomApp(secret, store, keys, () => Promise.reject(new Error('callback failed')));
    await expect(first.app.handler(request.clone())).rejects.toThrow('callback failed');
    expect(await store.connections.get('original')).toBeNull();
    await store.connections.insert(grant('new'));
    const retry = zoomApp(secret, store, keys);
    expect((await retry.app.handler(request.clone())).status).toBe(200);
    expect((await retry.app.handler(request)).status).toBe(200);
    expect(retry.delivered).toHaveLength(1);
    expect(await store.connections.get('new')).toMatchObject({ status: 'active' });
  });

  test('a delayed notice removes an old grant after refresh, but protects a later grant and a reconnect', async () => {
    const store = memoryStore();
    const now = Date.now();
    const clock = vi.spyOn(performance, 'now').mockReturnValue(now - 30_000 - performance.timeOrigin);
    try {
      await store.connections.insert(grant('old'));
      await store.connections.insert(grant('same-id'));
      clock.mockReturnValue(now - performance.timeOrigin);
      const { request, secret } = fakeDelivery(zoom.webhook, { url, body: { event: 'app_deauthorized',
        payload: { user_id: 'user', deauthorization_time: new Date(now - 10_000).toISOString() } } });
      await store.connections.replace('old', sealed, 1);
      await store.connections.replace('same-id', sealed, 1, { unverified: false });
      await store.connections.insert(grant('after'));
      const { app } = zoomApp(secret, store);
      expect((await app.handler(request)).status).toBe(200);
      expect((await store.connections.withAccount?.('zoom', 'user'))?.map(row => row.id)).toEqual(['same-id', 'after']);
    } finally { clock.mockRestore(); }
  });
});

test('Slack retries use event_id and do not rewrite a completed marker', async () => {
  const url = 'https://app.test/api/webhooks/slack';
  const hook: Webhook = { ...slack.webhook };
  delete hook.deliveryId;
  const { request, secret } = fakeDelivery(hook, {
    url, body: { type: 'event_callback', event_id: 'Ev123', event: { type: 'app_mention' } },
  });
  const keys = memoryKeys();
  const add = vi.spyOn(keys, 'add');
  const delivered: unknown[] = [];
  const app = integrations({
    entries: [slack], baseUrl: 'https://app.test/api', store: memoryStore(), keys, keySource: keySource({ 1: keyB64() }),
    oauth: { slack: { client: { clientId: 'id', clientSecret: 'secret' } } },
    webhooks: { secrets: { slack: secret }, onDelivery: ({ events }) => { delivered.push(...events); return Promise.resolve(); } },
    user: () => Promise.resolve(null), returnTo: '/settings', onRevokeFailed: () => undefined,
  });
  for (let n = 0; n < 3; n++) expect((await app.handler(request.clone())).status).toBe(200);
  expect(delivered).toEqual([{ id: 'Ev123', duplicate: false }]);
  expect(add.mock.calls.filter(([key]) => key.startsWith('webhook:done:'))).toHaveLength(1);
});

test('overlapping batches release all claims on conflict or failure and keep event order with bounded store work', async () => {
  const entry = defineProvider({ ...acme, webhook: { kind: 'token', header: 'x-key', deliveryId: { each: true, body: ['id'] } } });
  const keys = memoryKeys(), { get } = keys;
  const delivered: string[][] = [];
  let reading = 0, peak = 0;
  keys.get = async key => {
    peak = Math.max(peak, ++reading);
    try { return await get(key); } finally { reading--; }
  };
  const send = async (...ids: string[]) => (await app.handler(new Request('https://app.test/api/webhooks/acme', {
    method: 'POST', headers: { 'x-key': 'secret' }, body: JSON.stringify(ids.map(id => ({ id }))),
  }))).status;
  const app = integrations({
    entries: [entry], baseUrl: 'https://app.test/api', store: memoryStore(), keys, keySource: keySource({ 1: keyB64() }),
    oauth: { acme: { client: { clientId: 'id', clientSecret: 'secret' } } },
    webhooks: { secrets: { acme: 'secret' }, onDelivery: async ({ events }) => {
      delivered.push(events.map(({ id, duplicate }) => `${duplicate ? '-' : '+'}${id ?? ''}`));
      if (delivered.length === 1) expect(await send('y', 'x', 'z')).toBe(503);
    } },
    user: () => Promise.resolve(null), returnTo: '/settings', onRevokeFailed: () => undefined,
  });
  expect(await send('x')).toBe(200);
  const ids = Array.from({ length: 100 }, (_, i) => String(i));
  vi.spyOn(keys, 'get').mockRejectedValueOnce(new Error('store unavailable'));
  await expect(send(...ids)).rejects.toThrow('store unavailable');
  expect(await send('y', 'x', 'z', 'z', ...ids)).toBe(200);
  expect(await send(...ids)).toBe(200);
  expect(delivered).toEqual([['+x'], ['+y', '-x', '+z', '-z', ...ids.map(id => `+${id}`)]]);
  expect(peak).toBeGreaterThan(1);
  expect(peak).toBeLessThan(ids.length);
});

test('disconnect answers false for a connection that is not there, and throws ConnectionChanged for one a refresh renewed meanwhile, which stays', async () => {
  const owner = { tenantId: 't1', ownerId: 'u1' };
  const store = memoryStore(), ks = keySource({ 1: keyB64() });
  const entry = signInWith(acme, 'key');
  const sealed = await createVault({ tenantKeys: store.tenantKeys, keys: ks }).seal(owner.tenantId, 'c1', { apiKey: 'k' });
  await store.connections.insert({ ...owner, id: 'c1', provider: entry.id, kind: 'key', account: null, accountKey: null, values: {}, sealed });
  let renewed = false;
  const app = integrations({
    entries: [entry], baseUrl: 'https://app.test/api', keys: memoryKeys(), keySource: ks,
    store: { ...store, connections: { ...store.connections, remove: async (...args) => {
      // What a refresh does between the read and the removal: the same grant under a new version.
      if (!renewed) renewed = await store.connections.replace('c1', sealed, 1);
      return store.connections.remove(...args);
    } } },
    user: () => Promise.resolve(owner), returnTo: '/settings', onRevokeFailed: () => undefined,
  });
  expect(await app.disconnect('none', owner)).toBe(false);
  expect(await app.disconnect('c1', { ...owner, ownerId: 'u2' })).toBe(false);
  await expect(app.disconnect('c1', owner)).rejects.toBeInstanceOf(ConnectionChanged);
  expect(await store.connections.get('c1')).not.toBeNull();
  expect(await app.disconnect('c1', owner)).toBe(true);
  expect(await app.disconnect('c1', owner)).toBe(false);
});

test('disconnect throws SecretUnavailable for a connection whose secret the store no longer has, and answers false once the connection is gone too', async () => {
  const owner = { tenantId: 't1', ownerId: 'u1' };
  const store = memoryStore(), ks = keySource({ 1: keyB64() });
  const entry = signInWith(acme, 'key');
  const sealed = await createVault({ tenantKeys: store.tenantKeys, keys: ks }).seal(owner.tenantId, 'c1', { apiKey: 'k' });
  await store.connections.insert({ ...owner, id: 'c1', provider: entry.id, kind: 'key', account: null, accountKey: null, values: {}, sealed });
  let goneToo = false;
  const app = integrations({
    entries: [entry], baseUrl: 'https://app.test/api', keys: memoryKeys(), keySource: ks,
    store: { ...store, connections: { ...store.connections, read: async id => {
      if (goneToo) await store.connections.remove(id, owner.tenantId, owner.ownerId);
      return null;
    } } },
    user: () => Promise.resolve(owner), returnTo: '/settings', onRevokeFailed: () => undefined,
  });
  await expect(app.disconnect('c1', owner)).rejects.toBeInstanceOf(SecretUnavailable);
  goneToo = true;
  expect(await app.disconnect('c1', owner)).toBe(false);
});

test('open throws SecretUnavailable when stored key or token secret has an invalid shape', async () => {
  const owner = { tenantId: 't1', ownerId: 'u1' };
  const store = memoryStore(), ks = keySource({ 1: keyB64() });
  const vault = createVault({ tenantKeys: store.tenantKeys, keys: ks });
  const keyEntry = signInWith(acme, 'key');
  const tokEntry = signInWith(zoom, 'token');
  const app = integrations({
    entries: [keyEntry, tokEntry], baseUrl: 'https://app.test/api', store, keys: memoryKeys(), keySource: ks,
    user: () => Promise.resolve(owner), returnTo: '/settings', onRevokeFailed: () => undefined,
  });
  for (const [id, entry, value] of [
    ['null', keyEntry, null], ['blank-key', keyEntry, { apiKey: ' ' }],
    ['number', tokEntry, { clientSecret: 123 }], ['missing', tokEntry, {}], ['blank-token', tokEntry, { clientSecret: ' ' }],
  ] as const) {
    const sealed = await vault.seal(owner.tenantId, id, value);
    await store.connections.insert({ ...owner, id, provider: entry.id, kind: entry.auth[0].kind, account: null, accountKey: null,
      values: entry === tokEntry ? { clientId: 'app', accountId: 'account' } : {}, sealed });
    await expect(app.open(entry, id, owner), id).rejects.toBeInstanceOf(SecretUnavailable);
  }
});

test('a new webhook secret is one the library\'s own check takes, for each way a provider signs, and none where only the provider has the key', () => {
  const body = '{"a":1}', stamp = String(Math.floor(Date.now() / 1000)), signed = (key: string | Buffer, text: string, encoding: 'hex' | 'base64' | 'base64url') => createHmac('sha256', key).update(text).digest(encoding);
  const passes = (webhook: Webhook, headers: (secret: string) => Record<string, string>) => {
    const [secret, another] = [newWebhookSecret(webhook) ?? '', newWebhookSecret(webhook) ?? ''];
    const check = (given: string) => verifyWebhook(webhook, { method: 'POST', url: 'https://app.test', headers: new Headers(headers(secret)), rawBody: Buffer.from(body) }, given);
    return [secret !== another, check(secret), check(another)];
  };
  const jwt = (secret: string) => { const text = [{ alg: 'HS256' }, {}].map(part => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.'); return `${text}.${signed(secret, text, 'base64url')}`; };
  const taken: [Webhook, (secret: string) => Record<string, string>][] = [
    [{ kind: 'hmac', header: 's' }, secret => ({ s: signed(secret, body, 'hex') })],
    [{ kind: 'hmac', header: 's', secret: 'hex' }, secret => ({ s: signed(Buffer.from(secret, 'hex'), body, 'hex') })],
    [{ kind: 'hmac', header: 's', secret: 'base64' }, secret => ({ s: signed(Buffer.from(secret, 'base64'), body, 'hex') })],
    [{ kind: 'standard' }, secret => ({ 'webhook-id': 'm1', 'webhook-timestamp': stamp, 'webhook-signature': `v1,${signed(Buffer.from(secret.slice('whsec_'.length), 'base64'), `m1.${stamp}.${body}`, 'base64')}` })],
    [{ kind: 'token', header: 's' }, secret => ({ s: secret })],
    [{ kind: 'basic' }, secret => ({ authorization: `Basic ${Buffer.from(secret).toString('base64')}` })],
  ];
  for (const [webhook, headers] of taken) expect(passes(webhook, headers), JSON.stringify(webhook)).toEqual([true, true, false]);
  const secret = newWebhookSecret({ kind: 'jwt', algorithm: 'hs256' }) ?? '';
  expect(verifyWebhook({ kind: 'jwt', algorithm: 'hs256' }, { method: 'POST', url: 'https://app.test', headers: new Headers(), rawBody: Buffer.from(jwt(secret)) }, secret)).toBe(true);
  for (const webhook of [{ kind: 'ed25519', header: 's' }, { kind: 'publicKey', header: 's', algorithm: 'rsa-sha256' }, { kind: 'jwt', algorithm: 'rs256' }] as Webhook[]) expect(newWebhookSecret(webhook)).toBeUndefined();
});
