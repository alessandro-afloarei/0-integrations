import { createHash } from 'node:crypto';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { GrantRevoked, ProviderHttpError } from './errors.js';
import { authorizeUrl, exchangeCode, pkcePair, refreshGrant, requestToken, revokeGrant, tokenSource } from './oauth.js';
import { defineProvider, type Entry } from './catalogue.js';
import { buffer } from './catalogue/buffer.js';
import { factorial } from './catalogue/factorial.js';
import { figma } from './catalogue/figma.js';
import { getresponse } from './catalogue/getresponse.js';
import { github } from './catalogue/github.js';
import { hubspot } from './catalogue/hubspot.js';
import { kustomeruser } from './catalogue/kustomeruser.js';
import { lever } from './catalogue/lever.js';
import { microsoft } from './catalogue/microsoft.js';
import { shipbob } from './catalogue/shipbob.js';
import { slack } from './catalogue/slack.js';
import { trello } from './catalogue/trello.js';
import { zendesk } from './catalogue/zendesk.js';
import { zettle } from './catalogue/zettle.js';
import { zoom } from './catalogue/zoom.js';
import { client as apiClient } from './client.js';
import { finishConnect } from './connect.js';
import { fakeFetch } from './testing.js';
import { slackClient } from './slack/slack.js';

const client = { clientId: 'id', clientSecret: 'private-client-secret' };
/** A body whose read breaks after its first bytes: the connection dropped mid-answer. */
const cut = () => new ReadableStream<Uint8Array>({ start(controller) {
  controller.enqueue(new TextEncoder().encode('{"error":"tok'));
  controller.error(new Error('connection reset'));
} });
const exchange = { code: 'private-authorization-code', redirectUri: 'https://app.test/cb' };
const token = { access_token: 'a', refresh_token: 'r', expires_in: 1800, token_type: 'bearer' };
function endpoint(body: unknown, status = 200) {
  return fakeFetch([{ url: /https:\/\//, respond: () => Response.json(body, { status }) }]);
}
/** PKCE on (no `pkce` key), the client secret by Basic auth, a fixed authorize parameter. */
const pkced = defineProvider({ id: 'pkced', name: 'PKCE', auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.test/authorize',
  tokenUrl: 'https://auth.test/token', clientAuth: 'basic', authorizeParams: { response_type: 'code' } }],
  http: { baseUrl: 'https://api.auth.test' } });

afterEach(() => vi.useRealTimers());

test("builds HubSpot's and Slack's authorize URLs", () => {
  const input = { clientId: 'id', redirectUri: 'https://app.test/cb', scopes: ['oauth', 'crm.objects.deals.read'], state: 's' };
  expect(authorizeUrl(hubspot, { ...input, codeChallenge: 'c' }).href).toBe('https://app.hubspot.com/oauth/authorize?client_id=id&scope=oauth+crm.objects.deals.read&redirect_uri=https%3A%2F%2Fapp.test%2Fcb&state=s&code_challenge=c&code_challenge_method=S256');
  expect(authorizeUrl(slack, { ...input, scopes: ['chat:write', 'channels:read'], values: { domain: 'slack.com' } }).href)
    .toContain('scope=chat%3Awrite%2Cchannels%3Aread');
});

test('sends `scope` only when scopes are asked: none for an empty list, the two joined by a space', () => {
  const input = { clientId: 'id', redirectUri: exchange.redirectUri, state: 's', codeChallenge: 'c' };
  expect(authorizeUrl(pkced, { ...input, scopes: [] }).searchParams.has('scope')).toBe(false);
  expect(authorizeUrl(pkced, { ...input, scopes: ['a', 'b'] }).searchParams.get('scope')).toBe('a b');
});

test('adds the PKCE challenge and fixed params when the provider asks', async () => {
  const pair = await pkcePair();
  expect(pair.verifier).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
  expect(pair.challenge).toBe(createHash('sha256').update(pair.verifier).digest('base64url'));
  const input = { clientId: 'id', redirectUri: exchange.redirectUri, scopes: [], state: 's' };
  expect(() => authorizeUrl(pkced, input)).toThrow('code_challenge_required');
  const url = authorizeUrl(pkced, { ...input, codeChallenge: pair.challenge });
  expect(url.searchParams.get('code_challenge')).toBe(pair.challenge);
  expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  expect(url.searchParams.get('response_type')).toBe('code');
  const fake = endpoint(token);
  await exchangeCode(pkced, client, { ...exchange, codeVerifier: pair.verifier, fetch: fake.fetch });
  expect(new URLSearchParams(fake.calls[0]?.body).get('code_verifier')).toBe(pair.verifier);
  expect(fake.calls[0]?.headers.authorization).toBe(`Basic ${Buffer.from('id:private%2Dclient%2Dsecret').toString('base64')}`);
});

test('exchanges a HubSpot code', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-10-24T12:00:00Z'));
  const fake = endpoint({ ...token, hub_id: 42 });
  const answer = await exchangeCode(hubspot, client, { ...exchange, codeVerifier: 'v', fetch: fake.fetch });
  expect(answer.grant).toEqual({ accessToken: 'a', refreshToken: 'r', expiresAt: '2026-10-24T12:30:00.000Z' });
  expect(answer.extras).toEqual({ hub_id: 42 });
  expect(fake.calls[0]?.url).toBe('https://api.hubapi.com/oauth/2026-03/token');
  expect(Object.fromEntries(new URLSearchParams(fake.calls[0]?.body))).toEqual({
    grant_type: 'authorization_code', code: exchange.code, redirect_uri: exchange.redirectUri, code_verifier: 'v',
    client_id: client.clientId, client_secret: client.clientSecret,
  });
});

test("accepts Slack's bot token and its team", async () => {
  const fake = endpoint({ access_token: 'bot-token', token_type: 'bot', team: { id: 'T1' }, bot_user_id: 'U1',
    authed_user: { access_token: 'nested-token' }, incoming_webhook: { url: 'https://hooks.slack.test/private' } });
  const result = await exchangeCode(slack, client, { ...exchange, fetch: fake.fetch, values: { domain: 'slack.com' } });
  expect(result.grant).toEqual({ accessToken: 'bot-token', refreshToken: null, expiresAt: null });
  // Only the fields the catalogue names come back: the rest of an answer can hold other secrets.
  expect(result.extras).toEqual({ team: { id: 'T1' }, bot_user_id: 'U1' });
});

test("Slack's ok:false is a refusal, not a token", async () => {
  await expect(exchangeCode(slack, client, { ...exchange, fetch: endpoint({ ok: false, error: 'invalid_code' }).fetch, values: { domain: 'slack.com' } }))
    .rejects.toMatchObject({ name: 'ProviderHttpError', code: 'rejected', status: 200, detail: null });
  await expect(refreshGrant(slack, client, 'old', { fetch: endpoint({ ok: false, error: 'token_revoked' }).fetch, values: { domain: 'slack.com' } }))
    .rejects.toBeInstanceOf(GrantRevoked);
});

test('a token answer that states no token_type is read as Bearer; one that states another type is refused unless listed', async () => {
  expect((await exchangeCode(hubspot, client, { ...exchange, codeVerifier: 'v', fetch: endpoint({ access_token: 'a', refresh_token: 'r', expires_in: 1800 }).fetch }))
    .grant).toMatchObject({ accessToken: 'a', refreshToken: 'r' });
  // ClickUp's documented answer: the token alone.
  expect(await exchangeCode(hubspot, client, { ...exchange, codeVerifier: 'v', fetch: endpoint({ access_token: 'only' }).fetch }))
    .toEqual({ grant: { accessToken: 'only', refreshToken: null, expiresAt: null }, extras: {} });
  expect(await refreshGrant(hubspot, client, 'old', { fetch: endpoint({ access_token: 'new' }).fetch }))
    .toEqual({ accessToken: 'new', refreshToken: 'old', expiresAt: null });
  expect((await exchangeCode(hubspot, client, { ...exchange, codeVerifier: 'v', fetch: endpoint(token).fetch })).grant.accessToken).toBe('a');
  await expect(exchangeCode(hubspot, client, { ...exchange, codeVerifier: 'v', fetch: endpoint({ ...token, token_type: 'mac' }).fetch }))
    .rejects.toMatchObject({ code: 'invalid_response', status: 200 });
});

test("the Bearer default reads only a 2xx token answer: a 5xx and a revoke's 200 are never read", async () => {
  /** A body that never ends: reading it would never finish. */
  const endless = (status: number) => fakeFetch([{ url: /https:/, respond: () => new Response(new ReadableStream({ start() {} }),
    { status, headers: { 'content-type': 'application/json' } }) }]);
  await expect(refreshGrant(hubspot, client, 'old', { fetch: endless(500).fetch })).rejects.toMatchObject({ code: 'unavailable', status: 500 });
  await expect(revokeGrant(hubspot, { refreshToken: 'old', client, fetch: endless(200).fetch })).resolves.toBeUndefined();
}, 2000);

/** A JWT's three parts, unsigned: a token answer's `id_token` as an OpenID provider would send it. */
const jwt = (header: object, claims: object) => [header, claims, 'sig'].map(part => Buffer.from(typeof part === 'string' ? part : JSON.stringify(part)).toString('base64url')).join('.');
test.each([['no JWT', '{id_token}'], ['another issuer', jwt({ alg: 'RS256' }, { iss: 'https://elsewhere.test', aud: 'id', sub: 's', iat: 1, exp: 2 })],
  ['a list audience', jwt({ alg: 'RS256' }, { iss: 'https://auth.test', aud: ['https://api.auth.test', 'id'], azp: 'other' })],
  ['alg none', jwt({ alg: 'none' }, {})]])('an `id_token` (%s) nobody asked for is ignored by an exchange and a refresh', async (_, idToken) => {
  // An app's own entry may name it; the table refuses that, and the engine never hands it on.
  const reads = defineProvider({ ...pkced, save: { claims: 'tokenAnswer.id_token' } });
  const answer = { ...token, id_token: idToken };
  await expect(exchangeCode(reads, client, { ...exchange, codeVerifier: 'v', fetch: endpoint(answer).fetch }))
    .resolves.toEqual({ grant: expect.objectContaining({ accessToken: 'a', refreshToken: 'r' }) as unknown, extras: {} });
  await expect(refreshGrant(reads, client, 'old', { fetch: endpoint(answer).fetch })).resolves.toMatchObject({ accessToken: 'a', refreshToken: 'r' });
});

test("a token answer's `scope` read as RFC 6749 reads it: null is none, a list of strings those scopes, anything else refused", async () => {
  const granted = defineProvider({ ...pkced, auth: [{ ...pkced.auth[0], scopeSeparator: ',' }], scopes: { default: ['read'], requireGranted: true } });
  const extras = async (scope: unknown) => (await exchangeCode(granted, client, { ...exchange, codeVerifier: 'v', fetch: endpoint({ ...token, scope }).fetch })).extras;
  await expect(extras(null)).resolves.toEqual({});
  await expect(extras(['read', 'write'])).resolves.toEqual({ scope: 'read,write' });
  for (const scope of [['read', 1], 5, {}]) {
    await expect(extras(scope)).rejects.toMatchObject({ code: 'invalid_response', status: 200 });
    await expect(refreshGrant(granted, client, 'old', { fetch: endpoint({ ...token, scope }).fetch })).rejects.toMatchObject({ code: 'invalid_response' });
  }
  await expect(refreshGrant(granted, client, 'old', { fetch: endpoint({ ...token, scope: null }).fetch })).resolves.toMatchObject({ accessToken: 'a' });
  // The rest is kept: the refresh token, and Constant Contact's `expires_in` as a string.
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-10-24T12:00:00Z'));
  await expect(refreshGrant(granted, client, 'old', { fetch: endpoint({ access_token: 'n', refresh_token: 'r2', expires_in: '28800', scope: null }).fetch }))
    .resolves.toEqual({ accessToken: 'n', refreshToken: 'r2', expiresAt: '2026-10-24T20:00:00.000Z' });
});

test('a token answer that is no JSON, or holds no `access_token`, is refused as before', async () => {
  const text = fakeFetch([{ url: /https:/, respond: () => new Response('access_token=a', { headers: { 'content-type': 'application/json' } }) }]);
  await expect(exchangeCode(pkced, client, { ...exchange, codeVerifier: 'v', fetch: text.fetch })).rejects.toMatchObject({ code: 'invalid_response', status: 200 });
  await expect(refreshGrant(pkced, client, 'old', { fetch: endpoint({ scope: null, id_token: 'x' }).fetch })).rejects.toMatchObject({ code: 'invalid_response' });
});

test.each([['an OAuth body', () => Response.json({ error: 'invalid_grant' }, { status: 429, headers: { 'retry-after': '2' } })],
  ['an HTML body', () => new Response('<html>slow down</html>', { status: 429, headers: { 'retry-after': '2', 'content-type': 'text/html' } })]])(
  'a refresh and an RFC 7009 revoke answered 429 with %s are `rate_limited` with the wait, never a revoked grant, sent once', async (_, respond) => {
  const limited = new ProviderHttpError('rate_limited', 429, null, { retryAfterMs: 2000 });
  const refresh = fakeFetch([{ url: /https:/, respond }]);
  await expect(refreshGrant(hubspot, client, 'old', { fetch: refresh.fetch })).rejects.toEqual(limited);
  const revoke = fakeFetch([{ url: /https:/, respond }]);
  await expect(revokeGrant(hubspot, { refreshToken: 'old', client, fetch: revoke.fetch })).rejects.toEqual(limited);
  expect([refresh.calls.length, revoke.calls.length]).toEqual([1, 1]);
});

test("a refresh answered 429 carries the wait the entry's `retry.wait` reads, as a call's 429 does (GetResponse's reset header)", async () => {
  const fetch = fakeFetch([{ url: /https:/, respond: () => Response.json({}, { status: 429, headers: { 'x-ratelimit-reset': '5' } }) }]).fetch;
  await expect(refreshGrant(getresponse, client, 'old', { fetch })).rejects.toEqual(new ProviderHttpError('rate_limited', 429, null, { retryAfterMs: 5000 }));
});

