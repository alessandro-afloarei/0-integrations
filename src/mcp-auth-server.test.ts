import { createHash, createHmac } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import { mcpAuthServer, type McpAuthServerConfig } from './mcp-auth-server.js';
import { memoryKeys } from './testing.js';

const ISSUER = 'https://app.acme.test/oauth', RESOURCE = 'https://app.acme.test/mcp', CLIENT = 'https://assistant.test/oauth/client.json', REDIRECT = 'https://assistant.test/callback';
const SECRET = 'a-secret-of-32-characters-or-more', VERIFIER = 'v'.repeat(43), CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url');
const ASKED = { response_type: 'code', client_id: CLIENT, redirect_uri: REDIRECT, code_challenge: CHALLENGE, code_challenge_method: 'S256', state: 'st-1', scope: 'mcp offline_access', resource: RESOURCE };
const DOCUMENT = { client_id: CLIENT, client_name: 'Kit Assistant', redirect_uris: [REDIRECT, 'http://127.0.0.1/callback', 'http://localhost/callback'] };
afterEach(() => { vi.useRealTimers(); });

// The app around the server: who is signed in comes from a header, and an assistant's client document from this map.
function app(config: Partial<McpAuthServerConfig> = {}, documents: Record<string, unknown> = {}) {
  const fetched: string[] = [], inits: (RequestInit | undefined)[] = [];
  const all: Record<string, unknown> = { [CLIENT]: DOCUMENT, ...documents };
  const fetch: typeof globalThis.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : input.toString();
    fetched.push(url);
    inits.push(init);
    const document = typeof all[url] === 'function' ? (all[url] as () => unknown)() : all[url];
    return Promise.resolve(document instanceof Response ? document.clone() : document === undefined ? new Response(null, { status: 404 }) : Response.json(document));
  };
  // Where this server answers and what it is for, which a case may change.
  const issuer = (config.issuer ?? ISSUER).replace(/\/$/u, ''), resource = config.resource ?? RESOURCE;
  const auth = mcpAuthServer({ issuer: ISSUER, resource: RESOURCE, secret: SECRET, keys: memoryKeys(), user: request => request.headers.get('x-user'), signInUrl: 'https://app.acme.test/login',
    name: 'Acme', scopes: ['mcp'], fetch, ...config });
  const handle = async (request: Request) => await auth.handle(request) ?? new Response(null, { status: 599 });
  // The consent page for a request, as the signed-in person's browser gets it.
  const ask = (query: Record<string, string> | string = ASKED, user: string | null = 'user-7') =>
    handle(new Request(`${issuer}/authorize?${typeof query === 'string' ? query : new URLSearchParams(query).toString()}`, user === null ? {} : { headers: { 'x-user': user } }));
  const fieldsOf = (html: string) => Object.fromEntries([...html.matchAll(/<input type="hidden" name="([^"]*)" value="([^"]*)">/gu)]
    .map(([, key = '', value = '']) => [key, value.replace(/&#(\d+);/gu, (_all, code: string) => String.fromCharCode(Number(code)))]));
  // The form of that page, posted back with a decision.
  const answer = async (consent: Response, decision = 'allow', user = 'user-7', change: Record<string, string> = {}, origin: string | null = 'https://app.acme.test', server = handle) =>
    server(new Request(`${issuer}/authorize`, { method: 'POST', headers: { 'x-user': user, 'content-type': 'application/x-www-form-urlencoded', ...(origin === null ? {} : { origin }) },
      body: new URLSearchParams({ ...fieldsOf(await consent.text()), decision, ...change }) }));
  const token = async (form: Record<string, string> | string, init: RequestInit = {}) => {
    const response = await handle(new Request(`${issuer}/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: typeof form === 'string' ? form : new URLSearchParams(form), ...init }));
    return { status: response.status, headers: Object.fromEntries(response.headers), body: await response.json() as Record<string, string> };
  };
  const landed = (response: Response) => Object.fromEntries(new URL(response.headers.get('location') ?? 'https://none.test').searchParams);
  const code = async (query: Record<string, string> = ASKED) => landed(await answer(await ask(query))).code ?? '';
  const exchange = (given: string, change: Record<string, string> = {}) => token({ grant_type: 'authorization_code', code: given, code_verifier: VERIFIER, client_id: CLIENT, redirect_uri: REDIRECT, resource, ...change });
  const renew = (refresh: string, client = CLIENT) => token({ grant_type: 'refresh_token', refresh_token: refresh, client_id: client });
  const check = async (bearer?: string, server = auth) => {
    const who = await server.authorize(new Request(resource, { method: 'POST', headers: bearer === undefined ? {} : { authorization: `Bearer ${bearer}` } }));
    return who instanceof Response ? [who.status, who.headers.get('www-authenticate')] : who;
  };
  const revoke = async (form: Record<string, string> | string, init: RequestInit = {}) => {
    const response = await handle(new Request(`${issuer}/revoke`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: typeof form === 'string' ? form : new URLSearchParams(form), ...init }));
    return [response.status, await response.text()];
  };
  const register = async (body: unknown, init: RequestInit = {}) => {
    const response = await handle(new Request(`${issuer}/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body), ...init }));
    return { status: response.status, body: await response.json().catch(() => null) as Record<string, unknown> | null };
  };
  return { auth, revoke, register, fetched, inits, handle, ask, answer, fieldsOf, token, landed, code, exchange, renew, check };
}
// What a person reads on a page: its text, without the form's hidden fields.
const read = async (response: Response) => (await response.text()).replace(/<form[\s\S]*<\/form>/u, '').replace(/<style>[\s\S]*<\/style>/u, '').replace(/<[^>]+>/gu, ' ').replace(/\s+/gu, ' ').trim();
const refusal = async (response: Response) => [response.status, response.headers.get('location'), await read(response)];

test('a person signs in through the server and the assistant gets a token the endpoint accepts, then a new one for the old', async () => {
  const { auth, handle, ask, answer, landed, exchange, renew, check, fetched } = app();
  // What an assistant reads first: where the endpoint's sign-in server is, and what that server can do.
  expect(auth.metadataUrl).toBe('https://app.acme.test/.well-known/oauth-protected-resource/mcp');
  expect(await (await handle(new Request(auth.metadataUrl))).json()).toEqual({ resource: RESOURCE, authorization_servers: [ISSUER], bearer_methods_supported: ['header'], scopes_supported: ['mcp'] });
  const metadata = await handle(new Request('https://app.acme.test/.well-known/oauth-authorization-server/oauth'));
  expect(await metadata.json()).toEqual({ issuer: ISSUER,
    authorization_endpoint: `${ISSUER}/authorize`, token_endpoint: `${ISSUER}/token`, revocation_endpoint: `${ISSUER}/revoke`, revocation_endpoint_auth_methods_supported: ['none'], response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true, scopes_supported: ['mcp', 'offline_access'] });
  // A request for the headers alone gets them, and no body.
  const head = await handle(new Request('https://app.acme.test/.well-known/oauth-authorization-server/oauth', { method: 'HEAD' }));
  expect([head.status, head.headers.get('content-type'), await head.text()]).toEqual([200, metadata.headers.get('content-type'), '']);
  expect(await check()).toEqual([401, `Bearer resource_metadata="${auth.metadataUrl}", scope="mcp"`]);

  // Someone who is not signed in to the app is sent to its sign-in page, with the way back. The assistant's document is not read for them.
  for (const stranger of [await ask(ASKED, null), await ask(ASKED, '')]) {
    const signIn = new URL(stranger.headers.get('location') ?? '');
    expect([stranger.status, signIn.origin + signIn.pathname]).toEqual([303, 'https://app.acme.test/login']);
    expect(signIn.searchParams.get('return_to')).toBe(`${ISSUER}/authorize?${new URLSearchParams(ASKED).toString()}`);
  }
  expect(fetched).toEqual([]);

  // Signed in, they are asked. The page names the assistant, where it says who it is and where they will be sent, and can be put in no frame and run nothing.
  const consent = await ask();
  expect([consent.status, consent.headers.get('content-type'), consent.headers.get('x-frame-options'), consent.headers.get('cache-control')]).toEqual([200, 'text/html; charset=utf-8', 'DENY', 'no-store']);
  expect(consent.headers.get('content-security-policy')).toBe("default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");
  const html = await consent.clone().text();
  expect(await read(consent.clone())).toBe(`Let an assistant use your Acme account? Let an assistant use your Acme account? Kit Assistant wants to act for you in Acme. It says who it is on assistant.test , at ${CLIENT}. You will be sent back to assistant.test .`);
  for (const shown of ['<bdi>Kit Assistant</bdi>', `action="${ISSUER}/authorize"`, 'value="allow"', 'value="deny"']) expect(html).toContain(shown);
  expect(html).not.toContain('<script');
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

  // The refresh token gives a new pair, again and again.
  const second = await renew(first.body.refresh_token ?? ''), third = await renew(second.body.refresh_token ?? '');
  expect(third).toMatchObject({ status: 200, body: { token_type: 'Bearer', scope: 'mcp offline_access' } });
  expect(new Set([first.body.refresh_token, second.body.refresh_token, third.body.refresh_token]).size).toBe(3);
  expect(await check(third.body.access_token)).toMatchObject({ subject: 'user-7' });
  // One that was already replaced is in two hands: whoever uses it ends the sign-in, for the newest token too.
  expect(await renew(second.body.refresh_token ?? '')).toMatchObject({ status: 400, body: { error: 'invalid_grant' } });
  expect(await renew(third.body.refresh_token ?? '')).toMatchObject({ status: 400, body: { error: 'invalid_grant' } });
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
    'https://other.test/a/../client.json', 'https://other.test:8443/client.json', 'other', '', `https://other.test/${'x'.repeat(2048)}`]) expect([id.slice(0, 60), ...await refused(id, doc({ client_id: id }))]).toEqual([id.slice(0, 60), 400, null, 0]);
  // A document that is someone else's, incomplete, nameless, not there, redirected, too large or not JSON. The last three would be good documents but for that.
  const whole = JSON.stringify(doc({}));
  for (const document of [doc({ client_id: 'https://evil.test/client.json' }), doc({ client_name: undefined }), doc({ client_name: ' \u202e\u0000 ' }), doc({ client_name: '\u3164\u2800\u034f\ufe0f\u0301' }), doc({ redirect_uris: 'https://other.test/cb' }),
    doc({ redirect_uris: [7] }), undefined, new Response(whole, { status: 302, headers: { location: CLIENT } }), new Response(whole, { status: 503 }),
    new Response(`${whole.slice(0, -1)},"pad":"${'x'.repeat(65_536)}"}`), new Response('<html>')]) expect(await refused(other, document)).toEqual([400, null, 1]);
  expect((await refused(other, new Response(whole)))[0]).toBe(200);
  // An app may name the assistants it lets in.
  expect(await refused(other, doc({}), 'https://other.test/cb', { clients: [CLIENT] })).toEqual([400, null, 0]);
  expect((await refused(other, doc({}), 'https://other.test/cb', { clients: [other] }))[0]).toBe(200);
  // The document is read with no redirect followed, and not for ever.
  const { ask, inits } = app();
  await ask();
  expect([inits[0]?.redirect, inits[0]?.signal instanceof AbortSignal]).toEqual(['manual', true]);
});

