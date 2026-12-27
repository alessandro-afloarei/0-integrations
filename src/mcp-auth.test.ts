import { createHmac, generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import { mcpAuth, type McpAuthConfig } from './mcp-auth.js';

const RESOURCE = 'https://app.acme.test/mcp', ISSUER = 'https://auth.acme.test';
const urlOf = (input: Parameters<typeof fetch>[0]) => (input instanceof Request ? input.url : input.toString());
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const ec = () => generateKeyPairSync('ec', { namedCurve: 'P-256' }), rsa = (modulusLength = 2048) => generateKeyPairSync('rsa', { modulusLength });
const jwk = (key: KeyObject, kid: string) => ({ ...key.export({ format: 'jwk' }), kid, use: 'sig' });
// A token as an authorization server signs one, for this resource unless the claims say otherwise.
function token(key: KeyObject, claims: Record<string, unknown> = {}, header: Record<string, unknown> = {}) {
  const alg = key.asymmetricKeyType === 'rsa' ? 'RS256' : 'ES256';
  const signed = `${encode({ alg, kid: 'k1', typ: 'at+jwt', ...header })}.${encode({ iss: ISSUER, aud: RESOURCE, sub: 'user-7', exp: Math.floor(Date.now() / 1000) + 300, scope: 'mcp', ...claims })}`;
  return `${signed}.${sign('sha256', Buffer.from(signed), alg === 'ES256' ? { key, dsaEncoding: 'ieee-p1363' } : key).toString('base64url')}`;
}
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
  // The keys were read once, through the issuer's own metadata.
  expect(asked).toEqual([`${ISSUER}/.well-known/oauth-authorization-server`, `${ISSUER}/keys`]);
});

test('a token is refused when anything about it is off, and one that lacks a scope is told which', async () => {
  const { privateKey, publicKey } = ec(), other = ec(), weak = rsa(1024);
  const { fetch } = issuer(() => [jwk(publicKey, 'k1'), jwk(weak.publicKey, 'weak')]);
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
  };
  for (const [what, given] of Object.entries(bad)) {
    expect([what, ...await refusal(await ask(auth, given)) as unknown[]].slice(0, 3)).toEqual([what, 401, expect.stringContaining(given === '' ? 'resource_metadata=' : 'error="invalid_token"')]);
  }
  expect(await ask(auth, good)).toMatchObject({ subject: 'user-7' });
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
  // A document that names another issuer is not this issuer's.
  await expect(ask(mcpAuth(config(issuer(() => [], undefined, { issuer: 'https://evil.test' }).fetch)), token(privateKey))).rejects.toThrow(new TypeError('issuer_metadata_invalid: auth.acme.test'));
  await expect(ask(mcpAuth(config(issuer(() => [], undefined, { jwks_uri: `${ISSUER}/missing` }).fetch)), token(privateKey))).rejects.toThrow(new TypeError('issuer_keys_invalid: auth.acme.test'));
  await expect(ask(mcpAuth(config(() => Promise.reject(new Error('network down')))), token(privateKey))).rejects.toThrow('network down');
});
