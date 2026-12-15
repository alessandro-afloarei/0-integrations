// Sign-in and tokens on a real exchange: what each sign-in writes on the wire, and what it never writes.
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider, signInWith, type Entry } from '0-integrations/catalogue';
import { hubspot } from '0-integrations/catalogue/hubspot';
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import { client as apiClient } from '0-integrations/client';
import { finishConnect, startConnect } from '0-integrations/connect';
import { refreshGrant, revokeGrant, tokenSource } from '0-integrations/oauth';
import { GrantRevoked } from '0-integrations/errors';
import { openWorld, type World } from '../support/world.js';

const base = 'https://api.mech.test/v1';
const tokenUrl = 'https://api.mech.test/oauth/token';
let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());

test("a key sign-in and a token sign-in of one entry each send only their own secret, one after the other", async () => {
  const mech = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key', send: { header: 'api-key' } }, { kind: 'token', fields: [{ name: 'clientId', title: 'Client ID' },
      { name: 'clientSecret', title: 'Client secret', secret: true }],
    request: { url: tokenUrl, body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
    http: { baseUrl: base }, identify: { request: { path: '/me' }, id: 'id' } });
  world.serve([{ url: tokenUrl, respond: () => Response.json({ access_token: 'minted', expires_in: 3600 }) },
    { url: `${base}/me`, respond: request => (request.headers.get('authorization') === 'Bearer minted' || request.headers.get('api-key') === 'pasted'
      ? Response.json({ id: 'acct' }) : Response.json({}, { status: 401 })) }]);
  await expect(finishConnect(signInWith(mech, 'token'), { secret: { clientSecret: 'shh' }, values: { clientId: 'cid' }, fetch: world.fetch }))
    .resolves.toMatchObject({ account: { id: 'acct' } });
  await expect(finishConnect(signInWith(mech, 'key'), { secret: { apiKey: 'pasted' }, fetch: world.fetch })).resolves.toMatchObject({ account: { id: 'acct' } });
  expect(world.seen.map(call => [call.method, call.url, call.headers['content-type'], call.body, call.headers.authorization, call.headers['api-key']])).toEqual([
    ['POST', tokenUrl, 'application/x-www-form-urlencoded;charset=UTF-8', 'grant_type=client_credentials&client_id=cid&client_secret=shh', undefined, undefined],
    ['GET', `${base}/me`, undefined, '', 'Bearer minted', undefined],
    ['GET', `${base}/me`, undefined, '', undefined, 'pasted']]);
  const wire = JSON.stringify(world.seen);
  expect([wire.split('shh').length - 1, wire.split('pasted').length - 1]).toEqual([1, 1]);
});

/** An OAuth 2 entry on the world's hosts: PKCE off so a test needs no verifier, Basic client auth. */
const oauth = defineProvider({ id: 'mech', name: 'Mechanism', auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.mech.test/authorize',
  tokenUrl, pkce: false, clientAuth: 'basic' }], scopes: { default: ['read'], requireGranted: true }, http: { baseUrl: base },
  identify: { request: { path: '/me' }, id: 'id' } });
const client = { clientId: 'cid', clientSecret: 'shh' };
const isToken = (call: { url: string }) => call.url === tokenUrl;
/** An OpenID Connect ID token from an issuer the engine never asked: three base64url parts. */
const idToken = [{ alg: 'none' }, { iss: 'https://elsewhere.test', aud: ['x', 'y'] }, 'sig'].map(part => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.');

test('only an opted-in token endpoint reports granted scopes, with a fresh list on each refresh', async () => {
  const url = hubspot.auth[0].tokenUrl;
  const replies = [['oauth', 'crm.objects.contacts.read'], ['oauth'], [], ['oauth', 42], undefined];
  world.serve([
    { method: 'POST', url, respond: () => Response.json({ access_token: 'a', refresh_token: 'r', hub_id: 42, scopes: replies.shift() }) },
    { method: 'POST', url: tokenUrl, respond: () => Response.json({ access_token: 'a', scopes: ['ignored'] }) },
  ]);
  const { secret } = await finishConnect(hubspot, { client, code: 'code', codeVerifier: 'verifier', redirectUri: 'https://app.mech.test/cb',
    fetch: world.fetch, onRevokeFailed: () => undefined });
  expect(secret.grantedScopes).toEqual(['oauth', 'crm.objects.contacts.read']);
  const refresh = () => refreshGrant(hubspot, client, 'r', { fetch: world.fetch });
  expect((await refresh()).grantedScopes).toEqual(['oauth']);
  expect((await refresh()).grantedScopes).toEqual([]);
  expect((await refresh()).grantedScopes).toBeNull();
  expect(await refresh()).not.toHaveProperty('grantedScopes');
  expect(await refreshGrant(oauth, client, 'r', { fetch: world.fetch })).not.toHaveProperty('grantedScopes');
});

test('a token answer holding `scope: null` and an `id_token` from another issuer connects and refreshes, sent whole or in chunks', async () => {
  const answer = (token: string) => JSON.stringify({ access_token: token, refresh_token: `${token}-r`, expires_in: '3600', scope: null, id_token: idToken });
  world.script(isToken, (_request, response) => {
    const body = answer('first');
    response.writeHead(200, { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(body)) }).end(body);
  }, (_request, response) => {
    // No content-length: chunked, three writes apart.
    response.writeHead(200, { 'content-type': 'application/json' });
    const body = answer('second');
    const parts = [body.slice(0, 9), body.slice(9, 40), body.slice(40)];
    const next = () => { const part = parts.shift(); if (part === undefined) response.end(); else { response.write(part); setTimeout(next, 5); } };
    next();
  });
  world.serve([{ url: `${base}/me`, respond: request => Response.json(request.headers.get('authorization') === 'Bearer first' ? { id: 'acct' } : {}, { status: 200 }) }]);
  const connected = await finishConnect(oauth, { client, code: 'the-code', redirectUri: 'https://app.mech.test/cb', fetch: world.fetch, onRevokeFailed: () => undefined });
  expect(connected).toMatchObject({ secret: { accessToken: 'first', refreshToken: 'first-r' }, account: { id: 'acct' } });
  await expect(refreshGrant(oauth, client, 'first-r', { fetch: world.fetch })).resolves.toMatchObject({ accessToken: 'second', refreshToken: 'second-r' });
  expect(world.seen.map(call => [call.method, call.url, call.headers.authorization])).toEqual([
    ['POST', tokenUrl, `Basic ${Buffer.from('cid:shh').toString('base64')}`], ['GET', `${base}/me`, 'Bearer first'],
    ['POST', tokenUrl, `Basic ${Buffer.from('cid:shh').toString('base64')}`]]);
});