test('a person is sent back only to an address the assistant lists, to the letter, on the web or on their own machine', async () => {
  const listed = ['https://assistant.test/callback', 'http://127.0.0.1/callback', 'http://localhost/callback', 'http://[::1]/callback', 'http://evil.test/cb', 'javascript:alert(1)',
    'data:text/html,x', 'com.evil.app:/cb', 'ftp://assistant.test/cb', 'file:///etc/passwd', 'https://assistant.test/frag#x', 'https://user:pw@assistant.test/cb'];
  const { ask, fetched } = app({}, { [CLIENT]: { ...DOCUMENT, redirect_uris: listed } });
  const status = async (redirect: string) => [redirect, (await ask({ ...ASKED, redirect_uri: redirect })).status];
  // Listed or not, only the web and the person's own machine: a code is not handed to a script, a file or another kind of program.
  for (const redirect of listed.slice(4)) expect(await status(redirect)).toEqual([redirect, 400]);
  // Any other spelling of a listed address is another address.
  for (const redirect of ['https://assistant.test/callback/', 'https://assistant.test/callback?x=1', 'https://ASSISTANT.test/callback', 'https://assistant.test:443/callback',
    'https://assistant.test/x/../callback', 'https://evil.test/callback', 'https://assistant.test.evil.test/callback', 'http://assistant.test/callback', 'not an address', '']) {
    expect(await status(redirect)).toEqual([redirect, 400]);
  }
  expect(await status('https://assistant.test/callback')).toEqual(['https://assistant.test/callback', 200]);
  // A program on the person's own machine listens on whatever port is free, and the page warns about it. Nothing else about its address may differ.
  for (const redirect of ['http://127.0.0.1:53124/callback', 'http://localhost:3118/callback', 'http://[::1]:9/callback', 'http://127.0.0.1/callback']) {
    const local = await ask({ ...ASKED, redirect_uri: redirect });
    expect([redirect, local.status, (await read(local)).includes('a program on this device')]).toEqual([redirect, 200, true]);
  }
  for (const redirect of ['http://127.0.0.1:53124/other', 'https://127.0.0.1:53124/callback', 'http://127.0.0.2/callback', 'http://evil.test:8080/cb', 'http://localhost:9000/a/../callback',
    'http://LOCALHOST:9000/callback', 'http://127.1:5/callback', 'http://localhost.evil.test/callback', 'http://127.0.0.1.evil.test/callback', 'http://localhost:9000/callback?x=1',
    'http://user@localhost:9000/callback', 'http://localhost:9000/callback#x', 'http://localhost:/callback/']) expect(await status(redirect)).toEqual([redirect, 400]);
  expect((await read(await ask())).includes('a program on this device')).toBe(false);
  expect(fetched).toEqual([CLIENT]);
});