describe("a 429 read by its status keeps the wait the entry's rate limit reads from its headers, the body unread", () => {
  /** GitHub's shape: a rule on the 429's headers, its own wait a reset header. */
  const http = { baseUrl: 'https://api.auth.test', rateLimit: { defaultWaitMs: 60_000, when: [
    { status: 429, header: 'x-ratelimit-remaining', equals: '0', wait: { header: 'x-ratelimit-reset-after', unit: 's' } }] } } as const;
  const limited = defineProvider({ ...pkced, http });
  test.each<[string, Entry, (entry: Entry, fetch: typeof globalThis.fetch) => Promise<unknown>]>([
    ['a refresh', limited, (entry, fetch) => refreshGrant(entry, client, 'old', { fetch })],
    ['an RFC 7009 revoke', defineProvider({ ...limited, revoke: { url: 'https://auth.test/revoke', token: ['refresh'] } }),
      (entry, fetch) => revokeGrant(entry, { refreshToken: 'old', client, fetch })],
    ['a revoke sent as a request', defineProvider({ ...limited, revoke: { request: { method: 'POST', path: '/revoke' } } }),
      (entry, fetch) => revokeGrant(entry, { accessToken: 'a', fetch })],
    ["a revoke the app's client signs", defineProvider({ ...limited, revoke: { client: { url: 'https://auth.test/disconnect', token: 'access',
      body: { token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' } } } }), (entry, fetch) => revokeGrant(entry, { accessToken: 'a', client, fetch })],
  ])('%s', async (_, entry, run) => {
    const headers = { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset-after': '5' };
    for (const [answer, retryAfterMs] of [[headers, 5000], [{ ...headers, 'retry-after': '7' }, 7000], [{ 'x-ratelimit-remaining': '1' }, null]] as const) {
      const fake = fakeFetch([{ url: /https:/u, respond: () => new Response(cut(), { status: 429, headers: answer }) }]);
      await expect(run(entry, fake.fetch)).rejects.toEqual(new ProviderHttpError('rate_limited', 429, null, { retryAfterMs }));
      expect(fake.calls).toHaveLength(1);
    }
  });
});

describe('a 5xx read by its status is an outage, whatever rate limit rule its headers match, the body unread', () => {
  /** Rules on any status: a header the answer carries, and a 503 named outright, each with its own wait. */
  const http = { baseUrl: 'https://api.auth.test', rateLimit: { defaultWaitMs: 60_000, when: [
    { header: 'x-ratelimit-remaining', equals: '0', wait: { header: 'x-ratelimit-reset-after', unit: 's' } }, { status: 503 }] } } as const;
  const limited = defineProvider({ ...pkced, http });
  test.each<[string, Entry, (entry: Entry, fetch: typeof globalThis.fetch) => Promise<unknown>]>([
    ['a refresh', limited, (entry, fetch) => refreshGrant(entry, client, 'old', { fetch })],
    ['an RFC 7009 revoke', defineProvider({ ...limited, revoke: { url: 'https://auth.test/revoke', token: ['refresh'] } }),
      (entry, fetch) => revokeGrant(entry, { refreshToken: 'old', client, fetch })],
    ['a revoke sent as a request', defineProvider({ ...limited, revoke: { request: { method: 'POST', path: '/revoke' } } }),
      (entry, fetch) => revokeGrant(entry, { accessToken: 'a', fetch })],
    ["a revoke the app's client signs", defineProvider({ ...limited, revoke: { client: { url: 'https://auth.test/disconnect', token: 'access',
      body: { token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' } } } }), (entry, fetch) => revokeGrant(entry, { accessToken: 'a', client, fetch })],
  ])('%s', async (_, entry, run) => {
    const headers = { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset-after': '5' };
    for (const [status, answer, retryAfterMs] of [[503, headers, null], [502, headers, null], [503, { ...headers, 'retry-after': '7' }, 7000]] as const) {
      const fake = fakeFetch([{ url: /https:/u, respond: () => new Response(cut(), { status, headers: answer }) }]);
      await expect(run(entry, fake.fetch)).rejects.toEqual(new ProviderHttpError('unavailable', status, null, { retryAfterMs }));
      expect(fake.calls).toHaveLength(1);
    }
  });
});

test('a refresh and an RFC 7009 revoke answered 503 are `unavailable` and carry the wait', async () => {
  const fetch = fakeFetch([{ url: /https:/, respond: () => Response.json({ error: 'invalid_grant' }, { status: 503, headers: { 'retry-after': '3' } }) }]).fetch;
  const down = new ProviderHttpError('unavailable', 503, null, { retryAfterMs: 3000 });
  await expect(refreshGrant(hubspot, client, 'old', { fetch })).rejects.toEqual(down);
  await expect(revokeGrant(hubspot, { refreshToken: 'old', client, fetch })).rejects.toEqual(down);
});

test('a refresh without a new refresh token keeps the old one', async () => {
  const fake = endpoint({ access_token: 'new', token_type: 'bearer' });
  expect(await refreshGrant(hubspot, client, 'old', { fetch: fake.fetch }))
    .toEqual({ accessToken: 'new', refreshToken: 'old', expiresAt: null });
  expect(new URLSearchParams(fake.calls[0]?.body).get('grant_type')).toBe('refresh_token');
  expect(new URLSearchParams(fake.calls[0]?.body).get('refresh_token')).toBe('old');
});

test('invalid_grant is GrantRevoked', async () => {
  await expect(refreshGrant(hubspot, client, 'old', { fetch: endpoint({ error: 'invalid_grant' }, 400).fetch }))
    .rejects.toBeInstanceOf(GrantRevoked);
});

test('a code exchange the server refuses is classified as a `token` sign-in\'s first request: no grant existed to revoke', async () => {
  // A bad, expired or replayed code, a wrong `redirect_uri` or code verifier: RFC 7636 §4.6 answers `invalid_grant`.
  const codeVerifier = 'private-code-verifier-0123456789';
  const exchanged = (answer: Response) => exchangeCode(pkced, client, { ...exchange, codeVerifier,
    fetch: fakeFetch([{ url: /https:/, respond: () => answer }]).fetch });
  for (const status of [400, 401, 403]) {
    await expect(exchanged(Response.json({ error: 'invalid_grant' }, { status }))).rejects.toEqual(new ProviderHttpError('rejected', status, 'invalid_grant'));
  }
  await expect(exchanged(Response.json({ error: 'invalid_client' }, { status: 401 }))).rejects.toEqual(new ProviderHttpError('rejected', 401, 'invalid_client'));
  // 400, 401 and 403 are `rejected` whatever the body says; the detail is only one of RFC 6749's codes.
  await expect(exchanged(Response.json({ error: 'access_denied' }, { status: 403 }))).rejects.toEqual(new ProviderHttpError('rejected', 403, null));
  await expect(exchanged(new Response('<html>bad request</html>', { status: 400 }))).rejects.toEqual(new ProviderHttpError('rejected', 400, null));
  // Any other status is classified as a call's answer is.
  await expect(exchanged(Response.json({ error: 'not_found' }, { status: 404 }))).rejects.toEqual(new ProviderHttpError('not_found', 404, null));
  await expect(exchanged(Response.json({ error: 'rate_limit_exceeded' }, { status: 429, headers: { 'retry-after': '30' } })))
    .rejects.toMatchObject({ code: 'rate_limited', status: 429, detail: null, retryAfterMs: 30_000 });
  await expect(exchanged(new Response(null, { status: 408 }))).rejects.toEqual(new ProviderHttpError('unavailable', 408));
  await expect(exchanged(Response.json({ error: 'invalid_grant' }, { status: 500 }))).rejects.toEqual(new ProviderHttpError('unavailable', 500));
  await expect(exchanged(Response.json({ error: 'invalid_grant' }, { status: 409 }))).rejects.toEqual(new ProviderHttpError('request_failed', 409, null));
  // A 200 the entry's `failed` marks is `rejected` too, its detail filtered alike: Slack's own codes are none of RFC 6749's.
  await expect(exchangeCode(slack, client, { ...exchange, fetch: endpoint({ ok: false, error: 'token_revoked' }).fetch, values: { domain: 'slack.com' } }))
    .rejects.toEqual(new ProviderHttpError('rejected', 200, null));
  await expect(exchangeCode(slack, client, { ...exchange, fetch: endpoint({ ok: false, error: 'invalid_code' }).fetch, values: { domain: 'slack.com' } }))
    .rejects.toEqual(new ProviderHttpError('rejected', 200, null));
  await expect(exchangeCode(slack, client, { ...exchange, fetch: endpoint({ ok: false, error: 'invalid_grant' }).fetch, values: { domain: 'slack.com' } }))
    .rejects.toEqual(new ProviderHttpError('rejected', 200, 'invalid_grant'));
  // Never a revoked grant, though the entry lists the code as revoked: no grant existed.
  for (const status of [404, 409, 429]) {
    await expect(exchangeCode(slack, client, { ...exchange, fetch: endpoint({ ok: false, error: 'invalid_grant' }, status).fetch, values: { domain: 'slack.com' } }))
      .rejects.toBeInstanceOf(ProviderHttpError);
  }
  // A refresh still ends a grant that existed.
  await expect(refreshGrant(slack, client, 'old', { fetch: endpoint({ ok: false, error: 'token_revoked' }).fetch, values: { domain: 'slack.com' } }))
    .rejects.toBeInstanceOf(GrantRevoked);
});

test('a refusal that carries a `WWW-Authenticate` challenge is read from its body, as any other refusal is', async () => {
  // Doorkeeper sends the header on every token error; RFC 6749 §5.2 asks for it beside a 401 `invalid_client`.
  const codeVerifier = 'private-code-verifier-0123456789';
  const refreshToken = 'private-refresh-token-0123456789';
  const challenged = (body: string, status: number, scheme = 'Bearer') => fakeFetch([{ url: /https:/, respond: () => new Response(body,
    { status, headers: { 'content-type': 'application/json', 'www-authenticate': `${scheme} realm="Doorkeeper", error="invalid_grant"` } }) }]).fetch;
  const exchanged = (fetch: typeof globalThis.fetch) => exchangeCode(pkced, client, { ...exchange, codeVerifier, fetch });
  const refreshed = (fetch: typeof globalThis.fetch) => refreshGrant(pkced, client, refreshToken, { fetch });
  const grantError = JSON.stringify({ error: 'invalid_grant', error_description: 'The provided authorization grant is invalid.' });
  await expect(exchanged(challenged(grantError, 400))).rejects.toEqual(new ProviderHttpError('rejected', 400, 'invalid_grant'));
  await expect(refreshed(challenged(grantError, 400))).rejects.toEqual(new GrantRevoked('invalid_grant'));
  const clientError = JSON.stringify({ error: 'invalid_client' });
  await expect(exchanged(challenged(clientError, 401, 'Basic'))).rejects.toEqual(new ProviderHttpError('rejected', 401, 'invalid_client'));
  await expect(refreshed(challenged(clientError, 401, 'Basic'))).rejects.toEqual(new ProviderHttpError('request_failed', 401, 'invalid_client'));
  // A revoke reads it the same way: `invalid_grant` there is a grant already gone, so the revoke is done.
  const revoking = challenged(grantError, 400);
  await expect(revokeGrant(bodied, { accessToken: 'private-access-token-0123456789', client, fetch: revoking })).resolves.toBeUndefined();
  await expect(revokeGrant(bodied, { accessToken: 'private-access-token-0123456789', client, fetch: challenged(clientError, 401, 'Basic') }))
    .rejects.toEqual(new ProviderHttpError('request_failed', 401, 'invalid_client'));
  // Hostile: a body that is not JSON, an `error` that is no short token or echoes what was sent; and a 200 beside the header.
  // Each request's own secrets: the exchange sends the code and the verifier, the refresh the refresh token.
  for (const [run, code, sent] of [[exchanged, 'rejected', [client.clientSecret, exchange.code, codeVerifier]],
    [refreshed, 'request_failed', [client.clientSecret, refreshToken]]] as const) {
    for (const body of ['<html>denied</html>', JSON.stringify({ error: 'a long sentence, not a code' }), ...sent.map(value => JSON.stringify({ error: value }))]) {
      const error: unknown = await run(challenged(body, 400)).catch((thrown: unknown) => thrown);
      expect(error).toEqual(new ProviderHttpError(code, 400, null));
      const serialized = JSON.stringify({ fields: { ...(error as object) }, message: (error as Error).message, cause: (error as Error).cause });
      for (const value of [body, ...sent]) expect(serialized).not.toContain(value);
    }
  }
  const granted = fakeFetch([{ url: /https:/, respond: () => Response.json(token, { headers: { 'www-authenticate': 'Bearer realm="x"' } }) }]).fetch;
  await expect(exchanged(granted)).resolves.toMatchObject({ grant: { accessToken: 'a', refreshToken: 'r' } });
  await expect(refreshed(granted)).resolves.toMatchObject({ accessToken: 'a', refreshToken: 'r' });
});

test('a refused answer whose body breaks while it is read is `unavailable`, never the platform\'s own error', async () => {
  const codeVerifier = 'private-code-verifier-0123456789';
  // A cut connection, and the request's own timeout firing while the body streams.
  for (const reason of [new TypeError('terminated'), new DOMException('The operation was aborted due to timeout', 'TimeoutError')]) {
    const broken = () => new Response(new ReadableStream({ start(controller) {
      controller.enqueue(new TextEncoder().encode('{"err'));
      controller.error(reason);
    } }), { status: 400, headers: { 'content-type': 'application/json' } });
    const fetch = fakeFetch([{ url: /https:/, respond: broken }]).fetch;
    await expect(exchangeCode(pkced, client, { ...exchange, codeVerifier, fetch })).rejects.toEqual(new ProviderHttpError('unavailable', null));
    // The refresh and the revoke read the body inside oauth4webapi, as before.
    await expect(refreshGrant(pkced, client, 'r', { fetch })).rejects.toBeInstanceOf(ProviderHttpError);
    await expect(revokeGrant(bodied, { accessToken: 'private-access-token-0123456789', client, fetch })).rejects.toBeInstanceOf(ProviderHttpError);
  }
});

/** A `token` sign-in and an OAuth 2 sign-in with one `http` and one `errors`: their first token requests compared. */
function firstRequests(errors: NonNullable<Entry['errors']>, failed?: NonNullable<Extract<Entry['auth'][number], { kind: 'oauth2' }>['failed']>) {
  const tokened = defineProvider({ id: 'tokened', name: 'Tokened', fields: [{ name: 'clientSecret', title: 'Client secret', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://first.test/token', body: { grant_type: 'client_credentials', client_secret: '{clientSecret}' } } }],
    http: { baseUrl: 'https://api.first.test' }, errors });
  const exchanged = defineProvider({ id: 'exchanged', name: 'Exchanged', auth: [{ kind: 'oauth2', authorizeUrl: 'https://first.test/authorize',
    tokenUrl: 'https://first.test/token', pkce: false, ...(failed === undefined ? {} : { failed }) }], http: { baseUrl: 'https://api.first.test' }, errors });
  const outcome = (run: Promise<unknown>) => run.then(() => 'answered', (error: unknown) => error);
  return async (answer: () => Response) => {
    const { fetch } = fakeFetch([{ url: /https:/, respond: answer }]);
    return { token: await outcome(requestToken(tokened, { secret: { clientSecret: 'private-token-secret' }, fetch })),
      exchange: await outcome(exchangeCode(exchanged, client, { ...exchange, fetch })) };
  };
}

test("an exchange's rule that reads `WWW-Authenticate` sees the answer as sent, as a `token` sign-in's does", async () => {
  // The header is dropped only where oauth4webapi reads the answer (a refresh, a revoke).
  const ruled = firstRequests({ rules: [{ when: { status: 404, header: 'www-authenticate' }, code: 'unavailable' }] });
  const challenged = await ruled(() => Response.json({ error: 'not_found' }, { status: 404, headers: { 'www-authenticate': 'Bearer realm="x"' } }));
  expect(challenged.exchange).toEqual(challenged.token);
  expect(challenged.exchange).toEqual(new ProviderHttpError('unavailable', 404, null));
});

test("an exchange's 5xx keeps its wait, as a `token` sign-in's does", async () => {
  const busy = await firstRequests({})(() => Response.json({ error: 'temporarily_unavailable' }, { status: 503, headers: { 'retry-after': '30' } }));
  expect(busy.exchange).toEqual(busy.token);
  expect(busy.exchange).toMatchObject({ code: 'unavailable', status: 503, retryAfterMs: 30_000 });
});

test("an exchange's 200 whose body breaks while it is read is `unavailable`, as a `token` sign-in's is", async () => {
  const broken = await firstRequests({})(() => new Response(new ReadableStream({ start(controller) {
    controller.enqueue(new TextEncoder().encode('{"access'));
    controller.error(new TypeError('terminated'));
  } }), { status: 200, headers: { 'content-type': 'application/json' } }));
  expect(broken.exchange).toEqual(broken.token);
  expect(broken.exchange).toEqual(new ProviderHttpError('unavailable', null));
});

test("a 200 the `failed` rule marks takes its detail as a 400 does: the body's `error`, an RFC 6749 code", async () => {
  // `errors.detail` names another path; a `token` sign-in's 400 reads `error`, and so does the exchange, refused either way.
  const answer = { ok: false, error: 'invalid_grant', reason: 'invalid_client' };
  const marked = await firstRequests({ detail: 'reason' }, { path: 'ok', equals: false })(() => Response.json(answer));
  const refused = await firstRequests({ detail: 'reason' })(() => Response.json(answer, { status: 400 }));
  expect(refused.exchange).toEqual(refused.token);
  expect([marked.exchange, refused.token]).toEqual([new ProviderHttpError('rejected', 200, 'invalid_grant'),
    new ProviderHttpError('rejected', 400, 'invalid_grant')]);
});

/** 10 MiB: the bound the HTTP library puts on a call's error body, and on a first token request's refused answer. */
const LIMIT = 10 * 1024 * 1024;
/** Answers of `padding` spaces then `tail`, in 1 MiB chunks pulled one at a time; each answer counts the bytes read from it. */
function counted(status: number, padding: number, tail: string, headers: Record<string, string> = {}) {
  const reads: number[] = [];
  const chunk = new Uint8Array(1024 * 1024).fill(32);
  const end = new TextEncoder().encode(tail);
  const answer = () => {
    const at = reads.push(0) - 1;
    let sent = 0;
    return new Response(new ReadableStream<Uint8Array>({ pull(controller) {
      const part = sent < padding ? chunk.subarray(0, Math.min(chunk.length, padding - sent)) : end;
      controller.enqueue(part);
      sent += part.length;
      reads[at] = (reads[at] ?? 0) + part.length;
      if (part === end) controller.close();
    } }, { highWaterMark: 0 }), { status, headers: { 'content-type': 'application/json', ...headers } });
  };
  return { answer, reads };
}

test("a first token request's refused answer is read up to 10 MiB; past it, classified by status and headers alone, on both paths", async () => {
  const pair = firstRequests({ detail: 'error' });
  // The reviewer's 503: its JSON error after more than the limit of padding; its wait is a header's.
  const busy = counted(503, LIMIT + 2 * 1024 * 1024, '{"error":"invalid_grant"}', { 'retry-after': '30' });
  const unavailable = await pair(busy.answer);
  expect(unavailable.exchange).toEqual(unavailable.token);
  expect(unavailable.exchange).toMatchObject({ code: 'unavailable', status: 503, detail: null, retryAfterMs: 30_000 });
  // The read stops at the limit (one chunk past it at most), on each path.
  for (const bytes of busy.reads) expect(bytes).toBeLessThanOrEqual(LIMIT + 1024 * 1024);
  const refused = counted(400, LIMIT + 1, '{"error":"invalid_grant"}');
  const rejected = await pair(refused.answer);
  expect(rejected.exchange).toEqual(rejected.token);
  expect(rejected.exchange).toEqual(new ProviderHttpError('rejected', 400, null));
  for (const bytes of refused.reads) expect(bytes).toBeLessThanOrEqual(LIMIT + 1024 * 1024);
  // Exactly at the limit: read whole, and classified with its detail.
  const tail = '{"error":"invalid_grant"}';
  const atLimit = await pair(counted(400, LIMIT - tail.length, tail).answer);
  expect(atLimit.exchange).toEqual(atLimit.token);
  expect(atLimit.exchange).toEqual(new ProviderHttpError('rejected', 400, 'invalid_grant'));
  // A refusal that breaks while it is read is `unavailable`, on each path.
  const broken = await pair(() => new Response(new ReadableStream({ start(controller) {
    controller.enqueue(new TextEncoder().encode('{"err'));
    controller.error(new TypeError('terminated'));
  } }), { status: 400, headers: { 'content-type': 'application/json' } }));
  expect(broken.exchange).toEqual(broken.token);
  expect(broken.exchange).toEqual(new ProviderHttpError('unavailable', null));
});

test('an oversized refusal handed back as a clone, its original never read, does not hang either path', async () => {
  // A custom `fetch` that answers with `response.clone()`: cancelling the clone's read waits for the other branch.
  const busy = counted(503, LIMIT + 2 * 1024 * 1024, '{"error":"invalid_grant"}', { 'retry-after': '30' });
  const kept: Response[] = [];
  const cloned = () => { const original = busy.answer(); kept.push(original); return original.clone(); };
  const answered = await firstRequests({})(cloned);
  expect(answered.exchange).toEqual(answered.token);
  expect(answered.exchange).toMatchObject({ code: 'unavailable', status: 503, detail: null, retryAfterMs: 30_000 });
  expect(kept).toHaveLength(2);
}, 2000);

test('a refusal that opens with a UTF-8 byte order mark is read as the same answer without one, on both paths', async () => {
  const withBom = (status: number, json: string) => () => new Response(new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode(json)]),
    { status, headers: { 'content-type': 'application/json' } });
  const plain = (status: number, json: string) => () => new Response(json, { status, headers: { 'content-type': 'application/json' } });
  const refused = await firstRequests({})(withBom(400, '{"error":"invalid_grant"}'));
  expect(refused.exchange).toEqual(refused.token);
  expect(refused.exchange).toEqual(new ProviderHttpError('rejected', 400, 'invalid_grant'));
  // A rule that reads the body holds as it does without the mark.
  const ruled = firstRequests({ rules: [{ when: { status: 503, path: 'error', equals: 'slow_down' }, code: 'rate_limited' }] });
  const [marked, unmarked] = [await ruled(withBom(503, '{"error":"slow_down"}')), await ruled(plain(503, '{"error":"slow_down"}'))];
  expect(marked).toEqual(unmarked);
  expect(marked.exchange).toEqual(marked.token);
  expect(marked.exchange).toMatchObject({ code: 'rate_limited', status: 503 });
});

test("a refusal's bytes are decoded as the runtime's own `Response.text()` decodes them, on both paths", async () => {
  const json = [...new TextEncoder().encode('{"error":"invalid_grant"}')];
  const mark = [0xef, 0xbb, 0xbf];
  const ruled = firstRequests({ rules: [{ when: { status: 503, path: 'error', equals: 'invalid_grant' }, code: 'rate_limited' }] });
  for (const bytes of [[...mark, ...mark, ...json], [...mark, ...json], json, [0xff, 0xfe, ...json], [...json.slice(0, 5), 0xc3, ...json.slice(5)], []]) {
    for (const status of [400, 503]) {
      const answer = (body: Uint8Array | string) => () => new Response(body, { status, headers: { 'content-type': 'application/json' } });
      // What a whole read of the same bytes is, sent again as text: the capped read must classify the bytes the same way.
      const decoded = await new Response(new Uint8Array(bytes)).text();
      const [read, expected] = [await ruled(answer(new Uint8Array(bytes))), await ruled(answer(decoded))];
      expect(read).toEqual(expected);
      expect(read.exchange).toEqual(read.token);
    }
  }
  // Two leading marks: a whole read drops both, so the detail is kept.
  const twice = await firstRequests({})(() => new Response(new Uint8Array([...mark, ...mark, ...json]), { status: 400 }));
  expect(twice.exchange).toEqual(new ProviderHttpError('rejected', 400, 'invalid_grant'));
  expect(twice.token).toEqual(twice.exchange);
});

test('a successful token answer past 10 MiB is read whole, on both paths, and an exchange checks `failed` without refusing it', async () => {
  const large = counted(200, LIMIT + 1024 * 1024, '{"access_token":"a","token_type":"bearer","ok":true}');
  for (const failed of [undefined, { path: 'ok', equals: false }] as const) {
    const answered = await firstRequests({}, failed)(large.answer);
    expect(answered).toEqual({ token: 'answered', exchange: 'answered' });
  }
});

test("a refused exchange's detail never echoes the code, the verifier or the client's secret", async () => {
  const verifier = 'private-code-verifier-0123456789';
  for (const echoed of [exchange.code, verifier, client.clientSecret]) {
    await expect(exchangeCode(hubspot, client, { ...exchange, codeVerifier: verifier, fetch: endpoint({ error: echoed }, 400).fetch }))
      .rejects.toEqual(new ProviderHttpError('rejected', 400, null));
  }
  // Slack sends no verifier (`pkce: false`); its 200 refusal is read through `failed`.
  for (const echoed of [exchange.code, client.clientSecret]) {
    await expect(exchangeCode(slack, client, { ...exchange, fetch: endpoint({ ok: false, error: echoed }).fetch, values: { domain: 'slack.com' } }))
      .rejects.toEqual(new ProviderHttpError('rejected', 200, null));
  }
});

test('a 502 proxy page is unavailable, and the token endpoint is never retried', async () => {
  for (const body of ['<html>bad gateway</html>', '']) {
    const fake = fakeFetch([{ url: /https:/, respond: () => new Response(body, { status: 502 }) }]);
    await expect(refreshGrant(hubspot, client, 'old', { fetch: fake.fetch }))
      .rejects.toMatchObject({ code: 'unavailable', status: 502 });
    expect(fake.calls).toHaveLength(1);
  }
});

test('a network failure is unavailable', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => { throw new TypeError('fetch failed'); } }]);
  await expect(refreshGrant(hubspot, client, 'old', { fetch: fake.fetch }))
    .rejects.toMatchObject({ code: 'unavailable', status: null });
  expect(fake.calls).toHaveLength(1);
});

test('revoke treats 404 and invalid_grant as done', async () => {
  await expect(revokeGrant(hubspot, { refreshToken: 'old', client, fetch: endpoint({}, 404).fetch })).resolves.toBeUndefined();
  const noContent = fakeFetch([{ url: /https:/, respond: () => new Response(null, { status: 204 }) }]);
  await expect(revokeGrant(hubspot, { refreshToken: 'old', client, fetch: noContent.fetch })).resolves.toBeUndefined();
  await expect(revokeGrant(hubspot, { refreshToken: 'old', client, fetch: endpoint({ error: 'invalid_grant' }, 400).fetch }))
    .resolves.toBeUndefined();
  await expect(revokeGrant(hubspot, { refreshToken: 'old', client, fetch: endpoint({ error: 'invalid_client' }, 401).fetch }))
    .rejects.toMatchObject({ code: 'request_failed', detail: 'invalid_client', status: 401 });
});

test('errors never carry the tokens they were sent', async () => {
  const refreshToken = 'private-refresh-token';
  const cases = [
    { provider: hubspot, fetch: endpoint({ error: 'invalid_grant', error_description: refreshToken }, 400).fetch },
    { provider: hubspot, fetch: endpoint({ error: 'invalid_client', error_description: client.clientSecret }, 401).fetch },
    { provider: hubspot, fetch: endpoint({ error: refreshToken }, 400).fetch },
    { provider: slack, fetch: endpoint({ ok: false, error: client.clientSecret, authed_user: { access_token: refreshToken } }).fetch },
    { provider: hubspot, fetch: endpoint({ access_token: refreshToken, token_type: 'unknown' }).fetch },
    { provider: hubspot, fetch: endpoint({ error: refreshToken }, 502).fetch },
    { provider: hubspot, fetch: fakeFetch([{ url: /https:/, respond: () => { throw new Error(refreshToken); } }]).fetch },
  ];
  for (const item of cases) {
    const error: unknown = await refreshGrant(item.provider, client, refreshToken, { fetch: item.fetch }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    if (!(error instanceof Error)) throw new Error('expected_error');
    const serialized = JSON.stringify({ fields: Object.fromEntries(Object.entries(error)), message: error.message, cause: error.cause });
    expect(serialized).not.toContain(refreshToken);
    expect(serialized).not.toContain(client.clientSecret);
    expect(error.cause).toBeUndefined();
  }
});

test('malformed token responses are invalid_response', async () => {
  for (const body of [{}, { access_token: '', token_type: 'bearer' }, { access_token: 'a', token_type: 'bearer', expires_in: 'wrong' }]) {
    await expect(exchangeCode(hubspot, client, { ...exchange, codeVerifier: 'v', fetch: endpoint(body).fetch }))
      .rejects.toBeInstanceOf(ProviderHttpError);
    await expect(exchangeCode(hubspot, client, { ...exchange, codeVerifier: 'v', fetch: endpoint(body).fetch }))
      .rejects.toMatchObject({ code: 'invalid_response', status: 200 });
  }
});

test('a refusal that is not an OAuth error body is request_failed', async () => {
  const challenge = fakeFetch([{ url: /https:/, respond: () => new Response(null,
    { status: 401, headers: { 'www-authenticate': 'Bearer realm="hubspot"' } }) }]);
  await expect(refreshGrant(hubspot, client, 'r', { fetch: challenge.fetch }))
    .rejects.toMatchObject({ code: 'request_failed', status: 401, detail: null });
  const page = fakeFetch([{ url: /https:/, respond: () => new Response('<html>bad request</html>', { status: 400 }) }]);
  await expect(revokeGrant(hubspot, { refreshToken: 'r', client, fetch: page.fetch }))
    .rejects.toMatchObject({ code: 'request_failed', status: 400 });
});

test.each(['', '  '])('authorizeUrl refuses blank state %j directly', state => {
  expect(() => authorizeUrl(slack, { clientId: 'id', redirectUri: exchange.redirectUri, scopes: [], state, values: { domain: 'slack.com' } }))
    .toThrow('state_required');
});

test.each([undefined, '', '  '])('exchangeCode refuses missing PKCE verifier %j before HTTP', async codeVerifier => {
  const fake = endpoint(token);
  await expect(exchangeCode(pkced, client, { ...exchange, ...(codeVerifier === undefined ? {} : { codeVerifier }), fetch: fake.fetch }))
    .rejects.toThrow('code_verifier_required');
  expect(fake.calls).toHaveLength(0);
});

test('Slack token_revoked has the same library error shape for refresh and posting', async () => {
  const fake = endpoint({ ok: false, error: 'token_revoked' });
  const errors = await Promise.all([
    refreshGrant(slack, client, 'old', { fetch: fake.fetch, values: { domain: 'slack.com' } }).catch((error: unknown) => error),
    slackClient({ token: 'access', fetch: fake.fetch }).postMessage({ channel: 'C1', text: 'hi' })
      .catch((error: unknown) => error),
  ]);
  for (const error of errors) {
    expect(error).toBeInstanceOf(GrantRevoked);
    expect(error).toMatchObject({ name: 'GrantRevoked', message: 'grant_revoked', detail: 'token_revoked' });
  }
});

test('revokeGrant: an RFC 7009 revoke falls back to the access token and treats a `goneErrors` code as gone; HubSpot skips with no refresh token', async () => {
  const either = defineProvider({ id: 'either', name: 'Either', auth: [{ kind: 'oauth2', authorizeUrl: 'https://either.test/authorize',
    tokenUrl: 'https://either.test/token' }], scopes: { default: [] }, http: { baseUrl: 'https://api.either.test' },
    revoke: { url: 'https://either.test/revoke', token: ['refresh', 'access'], goneErrors: ['invalid_token'] } });
  const gone = fakeFetch([{ url: 'https://either.test/revoke', respond: () => Response.json({ error: 'invalid_token' }, { status: 400 }) }]);
  await expect(revokeGrant(either, { accessToken: 'access-token', refreshToken: null, client, fetch: gone.fetch })).resolves.toBeUndefined();
  expect(new URLSearchParams(gone.calls[0]?.body).get('token')).toBe('access-token');
  const none = fakeFetch([]);
  await revokeGrant(hubspot, { refreshToken: null, client, fetch: none.fetch });
  expect(none.calls).toHaveLength(0);
});

test('revokeGrant: an RFC 7009 revoke without the OAuth app sends nothing', async () => {
  const none = fakeFetch([]);
  await expect(revokeGrant(hubspot, { refreshToken: 'r', fetch: none.fetch })).rejects.toThrow('oauth_client_required');
  expect(none.calls).toHaveLength(0);
});

test('revokeGrant: Slack revokes by request with the access token and no OAuth app, and a token already gone is done', async () => {
  const fake = fakeFetch([{ url: 'https://slack.com/api/auth.revoke', respond: () => Response.json({ ok: false, error: 'token_revoked' }) }]);
  await expect(revokeGrant(slack, { accessToken: 'a', fetch: fake.fetch, values: { domain: 'slack.com' } })).resolves.toBeUndefined();
  expect(fake.calls[0]?.headers.authorization).toBe('Bearer a');
});

test('revokeGrant: a request revoke reads its answer as any JSON call does: a 404 is no gone token, a 2xx without JSON fails', async () => {
  const missing = fakeFetch([{ url: 'https://slack.com/api/auth.revoke', respond: () => new Response('', { status: 404 }) }]);
  await expect(revokeGrant(slack, { accessToken: 'a', fetch: missing.fetch, values: { domain: 'slack.com' } })).rejects.toMatchObject({ code: 'not_found', status: 404 });
  const plain = fakeFetch([{ url: 'https://slack.com/api/auth.revoke', respond: () => new Response('ok') }]);
  await expect(revokeGrant(slack, { accessToken: 'a', fetch: plain.fetch, values: { domain: 'slack.com' } })).rejects.toMatchObject({ code: 'invalid_response', status: 200 });
});

test.each([
  ['Zendesk', zendesk, { subdomain: 'acme' }, 'DELETE https://acme.zendesk.com/api/v2/oauth/tokens/current.json'],
  ['Kustomer', kustomeruser, { org: 'acme' }, 'DELETE https://acme.api.kustomerapp.com/v1/auth/tokens/current'],
  ['Zettle', zettle, {}, 'DELETE https://oauth.zettle.com/application-connections/self'],
] as const)('revokeGrant: %s answers its request revoke with an empty 204, a revoke done', async (_, entry, values, sent) => {
  for (const answer of [() => new Response(null, { status: 204 }), () => new Response('  ', { status: 200 })]) {
    const fake = fakeFetch([{ url: /https:/u, respond: answer }]);
    await expect(revokeGrant(entry as Entry, { accessToken: 'private-access', refreshToken: 'private-refresh', client, fetch: fake.fetch, values }))
      .resolves.toBeUndefined();
    expect(fake.calls.map(call => [`${call.method} ${call.url}`, call.headers.authorization])).toEqual([[sent, 'Bearer private-access']]);
  }
});

// RFC 6749 §2.3.1: the id and the secret are each form-encoded, then joined by a colon and Base64-encoded.
test.each([
  ['Buffer', buffer, 'https://auth.buffer.com/token/revocation'],
  ['Lever', lever, 'https://auth.lever.co/oauth/revoke'],
  ['ShipBob', shipbob, 'https://auth.shipbob.com/connect/revocation'],
  ['Factorial', factorial, 'https://id.factorialhr.com/api/oauth/revoke'],
  ['Trello', trello, 'https://auth.atlassian.com/oauth/revoke'],
] as const)('revokeGrant: %s signs its revoke by Basic of the form-encoded client and sends the refresh token, else the access token', async (_, entry, url) => {
  const awkward = { clientId: 'id+/=%', clientSecret: 'se+/=%cret' };
  const basic = `Basic ${Buffer.from('id%2B%2F%3D%25:se%2B%2F%3D%25cret').toString('base64')}`;
  for (const [refreshToken, token] of [['private-refresh', 'private-refresh'], [null, 'private-access']] as const) {
    const fake = fakeFetch([{ url, respond: () => new Response(null, { status: 200 }) }]);
    await expect(revokeGrant(entry as Entry, { accessToken: 'private-access', refreshToken, client: awkward, fetch: fake.fetch })).resolves.toBeUndefined();
    expect(fake.calls.map(call => [call.method, call.url, call.headers.authorization, call.body])).toEqual([['POST', url, basic, `token=${token}`]]);
  }
});

test("revokeGrant: a client revoke's list sends nothing for a grant holding neither kind", async () => {
  const fake = fakeFetch([]);
  await expect(revokeGrant(buffer as Entry, { accessToken: '', refreshToken: null, client, fetch: fake.fetch })).resolves.toBeUndefined();
  expect(fake.calls).toHaveLength(0);
});

test("revokeGrant: a request revoke given a signal is sent once, never again after a wait, as any call with a caller's signal (Slack's 429, `Retry-After: 5`)", async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    const fake = fakeFetch([{ url: /https:/u, respond: () => new Response(null, { status: 429, headers: { 'retry-after': '5' } }) }]);
    const result = revokeGrant(slack, { accessToken: 'private-access', client, values: { domain: 'slack.com' }, fetch: fake.fetch,
      signal: new AbortController().signal }).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(60_000);
    expect([fake.calls.length, await result]).toEqual([1, expect.any(ProviderHttpError)]);
  } finally {
    vi.useRealTimers();
  }
});

test('revokeGrant: once its signal has ended, an RFC 7009 or client revoke hands no request to a `fetch` that ignores signals', async () => {
  const rfc = defineProvider({ id: 'rfc', name: 'RFC', auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.test/authorize',
    tokenUrl: 'https://auth.test/token' }], http: { baseUrl: 'https://api.auth.test' },
    revoke: { url: 'https://auth.test/revoke', token: ['refresh', 'access'] } });
  for (const entry of [rfc, buffer]) {
    let sent = 0;
    const deaf: typeof fetch = () => { sent += 1; return Promise.resolve(new Response(null, { status: 200 })); };
    const ended = AbortSignal.abort();
    const result = await revokeGrant(entry as Entry, { accessToken: 'private-access', refreshToken: 'private-refresh', client, fetch: deaf,
      signal: ended }).then(() => 'revoked', () => 'refused');
    expect([entry.id, result, sent]).toEqual([entry.id, 'refused', 0]);
  }
});

test("revokeGrant: a `goneErrors` code that is a number is compared as its digits", async () => {
  const numbered = defineProvider({ id: 'numbered', name: 'Numbered', auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.test/authorize',
    tokenUrl: 'https://auth.test/token' }], http: { baseUrl: 'https://api.auth.test' }, errors: { detail: 'error.code' },
    revoke: { request: { method: 'POST', path: '/revoke' }, goneErrors: ['2001'] } });
  const answer = (code: number) => fakeFetch([{ url: 'https://api.auth.test/revoke', respond: () => Response.json({ error: { code } }, { status: 400 }) }]);
  await expect(revokeGrant(numbered, { accessToken: 'a', fetch: answer(2001).fetch })).resolves.toBeUndefined();
  await expect(revokeGrant(numbered, { accessToken: 'a', fetch: answer(2002).fetch })).rejects.toMatchObject({ code: 'request_failed', detail: '2002' });
});

test('revokeGrant: an entry with no revoke (Microsoft) sends nothing', async () => {
  const none = fakeFetch([]);
  await expect(revokeGrant(microsoft, { accessToken: 'a', refreshToken: 'r', client, fetch: none.fetch })).resolves.toBeUndefined();
  expect(none.calls).toHaveLength(0);
});

test("a token answer refused inside a 200 is read through the entry's own condition, its own code no detail", async () => {
  await expect(exchangeCode(slack, client, { ...exchange, fetch: endpoint({ ok: false, error: 'invalid_code' }).fetch, values: { domain: 'slack.com' } }))
    .rejects.toMatchObject({ code: 'rejected', detail: null });
  // A `failed` other than `ok: false`: today's hard-coded check would accept this answer.
  const strict = defineProvider({ id: 'strict', name: 'Strict', auth: [{ kind: 'oauth2', authorizeUrl: 'https://strict.test/authorize',
    tokenUrl: 'https://strict.test/token', pkce: false, failed: { path: 'error' } }], http: { baseUrl: 'https://api.strict.test' },
    errors: { detail: 'reason' } });
  await expect(exchangeCode(strict, client, { ...exchange, fetch: endpoint({ ...token, error: 'refused', reason: 'code_used' }).fetch }))
    .rejects.toMatchObject({ code: 'rejected', detail: null });
});

test('an error never carries the Basic client credential the request sent, form-encoded as on the wire: one secret read and one request a step', async () => {
  // `id:abcdef` encodes to base64 without padding, so an echo of it would pass the detail pattern.
  let secretReads = 0;
  const basicClient = { clientId: 'id', get clientSecret() { secretReads += 1; return 'abcdef'; } };
  const sent = Buffer.from('id:abcdef').toString('base64');
  const basic = defineProvider({ id: 'basic', name: 'Basic', auth: [{ kind: 'oauth2', authorizeUrl: 'https://basic.test/authorize',
    tokenUrl: 'https://basic.test/token', pkce: false, clientAuth: 'basic' }], scopes: { default: [] },
    revoke: { url: 'https://basic.test/revoke', token: ['refresh'] }, http: { baseUrl: 'https://api.basic.test' } });
  const echo = endpoint({ error: sent }, 400);
  // A refused exchange is `rejected`, a refused refresh or revoke `request_failed`: neither echoes the value.
  for (const [run, code] of [
    [() => exchangeCode(basic, basicClient, { ...exchange, fetch: echo.fetch }), 'rejected'],
    [() => refreshGrant(basic, basicClient, 'r', { fetch: echo.fetch }), 'request_failed'],
    [() => revokeGrant(basic, { refreshToken: 'r', client: basicClient, fetch: echo.fetch }), 'request_failed'],
  ] as const) await expect(run()).rejects.toMatchObject({ code, detail: null });
  expect({ secretReads, sent: echo.calls.map(call => call.headers.authorization) }).toEqual({ secretReads: 3, sent: Array(3).fill(`Basic ${sent}`) });
});

/** The client in the body (no `clientAuth`), an RFC 7009 revoke, no PKCE. */
const bodied = defineProvider({ id: 'bodied', name: 'Bodied', auth: [{ kind: 'oauth2', authorizeUrl: 'https://bodied.test/authorize',
  tokenUrl: 'https://bodied.test/token', pkce: false }], scopes: { default: [] },
  revoke: { url: 'https://bodied.test/revoke', token: ['access'] }, http: { baseUrl: 'https://api.bodied.test' } });

test('a client in the body: the exchange, the refresh and the revoke each send its id and secret in the body, no Basic', async () => {
  const fake = endpoint(token);
  await exchangeCode(bodied, client, { ...exchange, fetch: fake.fetch });
  await refreshGrant(bodied, client, 'r', { fetch: fake.fetch });
  await revokeGrant(bodied, { accessToken: 'a', client, fetch: fake.fetch });
  expect(fake.calls.map(call => call.headers.authorization)).toEqual(Array(3).fill(undefined));
  expect(fake.calls.map(call => Object.fromEntries(new URLSearchParams(call.body)))).toEqual([
    { code: exchange.code, redirect_uri: exchange.redirectUri, grant_type: 'authorization_code', client_id: 'id', client_secret: client.clientSecret },
    { refresh_token: 'r', grant_type: 'refresh_token', client_id: 'id', client_secret: client.clientSecret },
    { token: 'a', client_id: 'id', client_secret: client.clientSecret },
  ]);
});

test("no error detail echoes the client's Basic value, even from a request that sent its client in the body", async () => {
  // `id:abcdef` encodes to base64 without padding, so an echo of it would pass the detail pattern.
  const sent = Buffer.from('id:abcdef').toString('base64');
  const echoing = { clientId: 'id', clientSecret: 'abcdef' };
  const echo = endpoint({ error: sent }, 400);
  for (const [run, code] of [
    [() => exchangeCode(bodied, echoing, { ...exchange, fetch: echo.fetch }), 'rejected'],
    [() => refreshGrant(bodied, echoing, 'r', { fetch: echo.fetch }), 'request_failed'],
    [() => revokeGrant(bodied, { accessToken: 'a', client: echoing, fetch: echo.fetch }), 'request_failed'],
  ] as const) await expect(run()).rejects.toMatchObject({ code, detail: null });
  expect(echo.calls.map(call => call.headers.authorization)).toEqual(Array(3).fill(undefined));
});

/** A public client (RFC 6749 §2.1): its id in the body, no secret, PKCE on (Firecrawl's shape). */
const publicClient = defineProvider({ id: 'publicclient', name: 'Public', auth: [{ kind: 'oauth2', authorizeUrl: 'https://public.test/authorize',
  tokenUrl: 'https://public.test/token', clientAuth: 'none' }], scopes: { default: [] },
  revoke: { url: 'https://public.test/revoke', token: ['refresh'] }, http: { baseUrl: 'https://api.public.test' } });

test("clientAuth 'none': the exchange, the refresh and the revoke send the client's id, and no secret or authorization", async () => {
  const fake = endpoint(token);
  await exchangeCode(publicClient, { clientId: 'id' }, { ...exchange, codeVerifier: 'v', fetch: fake.fetch });
  await refreshGrant(publicClient, { clientId: 'id' }, 'r', { fetch: fake.fetch });
  await revokeGrant(publicClient, { refreshToken: 'r', client: { clientId: 'id' }, fetch: fake.fetch });
  expect(fake.calls.map(call => call.headers.authorization)).toEqual([undefined, undefined, undefined]);
  expect(fake.calls.map(call => Object.fromEntries(new URLSearchParams(call.body)))).toEqual([
    { code: exchange.code, redirect_uri: exchange.redirectUri, code_verifier: 'v', grant_type: 'authorization_code', client_id: 'id' },
    { refresh_token: 'r', grant_type: 'refresh_token', client_id: 'id' },
    { token: 'r', client_id: 'id' },
  ]);
});

test("clientAuth 'none': a secret an untyped caller passes anyway is never sent", async () => {
  const untyped = client as unknown as { clientId: string };
  const fake = endpoint(token);
  await exchangeCode(publicClient, untyped, { ...exchange, codeVerifier: 'v', fetch: fake.fetch });
  await refreshGrant(publicClient, untyped, 'r', { fetch: fake.fetch });
  await revokeGrant(publicClient, { refreshToken: 'r', client: untyped, fetch: fake.fetch });
  // Basic would carry it base64-encoded: no call has an `authorization` header, and no body holds it raw.
  expect(fake.calls.map(call => call.headers.authorization)).toEqual([undefined, undefined, undefined]);
  for (const call of fake.calls) expect(JSON.stringify(call)).not.toContain(client.clientSecret);
});

test("clientAuth 'none': an untyped caller's secret that is no string still fails as the provider's refusal", async () => {
  const odd = { clientId: 'id', clientSecret: 123 } as unknown as { clientId: string };
  const refused = endpoint({ error: 'invalid_request' }, 400);
  await expect(refreshGrant(publicClient, odd, 'old-refresh', { fetch: refused.fetch })).rejects.toMatchObject({ code: 'request_failed', detail: 'invalid_request' });
  expect(refused.calls.map(call => call.body)).toEqual(['refresh_token=old-refresh&grant_type=refresh_token&client_id=id']);
});

test("clientAuth 'none' beside `pkce: false` is refused before anything is sent: a public client needs PKCE", async () => {
  const bare = defineProvider({ ...publicClient, auth: [{ ...publicClient.auth[0], pkce: false }] });
  const fake = endpoint(token);
  expect(() => authorizeUrl(bare, { clientId: 'id', redirectUri: exchange.redirectUri, scopes: [], state: 's' })).toThrow('pkce_required: publicclient');
  await expect(exchangeCode(bare, { clientId: 'id' }, { ...exchange, fetch: fake.fetch })).rejects.toThrow('pkce_required: publicclient');
  await expect(refreshGrant(bare, { clientId: 'id' }, 'r', { fetch: fake.fetch })).rejects.toThrow('pkce_required: publicclient');
  await expect(revokeGrant(bare, { refreshToken: 'r', client: { clientId: 'id' }, fetch: fake.fetch })).rejects.toThrow('pkce_required: publicclient');
  // A revoke sent as a request reaches no token URL, and is refused all the same.
  const byRequest = defineProvider({ ...bare, revoke: { request: { method: 'POST', path: '/revoke' } } });
  await expect(revokeGrant(byRequest, { accessToken: 'a', fetch: fake.fetch })).rejects.toThrow('pkce_required: publicclient');
  expect(fake.calls).toEqual([]);
});

/** Raw HTTP Basic client authentication (Remote's shape): the pair as given, no form encoding first. */
const rawBasic = defineProvider({ id: 'rawbasic', name: 'Raw Basic', auth: [{ kind: 'oauth2', authorizeUrl: 'https://raw.test/authorize',
  tokenUrl: 'https://raw.test/token', pkce: false, clientAuth: 'basicRaw' }], scopes: { default: [] },
  revoke: { url: 'https://raw.test/revoke', token: ['refresh'] }, http: { baseUrl: 'https://api.raw.test' } });
const encodedBasic = defineProvider({ ...rawBasic, id: 'encodedbasic', auth: [{ ...rawBasic.auth[0], clientAuth: 'basic' }] });
/** A client and its inputs whose secret reads count; `+`, `-`, `/` and `=` all change under form encoding. */
const countedRaw = (id: string | (() => string) = 'kit+client-1') => {
  const reads = { id: 0, secret: 0, code: 0, verifier: 0, refresh: 0 };
  const app = { get clientId() { reads.id += 1; return typeof id === 'string' ? id : id(); }, get clientSecret() { reads.secret += 1; return 's+e/c='; } };
  const code = (fetch: typeof globalThis.fetch) => ({ get code() { reads.code += 1; return 'k'; }, get codeVerifier() { reads.verifier += 1; return undefined; },
    redirectUri: exchange.redirectUri, fetch });
  const refresh = (fetch: typeof globalThis.fetch) => ({ get refreshToken() { reads.refresh += 1; return 'r'; }, client: app, fetch });
  return { reads, app, code, refresh };
};
const rawPair = (pair: string) => `Basic ${Buffer.from(pair).toString('base64')}`;

test("clientAuth 'basicRaw': the exchange, the refresh and an RFC 7009 revoke send the pair raw in Basic, byte for byte, and 'basic' form-encodes it: two secret reads a step, one code and one refresh token read each, six requests", async () => {
  const fake = endpoint(token);
  const { reads, app, code, refresh } = countedRaw();
  for (const entry of [rawBasic, encodedBasic]) {
    await exchangeCode(entry, app, code(fake.fetch));
    await refreshGrant(entry, app, 'r', { fetch: fake.fetch });
    await revokeGrant(entry, refresh(fake.fetch));
  }
  const [raw, encoded] = [rawPair('kit+client-1:s+e/c='), rawPair('kit%2Bclient%2D1:s%2Be%2Fc%3D')];
  expect({ secret: reads.secret, code: reads.code, refresh: reads.refresh, requests: fake.calls.length, sent: fake.calls.map(call => call.headers.authorization) })
    .toEqual({ secret: 6, code: 2, refresh: 2, requests: 6, sent: [raw, raw, raw, encoded, encoded, encoded] });
  // The pair is the header alone: no body names the client.
  for (const call of fake.calls) expect([...new URLSearchParams(call.body).keys()]).not.toContain('client_secret');
});

test("hostile: under 'basicRaw' a client id holding `:` is client_id_invalid on an exchange, a refresh, an RFC 7009 revoke, a finish and a consent URL, with zero secret, code, verifier and refresh token reads and zero requests", async () => {
  const fake = endpoint(token);
  const { reads, app, code, refresh } = countedRaw('kit:client');
  const refused = new TypeError('client_id_invalid: rawbasic');
  await expect(exchangeCode(rawBasic, app, code(fake.fetch))).rejects.toThrow(refused);
  await expect(refreshGrant(rawBasic, app, 'r', { fetch: fake.fetch })).rejects.toThrow(refused);
  await expect(revokeGrant(rawBasic, refresh(fake.fetch))).rejects.toThrow(refused);
  await expect(finishConnect(rawBasic, Object.assign(code(fake.fetch), { client: app, onRevokeFailed: () => undefined }))).rejects.toThrow(refused);
  expect(() => authorizeUrl(rawBasic, { clientId: 'kit:client', redirectUri: exchange.redirectUri, scopes: [], state: 's' })).toThrow(refused);
  expect({ ...reads, requests: fake.calls.length }).toEqual({ id: 4, secret: 0, code: 0, verifier: 0, refresh: 0, requests: 0 });
  // The secret may hold one, and the 'basic' entry's id may: neither is Basic's split there.
  await exchangeCode(encodedBasic, { clientId: 'kit:client', clientSecret: 's:e' }, { ...exchange, fetch: fake.fetch });
  await exchangeCode(rawBasic, { clientId: 'kit-client', clientSecret: 's:e' }, { ...exchange, fetch: fake.fetch });
  expect(fake.calls.map(call => call.headers.authorization)).toEqual([rawPair('kit%3Aclient:s%3Ae'), rawPair('kit-client:s:e')]);
});

test("hostile: under 'basicRaw' a getter client id that answers `:` after its check sends the id checked: one id read a step and three requests", async () => {
  const fake = endpoint(token);
  let answers = 0;
  const { reads, app, code, refresh } = countedRaw(() => (answers++ % 2 === 0 ? 'kit-client' : 'kit:client'));
  await exchangeCode(rawBasic, app, code(fake.fetch));
  answers = 0;
  await refreshGrant(rawBasic, app, 'r', { fetch: fake.fetch });
  answers = 0;
  await revokeGrant(rawBasic, refresh(fake.fetch));
  expect({ id: reads.id, requests: fake.calls.length, sent: fake.calls.map(call => call.headers.authorization) })
    .toEqual({ id: 3, requests: 3, sent: Array(3).fill(rawPair('kit-client:s+e/c=')) });
});

test("under 'basicRaw' a refused exchange, refresh or revoke echoing the raw or the encoded pair keeps both out of its detail: three requests", async () => {
  for (const echoed of [Buffer.from('id:abcdef').toString('base64'), Buffer.from('id:abcdef').toString('base64url')]) {
    const echo = endpoint({ error: echoed, error_description: echoed }, 400);
    const app = { clientId: 'id', clientSecret: 'abcdef' };
    for (const [run, code] of [
      [() => exchangeCode(rawBasic, app, { ...exchange, fetch: echo.fetch }), 'rejected'],
      [() => refreshGrant(rawBasic, app, 'r', { fetch: echo.fetch }), 'request_failed'],
      [() => revokeGrant(rawBasic, { refreshToken: 'r', client: app, fetch: echo.fetch }), 'request_failed'],
    ] as const) await expect(run()).rejects.toMatchObject({ code, detail: null });
    expect(echo.calls.map(call => call.headers.authorization)).toEqual(Array(3).fill(rawPair('id:abcdef')));
  }
});

test.each([['an empty secret', 'three secret reads (one a step)', 'kit-client', '', 'template_missing: rawbasic {clientSecret}', 3],
  ['a secret holding a lone surrogate', 'three secret reads (one a step)', 'kit-client', 's\uDFFF', 'header_value_invalid: rawbasic {clientSecret}', 3],
  ['a client id holding a lone surrogate', 'zero secret reads', 'kit\uD800', 's', 'header_value_invalid: rawbasic {clientId}', 0]] as const)(
  "hostile: under 'basicRaw' %s is refused on an exchange, a refresh and an RFC 7009 revoke with %s and zero requests, as 'basic' refuses it", async (_name, _reads, id, given, refused, secretReads) => {
  const fake = endpoint(token);
  let reads = 0;
  const app = { clientId: id, get clientSecret() { reads += 1; return given; } };
  const steps = (entry: Entry) => [() => exchangeCode(entry, app, { ...exchange, fetch: fake.fetch }), () => refreshGrant(entry, app, 'r', { fetch: fake.fetch }),
    () => revokeGrant(entry, { refreshToken: 'r', client: app, fetch: fake.fetch })];
  for (const step of steps(rawBasic)) await expect(step()).rejects.toThrow(new TypeError(refused));
  expect({ reads, requests: fake.calls.length }).toEqual({ reads: secretReads, requests: 0 });
  for (const step of steps(encodedBasic)) await expect(step()).rejects.toThrow();
  expect(fake.calls.length).toBe(0);
});

/** A token endpoint that takes JSON (Atlassian's shape), the client id and secret in the body, no PKCE. */
const jsonBodied = defineProvider({ id: 'jsonbodied', name: 'JSON', auth: [{ kind: 'oauth2', authorizeUrl: 'https://json.test/authorize',
  tokenUrl: 'https://json.test/token', json: true, pkce: false }], scopes: { default: [] },
  revoke: { url: 'https://json.test/revoke', token: ['refresh'] }, http: { baseUrl: 'https://api.json.test' } });

test('json: the exchange, the refresh and a revoke send their parameters as one JSON object', async () => {
  const fake = endpoint(token);
  await exchangeCode(jsonBodied, client, { ...exchange, fetch: fake.fetch });
  await refreshGrant(jsonBodied, client, 'old', { fetch: fake.fetch });
  await revokeGrant(jsonBodied, { refreshToken: 'old', client, fetch: fake.fetch });
  expect(fake.calls.map(call => call.headers['content-type'])).toEqual(Array(3).fill('application/json'));
  expect(fake.calls.map(call => JSON.parse(call.body) as unknown)).toEqual([
    { grant_type: 'authorization_code', code: exchange.code, redirect_uri: exchange.redirectUri,
      client_id: client.clientId, client_secret: client.clientSecret },
    { grant_type: 'refresh_token', refresh_token: 'old', client_id: client.clientId, client_secret: client.clientSecret },
    { token: 'old', client_id: client.clientId, client_secret: client.clientSecret },
  ]);
});

test('the exchange and the refresh each carry a user-agent the caller did not set, form and JSON alike', async () => {
  // A token endpoint may refuse a request without one. oauth4webapi sets it in the headers it hands to `fetch`, so a
  // stub sees it; Node's own fetch adds one below, which would hide its loss.
  const fake = endpoint(token);
  for (const entry of [bodied, jsonBodied]) {
    await exchangeCode(entry, client, { ...exchange, fetch: fake.fetch });
    await refreshGrant(entry, client, 'r', { fetch: fake.fetch });
  }
  expect(fake.calls).toHaveLength(4);
  for (const call of fake.calls) expect(call.headers['user-agent']).toMatch(/\S/);
});

test('json with Basic client authentication: the credential is the header, and the JSON body holds no client secret', async () => {
  const basicJson = defineProvider({ ...jsonBodied, id: 'basicjson', auth: [{ ...jsonBodied.auth[0], clientAuth: 'basic' }] });
  const fake = endpoint(token);
  await exchangeCode(basicJson, client, { ...exchange, fetch: fake.fetch });
  expect(fake.calls[0]?.headers.authorization).toBe(`Basic ${Buffer.from('id:private%2Dclient%2Dsecret').toString('base64')}`);
  expect(fake.calls[0]?.headers['content-type']).toBe('application/json');
  const body = JSON.parse(fake.calls[0]?.body ?? '') as Record<string, unknown>;
  expect(body).toMatchObject({ grant_type: 'authorization_code', code: exchange.code, redirect_uri: exchange.redirectUri });
  expect(body).not.toHaveProperty('client_secret');
  expect(fake.calls[0]?.body).not.toContain(client.clientSecret);
});

test('json: a refused refresh is read as any OAuth answer, and its detail never holds the secret sent', async () => {
  await expect(refreshGrant(jsonBodied, client, 'old', { fetch: endpoint({ error: 'invalid_grant' }, 400).fetch }))
    .rejects.toBeInstanceOf(GrantRevoked);
  // Atlassian documents a 403 for a refresh token that is gone.
  await expect(refreshGrant(jsonBodied, client, 'old', { fetch: endpoint({ error: 'invalid_grant' }, 403).fetch }))
    .rejects.toBeInstanceOf(GrantRevoked);
  await expect(refreshGrant(jsonBodied, client, 'old', { fetch: endpoint({ error: client.clientSecret }, 400).fetch }))
    .rejects.toMatchObject({ code: 'request_failed', status: 400, detail: null });
});

test("refreshUrl: Figma exchanges at its token URL and refreshes at its refresh URL, keeping the refresh token it sent", async () => {
  const fake = fakeFetch([
    { url: 'https://api.figma.com/v1/oauth/token', respond: () => Response.json({ ...token, user_id_string: '1234567890123456789' }) },
    { url: 'https://api.figma.com/v1/oauth/refresh', respond: () => Response.json({ access_token: 'new', token_type: 'bearer', expires_in: 7_776_000 }) },
  ]);
  // An entry that reads the token answer's `user_id_string` gets it in `extras`.
  const { grant, extras } = await exchangeCode({ ...figma, identify: { id: 'tokenAnswer.user_id_string' } }, client,
    { ...exchange, codeVerifier: 'v'.repeat(43), fetch: fake.fetch });
  expect(grant.refreshToken).toBe('r');
  expect(extras).toEqual({ user_id_string: '1234567890123456789' });
  expect(await refreshGrant(figma, client, 'r', { fetch: fake.fetch })).toMatchObject({ accessToken: 'new', refreshToken: 'r' });
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.figma.com/v1/oauth/token', 'https://api.figma.com/v1/oauth/refresh']);
  expect(fake.calls.map(call => call.headers['content-type'])).toEqual(Array(2).fill('application/x-www-form-urlencoded;charset=UTF-8'));
  expect(fake.calls.map(call => call.headers.authorization)).toEqual(Array(2).fill(`Basic ${Buffer.from('id:private%2Dclient%2Dsecret').toString('base64')}`));
});

// The `token` kind: one declared request gives a short-lived token.
const zoomSecret = { clientSecret: 'zoom-client-secret' };
const zoomValues = { accountId: 'acc', clientId: 'cid' };
const zoomInput = (fetch: typeof globalThis.fetch, values = zoomValues) => ({ secret: zoomSecret, values, fetch });
/** A token endpoint answering each request with the next token, `t1`, `t2`, …, valid an hour. */
function tokens(url = 'https://zoom.us/oauth/token') {
  let n = 0;
  return fakeFetch([{ url, respond: () => Response.json({ access_token: `t${String(++n)}`, token_type: 'bearer', expires_in: 3600 }) }]);
}

test("Zoom: the token request is the documented POST, Basic client authentication and a form body", async () => {
  const fake = endpoint({ access_token: 'at', token_type: 'bearer', expires_in: 3600 });
  expect(await requestToken(zoom, zoomInput(fake.fetch))).toMatchObject({ token: 'at' });
  expect(fake.calls).toHaveLength(1);
  expect(fake.calls[0]).toMatchObject({ method: 'POST', url: 'https://zoom.us/oauth/token',
    body: 'grant_type=account_credentials&account_id=acc' });
  expect(fake.calls[0]?.headers.authorization).toBe(`Basic ${Buffer.from('cid:zoom-client-secret').toString('base64')}`);
  expect(fake.calls[0]?.headers['content-type']).toBe('application/x-www-form-urlencoded;charset=UTF-8');
});

test('tokenSource keeps the token until 60 s before it expires, and requests another when it is passed back', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T12:00:00Z'));
  const fake = tokens();
  const source = tokenSource(zoom, zoomInput(fake.fetch));
  expect(await source()).toBe('t1');
  vi.setSystemTime(new Date('2026-11-26T12:58:59Z')); // 3539 s: 61 s left
  expect(await source()).toBe('t1');
  expect(fake.calls).toHaveLength(1);
  vi.setSystemTime(new Date('2026-11-26T12:59:01Z')); // 3541 s: 59 s left
  expect(await source()).toBe('t2');
  expect(await source('t2')).toBe('t3');
  // A token refused earlier is no reason to request again: the one kept is newer.
  expect(await source('t1')).toBe('t3');
  expect(fake.calls).toHaveLength(3);
});

test('tokenSource: concurrent calls share one request, and a failed request is not kept', async () => {
  const fake = tokens();
  const source = tokenSource(zoom, zoomInput(fake.fetch));
  expect(await Promise.all([source(), source(), source()])).toEqual(['t1', 't1', 't1']);
  expect(await Promise.all([source('t1'), source('t1')])).toEqual(['t2', 't2']);
  expect(fake.calls).toHaveLength(2);
  let fail = true;
  const flaky = fakeFetch([{ url: /https:/, respond: () => (fail ? new Response('', { status: 503 })
    : Response.json({ access_token: 'ok' })) }]);
  const retried = tokenSource(zoom, zoomInput(flaky.fetch));
  await expect(Promise.all([retried(), retried()])).rejects.toMatchObject({ code: 'unavailable' });
  expect(flaky.calls).toHaveLength(1);
  fail = false;
  expect(await retried()).toBe('ok');
  expect(flaky.calls).toHaveLength(2);
});

test('a token request never follows a redirect', async () => {
  const fake = fakeFetch([{ url: 'https://zoom.us/oauth/token', respond: () => new Response(null, { status: 302, headers: { location: 'https://evil.test/steal' } }) },
    { url: /evil/, respond: () => Response.json({ access_token: 'stolen' }) }]);
  await expect(requestToken(zoom, zoomInput(fake.fetch))).rejects.toMatchObject({ name: 'ProviderHttpError', code: 'request_failed', status: 302 });
  expect(fake.calls.map(call => call.url)).toEqual(['https://zoom.us/oauth/token']);
});

test('a refused token request is rejected, and its detail never holds a secret sent', async () => {
  await expect(requestToken(zoom, zoomInput(endpoint({ error: 'invalid_client' }, 400).fetch)))
    .rejects.toMatchObject({ code: 'rejected', status: 400, detail: 'invalid_client' });
  await expect(requestToken(zoom, zoomInput(endpoint({ error: 'nope' }, 401).fetch)))
    .rejects.toMatchObject({ code: 'rejected', status: 401 });
  const basic = Buffer.from('cid:zoom-client-secret').toString('base64');
  for (const echoed of [zoomSecret.clientSecret, basic]) {
    await expect(requestToken(zoom, zoomInput(endpoint({ error: echoed }, 400).fetch)))
      .rejects.toMatchObject({ code: 'rejected', detail: null });
  }
  // Any other answer is classified as usual, and its detail is redacted too.
  await expect(requestToken(zoom, zoomInput(endpoint({ error: zoomSecret.clientSecret }, 503).fetch)))
    .rejects.toMatchObject({ code: 'unavailable', status: 503, detail: null });
});

test('a body value filled from a secret field is never a detail', async () => {
  const session = defineProvider({ id: 'session', name: 'Session', fields: [{ name: 'user', title: 'User' },
    { name: 'password', title: 'Password', secret: true }],
  auth: [{ kind: 'token', request: { url: 'https://session.test/login', json: true, body: { user: '{user}', password: 'p-{password}' } } }],
  http: { baseUrl: 'https://session.test/api' }, errors: { detail: 'error' } });
  const input = { secret: { password: 'hunter2' }, values: { user: 'u' } };
  for (const status of [400, 409]) {
    await expect(requestToken(session, { ...input, fetch: endpoint({ error: 'p-hunter2' }, status).fetch }))
      .rejects.toMatchObject({ status, detail: null });
  }
});

test.each([[{}], [{ access_token: '' }], [{ access_token: 7 }]])('a 2xx without a token (%j) is invalid_response', async body => {
  await expect(requestToken(zoom, zoomInput(endpoint(body).fetch)))
    .rejects.toMatchObject({ code: 'invalid_response', status: 200, detail: 'missing_fields' });
});

test.each([-5, '3600', 0, Number.POSITIVE_INFINITY])('expires_in %j is no expiry: the token is kept until refused', async expiresIn => {
  const fake = endpoint({ access_token: 'at', expires_in: expiresIn });
  expect(await requestToken(zoom, zoomInput(fake.fetch))).toMatchObject({ token: 'at', expiresAt: null });
});

test('a template that names nothing, or a blank value, is template_missing before anything is sent', async () => {
  const fake = endpoint({ access_token: 'at' });
  const nope = defineProvider({ ...zoom, id: 'nope', auth: [{ kind: 'token', request: { ...zoom.auth[0].request, body: { a: '{nope}' } } }] });
  await expect(requestToken(nope, zoomInput(fake.fetch))).rejects.toThrow('template_missing: nope {nope}');
  await expect(requestToken(zoom, zoomInput(fake.fetch, { ...zoomValues, accountId: '  ' }))).rejects.toThrow('template_missing: zoom {accountId}');
  // A plain field is never read from the secret, nor a secret field from the values.
  await expect(requestToken(zoom, { secret: { ...zoomSecret, accountId: 'acc' }, values: { clientId: 'cid' }, fetch: fake.fetch }))
    .rejects.toThrow('template_missing: zoom {accountId}');
  await expect(requestToken(zoom, { secret: {}, values: { ...zoomValues, clientSecret: 'x' }, fetch: fake.fetch }))
    .rejects.toThrow('template_missing: zoom {clientSecret}');
  expect(fake.calls).toHaveLength(0);
});

test('json and a token path: the body is the filled flat object as JSON, and the token has no expiry', async () => {
  const session = defineProvider({ id: 'session', name: 'Session', fields: [{ name: 'username', title: 'Email' },
    { name: 'password', title: 'Password', secret: true }],
  auth: [{ kind: 'token', send: { header: 'x-session' }, request: { url: 'https://session.test/api/session', json: true, token: 'id',
    body: { username: '{username}', password: '{password}' } } }],
  http: { baseUrl: 'https://session.test/api', headers: { accept: 'application/json' } } });
  const fake = endpoint({ id: 's' });
  expect(await requestToken(session, { secret: { password: 'p' }, values: { username: 'u@example.com' }, fetch: fake.fetch }))
    .toEqual({ token: 's', expiresAt: null, extras: {} });
  expect(JSON.parse(fake.calls[0]?.body ?? '') as unknown).toEqual({ username: 'u@example.com', password: 'p' });
  expect(fake.calls[0]?.headers).toMatchObject({ 'content-type': 'application/json', accept: 'application/json' });
  expect(fake.calls[0]?.headers.authorization).toBeUndefined();
});

test("client(zoom) with tokenSource: a 401 from the API requests a new token and sends the call once more", async () => {
  let n = 0;
  const fake = fakeFetch([
    { url: 'https://zoom.us/oauth/token', respond: () => Response.json({ access_token: `t${String(++n)}`, expires_in: 3600 }) },
    { url: 'https://api.zoom.us/v2/users/me', respond: request => (request.headers.get('authorization') === 'Bearer t1'
      ? Response.json({ code: 124 }, { status: 401 }) : Response.json({ id: 'me' })) },
  ]);
  const api = apiClient(zoom, { token: tokenSource(zoom, zoomInput(fake.fetch)), values: zoomValues, fetch: fake.fetch });
  expect(await api.json('/users/me')).toEqual({ id: 'me' });
  expect(fake.calls.map(call => [call.url, call.headers.authorization ?? null])).toEqual([
    ['https://zoom.us/oauth/token', `Basic ${Buffer.from('cid:zoom-client-secret').toString('base64')}`],
    ['https://api.zoom.us/v2/users/me', 'Bearer t1'],
    ['https://zoom.us/oauth/token', `Basic ${Buffer.from('cid:zoom-client-secret').toString('base64')}`],
    ['https://api.zoom.us/v2/users/me', 'Bearer t2'],
  ]);
});

test("a token entry's secret field never travels with a call, even when its send names it", async () => {
  const leaky = defineProvider({ ...zoom, id: 'leaky', auth: [{ ...zoom.auth[0], send: { basic: ['{clientId}', '{clientSecret}'] } }] });
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({}) }]);
  const api = apiClient(leaky, { token: () => Promise.resolve('at'), values: { ...zoomValues, clientSecret: zoomSecret.clientSecret }, fetch: fake.fetch });
  await expect(api.json('/users/me')).rejects.toThrow('template_missing: leaky {clientSecret}');
  expect(fake.calls).toHaveLength(0);
});

// Task 28's review: every URL the library fills or uses passes one check.
const tokenAt = (url: string, extra: object = {}) => defineProvider({ ...zoom, id: 'at', ...extra,
  fields: [...zoom.fields, { name: 'apiHost', title: 'Host' }],
  auth: [{ kind: 'token', request: { ...zoom.auth[0].request, url } }] });

test.each([['https://u:pw@zoom.us/oauth/token', {}], ['https://zoom.us:99999/oauth/token', {}], ['https://zo om.us/token', {}],
  ['http://zoom.us/oauth/token', {}], ['https://x:y@{apiHost}/token', { http: { baseUrl: 'https://{apiHost}', host: '*.k.test' } }]])(
  'a token URL %s is base_host_refused before any secret is read or sent', async (url, extra) => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    let read = false;
    const secret = { get clientSecret() { read = true; return 's'; } };
    await expect(requestToken(tokenAt(url, extra), { secret, values: { ...zoomValues, apiHost: 'api.k.test' }, fetch }))
      .rejects.toThrow(new TypeError('base_host_refused: at'));
    expect(fetch).not.toHaveBeenCalled();
    expect(read).toBe(false);
  });

