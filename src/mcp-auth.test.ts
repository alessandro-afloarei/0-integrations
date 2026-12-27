import { createHmac, generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import { mcpAuth, type McpAuthConfig } from './mcp-auth.js';

const RESOURCE = 'https://app.acme.test/mcp', ISSUER = 'https://auth.acme.test';
const urlOf = (input: Parameters<typeof fetch>[0]) => (input instanceof Request ? input.url : input.toString());
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const ec = () => generateKeyPairSync('ec', { namedCurve: 'P-256' }), rsa = (modulusLength = 2048) => generateKeyPairSync('rsa', { modulusLength });
const jwk = (key: KeyObject, kid: string) => ({ ...key.export({ format: 'jwk' }), kid, use: 'sig' });
const signedAs = (key: KeyObject, head: string, body: string) =>
  `${head}.${body}.${sign('sha256', Buffer.from(`${head}.${body}`), key.asymmetricKeyType === 'ec' ? { key, dsaEncoding: 'ieee-p1363' } : key).toString('base64url')}`;
// A token as an authorization server signs one, for this resource unless the claims say otherwise.
const token = (key: KeyObject, claims: Record<string, unknown> = {}, header: Record<string, unknown> = {}) =>
  signedAs(key, encode({ alg: key.asymmetricKeyType === 'rsa' ? 'RS256' : 'ES256', kid: 'k1', typ: 'at+jwt', ...header }),
    encode({ iss: ISSUER, aud: RESOURCE, sub: 'user-7', exp: Math.floor(Date.now() / 1000) + 300, scope: 'mcp', ...claims }));
// The issuer's two documents, with every request counted.
function issuer(keys: () => unknown[], at = `${ISSUER}/.well-known/oauth-authorization-server`, metadata: Record<string, unknown> = {}) {
  const asked: string[] = [];
  const fetch: typeof globalThis.fetch = input => {
    const url = urlOf(input);
    asked.push(url);
    if (url === at) return Promise.resolve(Response.json({ issuer: ISSUER, jwks_uri: `${ISSUER}/keys`, ...metadata }));
    return Promise.resolve(url === `${ISSUER}/keys` ? Response.json({ keys: keys() }) : new Response(null, { status: 404 }));
  };
  return { fetch, asked };
}
const ask = (auth: ReturnType<typeof mcpAuth>, bearer?: string) => auth.authorize(new Request(RESOURCE, { method: 'POST', headers: bearer === undefined ? {} : { authorization: `Bearer ${bearer}` } }));
const refusal = async (answer: Awaited<ReturnType<typeof ask>>) => (answer instanceof Response ? [answer.status, answer.headers.get('www-authenticate'), await answer.text()] : answer);
const status = (answer: Awaited<ReturnType<typeof ask>>) => (answer instanceof Response ? answer.status : 200);
afterEach(() => { vi.useRealTimers(); });

test('the metadata names the resource and its authorization server, at the well-known address of the resource', async () => {
  const auth = mcpAuth({ resource: RESOURCE, issuer: ISSUER, scopes: ['mcp', 'offline_access'] });
  expect(auth.metadataUrl).toBe('https://app.acme.test/.well-known/oauth-protected-resource/mcp');
  const answer = auth.metadata();
  expect([answer.status, answer.headers.get('content-type'), answer.headers.get('access-control-allow-origin')]).toEqual([200, 'application/json', '*']);
  expect(await answer.json()).toEqual({ resource: RESOURCE, authorization_servers: [ISSUER], bearer_methods_supported: ['header'], scopes_supported: ['mcp', 'offline_access'] });
  expect(mcpAuth({ resource: 'https://mcp.acme.test/', issuer: ISSUER }).metadataUrl).toBe('https://mcp.acme.test/.well-known/oauth-protected-resource');
  expect(await mcpAuth({ resource: 'https://mcp.acme.test/', issuer: ISSUER }).metadata().json()).toEqual({ resource: 'https://mcp.acme.test/', authorization_servers: [ISSUER], bearer_methods_supported: ['header'] });
  expect(mcpAuth({ resource: RESOURCE, issuer: ISSUER, metadataUrl: 'https://cdn.acme.test/mcp.json' }).metadataUrl).toBe('https://cdn.acme.test/mcp.json');
});

test('a request with no token is sent to sign in, without the issuer being asked anything', async () => {
  const { fetch, asked } = issuer(() => []);
  const pointer = 'Bearer resource_metadata="https://app.acme.test/.well-known/oauth-protected-resource/mcp"';
  expect(await refusal(await ask(mcpAuth({ resource: RESOURCE, issuer: ISSUER, fetch })))).toEqual([401, pointer, '']);
  expect(await refusal(await ask(mcpAuth({ resource: RESOURCE, issuer: ISSUER, scopes: ['mcp', 'files:read'], fetch })))).toEqual([401, `${pointer}, scope="mcp files:read"`, '']);
  const basic = await mcpAuth({ resource: RESOURCE, issuer: ISSUER, fetch }).authorize(new Request(RESOURCE, { headers: { authorization: 'Basic dXNlcjpwYXNz' } }));
  expect(await refusal(basic)).toEqual([401, pointer, '']);
  expect(asked).toEqual([]);
});

test.each([['ES256', ec()], ['RS256', rsa()]] as const)('a token the issuer signed with %s for this resource says who it is for', async (_alg, { privateKey, publicKey }) => {
  const { fetch, asked } = issuer(() => [jwk(publicKey, 'k1')]);
  const auth = mcpAuth({ resource: RESOURCE, issuer: ISSUER, scopes: ['mcp'], fetch });
  expect(await ask(auth, token(privateKey, { scope: 'mcp offline_access', tenant: 'acme' }))).toMatchObject({ subject: 'user-7', scopes: ['mcp', 'offline_access'], claims: { tenant: 'acme', aud: RESOURCE } });
  // An audience among several, and scopes as the list some servers send.
  expect(await ask(auth, token(privateKey, { aud: ['https://other.test', RESOURCE], scope: undefined, scp: ['mcp'] }))).toMatchObject({ subject: 'user-7', scopes: ['mcp'] });
  expect(await ask(auth, token(privateKey, { scope: undefined, scp: 'files:read mcp' }))).toMatchObject({ scopes: ['files:read', 'mcp'] });
  // The keys were read once, through the issuer's own metadata.
  expect(asked).toEqual([`${ISSUER}/.well-known/oauth-authorization-server`, `${ISSUER}/keys`]);
});

test('a token is refused when anything about it is off, and one that lacks a scope is told which', async () => {
  const { privateKey, publicKey } = ec(), other = ec(), weak = rsa(1024), curve = generateKeyPairSync('ec', { namedCurve: 'P-384' }), twin = ec(), leaked = ec();
  const { fetch } = issuer(() => [jwk(publicKey, 'k1'), jwk(weak.publicKey, 'weak'), jwk(curve.publicKey, 'curve'), jwk(twin.publicKey, 'twice'), jwk(other.publicKey, 'twice'),
    jwk(leaked.privateKey, 'leaked'), { kty: 'oct', k: 'c2VjcmV0', kid: 'shared' }, { kty: 'EC', crv: 'P-256', x: 'not a point', y: 'at all', kid: 'broken' }]);
  const auth = mcpAuth({ resource: RESOURCE, issuer: ISSUER, scopes: ['mcp'], fetch });
  const good = token(privateKey), [head = '', body = '', signature = ''] = good.split('.'), now = Math.floor(Date.now() / 1000);
  const unsigned = `${encode({ alg: 'none', kid: 'k1' })}.${body}`;
  // Signed as a shared secret with the public key, which anyone has.
  const confused = `${encode({ alg: 'HS256', kid: 'k1' })}.${body}`;
  const bad: Record<string, string> = {
    expired: token(privateKey, { exp: now - 120 }), 'not yet valid': token(privateKey, { nbf: now + 600 }), 'no expiry': token(privateKey, { exp: undefined }),
    'another issuer': token(privateKey, { iss: 'https://evil.test' }), 'another resource': token(privateKey, { aud: 'https://app.acme.test/other' }), 'no audience': token(privateKey, { aud: undefined }),
    'no subject': token(privateKey, { sub: '' }), 'another key under the same id': token(other.privateKey), 'changed claims': `${head}.${encode({ iss: ISSUER, aud: RESOURCE, sub: 'admin', exp: now + 300 })}.${signature}`,
    unsigned: `${unsigned}.`, 'unsigned with a signature': `${unsigned}.${signature}`, 'shared secret': `${confused}.${createHmac('sha256', publicKey.export({ format: 'pem', type: 'spki' })).update(confused).digest('base64url')}`,
    'a weak key': token(weak.privateKey, {}, { kid: 'weak' }), 'no key id': token(privateKey, {}, { kid: undefined }), 'a critical header': token(privateKey, {}, { crit: ['x'] }),
    'not a token': 'abc', 'four parts': `${good}.x`, empty: '',
    // An audience or an issuer that only begins like the right one.
    'a path under the resource': token(privateKey, { aud: `${RESOURCE}/admin` }), 'a longer resource': token(privateKey, { aud: `${RESOURCE}2` }),
    'a longer issuer': token(privateKey, { iss: `${ISSUER}.evil.test` }), 'a start time that is text': token(privateKey, { nbf: '0' }), 'a subject that is a number': token(privateKey, { sub: 7 }),
    'an expiry beyond any number': signedAs(privateKey, head, Buffer.from(`{"iss":"${ISSUER}","aud":"${RESOURCE}","sub":"user-7","exp":1e999}`).toString('base64url')),
    'another curve': token(curve.privateKey, {}, { kid: 'curve' }), 'a key id two keys share': token(twin.privateKey, {}, { kid: 'twice' }),
    'a key published with its private part': token(leaked.privateKey, {}, { kid: 'leaked' }), 'a shared-secret key': token(privateKey, {}, { kid: 'shared' }),
    'a key that cannot be read': token(privateKey, {}, { kid: 'broken' }),
  };
  for (const [what, given] of Object.entries(bad)) {
    expect([what, ...await refusal(await ask(auth, given)) as unknown[]].slice(0, 3)).toEqual([what, 401, expect.stringContaining(given === '' ? 'resource_metadata=' : 'error="invalid_token"')]);
  }
  expect(await ask(auth, good)).toMatchObject({ subject: 'user-7' });
  // A token is read from the header and from nowhere else, and the header holds one token.
  const elsewhere = await auth.authorize(new Request(`${RESOURCE}?access_token=${good}`, { method: 'POST', body: new URLSearchParams({ access_token: good }) }));
  expect(await refusal(elsewhere)).toEqual([401, expect.not.stringContaining('error=') as string, '']);
  for (const authorization of [`Bearer x ${good}`, `Bearer ${good} x`, `Bearer ${good},`, `XBearer ${good}`, good]) {
    expect([authorization.replace(good, 'good'), status(await auth.authorize(new Request(RESOURCE, { headers: { authorization } })))]).toEqual([authorization.replace(good, 'good'), 401]);
  }
  // Within the allowance for two clocks that differ.
  expect(await ask(auth, token(privateKey, { exp: now - 30, nbf: now + 30 }))).toMatchObject({ subject: 'user-7' });
  expect(await refusal(await ask(auth, token(privateKey, { scope: 'files:read' })))).toEqual([403,
    'Bearer resource_metadata="https://app.acme.test/.well-known/oauth-protected-resource/mcp", scope="mcp", error="insufficient_scope"', '']);
});

test('a new signing key is found within a minute, and made-up key ids do not make the endpoint ask the issuer each time', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const first = ec(), second = ec();
  let published = [jwk(first.publicKey, 'k1')];
  const { fetch, asked } = issuer(() => published);
  const auth = mcpAuth({ resource: RESOURCE, issuer: ISSUER, fetch });
  expect(await ask(auth, token(first.privateKey))).toMatchObject({ subject: 'user-7' });
  const reads = () => asked.filter(url => url.endsWith('/keys')).length;
  expect(reads()).toBe(1);
  // The issuer starts signing with a second key. A token that names an id the endpoint has not seen makes it read the keys again, but not within a minute
  // of the last read, however many such tokens come.
  published = [jwk(first.publicKey, 'k1'), jwk(second.publicKey, 'k2')];
  for (let attempt = 0; attempt < 5; attempt++) expect(status(await ask(auth, token(second.privateKey, {}, { kid: `made-up-${String(attempt)}` })))).toBe(401);
  expect(status(await ask(auth, token(second.privateKey, {}, { kid: 'k2' })))).toBe(401);
  expect(reads()).toBe(1);
  vi.setSystemTime(Date.now() + 61_000);
  expect(await ask(auth, token(second.privateKey, {}, { kid: 'k2' }))).toMatchObject({ subject: 'user-7' });
  for (let attempt = 0; attempt < 5; attempt++) expect(status(await ask(auth, token(second.privateKey, {}, { kid: `made-up-${String(attempt)}` })))).toBe(401);
  expect(reads()).toBe(2);
  // After ten minutes the keys are read afresh, whatever the token.
  vi.setSystemTime(Date.now() + 600_000);
  expect(await ask(auth, token(first.privateKey))).toMatchObject({ subject: 'user-7' });
  expect(reads()).toBe(3);
});