test('an assistant\'s document is read once for many at the same moment, kept while it is good, and for an hour while its address cannot be reached', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  let served: unknown = DOCUMENT;
  const missing = 'https://gone.test/client.json', { ask, fetched } = app({}, { [CLIENT]: () => served });
  const count = (id: string) => fetched.filter(url => url === id).length;
  // Fifty people connecting the same assistant at once are one read.
  for (const response of await Promise.all(Array.from({ length: 50 }, (_each, at) => ask(ASKED, `user-${String(at)}`)))) expect(response.status).toBe(200);
  for (let turn = 0; turn < 3; turn++) expect((await ask({ ...ASKED, client_id: missing })).status).toBe(400);
  // An address that holds no document is given no place: it is asked each time. A document is not asked for again for five minutes.
  expect([count(missing), count(CLIENT)]).toEqual([3, 1]);
  vi.setSystemTime(Date.now() + 61_000);
  await ask();
  expect(count(CLIENT)).toBe(1);
  // While its address cannot be reached, a document that was good stays in use, and is asked for again a minute later.
  served = new Response(null, { status: 503 });
  vi.setSystemTime(Date.now() + 300_000);
  for (let turn = 0; turn < 3; turn++) expect((await ask()).status).toBe(200);
  expect(count(CLIENT)).toBe(2);
  // Someone out of reads gets it too: its address was found unreachable, and a read of theirs could find no more.
  vi.setSystemTime(Date.now() + 61_000);
  for (let each = 0; each < 10; each++) await ask({ ...ASKED, client_id: `https://nowhere.test/${String(each)}.json` }, 'user-spent');
  expect((await ask(ASKED, 'user-spent')).status).toBe(200);
  expect(count(CLIENT)).toBe(2);
  served = { ...DOCUMENT, client_name: 'Renamed' };
  vi.setSystemTime(Date.now() + 61_000);
  expect(await read(await ask())).toContain('Renamed wants to act');
  expect(count(CLIENT)).toBe(3);
  // But not for ever: after an hour of that the assistant is unknown, until its address answers again.
  served = new Response(null, { status: 429 });
  vi.setSystemTime(Date.now() + 300_000);
  expect((await ask()).status).toBe(200);
  served = new Response(null, { status: 403 });
  vi.setSystemTime(Date.now() + 3_270_000);
  expect((await ask()).status).toBe(200);
  // The hour is over forty seconds later, before the address is due to be asked again.
  vi.setSystemTime(Date.now() + 40_000);
  expect((await ask()).status).toBe(400);
  // And not when the address answers that the document is gone, or is no longer the assistant's: that is taken at its word, at once.
  for (const gone of [new Response(null, { status: 404 }), new Response(null, { status: 410 }), { ...DOCUMENT, client_id: 'https://other.test/c.json' }, { ...DOCUMENT, redirect_uris: undefined }]) {
    served = DOCUMENT;
    vi.setSystemTime(Date.now() + 301_000);
    expect((await ask()).status).toBe(200);
    served = gone;
    vi.setSystemTime(Date.now() + 301_000);
    expect((await ask()).status).toBe(400);
  }
  // A redirect address the assistant took out of its document is refused from the next read on.
  served = DOCUMENT;
  vi.setSystemTime(Date.now() + 301_000);
  expect((await ask({ ...ASKED, redirect_uri: 'http://localhost:1/callback' })).status).toBe(200);
  served = { ...DOCUMENT, redirect_uris: [REDIRECT] };
  vi.setSystemTime(Date.now() + 301_000);
  expect((await ask({ ...ASKED, redirect_uri: 'http://localhost:1/callback' })).status).toBe(400);
});

test('a document that stalls on its way is an address that cannot be reached, not a document that is gone', async () => {
  vi.useFakeTimers();
  let served: unknown = DOCUMENT;
  const { ask, fetched } = app({}, { [CLIENT]: () => served });
  expect((await ask()).status).toBe(200);
  served = new Response(new ReadableStream());
  vi.setSystemTime(Date.now() + 301_000);
  const stalled = ask();
  await vi.advanceTimersByTimeAsync(5000);
  expect([(await stalled).status, fetched]).toEqual([200, [CLIENT, CLIENT]]);
});

test('one person can make the server read only so often, and cannot keep an assistant from anyone else', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const { ask, fetched } = app();
  expect((await ask(ASKED, 'user-1')).status).toBe(200);
  // Someone asks for one made-up address after another, on the assistant's own host and on others: ten reads in a minute, then none.
  for (let each = 0; each < 200; each++) await ask({ ...ASKED, client_id: `https://${each % 2 === 0 ? 'assistant.test' : `host${String(each)}.test`}/${String(each)}.json` }, 'attacker');
  expect(fetched).toHaveLength(11);
  // Everyone else still connects the assistant, whether its document is still kept or has to be read again.
  expect((await ask(ASKED, 'user-2')).status).toBe(200);
  vi.setSystemTime(Date.now() + 301_000);
  for (let each = 0; each < 200; each++) await ask({ ...ASKED, client_id: `https://assistant.test/again-${String(each)}.json` }, 'attacker');
  // Out of reads, they are not shown a document that is merely due to be read again.
  expect((await ask(ASKED, 'attacker')).status).toBe(400);
  expect((await ask(ASKED, 'user-3')).status).toBe(200);
  expect(fetched.filter(url => url === CLIENT)).toHaveLength(2);
  // More assistants than are kept: the one read longest ago is read again, the rest are not.
  const many = app({}, Object.fromEntries(Array.from({ length: 71 }, (_each, at) => [`https://host${String(at)}.test/c.json`, { client_id: `https://host${String(at)}.test/c.json`, client_name: 'N', redirect_uris: [REDIRECT] }])));
  for (let each = 0; each < 70; each++) expect((await many.ask({ ...ASKED, client_id: `https://host${String(each)}.test/c.json` }, `user-${String(each)}`)).status).toBe(200);
  await many.ask({ ...ASKED, client_id: 'https://host69.test/c.json' }, 'user-x');
  await many.ask({ ...ASKED, client_id: 'https://host0.test/c.json' }, 'user-x');
  expect(many.fetched.filter(url => url.startsWith('https://host69.')).length + many.fetched.filter(url => url.startsWith('https://host0.')).length).toBe(3);
  // Reading a kept document again puts no other one out.
  vi.setSystemTime(Date.now() + 301_000);
  for (const each of [8, 70, 9, 8]) await many.ask({ ...ASKED, client_id: `https://host${String(each)}.test/c.json` }, 'user-x');
  expect(many.fetched.filter(url => url.startsWith('https://host8.'))).toHaveLength(2);
});