test("raw Basic client credentials: a token server that reads the pair as given connects and refreshes `'basicRaw'`, and refuses `'basic'`'s encoded pair with the code read once", async () => {
  const pair = { clientId: 'kit+client-1', clientSecret: 's+e/c=' };
  const raw = `Basic ${Buffer.from('kit+client-1:s+e/c=').toString('base64')}`;
  world.serve([{ url: tokenUrl, respond: request => (request.headers.get('authorization') === raw
    ? Response.json({ access_token: 'raw', refresh_token: 'raw-r', scope: 'read' }) : Response.json({ error: 'invalid_client' }, { status: 401 })) },
  { url: `${base}/me`, respond: () => Response.json({ id: 'acct' }) }]);
  const rawly = defineProvider({ ...oauth, auth: [{ ...oauth.auth[0], clientAuth: 'basicRaw' }] });
  await expect(finishConnect(rawly, { client: pair, code: 'the-code', redirectUri: 'https://app.mech.test/cb', fetch: world.fetch, onRevokeFailed: () => undefined }))
    .resolves.toMatchObject({ secret: { accessToken: 'raw' }, account: { id: 'acct' } });
  await expect(refreshGrant(rawly, pair, 'raw-r', { fetch: world.fetch })).resolves.toMatchObject({ accessToken: 'raw' });
  let reads = 0;
  await expect(finishConnect(oauth, { client: pair, get code() { reads += 1; return 'the-code'; }, redirectUri: 'https://app.mech.test/cb', fetch: world.fetch,
    onRevokeFailed: () => undefined })).rejects.toMatchObject({ code: 'rejected', status: 401, detail: 'invalid_client' });
  expect([reads, world.seen.filter(isToken).map(call => call.headers.authorization)]).toEqual([1, [raw, raw,
    `Basic ${Buffer.from('kit%2Bclient%2D1:s%2Be%2Fc%3D').toString('base64')}`]]);
});

test('a refresh answered 429 with `invalid_grant` is `rate_limited` with its wait, after one request, and the grant stands', async () => {
  world.script(isToken, (_request, response) => {
    response.writeHead(429, { 'content-type': 'application/json', 'retry-after': '0.2' }).end('{"error":"invalid_grant"}');
  });
  await expect(refreshGrant(oauth, client, 'r', { fetch: world.fetch })).rejects.toMatchObject({ code: 'rate_limited', status: 429, retryAfterMs: 200 });
  expect(world.seen.map(call => call.url)).toEqual([tokenUrl]);
});

test('a typed host the engine refuses reaches nothing, and the code is never read', async () => {
  const typed = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'host', title: 'Host' }], scopes: { default: [] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/authorize', tokenUrl: 'https://{host}/token', pkce: false }],
    http: { baseUrl: 'https://{host}/api', host: '*' } });
  let reads = 0;
  const finish = { client, redirectUri: 'https://app.mech.test/cb', values: { host: '127.0.0.1' }, fetch: world.fetch, onRevokeFailed: () => undefined,
    get code() { reads += 1; return 'the-code'; } };
  await expect(finishConnect(typed, finish)).rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
  expect([reads, world.seen]).toEqual([0, []]);
});

