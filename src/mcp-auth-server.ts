import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Keys } from './credentials.js';
import { guardedFetch } from './guard.js';
import { bodyText } from './http.js';
import { readCappedBody } from './http-response.js';
import { bearerOf, protectedResource, type McpAuth, type McpToken } from './mcp-auth.js';
import { isRecord, parseJson } from './rules.js';

/** What a person reads on the server's pages. What is in braces is filled in, and each line keeps all of its own. */
export type McpAuthWords = Record<keyof typeof WORDS, string>;
/** How the pages look and read. What is left out stays as it is, in English. */
export type McpAuthPage = { lang?: string; css?: string; words?: Partial<McpAuthWords> };
export type McpAuthServerConfig = {
  /** Where this server answers, as the outside world sees it: an HTTPS address of your app, with or without a path, such as `https://app.example.com/oauth`. */
  issuer: string;
  /** The URL of your MCP endpoint, exactly as a person enters it in their assistant. */
  resource: string;
  /** At least 32 random characters that you keep, and use for nothing else. It signs every token: change it and everyone signs in again. */
  secret: string;
  /** Your key store, as the handler has it, one that can read a key as every bundled one can. It holds each sign-in code for a minute, each sign-in for thirty days, and a mark for each person's assistant until they end it. */
  keys: Keys & { get: NonNullable<Keys['get']> };
  /** Who is signed in to your app in this browser, from its session cookie: their id as your app knows it, or `null`. */
  user: (request: Request) => string | null | undefined | Promise<string | null | undefined>;
  /** Your app's sign-in page. Someone who is not signed in is sent there, with `return_to` holding where to send them back. */
  signInUrl: string;
  /** Your app's name, as the person reads it when asked to let an assistant in. */
  name: string;
  /** The scopes a token carries and the endpoint asks for. */
  scopes?: readonly string[];
  /** The assistants that may sign people in, by client id. Any assistant that publishes a client document, when this is left out. */
  clients?: readonly string[];
  /** Where assistants that publish no client document, and register themselves instead, may send a person back: the addresses, or `any`. They are turned away when this is left out. */
  registration?: 'any' | readonly string[];
  /** Who a request comes from, such as the address your proxy passes on, for each to send only so many. No limit when this is left out, or for a request it answers with nothing. */
  caller?: (request: Request) => string | null | undefined;
  /** The look and the language of the pages, for the person whose browser sent the request. */
  page?: (request: Request) => McpAuthPage | Promise<McpAuthPage>;
  /** Reads an assistant's client document. By default one that refuses private addresses, plain HTTP and redirects. */
  fetch?: typeof fetch };
export type McpAuthServer = McpAuth & {
  /** Answers a request to one of this server's addresses, or resolves to `null` for any other request. */
  handle(request: Request): Promise<Response | null>;
  /** Ends every sign-in this person made in this assistant, by the `client` of a token's claims, at once. They can connect it again. */
  signOut(subject: string, client: string): Promise<void> };

const CODE_TTL_S = 60, ACCESS_TTL_S = 900, REFRESH_TTL_S = 2_592_000, MARK_TTL_S = 315_360_000, CONSENT_TTL_S = 600, CLIENT_FRESH_MS = 300_000, CLIENT_RETRY_MS = 60_000, CLIENT_STALE_MS = 3_600_000,
  CLIENT_TIMEOUT_MS = 5000, MAX_CLIENT_BYTES = 65_536, MAX_CLIENTS = 64, READS_A_MINUTE = 10, MAX_READERS = 4096, MAX_FORM_BYTES = 65_536, MAX_ASKED_BYTES = 32_768, MAX_REDIRECTS = 2000,
  // Ten requests a second from one caller, and a hundred in a burst: the last of them is this far ahead of its turn.
  CALL_MS = 100, BURST_MS = 9900;