test('a request that cannot be answered stays on the app\'s own page, and nobody is sent to an address they were not shown', async () => {
  const { ask, fetched } = app();
  const told = async (change: Record<string, string | undefined> | string) => {
    const all: Record<string, string | undefined> = typeof change === 'string' ? {} : { ...ASKED, ...change };
    return refusal(await ask(typeof change === 'string' ? change : Object.fromEntries(Object.entries(all).flatMap(([key, value]): [string, string][] => (value === undefined ? [] : [[key, value]])))));
  };
  const cannot = (reason: string) => [400, null, `This assistant cannot sign you in This assistant cannot sign you in It sent a request this app cannot answer (${reason}).`];
  expect(await told({ response_type: 'token' })).toEqual(cannot('unsupported_response_type'));
  for (const change of [{ code_challenge: undefined }, { code_challenge_method: 'plain' }, { code_challenge_method: undefined }, { code_challenge: 'short' }]) expect(await told(change)).toEqual(cannot('invalid_request'));
  expect(await told({ resource: 'https://app.acme.test/other' })).toEqual(cannot('invalid_target'));
  expect(await told({ client_id: 'https://gone.test/client.json' })).toEqual(cannot('invalid_client'));
  // A request that says one thing twice.
  const query = new URLSearchParams(ASKED).toString();
  for (const twice of ['response_type=token', 'redirect_uri=https%3A%2F%2Fevil.test%2Fcb', `client_id=${encodeURIComponent(CLIENT)}`, 'state=other', `resource=${encodeURIComponent(RESOURCE)}`]) {
    expect(await told(`${query}&${twice}`)).toEqual(cannot('invalid_request'));
  }
  // What is not this server's to read may be there twice, as a link's tracking often is.
  expect((await told(`${query}&utm_source=a&utm_source=b`))[0]).toBe(200);
  // An assistant of the earlier revisions names no resource: there is only this one.
  expect((await told({ resource: undefined }))[0]).toBe(200);
  expect(fetched).toEqual([CLIENT, 'https://gone.test/client.json']);
  // The longest request that is answered comes back whole from the form of its page. A longer one is not shown a page whose form could not be sent.
  const lengthy = app(), long = { ...ASKED, state: 's'.repeat(32_000) };
  expect((await lengthy.ask({ ...ASKED, state: 's'.repeat(33_000) })).status).toBe(400);
  // Nor one with a line end or an empty character in it: a browser sends those back changed, so the answer could never match the question.
  for (const state of ['a\nb', 'a\rb', 'a\0b']) expect((await lengthy.ask({ ...ASKED, state })).status).toBe(400);
  expect(lengthy.landed(await lengthy.answer(await lengthy.ask(long)))).toMatchObject({ state: long.state, code: expect.any(String) as string });
});

test('consent is the answer of the person who was asked, to the question they were shown', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const { ask, answer, landed, fieldsOf, handle } = app({}, { [CLIENT]: { ...DOCUMENT, client_name: ' <script>alert(1)</script> & "co"\u202e\u2066\u0007 ', redirect_uris: [REDIRECT, 'https://assistant.test/other'] } });
  // A name an assistant gives itself is shown as text, with nothing in it that cannot be seen or that turns the line around.
  const html = await (await ask()).text();
  expect(html).toContain('<bdi>&#60;script&#62;alert(1)&#60;/script&#62; &#38; &#34;co&#34;</bdi>');
  expect(html).not.toMatch(/<script|[\u202e\u2066\u0007]/u);
  // A long name is cut between characters, never through one, and a run of spaces is one space.
  for (const [given, shown] of [[`${'x'.repeat(59)}\u{1f600}\u{1f600}`, `${'x'.repeat(59)}\u{1f600}`], [`Kit${'\u00a0'.repeat(57)}Bot`, 'Kit Bot']] as const) {
    expect(await (await app({}, { [CLIENT]: { ...DOCUMENT, client_name: given } }).ask()).text()).toContain(`<bdi>${shown}</bdi>`);
  }
  // Whatever the assistant sends along comes back from the form as it was, and is never part of the page.
  const odd = { ...ASKED, state: '"><script>alert(2)</script>&x=\'y\'' }, oddPage = await ask(odd), oddHtml = await oddPage.clone().text();
  expect(oddHtml).not.toContain('<script');
  expect(fieldsOf(oddHtml).state).toBe(odd.state);
  expect(landed(await answer(oddPage))).toMatchObject({ state: odd.state, code: expect.any(String) as string });

  const denied = await answer(await ask(), 'deny');
  expect([denied.status, (denied.headers.get('location') ?? '').split('?')[0], landed(denied)]).toEqual([303, REDIRECT, { error: 'access_denied', state: 'st-1', iss: ISSUER }]);
  expect(landed(await answer(await ask(), 'anything else'))).toMatchObject({ error: 'access_denied' });
  // An answer that says both Deny and Allow, or carries two consents, is no answer.
  const fields = new URLSearchParams(fieldsOf(await (await ask()).text()));
  for (const twice of [`${fields.toString()}&decision=deny&decision=allow`, `${fields.toString()}&consent=${encodeURIComponent(fields.get('consent') ?? '')}&decision=allow`]) {
    const both = await handle(new Request(`${ISSUER}/authorize`, { method: 'POST', headers: { 'x-user': 'user-7', 'content-type': 'application/x-www-form-urlencoded', origin: 'https://app.acme.test' }, body: twice }));
    expect([both.status, both.headers.get('location')]).toEqual([400, null]);
  }
  const expired = async (response: Promise<Response>) => { const page = await response; return [page.status, page.headers.get('location'), (await page.text()).includes('expired')]; };
  // Another person's browser, a request changed after it was shown, a made-up consent, none at all, and one whose signature is not even the right length in bytes.
  expect(await expired(answer(await ask(), 'allow', 'user-8'))).toEqual([400, null, true]);
  for (const change of [{ redirect_uri: 'https://assistant.test/other' }, { code_challenge: 'x'.repeat(43) }, { state: 'st-2' }, { scope: 'mcp' }, { consent: 'e30.made-up' }, { consent: '' },
    { consent: `e30.${'é'.repeat(43)}` }]) expect([change, ...await expired(answer(await ask(), 'allow', 'user-7', change))]).toEqual([change, 400, null, true]);
  // A form posted from another site's page, or from a page with no origin of its own.
  for (const origin of ['https://evil.test', 'null', 'https://app.acme.test.evil.test', 'https://app.acme.test:8443']) expect((await answer(await ask(), 'allow', 'user-7', {}, origin)).status).toBe(403);
  // A browser that sends no origin at all is judged by the consent alone.
  expect(landed(await answer(await ask(), 'allow', 'user-7', {}, null))).toMatchObject({ code: expect.any(String) as string });
  // Ten minutes after the question, the answer is too late.
  const late = await ask();
  vi.setSystemTime(Date.now() + 601_000);
  expect(await expired(answer(late))).toEqual([400, null, true]);
  // Asking is all a request for the page does, and only GET and POST are this address's.
  expect(await Promise.all(['HEAD', 'PUT', 'DELETE'].map(async method => (await handle(new Request(`${ISSUER}/authorize?${new URLSearchParams(ASKED).toString()}`, { method, headers: { 'x-user': 'user-7' } }))).status))).toEqual([599, 599, 599]);
});