test('the issuer is found the OpenID Connect way too, and one that cannot be read is an error, not a refused token', async () => {
  const { privateKey, publicKey } = ec(), config = (fetch: typeof globalThis.fetch): McpAuthConfig => ({ resource: RESOURCE, issuer: ISSUER, fetch });
  const connect = issuer(() => [jwk(publicKey, 'k1')], `${ISSUER}/.well-known/openid-configuration`);
  expect(await ask(mcpAuth(config(connect.fetch)), token(privateKey))).toMatchObject({ subject: 'user-7' });
  expect(connect.asked).toEqual([`${ISSUER}/.well-known/oauth-authorization-server`, `${ISSUER}/.well-known/openid-configuration`, `${ISSUER}/keys`]);
  // An issuer with a path: RFC 8414 puts the well-known part before the path, OpenID Connect after it.
  const tenant = `${ISSUER}/tenants/acme`, pathed: string[] = [];
  await expect(ask(mcpAuth({ resource: RESOURCE, issuer: tenant, fetch: input => { pathed.push(urlOf(input)); return Promise.resolve(new Response(null, { status: 404 })); } }), token(privateKey)))
    .rejects.toThrow(new TypeError('issuer_metadata_invalid: auth.acme.test'));
  expect(pathed).toEqual([`${ISSUER}/.well-known/oauth-authorization-server/tenants/acme`, `${tenant}/.well-known/openid-configuration`]);
  // A refusal is not a document, whatever its body says.
  const attacker = ec(), lying: typeof globalThis.fetch = input => Promise.resolve(urlOf(input).endsWith('/keys') ? Response.json({ keys: [jwk(attacker.publicKey, 'k1')] })
    : Response.json({ issuer: ISSUER, jwks_uri: `${ISSUER}/keys` }, { status: 404 }));
  await expect(ask(mcpAuth(config(lying)), token(attacker.privateKey))).rejects.toThrow(new TypeError('issuer_metadata_invalid: auth.acme.test'));
  // A document that names another issuer is not this issuer's.
  await expect(ask(mcpAuth(config(issuer(() => [], undefined, { issuer: 'https://evil.test' }).fetch)), token(privateKey))).rejects.toThrow(new TypeError('issuer_metadata_invalid: auth.acme.test'));
  await expect(ask(mcpAuth(config(issuer(() => [], undefined, { jwks_uri: `${ISSUER}/missing` }).fetch)), token(privateKey))).rejects.toThrow(new TypeError('issuer_keys_invalid: auth.acme.test'));
  await expect(ask(mcpAuth(config(() => Promise.reject(new Error('network down')))), token(privateKey))).rejects.toThrow('network down');
});