test("a value the callback carries fills one segment of the base, identify proves it, and a foreign one is revoked once", async () => {
  const realm = defineProvider({ id: 'mech', name: 'Mechanism', auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.mech.test/authorize', tokenUrl,
    pkce: false, clientAuth: 'basic' }], scopes: { default: [] }, save: { realmId: 'callback.realmId' },
    revoke: { url: 'https://auth.mech.test/revoke', token: ['refresh'] }, http: { baseUrl: `${base}/company/{realmId}` },
    identify: { request: { path: '/query', query: { query: 'select' } }, id: 'callback.realmId', name: 'name' } });
  let grants = 0;
  world.serve([
    { url: 'https://auth.mech.test/authorize', respond: request => new Response(null, { status: 302,
      headers: { location: `https://app.mech.test/cb?code=c&state=s&realmId=${new URL(request.url).searchParams.get('realm') ?? ''}` } }) },
    { url: tokenUrl, respond: () => Response.json({ access_token: `t${String(++grants)}`, refresh_token: 'r' }) },
    { url: 'https://auth.mech.test/revoke', respond: () => new Response(null, { status: 200 }) },
    { url: url => url.pathname.startsWith('/v1/company/'), respond: request => (request.url === `${base}/company/R/query?query=select`
      ? Response.json({ name: 'Acme' }) : Response.json({ error: 'forbidden' }, { status: 403 })) }]);
  const connect = async (realmId: string) => {
    const back = new URL((await world.fetch(`https://auth.mech.test/authorize?realm=${realmId}`, { redirect: 'manual' })).headers.get('location') ?? '');
    return finishConnect(realm, { client, code: 'c', redirectUri: 'https://app.mech.test/cb', callback: back.searchParams, fetch: world.fetch, onRevokeFailed: () => undefined });
  };
  await expect(connect('R')).resolves.toMatchObject({ values: { realmId: 'R' }, account: { id: 'R', name: 'Acme' } });
  await expect(connect('a%252Fb')).rejects.toMatchObject({ code: 'rejected', status: 403 });
  const sent = world.seen.filter(call => !call.url.includes('/authorize'));
  expect(sent.map(call => [call.method, call.url, call.headers.authorization?.startsWith('Basic') ? 'Basic' : call.headers.authorization])).toEqual([
    ['POST', tokenUrl, 'Basic'], ['GET', `${base}/company/R/query?query=select`, 'Bearer t1'],
    ['POST', tokenUrl, 'Basic'], ['GET', `${base}/company/a%2Fb/query?query=select`, 'Bearer t2'], ['POST', 'https://auth.mech.test/revoke', 'Basic']]);
  expect(sent.filter(call => call.url === tokenUrl).map(call => call.body.includes('realm'))).toEqual([false, false]);
});