test('a code is exchanged only by the assistant that asked, with its proof, within a minute, and the token endpoint takes a form and nothing else', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const { code, exchange, token, handle, renew } = app();
  // Wrong in a way that spends the code: the proof, the assistant, the address it came back to.
  for (const change of [{ code_verifier: 'w'.repeat(43) }, { code_verifier: 'short' }, { client_id: 'https://other.test/client.json' }, { redirect_uri: 'https://assistant.test/other' }]) {
    const given = await code();
    expect([change, (await exchange(given, change)).body]).toEqual([change, { error: 'invalid_grant' }]);
    expect((await exchange(given)).body).toEqual({ error: 'invalid_grant' });
  }
  expect((await exchange('made-up')).body).toEqual({ error: 'invalid_grant' });
  // Malformed before any code is looked at: something missing, said twice, or for another endpoint. The code is still good afterwards.
  const given = await code(), form = new URLSearchParams({ grant_type: 'authorization_code', code: given, code_verifier: VERIFIER, client_id: CLIENT }).toString();
  for (const change of [{ code_verifier: '' }, { client_id: '' }, { code: '' }, { grant_type: '' }]) expect([change, await exchange(given, change)]).toEqual([change, expect.objectContaining({ status: 400, body: { error: 'invalid_request' } })]);
  for (const twice of ['grant_type=refresh_token', 'code=other', `client_id=${encodeURIComponent(CLIENT)}`, 'code_verifier=x']) expect((await token(`${form}&${twice}`)).body).toEqual({ error: 'invalid_request' });
  expect((await token('')).body).toEqual({ error: 'invalid_request' });
  expect((await token(`${form}&pad=${'x'.repeat(65_536)}`)).body).toEqual({ error: 'invalid_request' });
  expect((await exchange(given, { resource: 'https://app.acme.test/other' })).body).toEqual({ error: 'invalid_target' });
  expect((await token({}, { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ grant_type: 'authorization_code', code: given, code_verifier: VERIFIER, client_id: CLIENT }) })).body).toEqual({ error: 'invalid_request' });
  expect((await handle(new Request(`${ISSUER}/token?${form}`))).status).toBe(400);
  expect((await token({ grant_type: 'client_credentials', client_id: CLIENT })).body).toEqual({ error: 'unsupported_grant_type' });
  // Neither the address it came back to nor the resource has to be said again, and a charset on the form's type is fine.
  expect((await token(form, { headers: { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8' } })).status).toBe(200);
  const stale = await code();
  vi.setSystemTime(Date.now() + 61_000);
  expect((await exchange(stale)).body).toEqual({ error: 'invalid_grant' });
  const preflight = await handle(new Request(`${ISSUER}/token`, { method: 'OPTIONS' }));
  expect([preflight.status, preflight.headers.get('access-control-allow-origin'), preflight.headers.get('access-control-allow-methods')]).toEqual([204, '*', 'POST']);

  // A refresh token is for the assistant it was given to. Another's try gets nothing, and takes nothing from the one it belongs to.
  const { body: { refresh_token: refresh = '' } } = await exchange(await code());
  expect((await renew(refresh, 'https://other.test/client.json')).body).toEqual({ error: 'invalid_grant' });
  expect((await token({ grant_type: 'refresh_token', refresh_token: refresh })).body).toEqual({ error: 'invalid_request' });
  expect((await token({ grant_type: 'refresh_token', client_id: CLIENT })).body).toEqual({ error: 'invalid_request' });
  for (const made of ['made-up', 'made.up', `${refresh.split('.')[0] ?? ''}.made-up`.slice(0, 30)]) expect([made, (await renew(made)).body]).toEqual([made, { error: 'invalid_grant' }]);
  // That last one named a real sign-in with a token that is not its current one, which ends it.
  expect((await renew(refresh)).body).toEqual({ error: 'invalid_grant' });
  // A code is not a refresh token, which would let it be exchanged with no proof, nor the other way round.
  const { body: { refresh_token: kept = '' } } = await exchange(await code());
  expect((await renew(await code())).body).toEqual({ error: 'invalid_grant' });
  expect((await token({ grant_type: 'authorization_code', code: kept, code_verifier: VERIFIER, client_id: CLIENT })).body).toEqual({ error: 'invalid_grant' });
  // Two requests with one refresh token at the same moment: one renews.
  const both = await Promise.all([renew(kept), renew(kept)]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 400]);
  // The same, in the order that needs the record to be taken as it was read: the second read it, the first renewed, then the second takes.
  const store = memoryKeys(), gate: { hold?: Promise<void>; let?: () => void } = {};
  const racing = app({ keys: { ...store, take: async (key, value) => { if (value !== undefined && gate.hold) await gate.hold; return store.take(key, value); } } });
  const { body: { refresh_token: raced = '' } } = await racing.exchange(await racing.code());
  gate.hold = new Promise(resolve => { gate.let = resolve; });
  const late = racing.renew(raced);
  await new Promise(resolve => { setImmediate(resolve); });
  const { hold } = gate;
  delete gate.hold;
  const early = await racing.renew(raced);
  gate.let?.();
  await hold;
  expect([early.status, (await late).status]).toEqual([200, 400]);
  // A store that did not keep the sign-in gives no token for it.
  const forgetful = app({ keys: { ...store, add: (key, value, ttl) => (key.startsWith('mcp-auth:refresh:') ? Promise.resolve(false) : store.add(key, value, ttl)) } });
  expect((await forgetful.exchange(await forgetful.code())).body).toEqual({ error: 'invalid_grant' });
  // A sign-in lasts thirty days from its last use.
  vi.setSystemTime(Date.now() + 29 * 86_400_000);
  const { body: { refresh_token: renewed = '' } } = await renew((await exchange(await code())).body.refresh_token ?? '');
  vi.setSystemTime(Date.now() + 29 * 86_400_000);
  const { status, body: { refresh_token: again = '' } } = await renew(renewed);
  expect(status).toBe(200);
  vi.setSystemTime(Date.now() + 31 * 86_400_000);
  expect((await renew(again)).body).toEqual({ error: 'invalid_grant' });
});

test('the endpoint accepts only this server\'s own access tokens, for itself, until they expire', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const keys = memoryKeys(), { auth, ask, code, exchange, check, fieldsOf } = app({ keys });
  const { body: { access_token: access = '', refresh_token: refresh = '' } } = await exchange(await code());
  expect(await check(access)).toMatchObject({ subject: 'user-7' });
  const [body = '', signature = ''] = access.split('.'), invalid = [401, `Bearer resource_metadata="${auth.metadataUrl}", scope="mcp", error="invalid_token"`];
  const admin = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as object, sub: 'admin' })).toString('base64url');
  // The consent a person's browser holds is signed with the same secret, and is still no access token. Nor is a refresh token.
  const consent = fieldsOf(await (await ask()).text()).consent ?? '';
  expect(consent).toMatch(/^[\w-]+\.[\w-]+$/u);
  for (const forged of [`${admin}.${signature}`, `${body}.${signature.slice(0, -1)}x`, `${body}.`, body, `.${signature}`, consent, refresh, 'made-up']) {
    expect([forged.slice(0, 12), await check(forged)]).toEqual([forged.slice(0, 12), invalid]);
  }
  // Characters no token has are not even looked at as one.
  expect((await check(`${body}.${'é'.repeat(43)}`) as unknown[])[0]).toBe(401);
  // An app with another secret signs its own.
  const stranger = app({ secret: 'another-secret-of-32-characters-or-more' });
  expect((await check(access, stranger.auth) as unknown[])[0]).toBe(401);
  expect(await check((await stranger.exchange(await stranger.code())).body.access_token)).toEqual(invalid);
  // An endpoint that asks for more than the token carries says so.
  const strict = app({ keys, scopes: ['mcp', 'files:write'] });
  expect(await check(access, strict.auth)).toEqual([403, `Bearer resource_metadata="${auth.metadataUrl}", scope="mcp files:write", error="insufficient_scope"`]);
  vi.setSystemTime(Date.now() + 899_000);
  expect(await check(access)).toMatchObject({ subject: 'user-7' });
  vi.setSystemTime(Date.now() + 2000);
  expect(await check(access)).toEqual(invalid);
});