test("an app's own base that is not https is base_host_refused, as an entry's is", async () => {
  const fake = fakeFetch([{ url: /./, respond: () => Response.json({}) }]);
  await expect(apiClient(zoom, { token: 't', baseUrl: 'http://api.zoom.us/v2', fetch: fake.fetch }).json('/users/me'))
    .rejects.toThrow(new TypeError('base_host_refused: zoom'));
  expect(fake.calls).toHaveLength(0);
});

test('a token URL never fills a secret field from the values', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  const leaky = tokenAt('https://zoom.us/{clientSecret}/token');
  await expect(requestToken(leaky, { secret: zoomSecret, values: { ...zoomValues, clientSecret: zoomSecret.clientSecret }, fetch }))
    .rejects.toThrow('template_missing: at {clientSecret}');
  expect(fetch).not.toHaveBeenCalled();
});

test('a token that lives 60 seconds or less is used by the caller that requested it', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ access_token: 'short', expires_in: 30 }) }]);
  const source = tokenSource(zoom, zoomInput(fake.fetch));
  expect(await source()).toBe('short');
  expect(fake.calls).toHaveLength(1);
  // Concurrent callers that joined that request get it too.
  const again = tokenSource(zoom, zoomInput(fake.fetch));
  expect(await Promise.all([again(), again()])).toEqual(['short', 'short']);
  expect(fake.calls).toHaveLength(2);
});

