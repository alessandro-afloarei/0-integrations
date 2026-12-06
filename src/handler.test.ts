import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { defineProvider, signInWith, type Webhook } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { errorResponse, integrations } from './handler.js';
import { postgresKeys, postgresStore, type Query } from './postgres.js';
import { redisKeys, type Command } from './redis.js';
import { checkConnectionStore, checkKeys, fakeDelivery, fakeFetch, fakeProvider, memoryKeys, memoryStore } from './testing.js';
import { keySource } from './vault.js';
import { challengeAnswer, deliveryId, eventIds, readCappedBody, verifyWebhook } from './webhooks.js';

const keyB64 = () => randomBytes(32).toString('base64');

const acme = defineProvider({
  id: 'acme', name: 'Acme', categories: ['tasks'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [
    { kind: 'oauth2', authorizeUrl: 'https://acme.test/auth', tokenUrl: 'https://acme.test/token' },
    { kind: 'key' },
  ],
  scopes: { default: ['read'] },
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
});

describe('handler, stores & testing contracts', () => {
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
    expect(() => errorResponse(new Error('x'))).toThrow('x');
  });

  test('memoryStore, memoryKeys & redisKeys pass contracts', async () => {
    await checkKeys(memoryKeys());
    await checkConnectionStore(memoryStore());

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
    expect(await rk.add('a', '1', 60)).toBe(true);
    expect(await rk.add('a', '2', 60)).toBe(false);
    expect(await rk.take('a', 'wrong')).toBeNull();
    expect(await rk.take('a', '1')).toBe('1');
    expect(await rk.take('a')).toBeNull();
  });

  test('postgresStore & postgresKeys (PGlite) pass contracts', async () => {
    type PGlite = { exec(sql: string): Promise<unknown>; query(text: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[] }>; close(): Promise<void> };
    const pgliteMod = '@electric-sql/pglite';
    const { PGlite } = await import(/* @vite-ignore */ pgliteMod) as { PGlite: new () => PGlite };
    const db = new PGlite();
    try {
      await db.exec(readFileSync(new URL('postgres.sql', import.meta.url), 'utf8'));
      const query: Query = async (text, params) => (await db.query(text, [...params])).rows;
      await checkKeys(postgresKeys(query));
      await checkConnectionStore(postgresStore(query));
    } finally {
      await db.close();
    }
  }, 15_000);
});