test("a revoke the client signs leaves as declared: a DELETE with a JSON body and Basic, a form POST, and a 302 not followed", async () => {
  const deleting = defineProvider({ ...oauth, revoke: { client: { url: 'https://auth.mech.test/applications/{clientId}/grant', method: 'DELETE', token: 'access',
    body: { access_token: '{token}' }, json: true, basic: ['{clientId}', '{clientSecret}'] } } });
  const posting = defineProvider({ ...oauth, revoke: { client: { url: 'https://auth.mech.test/disconnect', token: 'refresh',
    body: { token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' } } } });
  world.script(call => call.url.includes('/applications/') || call.url.endsWith('/disconnect'),
    (_request, response) => { response.writeHead(204).end(); }, (_request, response) => { response.writeHead(204).end(); },
    (_request, response) => { response.writeHead(302, { location: 'https://auth.mech.test/elsewhere' }).end(); });
  const grant = { accessToken: 'at', refreshToken: 'rt', client, fetch: world.fetch };
  await revokeGrant(deleting, grant);
  await revokeGrant(posting, grant);
  await expect(revokeGrant(deleting, grant)).rejects.toMatchObject({ code: 'request_failed', status: 302 });
  expect(world.seen.map(call => [call.method, call.url, call.headers['content-type'], call.headers.authorization, call.body])).toEqual([
    ['DELETE', 'https://auth.mech.test/applications/cid/grant', 'application/json', `Basic ${Buffer.from('cid:shh').toString('base64')}`, '{"access_token":"at"}'],
    ['POST', 'https://auth.mech.test/disconnect', 'application/x-www-form-urlencoded;charset=UTF-8', undefined, 'token=rt&client_id=cid&client_secret=shh'],
    ['DELETE', 'https://auth.mech.test/applications/cid/grant', 'application/json', `Basic ${Buffer.from('cid:shh').toString('base64')}`, '{"access_token":"at"}']]);
});

test('a revoke the client signs, answered 429 with `invalid_grant`, is `rate_limited` after one request: the grant stands', async () => {
  const deleting = defineProvider({ ...oauth, revoke: { client: { url: 'https://auth.mech.test/applications/{clientId}/grant', method: 'DELETE', token: 'access',
    body: { access_token: '{token}' }, json: true, basic: ['{clientId}', '{clientSecret}'] } } });
  world.script(call => call.url.includes('/applications/'), (_request, response) => {
    response.writeHead(429, { 'content-type': 'application/json', 'retry-after': '0.2' }).end('{"error":"invalid_grant"}');
  });
  await expect(revokeGrant(deleting, { accessToken: 'at', client, fetch: world.fetch })).rejects.toMatchObject({ code: 'rate_limited', status: 429, retryAfterMs: 200 });
  expect(world.seen.map(call => [call.method, call.url])).toEqual([['DELETE', 'https://auth.mech.test/applications/cid/grant']]);
});

test("a chosen accounts host beside the API host the token answer names: each request on its own host, the token as the entry sends it", async () => {
  const zoho = defineProvider({ id: 'mech', name: 'Mechanism', scopes: { default: ['a.READ'] },
    fields: [{ name: 'accountsHost', title: 'Data centre', choices: ['accounts.mech.test', 'accounts.mech.eu.test'], default: 'accounts.mech.test' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.mech.test/oauth/v2/auth', tokenUrl: 'https://{accountsHost}/oauth/v2/token', pkce: false,
      send: { header: 'authorization', value: 'Zoho-oauthtoken {token}' } }],
    save: { apiDomain: 'tokenAnswer.api_domain' }, identify: { request: { path: '/organizations' } },
    http: { baseUrl: 'https://{apiDomain}/books/v3', host: ['api.mech.eu.test', 'accounts.mech.test', 'accounts.mech.eu.test'] } });
  world.serve([
    { url: 'https://accounts.mech.test/oauth/v2/auth', respond: () => new Response(null, { status: 302, headers: { location: 'https://app.mech.test/cb?code=c' } }) },
    { url: 'https://accounts.mech.eu.test/oauth/v2/token', respond: () => Response.json({ access_token: 'z', refresh_token: 'zr', api_domain: 'https://api.mech.eu.test' }) },
    { url: url => url.hostname === 'api.mech.eu.test', respond: request => (request.headers.get('authorization') === 'Zoho-oauthtoken z'
      ? Response.json({ organizations: [] }) : Response.json({}, { status: 401 })) }]);
  const begun = await startConnect(zoho, { clientId: 'cid', redirectUri: 'https://app.mech.test/cb', state: 's', values: { accountsHost: 'accounts.mech.eu.test' } });
  const consent = await world.fetch(begun.url, { redirect: 'manual' });
  const code = new URL(consent.headers.get('location') ?? '').searchParams.get('code') ?? '';
  const { values } = await finishConnect(zoho, { client, code, redirectUri: 'https://app.mech.test/cb', values: begun.values,
    fetch: world.fetch, onRevokeFailed: () => undefined });
  expect(values).toEqual({ accountsHost: 'accounts.mech.eu.test', apiDomain: 'https://api.mech.eu.test' });
  await apiClient(zoho, { token: 'z', values, fetch: world.fetch }).request('/contacts');
  await refreshGrant(zoho, client, 'zr', { values, fetch: world.fetch });
  const sent = world.seen.length;
  // A kept value tampered with reaches no one: a foreign host, or one of the entry's hosts in the other's place (the API
  // host as the accounts host, a chosen accounts host as the API host).
  for (const accountsHost of ['evil.test', 'api.mech.eu.test']) {
    await expect(refreshGrant(zoho, client, 'zr', { values: { ...values, accountsHost }, fetch: world.fetch })).rejects.toThrow(new TypeError('base_host_refused: mech'));
  }
  for (const apiDomain of ['evil.test', 'accounts.mech.test', 'https://accounts.mech.eu.test']) {
    await expect(apiClient(zoho, { token: 'z', values: { ...values, apiDomain }, fetch: world.fetch }).request('/contacts')).rejects.toThrow(new TypeError('base_host_refused: mech'));
  }
  expect(world.seen.length).toBe(sent);
  expect(world.seen.map(call => [call.method, call.url, call.headers.authorization?.startsWith('Basic') ? 'Basic' : call.headers.authorization])).toEqual([
    ['GET', begun.url, undefined], ['POST', 'https://accounts.mech.eu.test/oauth/v2/token', undefined],
    ['GET', 'https://api.mech.eu.test/books/v3/organizations', 'Zoho-oauthtoken z'], ['GET', 'https://api.mech.eu.test/books/v3/contacts', 'Zoho-oauthtoken z'],
    ['POST', 'https://accounts.mech.eu.test/oauth/v2/token', undefined]]);
});

test("a region's sign-in host and API host chosen by one value: every request on that region's own pair, and a kept value moved to another region's host reaches no one, its token unread", async () => {
  const cronofy = defineProvider({ id: 'mech', name: 'Mechanism', scopes: { default: ['read'] },
    fields: [{ name: 'apiHost', title: 'Data centre', choices: ['api.mech.test', 'api-de.mech.test'], default: 'api.mech.test',
      hosts: { appHost: { 'api.mech.test': 'app.mech.test', 'api-de.mech.test': 'app-de.mech.test' } } }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{appHost}/oauth/authorize', tokenUrl: 'https://{apiHost}/oauth/token' }],
    identify: { request: { path: '/me' }, id: 'id' },
    http: { baseUrl: 'https://{apiHost}/v1', host: ['api.mech.test', 'api-de.mech.test', 'app.mech.test', 'app-de.mech.test'] } });
  world.serve([
    { url: 'https://app-de.mech.test/oauth/authorize', respond: () => new Response(null, { status: 302, headers: { location: 'https://app.mech.test/cb?code=c' } }) },
    { url: 'https://api-de.mech.test/oauth/token', respond: () => Response.json({ access_token: 'de', refresh_token: 'de-r', expires_in: 3600 }) },
    { url: url => url.hostname === 'api-de.mech.test', respond: request => (request.headers.get('authorization') === 'Bearer de'
      ? Response.json({ id: 'acct' }) : Response.json({}, { status: 401 })) }]);
  const begun = await startConnect(cronofy, { clientId: 'cid', redirectUri: 'https://app.mech.test/cb', state: 's', values: { apiHost: 'api-de.mech.test' } });
  expect(new URL(begun.url).host).toBe('app-de.mech.test');
  const consent = await world.fetch(begun.url, { redirect: 'manual' });
  const code = new URL(consent.headers.get('location') ?? '').searchParams.get('code') ?? '';
  const { values } = await finishConnect(cronofy, { client, code, codeVerifier: begun.codeVerifier, redirectUri: 'https://app.mech.test/cb', values: begun.values,
    fetch: world.fetch, onRevokeFailed: () => undefined });
  expect(values).toEqual({ apiHost: 'api-de.mech.test' });
  await refreshGrant(cronofy, client, 'de-r', { values, fetch: world.fetch });
  await apiClient(cronofy, { token: 'de', values, fetch: world.fetch }).request('/items');
  expect(world.seen.map(call => [call.method, call.url])).toEqual([['GET', begun.url], ['POST', 'https://api-de.mech.test/oauth/token'],
    ['GET', 'https://api-de.mech.test/v1/me'], ['POST', 'https://api-de.mech.test/oauth/token'], ['GET', 'https://api-de.mech.test/v1/items']]);
  // The same grant's kept value moved to another region's host (its sign-in host), or the API host in capitals: refused
  // before the token or the refresh token is read, and no socket opens.
  const sent = world.seen.length;
  let reads = 0;
  for (const apiHost of ['app.mech.test', 'app-de.mech.test', 'API-DE.MECH.TEST']) {
    await expect(Promise.resolve().then(() => apiClient(cronofy, { token: () => { reads += 1; return Promise.resolve('de'); }, values: { apiHost },
      fetch: world.fetch }).request('/items'))).rejects.toThrow(new TypeError('base_host_refused: mech'));
    await expect(refreshGrant(cronofy, { clientId: 'cid', get clientSecret() { reads += 1; return 'shh'; } }, 'de-r', { values: { apiHost }, fetch: world.fetch }))
      .rejects.toThrow(new TypeError('base_host_refused: mech'));
  }
  expect({ reads, requests: world.seen.length - sent }).toEqual({ reads: 0, requests: 0 });
});

test("a typed site under the provider's domain beside its fixed API host: the code and the client secret go to the site, the access token to the API host; a fixed token URL beside a typed base opens no socket", async () => {
  const thinkific = defineProvider({ id: 'mech', name: 'Mechanism', scopes: { default: ['read'] }, fields: [{ name: 'site', title: 'Site' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{site}.mech.test/oauth2/authorize', tokenUrl: 'https://{site}.mech.test/oauth2/token' }],
    identify: { request: { path: '/me' }, id: 'id' }, http: { baseUrl: 'https://api.mech.test/v1', host: '*.mech.test' } });
  world.serve([
    { url: 'https://acme.mech.test/oauth2/authorize', respond: () => new Response(null, { status: 302, headers: { location: 'https://app.mech.test/cb?code=c' } }) },
    { url: 'https://acme.mech.test/oauth2/token', respond: () => Response.json({ access_token: 'site-token', refresh_token: 'site-r', expires_in: 3600 }) },
    { url: url => url.hostname === 'api.mech.test', respond: request => (request.headers.get('authorization') === 'Bearer site-token'
      ? Response.json({ id: 'acct' }) : Response.json({}, { status: 401 })) }]);
  const begun = await startConnect(thinkific, { clientId: 'cid', redirectUri: 'https://app.mech.test/cb', state: 's', values: { site: 'acme' } });
  const consent = await world.fetch(begun.url, { redirect: 'manual' });
  const code = new URL(consent.headers.get('location') ?? '').searchParams.get('code') ?? '';
  const { values } = await finishConnect(thinkific, { client, code, codeVerifier: begun.codeVerifier, redirectUri: 'https://app.mech.test/cb', values: begun.values,
    fetch: world.fetch, onRevokeFailed: () => undefined });
  await refreshGrant(thinkific, client, 'site-r', { values, fetch: world.fetch });
  await apiClient(thinkific, { token: 'site-token', values, fetch: world.fetch }).request('/courses');
  const secretOf = (call: (typeof world.seen)[number]) => ['c', 'shh', 'site-r', 'site-token'].filter(secret => new URLSearchParams(call.body).get('code') === secret
    || call.body.includes(`refresh_token=${secret}`) || call.headers.authorization === `Bearer ${secret}`
    || call.headers.authorization === `Basic ${Buffer.from(`cid:${secret}`).toString('base64')}` || new URLSearchParams(call.body).get('client_secret') === secret);
  expect(world.seen.slice(1).map(call => [new URL(call.url).host, secretOf(call)])).toEqual([['acme.mech.test', ['c', 'shh']], ['api.mech.test', ['site-token']],
    ['acme.mech.test', ['shh', 'site-r']], ['api.mech.test', ['site-token']]]);
  // Keka's shape: the token from a fixed host would reach the site the person types.
  const keka = defineProvider({ ...thinkific, auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.mech.test/authorize', tokenUrl: 'https://login.mech.test/token' }],
    http: { baseUrl: 'https://{site}.mech.test/api', host: '*.mech.test' } });
  const sent = world.seen.length;
  let reads = 0;
  const counted = { clientId: 'cid', get clientSecret() { reads += 1; return 'shh'; } };
  await expect(finishConnect(keka, { client: counted, get code() { reads += 1; return 'c'; }, codeVerifier: 'v'.repeat(43), redirectUri: 'https://app.mech.test/cb',
    values: { site: 'acme' }, fetch: world.fetch, onRevokeFailed: () => undefined })).rejects.toThrow(new TypeError('host_split: mech'));
  expect(() => apiClient(keka, { token: () => { reads += 1; return Promise.resolve('t'); }, values: { site: 'acme' }, fetch: world.fetch })).toThrow(new TypeError('host_split: mech'));
  expect({ reads, requests: world.seen.length - sent }).toEqual({ reads: 0, requests: 0 });
});

test("the app's client id: one encoded segment of the authorize path, and a header on every call and hop, never on a token request", async () => {
  const pathed = defineProvider({ id: 'mech', name: 'Mechanism', scopes: { default: [] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.mech.test/authorize/{clientId}', tokenUrl, pkce: false },
      { kind: 'key', fields: [{ name: 'apiKey', title: 'API key', secret: true }] }],
    http: { baseUrl: base, headers: { 'x-client-id': '{clientId}' } }, identify: { request: { path: '/me' }, id: 'id' } });
  const app = { clientId: 'c/i d', clientSecret: 'shh' };
  world.serve([
    { url: url => url.pathname.startsWith('/authorize/'), respond: () => new Response(null, { status: 302, headers: { location: 'https://app.mech.test/cb?code=c&state=s' } }) },
    { url: tokenUrl, respond: () => Response.json({ access_token: 'a', refresh_token: 'r' }) },
    { url: `${base}/moved`, respond: () => new Response(null, { status: 307, headers: { location: '/v1/me' } }) },
    { url: `${base}/me`, respond: request => Response.json(request.headers.get('x-client-id') === app.clientId || request.headers.get('authorization') === 'Bearer k'
      ? { id: 'acct' } : {}, { status: request.headers.has('x-client-id') || request.headers.get('authorization') === 'Bearer k' ? 200 : 401 }) }]);
  const start = await startConnect(pathed, { clientId: app.clientId, redirectUri: 'https://app.mech.test/cb', state: 's' });
  await world.fetch(start.url, { redirect: 'manual' });
  const { values } = await finishConnect(pathed, { client: app, code: 'c', redirectUri: 'https://app.mech.test/cb', fetch: world.fetch, onRevokeFailed: () => undefined });
  await apiClient(pathed, { token: 'a', clientId: app.clientId, values, fetch: world.fetch }).request('/moved');
  await refreshGrant(pathed, app, 'r', { fetch: world.fetch });
  await finishConnect(signInWith(pathed, 'key'), { secret: { apiKey: 'k' }, fetch: world.fetch });
  expect(world.seen.map(call => [call.method, new URL(call.url).pathname, call.headers['x-client-id']])).toEqual([
    ['GET', '/authorize/c%2Fi%20d', undefined], ['POST', '/oauth/token', undefined], ['GET', '/v1/me', app.clientId],
    ['GET', '/v1/moved', app.clientId], ['GET', '/v1/me', app.clientId], ['POST', '/oauth/token', undefined], ['GET', '/v1/me', undefined]]);
});

test("the app's own key: on identify, every call and a same-origin hop, and in a token request's body; never on an OAuth 2 exchange or refresh, nor a download's hop away; blank, no socket opens", async () => {
  const KEY = 'App.Key-1';
  const keyed = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'grant', title: 'Grant token', secret: true }],
    auth: [{ kind: 'key', send: { header: 'x-grant' } }], http: { baseUrl: base, headers: { 'x-app-secret': '{appKey}' } },
    identify: { request: { path: '/me' }, id: 'id' },
    operations: { 'files.download': { path: '/files/{id}', result: 'bytes', params: { id: { in: 'path', type: 'string', required: true } } } } });
  const minted = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'syncToken', title: 'Sync token', secret: true }],
    auth: [{ kind: 'token', request: { url: `${base}/login`, json: true, body: { password: '{syncToken}', devKey: '{appKey}' }, token: 'sessionId' },
      send: { header: 'sessionid' } }], http: { baseUrl: base, headers: { devkey: '{appKey}' } }, identify: { request: { path: '/me' }, id: 'id' } });
  const oauthed = defineProvider({ ...oauth, http: { baseUrl: base, headers: { 'x-app-key': '{appKey}' } } });
  const away = 'https://files.mech.test/f';
  world.serve([
    { url: tokenUrl, respond: () => Response.json({ access_token: 'a', refresh_token: 'r', scope: 'read' }) },
    { url: `${base}/login`, respond: () => Response.json({ sessionId: 'sess' }) },
    { url: `${base}/me`, respond: () => Response.json({ id: 'acct' }) },
    { url: `${base}/moved`, respond: () => new Response(null, { status: 307, headers: { location: '/v1/me' } }) },
    { url: `${base}/files/near`, respond: () => new Response(null, { status: 302, headers: { location: away } }) },
    { url: `${base}/files/leaky`, respond: () => new Response(null, { status: 302, headers: { location: `${away}?k=${KEY.toLowerCase()}` } }) },
    { url: url => url.origin === 'https://files.mech.test', respond: () => new Response('bytes') }]);
  await finishConnect(keyed, { secret: { grant: 'g' }, appKey: KEY, fetch: world.fetch });
  const api = apiClient(keyed, { token: 'g', appKey: KEY, fetch: world.fetch });
  await api.request('/moved');
  await finishConnect(minted, { secret: { syncToken: 's' }, appKey: KEY, fetch: world.fetch });
  await finishConnect(oauthed, { client, code: 'c', redirectUri: 'https://app.mech.test/cb', appKey: KEY, fetch: world.fetch, onRevokeFailed: () => undefined });
  await refreshGrant(oauthed, client, 'r', { fetch: world.fetch });
  expect(await (await api.files.download({ id: 'near' })).text()).toBe('bytes');
  await expect(api.files.download({ id: 'leaky' })).rejects.toMatchObject({ code: 'request_failed', detail: 'redirect_refused' });
  const sent = world.seen.length;
  await expect(finishConnect(keyed, { secret: { grant: 'g' }, appKey: ' ', fetch: world.fetch })).rejects.toThrow('template_missing: mech {appKey}');
  await expect(apiClient(keyed, { token: 'g', appKey: '', fetch: world.fetch }).request('/a')).rejects.toThrow('template_missing: mech {appKey}');
  // Each header value and body field that is the key, exactly: a key sent wrong but holding the right one is none.
  const fields = (body: string) => (body.startsWith('{') ? Object.values(JSON.parse(body) as Record<string, unknown>) : [...new URLSearchParams(body).values()]);
  const carried = (call: (typeof world.seen)[number]) => [...Object.values(call.headers), ...fields(call.body)].filter(value => value === KEY).length;
  expect([world.seen.length - sent, world.seen.map(call => [call.method, call.url.replace(/^https:\/\/[^/]+/u, ''), carried(call)])]).toEqual([0, [
    ['GET', '/v1/me', 1], ['GET', '/v1/moved', 1], ['GET', '/v1/me', 1], ['POST', '/v1/login', 2], ['GET', '/v1/me', 1],
    ['POST', '/oauth/token', 0], ['GET', '/v1/me', 1], ['POST', '/oauth/token', 0], ['GET', '/v1/files/near', 1], ['GET', '/f', 0], ['GET', '/v1/files/leaky', 1]]]);
});