test('two servers of one app share nothing, even with one secret and one store, and an assistant the app stops listing gets nothing more', async () => {
  const keys = memoryKeys(), first = app({ keys });
  const others = { 'another endpoint': app({ keys, resource: 'https://app.acme.test/admin-mcp' }), 'another address': app({ keys, issuer: 'https://app.acme.test/oauth2' }) };
  const { body: { access_token: access = '', refresh_token: refresh = '' } } = await first.exchange(await first.code());
  for (const [what, other] of Object.entries(others)) {
    // The other server's code, refresh token, access token and consent are nothing here.
    expect([what, (await other.exchange(await first.code())).body]).toEqual([what, { error: 'invalid_grant' }]);
    expect([what, (await other.renew(refresh)).body]).toEqual([what, { error: 'invalid_grant' }]);
    expect([what, (await other.check(access, other.auth) as unknown[])[0]]).toEqual([what, 401]);
    const page = await other.answer(await first.ask(), 'allow', 'user-7', what === 'another endpoint' ? { resource: 'https://app.acme.test/admin-mcp' } : {});
    expect([what, page.status, page.headers.get('location')]).toEqual([what, 400, null]);
  }
  // None of that took anything from the first server's sign-in.
  expect((await first.renew(refresh)).status).toBe(200);

  // The app now lists its assistants, and this one is not among them: its sign-in is worth nothing, old code or old refresh token.
  const { body: { refresh_token: old = '' } } = await first.exchange(await first.code()), waiting = await first.code();
  const narrowed = app({ keys, clients: ['https://other.test/client.json'] });
  expect((await narrowed.renew(old)).body).toEqual({ error: 'invalid_grant' });
  expect((await narrowed.exchange(waiting)).body).toEqual({ error: 'invalid_grant' });
  expect((await narrowed.check(access, narrowed.auth) as unknown[])[0]).toBe(401);
});

test('who is signed in is the app\'s to say, and a person is sent back to this server\'s own address whatever address the request came to', async () => {
  // Nothing, an empty id, or a mistake in the app's own check is nobody.
  for (const nobody of [null, '', undefined, 7 as unknown as string]) {
    const { ask, fetched } = app({ user: () => nobody });
    expect([(await ask()).status, fetched]).toEqual([303, []]);
  }
  // Behind a proxy a request arrives at another host and path prefix than the outside world used.
  const { auth } = app();
  const inside = await auth.handle(new Request(`http://10.0.0.5:8080/oauth/authorize?${new URLSearchParams(ASKED).toString()}`));
  expect(new URL(inside?.headers.get('location') ?? '').searchParams.get('return_to')).toBe(`${ISSUER}/authorize?${new URLSearchParams(ASKED).toString()}`);
});

test('settings that would not be safe are refused when they are given, and other addresses are not this server\'s', async () => {
  const config = (change: Partial<McpAuthServerConfig>) => () => app(change);
  for (const issuer of ['http://app.acme.test/oauth', 'https://app.acme.test/oauth?x=1', 'https://app.acme.test/oauth#x', 'ftp://localhost/oauth', 'https://']) expect(config({ issuer })).toThrow(TypeError);
  expect(config({ issuer: 'ftp://localhost/oauth' })).toThrow(new TypeError('issuer_invalid'));
  for (const secret of ['', 'short', undefined as unknown as string]) expect(config({ secret })).toThrow(new TypeError('secret_short'));
  for (const signInUrl of ['/login', 'javascript:alert(1)', 'data:text/html,x']) expect(config({ signInUrl })).toThrow(new TypeError('sign_in_url_invalid'));
  expect(config({ scopes: ['two words'] })).toThrow(new TypeError('scope_invalid'));
  // A developer's own machine has no certificate.
  const local = app({ issuer: 'http://127.0.0.1:3000', resource: 'http://127.0.0.1:3000/mcp' });
  expect((await local.auth.handle(new Request('http://127.0.0.1:3000/.well-known/oauth-authorization-server')))?.status).toBe(200);
  // An issuer whose path ends in a slash answers at the same addresses as one that does not.
  const slashed = app({ issuer: `${ISSUER}/` });
  expect((await slashed.auth.handle(new Request('https://app.acme.test/.well-known/oauth-authorization-server/oauth')))?.status).toBe(200);
  expect((await slashed.auth.handle(new Request(`${ISSUER}/token`, { method: 'OPTIONS' })))?.status).toBe(204);
  const { auth } = app();
  for (const [method, path] of [['GET', '/'], ['GET', '/oauth'], ['GET', '/mcp'], ['POST', '/.well-known/oauth-authorization-server/oauth'], ['GET', '/.well-known/oauth-authorization-server'],
    ['GET', '/oauth/.well-known/oauth-authorization-server'], ['GET', '/oauth/authorize/'], ['GET', '/oauth/authorize/x'], ['GET', '//oauth/authorize'], ['GET', '/OAuth/authorize'],
    ['POST', '/oauth/token/']] as const) expect([path, await auth.handle(new Request(`https://app.acme.test${path}`, { method }))]).toEqual([path, null]);
});

test('a person ends one assistant\'s sign-ins at once, and can connect it again', async () => {
  const other = 'https://other.test/client.json', redirect = 'https://other.test/cb';
  const { auth, ask, answer, landed, code, exchange, renew, check } = app({}, { [other]: { client_id: other, client_name: 'Other', redirect_uris: [redirect] } });
  const signIn = async () => (await exchange(await code())).body;
  const first = await signIn(), second = await signIn(), pending = await code();
  const theirs = (await exchange(landed(await answer(await ask({ ...ASKED, client_id: other, redirect_uri: redirect }))).code ?? '', { client_id: other, redirect_uri: redirect })).body;
  const rui = (await exchange(landed(await answer(await ask(ASKED, 'rui'), 'allow', 'rui')).code ?? '')).body;
  const good = async (token?: string) => !Array.isArray(await check(token));
  for (const { access_token: token } of [first, second, theirs, rui]) expect(await good(token)).toBe(true);

  await auth.signOut('user-7', CLIENT);
  // Every sign-in of theirs in it, one under way too, and no one else's nor another assistant's.
  for (const { access_token: token, refresh_token: refresh } of [first, second]) {
    expect(await check(token)).toEqual([401, expect.stringContaining('error="invalid_token"')]);
    expect(await renew(refresh ?? '')).toMatchObject({ status: 400, body: { error: 'invalid_grant' } });
  }
  expect(await exchange(pending)).toMatchObject({ status: 400, body: { error: 'invalid_grant' } });
  expect([await good(theirs.access_token), await good(rui.access_token)]).toEqual([true, true]);
  expect((await renew(theirs.refresh_token ?? '', other)).status).toBe(200);

  // They connect it again, and what it renews stays good. Ended a second time, the new one goes too.
  const again = await signIn(), renewed = (await renew(again.refresh_token ?? '')).body;
  expect([await good(again.access_token), await good(renewed.access_token), await good(first.access_token)]).toEqual([true, true, false]);
  await Promise.all([auth.signOut('user-7', CLIENT), auth.signOut('user-7', CLIENT)]);
  expect([await good(renewed.access_token), (await renew(renewed.refresh_token ?? '')).status, await good(rui.access_token)]).toEqual([false, 400, true]);
});