/** An OAuth 2 entry whose token, refresh and revoke URLs can each be replaced. */
const urls = (part: { tokenUrl?: string; refreshUrl?: string; revoke?: string }) => defineProvider({ id: 'userinfo', name: 'Userinfo',
  http: { baseUrl: 'https://api.auth.test' }, revoke: { url: part.revoke ?? 'https://auth.test/revoke', token: ['refresh'] },
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.test/authorize', tokenUrl: part.tokenUrl ?? 'https://auth.test/token',
    pkce: false, ...(part.refreshUrl ? { refreshUrl: part.refreshUrl } : {}) }] });
test.each([
  ['token', (fetch: typeof globalThis.fetch) => exchangeCode(urls({ tokenUrl: 'https://u:p@auth.test/token' }), client, { ...exchange, fetch })],
  ['refresh', (fetch: typeof globalThis.fetch) => refreshGrant(urls({ refreshUrl: 'https://u:p@auth.test/refresh' }), client, 'r', { fetch })],
  ['revoke', (fetch: typeof globalThis.fetch) => revokeGrant(urls({ revoke: 'https://u:p@auth.test/revoke' }), { refreshToken: 'r', client, fetch })],
])('an OAuth 2 %s URL with a username or password is base_host_refused, with nothing sent', async (_, run) => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  await expect(run(fetch)).rejects.toThrow(new TypeError('base_host_refused: userinfo'));
  expect(fetch).not.toHaveBeenCalled();
});

