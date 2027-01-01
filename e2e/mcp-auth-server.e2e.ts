import { Client, StreamableHTTPClientTransport, UnauthorizedError, type OAuthClientProvider } from '@modelcontextprotocol/client';
import { expect, onTestFinished, test } from 'vitest';
import { mcpHandler } from '0-integrations/mcp';
import { mcpAuthServer, type McpAuthServer } from '0-integrations/mcp-auth-server';
import { memoryKeys } from '0-integrations/testing';
import type { AgentTool } from '0-integrations/tools';
import { serve } from './support/serve.js';
import { loopbackFetch } from './support/world.js';

const ASSISTANT = 'https://assistant.kit.test/oauth/client.json', REDIRECT = 'http://127.0.0.1:9/callback';

test('an assistant signs a person in through the app\'s own sign-in server, with nothing registered beforehand, and is then given that person\'s tools', async () => {
  const mcp = mcpHandler({ name: 'kit-app', version: '1.0.0' });
  const toolsOf = (subject: string): AgentTool[] => [{ name: 'whoami', kind: 'read', description: 'Who this is.', inputSchema: { type: 'object', properties: {} },
    execute: () => Promise.resolve({ subject }) }];
  // The server's address is known once it listens, and the routes need what is made from it.
  const made: { auth?: McpAuthServer } = {}, documents: string[] = [];
  // The whole app, as an adopter writes it: the sign-in server's addresses first, then the endpoint.
  const app = await serve(async request => {
    const { auth } = made;
    if (!auth) return new Response(null, { status: 503 });
    const answered = await auth.handle(request);
    if (answered) return answered;
    if (new URL(request.url).pathname !== '/mcp') return new Response(null, { status: 404 });
    const who = await auth.authorize(request);
    return who instanceof Response ? who : mcp(request, toolsOf(who.subject));
  });
  onTestFinished(() => app.close());
  const resource = `${app.url}/mcp`;
  const auth = made.auth = mcpAuthServer({ issuer: app.url, resource, secret: 'kit-secret-of-32-characters-or-more', keys: memoryKeys(), signInUrl: `${app.url}/login`, name: 'Kit app', scopes: ['mcp'],
    // The app's own session: a cookie its sign-in page sets.
    user: request => /(?:^|; )session=([\w-]+)/u.exec(request.headers.get('cookie') ?? '')?.[1] ?? null,
    // The assistant publishes who it is at its own address, which this test stands in for.
    fetch: input => {
      const url = input instanceof Request ? input.url : input.toString();
      documents.push(url);
      return Promise.resolve(url === ASSISTANT ? Response.json({ client_id: ASSISTANT, client_name: 'Kit Assistant', redirect_uris: ['http://127.0.0.1/callback'], token_endpoint_auth_method: 'none' })
        : new Response(null, { status: 404 }));
    } });

  // What the assistant keeps between the steps. It starts with nothing but the endpoint's address and its own published id.
  const kept: { client?: unknown; tokens?: unknown; verifier?: string; consent?: URL } = {};
  const held = () => kept.tokens as { access_token?: string; refresh_token?: string } | undefined;
  const provider: OAuthClientProvider = { redirectUrl: REDIRECT, clientMetadataUrl: ASSISTANT,
    clientMetadata: { client_name: 'Kit Assistant', redirect_uris: [REDIRECT], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' },
    clientInformation: () => kept.client as ReturnType<OAuthClientProvider['clientInformation']>, saveClientInformation: client => { kept.client = client; },
    tokens: () => kept.tokens as ReturnType<OAuthClientProvider['tokens']>, saveTokens: tokens => { kept.tokens = tokens; },
    saveCodeVerifier: verifier => { kept.verifier = verifier; }, codeVerifier: () => kept.verifier ?? '',
    // A renewal that is refused makes an assistant forget its tokens and ask the person again.
    invalidateCredentials: what => { if (what === 'tokens' || what === 'all') delete kept.tokens; },
    redirectToAuthorization: url => { kept.consent = url; } };
  const connect = () => {
    const transport = new StreamableHTTPClientTransport(new URL(resource), { authProvider: provider, fetch: loopbackFetch });
    const client = new Client({ name: 'kit-client', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
    return { transport, client, connected: client.connect(transport) };
  };

  // 1. With no token the endpoint says where to sign in. The assistant finds the server and sends the person to it, naming itself by its address.
  const first = connect();
  await expect(first.connected).rejects.toThrow(UnauthorizedError);
  expect(Object.fromEntries(kept.consent?.searchParams ?? [])).toMatchObject({ client_id: ASSISTANT, redirect_uri: REDIRECT, resource, code_challenge_method: 'S256', response_type: 'code' });
  expect((kept.consent?.origin ?? '') + (kept.consent?.pathname ?? '')).toBe(`${app.url}/authorize`);

  // 2. The person's browser. Not signed in to the app, they are sent to its sign-in page, and from there back.
  const browser = (url: string | URL, init: RequestInit = {}) => loopbackFetch(url, { ...init, headers: { cookie: 'session=user-7', ...init.headers as Record<string, string> } });
  const stranger = await loopbackFetch(kept.consent ?? '');
  const signIn = new URL(stranger.headers.get('location') ?? '');
  expect([stranger.status, signIn.origin + signIn.pathname, documents]).toEqual([303, `${app.url}/login`, []]);
  // 3. Signed in, they are asked, and allow it.
  const page = await browser(signIn.searchParams.get('return_to') ?? '');
  const html = await page.text();
  expect([page.status, html.includes('Kit Assistant'), html.includes('a program on this device')]).toEqual([200, true, true]);
  const fields = [...html.matchAll(/<input type="hidden" name="([^"]*)" value="([^"]*)">/gu)]
    .map(([, key = '', value = '']): [string, string] => [key, value.replace(/&#(\d+);/gu, (_all, code: string) => String.fromCharCode(Number(code)))]);
  const allowed = await browser(/<form method="post" action="([^"]+)"/u.exec(html)?.[1] ?? '', { method: 'POST', body: new URLSearchParams([...fields, ['decision', 'allow']]),
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: app.url } });
  const landed = new URL(allowed.headers.get('location') ?? '');
  expect([allowed.status, landed.origin + landed.pathname, landed.searchParams.get('iss')]).toEqual([303, REDIRECT, app.url]);

  // 4. The assistant exchanges the code and is served, with the tools of the person who signed in.
  await first.transport.finishAuth(landed.searchParams);
  const second = connect();
  await second.connected;
  expect(await second.client.callTool({ name: 'whoami', arguments: {} })).toMatchObject({ content: [{ type: 'text', text: '{"subject":"user-7"}' }] });
  await second.client.close();
  // Its document was read once, and nothing was registered: the server keeps no list of assistants.
  expect(documents).toEqual([ASSISTANT]);

  // 5. Later the assistant renews its token by itself, and the old refresh token is spent.
  const renew = () => loopbackFetch(`${app.url}/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: held()?.refresh_token ?? '', client_id: ASSISTANT, resource }) });
  const renewed = await renew(), { access_token: access } = await renewed.json() as { access_token: string };
  expect(renewed.status).toBe(200);
  expect(await auth.authorize(new Request(resource, { headers: { authorization: `Bearer ${access}` } }))).toMatchObject({ subject: 'user-7', scopes: ['mcp', 'offline_access'] });
  expect((await renew()).status).toBe(400);

  // 6. The person removes the assistant in the app's settings. It is out at its next request, before its token's time is over, and can only ask to sign in again.
  const who = await auth.authorize(new Request(resource, { headers: { authorization: `Bearer ${access}` } }));
  if (who instanceof Response) throw new Error('not signed in');
  await auth.signOut('user-7', String(who.claims.client));
  kept.tokens = { ...held(), access_token: access };
  const before = kept.consent;
  await expect(connect().connected).rejects.toThrow(UnauthorizedError);
  expect([kept.consent === before, kept.consent?.pathname, kept.tokens]).toEqual([false, '/authorize', undefined]);
}, 30_000);

test('an assistant that publishes no document registers itself, and a person lets it in like any other', async () => {
  const mcp = mcpHandler({ name: 'kit-app', version: '1.0.0' }), made: { auth?: McpAuthServer } = {}, paths: string[] = [];
  const app = await serve(async request => {
    const { auth } = made, { pathname } = new URL(request.url);
    paths.push(pathname);
    if (!auth) return new Response(null, { status: 503 });
    const answered = await auth.handle(request);
    if (answered) return answered;
    if (pathname !== '/mcp') return new Response(null, { status: 404 });
    const who = await auth.authorize(request);
    return who instanceof Response ? who : mcp(request, [{ name: 'whoami', kind: 'read', description: 'Who this is.', inputSchema: { type: 'object', properties: {} }, execute: () => Promise.resolve({ subject: who.subject }) }]);
  });
  onTestFinished(() => app.close());
  const resource = `${app.url}/mcp`;
  made.auth = mcpAuthServer({ issuer: app.url, resource, secret: 'kit-secret-of-32-characters-or-more', keys: memoryKeys(), signInUrl: `${app.url}/login`, name: 'Kit app', registration: [REDIRECT],
    user: () => 'user-7', caller: () => '203.0.113.7', fetch: () => Promise.reject(new Error('nothing to read')) });
  const kept: { client?: unknown; tokens?: unknown; verifier?: string; consent?: URL } = {};
  const provider: OAuthClientProvider = { redirectUrl: REDIRECT,
    clientMetadata: { client_name: 'Older Assistant', redirect_uris: [REDIRECT], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' },
    clientInformation: () => kept.client as ReturnType<OAuthClientProvider['clientInformation']>, saveClientInformation: client => { kept.client = client; },
    tokens: () => kept.tokens as ReturnType<OAuthClientProvider['tokens']>, saveTokens: tokens => { kept.tokens = tokens; },
    saveCodeVerifier: verifier => { kept.verifier = verifier; }, codeVerifier: () => kept.verifier ?? '', redirectToAuthorization: url => { kept.consent = url; } };
  const connect = () => {
    const transport = new StreamableHTTPClientTransport(new URL(resource), { authProvider: provider, fetch: loopbackFetch }), client = new Client({ name: 'kit-client', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
    return { transport, client, connected: client.connect(transport) };
  };
  const first = connect();
  await expect(first.connected).rejects.toThrow(UnauthorizedError);
  expect(paths).toContain('/register');
  const html = await (await loopbackFetch(kept.consent ?? '')).text();
  expect([html.includes('Older Assistant'), html.includes('nobody has checked it')]).toEqual([true, true]);
  const fields = [...html.matchAll(/<input type="hidden" name="([^"]*)" value="([^"]*)">/gu)].map(([, key = '', value = '']): [string, string] => [key, value.replace(/&#(\d+);/gu, (_all, code: string) => String.fromCharCode(Number(code)))]);
  const allowed = await loopbackFetch(`${app.url}/authorize`, { method: 'POST', body: new URLSearchParams([...fields, ['decision', 'allow']]), headers: { 'content-type': 'application/x-www-form-urlencoded', origin: app.url } });
  await first.transport.finishAuth(new URL(allowed.headers.get('location') ?? '').searchParams);
  const second = connect();
  await second.connected;
  expect(await second.client.callTool({ name: 'whoami', arguments: {} })).toMatchObject({ content: [{ type: 'text', text: '{"subject":"user-7"}' }] });
  await second.client.close();
}, 30_000);