test('the issuer is asked once however many requests need its keys at the same moment, and left alone for a while after it failed', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const { privateKey, publicKey } = ec(), next = ec();
  let published = [jwk(publicKey, 'k1')], down = false;
  const asked: string[] = [];
  // Slow enough that every request of a burst arrives while the first read is under way.
  const fetch: typeof globalThis.fetch = async input => {
    asked.push(urlOf(input));
    await new Promise(resolve => { setImmediate(resolve); });
    if (down) throw new Error('network down');
    return urlOf(input).endsWith('/keys') ? Response.json({ keys: published }) : Response.json({ issuer: ISSUER, jwks_uri: `${ISSUER}/keys` });
  };
  const auth = mcpAuth({ resource: RESOURCE, issuer: ISSUER, fetch }), burst = (key: KeyObject, kid: string) => Promise.all(Array.from({ length: 50 }, () => ask(auth, token(key, {}, { kid }))));
  // A cold start: one read of the metadata and one of the keys, for fifty requests.
  for (const answer of await burst(privateKey, 'k1')) expect(answer).toMatchObject({ subject: 'user-7' });
  expect(asked).toHaveLength(2);
  // The issuer starts signing with a new key. Every request that names it waits for the one read, and none is refused for having come second.
  published = [jwk(publicKey, 'k1'), jwk(next.publicKey, 'k2')];
  vi.setSystemTime(Date.now() + 61_000);
  for (const answer of await burst(next.privateKey, 'k2')) expect(answer).toMatchObject({ subject: 'user-7' });
  expect(asked).toHaveLength(4);
  // The keys grow old while the issuer is down: one failed read is shared, and not tried again for five seconds. Then the issuer is back, and so are the answers.
  down = true;
  vi.setSystemTime(Date.now() + 601_000);
  for (let turn = 0; turn < 3; turn++) await expect(burst(privateKey, 'k1')).rejects.toThrow('network down');
  expect(asked).toHaveLength(5);
  down = false;
  await expect(ask(auth, token(privateKey))).rejects.toThrow('network down');
  vi.setSystemTime(Date.now() + 5001);
  expect(await ask(auth, token(privateKey))).toMatchObject({ subject: 'user-7' });
  expect(asked).toHaveLength(7);
});