test('a sign-in that was ended stays ended while another is being ended', async () => {
  const keys = memoryKeys(), between: (() => Promise<unknown>)[] = [];
  const meanwhile = async () => { await between.shift()?.(); };
  const { auth, code, exchange, renew, check } = app({ keys: { ...keys, add: async (key, value, ttl) => { await meanwhile(); return keys.add(key, value, ttl); }, take: async (key, value) => { const taken = await keys.take(key, value); await meanwhile(); return taken; } } });
  const { body } = await exchange(await code()), out = async () => { expect(await check(body.access_token)).toMatchObject([401, {}]); };
  await auth.signOut('user-7', CLIENT);
  between.push(out, out, out);
  await auth.signOut('user-7', CLIENT);
  expect(between).toHaveLength(1);
  between.length = 0;
  expect((await renew(body.refresh_token ?? '')).status).toBe(400);
});

test('a sign-in from before they could be ended goes on, and can be ended too', async () => {
  const keys = memoryKeys(), late: (() => Promise<unknown>)[] = [];
  const { auth, renew, check } = app({ keys: { ...keys, add: async (name, value, ttl) => { if (name.startsWith('mcp-auth:refresh:')) await late.shift()?.(); return keys.add(name, value, ttl); } } });
  // As the version before wrote them, with no mark.
  const key = createHmac('sha256', SECRET).update(JSON.stringify([ISSUER, RESOURCE])).digest(), sign = (purpose: string, text: string) => createHmac('sha256', key).update(`${purpose}\n${text}`).digest('base64url');
  const body = Buffer.from(JSON.stringify({ sub: 'user-7', aud: RESOURCE, client: CLIENT, scope: 'mcp', exp: Math.floor(Date.now() / 1000) + 900 })).toString('base64url'), access = `${body}.${sign('access', body)}`;
  const old = async (family: string) => { await keys.add(`mcp-auth:refresh:${sign('refresh', family)}`, JSON.stringify({ subject: 'user-7', client: CLIENT, scope: 'mcp', current: sign('refresh-token', `${family}.x`) }), 60); return `${family}.x`; };
  expect(await check(access)).toMatchObject({ subject: 'user-7' });
  const renewed = (await renew(await old('one'))).body, idle = await old('two'), slow = await old('three');
  expect(await check(renewed.access_token)).toMatchObject({ subject: 'user-7' });
  // One is being renewed at that moment, and its new token is stored after the sign-out. It stays ended, a month later too.
  vi.useFakeTimers({ toFake: ['Date'] });
  late.push(async () => { await auth.signOut('user-7', CLIENT); vi.setSystemTime(Date.now() + 60_000); });
  const after = (await renew(slow)).body;
  expect(await check(after.access_token)).toMatchObject([401, {}]);
  const start = Date.now();
  vi.setSystemTime(start + 2_591_970_000);
  expect((await renew(after.refresh_token ?? '')).status).toBe(400);
  vi.setSystemTime(start);
  expect([await check(access), await check(renewed.access_token)]).toMatchObject([[401, {}], [401, {}]]);
  expect([(await renew(renewed.refresh_token ?? '')).status, (await renew(idle)).status]).toEqual([400, 400]);
});

test('an assistant gives its own sign-in back, and learns nothing from the answer', async () => {
  const keys = memoryKeys(), late: (() => Promise<unknown>)[] = [];
  const { handle, revoke, code, exchange, renew } = app({ keys: { ...keys, take: async (name, value) => { await late.shift()?.(); return keys.take(name, value); } } });
  const { body } = await exchange(await code()), kept = await exchange(await code()), token = body.refresh_token ?? '';
  for (const form of [{ token, client_id: 'https://other.test/client.json' }, { token: 'made-up.token', client_id: CLIENT }, { token: 'x', client_id: CLIENT }, { token: `${token.split('.')[0] ?? ''}.made-up`, client_id: CLIENT }]) expect(await revoke(form)).toEqual([200, '']);
  const next = (await renew(token)).body.refresh_token ?? '';
  expect(next).not.toBe('');
  // Nor does one that was replaced.
  expect(await revoke({ token, client_id: CLIENT })).toEqual([200, '']);
  // Nor does one that is replaced while it is being given back: the new one goes on.
  let newest = '';
  late.push(async () => { newest = (await renew(next)).body.refresh_token ?? ''; });
  expect(await revoke({ token: next, client_id: CLIENT })).toEqual([200, '']);
  newest = (await renew(newest)).body.refresh_token ?? '';
  expect(newest).not.toBe('');
  expect(await revoke({ token: newest, token_type_hint: 'refresh_token', client_id: CLIENT })).toEqual([200, '']);
  expect((await renew(newest)).status).toBe(400);
  expect((await renew(kept.body.refresh_token ?? '')).status).toBe(200);
  for (const form of [{ token }, { client_id: CLIENT }, `token=a&token=b&client_id=${encodeURIComponent(CLIENT)}`]) expect(await revoke(form)).toEqual([400, '{"error":"invalid_request"}']);
  expect((await revoke({ token, client_id: CLIENT }, { headers: { 'content-type': 'application/json' } }))[0]).toBe(400);
  const preflight = await handle(new Request(`${ISSUER}/revoke`, { method: 'OPTIONS' }));
  expect([preflight.status, preflight.headers.get('access-control-allow-origin')]).toEqual([204, '*']);
});

test('the pages take the app\'s look and the person\'s language, and never lose what the person is asked about', async () => {
  const words = { title: 'Permettere a un assistente di usare il tuo account {app}?', asks: '{assistant} vuole agire per te in {app}.', says: 'Dice chi \u00e8 su {host}, a {id}.', back: 'Tornerai a {redirect}.', allow: 'Consenti', deny: '<b>Nega</b>',
    unknownTitle: 'Questo assistente non pu\u00f2 farti accedere', unknown: 'Richiesta non valida ({code}).' };
  const { ask, answer } = app({ name: 'A&B {host}', page: async request => { await Promise.resolve(); return request.headers.get('x-user') === 'user-7' ? { lang: 'it', css: 'body{color:teal}</style><script>alert(1)</script>', words } : {}; } });
  const consent = await ask(), text = await consent.clone().text();
  expect(await read(new Response(text.replace(/<title>[\s\S]*<\/title>/u, '')))).toContain(`Permettere a un assistente di usare il tuo account A&#38;B {host}? Kit Assistant vuole agire per te in A&#38;B {host}. Dice chi \u00e8 su assistant.test , a ${CLIENT}. Tornerai a assistant.test .`);
  expect(text).toContain('<html lang="it">');
  expect(text).toContain('body{color:teal}<\\/style>');
  expect(text.match(/<\/style>/gu)).toHaveLength(1);
  expect(text).toContain('value="allow">Consenti</button>');
  expect(text).toContain('value="deny">&#60;b&#62;Nega&#60;/b&#62;</button>');
  expect((await answer(consent)).status).toBe(303);
  expect(await read(await ask({ ...ASKED, response_type: 'token' }))).toContain('Richiesta non valida (unsupported_response_type).');
  // What has no words of its own, and who has no look of their own, read it in English.
  expect(await read(await answer(await ask(), 'allow', 'user-7', { consent: 'x' }))).toContain('This page has expired');
  expect(await read(await ask(ASKED, 'rui'))).toContain('wants to act for you in');
  for (const [key, lost] of [['asks', 'Someone wants to act for you in {app}.'], ['back', 'You will be sent back.'], ['says', 'It is {host}.'], ['title', 'Allow {app} and {id}?']] as const) {
    await expect(app({ page: () => ({ words: { [key]: lost } }) }).ask()).rejects.toThrow(new TypeError(`page_words_invalid: ${key}`));
  }
});

