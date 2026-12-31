import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, test, vi } from 'vitest';
import { identifyAccount } from './account.js';
import { credentialCache } from './cache.js';
import { defineProvider, signInWith, withScopes, type Entry } from './catalogue.js';
import { hubspot } from './catalogue/hubspot.js';
import { notion } from './catalogue/notion.js';
import { client } from './client.js';
import { finishConnect, startConnect } from './connect.js';
import { accessToken, lockFrom } from './credentials.js';
import { GrantRevoked, RefreshBusy, SecretUnavailable } from './errors.js';
import { authorizeUrl, exchangeCode, refreshGrant, requestToken, revokeGrant, tokenSource } from './oauth.js';
import { fakeFetch, fakeProvider, memoryKeys, memoryLock, memoryStore } from './testing.js';
import { createVault, keySource } from './vault.js';

const keyB64 = () => randomBytes(32).toString('base64');

const acme = defineProvider({
  id: 'acme', name: 'Acme',
  fields: [
    { name: 'region', title: 'Region', choices: ['us', 'eu'], default: 'us' },
    { name: 'apiKey', title: 'API key', secret: true },
  ],
  auth: [
    { kind: 'oauth2', authorizeUrl: 'https://{region}.acme.test/auth', tokenUrl: 'https://{region}.acme.test/token', clientAuth: 'basic' },
    { kind: 'key', send: { header: 'x-api-key' } },
    { kind: 'token', fields: [{ name: 'region', title: 'Region', choices: ['us', 'eu'], default: 'us' }, { name: 'clientId', title: 'ID' }, { name: 'clientSecret', title: 'Secret', secret: true }],
      request: { url: 'https://{region}.acme.test/oauth/token', body: { grant_type: 'client_credentials' }, basic: ['{clientId}', '{clientSecret}'] } },
  ],
  scopes: { default: ['read'], requireGranted: true },
  revoke: { url: 'https://{region}.acme.test/revoke', token: ['refresh', 'access'] },
  save: { org: 'org.id' },
  http: { baseUrl: 'https://{region}.acme.test/v1', host: '*.acme.test' },
  identify: { request: { path: '/me' }, id: 'id', name: 'name' },
});

