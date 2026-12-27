import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Keys } from './credentials.js';
import { guardedFetch } from './guard.js';
import { bodyText } from './http.js';
import { readCappedBody } from './http-response.js';
import { bearerOf, protectedResource, type McpAuth, type McpToken } from './mcp-auth.js';
import { isRecord, parseJson } from './rules.js';

export type McpAuthServerConfig = {
  /** Where this server answers: an HTTPS address of your app, with or without a path, such as `https://app.example.com/oauth`. */
  issuer: string;
  /** The URL of your MCP endpoint, exactly as a person enters it in their assistant. */
  resource: string;
  /** At least 32 characters that you keep. It signs every token: change it and everyone signs in again. */
  secret: string;
  /** Your key store, as the handler has it. It holds each sign-in code for a minute and each refresh token for thirty days. */
  keys: Keys;
  /** Who is signed in to your app in this browser: their id as your app knows it, or `null`. */
  user: (request: Request) => string | null | Promise<string | null>;
  /** Your app's sign-in page. Someone who is not signed in is sent there, with `return_to` holding where to send them back. */
  signInUrl: string;
  /** Your app's name, as the person reads it when asked to let an assistant in. */
  name: string;
  /** The scopes a token carries and the endpoint asks for. */
  scopes?: readonly string[];
  /** The assistants that may sign people in, by client id. Any assistant that publishes a client document, when this is left out. */
  clients?: readonly string[];
  /** Reads an assistant's client document. By default one that refuses private addresses, plain HTTP and redirects. */
  fetch?: typeof fetch };
export type McpAuthServer = McpAuth & {
  /** Answers a request to one of this server's addresses, or resolves to `null` for any other request. */
  handle(request: Request): Promise<Response | null> };

const CODE_TTL_S = 60, ACCESS_TTL_S = 900, REFRESH_TTL_S = 2_592_000, CONSENT_TTL_S = 600, CLIENT_FRESH_MS = 300_000, CLIENT_RETRY_MS = 60_000, CLIENT_TIMEOUT_MS = 5000, MAX_CLIENT_BYTES = 65_536,
  MAX_CLIENTS = 64, MAX_FORM_BYTES = 16_384;
// RFC 7636: what a client proves a code with, and the hash of it that it sent first.
const VERIFIER = /^[\w.~-]{43,128}$/u, CHALLENGE = /^[\w-]{43}$/u;
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const escaped = (text: string) => text.replace(/[&<>"']/gu, each => `&#${String(each.charCodeAt(0))};`);
const page = (status: number, title: string, body: string) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${escaped(title)}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:28rem;margin:4rem auto;padding:0 1rem}button{font:inherit;padding:.5rem 1rem;margin-right:.5rem}p.note{color:#a15c00}</style>
</head><body><h1>${escaped(title)}</h1>${body}</body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
  // No other page may frame this one, and nothing on it loads or runs. Its address is not told to the assistant's site, but its own form still says where it came from.
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'", 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin' } });
const OPEN = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
const tokenError = (error: string) => Response.json({ error }, { status: 400, headers: OPEN });
const formOf = async (request: Request) => new URLSearchParams((await readCappedBody(request, MAX_FORM_BYTES))?.toString('utf8') ?? '');

type Client = { name: string; redirects: readonly string[] };
type Grant = { subject: string; client: string; redirect?: string; challenge?: string; scope: string };

/**
 * A sign-in server for your MCP endpoint, inside your app: assistants send a person to it, your app's own sign-in says who they are, they are asked
 * whether to let the assistant in, and the assistant gets a token the endpoint accepts. It is for one endpoint, and for assistants that publish a client document.
 * `handle(request)` answers its addresses, and `authorize(request)` checks a request to the endpoint, as `mcpAuth` does.
 */