test('an assistant that publishes no document registers itself, where the app lets it, and is then one like the others', async () => {
  const back = 'https://claude.test/callback', local = 'http://127.0.0.1/callback', keys = memoryKeys(), on = app({ keys, registration: [back, local], clients: [CLIENT] });
  const { auth, register, ask, answer, landed, exchange, renew, check, handle, fetched } = on;
  const made = await register({ client_name: ' Kit\u202e  Assistant ', redirect_uris: [back], token_endpoint_auth_method: 'client_secret_post', scope: 'admin' }), id = String(made.body?.client_id);
  expect(made).toEqual({ status: 201, body: { client_id: id, client_name: 'Kit Assistant', redirect_uris: [back], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] } });
  // The same one gets the same id, a program on the person's machine whatever port it listens on.
  expect((await register({ client_name: 'Kit Assistant', redirect_uris: [back] })).body?.client_id).toBe(id);
  const [one, two] = await Promise.all([4001, 4002].map(async port => (await register({ redirect_uris: [`http://127.0.0.1:${String(port)}/callback`] })).body?.client_id));
  expect(one).toBe(two);
  expect(await (await handle(new Request('https://app.acme.test/.well-known/oauth-authorization-server/oauth'))).json()).toMatchObject({ registration_endpoint: `${ISSUER}/register` });

  const query = { ...ASKED, client_id: id, redirect_uri: back }, consent = await ask(query);
  expect(await read(consent.clone())).toContain('Kit Assistant wants to act for you in Acme. It gave this name itself, and nobody has checked it. You will be sent back to claude.test .');
  expect((await ask({ ...query, redirect_uri: 'https://claude.test/other' })).status).toBe(400);
  expect((await ask({ ...query, client_id: String(one), redirect_uri: 'http://127.0.0.1:5000/callback' })).status).toBe(200);
  const { body } = await exchange(landed(await answer(consent)).code ?? '', { client_id: id, redirect_uri: back });
  expect(await check(body.access_token)).toMatchObject({ subject: 'user-7', claims: { client: id } });
  const next = (await renew(body.refresh_token ?? '', id)).body;
  // Nothing was read, and nothing but the sign-in is kept.
  expect(fetched).toEqual([]);
  // An id that was changed, or signed by another app, is nobody's.
  const stranger = String((await app({ registration: 'any', secret: 'b'.repeat(32) }).register({ client_name: 'Kit Assistant', redirect_uris: [back] })).body?.client_id);
  for (const other of [`${id}x`, id.slice(0, -1), 'registered.', `registered.${CLIENT}`, stranger]) expect([other.slice(0, 20), (await ask({ ...query, client_id: other })).status]).toEqual([other.slice(0, 20), 400]);
  // The app stops letting it in: its tokens are refused at once, and it gets no more.
  for (const registration of [undefined, [local]]) {
    const off = app({ keys, ...(registration ? { registration } : {}) });
    expect(await check(next.access_token, off.auth)).toMatchObject([401, {}]);
    expect((await off.ask(query)).status).toBe(400);
  }
  expect(await check(next.access_token)).toMatchObject({ subject: 'user-7' });
  await auth.signOut('user-7', id);
  expect(await check(next.access_token)).toMatchObject([401, {}]);
});

test('only what the app allows can be registered, and nothing at all unless it says so', async () => {
  const off = app();
  expect((await off.handle(new Request(`${ISSUER}/register`, { method: 'POST', body: '{}' }))).status).toBe(599);
  const { register } = app({ registration: ['https://claude.test/callback', 'http://localhost/callback'] }), any = app({ registration: 'any' });
  const good = ['https://claude.test/callback'];
  for (const redirects of [['https://claude.test/callback/x'], ['https://claude.test:8443/callback'], [...good, 'https://evil.test/cb'], ['http://127.0.0.1/callback'], [], undefined, 'https://claude.test/callback', [7]]) {
    expect([redirects, await register({ client_name: 'Kit', redirect_uris: redirects })]).toEqual([redirects, { status: 400, body: { error: 'invalid_redirect_uri' } }]);
  }
  for (const address of ['http://evil.test/cb', 'javascript:alert(1)', 'com.evil.app:/cb', 'https://a.test/#x', 'https://u:p@a.test/cb', 'not one']) expect((await any.register({ redirect_uris: [address] })).body).toEqual({ error: 'invalid_redirect_uri' });
  for (const body of [{ client_name: ' \u202e ', redirect_uris: good }, { client_name: 7, redirect_uris: good }]) expect((await register(body)).body).toEqual({ error: 'invalid_client_metadata' });
  expect((await any.register({ redirect_uris: [`https://a.test/${'x'.repeat(2000)}`] })).body).toEqual({ error: 'invalid_client_metadata' });
  for (const body of ['', 'x', '[]', 'null', `{"redirect_uris":["https://claude.test/callback"],"pad":"${'x'.repeat(65_536)}"}`]) expect((await register(body)).status).toBe(400);
  expect((await register({ redirect_uris: good })).body).toMatchObject({ client_name: 'An assistant' });
  expect(() => app({ registration: ['http://claude.test/callback'] })).toThrow(new TypeError('registration_invalid'));
});

test('one caller can send only so many requests, and the others are not held up', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const who: { now: string | null } = { now: '203.0.113.7' }, { handle, token, ask, revoke } = app({ registration: 'any', caller: () => who.now });
  const spent = async () => { let sent = 0; while ((await token({ grant_type: 'x', client_id: CLIENT })).status !== 429) sent += 1; return sent; };
  expect(await spent()).toBe(100);
  const busy = await handle(new Request(`${ISSUER}/token`, { method: 'POST' }));
  expect([busy.status, busy.headers.get('retry-after'), busy.headers.get('access-control-allow-origin'), await busy.json()]).toEqual([429, '1', '*', { error: 'temporarily_unavailable' }]);
  expect((await revoke({ token: 'x', client_id: CLIENT }))[0]).toBe(429);
  const page = await ask();
  expect([page.status, page.headers.get('retry-after'), await read(page)]).toEqual([429, '1', 'Too many requests Too many requests Wait a minute, then go back to the assistant and connect again.']);
  // What an assistant reads first is the same for everyone, and is not counted.
  expect((await handle(new Request('https://app.acme.test/.well-known/oauth-authorization-server/oauth'))).status).toBe(200);
  who.now = '198.51.100.9';
  expect((await ask()).status).toBe(200);
  who.now = null;
  for (let at = 0; at < 150; at += 1) expect((await token({ grant_type: 'x', client_id: CLIENT })).status).toBe(400);
  who.now = '203.0.113.7';
  vi.setSystemTime(Date.now() + 5000);
  expect(await spent()).toBe(50);
  const { add, get, take } = memoryKeys();
  expect(() => app({ keys: { add, get, take }, caller: () => 'x' })).toThrow(new TypeError('keys_pace_missing'));
});
