import { createHash } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import { mcpAuthServer, type McpAuthServerConfig } from './mcp-auth-server.js';
import { memoryKeys } from './testing.js';

const ISSUER = 'https://app.acme.test/oauth', RESOURCE = 'https://app.acme.test/mcp', CLIENT = 'https://assistant.test/oauth/client.json', REDIRECT = 'https://assistant.test/callback';
const SECRET = 'a-secret-of-32-characters-or-more', VERIFIER = 'v'.repeat(43), CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url');
const ASKED = { response_type: 'code', client_id: CLIENT, redirect_uri: REDIRECT, code_challenge: CHALLENGE, code_challenge_method: 'S256', state: 'st-1', scope: 'mcp offline_access', resource: RESOURCE };
afterEach(() => { vi.useRealTimers(); });

// The app around the server: who is signed in comes from a header, and an assistant's client document from this map.
function app(config: Partial<McpAuthServerConfig> = {}, documents: Record<string, unknown> = {}) {
  const fetched: string[] = [];
  const all: Record<string, unknown> = { [CLIENT]: { client_id: CLIENT, client_name: 'Kit Assistant', redirect_uris: [REDIRECT, 'http://127.0.0.1/callback', 'http://localhost/callback'] }, ...documents };
  const fetch: typeof globalThis.fetch = input => {
    const url = input instanceof Request ? input.url : input.toString();
    fetched.push(url);
    const document = all[url];
    return Promise.resolve(document instanceof Response ? document.clone() : document === undefined ? new Response(null, { status: 404 }) : Response.json(document));
  };
  const auth = mcpAuthServer({ issuer: ISSUER, resource: RESOURCE, secret: SECRET, keys: memoryKeys(), user: request => request.headers.get('x-user'), signInUrl: 'https://app.acme.test/login',
    name: 'Acme', scopes: ['mcp'], fetch, ...config });
  const handle = async (request: Request) => await auth.handle(request) ?? new Response(null, { status: 599 });
  // The consent page for a request, as the signed-in person's browser gets it.
  const ask = (query: Record<string, string> = ASKED, user: string | null = 'user-7') => handle(new Request(`${ISSUER}/authorize?${new URLSearchParams(query).toString()}`, user === null ? {} : { headers: { 'x-user': user } }));
  // The form of that page, posted back with a decision.
  const answer = async (consent: Response, decision = 'allow', user = 'user-7', change: Record<string, string> = {}, origin: string | null = 'https://app.acme.test') => {
    const fields = Object.fromEntries([...(await consent.text()).matchAll(/<input type="hidden" name="([^"]*)" value="([^"]*)">/gu)]
      .map(([, key = '', value = '']) => [key, value.replace(/&#(\d+);/gu, (_all, code: string) => String.fromCharCode(Number(code)))]));
    return handle(new Request(`${ISSUER}/authorize`, { method: 'POST', headers: { 'x-user': user, 'content-type': 'application/x-www-form-urlencoded', ...(origin === null ? {} : { origin }) },
      body: new URLSearchParams({ ...fields, decision, ...change }) }));
  };
  const token = async (form: Record<string, string>, init: RequestInit = {}) => {
    const response = await handle(new Request(`${ISSUER}/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form), ...init }));
    return { status: response.status, headers: Object.fromEntries(response.headers), body: await response.json() as Record<string, string> };
  };
  const landed = (response: Response) => Object.fromEntries(new URL(response.headers.get('location') ?? 'https://none.test').searchParams);
  const code = async (query: Record<string, string> = ASKED) => landed(await answer(await ask(query))).code ?? '';
  const exchange = (given: string, change: Record<string, string> = {}) => token({ grant_type: 'authorization_code', code: given, code_verifier: VERIFIER, client_id: CLIENT, redirect_uri: REDIRECT, resource: RESOURCE, ...change });
  const check = async (bearer?: string, server = auth) => {
    const who = await server.authorize(new Request(RESOURCE, { method: 'POST', headers: bearer === undefined ? {} : { authorization: `Bearer ${bearer}` } }));
    return who instanceof Response ? [who.status, who.headers.get('www-authenticate')] : who;
  };
  return { auth, fetched, handle, ask, answer, token, landed, code, exchange, check };
}

test('a person signs in through the server and the assistant gets a token the endpoint accepts, then a new one for the old', async () => {
  const { auth, handle, ask, answer, landed, exchange, token, check, fetched } = app();
  // What an assistant reads first: where the endpoint's sign-in server is, and what that server can do.
  expect(auth.metadataUrl).toBe('https://app.acme.test/.well-known/oauth-protected-resource/mcp');
  expect(await (await handle(new Request(auth.metadataUrl))).json()).toEqual({ resource: RESOURCE, authorization_servers: [ISSUER], bearer_methods_supported: ['header'], scopes_supported: ['mcp'] });
  expect(await (await handle(new Request('https://app.acme.test/.well-known/oauth-authorization-server/oauth'))).json()).toEqual({ issuer: ISSUER,
    authorization_endpoint: `${ISSUER}/authorize`, token_endpoint: `${ISSUER}/token`, response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true, scopes_supported: ['mcp', 'offline_access'] });
  expect(await check()).toEqual([401, `Bearer resource_metadata="${auth.metadataUrl}", scope="mcp"`]);

  // Someone who is not signed in to the app is sent to its sign-in page, with the way back. The assistant's document is not read for them.
  const stranger = await ask(ASKED, null), signIn = new URL(stranger.headers.get('location') ?? '');
  expect([stranger.status, signIn.origin + signIn.pathname]).toEqual([303, 'https://app.acme.test/login']);
  expect(signIn.searchParams.get('return_to')).toBe(`${ISSUER}/authorize?${new URLSearchParams(ASKED).toString()}`);
  expect(fetched).toEqual([]);

  // Signed in, they are asked. The page names the assistant and where they will be sent, and can be put in no frame.
  const consent = await ask();
  expect([consent.status, consent.headers.get('content-type'), consent.headers.get('x-frame-options'), consent.headers.get('cache-control')]).toEqual([200, 'text/html; charset=utf-8', 'DENY', 'no-store']);
  expect(consent.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
  const html = await consent.clone().text();
  for (const shown of ['Kit Assistant', 'assistant.test', 'Acme', `action="${ISSUER}/authorize"`, 'value="allow"', 'value="deny"']) expect(html).toContain(shown);
  expect(fetched).toEqual([CLIENT]);

  // They allow it, and go back to the assistant with a code and with who answered.
  const allowed = await answer(consent), back = landed(allowed);
  expect([allowed.status, (allowed.headers.get('location') ?? '').split('?')[0], back.state, back.iss, Object.keys(back).sort()]).toEqual([303, REDIRECT, 'st-1', ISSUER, ['code', 'iss', 'state']]);

  // The assistant exchanges the code, with the proof that it is the one that asked.
  const first = await exchange(back.code ?? '');
  expect(first).toMatchObject({ status: 200, headers: { 'cache-control': 'no-store', 'access-control-allow-origin': '*' }, body: { token_type: 'Bearer', expires_in: 900, scope: 'mcp offline_access' } });
  expect(await check(first.body.access_token)).toMatchObject({ subject: 'user-7', scopes: ['mcp', 'offline_access'], claims: { aud: RESOURCE, client: CLIENT } });
  // A code is good once.
  expect(await exchange(back.code ?? '')).toMatchObject({ status: 400, body: { error: 'invalid_grant' } });

  // The refresh token gives a new pair and is then spent.
  const renew = () => token({ grant_type: 'refresh_token', refresh_token: first.body.refresh_token ?? '', client_id: CLIENT });
  const second = await renew();
  expect(second).toMatchObject({ status: 200, body: { token_type: 'Bearer', scope: 'mcp offline_access' } });
  expect(second.body.refresh_token).not.toBe(first.body.refresh_token);
  expect(await check(second.body.access_token)).toMatchObject({ subject: 'user-7' });
  expect(await renew()).toMatchObject({ status: 400, body: { error: 'invalid_grant' } });
  // The assistant's document was read once for all of this.
  expect(fetched).toEqual([CLIENT]);
});

test('an assistant is known only by a document at its own address, and nobody is sent anywhere until it is', async () => {
  const other = 'https://other.test/client.json', doc = (client: Record<string, unknown>) => ({ client_id: other, client_name: 'Other', redirect_uris: ['https://other.test/cb'], ...client });
  const refused = async (id: string, document?: unknown, redirect = 'https://other.test/cb', config: Partial<McpAuthServerConfig> = {}) => {
    const { ask, fetched } = app(config, document === undefined ? {} : { [id]: document });
    const response = await ask({ ...ASKED, client_id: id, redirect_uri: redirect });
    return [response.status, response.headers.get('location'), fetched.length];
  };
  // An id that is not a plain HTTPS address with a path is not even asked for.
  for (const id of ['http://other.test/client.json', 'https://other.test', 'https://other.test/', 'https://other.test/client.json#x', 'https://user:pw@other.test/client.json',
    'https://other.test/a/../client.json', 'other', '', `https://other.test/${'x'.repeat(2048)}`]) expect([id.slice(0, 60), ...await refused(id, doc({ client_id: id }))]).toEqual([id.slice(0, 60), 400, null, 0]);
  // A document that is someone else's, incomplete, not there, redirected, too large or not JSON.
  for (const document of [doc({ client_id: 'https://evil.test/client.json' }), doc({ client_name: undefined }), doc({ redirect_uris: 'https://other.test/cb' }), doc({ redirect_uris: [7] }), undefined,
    new Response(null, { status: 302, headers: { location: CLIENT } }), new Response(`{"pad":"${'x'.repeat(65_537)}"}`), new Response('<html>')]) expect(await refused(other, document)).toEqual([400, null, 1]);
  // A way back the document does not list, to the letter.
  for (const redirect of ['https://other.test/cb/', 'https://other.test/cb?x=1', 'https://evil.test/cb', 'https://other.test.evil.test/cb', 'not an address', '']) {
    expect([redirect, ...await refused(other, doc({}), redirect)]).toEqual([redirect, 400, null, 1]);
  }
  // An app may name the assistants it lets in.
  expect(await refused(other, doc({}), 'https://other.test/cb', { clients: [CLIENT] })).toEqual([400, null, 0]);
  expect((await refused(other, doc({}), 'https://other.test/cb', { clients: [other] }))[0]).toBe(200);

  // A program on the person's own machine listens on whatever port is free, and the page warns about it.
  const { ask, fetched } = app();
  for (const redirect of ['http://127.0.0.1:53124/callback', 'http://localhost:3118/callback']) {
    const local = await ask({ ...ASKED, redirect_uri: redirect });
    expect([local.status, (await local.text()).includes('a program on this device')]).toEqual([200, true]);
  }
  expect((await ask({ ...ASKED, redirect_uri: 'http://127.0.0.1:53124/other' })).status).toBe(400);
  expect((await ask({ ...ASKED, redirect_uri: 'https://127.0.0.1:53124/callback' })).status).toBe(400);
  expect((await (await ask()).text()).includes('a program on this device')).toBe(false);
  expect(fetched).toEqual([CLIENT]);
});

test('a document that could not be read is not asked for again for a minute, and one that could for five', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const missing = 'https://gone.test/client.json', { ask, fetched } = app();
  const count = (id: string) => fetched.filter(url => url === id).length;
  for (let turn = 0; turn < 3; turn++) expect((await ask({ ...ASKED, client_id: missing })).status).toBe(400);
  for (let turn = 0; turn < 3; turn++) expect((await ask()).status).toBe(200);
  expect([count(missing), count(CLIENT)]).toEqual([1, 1]);
  vi.setSystemTime(Date.now() + 61_000);
  await ask({ ...ASKED, client_id: missing });
  await ask();
  expect([count(missing), count(CLIENT)]).toEqual([2, 1]);
  vi.setSystemTime(Date.now() + 300_000);
  await ask();
  expect(count(CLIENT)).toBe(2);
});

test('a request the assistant got wrong is answered to the assistant, with who answered', async () => {
  const { ask, landed } = app();
  const told = async (change: Record<string, string | undefined>) => {
    const all: Record<string, string | undefined> = { ...ASKED, ...change };
    const query = Object.fromEntries(Object.entries(all).flatMap(([key, value]): [string, string][] => (value === undefined ? [] : [[key, value]])));
    const response = await ask(query);
    return [response.status, (response.headers.get('location') ?? '').split('?')[0], landed(response)];
  };
  expect(await told({ response_type: 'token' })).toEqual([303, REDIRECT, { error: 'unsupported_response_type', state: 'st-1', iss: ISSUER }]);
  for (const change of [{ code_challenge: undefined }, { code_challenge_method: 'plain' }, { code_challenge_method: undefined }, { code_challenge: 'short' }]) {
    expect(await told(change)).toEqual([303, REDIRECT, { error: 'invalid_request', state: 'st-1', iss: ISSUER }]);
  }
  expect(await told({ resource: 'https://app.acme.test/other' })).toEqual([303, REDIRECT, { error: 'invalid_target', state: 'st-1', iss: ISSUER }]);
  expect(await told({ state: undefined, response_type: 'token' })).toEqual([303, REDIRECT, { error: 'unsupported_response_type', iss: ISSUER }]);
  // An assistant of the earlier revisions names no resource: there is only this one.
  expect((await told({ resource: undefined }))[0]).toBe(200);
});

test('consent is the answer of the person who was asked, to the question they were shown', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const { ask, answer, landed } = app({}, { [CLIENT]: { client_id: CLIENT, client_name: '<script>alert(1)</script> & "co"', redirect_uris: [REDIRECT, 'https://assistant.test/other'] } });
  // A name an assistant gives itself is shown as text.
  const html = await (await ask()).text();
  expect(html).toContain('&#60;script&#62;alert(1)&#60;/script&#62; &#38; &#34;co&#34;');
  expect(html).not.toContain('<script>');

  const denied = await answer(await ask(), 'deny');
  expect([denied.status, landed(denied)]).toEqual([303, { error: 'access_denied', state: 'st-1', iss: ISSUER }]);
  expect(landed(await answer(await ask(), 'anything else'))).toMatchObject({ error: 'access_denied' });
  const expired = async (response: Promise<Response>) => { const page = await response; return [page.status, page.headers.get('location'), (await page.text()).includes('expired')]; };
  // Another person's browser, a request changed after it was shown, a made-up consent, none at all.
  expect(await expired(answer(await ask(), 'allow', 'user-8'))).toEqual([400, null, true]);
  for (const change of [{ redirect_uri: 'https://assistant.test/other' }, { code_challenge: 'x'.repeat(43) }, { state: 'st-2' }, { scope: 'mcp' }, { consent: 'e30.made-up' }, { consent: '' }]) {
    expect([change, ...await expired(answer(await ask(), 'allow', 'user-7', change))]).toEqual([change, 400, null, true]);
  }
  // A form posted from another site's page, or from a page with no origin of its own.
  for (const origin of ['https://evil.test', 'null', 'https://app.acme.test.evil.test']) expect((await answer(await ask(), 'allow', 'user-7', {}, origin)).status).toBe(403);
  // A browser that sends no origin at all is judged by the consent alone.
  expect(landed(await answer(await ask(), 'allow', 'user-7', {}, null))).toMatchObject({ code: expect.any(String) as string });
  // Ten minutes after the question, the answer is too late.
  const late = await ask();
  vi.setSystemTime(Date.now() + 601_000);
  expect(await expired(answer(late))).toEqual([400, null, true]);
});

test('a code is exchanged only by the assistant that asked, with its proof, within a minute, and the token endpoint takes a form and nothing else', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const { code, exchange, token, handle } = app();
  for (const change of [{ code_verifier: 'w'.repeat(43) }, { code_verifier: '' }, { code_verifier: 'short' }, { client_id: 'https://other.test/client.json' }, { client_id: '' },
    { redirect_uri: 'https://assistant.test/other' }, { resource: 'https://app.acme.test/other' }, { code: 'made-up' }, { code: '' }]) {
    const given = await code();
    expect([change, await exchange(given, change)]).toEqual([change, expect.objectContaining({ status: 400, body: { error: 'invalid_grant' } })]);
    // A code that was tried is spent, right proof or not.
    if (!('code' in change)) expect((await exchange(given)).body).toEqual({ error: 'invalid_grant' });
  }
  // Neither the address it came back to nor the resource has to be said again.
  expect((await token({ grant_type: 'authorization_code', code: await code(), code_verifier: VERIFIER, client_id: CLIENT })).status).toBe(200);
  const stale = await code();
  vi.setSystemTime(Date.now() + 61_000);
  expect((await exchange(stale)).body).toEqual({ error: 'invalid_grant' });

  expect((await token({ grant_type: 'client_credentials', client_id: CLIENT })).body).toEqual({ error: 'unsupported_grant_type' });
  expect((await token({ grant_type: 'password', username: 'a', password: 'b' })).body).toEqual({ error: 'unsupported_grant_type' });
  const fresh = await code();
  expect((await token({}, { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ grant_type: 'authorization_code', code: fresh, code_verifier: VERIFIER, client_id: CLIENT }) })).body).toEqual({ error: 'invalid_request' });
  expect((await handle(new Request(`${ISSUER}/token?grant_type=authorization_code&code=${fresh}&code_verifier=${VERIFIER}&client_id=${encodeURIComponent(CLIENT)}`))).status).toBe(400);
  expect((await exchange(fresh)).status).toBe(200);
  const preflight = await handle(new Request(`${ISSUER}/token`, { method: 'OPTIONS' }));
  expect([preflight.status, preflight.headers.get('access-control-allow-origin'), preflight.headers.get('access-control-allow-methods')]).toEqual([204, '*', 'POST']);

  // A refresh token is for the assistant it was given to, and lasts thirty days from its last use.
  const { body: { refresh_token: refresh = '' } } = await exchange(await code());
  expect((await token({ grant_type: 'refresh_token', refresh_token: refresh, client_id: 'https://other.test/client.json' })).body).toEqual({ error: 'invalid_grant' });
  expect((await token({ grant_type: 'refresh_token', refresh_token: refresh, client_id: CLIENT })).body).toEqual({ error: 'invalid_grant' });
  const { body: { refresh_token: kept = '' } } = await exchange(await code());
  // A code is not a refresh token, which would let it be exchanged with no proof, nor the other way round.
  expect((await token({ grant_type: 'refresh_token', refresh_token: await code(), client_id: CLIENT })).body).toEqual({ error: 'invalid_grant' });
  expect((await token({ grant_type: 'authorization_code', code: kept, code_verifier: VERIFIER, client_id: CLIENT })).body).toEqual({ error: 'invalid_grant' });
  vi.setSystemTime(Date.now() + 29 * 86_400_000);
  const { body: { refresh_token: renewed = '' } } = await token({ grant_type: 'refresh_token', refresh_token: (await exchange(await code())).body.refresh_token ?? '', client_id: CLIENT });
  vi.setSystemTime(Date.now() + 31 * 86_400_000);
  expect((await token({ grant_type: 'refresh_token', refresh_token: renewed, client_id: CLIENT })).body).toEqual({ error: 'invalid_grant' });
});

test('the endpoint accepts only this server\'s own access tokens, for itself, until they expire', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const { auth, ask, code, exchange, check } = app();
  const { body: { access_token: access = '', refresh_token: refresh = '' } } = await exchange(await code());
  expect(await check(access)).toMatchObject({ subject: 'user-7' });
  const [body = '', signature = ''] = access.split('.'), invalid = [401, `Bearer resource_metadata="${auth.metadataUrl}", scope="mcp", error="invalid_token"`];
  const admin = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as object, sub: 'admin' })).toString('base64url');
  // The consent a person's browser holds is signed with the same secret, and is still no access token. Nor is a refresh token.
  const consent = /name="consent" value="([^"]+)"/u.exec(await (await ask()).text())?.[1] ?? '';
  expect(consent).toMatch(/^[\w-]+\.[\w-]+$/u);
  for (const forged of [`${admin}.${signature}`, `${body}.${signature.slice(0, -1)}x`, `${body}.`, body, `.${signature}`, consent, refresh, 'made-up']) expect([forged.slice(0, 12), await check(forged)]).toEqual([forged.slice(0, 12), invalid]);
  // The same app's other endpoint, and an app with another secret, sign their own.
  const elsewhere = app({ resource: 'https://app.acme.test/other' }), stranger = app({ secret: 'another-secret-of-32-characters-or-more' });
  expect((await check(access, elsewhere.auth) as unknown[])[0]).toBe(401);
  expect((await check(access, stranger.auth) as unknown[])[0]).toBe(401);
  expect(await check((await stranger.exchange(await stranger.code())).body.access_token)).toEqual(invalid);
  // An endpoint that asks for more than the token carries says so.
  const strict = app({ scopes: ['mcp', 'files:write'] });
  expect(await check(access, strict.auth)).toEqual([403, `Bearer resource_metadata="${auth.metadataUrl}", scope="mcp files:write", error="insufficient_scope"`]);
  vi.setSystemTime(Date.now() + 899_000);
  expect(await check(access)).toMatchObject({ subject: 'user-7' });
  vi.setSystemTime(Date.now() + 2000);
  expect(await check(access)).toEqual(invalid);
});