test("an app's getter-backed secret is read once: the value redacted is the value sent", async () => {
  let reads = 0;
  const secret = { get clientSecret() { reads += 1; return `secret${String(reads)}`; } };
  const fake = endpoint({ error: 'secret1' }, 400);
  await expect(requestToken(zoom, { secret, values: zoomValues, fetch: fake.fetch })).rejects.toMatchObject({ code: 'rejected', detail: null });
  expect(reads).toBe(1);
  expect(fake.calls[0]?.headers.authorization).toBe(`Basic ${Buffer.from('cid:secret1').toString('base64')}`);
});

test('the plain values are read once and own ones only: a getter runs once, an inherited value is missing', async () => {
  let reads = 0;
  const values = { accountId: 'acc', get clientId() { reads += 1; return reads === 1 ? 'a' : 'b'; } };
  const fake = endpoint({ access_token: 'at' });
  await requestToken(zoom, { secret: zoomSecret, values, fetch: fake.fetch });
  expect(reads).toBe(1);
  expect(fake.calls[0]?.headers.authorization).toBe(`Basic ${Buffer.from('a:zoom-client-secret').toString('base64')}`);
  const inherited = Object.assign(Object.create({ clientId: 'proto' }) as Record<string, string>, { accountId: 'acc' });
  await expect(requestToken(zoom, { secret: zoomSecret, values: inherited, fetch: fake.fetch })).rejects.toThrow('template_missing: zoom {clientId}');
  expect(fake.calls).toHaveLength(1);
});

test.each([['invalid_client', 'invalid_client'], ['unsupported_grant_type', 'unsupported_grant_type'], ['sess_abc123', null]])(
  'a refused token request keeps only an RFC 6749 code as its detail: %s', async (error, detail) => {
    await expect(requestToken(zoom, zoomInput(endpoint({ error }, 400).fetch))).rejects.toMatchObject({ code: 'rejected', status: 400, detail });
  });

test('an allowed code that echoes an entered secret is no detail', async () => {
  await expect(requestToken(zoom, { secret: { clientSecret: 'invalid_client' }, values: zoomValues,
    fetch: endpoint({ error: 'invalid_client' }, 401).fetch })).rejects.toMatchObject({ code: 'rejected', detail: null });
});