test("fixed values on the code exchange: `expiring=1` beside the code, the redirect URI, the grant and the verifier; none on the refresh; an app's own `Code` is refused before anything is sent", async () => {
  const expiring = defineProvider({ id: 'mech', name: 'Mechanism', auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.mech.test/authorize', tokenUrl,
    clientAuth: 'basic', exchangeParams: { expiring: '1' } }], http: { baseUrl: base }, identify: { request: { path: '/me' }, id: 'id' } });
  world.serve([{ url: tokenUrl, respond: () => Response.json({ access_token: 'a', refresh_token: 'r', scope: 'read' }) },
    { url: `${base}/me`, respond: () => Response.json({ id: 'acct' }) }]);
  const verifier = 'v'.repeat(43);
  await finishConnect(expiring, { client, code: 'the-code', codeVerifier: verifier, redirectUri: 'https://app.mech.test/cb', fetch: world.fetch, onRevokeFailed: () => undefined });
  await refreshGrant(expiring, client, 'r', { fetch: world.fetch });
  const own: Entry = { ...expiring, auth: [{ ...expiring.auth[0], exchangeParams: { expiring: '1', Code: 'evil' } }] };
  const sent = world.seen.length;
  await expect(finishConnect(own, { client, code: 'the-code', codeVerifier: verifier, redirectUri: 'https://app.mech.test/cb', fetch: world.fetch, onRevokeFailed: () => undefined }))
    .rejects.toThrow('exchange_param_refused: mech');
  expect([world.seen.length - sent, world.seen.filter(isToken).map(call => Object.fromEntries(new URLSearchParams(call.body)))]).toEqual([0, [
    { code: 'the-code', redirect_uri: 'https://app.mech.test/cb', code_verifier: verifier, expiring: '1', grant_type: 'authorization_code' },
    { refresh_token: 'r', grant_type: 'refresh_token' }]]);
});