describe('vault & credentials', () => {
  test('the credential cache evicts the least recently used entry and reads never prolong its lifetime', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(0);
    try {
      const cache = credentialCache<number>();
      for (let n = 0; n < 256; n += 1) cache.set(String(n), n);
      now.mockReturnValue(299_999);
      expect(cache.get('0')).toBe(0);
      cache.set('256', 256);
      expect([cache.get('0'), cache.get('1')]).toEqual([0, undefined]);
      now.mockReturnValue(300_000);
      expect([cache.get('0'), cache.get('256')]).toEqual([undefined, 256]);
      cache.delete('256');
      expect(cache.get('256')).toBeUndefined();
    } finally { now.mockRestore(); }
  });

  test('vault seals/opens with AAD binding and supports KEK rotation via rewrap', async () => {
    const store = memoryStore();
    const k1 = keyB64(), k2 = keyB64();
    const v1 = createVault({ tenantKeys: store.tenantKeys, keys: keySource({ 1: k1 }) });
    const sealed = await v1.seal('t1', 'c1', { accessToken: 'tok' });
    expect(await v1.open('t1', 'c1', sealed)).toEqual({ accessToken: 'tok' });
    await expect(v1.open('t2', 'c1', sealed)).rejects.toThrow();
    await expect(v1.open('t1', 'c2', sealed)).rejects.toThrow();
    await expect(v1.open('t1', 'c1', { ...sealed, ciphertext: Buffer.from('bad').toString('base64') })).rejects.toThrow();
    await expect(v1.open('t1', 'c1', { ...sealed, format: 3 as unknown as 2 })).rejects.toBeInstanceOf(SecretUnavailable);
    const v2 = createVault({ tenantKeys: store.tenantKeys, keys: keySource({ 1: k1, 2: k2 }) });
    await v2.rewrapTenantKey('t1');
    const v2Only = createVault({ tenantKeys: store.tenantKeys, keys: keySource({ 2: k2 }) });
    expect(await v2Only.open('t1', 'c1', sealed)).toEqual({ accessToken: 'tok' });
  });

  test('accessToken returns live grant, refreshes expiring grant once, and maps revoked/missing errors', async () => {
    const store = memoryStore();
    const vault = createVault({ tenantKeys: store.tenantKeys, keys: keySource({ 1: keyB64() }) });
    const withLock = lockFrom(memoryKeys());
    const insert = async (grant: unknown) => {
      const id = `c-${String(Math.random())}`;
      await store.connections.insert({ id, tenantId: 't1', ownerId: 'u1', provider: 'acme', kind: 'oauth2', account: null, values: {}, accountKey: null, sealed: await vault.seal('t1', id, grant) });
      return id;
    };
    const liveId = await insert({ accessToken: 'live', refreshToken: 'r1', expiresAt: new Date(Date.now() + 3_600_000).toISOString() });
    expect(await accessToken({ connectionId: liveId, secrets: store.connections, vault, provider: acme, withLock, refresh: () => Promise.reject(new Error('unused')) })).toBe('live');

    const expiresAt = new Date(Date.now() + 600_000).toISOString();
    const refresh = vi.fn(() => Promise.resolve({ accessToken: 'new', refreshToken: 'rotated', expiresAt }));
    const read = (connectionId: string, rejected?: string) =>
      accessToken({ connectionId, secrets: store.connections, vault, provider: acme, withLock, refresh, rejected });
    const short = await insert({ accessToken: 'short', refreshToken: null, expiresAt });
    expect(await read(short)).toBe('short');
    await expect(read(short, 'short')).rejects.toBeInstanceOf(GrantRevoked);
    const renewable = await insert({ accessToken: 'short', refreshToken: 'r1', expiresAt });
    expect(await read(renewable)).toBe('short');
    expect(await read(renewable, 'short')).toBe('new');
    expect(await Promise.all([read(renewable), read(renewable), read(renewable)])).toEqual(['new', 'new', 'new']);
    expect(refresh).toHaveBeenCalledTimes(1);

    let calls = 0;
    const staleId = await insert({ accessToken: 'old', refreshToken: 'r1', expiresAt: new Date(Date.now() - 1000).toISOString() });
    const refreshed = await accessToken({
      connectionId: staleId, secrets: store.connections, vault, provider: acme, withLock,
      refresh: () => { calls += 1; return Promise.resolve({ accessToken: 'new-tok', refreshToken: 'r2', expiresAt: new Date(Date.now() + 3_600_000).toISOString() }); },
    });
    expect([refreshed, calls]).toEqual(['new-tok', 1]);

    const noRefreshId = await insert({ accessToken: 'old', refreshToken: null, expiresAt: new Date(Date.now() - 1000).toISOString() });
    await expect(accessToken({ connectionId: noRefreshId, secrets: store.connections, vault, provider: acme, withLock, refresh: () => Promise.reject(new Error('x')) }))
      .rejects.toBeInstanceOf(GrantRevoked);
    await expect(accessToken({ connectionId: 'missing', secrets: store.connections, vault, provider: acme, withLock, refresh: () => Promise.reject(new Error('x')) }))
      .rejects.toBeInstanceOf(SecretUnavailable);
  });

  describe('many callers on one expired grant', () => {
    const expired = async () => {
      const store = memoryStore(), vault = createVault({ tenantKeys: store.tenantKeys, keys: keySource({ 1: keyB64() }) }), withLock = lockFrom(memoryKeys());
      await store.connections.insert({ id: 'c1', tenantId: 't1', ownerId: 'u1', provider: 'acme', kind: 'oauth2', account: null, values: {}, accountKey: null,
        sealed: await vault.seal('t1', 'c1', { accessToken: 'old', refreshToken: 'r1', expiresAt: new Date(Date.now() - 1000).toISOString() }) });
      return (refresh: Parameters<typeof accessToken>[0]['refresh']) => accessToken({ connectionId: 'c1', secrets: store.connections, vault, provider: acme, withLock, refresh });
    };
    const after = <T>(ms: number, value: T) => new Promise<T>(resolve => { setTimeout(resolve, ms, value); });

    test('all of them get the token of the one that refreshes', async () => {
      const read = await expired();
      const refresh = vi.fn(() => after(200, { accessToken: 'new', refreshToken: 'r2', expiresAt: new Date(Date.now() + 3_600_000).toISOString() }));
      expect(await Promise.all(Array.from({ length: 20 }, () => read(refresh)))).toEqual(Array.from({ length: 20 }, () => 'new'));
      expect(refresh).toHaveBeenCalledTimes(1);
    });

    test('a refresh that takes longer than 5 seconds leaves the others with RefreshBusy', async () => {
      const read = await expired();
      vi.useFakeTimers();
      try {
        const never = vi.fn(() => new Promise<never>(() => undefined));
        void read(never);
        await vi.waitFor(() => { expect(never).toHaveBeenCalled(); });
        const ended = vi.fn();
        const second = read(never).catch((error: unknown) => { ended(); return error; });
        await vi.advanceTimersByTimeAsync(4900);
        expect(ended).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(200);
        expect(await second).toBeInstanceOf(RefreshBusy);
        expect(never).toHaveBeenCalledTimes(1);
      } finally { vi.useRealTimers(); }
    });
  });
});