test('the issuer\'s documents are read without following a redirect, within a size, and from an address the issuer may state', async () => {
  const { privateKey, publicKey } = ec(), keys = { keys: [jwk(publicKey, 'k1')] };
  const sent: [string, RequestInit['redirect']][] = [];
  // An issuer with a path and a closing slash, that redirects the first address to its sign-in page and answers the OpenID Connect one.
  const tenant = `${ISSUER}/tenants/acme/`;
  const answers = (jwksUri: string, document: () => Response = () => Response.json(keys)): typeof globalThis.fetch => (input, init) => {
    const url = urlOf(input);
    sent.push([url, init?.redirect]);
    if (url === `${ISSUER}/.well-known/oauth-authorization-server/tenants/acme`) return Promise.resolve(new Response(null, { status: 302, headers: { location: `${ISSUER}/login` } }));
    if (url === `${ISSUER}/tenants/acme/.well-known/openid-configuration`) return Promise.resolve(Response.json({ issuer: tenant, jwks_uri: jwksUri }));
    return Promise.resolve(url === jwksUri ? document() : new Response(null, { status: 404 }));
  };
  const signed = token(privateKey, { iss: tenant });
  expect(await ask(mcpAuth({ resource: RESOURCE, issuer: tenant, fetch: answers('https://keys.acme.test/set') }), signed)).toMatchObject({ subject: 'user-7' });
  expect(sent).toEqual([[`${ISSUER}/.well-known/oauth-authorization-server/tenants/acme`, 'manual'], [`${ISSUER}/tenants/acme/.well-known/openid-configuration`, 'manual'],
    ['https://keys.acme.test/set', 'manual']]);
  // Keys in the clear for an issuer on HTTPS, a key set that redirects, and one too large to be a key set.
  const refused = (jwksUri: string, document?: () => Response) => ask(mcpAuth({ resource: RESOURCE, issuer: tenant, fetch: answers(jwksUri, document) }), signed);
  await expect(refused('http://keys.acme.test/set')).rejects.toThrow(new TypeError('issuer_metadata_invalid: auth.acme.test'));
  await expect(refused('not an address')).rejects.toThrow(new TypeError('issuer_metadata_invalid: auth.acme.test'));
  await expect(refused('https://keys.acme.test/set', () => new Response(null, { status: 307, headers: { location: 'https://evil.test/set' } }))).rejects.toThrow(new TypeError('issuer_keys_invalid: auth.acme.test'));
  await expect(refused('https://keys.acme.test/set', () => new Response(`{"keys":[],"pad":"${'x'.repeat(1_048_577)}"}`))).rejects.toThrow(new TypeError('issuer_unreadable: auth.acme.test'));
});

test('settings that could not work are refused when they are given', () => {
  expect(mcpAuth({ resource: 'https://app.acme.test/mcp?tenant=acme', issuer: ISSUER }).metadataUrl).toBe('https://app.acme.test/.well-known/oauth-protected-resource/mcp?tenant=acme');
  for (const scope of ['two words', 'quo"te', 'back\\slash', 'line\nbreak', '']) expect(() => mcpAuth({ resource: RESOURCE, issuer: ISSUER, scopes: [scope] })).toThrow(new TypeError('scope_invalid'));
  expect(() => mcpAuth({ resource: RESOURCE, issuer: 'auth.acme.test' })).toThrow(TypeError);
  expect(() => mcpAuth({ resource: '/mcp', issuer: ISSUER })).toThrow(TypeError);
  expect(() => mcpAuth({ resource: RESOURCE, issuer: ISSUER, metadataUrl: 'not an address' })).toThrow(TypeError);
});