test("Pipedrive's two sign-ins: each keeps only its own values and sends only to its own base", async () => {
  world.serve([
    { url: 'https://oauth.pipedrive.com/oauth/token', respond: () => Response.json({ access_token: 'o', refresh_token: 'or', api_domain: 'https://oauthco.pipedrive.com' }) },
    { url: url => url.pathname === '/api/v1/users/me', respond: () => Response.json({ data: { id: 1, company_id: 2, name: 'Ada' } }) }]);
  const oauth = await finishConnect(pipedrive, { client, code: 'c', redirectUri: 'https://app.mech.test/cb', codeVerifier: 'v'.repeat(43),
    fetch: world.fetch, onRevokeFailed: () => undefined });
  const key = await finishConnect(signInWith(pipedrive, 'key'), { secret: { apiToken: 'pasted' }, values: { companyDomain: 'keyco' }, fetch: world.fetch });
  expect([oauth.values, key.values]).toEqual([{ apiDomain: 'https://oauthco.pipedrive.com' }, { companyDomain: 'keyco' }]);
  // The key's connection on the OAuth 2 narrowing, and the OAuth 2 one on the key's, reach no one.
  expect(() => apiClient(pipedrive, { token: 'o', values: key.values, fetch: world.fetch })).toThrow(new TypeError('value_undeclared: pipedrive companyDomain'));
  expect(() => apiClient(signInWith(pipedrive, 'key'), { token: 'pasted', values: oauth.values, fetch: world.fetch }))
    .toThrow(new TypeError('value_undeclared: pipedrive apiDomain'));
  expect(world.seen.map(call => [call.method, call.url, call.headers.authorization?.startsWith('Basic') ? 'Basic' : call.headers.authorization, call.headers['x-api-token']])).toEqual([
    ['POST', 'https://oauth.pipedrive.com/oauth/token', 'Basic', undefined], ['GET', 'https://oauthco.pipedrive.com/api/v1/users/me', 'Bearer o', undefined],
    ['GET', 'https://keyco.pipedrive.com/api/v1/users/me', undefined, 'pasted']]);
});