describe('oauth, connect & account', () => {
  test.each([30, '30'])('a reused client and its token source share expiry for a %j-second token', async expires_in => {
    const entry = signInWith(acme, 'token');
    const values = { region: 'us', clientId: 'c1' };
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    let exchanges = 0;
    try {
      const token = tokenSource(entry, { secret: { clientSecret: 'sec' }, values,
        fetch: () => Promise.resolve(Response.json({ access_token: `t${String(++exchanges)}`, expires_in })) });
      const api = client(entry, { token, values, fetch: (url, init) => Promise.resolve(Response.json(new Request(url, init).headers.get('authorization'))) });
      expect(await api.json('/me')).toBe('Bearer t1');
      expect(await token()).toBe('t1');
      clock.mockReturnValue(now + 29_000);
      expect(await Promise.all([api.json('/me'), api.json('/me'), token()])).toEqual(['Bearer t2', 'Bearer t2', 't2']);
      expect(exchanges).toBe(2);
    } finally { clock.mockRestore(); }
  });

  test.each([0, -1, '10s', { invalid: true }, 1e100])('a token exchange never caches an invalid lifetime (%j)', async expires_in => {
    const token = tokenSource(signInWith(acme, 'token'), { secret: { clientSecret: 'sec' }, values: { region: 'us', clientId: 'c1' },
      fetch: () => Promise.resolve(Response.json({ access_token: 't', expires_in })) });
    await expect(token()).rejects.toMatchObject({ code: 'invalid_response' });
  });

  test('OAuth 2 PKCE authorize -> exchange -> refresh -> revoke round-trip', async () => {
    const client = { clientId: 'cid', clientSecret: 'csec' };
    const { fetch } = fakeFetch(fakeProvider(acme, { key: 'tok-1', values: { region: 'eu' }, client }));
    const verifier = randomBytes(32).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const url = authorizeUrl(acme, { clientId: 'cid', redirectUri: 'https://app.test/cb', scopes: ['read'], state: 'st1', codeChallenge: challenge, values: { region: 'eu' } });
    expect(url.href).toContain('https://eu.acme.test/auth');
    const authRes = await fetch(url);
    const code = new URL(authRes.headers.get('location') ?? '').searchParams.get('code') ?? '';
    const { grant } = await exchangeCode(acme, client, { code, redirectUri: 'https://app.test/cb', codeVerifier: verifier, values: { region: 'eu' }, fetch });
    expect(grant.accessToken).toBe('tok-1');
    const refreshed = await refreshGrant(acme, client, grant.refreshToken ?? '', { values: { region: 'eu' }, fetch });
    expect(refreshed.accessToken).toBe('tok-1');
    await expect(revokeGrant(acme, { client, accessToken: grant.accessToken, refreshToken: grant.refreshToken, values: { region: 'eu' }, fetch })).resolves.toBeUndefined();
    const acct = await identifyAccount(acme, { token: grant.accessToken, values: { region: 'eu' }, fetch });
    expect(acct).toEqual({ account: { id: 'kit-account', name: 'kit-name' }, values: { region: 'eu', org: 'kit-org' } });
  });

  test('startConnect / finishConnect for key, token & oauth2 sign-ins', async () => {
    const keyEntry = signInWith(acme, 'key');
    expect((await startConnect(keyEntry)).fields.map(f => f.name)).toEqual(['region', 'apiKey']);
    const keyFake = fakeFetch(fakeProvider(keyEntry, { key: 'k-good', values: { region: 'us' } }));
    const keyConn = await finishConnect(keyEntry, { secret: { apiKey: 'k-good' }, values: { region: 'us' }, fetch: keyFake.fetch });
    expect(keyConn).toMatchObject({ secret: { apiKey: 'k-good' }, account: { id: 'kit-account', name: 'kit-name' }, values: { region: 'us', org: 'kit-org' } });

    const tokEntry = signInWith(acme, 'token');
    const tokFake = fakeFetch(fakeProvider(tokEntry, { key: 'sec-1', values: { region: 'us', clientId: 'c1' } }));
    const tokConn = await finishConnect(tokEntry, { secret: { clientSecret: 'sec-1' }, values: { region: 'us', clientId: 'c1' }, fetch: tokFake.fetch });
    expect(tokConn).toMatchObject({ secret: { clientSecret: 'sec-1' }, account: { id: 'kit-account' } });
    const reqTok = await requestToken(tokEntry, { secret: { clientSecret: 'sec-1' }, values: { region: 'us', clientId: 'c1' }, fetch: tokFake.fetch });
    expect(reqTok.token).toBe('kit-token');
    const src = tokenSource(tokEntry, { secret: { clientSecret: 'sec-1' }, values: { region: 'us', clientId: 'c1' }, fetch: tokFake.fetch });
    expect(await src()).toBe('kit-token');
    expect(await src('kit-token')).toBe('kit-token');

    const client = { clientId: 'cid', clientSecret: 'csec' };
    const oauthFake = fakeFetch(fakeProvider(acme, { key: 'tok-2', values: { region: 'us' }, client }));
    const started = await startConnect(acme, { clientId: 'cid', redirectUri: 'https://app.test/cb', state: 'st1', values: { region: 'us' } });
    const redir = await oauthFake.fetch(started.url);
    const code = new URL(redir.headers.get('location') ?? '').searchParams.get('code') ?? '';
    const oauthConn = await finishConnect(acme, { client, code, redirectUri: 'https://app.test/cb', codeVerifier: started.codeVerifier, values: { region: 'us' }, fetch: oauthFake.fetch, onRevokeFailed: () => undefined });
    expect(oauthConn).toMatchObject({ secret: { accessToken: 'tok-2' }, account: { id: 'kit-account' }, values: { region: 'us', org: 'kit-org' } });
    expect(await memoryLock()('k', 1, () => Promise.resolve('ok'))).toBe('ok');
  });

  test('regression: OAuth redirect/non-JSON errors, empty body secret, huge expires_in, DPoP & normalized extras', async () => {
    const bodyEntry = defineProvider({
      id: 'bodyauth', name: 'BodyAuth',
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://b.test/auth', tokenUrl: 'https://b.test/token' }],
      revoke: { url: 'https://b.test/revoke', token: ['refresh'] },
      save: { kind: 'tokenAnswer.token_type', ttl: 'tokenAnswer.expires_in' },
      http: { baseUrl: 'https://b.test/api' },
    });
    let sent = 0;
    await expect(refreshGrant(bodyEntry, { clientId: 'cid', clientSecret: '' }, 'r1', { fetch: () => { sent += 1; return Promise.resolve(new Response()); } }))
      .rejects.toThrow('template_missing');
    expect(sent).toBe(0);

    const redirFetch: typeof fetch = () => Promise.resolve(new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 302, headers: { location: 'https://b.test/other', 'content-type': 'application/json' } }));
    await expect(refreshGrant(bodyEntry, { clientId: 'cid', clientSecret: 'sec' }, 'r1', { fetch: redirFetch })).rejects.toMatchObject({ code: 'request_failed', status: 302 });
    await expect(revokeGrant(bodyEntry, { client: { clientId: 'cid', clientSecret: 'sec' }, refreshToken: 'r1', fetch: redirFetch })).rejects.toMatchObject({ code: 'request_failed', status: 302 });
    for (const ct of ['text/plain', 'application/json-seq', 'APPLICATION/JSON', 'application/json ;charset=utf-8', 'application/json']) {
      const badCtFetch: typeof fetch = () => Promise.resolve(new Response(new ReadableStream({ start(c) { c.error(new Error('stream broken')); } }), { status: 400, headers: { 'content-type': ct } }));
      await expect(refreshGrant(bodyEntry, { clientId: 'cid', clientSecret: 'sec' }, 'r1', { fetch: badCtFetch })).rejects.toMatchObject({ code: 'request_failed', status: 400 });
      await expect(revokeGrant(bodyEntry, { client: { clientId: 'cid', clientSecret: 'sec' }, refreshToken: 'r1', fetch: badCtFetch })).rejects.toMatchObject({ code: 'request_failed', status: 400 });
    }
    for (const ct of ['APPLICATION/JSON', 'application/json ; charset=utf-8']) {
      const revokedFetch: typeof fetch = () => Promise.resolve(new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400, headers: { 'content-type': ct } }));
      await expect(refreshGrant(bodyEntry, { clientId: 'cid', clientSecret: 'sec' }, 'r1', { fetch: revokedFetch })).rejects.toBeInstanceOf(GrantRevoked);
      await expect(revokeGrant(bodyEntry, { client: { clientId: 'cid', clientSecret: 'sec' }, refreshToken: 'r1', fetch: revokedFetch })).resolves.toBeUndefined();
    }
    const hugeBody = JSON.stringify({ access_token: 'valid' }).padEnd(10 * 1024 * 1024 + 1);
    await expect(exchangeCode(bodyEntry, { clientId: 'cid', clientSecret: 'sec' }, {
      code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v',
      fetch: () => Promise.resolve(new Response(hugeBody, { status: 200, headers: { 'content-type': 'application/json' } })),
    })).rejects.toMatchObject({ code: 'invalid_response', status: 200 });

    const basicRevokeEntry = defineProvider({
      id: 'revbasic', name: 'RevBasic',
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://b.test/auth', tokenUrl: 'https://b.test/token' }],
      revoke: { client: { url: 'https://b.test/revoke', token: 'refresh', clientAuth: 'basic', body: { token: '{token}' } } },
      http: { baseUrl: 'https://b.test/api' },
    });
    let revSent = 0;
    for (const badSecret of ['', 123 as unknown as string]) {
      await expect(revokeGrant(basicRevokeEntry, { client: { clientId: 'cid', clientSecret: badSecret }, refreshToken: 'r1', fetch: () => { revSent += 1; return Promise.resolve(new Response()); } }))
        .rejects.toThrow('template_missing');
    }
    expect(revSent).toBe(0);

    for (const badExp of [1e20, '10seconds', -1, { toString: null }]) {
      const badExpFetch: typeof fetch = () => Promise.resolve(Response.json({ access_token: 't1', token_type: 'Bearer', expires_in: badExp }));
      await expect(exchangeCode(bodyEntry, { clientId: 'cid', clientSecret: 'sec' }, { code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v', fetch: badExpFetch }))
        .rejects.toMatchObject({ code: 'invalid_response', status: 200 });
    }

    const dpopFetch: typeof fetch = () => Promise.resolve(Response.json({ access_token: 't2', token_type: 'DPoP', expires_in: '3600' }));
    expect((await exchangeCode(bodyEntry, { clientId: 'cid', clientSecret: 'sec' }, { code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v', fetch: dpopFetch })).extras)
      .toMatchObject({ token_type: 'dpop', expires_in: 3600 });
    const bareFetch: typeof fetch = () => Promise.resolve(Response.json({ access_token: 't3', expires_in: '60' }));
    expect((await exchangeCode(bodyEntry, { clientId: 'cid', clientSecret: 'sec' }, { code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v', fetch: bareFetch })).extras)
      .toMatchObject({ token_type: 'bearer', expires_in: 60 });
  });

  test('OAuth 2 request headers travel on exchange, refresh, and revoke, and reject forbidden/invalid headers', async () => {
    const client = { clientId: 'cid', clientSecret: 'csec' };
    const notionFake = fakeFetch(fakeProvider(notion, { key: 'ntok', client }));
    const started = await startConnect(notion, { clientId: 'cid', redirectUri: 'https://app.test/cb', state: 'st1' });
    const code = new URL((await notionFake.fetch(started.url)).headers.get('location') ?? '').searchParams.get('code') ?? '';
    const { grant } = await exchangeCode(notion, client, { code, redirectUri: 'https://app.test/cb', fetch: notionFake.fetch });
    await refreshGrant(notion, client, grant.refreshToken ?? '', { fetch: notionFake.fetch });
    await revokeGrant(notion, { client, accessToken: grant.accessToken, refreshToken: grant.refreshToken, fetch: notionFake.fetch });
    const oauthPosts = notionFake.calls.filter(c => c.method === 'POST');
    expect(oauthPosts).toHaveLength(3);
    expect(oauthPosts.map(c => c.headers['notion-version'])).toEqual(['2026-03-11', '2026-03-11', '2026-03-11']);
    expect(JSON.parse(oauthPosts[2]?.body ?? '')).toEqual({ token: grant.accessToken });
    const nullRefresh = await exchangeCode(notion, client, { code: 'c', redirectUri: 'https://app.test/cb',
      fetch: () => Promise.resolve(Response.json({ access_token: 'ntok-2', token_type: 'bearer', refresh_token: null })) });
    expect(nullRefresh.grant).toEqual({ accessToken: 'ntok-2', refreshToken: null, expiresAt: null });

    const staging = defineProvider({
      id: 'stagingoauth', name: 'StagingOAuth',
      fields: [{ name: 'env', title: 'Env', choices: ['live', 'sandbox'], default: 'sandbox' }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.staging.test/authorize', tokenUrl: 'https://auth.staging.test/token',
        headers: { 'x-env': '{env}', 'x-staging-token': '{appKey}' } }],
      scopes: { default: [] },
      revoke: { url: 'https://auth.staging.test/revoke', token: ['refresh'] },
      http: { baseUrl: 'https://api.staging.test/v1' },
    });
    const stagingFake = fakeFetch(fakeProvider(staging, { key: 'stok', client, values: { env: 'sandbox' } }));
    const stStart = await startConnect(staging, { clientId: 'cid', redirectUri: 'https://app.test/cb', state: 's2', values: { env: 'sandbox' } });
    const stCode = new URL((await stagingFake.fetch(stStart.url)).headers.get('location') ?? '').searchParams.get('code') ?? '';
    const stGrant = (await exchangeCode(staging, client, { code: stCode, redirectUri: 'https://app.test/cb', codeVerifier: stStart.codeVerifier, values: { env: 'sandbox' }, appKey: 'kit-app-key', fetch: stagingFake.fetch })).grant;
    await refreshGrant(staging, client, stGrant.refreshToken ?? '', { values: { env: 'sandbox' }, appKey: 'kit-app-key', fetch: stagingFake.fetch });
    await revokeGrant(staging, { client, refreshToken: stGrant.refreshToken, values: { env: 'sandbox' }, appKey: 'kit-app-key', fetch: stagingFake.fetch });
    expect(stagingFake.calls.filter(c => c.method === 'POST').map(c => [c.headers['x-env'], c.headers['x-staging-token']]))
      .toEqual([['sandbox', 'kit-app-key'], ['sandbox', 'kit-app-key'], ['sandbox', 'kit-app-key']]);
    await expect(exchangeCode(staging, client, { code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v', values: { env: 'sandbox' }, appKey: 'secret-stage-key',
      fetch: () => Promise.resolve(Response.json({ error: 'bad secret-stage-key' }, { status: 400 })) })).rejects.toSatisfy((e: { detail?: string }) => !(e.detail ?? '').includes('secret-stage-key'));
    for (const badHeader of ['authorization', 'Content-Type', 'host', 'cookie']) {
      const bad = defineProvider({
        id: 'badoauth', name: 'BadOAuth',
        auth: [{ kind: 'oauth2', authorizeUrl: 'https://b.test/a', tokenUrl: 'https://b.test/t', headers: { [badHeader]: 'x' } }],
        http: { baseUrl: 'https://b.test/api' },
      });
      expect(() => authorizeUrl(bad, { clientId: 'cid', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'ch' })).toThrow('oauth_header_refused');
    }
    const ctrl = defineProvider({
      id: 'ctrloauth', name: 'CtrlOAuth',
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://b.test/a', tokenUrl: 'https://b.test/t', headers: { 'x-bad': 'ok\r\nevil' } }],
      http: { baseUrl: 'https://b.test/api' },
    });
    expect(() => authorizeUrl(ctrl, { clientId: 'cid', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'ch' })).toThrow('header_value_invalid');
  });

  test("Notion's code exchange, refresh and revoke each send the client's id and secret in HTTP Basic as they are", async () => {
    const client = { clientId: '1f2e3d4c-0000-4000-8000-00000000abcd', clientSecret: 'secret_Ab1+c/D.2' };
    const sent: [string, string | null][] = [];
    const fetch: typeof globalThis.fetch = (url, init) => {
      const request = new Request(url, init);
      sent.push([request.url, request.headers.get('authorization')]);
      return Promise.resolve(Response.json({ access_token: 'ntok', token_type: 'bearer', refresh_token: 'nref' }));
    };
    await exchangeCode(notion, client, { code: 'c', redirectUri: 'https://app.test/cb', fetch });
    await refreshGrant(notion, client, 'nref', { fetch });
    await revokeGrant(notion, { client, accessToken: 'ntok', refreshToken: 'nref', fetch });
    const plain = `Basic ${btoa('1f2e3d4c-0000-4000-8000-00000000abcd:secret_Ab1+c/D.2')}`;
    expect(sent).toEqual([['https://api.notion.com/v1/oauth/token', plain], ['https://api.notion.com/v1/oauth/token', plain],
      ['https://api.notion.com/v1/oauth/revoke', plain]]);
  });

  test("`clientAuth: 'basic'` form-encodes the client's id and secret as the URL Standard serializes a form", async () => {
    const sent: (string | null)[] = [];
    const client = { clientId: 'Az09*-._', clientSecret: "Az09*-._ !'()~+/=:%&é" };
    await refreshGrant(acme, client, 'r', { values: { region: 'us' }, fetch: (url, init) => {
      sent.push(new Request(url, init).headers.get('authorization'));
      return Promise.resolve(Response.json({ access_token: 't', token_type: 'bearer' }));
    } });
    expect(sent.map(header => atob(header?.slice('Basic '.length) ?? ''))).toEqual(['Az09*-._:Az09*-._+%21%27%28%29%7E%2B%2F%3D%3A%25%26%C3%A9']);
  });

  test('withScopes merges and deduplicates named scope sets, preserves entry immutability, and enforces requireGranted', async () => {
    const expanded = withScopes(hubspot, ['tickets']);
    expect(expanded.scopes.default).toEqual([...hubspot.scopes.default, 'crm.objects.tickets.read']);
    expect(hubspot.scopes.default).not.toContain('crm.objects.tickets.read');
    expect(withScopes(expanded, ['tickets']).scopes.default).toEqual(expanded.scopes.default);
    expect(withScopes(signInWith(hubspot, 'oauth2'), ['tickets']).scopes.default).toEqual(expanded.scopes.default);
    expect(signInWith(expanded, 'oauth2').scopes.default).toEqual(expanded.scopes.default);
    expect(withScopes(hubspot, []).scopes.default).toEqual(hubspot.scopes.default);

    const strict = defineProvider({
      id: 'strictscopes', name: 'StrictScopes',
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://s.test/auth', tokenUrl: 'https://s.test/token', repeat: ['scope'] }],
      scopes: { default: ['read'], sets: { write: ['write'], admin: ['read', 'admin'] }, requireGranted: true },
      http: { baseUrl: 'https://api.s.test/v1' },
    });
    const withBoth = withScopes(strict, ['write', 'admin']);
    expect(withBoth.scopes.default).toEqual(['read', 'write', 'admin']);
    const started = await startConnect(withBoth, { clientId: 'cid', redirectUri: 'https://app.test/cb', state: 'st' });
    expect(new URL(started.url).searchParams.get('scope')).toBe('read write admin');
    await expect(finishConnect(withBoth, {
      client: { clientId: 'cid', clientSecret: 'csec' }, code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: started.codeVerifier,
      fetch: () => Promise.resolve(Response.json({ access_token: 't', token_type: 'bearer', scope: 'read write' })),
      onRevokeFailed: () => undefined,
    })).rejects.toMatchObject({ code: 'rejected', detail: 'scope_missing' });

    // Scopes an account may lack are asked for apart from the others, so that HubSpot leaves them out instead of refusing the sign-in.
    const paramsOf = (entry: Entry) => { const [auth] = entry.auth; return auth.kind === 'oauth2' ? auth.authorizeParams : undefined; };
    const enterprise = withScopes(hubspot, ['custom', 'tickets']);
    expect([enterprise.scopes.default, paramsOf(enterprise)]).toEqual([expanded.scopes.default, { optional_scope: 'crm.objects.custom.read' }]);
    expect([paramsOf(expanded), paramsOf(withScopes(enterprise, ['tickets'])), enterprise.auth[1]]).toEqual([undefined, { optional_scope: 'crm.objects.custom.read' }, hubspot.auth[1]]);
    const several = defineProvider({ ...hubspot, scopes: { default: ['a'], optional: { one: ['b', 'c'], two: ['c', 'd'] } } });
    expect(paramsOf(withScopes(withScopes(several, ['one']), ['two']))).toEqual({ optional_scope: 'b c d' });
    const { url } = await startConnect(enterprise, { clientId: 'c', redirectUri: 'https://app.test/cb', state: 's' });
    const { searchParams: sent } = new URL(url);
    expect([sent.get('optional_scope'), sent.get('scope')?.includes('custom')]).toEqual(['crm.objects.custom.read', false]);
    expect(() => withScopes(hubspot, ['unknown' as 'tickets'])).toThrow('scope_set_unknown');
    expect(() => withScopes(acme, [] as never)).toThrow('scope_sets_missing');
  });
});