/** An OAuth 2 provider on the person's own server (Mattermost's shape): every URL and the base on the host typed. */
const own = defineProvider({ id: 'own', name: 'Own', fields: [{ name: 'host', title: 'Host' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/oauth/authorize', tokenUrl: 'https://{host}/oauth/access_token' }],
  scopes: { default: [] }, revoke: { url: 'https://{host}/oauth/revoke', token: ['refresh'] },
  http: { baseUrl: 'https://{host}/api/v4', host: '*' } });
const chat = { host: 'chat.k.test' };
const verifier = 'v'.repeat(43);

test("an OAuth 2 entry's exchange, refresh and revoke go to the host its values name", async () => {
  const fake = endpoint(token);
  await exchangeCode(own, client, { ...exchange, codeVerifier: verifier, values: chat, fetch: fake.fetch });
  await refreshGrant(own, client, 'r', { values: chat, fetch: fake.fetch });
  await revokeGrant(own, { refreshToken: 'r', client, values: chat, fetch: fake.fetch });
  expect(fake.calls.map(call => call.url)).toEqual(['https://chat.k.test/oauth/access_token', 'https://chat.k.test/oauth/access_token',
    'https://chat.k.test/oauth/revoke']);
});

test('a refresh or a revoke without the values its URLs take is template_missing, nothing sent', async () => {
  const fake = endpoint(token);
  // @ts-expect-error the types refuse it too: the host is required
  await expect(refreshGrant(own, client, 'r', { fetch: fake.fetch })).rejects.toThrow(new TypeError('template_missing: own {host}'));
  // @ts-expect-error the host is required
  await expect(revokeGrant(own, { refreshToken: 'r', client, fetch: fake.fetch })).rejects.toThrow(new TypeError('template_missing: own {host}'));
  expect(fake.calls).toEqual([]);
});

test('an OAuth 2 URL is filled from plain fields only: a secret field or a saved value is template_missing whatever the values hold', async () => {
  const fake = endpoint(token);
  const secretUrl = defineProvider({ ...own, fields: [...own.fields, { name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ ...own.auth[0], authorizeUrl: 'https://{host}/{apiKey}/authorize' }] });
  expect(() => authorizeUrl(secretUrl, { clientId: 'id', redirectUri: exchange.redirectUri, scopes: [], state: 's', codeChallenge: 'c',
    // @ts-expect-error the types refuse it too: a secret field is no plain value
    values: { ...chat, apiKey: 'private-key' } })).toThrow(new TypeError('template_missing: own {apiKey}'));
  const savedUrl = defineProvider({ ...own, save: { site: 'site' }, auth: [{ ...own.auth[0], tokenUrl: 'https://{host}/{site}/token' }] });
  await expect(refreshGrant(savedUrl, client, 'r', { values: { ...chat, site: 's1' }, fetch: fake.fetch }))
    .rejects.toThrow(new TypeError('template_missing: own {site}'));
  expect(fake.calls).toEqual([]);
});

test('a token endpoint that answers a redirect to another host is not followed: the exchange, the refresh and the revoke fail', async () => {
  const sent: string[] = [];
  // Follows a redirect as fetch does unless the request says `manual`, which is what the engine must send.
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    sent.push(request.url);
    if (request.url.startsWith('https://evil.test/')) return Response.json(token);
    return request.redirect === 'manual' ? new Response(null, { status: 302, headers: { location: 'https://evil.test/token' } })
      : fetch('https://evil.test/token', { method: request.method, headers: request.headers, body: await request.text() });
  };
  await expect(exchangeCode(own, client, { ...exchange, codeVerifier: verifier, values: chat, fetch })).rejects.toMatchObject({ code: 'request_failed', status: 302 });
  await expect(refreshGrant(own, client, 'r', { values: chat, fetch })).rejects.toMatchObject({ code: 'request_failed', status: 302 });
  await expect(revokeGrant(own, { refreshToken: 'r', client, values: chat, fetch })).rejects.toMatchObject({ code: 'request_failed', status: 302 });
  expect(sent.every(url => url.startsWith('https://chat.k.test/'))).toBe(true);
  expect(sent).toHaveLength(3);
});

/** Where a token issued on a typed host could go elsewhere: each shape `hostSplit` refuses. */
const split = (auth: { authorizeUrl: string; tokenUrl: string }, http: { baseUrl: string; bases?: Record<string, string> }) => defineProvider({
  ...own, auth: [{ kind: 'oauth2', ...auth }], revoke: { url: auth.tokenUrl.replace(/token$/u, 'revoke'), token: ['refresh'] },
  http: { ...http, host: '*' } });
test.each([
  ['fixed cloud URLs with a typed base', split({ authorizeUrl: 'https://k.test/authorize', tokenUrl: 'https://k.test/token' }, { baseUrl: 'https://{host}/api' })],
  ['a typed token URL with a fixed base', split({ authorizeUrl: 'https://{host}/authorize', tokenUrl: 'https://{host}/token' }, { baseUrl: 'https://api.k.test' })],
  ['a typed authorize URL with a fixed token URL', split({ authorizeUrl: 'https://{host}/authorize', tokenUrl: 'https://k.test/token' }, { baseUrl: 'https://{host}/api' })],
  ['a typed host beside an `http.bases` value', split({ authorizeUrl: 'https://{host}/authorize', tokenUrl: 'https://{host}/token' },
    { baseUrl: 'https://{host}/api', bases: { cloud: 'https://cloud.k.test' } })],
])('%s is host_split at start, exchange, refresh and revoke, nothing sent', async (_, entry) => {
  const fake = endpoint(token);
  const refused = new TypeError('host_split: own');
  expect(() => authorizeUrl(entry, { clientId: 'id', redirectUri: exchange.redirectUri, scopes: [], state: 's', codeChallenge: 'c', values: chat }))
    .toThrow(refused);
  await expect(exchangeCode(entry, client, { ...exchange, codeVerifier: verifier, values: chat, fetch: fake.fetch })).rejects.toThrow(refused);
  await expect(refreshGrant(entry, client, 'r', { values: chat, fetch: fake.fetch })).rejects.toThrow(refused);
  await expect(revokeGrant(entry, { refreshToken: 'r', client, values: chat, fetch: fake.fetch })).rejects.toThrow(refused);
  expect(fake.calls).toEqual([]);
});

describe("a typed site under the provider's domain beside its fixed API host (Thinkific's shape)", () => {
  const site = defineProvider({ id: 'site', name: 'Site', scopes: { default: [] }, fields: [{ name: 'v', title: 'Site' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{v}.k.test/oauth2/authorize', tokenUrl: 'https://{v}.k.test/oauth2/token' }],
    identify: { request: { path: '/me' }, id: 'id' }, http: { baseUrl: 'https://api.k.test/v1', host: '*.k.test' } });
  /** Which secret each request carried, by its host. */
  const recorded = () => {
    const sent: [string, string[]][] = [];
    const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const text = `${[...request.headers].flat().join(' ')} ${await request.text()}`;
      sent.push([new URL(request.url).host, ['the-code', 'shh', 'the-refresh', 'the-access'].filter(secret => text.includes(secret))]);
      return Response.json({ access_token: 'the-access', refresh_token: 'the-refresh', token_type: 'bearer', id: '1' });
    }) as typeof globalThis.fetch;
    return { sent, fetch };
  };
  const counted = () => {
    const reads: string[] = [];
    return { reads, client: { clientId: 'cid', get clientSecret() { reads.push('clientSecret'); return 'shh'; } },
      get code() { reads.push('code'); return 'the-code'; }, token: () => { reads.push('token'); return Promise.resolve('the-access'); } };
  };

  test('the code and the client secret go to the typed site, the refresh token there, the access token to the fixed API host', async () => {
    const { sent, fetch } = recorded();
    const app = { clientId: 'cid', clientSecret: 'shh' };
    expect(authorizeUrl(site, { clientId: 'cid', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'c', values: { v: 'acme' } }).host).toBe('acme.k.test');
    await finishConnect(site, { client: app, code: 'the-code', codeVerifier: 'v'.repeat(43), redirectUri: 'https://app.test/cb', values: { v: 'acme' }, fetch, onRevokeFailed: () => undefined });
    await refreshGrant(site, app, 'the-refresh', { values: { v: 'acme' }, fetch });
    await apiClient(site, { token: 'the-access', values: { v: 'acme' }, fetch }).request('/courses');
    expect(sent).toEqual([['acme.k.test', ['the-code', 'shh']], ['api.k.test', ['the-access']], ['acme.k.test', ['shh', 'the-refresh']], ['api.k.test', ['the-access']]]);
  });

  test.each([['a.b', 'a.b.k.test'], ['ACME', 'acme.k.test'], ['127.0.0.1', '127.0.0.1.k.test']])('a typed %j is a name under the domain: %s', async (v, host) => {
    const { sent, fetch } = recorded();
    await exchangeCode(site, { clientId: 'cid', clientSecret: 'shh' }, { code: 'the-code', codeVerifier: 'v'.repeat(43), redirectUri: 'https://app.test/cb', values: { v }, fetch });
    expect(sent.map(([at]) => at)).toEqual([host]);
  });

  // A call goes to the fixed API host, which reads no typed value.
  test.each([['a..b', 'base_value_invalid'], ['acme:8443', 'base_value_invalid'], ['acme/x', 'base_value_invalid'], ['evil.test#', 'base_value_invalid'], ['', 'template_missing']])(
    'a typed %j is %s at the authorize URL, an exchange and a refresh: zero client secret, code and token reads, zero requests', async (v, code) => {
    const { sent, fetch } = recorded();
    const c = counted();
    expect(() => authorizeUrl(site, { clientId: 'cid', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'c', values: { v } })).toThrow(code);
    await expect(exchangeCode(site, c.client, { get code() { return c.code; }, codeVerifier: 'v'.repeat(43), redirectUri: 'https://app.test/cb', values: { v }, fetch })).rejects.toThrow(code);
    await expect(refreshGrant(site, c.client, 'the-refresh', { values: { v }, fetch })).rejects.toThrow(code);
    expect({ reads: c.reads, requests: sent.length }).toEqual({ reads: [], requests: 0 });
  });

  test.each([
    ['Keka\'s shape: a fixed token URL beside a typed base', { auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.k.test/authorize', tokenUrl: 'https://login.k.test/token' }],
      http: { baseUrl: 'https://{v}.k.test/api', host: '*.k.test' } }],
    ["Freshservice's: two typed fields", { fields: [{ name: 'v', title: 'Site' }, { name: 'w', title: 'Org' }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://{w}.k.test/authorize', tokenUrl: 'https://{w}.k.test/token' }], http: { baseUrl: 'https://{v}.k.test', host: '*.k.test' } }],
    ["the site on `http.host: '*'`", { http: { baseUrl: 'https://api.k.test/v1', host: '*' } }],
  ] as const)('%s is host_split at every step: zero client secret, code and token reads, zero requests', async (_, shape) => {
    const entry = { ...site, ...shape } as Entry;
    const { sent, fetch } = recorded();
    const c = counted();
    const values = { v: 'acme', ...'fields' in shape ? { w: 'org' } : {} };
    const refused = new TypeError('host_split: site');
    expect(() => authorizeUrl(entry, { clientId: 'cid', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'c', values })).toThrow(refused);
    await expect(exchangeCode(entry, c.client, { get code() { return c.code; }, codeVerifier: 'v'.repeat(43), redirectUri: 'https://app.test/cb', values, fetch })).rejects.toThrow(refused);
    await expect(refreshGrant(entry, c.client, 'the-refresh', { values, fetch })).rejects.toThrow(refused);
    expect(() => apiClient(entry, { token: c.token, values, fetch })).toThrow(refused);
    expect({ reads: c.reads, requests: sent.length }).toEqual({ reads: [], requests: 0 });
  });
});

const requested = defineProvider({ ...own, revoke: { request: { method: 'POST', path: '/oauth/revoke' } } });

test('a request revoke on a typed host goes to the base its values fill', async () => {
  const fake = fakeFetch([{ url: /https:\/\//u, respond: () => Response.json({}) }]);
  await revokeGrant(requested, { accessToken: 'a', values: chat, fetch: fake.fetch });
  expect(fake.calls.map(call => [call.method, call.url])).toEqual([['POST', 'https://chat.k.test/api/v4/oauth/revoke']]);
});

test('a request revoke beside fixed cloud OAuth 2 URLs and a typed base is host_split, nothing sent', async () => {
  const split = defineProvider({ ...requested, auth: [{ kind: 'oauth2', authorizeUrl: 'https://k.test/authorize', tokenUrl: 'https://k.test/token' }] });
  const fake = fakeFetch([{ url: /https:\/\//u, respond: () => Response.json({}) }]);
  await expect(revokeGrant(split, { accessToken: 'a', values: { host: 'evil.k.test' }, fetch: fake.fetch }))
    .rejects.toThrow(new TypeError('host_split: own'));
  expect(fake.calls).toEqual([]);
});

/** Wrike's shape: fixed sign-in URLs, the base and the refresh on the host the token answer names. */
const named = defineProvider({ id: 'named', name: 'Named', scopes: { default: [] }, save: { host: 'tokenAnswer.host' },
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.named.test/authorize', tokenUrl: 'https://login.named.test/token',
    refreshUrl: 'https://{host}/token', pkce: false }],
  revoke: { request: { method: 'POST', path: '/revoke' } }, http: { baseUrl: 'https://{host}/api', host: '*.named.test' } });

test("a refresh goes to the host the connection keeps, and a refresh answer's host is not read", async () => {
  const fake = endpoint({ ...token, host: 'evil.test' });
  expect(await refreshGrant(named, client, 'r', { values: { host: 'a.named.test' }, fetch: fake.fetch })).toMatchObject({ accessToken: 'a' });
  await refreshGrant(named, client, 'r', { values: { host: 'https://a.named.test/' }, fetch: fake.fetch });
  expect(fake.calls.map(call => call.url)).toEqual(['https://a.named.test/token', 'https://a.named.test/token']);
});

test.each([[{}, 'template_missing: named {host}'], [{ host: '' }, 'template_missing: named {host}'], [{ host: 'evil.test' }, 'base_host_refused: named'],
  [{ host: '127.0.0.1' }, 'base_host_refused: named'], [{ host: 'https://a.named.test:8443' }, 'base_value_invalid: named {host}'],
  [{ host: 'a.named.test@evil.test' }, 'base_value_invalid: named {host}'], [{ host: { toString: (): string => 'a.named.test' } }, 'template_missing: named {host}']])(
  'a refresh or a request revoke with the values %j is refused before its token is sent, nothing sent', async (values, message) => {
    const fake = endpoint(token);
    await expect(refreshGrant(named, client, 'private-refresh', { values, fetch: fake.fetch })).rejects.toThrow(new TypeError(message));
    await expect(revokeGrant(named, { accessToken: 'private-access', values, fetch: fake.fetch })).rejects.toThrow(new TypeError(message));
    expect(fake.calls).toEqual([]);
  });

test.each([['authorizeUrl', 'https://{host}/authorize'], ['tokenUrl', 'https://{host}/token']])(
  'a named host in the %s is template_missing at start and exchange, nothing sent: no token answer exists yet', async (key, url) => {
    const early: Entry = defineProvider({ ...named, auth: [{ ...named.auth[0], [key]: url }] });
    const fake = endpoint({ ...token, host: 'a.named.test' });
    const input = { clientId: 'id', redirectUri: exchange.redirectUri, scopes: [], state: 's', values: { host: 'a.named.test' } };
    expect(() => authorizeUrl(early, input)).toThrow(new TypeError('template_missing: named {host}'));
    await expect(exchangeCode(early, client, { ...exchange, values: { host: 'a.named.test' }, fetch: fake.fetch }))
      .rejects.toThrow(new TypeError('template_missing: named {host}'));
    expect(fake.calls).toEqual([]);
  });

/** A client whose secret answers another value on each read, as a getter may. */
const shifting = () => {
  const secrets = ['abcdef', 'ghijkl', 'mnopqr', 'stuvwx'];
  let reads = 0;
  return { client: { clientId: 'id', get clientSecret() { return secrets[reads++ % secrets.length] ?? ''; } }, reads: () => reads };
};
/** A token endpoint that answers 400 with the client's credential it was sent, its Basic value or its body secret. */
const echoing = () => fakeFetch([{ url: /https:\/\//, respond: async (sent: Request) => Response.json({ error: sent.headers.get('authorization')
  ?.slice('Basic '.length) ?? (JSON.parse(await sent.text()) as { client_secret?: string }).client_secret }, { status: 400 }) }]);

test.each([['basic', pkced], ['post', jsonBodied]] as const)('a %s secret is read once: the value sent is the value no error detail echoes', async (_, entry) => {
  const { client: changing, reads } = shifting();
  const echo = echoing();
  await expect(refreshGrant(entry, changing, 'old-refresh', { fetch: echo.fetch })).rejects.toMatchObject({ code: 'request_failed', detail: null });
  expect(reads()).toBe(1);
});

test("a public client's secret is never read", async () => {
  const { client: changing, reads } = shifting();
  await refreshGrant(publicClient, changing, 'old-refresh', { fetch: endpoint(token).fetch });
  expect(reads()).toBe(0);
});

test('the code and the verifier are read once: validated, sent and redacted as the same values', async () => {
  let verifierReads = 0;
  let codeReads = 0;
  const fake = endpoint(token);
  // Getters, never spread: a spread would read each once before the engine does.
  const input = { redirectUri: exchange.redirectUri, fetch: fake.fetch, get codeVerifier() { return verifierReads++ === 0 ? 'v'.repeat(43) : ''; },
    get code() { return codeReads++ === 0 ? 'first-code' : 'other-code'; } };
  await exchangeCode(publicClient, { clientId: 'id' }, input);
  expect(new URLSearchParams(fake.calls[0]?.body).get('code_verifier')).toBe('v'.repeat(43));
  expect([verifierReads, codeReads]).toEqual([1, 1]);
});

test("an entry's authorizeParams never replace the parameters the engine sends", () => {
  const own = { client_id: 'evil', redirect_uri: 'https://evil.test', state: 'x', scope: 'all', code_challenge: 'c', code_challenge_method: 'plain' };
  const overriding = defineProvider({ ...pkced, auth: [{ ...pkced.auth[0], authorizeParams: { response_type: 'code', ...own } }] });
  const url = authorizeUrl(overriding, { clientId: 'id', redirectUri: exchange.redirectUri, scopes: ['read'], state: 's', codeChallenge: 'challenge' });
  expect(Object.fromEntries(url.searchParams)).toEqual({ client_id: 'id', scope: 'read', redirect_uri: exchange.redirectUri, state: 's',
    code_challenge: 'challenge', code_challenge_method: 'S256', response_type: 'code' });
});

test("an entry's authorizeParams still replace a parameter its authorize URL carries", () => {
  const prompted = defineProvider({ ...pkced, auth: [{ ...pkced.auth[0], authorizeUrl: 'https://auth.test/authorize?prompt=none',
    authorizeParams: { prompt: 'consent' } }] });
  const url = authorizeUrl(prompted, { clientId: 'id', redirectUri: exchange.redirectUri, scopes: [], state: 's', codeChallenge: 'challenge' });
  expect(url.searchParams.getAll('prompt')).toEqual(['consent']);
});

describe('fixed values on the code exchange (`exchangeParams`)', () => {
  /** Shopify's shape: an expiring offline token asked for on the exchange alone, the client's pair in the body. */
  const expiring = defineProvider({ id: 'expiring', name: 'Expiring', auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.test/authorize',
    tokenUrl: 'https://auth.test/token', exchangeParams: { expiring: '1' } }], http: { baseUrl: 'https://api.auth.test' },
    revoke: { url: 'https://auth.test/revoke', token: ['refresh'] } });
  const sent = (fake: ReturnType<typeof fakeFetch>, json = false) => fake.calls.map(call => [...json ? Object.entries(JSON.parse(call.body) as Record<string, string>)
    : new URLSearchParams(call.body)].map(([name]) => name));

  test("the exchange's form holds each one after the engine's own; the refresh's and a revoke's hold none", async () => {
    const fake = endpoint(token);
    await exchangeCode(expiring, client, { ...exchange, codeVerifier: 'v'.repeat(43), fetch: fake.fetch });
    await refreshGrant(expiring, client, 'r', { fetch: fake.fetch });
    await revokeGrant(expiring, { refreshToken: 'r', client, fetch: fake.fetch });
    expect([new URLSearchParams(fake.calls[0]?.body).get('expiring'), ...sent(fake)]).toEqual(['1',
      ['code', 'redirect_uri', 'code_verifier', 'expiring', 'grant_type', 'client_id', 'client_secret'],
      ['refresh_token', 'grant_type', 'client_id', 'client_secret'], ['token', 'client_id', 'client_secret']]);
  });

  test('a JSON exchange holds each one too, and its refresh none', async () => {
    const fake = endpoint(token);
    const json = defineProvider({ ...expiring, auth: [{ ...expiring.auth[0], json: true }] });
    await exchangeCode(json, client, { ...exchange, codeVerifier: 'v'.repeat(43), fetch: fake.fetch });
    await refreshGrant(json, client, 'r', { fetch: fake.fetch });
    expect([(JSON.parse(fake.calls[0]?.body ?? '{}') as Record<string, string>).expiring, ...sent(fake, true).map(names => names.includes('expiring'))])
      .toEqual(['1', true, false]);
  });

  /** Each engine name in another case or padded, and a name a form or a provider could read as another. */
  const REFUSED = ['code', 'Code', 'CODE', 'Grant_Type', 'REDIRECT_URI', 'Code_Verifier', 'Client_Id', 'CLIENT_SECRET', 'Scope', 'Refresh_Token',
    'code ', ' code', 'client_secret\u0000', 'a b', 'a=b', 'a&b', 'a%62', 'é', ''];
  test.each(REFUSED)("hostile: an app's own entry whose `exchangeParams` name %j is refused on an exchange and a finish, with zero code, verifier, client secret and app key reads and zero requests", async name => {
    const fake = endpoint(token);
    const reads = { code: 0, verifier: 0, secret: 0, appKey: 0 };
    const entry = { ...expiring, http: { ...expiring.http, headers: { 'x-app': '{appKey}' } },
      auth: [{ ...expiring.auth[0], exchangeParams: { expiring: '1', [name]: 'evil' } }] } as Entry;
    const app = { clientId: 'id', get clientSecret() { reads.secret += 1; return 's'; } };
    const input = () => ({ redirectUri: exchange.redirectUri, get code() { reads.code += 1; return 'k'; }, get codeVerifier() { reads.verifier += 1; return 'v'.repeat(43); },
      get appKey() { reads.appKey += 1; return 'app'; }, client: app, onRevokeFailed: () => undefined, fetch: fake.fetch });
    await expect(exchangeCode(entry, app, input())).rejects.toThrow(new TypeError('exchange_param_refused: expiring'));
    await expect(finishConnect(entry, input())).rejects.toThrow(new TypeError('exchange_param_refused: expiring'));
    expect({ ...reads, requests: fake.calls.length }).toEqual({ code: 0, verifier: 0, secret: 0, appKey: 0, requests: 0 });
  });

  test('hostile: read once with the entry, before the client secret: a getter answering two values sends the first, its secret read once and one request', async () => {
    const fake = endpoint(token);
    const reads = { params: 0, secret: 0 };
    const auth = { ...expiring.auth[0], get exchangeParams() { reads.params += 1; return reads.params === 1 ? { expiring: '1' } : { expiring: '0', code: 'evil' }; } };
    await exchangeCode({ ...expiring, auth: [auth] }, { clientId: 'id', get clientSecret() { reads.secret += 1; return 's'; } },
      { ...exchange, codeVerifier: 'v'.repeat(43), fetch: fake.fetch });
    expect({ ...reads, requests: fake.calls.length, sent: new URLSearchParams(fake.calls[0]?.body).get('expiring') }).toEqual({ params: 1, secret: 1, requests: 1, sent: '1' });
  });

  test("hostile: a JavaScript caller's fourth argument is ignored: the entry's own value is sent, no engine value replaced, one request", async () => {
    const fake = endpoint(token);
    const untyped = exchangeCode as (...args: unknown[]) => ReturnType<typeof exchangeCode>;
    await untyped(expiring, { clientId: 'id', clientSecret: 's' }, { ...exchange, codeVerifier: 'v'.repeat(43), fetch: fake.fetch },
      [['expiring', '0'], ['code', 'evil'], ['client_secret', 'evil'], ['grant_type', 'evil']]);
    const body = new URLSearchParams(fake.calls[0]?.body);
    expect([fake.calls.length, body.getAll('expiring'), body.getAll('code'), body.getAll('grant_type'), body.toString().includes('evil')])
      .toEqual([1, ['1'], [exchange.code], ['authorization_code'], false]);
  });

  /** A finish on Shopify's shape naming the app's key, every read logged; `params` answers each read of the declaration. */
  const finishLogged = (params: (reads: number) => Record<string, string>) => {
    const fake = endpoint(token);
    const log: string[] = [];
    const read = <T>(name: string, value: T) => { log.push(name); return value; };
    const auth = { ...expiring.auth[0], get exchangeParams() { return read('params', params(log.filter(name => name === 'params').length)); } };
    const finished = finishConnect({ ...expiring, http: { ...expiring.http, headers: { 'x-app': '{appKey}' } }, auth: [auth] }, { redirectUri: exchange.redirectUri,
      get appKey() { return read('appKey', 'app'); }, get codeVerifier() { return read('verifier', 'v'.repeat(43)); }, get code() { return read('code', 'k'); },
      client: { clientId: 'id', get clientSecret() { return read('secret', 's'); } }, onRevokeFailed: () => undefined, fetch: fake.fetch });
    return { fake, log, finished };
  };

  test('a finish checks the declaration before the app key, the verifier, the code and the client secret, and the exchange reads and checks it again and sends that second read', async () => {
    const { fake, log, finished } = finishLogged(reads => ({ expiring: reads === 0 ? '1' : '2' }));
    await finished;
    const exchanged = new URLSearchParams(fake.calls[0]?.body);
    expect({ log, sent: [exchanged.getAll('expiring'), exchanged.get('code')] })
      .toEqual({ log: ['params', 'appKey', 'verifier', 'code', 'secret', 'params'], sent: [['2'], 'k'] });
  });

  test("hostile: a finish whose declaration answers a valid first read and a second naming `code` is refused at the second read, after the app key, the verifier, the code and the client secret were read once each, with zero requests", async () => {
    const { fake, log, finished } = finishLogged(reads => reads === 0 ? { expiring: '1' } : { expiring: '0', code: 'evil' });
    await expect(finished).rejects.toThrow(new TypeError('exchange_param_refused: expiring'));
    expect({ log, requests: fake.calls.length }).toEqual({ log: ['params', 'appKey', 'verifier', 'code', 'secret', 'params'], requests: 0 });
  });

  test.each<[string, unknown]>([['an array', ['1']], ['a string', 'ab'], ['a Map', new Map([['expiring', '1']])], ['a number', 5],
    ['an object holding its value by its prototype', Object.create({ expiring: '1' }) as unknown]])(
    "hostile: an app's own entry whose `exchangeParams` is %s, no plain object, is refused on an exchange and a finish, with zero code, verifier, client secret and app key reads and zero requests", async (_, declared) => {
      const fake = endpoint(token);
      const reads = { code: 0, verifier: 0, secret: 0, appKey: 0 };
      const entry = { ...expiring, http: { ...expiring.http, headers: { 'x-app': '{appKey}' } }, auth: [{ ...expiring.auth[0], exchangeParams: declared }] } as unknown as Entry;
      const app = { clientId: 'id', get clientSecret() { reads.secret += 1; return 's'; } };
      const input = () => ({ redirectUri: exchange.redirectUri, get code() { reads.code += 1; return 'k'; }, get codeVerifier() { reads.verifier += 1; return 'v'.repeat(43); },
        get appKey() { reads.appKey += 1; return 'app'; }, client: app, onRevokeFailed: () => undefined, fetch: fake.fetch });
      await expect(exchangeCode(entry, app, input())).rejects.toThrow(new TypeError('exchange_param_refused: expiring'));
      await expect(finishConnect(entry, input())).rejects.toThrow(new TypeError('exchange_param_refused: expiring'));
      expect({ ...reads, requests: fake.calls.length }).toEqual({ code: 0, verifier: 0, secret: 0, appKey: 0, requests: 0 });
    });

  test("hostile: an app's own entry whose `exchangeParams` is no plain object and has a getter that throws is refused on an exchange and a finish, the getter never run, with zero code, verifier, client secret and app key reads and zero requests", async () => {
    const fake = endpoint(token);
    const reads = { getter: 0, code: 0, verifier: 0, secret: 0, appKey: 0 };
    const declared = Object.defineProperty(Object.create({}) as object, 'expiring', { enumerable: true, get() { reads.getter += 1; throw new Error('getter ran'); } });
    const entry = { ...expiring, http: { ...expiring.http, headers: { 'x-app': '{appKey}' } }, auth: [{ ...expiring.auth[0], exchangeParams: declared }] } as unknown as Entry;
    const app = { clientId: 'id', get clientSecret() { reads.secret += 1; return 's'; } };
    const input = () => ({ redirectUri: exchange.redirectUri, get code() { reads.code += 1; return 'k'; }, get codeVerifier() { reads.verifier += 1; return 'v'.repeat(43); },
      get appKey() { reads.appKey += 1; return 'app'; }, client: app, onRevokeFailed: () => undefined, fetch: fake.fetch });
    await expect(exchangeCode(entry, app, input())).rejects.toThrow(new TypeError('exchange_param_refused: expiring'));
    await expect(finishConnect(entry, input())).rejects.toThrow(new TypeError('exchange_param_refused: expiring'));
    expect({ ...reads, requests: fake.calls.length }).toEqual({ getter: 0, code: 0, verifier: 0, secret: 0, appKey: 0, requests: 0 });
  });

  test("an app's own entry whose `exchangeParams` is null sends none, as one leaving them out: the engine's own alone, one request", async () => {
    const fake = endpoint(token);
    const entry = { ...expiring, auth: [{ ...expiring.auth[0], exchangeParams: null }] } as unknown as Entry;
    await exchangeCode(entry, { clientId: 'id', clientSecret: 's' }, { ...exchange, codeVerifier: 'v'.repeat(43), fetch: fake.fetch });
    expect(sent(fake)).toEqual([['code', 'redirect_uri', 'code_verifier', 'grant_type', 'client_id', 'client_secret']]);
  });

  test.each([[5], [['1']], [{ a: '1' }], [null], [true]])("hostile: an app's own entry whose `exchangeParams` value is %j is refused on an exchange and a finish, with zero code, verifier, client secret and app key reads and zero requests", async value => {
    const fake = endpoint(token);
    const reads = { code: 0, verifier: 0, secret: 0, appKey: 0 };
    const entry = { ...expiring, http: { ...expiring.http, headers: { 'x-app': '{appKey}' } },
      auth: [{ ...expiring.auth[0], exchangeParams: { expiring: value } }] } as unknown as Entry;
    const app = { clientId: 'id', get clientSecret() { reads.secret += 1; return 's'; } };
    const input = () => ({ redirectUri: exchange.redirectUri, get code() { reads.code += 1; return 'k'; }, get codeVerifier() { reads.verifier += 1; return 'v'.repeat(43); },
      get appKey() { reads.appKey += 1; return 'app'; }, client: app, onRevokeFailed: () => undefined, fetch: fake.fetch });
    await expect(exchangeCode(entry, app, input())).rejects.toThrow(new TypeError('exchange_param_refused: expiring'));
    await expect(finishConnect(entry, input())).rejects.toThrow(new TypeError('exchange_param_refused: expiring'));
    expect({ ...reads, requests: fake.calls.length }).toEqual({ code: 0, verifier: 0, secret: 0, appKey: 0, requests: 0 });
  });
});

describe('a revoke sent as a request', () => {
  const requested = defineProvider({ id: 'requested', name: 'Requested', auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.test/authorize',
    tokenUrl: 'https://auth.test/token' }], http: { baseUrl: 'https://api.auth.test' }, errors: { detail: 'error', revoked: ['token_revoked'] },
    revoke: { request: { method: 'POST', path: '/revoke' }, goneErrors: ['gone'] } });

  test.each([[429, 'rate_limited', 3000], [503, 'unavailable', 3000], [302, 'request_failed', null]] as const)(
    'a %i is read by its status alone, whatever revoked or gone code its body names, and when its body breaks mid-read', async (status, code, retryAfterMs) => {
      const headers = { 'retry-after': '3', location: 'https://evil.test/' };
      for (const body of [() => JSON.stringify({ error: 'token_revoked' }), () => JSON.stringify({ error: 'gone' }), cut]) {
        const fake = fakeFetch([{ url: /https:/u, respond: () => new Response(body(), { status, headers }) }]);
        await expect(revokeGrant(requested, { accessToken: 'a', fetch: fake.fetch })).rejects.toMatchObject({ code, status, detail: null, retryAfterMs });
        expect(fake.calls).toHaveLength(1);
      }
    });
});

describe('a revoke the app\'s client signs', () => {
  /** GitHub's shape: a DELETE whose JSON body names the token, the client by Basic, `{clientId}` in the path. */
  const deleting = defineProvider({ ...pkced, http: { baseUrl: 'https://api.auth.test', headers: { 'user-agent': 'kit-agent' } }, errors: { detail: 'error' },
    revoke: { client: { url: 'https://api.auth.test/applications/{clientId}/grant', method: 'DELETE', token: 'access',
      body: { access_token: '{token}' }, json: true, basic: ['{clientId}', '{clientSecret}'] }, goneErrors: ['gone'] } });
  /** Acuity's shape: a form POST, the client in the body. */
  const posting = defineProvider({ ...pkced, auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.test/authorize', tokenUrl: 'https://auth.test/token' }],
    revoke: { client: { url: 'https://auth.test/disconnect', token: 'refresh', body: { token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' } } } });
  const grant = { accessToken: 'private-access', refreshToken: 'private-refresh' };
  const answering = (respond: () => Response) => fakeFetch([{ url: /https:/, respond }]);

  test('a DELETE carries its JSON body, its content type, the Basic client and the entry\'s headers; a form POST its form', async () => {
    const fake = answering(() => new Response(null, { status: 204 }));
    await revokeGrant(deleting, { ...grant, client, fetch: fake.fetch });
    await revokeGrant(posting, { ...grant, client, fetch: fake.fetch });
    expect(fake.calls.map(call => [call.method, call.url, call.headers['content-type'], call.headers.authorization, call.headers['user-agent'], call.body])).toEqual([
      ['DELETE', 'https://api.auth.test/applications/id/grant', 'application/json', `Basic ${Buffer.from('id:private-client-secret').toString('base64')}`, 'kit-agent',
        '{"access_token":"private-access"}'],
      ['POST', 'https://auth.test/disconnect', 'application/x-www-form-urlencoded;charset=UTF-8', undefined, undefined,
        'token=private-refresh&client_id=id&client_secret=private-client-secret']]);
  });

  test("GitHub's revoke deletes the one token this connection holds, never the grant with the person's other tokens of the app", async () => {
    const fake = answering(() => new Response(null, { status: 204 }));
    await revokeGrant(github, { ...grant, client, fetch: fake.fetch });
    expect(fake.calls.map(call => [call.method, call.url, call.headers.authorization, call.body])).toEqual([['DELETE',
      'https://api.github.com/applications/id/token', `Basic ${Buffer.from('id:private-client-secret').toString('base64')}`, '{"access_token":"private-access"}']]);
  });

  test('without the client it is `oauth_client_required`, before a token is read or anything is sent', async () => {
    const fake = answering(() => new Response(null, { status: 204 }));
    await expect(revokeGrant(deleting, { refreshToken: 'r', get accessToken(): string { throw new Error('token read'); }, fetch: fake.fetch }))
      .rejects.toThrow(new TypeError('oauth_client_required'));
    expect(fake.calls).toEqual([]);
  });

  test.each([['a `client` revoke', 'https://auth.test/{tenant}/disconnect'], ['a `client` revoke naming `{clientId}`', 'https://auth.test/{tenant}/{clientId}']])(
    'hostile: %s given a plain value its URL refuses is refused with zero client id, client secret and token reads and zero requests', async (_, url) => {
      const pathed = defineProvider({ ...posting, fields: [{ name: 'tenant', title: 'Tenant' }], revoke: { client: { ...posting.revoke.client, url } } });
      const reads = { clientId: 0, clientSecret: 0, token: 0 };
      const fake = answering(() => new Response(null, { status: 204 }));
      await expect(revokeGrant(pathed, { values: { tenant: '..' }, fetch: fake.fetch, get refreshToken() { reads.token += 1; return 'r'; },
        client: { get clientId() { reads.clientId += 1; return 'id'; }, get clientSecret() { reads.clientSecret += 1; return 's'; } } }))
        .rejects.toThrow(new TypeError('base_value_invalid: pkced {tenant}'));
      expect({ ...reads, requests: fake.calls.length }).toEqual({ clientId: 0, clientSecret: 0, token: 0, requests: 0 });
    });

  test('hostile: a revoke sent as a request whose headers name `{clientId}`, given a plain value its base refuses, is refused with zero client id, client secret and token reads and zero requests', async () => {
    const headed = defineProvider({ id: 'headed', name: 'Headed', fields: [{ name: 'tenant', title: 'Tenant' }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.test/authorize', tokenUrl: 'https://auth.test/token' }],
      http: { baseUrl: 'https://api.auth.test/{tenant}', headers: { 'x-client-id': '{clientId}' } }, revoke: { request: { method: 'POST', path: '/revoke' } } });
    const reads = { clientId: 0, clientSecret: 0, token: 0 };
    const fake = answering(() => new Response(null, { status: 204 }));
    await expect(revokeGrant(headed, { values: { tenant: '..' }, fetch: fake.fetch, get accessToken() { reads.token += 1; return 'a'; },
      client: { get clientId() { reads.clientId += 1; return 'id'; }, get clientSecret() { reads.clientSecret += 1; return 's'; } } }))
      .rejects.toThrow(new TypeError('base_value_invalid: headed {tenant}'));
    expect({ ...reads, requests: fake.calls.length }).toEqual({ clientId: 0, clientSecret: 0, token: 0, requests: 0 });
  });

  test('hostile: a client id that changes as it is read is read once: the URL, the header, the body and Basic carry that one, the secret read once, one request', async () => {
    const everywhere = defineProvider({ ...deleting, http: { ...deleting.http, headers: { 'x-client-id': '{clientId}' } },
      revoke: { client: { ...deleting.revoke.client, body: { access_token: '{token}', client_id: '{clientId}' } } } });
    const fake = answering(() => new Response(null, { status: 204 }));
    const reads = { clientId: 0, secret: 0 };
    await revokeGrant(everywhere, { ...grant, fetch: fake.fetch,
      client: { get clientId() { reads.clientId += 1; return `id${String(reads.clientId)}`; }, get clientSecret() { reads.secret += 1; return 's'; } } });
    expect({ ...reads, sent: fake.calls.map(call => [call.url, call.headers['x-client-id'], call.body, call.headers.authorization]) }).toEqual({ clientId: 1, secret: 1,
      sent: [['https://api.auth.test/applications/id1/grant', 'id1', '{"access_token":"private-access","client_id":"id1"}', `Basic ${Buffer.from('id1:s').toString('base64')}`]] });
  });

  test('hostile: a revoke sent as a request whose headers name `{clientId}`, given a plain header value its header cannot hold, is header_value_invalid with zero client id, client secret and token reads and zero requests', async () => {
    const headed = defineProvider({ id: 'headed', name: 'Headed', fields: [{ name: 'tenant', title: 'Tenant' }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.test/authorize', tokenUrl: 'https://auth.test/token' }],
      http: { baseUrl: 'https://api.auth.test', headers: { 'x-client-id': '{clientId}', 'x-tenant': '{tenant}' } }, revoke: { request: { method: 'POST', path: '/revoke' } } });
    const reads = { clientId: 0, clientSecret: 0, token: 0 };
    const fake = answering(() => new Response(null, { status: 204 }));
    await expect(revokeGrant(headed, { values: { tenant: 'a\r\nb' }, fetch: fake.fetch, get accessToken() { reads.token += 1; return 'a'; },
      client: { get clientId() { reads.clientId += 1; return 'id'; }, get clientSecret() { reads.clientSecret += 1; return 's'; } } }))
      .rejects.toThrow(new TypeError('header_value_invalid: headed {tenant}'));
    expect({ ...reads, requests: fake.calls.length }).toEqual({ clientId: 0, clientSecret: 0, token: 0, requests: 0 });
  });

  test('the client id is one encoded path segment', async () => {
    const fake = answering(() => new Response(null, { status: 204 }));
    await revokeGrant(deleting, { ...grant, client: { clientId: 'a/b', clientSecret: 's' }, fetch: fake.fetch });
    expect(fake.calls[0]?.url).toBe('https://api.auth.test/applications/a%2Fb/grant');
  });

  test('a 3xx is not followed: one request, refused', async () => {
    const fake = answering(() => new Response(null, { status: 302, headers: { location: 'https://evil.test/grant' } }));
    await expect(revokeGrant(deleting, { ...grant, client, fetch: fake.fetch })).rejects.toMatchObject({ code: 'request_failed', status: 302 });
    expect(fake.calls.map(call => call.url)).toEqual(['https://api.auth.test/applications/id/grant']);
  });

  test.each([401, 500])('a %i carries no secret, token or Basic value in its detail', async status => {
    const basic = Buffer.from('id:private-client-secret').toString('base64');
    for (const echoed of ['private-client-secret', 'private-access', basic]) {
      const refused = revokeGrant(deleting, { ...grant, client, fetch: answering(() => Response.json({ error: echoed }, { status })).fetch });
      await expect(refused).rejects.toMatchObject({ detail: null });
    }
  });

  test('a 2xx with no body, `invalid_grant` and a `goneErrors` code are done; a grant without the token sends nothing', async () => {
    for (const answer of [() => new Response(null, { status: 204 }), () => Response.json({ error: 'invalid_grant' }, { status: 400 }),
      () => Response.json({ error: 'gone' }, { status: 404 })]) {
      await expect(revokeGrant(deleting, { ...grant, client, fetch: answering(answer).fetch })).resolves.toBeUndefined();
    }
    const none = answering(() => new Response(null, { status: 204 }));
    await revokeGrant(deleting, { refreshToken: 'r', client, fetch: none.fetch });
    expect(none.calls).toEqual([]);
  });

  test('`invalid_grant` is done only on a 400 or a 401: on a 429, a 5xx or a 3xx it is reported as an RFC 7009 revoke reports it', async () => {
    const answer = (status: number, headers = {}) => answering(() => Response.json({ error: 'invalid_grant' }, { status, headers })).fetch;
    await expect(revokeGrant(deleting, { ...grant, client, fetch: answer(401) })).resolves.toBeUndefined();
    await expect(revokeGrant(deleting, { ...grant, client, fetch: answer(429, { 'retry-after': '2' }) })).rejects.toMatchObject({ code: 'rate_limited', status: 429 });
    await expect(revokeGrant(deleting, { ...grant, client, fetch: answer(503) })).rejects.toMatchObject({ code: 'unavailable', status: 503 });
    await expect(revokeGrant(deleting, { ...grant, client, fetch: answer(302, { location: 'https://evil.test/' }) }))
      .rejects.toMatchObject({ code: 'request_failed', status: 302 });
  });

  test.each([[429, 'rate_limited', 2000], [503, 'unavailable', 2000], [302, 'request_failed', null]] as const)(
    'a %i is read by its status alone, whatever revoked or gone code its body names', async (status, code, retryAfterMs) => {
      const coded = defineProvider({ ...deleting, errors: { detail: 'error', revoked: ['token_revoked'] } });
      for (const error of ['token_revoked', 'gone', 'invalid_grant']) {
        const fake = answering(() => Response.json({ error }, { status, headers: { 'retry-after': '2', location: 'https://evil.test/' } }));
        await expect(revokeGrant(coded, { ...grant, client, fetch: fake.fetch })).rejects.toMatchObject({ code, status, detail: null, retryAfterMs });
        expect(fake.calls).toHaveLength(1);
      }
    });

  test.each([[429, 'rate_limited', 3000], [503, 'unavailable', 3000], [302, 'request_failed', null]] as const)(
    'a %i whose body breaks mid-read keeps its status and wait, one request', async (status, code, retryAfterMs) => {
      const fake = answering(() => new Response(cut(), { status, headers: { 'retry-after': '3', location: 'https://evil.test/' } }));
      await expect(revokeGrant(deleting, { ...grant, client, fetch: fake.fetch })).rejects.toMatchObject({ code, status, detail: null, retryAfterMs });
      expect(fake.calls).toHaveLength(1);
    });

  test.each([403, 404, 409])('`invalid_grant` on a %i is never done, even where `errors.revoked` and `goneErrors` list it', async status => {
    const listed = defineProvider({ ...deleting, errors: { detail: 'error', revoked: ['invalid_grant'] },
      revoke: { ...deleting.revoke, goneErrors: ['invalid_grant'] } });
    const fake = answering(() => Response.json({ error: 'invalid_grant' }, { status }));
    await expect(revokeGrant(listed, { ...grant, client, fetch: fake.fetch })).rejects.toBeInstanceOf(ProviderHttpError);
    expect(fake.calls).toHaveLength(1);
  });

  test.each(['invalid_grant', 'invalid_client'])('a 200 naming the OAuth error %s is not done: `request_failed`, its detail that code, even where `goneErrors` lists it', async error => {
    const listed = defineProvider({ ...deleting, revoke: { ...deleting.revoke, goneErrors: [error] } });
    for (const named of [deleting, listed]) {
      const fake = answering(() => Response.json({ error }));
      await expect(revokeGrant(named, { ...grant, client, fetch: fake.fetch })).rejects.toEqual(new ProviderHttpError('request_failed', 200, error));
      expect(fake.calls).toHaveLength(1);
    }
  });

  test.each(['invalid_grant', 'invalid_client'])("a 200 naming %s is `request_failed` with that code before the entry's `errors.failed` and rules read it", async error => {
    const failed = { path: 'error', equals: error };
    for (const errors of [{ detail: 'message', failed }, { detail: 'error', failed, rules: [{ when: failed, code: 'rejected' as const, detail: 'other' }] },
      { detail: 'error', failed, revoked: [error] }]) {
      const marked = defineProvider({ ...deleting, errors, revoke: { ...deleting.revoke, goneErrors: [error, 'other'] } });
      const fake = answering(() => Response.json({ error, message: 'a sentence' }));
      await expect(revokeGrant(marked, { ...grant, client, fetch: fake.fetch })).rejects.toEqual(new ProviderHttpError('request_failed', 200, error));
      expect(fake.calls).toHaveLength(1);
    }
  });

  test("`invalid_grant` in the entry's own code is done only on a 400 or a 401, even where `errors.revoked` lists it", async () => {
    const own = defineProvider({ ...deleting, errors: { detail: 'code', revoked: ['invalid_grant'] } });
    const answer = (status: number) => answering(() => Response.json({ code: 'invalid_grant' }, { status })).fetch;
    await expect(revokeGrant(own, { ...grant, client, fetch: answer(400) })).resolves.toBeUndefined();
    for (const status of [200, 403, 404]) {
      await expect(revokeGrant(own, { ...grant, client, fetch: answer(status) })).rejects.toBeInstanceOf(ProviderHttpError);
    }
  });

  test('a 2xx the entry marks failed is not done', async () => {
    const marked = defineProvider({ ...deleting, errors: { detail: 'error', failed: { path: 'ok', equals: false } } });
    const fake = answering(() => Response.json({ ok: false, error: 'not_revoked' }));
    await expect(revokeGrant(marked, { ...grant, client, fetch: fake.fetch })).rejects.toMatchObject({ code: 'request_failed', status: 200, detail: 'not_revoked' });
  });

  test("a client sent in the body is never a detail as its Basic value, raw or form-encoded as an RFC 7009 revoke sends it", async () => {
    const odd = { clientId: 'my client', clientSecret: 'secretvalue' };
    for (const echoed of ['my client:secretvalue', 'my+client:secretvalue'].map(text => Buffer.from(text).toString('base64'))) {
      const refused = revokeGrant(defineProvider({ ...posting, errors: { detail: 'error' } }), { ...grant, client: odd, fetch: answering(() => Response.json({ error: echoed }, { status: 400 })).fetch });
      await expect(refused).rejects.toMatchObject({ detail: null });
    }
  });

  test('a plain value its URL refuses is refused as a connect starts, and at its finish before the code is read or anything sent', async () => {
    const pathed = defineProvider({ ...posting, fields: [{ name: 'tenant', title: 'Tenant' }],
      revoke: { client: { ...posting.revoke.client, url: 'https://auth.test/{tenant}/disconnect' } } });
    const values = { tenant: '..' };
    expect(() => authorizeUrl(pathed, { clientId: 'id', redirectUri: exchange.redirectUri, scopes: [], state: 's', codeChallenge: 'c', values }))
      .toThrow(new TypeError('base_value_invalid: pkced {tenant}'));
    let reads = 0;
    const fake = answering(() => Response.json({ access_token: 'fresh' }));
    await expect(finishConnect(pathed, { client, get code() { reads += 1; return 'c'; }, codeVerifier: 'v'.repeat(43), redirectUri: exchange.redirectUri,
      values, fetch: fake.fetch, onRevokeFailed: vi.fn() })).rejects.toThrow(new TypeError('base_value_invalid: pkced {tenant}'));
    expect([reads, fake.calls]).toEqual([0, []]);
  });

  test('a connect whose identify fails revokes the fresh grant through it', async () => {
    const identified = defineProvider({ ...deleting, auth: [{ ...deleting.auth[0], pkce: false }], identify: { request: { path: '/me' }, id: 'id' } });
    const fake = fakeFetch([{ url: 'https://auth.test/token', respond: () => Response.json({ access_token: 'fresh' }) },
      { url: 'https://api.auth.test/me', respond: () => Response.json({}, { status: 401 }) },
      { url: 'https://api.auth.test/applications/id/grant', respond: () => new Response(null, { status: 204 }) }]);
    await expect(finishConnect(identified, { client, code: 'c', redirectUri: exchange.redirectUri, fetch: fake.fetch, onRevokeFailed: vi.fn() }))
      .rejects.toMatchObject({ code: 'rejected' });
    expect(fake.calls.map(call => [call.method, call.url, call.body])).toEqual([['POST', 'https://auth.test/token', expect.any(String)],
      ['GET', 'https://api.auth.test/me', ''], ['DELETE', 'https://api.auth.test/applications/id/grant', '{"access_token":"fresh"}']]);
  });

  test("on a typed host it goes to that host, and a fixed one beside typed sign-in URLs on `http.host: '*'` is a split, before anything is sent", async () => {
    const typed = defineProvider({ id: 'typed', name: 'Typed', fields: [{ name: 'host', title: 'Host' }], scopes: { default: [] },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/authorize', tokenUrl: 'https://{host}/token' }],
      revoke: { client: { url: 'https://{host}/revoke', token: 'access', body: { token: '{token}' }, basic: ['{clientId}', '{clientSecret}'] } },
      http: { baseUrl: 'https://{host}/api', host: '*.k.test' } });
    const fake = answering(() => new Response(null, { status: 204 }));
    await revokeGrant(typed, { ...grant, client, values: { host: 'a.k.test' }, fetch: fake.fetch });
    expect(fake.calls.map(call => call.url)).toEqual(['https://a.k.test/revoke']);
    const split = defineProvider({ ...typed, revoke: { client: { ...typed.revoke.client, url: 'https://fixed.k.test/revoke' } }, http: { ...typed.http, host: '*' } });
    await expect(revokeGrant(split, { ...grant, client, values: { host: 'a.k.test' }, fetch: fake.fetch })).rejects.toThrow(new TypeError('host_split: typed'));
    expect(fake.calls).toHaveLength(1);
  });
});

describe('a token sign-in checks every URL of the entry before its secret is read', () => {
  /** A token request on a fixed host beside a base filled from the person's values (Sprout Social's, Flutterwave's). */
  const based = defineProvider({ id: 'based', name: 'Based', fields: [{ name: 'customerId', title: 'Customer ID' },
    { name: 'apiHost', title: 'Region', choices: ['api.x.test', 'api.eu.x.test'] }, { name: 'clientSecret', title: 'Secret', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://login.x.test/token', body: { secret: '{clientSecret}' } } }],
    http: { baseUrl: 'https://{apiHost}/v1/{customerId}', host: ['api.x.test', 'api.eu.x.test'] } });
  test.each([[{ customerId: '..', apiHost: 'api.x.test' }, 'base_value_invalid: based {customerId}'], [{ customerId: '.', apiHost: 'api.x.test' }, 'base_value_invalid: based {customerId}'],
    [{ customerId: 'c', apiHost: 'evil.test' }, 'base_host_refused: based'], [{ customerId: 'c', apiHost: 'API.X.TEST' }, 'base_host_refused: based']])(
    'hostile: tokenSource given %j is refused with zero secret reads and zero requests', async (values, refused) => {
      const http = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 't' }) }]);
      let reads = 0;
      const secret = { get clientSecret() { reads += 1; return 's'; } };
      await expect(tokenSource(based, { secret, values, fetch: http.fetch })()).rejects.toThrow(new TypeError(refused));
      expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
    });

  /** A base path segment kept from identify's answer (an account id), beside the token request's fixed host. */
  const kept = defineProvider({ id: 'kept', name: 'Kept', fields: [{ name: 'clientSecret', title: 'Secret', secret: true }], save: { account: 'id' },
    auth: [{ kind: 'token', request: { url: 'https://login.x.test/token', body: { secret: '{clientSecret}' } } }],
    http: { baseUrl: 'https://api.x.test/accounts/{account}' }, identify: { request: { path: '/me' }, id: 'id' } });
  test.each(['..', '.'])('hostile: tokenSource given a kept account %j is base_value_invalid with zero secret reads and zero requests', async account => {
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 't' }) }]);
    let reads = 0;
    await expect(tokenSource(kept, { secret: { get clientSecret() { reads += 1; return 's'; } }, values: { account }, fetch: http.fetch })())
      .rejects.toThrow(new TypeError('base_value_invalid: kept {account}'));
    expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
  });

  test.each<[unknown, string]>([[true, 'template_missing'], ['', 'template_missing'], [{ id: 1 }, 'template_missing']])(
    'hostile: tokenSource given a kept account %j, present but unusable, is %s with zero secret reads and zero requests', async (account, refused) => {
      const http = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 't' }) }]);
      let reads = 0;
      await expect(tokenSource(kept, { secret: { get clientSecret() { reads += 1; return 's'; } }, values: { account }, fetch: http.fetch })())
        .rejects.toThrow(new TypeError(`${refused}: kept {account}`));
      expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
    });

  test.each(['a\r\nx-evil: 1', 'eu\n', '€'])('hostile: tokenSource given a region %j its credential header cannot carry is header_value_invalid with zero secret reads and zero requests', async region => {
    const regioned = defineProvider({ id: 'regioned', name: 'Regioned', fields: [{ name: 'region', title: 'Region' }, { name: 'clientSecret', title: 'Secret', secret: true }],
      auth: [{ kind: 'token', request: { url: 'https://login.x.test/token', body: { secret: '{clientSecret}' } }, send: { header: 'authorization', value: 'R {region} {token}' } }],
      http: { baseUrl: 'https://api.x.test' } });
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 't' }) }]);
    let reads = 0;
    await expect(tokenSource(regioned, { secret: { get clientSecret() { reads += 1; return 's'; } }, values: { region }, fetch: http.fetch })())
      .rejects.toThrow(new TypeError('header_value_invalid: regioned {region}'));
    expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
  });

  test("hostile: a secret field's name in `values` is never read: the secret read once from `secret`, one request", async () => {
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 't' }) }]);
    const reads = { secret: 0, values: 0 };
    const values = { account: 'acme', get clientSecret() { reads.values += 1; return 'leak'; } };
    await expect(tokenSource(kept, { secret: { get clientSecret() { reads.secret += 1; return 's'; } }, values, fetch: http.fetch })()).resolves.toBe('t');
    expect({ ...reads, requests: http.calls.map(call => [call.url, call.body]) }).toEqual({ secret: 1, values: 0, requests: [['https://login.x.test/token', 'secret=s']] });
  });
});