test('a key or a token sign-in whose base holds `..` in a path value is refused with nothing sent', async () => {
  const pathed = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'apiKey', title: 'API key', secret: true },
    { name: 'customerId', title: 'Customer ID' }], auth: [{ kind: 'key', send: { header: 'api-key' } }, { kind: 'token',
    fields: [{ name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true }, { name: 'customerId', title: 'Customer ID' }],
    request: { url: tokenUrl, body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
    http: { baseUrl: `${base}/{customerId}` }, identify: { request: { path: '/me' }, id: 'id' } });
  world.serve([{ url: /./u, respond: () => Response.json({ access_token: 'minted', id: 'acct' }) }]);
  await expect(finishConnect(signInWith(pathed, 'token'), { secret: { clientSecret: 'shh' }, values: { clientId: 'cid', customerId: '..' }, fetch: world.fetch }))
    .rejects.toThrow(new TypeError('base_value_invalid: mech {customerId}'));
  await expect(finishConnect(signInWith(pathed, 'key'), { secret: { apiKey: 'pasted' }, values: { customerId: '..' }, fetch: world.fetch }))
    .rejects.toThrow(new TypeError('base_value_invalid: mech {customerId}'));
  expect(world.seen).toEqual([]);
});

test('a token function given a dot segment for its base sends no token request: the loopback token server sees nothing', async () => {
  const pathed = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'customerId', title: 'Customer ID' }, { name: 'clientSecret', title: 'Secret', secret: true }],
    auth: [{ kind: 'token', request: { url: tokenUrl, body: { grant_type: 'client_credentials', client_secret: '{clientSecret}' } } }],
    http: { baseUrl: `${base}/{customerId}` } });
  world.serve([{ url: tokenUrl, respond: () => Response.json({ access_token: 'minted' }) }]);
  await expect(tokenSource(pathed, { secret: { clientSecret: 'shh' }, values: { customerId: '..' }, fetch: world.fetch })())
    .rejects.toThrow(new TypeError('base_value_invalid: mech {customerId}'));
  await expect(tokenSource(pathed, { secret: { clientSecret: 'shh' }, values: { customerId: 'c' }, fetch: world.fetch })()).resolves.toBe('minted');
  expect(world.seen.map(call => [call.method, call.url])).toEqual([['POST', tokenUrl]]);
});

