import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { Client, StreamableHTTPClientTransport, UnauthorizedError, type OAuthClientProvider } from '@modelcontextprotocol/client';
import { expect, onTestFinished, test } from 'vitest';
import { mcpHandler } from '0-integrations/mcp';
import { mcpAuth, type McpAuth } from '0-integrations/mcp-auth';
import type { AgentTool } from '0-integrations/tools';
import { serve } from './support/serve.js';
import { loopbackFetch } from './support/world.js';

const REDIRECT = 'http://127.0.0.1:9/callback';

// An authorization server as an identity provider is one: its metadata, client registration, the consent of one signed-in user, PKCE, and signed tokens.
async function authorizationServer(user: string) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const codes = new Map<string, { challenge: string; resource: string; scope: string; redirect: string; client: string }>();
  const seen: { path: string; query: Record<string, string> }[] = [], clients = new Set<string>();
  const server = await serve(async request => {
    const { pathname, searchParams, origin } = new URL(request.url);
    const form = request.method === 'POST' && pathname === '/token' ? new URLSearchParams(await request.text()) : searchParams;
    seen.push({ path: pathname, query: Object.fromEntries(form) });
    if (pathname === '/.well-known/oauth-authorization-server') {
      return Response.json({ issuer: origin, authorization_endpoint: `${origin}/authorize`, token_endpoint: `${origin}/token`, registration_endpoint: `${origin}/register`,
        jwks_uri: `${origin}/keys`, response_types_supported: ['code'], grant_types_supported: ['authorization_code'], code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'], authorization_response_iss_parameter_supported: true, scopes_supported: ['mcp'] });
    }
    if (pathname === '/keys') return Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', use: 'sig', alg: 'ES256' }] });
    if (pathname === '/register') {
      const client = randomUUID();
      clients.add(client);
      return Response.json({ ...await request.json() as object, client_id: client }, { status: 201 });
    }
    if (pathname === '/authorize') {
      const code = randomUUID(), redirect = new URL(form.get('redirect_uri') ?? '');
      if (!clients.has(form.get('client_id') ?? '') || form.get('code_challenge_method') !== 'S256') return new Response(null, { status: 400 });
      codes.set(code, { challenge: form.get('code_challenge') ?? '', resource: form.get('resource') ?? '', scope: form.get('scope') ?? '', redirect: redirect.href, client: form.get('client_id') ?? '' });
      for (const [name, value] of [['code', code], ['state', form.get('state') ?? ''], ['iss', origin]] as const) redirect.searchParams.set(name, value);
      return new Response(null, { status: 302, headers: { location: redirect.href } });
    }
    if (pathname === '/token') {
      const grant = codes.get(form.get('code') ?? '');
      codes.delete(form.get('code') ?? '');
      const proven = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url');
      if (!grant || grant.challenge !== proven || grant.redirect !== form.get('redirect_uri') || grant.client !== form.get('client_id')) return Response.json({ error: 'invalid_grant' }, { status: 400 });
      const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url'), now = Math.floor(Date.now() / 1000);
      // The resource the client asked for becomes the token's audience.
      const signed = `${encode({ alg: 'ES256', kid: 'k1', typ: 'at+jwt' })}.${encode({ iss: origin, aud: grant.resource, sub: user, scope: grant.scope, iat: now, exp: now + 300 })}`;
      return Response.json({ access_token: `${signed}.${sign('sha256', Buffer.from(signed), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`,
        token_type: 'Bearer', expires_in: 300, scope: grant.scope });
    }
    return new Response(null, { status: 404 });
  });
  return { ...server, seen };
}

test('an MCP client that knows nothing but the endpoint\'s address signs its user in with OAuth and is then given that user\'s tools', async () => {
  const issuer = await authorizationServer('user-7');
  const mcp = mcpHandler({ name: 'kit-app', version: '1.0.0' });
  // The endpoint's address is known once its server listens, and the routes need what is made from it.
  const made: { auth?: McpAuth } = {};
  const toolsOf = (subject: string): AgentTool[] => [{ name: 'whoami', kind: 'read', description: 'Who this is.', inputSchema: { type: 'object', properties: {} },
    execute: () => Promise.resolve({ subject }) }];
  // The app's two routes, as an adopter writes them.
  const app = await serve(async request => {
    const { pathname } = new URL(request.url);
    const { auth } = made;
    if (!auth) return new Response(null, { status: 503 });
    if (request.method === 'GET' && pathname === new URL(auth.metadataUrl).pathname) return auth.metadata();
    if (pathname !== '/mcp') return new Response(null, { status: 404 });
    const who = await auth.authorize(request);
    return who instanceof Response ? who : mcp(request, toolsOf(who.subject));
  });
  onTestFinished(async () => { await Promise.all([app.close(), issuer.close()]); });
  const resource = `${app.url}/mcp`;
  const auth = made.auth = mcpAuth({ resource, issuer: issuer.url, scopes: ['mcp'], fetch: loopbackFetch });
  expect(auth.metadataUrl).toBe(`${app.url}/.well-known/oauth-protected-resource/mcp`);

  // What the client keeps between the steps of a sign-in. It starts with nothing: no client id, no token.
  const kept: { client?: unknown; tokens?: unknown; verifier?: string; consent?: URL } = {};
  const provider: OAuthClientProvider = { redirectUrl: REDIRECT,
    clientMetadata: { client_name: 'Kit assistant', redirect_uris: [REDIRECT], grant_types: ['authorization_code'], response_types: ['code'], token_endpoint_auth_method: 'none' },
    clientInformation: () => kept.client as ReturnType<OAuthClientProvider['clientInformation']>, saveClientInformation: client => { kept.client = client; },
    tokens: () => kept.tokens as ReturnType<OAuthClientProvider['tokens']>, saveTokens: tokens => { kept.tokens = tokens; },
    saveCodeVerifier: verifier => { kept.verifier = verifier; }, codeVerifier: () => kept.verifier ?? '',
    redirectToAuthorization: url => { kept.consent = url; } };
  const connect = () => {
    const transport = new StreamableHTTPClientTransport(new URL(resource), { authProvider: provider, fetch: loopbackFetch });
    const client = new Client({ name: 'kit-client', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
    return { transport, client, connected: client.connect(transport) };
  };

  // 1. The first request has no token. The endpoint answers 401 with where its metadata is, and the client follows it to the authorization server, registers, and asks for consent.
  const first = connect();
  await expect(first.connected).rejects.toThrow(UnauthorizedError);
  const plain = await loopbackFetch(resource, { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } });
  expect([plain.status, plain.headers.get('www-authenticate')]).toEqual([401, `Bearer resource_metadata="${auth.metadataUrl}", scope="mcp"`]);
  expect(issuer.seen.map(({ path }) => path)).toEqual(['/.well-known/oauth-authorization-server', '/register']);
  // The resource the token is asked for is the endpoint's own address, and PKCE is used.
  expect(Object.fromEntries(kept.consent?.searchParams ?? [])).toMatchObject({ resource, scope: 'mcp', code_challenge_method: 'S256', response_type: 'code', redirect_uri: REDIRECT });

  // 2. The user consents: the authorization server sends them back with a code, which the client exchanges for a token.
  const back = await loopbackFetch(kept.consent ?? '');
  const landed = new URL(back.headers.get('location') ?? '');
  expect([back.status, landed.origin + landed.pathname, landed.searchParams.get('iss')]).toEqual([302, REDIRECT, issuer.url]);
  await first.transport.finishAuth(landed.searchParams);
  expect(issuer.seen.at(-1)).toMatchObject({ path: '/token', query: { grant_type: 'authorization_code', resource, redirect_uri: REDIRECT } });

  // 3. With the token the client is served, and its tools are those of the user who signed in.
  const second = connect();
  await second.connected;
  expect((await second.client.listTools()).tools.map(({ name }) => name)).toEqual(['whoami']);
  expect(await second.client.callTool({ name: 'whoami', arguments: {} })).toMatchObject({ content: [{ type: 'text', text: '{"subject":"user-7"}' }] });
  // The endpoint read the issuer's keys itself, once.
  expect(issuer.seen.filter(({ path }) => path === '/keys')).toHaveLength(1);
  await second.client.close();

  // 4. A token of this issuer for another resource is not a token for this endpoint.
  const { access_token: token = '' } = kept.tokens as { access_token?: string };
  const other = mcpAuth({ resource: `${app.url}/other`, issuer: issuer.url, fetch: loopbackFetch });
  const refused = await other.authorize(new Request(`${app.url}/other`, { headers: { authorization: `Bearer ${token}` } }));
  expect(refused instanceof Response ? [refused.status, refused.headers.get('www-authenticate')] : refused).toEqual([401, expect.stringContaining('error="invalid_token"')]);
}, 30_000);