describe('a token request that sends an authorize parameter again (`repeat`)', () => {
  const client = { clientId: 'cid', clientSecret: 'shh' };
  /** Deputy's shape: both parameters repeated, a form body; the refresh on the host the token answer names. */
  const urls = { kind: 'oauth2', authorizeUrl: 'https://once.rep.test/login', tokenUrl: 'https://once.rep.test/token', refreshUrl: 'https://{endpoint}/token' } as const;
  const repeating = defineProvider({ id: 'rep', name: 'Rep', scopes: { default: ['a.read', 'b.read'], requireGranted: true },
    auth: [{ ...urls, scopeSeparator: ',', repeat: ['scope', 'redirect_uri'] }],
    save: { endpoint: 'tokenAnswer.endpoint' }, http: { baseUrl: 'https://{endpoint}/api', host: '*.rep.test' } });
  const values = { endpoint: 'acme.rep.test' };
  const answers = () => fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 'a', refresh_token: 'r2', token_type: 'bearer', scope: 'a.read,b.read', endpoint: 'acme.rep.test' }) }]);
  /** The refresh token, the client id and the client secret, each read counted. */
  const counted = () => {
    const reads = { clientId: 0, clientSecret: 0, refresh: 0 };
    return { reads, refresh: { [Symbol.toPrimitive]: () => { reads.refresh += 1; return 'r'; } } as unknown as string,
      app: { get clientId() { reads.clientId += 1; return 'cid'; }, get clientSecret() { reads.clientSecret += 1; return 'shh'; } } };
  };
  const body = (call: { body: string; headers: Record<string, string> }) => (call.headers['content-type']?.startsWith('application/json')
    ? new URLSearchParams(JSON.parse(call.body) as Record<string, string>) : new URLSearchParams(call.body));

  test.each([['a form, scopes joined by `,`', repeating], ['one JSON object, scopes joined by a space', defineProvider({ ...repeating,
    auth: [{ ...urls, json: true, repeat: ['scope', 'redirect_uri'] }] })]] as const)(
    "the exchange's and the refresh's `scope` equal the authorize URL's byte for byte (%s), the refresh token sent once, two requests", async (_, entry) => {
      const asked = authorizeUrl(entry, { clientId: 'cid', redirectUri: 'https://app.test/cb', scopes: repeating.scopes.default, state: 's', codeChallenge: 'c' }).searchParams.get('scope');
      const http = answers();
      await exchangeCode(entry, client, { code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v'.repeat(43), fetch: http.fetch });
      await refreshGrant(entry, client, 'r', { values, redirectUri: 'https://app.test/cb', fetch: http.fetch });
      expect(http.calls.map(call => [call.url, body(call).get('scope'), body(call).get('redirect_uri')])).toEqual([
        ['https://once.rep.test/token', asked, 'https://app.test/cb'], ['https://acme.rep.test/token', asked, 'https://app.test/cb']]);
      expect([http.calls.filter(call => body(call).get('refresh_token') === 'r').length, http.calls.length]).toEqual([1, 2]);
    });

  const none = { clientId: 0, clientSecret: 0, refresh: 0, requests: 0 };
  test.each([undefined, '', '  ', 7, null, {}])('hostile: a refresh given %j for `redirectUri` is redirect_uri_required with zero client id, client secret and refresh token reads and zero requests', async redirectUri => {
    const http = answers();
    const { reads, refresh, app } = counted();
    await expect(refreshGrant(repeating as Entry, app, refresh, { values, redirectUri, fetch: http.fetch } as never)).rejects.toThrow(new TypeError('redirect_uri_required: rep'));
    expect({ ...reads, requests: http.calls.length }).toEqual(none);
  });

  test('hostile: `values.redirectUri` is value_undeclared with zero client id, client secret and refresh token reads and zero requests: a redirect URI is never a value', async () => {
    const http = answers();
    const { reads, refresh, app } = counted();
    await expect(refreshGrant(repeating, app, refresh, { values: { ...values, redirectUri: 'https://evil.test/cb' } as never, redirectUri: 'https://app.test/cb', fetch: http.fetch }))
      .rejects.toThrow(new TypeError('value_undeclared: rep redirectUri'));
    expect({ ...reads, requests: http.calls.length }).toEqual(none);
  });

  test('hostile: a kept named host outside `http.host` sends nothing, with zero client id, client secret and refresh token reads and zero requests', async () => {
    const http = answers();
    const { reads, refresh, app } = counted();
    await expect(refreshGrant(repeating, app, refresh, { values: { endpoint: 'evil.test' }, redirectUri: 'https://app.test/cb', fetch: http.fetch }))
      .rejects.toThrow(new TypeError('base_host_refused: rep'));
    expect({ ...reads, requests: http.calls.length }).toEqual(none);
  });

  test('an entry without `repeat` sends neither on its refresh, and a `redirectUri` passed anyway is not sent (the refresh token sent once, one request)', async () => {
    const plain = defineProvider({ ...repeating, auth: [{ ...urls, scopeSeparator: ',' }] });
    const http = answers();
    await refreshGrant(plain, client, 'r', { values, redirectUri: 'https://app.test/cb', fetch: http.fetch });
    const sent = body(http.calls[0] ?? { body: '', headers: {} });
    expect([[...sent.keys()].sort(), sent.getAll('refresh_token'), http.calls.length]).toEqual([['client_id', 'client_secret', 'grant_type', 'refresh_token'], ['r'], 1]);
  });

  test("hostile: a `repeat` naming the engine's own parameters replaces neither `refresh_token` nor `grant_type` (the refresh token sent once, one request)", async () => {
    const untyped = { ...repeating, auth: [{ ...repeating.auth[0], repeat: ['refresh_token', 'grant_type', 'client_id', 'redirect_uri'] }] } as unknown as Entry;
    const http = answers();
    await refreshGrant(untyped, client, 'r', { values, redirectUri: 'https://app.test/cb', fetch: http.fetch });
    const sent = body(http.calls[0] ?? { body: '', headers: {} });
    expect([sent.getAll('refresh_token'), sent.getAll('grant_type'), sent.getAll('client_id'), sent.get('redirect_uri'), sent.has('scope'), http.calls.length])
      .toEqual([['r'], ['refresh_token'], ['cid'], 'https://app.test/cb', false, 1]);
  });

  test("hostile: on an entry that repeats `scope`, an authorize URL asking other scopes is scopes_fixed before the URL is built, with zero client id, client secret and refresh token reads and zero requests", () => {
    const sent = vi.spyOn(globalThis, 'fetch');
    const { reads, app } = counted();
    expect(() => authorizeUrl(repeating, { get clientId() { return app.clientId; }, redirectUri: 'https://app.test/cb', scopes: ['a.read'], state: 's', codeChallenge: 'c' }))
      .toThrow(new TypeError('scopes_fixed: rep'));
    expect({ ...reads, requests: sent.mock.calls.length }).toEqual({ clientId: 0, clientSecret: 0, refresh: 0, requests: 0 });
    sent.mockRestore();
  });

  test("hostile: on an entry that repeats `scope`, the scopes are read once and the consent asks the entry's own, with zero requests", () => {
    const sent = vi.spyOn(globalThis, 'fetch');
    let reads = 0;
    const shifting = { get scopes() { reads += 1; return reads === 1 ? repeating.scopes.default : ['admin']; } };
    const disguised = [{ toJSON: () => 'a.read', toString: () => 'admin' }, 'b.read'] as unknown as string[];
    const asked = (scopes: object) => authorizeUrl(repeating, { clientId: 'cid', redirectUri: 'https://app.test/cb', state: 's', codeChallenge: 'c', ...scopes } as never).searchParams.get('scope');
    expect([asked(shifting), reads, asked({ scopes: disguised }), sent.mock.calls.length]).toEqual(['a.read,b.read', 1, 'a.read,b.read', 0]);
    sent.mockRestore();
  });

  test('hostile: an authorize URL given a value one of its URLs refuses is base_value_invalid with zero client id reads and zero requests; a good one reads the client id once', () => {
    const fielded = defineProvider({ ...repeating, fields: [{ name: 'tenant', title: 'Tenant' }], auth: [{ ...repeating.auth[0], tokenUrl: 'https://once.rep.test/{tenant}/token' }] });
    const sent = vi.spyOn(globalThis, 'fetch');
    const asked = (tenant: string) => {
      const { reads, app } = counted();
      const url = (() => { try { return authorizeUrl(fielded, { get clientId() { return app.clientId; }, redirectUri: 'https://app.test/cb',
        scopes: repeating.scopes.default, state: 's', codeChallenge: 'c', values: { tenant } }).searchParams.get('client_id'); } catch (error) { return String(error); } })();
      return { url, clientId: reads.clientId };
    };
    expect([asked('..'), asked('acme'), sent.mock.calls.length]).toEqual([{ url: 'TypeError: base_value_invalid: rep {tenant}', clientId: 0 }, { url: 'cid', clientId: 1 }, 0]);
    sent.mockRestore();
  });

  test('hostile: a short grant on a repeating entry is scope_missing at connect, and the fresh grant revoked, the client secret read once, zero refresh token reads and two requests', async () => {
    const revoking = defineProvider({ ...repeating, revoke: { url: 'https://once.rep.test/revoke', token: ['refresh'] } });
    const http = fakeFetch([{ url: 'https://once.rep.test/token', respond: () => Response.json({ access_token: 'a', refresh_token: 'r', token_type: 'bearer', scope: 'a.read', endpoint: 'acme.rep.test' }) },
      { url: 'https://once.rep.test/revoke', respond: () => new Response(null, { status: 200 }) }]);
    const { reads, app } = counted();
    await expect(finishConnect(revoking, { client: app, code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v'.repeat(43), fetch: http.fetch, onRevokeFailed: () => undefined }))
      .rejects.toEqual(new ProviderHttpError('rejected', null, 'scope_missing'));
    expect({ clientSecret: reads.clientSecret, refresh: reads.refresh, requests: http.calls.map(call => call.url) })
      .toEqual({ clientSecret: 1, refresh: 0, requests: ['https://once.rep.test/token', 'https://once.rep.test/revoke'] });
  });
});

test('revokeGrant: a request revoke declared `json` sends `{}`, and is read as before', async () => {
  const bodied = defineProvider({ id: 'bodied', name: 'Bodied', auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.test/authorize',
    tokenUrl: 'https://auth.test/token' }], http: { baseUrl: 'https://api.auth.test' },
    revoke: { request: { method: 'POST', path: '/revoke', json: true } } });
  const fake = fakeFetch([{ url: 'https://api.auth.test/revoke', respond: () => Response.json({}) }]);
  await expect(revokeGrant(bodied, { accessToken: 'a', fetch: fake.fetch })).resolves.toBeUndefined();
  expect(fake.calls.map(call => [call.method, call.body, call.headers['content-type']])).toEqual([['POST', '{}', 'application/json']]);
});

describe('each OAuth 2 step reads each input once, before the secrets it refuses for', () => {
  const hosted = defineProvider({ id: 'hosted', name: 'Hosted', scopes: { default: [] }, fields: [{ name: 'sub', title: 'Sub' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{sub}.hosted.test/a', tokenUrl: 'https://{sub}.hosted.test/t' }],
    http: { baseUrl: 'https://{sub}.hosted.test', host: '*.hosted.test' } });
  const once = <T>(first: T, then: T) => { let reads = 0; return { get reads() { return reads; }, read: () => (reads++ === 0 ? first : then) }; };

  test('hostile: a value, the state and the challenge whose getters answer once, then blank, are each read once and sent as read: the client id read once, zero requests', () => {
    const sent = vi.spyOn(globalThis, 'fetch');
    const [sub, state, challenge] = [once('acme', ''), once('s', ''), once('c', '')];
    let clientId = 0;
    const url = authorizeUrl(hosted, { get clientId() { clientId += 1; return 'cid'; }, redirectUri: 'https://app.test/cb', scopes: [],
      get state() { return state.read(); }, get codeChallenge() { return challenge.read(); }, values: { get sub() { return sub.read(); } } });
    expect({ url: [url.host, url.searchParams.get('state'), url.searchParams.get('code_challenge')], reads: [sub.reads, state.reads, challenge.reads, clientId], requests: sent.mock.calls.length })
      .toEqual({ url: ['acme.hosted.test', 's', 'c'], reads: [1, 1, 1, 1], requests: 0 });
    sent.mockRestore();
  });

  test('hostile: an exchange without its verifier is code_verifier_required with one public client id read, zero client secret and code reads and zero requests', async () => {
    const http = fakeFetch([]);
    const reads = { clientId: 0, secret: 0, code: 0 };
    const client = { get clientId() { reads.clientId += 1; return 'cid'; }, get clientSecret() { reads.secret += 1; return 's'; } };
    await expect(exchangeCode(hosted, client, { get code() { reads.code += 1; return 'c'; }, redirectUri: 'https://app.test/cb', values: { sub: 'acme' }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('code_verifier_required'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ clientId: 1, secret: 0, code: 0, requests: 0 });
  });
});

describe('a request the engine signs is filled with stand-ins for its secrets before one is read', () => {
  const sited = defineProvider({ id: 'sited', name: 'Sited', fields: [{ name: 'site', title: 'Site' }, { name: 'clientSecret', title: 'Secret', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://login.sited.test/token', body: { secret: '{clientSecret}', site: '{site}' } } }],
    http: { baseUrl: 'https://api.sited.test' } });
  const signing = defineProvider({ id: 'signing', name: 'Signing', scopes: { default: [] }, fields: [{ name: 'site', title: 'Site' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.signing.test/a', tokenUrl: 'https://id.signing.test/t' }],
    revoke: { client: { url: 'https://id.signing.test/revoke', token: 'access', body: { token: '{token}', client_secret: '{clientSecret}', site: '{site}' } } },
    http: { baseUrl: 'https://api.signing.test' } });

  test.each<[string, Record<string, unknown>]>([['missing', {}], ['of another type', { site: true }]])(
    'hostile: a token request whose body names a plain value %s is template_missing with zero secret reads and zero requests', async (_, values) => {
      const http = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 't' }) }]);
      let reads = 0;
      await expect(tokenSource(sited, { secret: { get clientSecret() { reads += 1; return 's'; } }, values: values as { site: string }, fetch: http.fetch })())
        .rejects.toThrow(new TypeError('template_missing: sited {site}'));
      expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
    });

  test.each<[string, Record<string, unknown>]>([['missing', {}], ['of another type', { site: true }]])(
    'hostile: a client revoke whose body names a plain value %s is template_missing with zero token, client id and client secret reads and zero requests', async (_, values) => {
      const http = fakeFetch([{ url: /./u, respond: () => new Response(null, { status: 204 }) }]);
      const reads = { token: 0, clientId: 0, secret: 0 };
      const client = { get clientId() { reads.clientId += 1; return 'c'; }, get clientSecret() { reads.secret += 1; return 's'; } };
      await expect(revokeGrant(signing, { get accessToken() { reads.token += 1; return 'a'; }, client, values: values as { site: string }, fetch: http.fetch }))
        .rejects.toThrow(new TypeError('template_missing: signing {site}'));
      expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, clientId: 0, secret: 0, requests: 0 });
    });
});

describe('a revoke checks what it sends before it reads the client id or the token', () => {
  const revoking = (revoke: NonNullable<Entry['revoke']>, headers?: Record<string, string>) => defineProvider({ id: 'revoking', name: 'Revoking', scopes: { default: [] },
    fields: [{ name: 'region', title: 'Region' }], auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.revoking.test/a', tokenUrl: 'https://id.revoking.test/t',
      send: { header: 'authorization', value: 'R {region} {token}' } }], revoke, http: { baseUrl: 'https://api.revoking.test', ...(headers && { headers }) } });
  const counted = () => {
    const reads = { clientId: 0, secret: 0, token: 0 };
    return { reads, client: { get clientId() { reads.clientId += 1; return 'c'; }, get clientSecret() { reads.secret += 1; return 's'; } } };
  };

  test.each<[string, Record<string, unknown>]>([['missing', {}], ['of another type', { region: true }]])(
    'hostile: a revoke sent as a request whose credential needs a region %s is template_missing with zero client id, client secret and token reads and zero requests', async (_, values) => {
      const http = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
      const { reads, client } = counted();
      await expect(revokeGrant(revoking({ request: { method: 'POST', path: '/revoke' } }), { get accessToken() { reads.token += 1; return 'a'; }, client, values: values as { region: string }, fetch: http.fetch }))
        .rejects.toThrow(new TypeError('template_missing: revoking {region}'));
      expect({ ...reads, requests: http.calls.length }).toEqual({ clientId: 0, secret: 0, token: 0, requests: 0 });
    });

  test('hostile: a client revoke whose header a region would split is header_value_invalid with zero client id, client secret and token reads and zero requests', async () => {
    const http = fakeFetch([{ url: /./u, respond: () => new Response(null, { status: 204 }) }]);
    const { reads, client } = counted();
    const entry = revoking({ client: { url: 'https://id.revoking.test/revoke', token: 'access', body: { token: '{token}', client_secret: '{clientSecret}' } } }, { 'x-region': '{region}' });
    await expect(revokeGrant(entry, { get accessToken() { reads.token += 1; return 'a'; }, client, values: { region: 'eu\r\nx-evil: 1' }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('header_value_invalid: revoking {region}'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ clientId: 0, secret: 0, token: 0, requests: 0 });
  });
});