test('settings that would not be safe are refused when they are given, and other addresses are not this server\'s', async () => {
  const config = (change: Partial<McpAuthServerConfig>) => () => app(change);
  for (const issuer of ['http://app.acme.test/oauth', 'https://app.acme.test/oauth?x=1', 'https://app.acme.test/oauth#x']) expect(config({ issuer })).toThrow(new TypeError('issuer_invalid'));
  for (const secret of ['', 'short', undefined as unknown as string]) expect(config({ secret })).toThrow(new TypeError('secret_short'));
  expect(config({ signInUrl: '/login' })).toThrow(new TypeError('sign_in_url_invalid'));
  expect(config({ scopes: ['two words'] })).toThrow(new TypeError('scope_invalid'));
  // A developer's own machine has no certificate.
  const local = app({ issuer: 'http://127.0.0.1:3000', resource: 'http://127.0.0.1:3000/mcp' });
  expect((await local.auth.handle(new Request('http://127.0.0.1:3000/.well-known/oauth-authorization-server')))?.status).toBe(200);
  const { auth } = app();
  for (const [method, path] of [['GET', '/'], ['GET', '/oauth'], ['GET', '/mcp'], ['POST', '/.well-known/oauth-authorization-server/oauth'], ['GET', '/.well-known/oauth-authorization-server'],
    ['DELETE', '/oauth/authorize'], ['GET', '/oauth/authorize/x']] as const) expect([path, await auth.handle(new Request(`https://app.acme.test${path}`, { method }))]).toEqual([path, null]);
});