// RFC 7636: what a client proves a code with, and the hash of it that it sent first.
const VERIFIER = /^[\w.~-]{43,128}$/u, CHALLENGE = /^[\w-]{43}$/u;
const ASKED = ['response_type', 'client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method', 'state', 'scope', 'resource'];
const GRANTED = ['grant_type', 'client_id', 'code', 'code_verifier', 'redirect_uri', 'refresh_token', 'resource'];
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const loopback = (url: URL) => url.protocol === 'http:' && LOOPBACK.has(url.hostname);
const escaped = (text: string) => text.replace(/[&<>"']/gu, each => `&#${String(each.charCodeAt(0))};`);
const WORDS = {
  title: 'Let an assistant use your {app} account?', asks: '{assistant} wants to act for you in {app}.', says: 'It says who it is on {host}, at {id}.', back: 'You will be sent back to {redirect}.', registered: 'It gave this name itself, and nobody has checked it.',
  device: 'That is a program on this device. Go on only if you started this yourself, just now.', allow: 'Allow', deny: 'Deny',
  unknownTitle: 'This assistant cannot sign you in', unknown: 'It sent a request this app cannot answer ({code}).',
  expiredTitle: 'This page has expired', expired: 'Go back to the assistant and connect again.', foreignTitle: 'This request was refused', foreign: 'It did not come from this page.',
  busyTitle: 'Too many requests', busy: 'Wait a minute, then go back to the assistant and connect again.' } as const;
const marks = (text: string) => [...new Set(text.match(/\{\w+\}/gu))].sort().join(' ');
// A line of the page: the words as text, and what is filled in as it was made for the page.
function lineOf({ words = {} }: McpAuthPage, filled: Readonly<Record<string, string>>) {
  return (key: keyof typeof WORDS) => {
    const own = words[key] ?? WORDS[key];
    // A translation that lost the assistant's name, or where a person is sent, would ask them about something they cannot see.
    if (marks(own) !== marks(WORDS[key])) throw new TypeError(`page_words_invalid: ${key}`);
    return escaped(own).replace(/\{(\w+)\}/gu, (_all, name: string) => filled[name] ?? '');
  };
}
const html = (status: number, { lang = 'en', css = '' }: McpAuthPage, title: string, body: string) => new Response(`<!doctype html><html lang="${escaped(lang)}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:30rem;margin:4rem auto;padding:0 1rem;overflow-wrap:anywhere}button{font:inherit;padding:.5rem 1rem;margin-right:.5rem}p.note{color:#a15c00}
${css.replaceAll('</', '<\\/')}</style>
</head><body><h1>${title}</h1>${body}</body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
  // No other page may frame this one, and nothing on it loads or runs. Its address is not told to the assistant's site, but its own form still says where it came from.
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'", 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin' } });
const OPEN = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
const tokenError = (error: string) => Response.json({ error }, { status: 400, headers: OPEN });
// A request that says one of these twice says nothing that can be relied on.
const repeated = (form: URLSearchParams, names: readonly string[]) => names.some(each => form.getAll(each).length > 1);
// A loopback address as it was written, without its port.
const portless = (address: string) => address.replace(/^(http:\/\/(?:localhost|127\.0\.0\.1|\[::1\]))(?::\d+)?(?=[/?#]|$)/u, '$1');

type Client = { name: string; redirects: readonly string[] };
// An assistant that registered is its own record, signed: its id says all there is, and nothing is kept of it.
const REGISTERED = 'registered.';
// What a person can read of a name: nothing that hides, sixty characters of it, whole ones, since half of one would be shown as a broken sign.
function readable(name: unknown): string | null {
  const shown = typeof name === 'string' ? /^.{0,60}/su.exec(name.replace(/[\p{C}\p{Default_Ignorable_Code_Point}]/gu, '').replace(/\s+/gu, ' ').trim())?.[0] ?? '' : '';
  return /[\p{L}\p{N}]/u.test(shown) ? shown : null;
}
// Where a person may be sent at all: on the web, or on their own machine.
function sendable(address: string): URL | undefined {
  const url = URL.canParse(address) ? new URL(address) : undefined;
  return url && (url.protocol === 'https:' || loopback(url)) && url.hash === '' && url.username === '' && url.password === '' ? url : undefined;
}
// RFC 8252: a program on a person's machine listens on whatever port is free, so for a loopback address alone the port, and nothing else, is left out of the comparison.
const sameAddress = (listed: string, given: string) => listed === given || (loopback(new URL(given)) && portless(listed) === portless(given));
// `read` is when the document was last read whole, `tried` when it was last asked for, and `failed` says that try got no document.
type Known = { client: Client; read: number; tried: number; failed: boolean };
type Grant = { subject: string; client: string; scope: string; mark?: string; redirect?: string; challenge?: string; current?: string };

/**
 * A sign-in server for your MCP endpoint, inside your app: assistants send a person to it, your app's own sign-in says who they are, they are asked
 * whether to let the assistant in, and the assistant gets a token the endpoint accepts. It is for one endpoint, and for assistants that publish a client document.
 * `handle(request)` answers its addresses, and `authorize(request)` checks a request to the endpoint, as `mcpAuth` does.
 */
export function mcpAuthServer({ issuer, resource, secret, keys, user, signInUrl, name, scopes = [], clients, registration, caller, page = () => ({}), fetch: send = guardedFetch }: McpAuthServerConfig): McpAuthServer {
  const at = new URL(issuer), base = at.pathname.replace(/\/$/u, '');
  // A sign-in that travels in the clear can be read and changed on the way. A loopback address is for a developer's own machine.
  if ((at.protocol !== 'https:' && !loopback(at)) || at.search !== '' || at.hash !== '') throw new TypeError('issuer_invalid');
  if (typeof secret !== 'string' || secret.length < 32) throw new TypeError('secret_short');
  if (!URL.canParse(signInUrl) || !['https:', 'http:'].includes(new URL(signInUrl).protocol)) throw new TypeError('sign_in_url_invalid');
  const pace = keys.pace?.bind(keys);
  if (caller && !pace) throw new TypeError('keys_pace_missing');
  if (Array.isArray(registration) && !registration.every(each => typeof each === 'string' && sendable(each) !== undefined)) throw new TypeError('registration_invalid');
  const { pointer, metadataPath, metadata, refuse } = protectedResource({ resource, issuer, scopes });
  const authorizeUrl = `${at.origin}${base}/authorize`;
  // Everything is signed with a key of this server for this endpoint: a second server with the same secret can use nothing of what this one signed or kept.
  const key = createHmac('sha256', secret).update(JSON.stringify([issuer, resource])).digest();
  // A value signed for one purpose is no good for another: a consent cannot pass for an access token.
  const sign = (purpose: string, text: string) => createHmac('sha256', key).update(`${purpose}\n${text}`).digest('base64url');
  // What is kept of a code or of a sign-in is under its keyed hash: the store alone can produce neither, and a new secret forgets them all.
  const kept = (purpose: 'code' | 'refresh', token: string) => `mcp-auth:${purpose}:${sign(purpose, token)}`;
  // A person's sign-ins in one assistant all name the same random mark, and are good for as long as it is kept: to end them is to take it, which leaves no moment in between.
  const markAt = (subject: string, client: string) => `mcp-auth:mark:${sign('mark', JSON.stringify([subject, client]))}`;
  // One made before there were marks has none, and is good until this says that they were ended. No more of them are made, so it is said once.
  const unmarkedEnd = (subject: string, client: string) => `mcp-auth:ended:${sign('ended', JSON.stringify([subject, client]))}`;
  const standing = async (subject: string, client: string, mark: unknown) => (mark === undefined ? await keys.get(unmarkedEnd(subject, client)) === null : await keys.get(markAt(subject, client)) === mark);
  // The mark for a new sign-in: the one that is there, or a first one.
  const markFor = async (subject: string, client: string) => {
    const at = markAt(subject, client), fresh = randomBytes(16).toString('base64url');
    return await keys.add(at, fresh, MARK_TTL_S) ? fresh : await keys.get(at) ?? '';
  };
  const same = (a: string, b: string) => {
    const left = Buffer.from(a), right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
  };
  const sealed = (purpose: string, value: unknown) => {
    const body = Buffer.from(JSON.stringify(value)).toString('base64url');
    return `${body}.${sign(purpose, body)}`;
  };
  const opened = (purpose: string, token: string): unknown => {
    const dot = token.indexOf('.'), body = token.slice(0, Math.max(dot, 0));
    return dot > 0 && same(token.slice(dot + 1), sign(purpose, body)) ? parseJson(Buffer.from(body, 'base64url').toString('utf8')) : undefined;
  };

  const permitted = (redirects: readonly string[]) => registration === 'any' || redirects.every(given => registration?.some(each => sameAddress(each, given)));
  // The assistant a registered id is of, while the app still lets one with its addresses in.
  const registered = (id: string): Client | null => {
    const client = registration === undefined ? undefined : opened('client', id.slice(REGISTERED.length)) as Client | undefined;
    return isRecord(client) && permitted(client.redirects) ? client : null;
  };
  // An assistant the app no longer lets in gets nothing more, old sign-in or not.
  const admitted = (id: string) => (id.startsWith(REGISTERED) ? registered(id) !== null : !clients || clients.includes(id));

  const known = new Map<string, Known>(), reading = new Map<string, Promise<Client | null>>(), readers = new Map<string, number[]>();
  // The document at a client id's address, or `null` when what is there is not one. It throws when the address cannot be asked just now.
  // The document must name the address as its own id, and its name is shown to a person, so it must have something to read and nothing that hides.
  async function documentAt(id: string): Promise<Client | null> {
    const answer = await send(id, { headers: { accept: 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS) });
    const text = answer.ok ? await bodyText(answer, CLIENT_TIMEOUT_MS, MAX_CLIENT_BYTES) : undefined;
    // Only "not here" is taken at its word. Any other refusal, or an answer that stalls on the way, may be the address having a bad moment.
    if ((!answer.ok && answer.status !== 404 && answer.status !== 410) || text === null) throw new TypeError('client_document_unavailable');
    const document = parseJson(text ?? '');
    if (!isRecord(document) || document.client_id !== id || !Array.isArray(document.redirect_uris)
      || !document.redirect_uris.every(each => typeof each === 'string')) return null;
    const shown = readable(document.client_name);
    return shown === null ? null : { name: shown, redirects: document.redirect_uris.filter(each => typeof each === 'string') };
  }
  // The assistant behind a client id, for the person who is connecting it. Its document is kept for five minutes, and asked for again after one when its address could not be reached.
  function clientOf(id: string, subject: string): Promise<Client | null> {
    if (id.startsWith(REGISTERED)) return Promise.resolve(registered(id));
    const url = URL.canParse(id) ? new URL(id) : undefined;
    if (!url || url.href !== id || url.protocol !== 'https:' || url.port !== '' || url.pathname === '/' || url.hash !== '' || url.username !== '' || url.password !== '' || id.length > 2048
      || !admitted(id)) return Promise.resolve(null);
    const found = known.get(id), now = Date.now();
    // While its address cannot be reached, a document read whole within the hour stays in use. One the address has taken back does not.
    const lasting = found && now - found.read < CLIENT_STALE_MS ? found.client : null;
    if (found && now - found.tried < (found.failed ? CLIENT_RETRY_MS : CLIENT_FRESH_MS)) return Promise.resolve(found.failed ? lasting : found.client);
    // People who connect the same assistant at the same moment share one read.
    const under = reading.get(id);
    if (under) return under;
    // One person can make this server read only so often, and the count is theirs alone. Out of reads, they get a kept document only if its address was found unreachable:
    // nobody is shown one that is merely due to be read again.
    const recent = (readers.get(subject) ?? []).filter(time => now - time < CLIENT_RETRY_MS);
    if (recent.length >= READS_A_MINUTE) return Promise.resolve(found?.failed ? lasting : null);
    readers.delete(subject);
    if (readers.size >= MAX_READERS) readers.delete(readers.keys().next().value ?? '');
    readers.set(subject, [...recent, now]);
    const read = documentAt(id).then(client => client && { client, read: Date.now(), failed: false }, () => lasting && { client: lasting, read: found?.read ?? 0, failed: true })
      .then(result => {
        // Only a document takes one of the places: addresses that hold none cannot push an assistant out.
        if (!result) known.delete(id);
        else {
          if (!known.has(id) && known.size >= MAX_CLIENTS) known.delete(known.keys().next().value ?? '');
          known.set(id, { ...result, tried: Date.now() });
        }
        return result?.client ?? null;
      }).finally(() => { reading.delete(id); });
    reading.set(id, read);
    return read;
  }
  // Where a person may be sent back: an address the assistant lists, to the letter.
  const redirectOf = (client: Client, given: string): URL | undefined => {
    const url = sendable(given);
    return url && client.redirects.some(each => sameAddress(each, given)) ? url : undefined;
  };

  // Back to the assistant, with who answered: it checks `iss` against the server it began with.
  const back = (redirect: URL, state: string | null, answer: Readonly<Record<string, string>>) => {
    const to = new URL(redirect);
    for (const [field, value] of Object.entries({ ...answer, ...(state === null ? {} : { state }), iss: issuer })) to.searchParams.set(field, value);
    return new Response(null, { status: 303, headers: { location: to.href, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
  };
  // A request that cannot be answered stays on this page. Nobody is sent to an address before they were shown it and chose to go there:
  // an assistant's document is whatever its author wrote, so its addresses are not to be trusted with a person who has not agreed.
  const notice = async (request: Request, status: number, kind: 'unknown' | 'expired' | 'foreign' | 'busy', code = '') => {
    const look = await page(request), line = lineOf(look, { code: escaped(code) });
    return html(status, look, line(`${kind}Title`), `<p>${line(kind)}</p>`);
  };

  async function authorization(request: Request): Promise<Response> {
    const posted = request.method === 'POST';
    // A form posted from another site's page is not this server's own consent page.
    if (posted && (request.headers.get('origin') ?? at.origin) !== at.origin) return notice(request, 403, 'foreign');
    const form = posted ? new URLSearchParams((await readCappedBody(request, MAX_FORM_BYTES))?.toString('utf8') ?? '') : new URL(request.url).searchParams;
    const query = new URLSearchParams(ASKED.flatMap((each): [string, string][] => { const value = form.get(each); return value === null ? [] : [[each, value]]; }));
    // What is asked comes back in the form of the page, so it is held to what that form can carry: a size, and nothing a browser rewrites on the way, as it does line ends.
    if (repeated(form, [...ASKED, 'consent', 'decision']) || query.toString().length > MAX_ASKED_BYTES || [...query.values()].some(value => /[\0\r\n]/u.test(value))) return notice(request, 400, 'unknown', 'invalid_request');
    const subject = await user(request);
    // Nothing is read for someone who is not signed in, and they are sent to this server's own address afterwards, whatever address the request came to.
    if (typeof subject !== 'string' || subject === '') {
      const signIn = new URL(signInUrl);
      signIn.searchParams.set('return_to', `${authorizeUrl}?${query.toString()}`);
      return new Response(null, { status: 303, headers: { location: signIn.href, 'cache-control': 'no-store' } });
    }
    const id = query.get('client_id') ?? '', given = query.get('redirect_uri') ?? '', client = await clientOf(id, subject), redirect = client ? redirectOf(client, given) : undefined;
    if (!client || !redirect) return notice(request, 400, 'unknown', 'invalid_client');
    const state = query.get('state'), challenge = query.get('code_challenge') ?? '';
    if (query.get('response_type') !== 'code') return notice(request, 400, 'unknown', 'unsupported_response_type');
    if (query.get('code_challenge_method') !== 'S256' || !CHALLENGE.test(challenge)) return notice(request, 400, 'unknown', 'invalid_request');
    if ((query.get('resource') ?? resource) !== resource) return notice(request, 400, 'unknown', 'invalid_target');
    const question = { subject, query: createHash('sha256').update(query.toString()).digest('base64url') };
    if (!posted) {
      const own = id.startsWith(REGISTERED), look = await page(request), line = lineOf(look, { app: escaped(name), assistant: `<strong><bdi>${escaped(client.name)}</bdi></strong>`, ...(own ? {} : { host: `<strong>${escaped(new URL(id).host)}</strong>`, id: escaped(id) }),
        redirect: `<strong>${escaped(redirect.host)}</strong>` });
      return html(200, look, line('title'), `<p>${line('asks')}</p>
<p${own ? ' class="note"' : ''}>${line(own ? 'registered' : 'says')}</p>
<p>${line('back')}</p>${loopback(redirect) ? `<p class="note">${line('device')}</p>` : ''}
<form method="post" action="${escaped(authorizeUrl)}">${[...query, ['consent', sealed('consent', { ...question, until: Date.now() + CONSENT_TTL_S * 1000 })]]
    .map(([field = '', value = '']) => `<input type="hidden" name="${escaped(field)}" value="${escaped(value)}">`).join('')}
<button name="decision" value="allow">${line('allow')}</button><button name="decision" value="deny">${line('deny')}</button></form>`);
    }
    // The answer must be to the question this person was shown: the same request, for the same person, not long ago.
    const consent = opened('consent', form.get('consent') ?? '');
    if (!isRecord(consent) || consent.subject !== subject || consent.query !== question.query || typeof consent.until !== 'number' || consent.until < Date.now()) {
      return notice(request, 400, 'expired');
    }
    if (form.get('decision') !== 'allow') return back(redirect, state, { error: 'access_denied' });
    const code = randomBytes(32).toString('base64url'), scope = [...scopes, ...((query.get('scope') ?? '').split(' ').includes('offline_access') ? ['offline_access'] : [])].join(' ');
    await keys.add(kept('code', code), JSON.stringify({ subject, client: id, redirect: given, challenge, scope, mark: await markFor(subject, id) } satisfies Grant), CODE_TTL_S);
    return back(redirect, state, { code });
  }

  // A sign-in is one record, which names the one refresh token that is good now. Each use replaces it.
  async function issued({ subject, client, scope, mark }: Grant, family: string): Promise<Response> {
    if (!await standing(subject, client, mark)) return tokenError('invalid_grant');
    const refresh = `${family}.${randomBytes(32).toString('base64url')}`;
    // Never a token whose sign-in was not kept: it would be refused at its first renewal.
    if (!await keys.add(kept('refresh', family), JSON.stringify({ subject, client, scope, ...(mark === undefined ? {} : { mark }), current: sign('refresh-token', refresh) } satisfies Grant), REFRESH_TTL_S)) return tokenError('invalid_grant');
    return Response.json({ access_token: sealed('access', { sub: subject, aud: resource, client, scope, mark, exp: Math.floor(Date.now() / 1000) + ACCESS_TTL_S }),
      token_type: 'Bearer', expires_in: ACCESS_TTL_S, refresh_token: refresh, scope }, { headers: OPEN });
  }
  const formOf = async (request: Request): Promise<URLSearchParams | null> => {
    const body = request.method === 'POST' && (request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/x-www-form-urlencoded')
      ? await readCappedBody(request, MAX_FORM_BYTES) : null;
    return body && new URLSearchParams(body.toString('utf8'));
  };
  // The sign-in a refresh token belongs to: its name, and what is kept of it.
  const signInOf = async (given: string) => {
    const family = given.slice(0, Math.max(given.indexOf('.'), 0)), record = family === '' ? null : await keys.get(kept('refresh', family));
    return { family, record, grant: parseJson(record ?? '') as Grant | undefined };
  };
  // RFC 7009: an assistant that is removed gives its sign-in back. The answer says nothing of whether there was one.
  async function revocation(request: Request): Promise<Response> {
    const form = await formOf(request), given = form?.get('token') ?? '', client = form?.get('client_id') ?? '';
    if (!form || repeated(form, ['token', 'client_id']) || given === '' || client === '') return tokenError('invalid_request');
    const { family, record, grant } = await signInOf(given);
    // Only for the token that is good now: its beginning alone, or one that was replaced, ends nothing here. So is one that is being replaced at this moment.
    if (record !== null && isRecord(grant) && grant.client === client && same(grant.current ?? '', sign('refresh-token', given))) await keys.take(kept('refresh', family), record);
    return new Response(null, { status: 200, headers: OPEN });
  }
  // RFC 7591: an assistant that publishes no document says here who it is. The same assistant gets the same id each time.
  async function register(request: Request): Promise<Response> {
    const body = request.method === 'POST' ? await readCappedBody(request, MAX_FORM_BYTES) : null, asked = parseJson(body?.toString('utf8') ?? '');
    const redirects: unknown = isRecord(asked) ? asked.redirect_uris : undefined, shown = isRecord(asked) ? readable(asked.client_name ?? 'An assistant') : null;
    if (!Array.isArray(redirects) || redirects.length === 0 || !redirects.every(each => typeof each === 'string' && sendable(each) !== undefined) || !permitted(redirects as string[])) return tokenError('invalid_redirect_uri');
    // The id goes with every request the assistant makes, so what is in it must stay short.
    if (shown === null || JSON.stringify(redirects).length > MAX_REDIRECTS) return tokenError('invalid_client_metadata');
    // A program that listens on another port each time is the same assistant all the same.
    const client: Client = { name: shown, redirects: (redirects as string[]).map(each => (loopback(new URL(each)) ? portless(each) : each)) };
    return Response.json({ client_id: REGISTERED + sealed('client', client), client_name: shown, redirect_uris: redirects, token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] }, { status: 201, headers: OPEN });
  }
  // How long a caller who sent too much has to wait, in seconds, or nothing for one who may go on.
  async function held(request: Request): Promise<number | undefined> {
    const who = caller?.(request);
    if (!who || !pace) return undefined;
    const wait = await pace(`mcp-auth:pace:${sign('pace', who)}`, CALL_MS, { maxWaitMs: BURST_MS });
    return wait > BURST_MS ? Math.ceil((wait - BURST_MS) / 1000) : undefined;
  }
  async function token(request: Request): Promise<Response> {
    const form = await formOf(request), type = form?.get('grant_type') ?? '', client = form?.get('client_id') ?? '';
    if (!form || repeated(form, GRANTED) || type === '' || client === '') return tokenError('invalid_request');
    if (type !== 'authorization_code' && type !== 'refresh_token') return tokenError('unsupported_grant_type');
    if ((form.get('resource') ?? resource) !== resource) return tokenError('invalid_target');
    const refused = !admitted(client);
    if (type === 'authorization_code') {
      const code = form.get('code') ?? '', verifier = form.get('code_verifier') ?? '';
      if (code === '' || verifier === '') return tokenError('invalid_request');
      // Taken, so used once: a second request with the same code finds nothing, and a code that was tried is spent whatever came with it.
      const grant = parseJson(await keys.take(kept('code', code)) ?? '') as Grant | undefined;
      return !isRecord(grant) || refused || grant.client !== client || !VERIFIER.test(verifier) || !same(createHash('sha256').update(verifier).digest('base64url'), grant.challenge ?? '')
        || (form.get('redirect_uri') ?? grant.redirect) !== grant.redirect ? tokenError('invalid_grant') : issued(grant, randomBytes(16).toString('base64url'));
    }
    const given = form.get('refresh_token') ?? '';
    if (given === '') return tokenError('invalid_request');
    const { family, record, grant } = await signInOf(given);
    if (record === null || !isRecord(grant) || refused || grant.client !== client) return tokenError('invalid_grant');
    // A refresh token that was already replaced is in two hands, the assistant's and a thief's, and nobody can tell which is asking: the sign-in ends for both.
    if (!same(grant.current ?? '', sign('refresh-token', given))) {
      await keys.take(kept('refresh', family));
      return tokenError('invalid_grant');
    }
    // Only the request that finds the record as it read it goes on, so two at the same moment cannot both renew.
    return await keys.take(kept('refresh', family), record) === null ? tokenError('invalid_grant') : issued(grant, family);
  }

  // No keys to fetch here: this server signed the token itself.
  async function checked(request: Request): Promise<McpToken | Response> {
    const given = bearerOf(request);
    if (given === undefined) return refuse(401);
    const claims = opened('access', given);
    // The key is this endpoint's own, so the audience can be no other. It is compared all the same: it is what the token says it is for.
    if (!isRecord(claims) || claims.aud !== resource || typeof claims.sub !== 'string' || typeof claims.exp !== 'number' || claims.exp <= Date.now() / 1000
      || !admitted(String(claims.client)) || !await standing(claims.sub, String(claims.client), claims.mark)) return refuse(401, 'invalid_token');
    const granted = typeof claims.scope === 'string' ? claims.scope.split(' ').filter(Boolean) : [];
    return scopes.every(scope => granted.includes(scope)) ? { subject: claims.sub, scopes: granted, claims } : refuse(403, 'insufficient_scope');
  }

  const paths = { metadata: `/.well-known/oauth-authorization-server${base}`, resource: metadataPath, authorize: `${base}/authorize`, token: `${base}/token`, revoke: `${base}/revoke`, register: `${base}/register` };
  return {
    metadataUrl: pointer,
    metadata,
    // By path alone: behind a proxy a request's own host is not the one the outside world used.
    async handle(request) {
      const { pathname } = new URL(request.url), { method } = request;
      if ((pathname === paths.resource || pathname === paths.metadata) && (method === 'GET' || method === 'HEAD')) {
        const document = pathname === paths.resource ? metadata() : Response.json({ issuer, authorization_endpoint: authorizeUrl, token_endpoint: `${at.origin}${paths.token}`, revocation_endpoint: `${at.origin}${paths.revoke}`, revocation_endpoint_auth_methods_supported: ['none'],
          ...(registration === undefined ? {} : { registration_endpoint: `${at.origin}${paths.register}` }),
          response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'],
          token_endpoint_auth_methods_supported: ['none'], client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true,
          scopes_supported: [...scopes, 'offline_access'] }, { headers: { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600' } });
        return method === 'HEAD' ? new Response(null, { status: document.status, headers: document.headers }) : document;
      }
      const answer = pathname === paths.authorize && (method === 'GET' || method === 'POST') ? authorization : pathname === paths.token ? token : pathname === paths.revoke ? revocation
        : pathname === paths.register && registration !== undefined ? register : null;
      if (!answer) return null;
      if (method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...OPEN, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' } });
      const wait = await held(request);
      if (wait === undefined) return answer(request);
      const busy = answer === authorization ? await notice(request, 429, 'busy') : Response.json({ error: 'temporarily_unavailable' }, { status: 429, headers: OPEN });
      busy.headers.set('retry-after', String(wait));
      return busy;
    },
    authorize: checked,
    async signOut(subject, client) {
      // Kept as long as a mark: one of these that was being renewed just now is stored after this, and must not outlast it.
      await keys.add(unmarkedEnd(subject, client), '', MARK_TTL_S);
      await keys.take(markAt(subject, client));
    } };
}