test('a token request that repeats two scopes and the redirect URI: both on the wire, joined as declared, and another redirect URI is a revoked grant', async () => {
  const deputyish = defineProvider({ id: 'mech', name: 'Mechanism', scopes: { default: ['a.read', 'b.read'], requireGranted: true },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://once.mech.test/my/oauth/login', tokenUrl: 'https://once.mech.test/my/oauth/access_token',
      refreshUrl: 'https://{endpoint}/oauth/access_token', pkce: false, scopeSeparator: ',', repeat: ['scope', 'redirect_uri'] }],
    save: { endpoint: 'tokenAnswer.endpoint' }, http: { baseUrl: 'https://{endpoint}/api/v1', host: '*.mech.test' } });
  const redirectUri = 'https://app.mech.test/cb';
  let boundTo: string | null = null;
  const token = async (request: Request) => {
    const form = new URLSearchParams(await request.text());
    if (form.get('grant_type') === 'authorization_code') boundTo = form.get('redirect_uri');
    else if (form.get('redirect_uri') !== boundTo) return Response.json({ error: 'invalid_grant' }, { status: 400 });
    return Response.json({ access_token: 'd', refresh_token: 'dr', scope: 'a.read,b.read', endpoint: 'acme.au.mech.test' });
  };
  world.serve([{ url: 'https://once.mech.test/my/oauth/access_token', respond: token }, { url: 'https://acme.au.mech.test/oauth/access_token', respond: token }]);
  const start = await startConnect(deputyish, { clientId: 'cid', redirectUri, state: 's' });
  expect([new URL(start.url).host, new URL(start.url).searchParams.get('scope')]).toEqual(['once.mech.test', 'a.read,b.read']);
  const { values } = await finishConnect(deputyish, { client, code: 'c', redirectUri, fetch: world.fetch, onRevokeFailed: () => undefined });
  expect(values).toEqual({ endpoint: 'acme.au.mech.test' });
  await expect(refreshGrant(deputyish, client, 'dr', { values, redirectUri, fetch: world.fetch })).resolves.toMatchObject({ accessToken: 'd' });
  await expect(refreshGrant(deputyish, client, 'dr', { values, redirectUri: 'https://app.mech.test/other', fetch: world.fetch })).rejects.toBeInstanceOf(GrantRevoked);
  expect(world.seen.map(call => { const form = new URLSearchParams(call.body);
    return [call.url, form.get('grant_type'), form.get('scope'), form.get('redirect_uri')]; })).toEqual([
    ['https://once.mech.test/my/oauth/access_token', 'authorization_code', 'a.read,b.read', redirectUri],
    ['https://acme.au.mech.test/oauth/access_token', 'refresh_token', 'a.read,b.read', redirectUri],
    ['https://acme.au.mech.test/oauth/access_token', 'refresh_token', 'a.read,b.read', 'https://app.mech.test/other']]);
});