export function mcpAuthServer({ issuer, resource, secret, keys, user, signInUrl, name, scopes = [], clients, fetch: send = guardedFetch }: McpAuthServerConfig): McpAuthServer {
  const at = new URL(issuer), base = at.pathname.replace(/\/$/u, '');
  // A sign-in that travels in the clear can be read and changed on the way. A loopback address is for a developer's own machine.
  if ((at.protocol !== 'https:' && !LOOPBACK.has(at.hostname)) || at.search !== '' || at.hash !== '') throw new TypeError('issuer_invalid');
  if (typeof secret !== 'string' || secret.length < 32) throw new TypeError('secret_short');
  const { pointer, metadataPath, metadata, refuse } = protectedResource({ resource, issuer, scopes });
  const authorizeUrl = `${at.origin}${base}/authorize`;
  if (!URL.canParse(signInUrl)) throw new TypeError('sign_in_url_invalid');
  const sign = (purpose: string, text: string) => createHmac('sha256', secret).update(`${purpose}\n${text}`).digest('base64url');
  // What is kept of a code or a refresh token is its keyed hash: the store alone can produce neither, and a new secret forgets them all.
  const kept = (purpose: 'code' | 'refresh', token: string) => `mcp-auth:${purpose}:${sign(purpose, token)}`;
  const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  // A value signed for one purpose is no good for another: a consent cannot pass for an access token.
  const sealed = (purpose: string, value: unknown) => {
    const body = Buffer.from(JSON.stringify(value)).toString('base64url');
    return `${body}.${sign(purpose, body)}`;
  };
  const opened = (purpose: string, token: string): unknown => {
    const dot = token.indexOf('.'), body = token.slice(0, Math.max(dot, 0));
    return dot > 0 && same(token.slice(dot + 1), sign(purpose, body)) ? parseJson(Buffer.from(body, 'base64url').toString('utf8')) : undefined;
  };

  const known = new Map<string, { client: Client | null; at: number }>();
  // The assistant behind a client id: the document at that address, which must name the address as its own id.
  async function clientOf(id: string): Promise<Client | null> {
    const url = URL.canParse(id) ? new URL(id) : undefined;
    if (!url || url.href !== id || url.protocol !== 'https:' || url.pathname === '/' || url.hash !== '' || url.username !== '' || url.password !== '' || id.length > 2048
      || (clients && !clients.includes(id))) return null;
    const found = known.get(id);
    if (found && Date.now() - found.at < (found.client ? CLIENT_FRESH_MS : CLIENT_RETRY_MS)) return found.client;
    let client: Client | null = null;
    try {
      const answer = await send(id, { headers: { accept: 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS) });
      const document = answer.ok ? parseJson(await bodyText(answer, CLIENT_TIMEOUT_MS, MAX_CLIENT_BYTES) ?? '') : undefined;
      if (isRecord(document) && document.client_id === id && typeof document.client_name === 'string' && Array.isArray(document.redirect_uris)
        && document.redirect_uris.every(each => typeof each === 'string')) client = { name: document.client_name.slice(0, 100), redirects: document.redirect_uris.filter(each => typeof each === 'string') };
    } catch { /* a document that cannot be read is no client, like one that is not there */ }
    // A failure is remembered for a minute as well, so that one address cannot be asked for over and over.
    if (known.size >= MAX_CLIENTS) known.delete(known.keys().next().value ?? '');
    known.set(id, { client, at: Date.now() });
    return client;
  }
  // RFC 8252: an app on the person's own machine listens on whatever port is free, so for a loopback address the port is not compared.
  const portless = (address: string) => {
    const url = URL.canParse(address) ? new URL(address) : undefined;
    if (url && url.protocol === 'http:' && LOOPBACK.has(url.hostname)) url.port = '';
    return url?.href;
  };
  const redirectOf = (client: Client, given: string) => (URL.canParse(given) && client.redirects.some(each => each === given || (portless(each) !== undefined && portless(each) === portless(given)))
    ? new URL(given) : undefined);

  // Back to the assistant, with who answered: it checks `iss` against the server it began with.
  const back = (redirect: URL, state: string | null, answer: Readonly<Record<string, string>>) => {
    const to = new URL(redirect);
    for (const [key, value] of Object.entries({ ...answer, ...(state === null ? {} : { state }), iss: issuer })) to.searchParams.set(key, value);
    return new Response(null, { status: 303, headers: { location: to.href, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
  };

  async function authorization(request: Request): Promise<Response> {
    const posted = request.method === 'POST';
    // A form posted from another site's page is not this server's own consent page.
    if (posted && (request.headers.get('origin') ?? at.origin) !== at.origin) return page(403, 'This request was refused', '<p>It did not come from this page.</p>');
    const form = posted ? await formOf(request) : new URL(request.url).searchParams;
    const query = new URLSearchParams(['response_type', 'client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method', 'state', 'scope', 'resource']
      .flatMap((key): [string, string][] => { const value = form.get(key); return value === null ? [] : [[key, value]]; }));
    const subject = await user(request);
    // Nothing is fetched for someone who is not signed in: only the app's own users can make this server read a client's document.
    if (subject === null || subject === '') {
      const signIn = new URL(signInUrl);
      signIn.searchParams.set('return_to', `${authorizeUrl}?${query.toString()}`);
      return new Response(null, { status: 303, headers: { location: signIn.href, 'cache-control': 'no-store' } });
    }
    const id = query.get('client_id') ?? '', given = query.get('redirect_uri') ?? '', client = await clientOf(id), redirect = client ? redirectOf(client, given) : undefined;
    // Until both are known to be the assistant's own, nobody is sent anywhere: the answer stays on this page.
    if (!client || !redirect) return page(400, 'This assistant cannot sign you in', '<p>It did not identify itself in a way this app accepts.</p>');
    const state = query.get('state'), challenge = query.get('code_challenge') ?? '';
    if (query.get('response_type') !== 'code') return back(redirect, state, { error: 'unsupported_response_type' });
    if (query.get('code_challenge_method') !== 'S256' || !CHALLENGE.test(challenge)) return back(redirect, state, { error: 'invalid_request' });
    if ((query.get('resource') ?? resource) !== resource) return back(redirect, state, { error: 'invalid_target' });
    const asked = { subject, query: query.toString() };
    if (!posted) {
      const local = LOOPBACK.has(redirect.hostname);
      return page(200, `Let ${client.name} use your ${name} account?`, `<p><strong>${escaped(client.name)}</strong> (${escaped(new URL(id).host)}) wants to act for you in ${escaped(name)}.</p>
<p>You will be sent back to <strong>${escaped(redirect.host)}</strong>.</p>${local ? '<p class="note">That is a program on this device. Go on only if you started this yourself, just now.</p>' : ''}
<form method="post" action="${escaped(authorizeUrl)}">${[...query, ['consent', sealed('consent', { ...asked, until: Date.now() + CONSENT_TTL_S * 1000 })]]
    .map(([key = '', value = '']) => `<input type="hidden" name="${escaped(key)}" value="${escaped(value)}">`).join('')}
<button name="decision" value="allow">Allow</button><button name="decision" value="deny">Deny</button></form>`);
    }
    // The answer must be to the question this person was shown: the same request, for the same person, not long ago.
    const consent = opened('consent', form.get('consent') ?? '');
    if (!isRecord(consent) || consent.subject !== subject || consent.query !== asked.query || typeof consent.until !== 'number' || consent.until < Date.now()) {
      return page(400, 'This page has expired', '<p>Go back to the assistant and connect again.</p>');
    }
    if (form.get('decision') !== 'allow') return back(redirect, state, { error: 'access_denied' });
    const code = randomBytes(32).toString('base64url'), scope = [...scopes, ...((query.get('scope') ?? '').split(' ').includes('offline_access') ? ['offline_access'] : [])].join(' ');
    await keys.add(kept('code', code), JSON.stringify({ subject, client: id, redirect: given, challenge, scope } satisfies Grant), CODE_TTL_S);
    return back(redirect, state, { code });
  }

  async function token(request: Request): Promise<Response> {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...OPEN, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' } });
    if (request.method !== 'POST' || !(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/x-www-form-urlencoded')) return tokenError('invalid_request');
    const form = await formOf(request), type = form.get('grant_type');
    if (type !== 'authorization_code' && type !== 'refresh_token') return tokenError('unsupported_grant_type');
    const given = form.get(type === 'refresh_token' ? 'refresh_token' : 'code') ?? '';
    // Taken, so used once: a second request with the same code or refresh token finds nothing.
    const grant = given === '' ? null : parseJson(await keys.take(kept(type === 'refresh_token' ? 'refresh' : 'code', given)) ?? '') as Grant | undefined;
    if (!isRecord(grant) || grant.client !== form.get('client_id') || (form.get('resource') ?? resource) !== resource) return tokenError('invalid_grant');
    if (type === 'authorization_code') {
      const verifier = form.get('code_verifier') ?? '';
      if (!VERIFIER.test(verifier) || !same(createHash('sha256').update(verifier).digest('base64url'), grant.challenge ?? '')
        || (form.get('redirect_uri') ?? grant.redirect) !== grant.redirect) return tokenError('invalid_grant');
    }
    const refresh = randomBytes(32).toString('base64url'), { subject, client, scope } = grant;
    await keys.add(kept('refresh', refresh), JSON.stringify({ subject, client, scope } satisfies Grant), REFRESH_TTL_S);
    return Response.json({ access_token: sealed('access', { sub: subject, aud: resource, client, scope, exp: Math.floor(Date.now() / 1000) + ACCESS_TTL_S }),
      token_type: 'Bearer', expires_in: ACCESS_TTL_S, refresh_token: refresh, scope }, { headers: OPEN });
  }

  // No keys to fetch here: this server signed the token itself.
  function checked(request: Request): McpToken | Response {
    const given = bearerOf(request);
    if (given === undefined) return refuse(401);
    const claims = opened('access', given);
    if (!isRecord(claims) || claims.aud !== resource || typeof claims.sub !== 'string' || typeof claims.exp !== 'number' || claims.exp <= Date.now() / 1000) return refuse(401, 'invalid_token');
    const granted = typeof claims.scope === 'string' ? claims.scope.split(' ').filter(Boolean) : [];
    return scopes.every(scope => granted.includes(scope)) ? { subject: claims.sub, scopes: granted, claims } : refuse(403, 'insufficient_scope');
  }

  const paths = { metadata: `/.well-known/oauth-authorization-server${base}`, resource: metadataPath, authorize: `${base}/authorize`, token: `${base}/token` };
  return {
    metadataUrl: pointer,
    metadata,
    async handle(request) {
      const { pathname } = new URL(request.url), read = request.method === 'GET' || request.method === 'HEAD';
      if (pathname === paths.resource && read) return metadata();
      if (pathname === paths.metadata && read) {
        return Response.json({ issuer, authorization_endpoint: authorizeUrl, token_endpoint: `${at.origin}${paths.token}`, response_types_supported: ['code'],
          grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'],
          client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true, scopes_supported: [...scopes, 'offline_access'] },
        { headers: { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600' } });
      }
      if (pathname === paths.authorize && (read || request.method === 'POST')) return authorization(request);
      return pathname === paths.token ? token(request) : null;
    },
    authorize: request => Promise.resolve(checked(request)) };
}
