import * as oauth from 'oauth4webapi';
import { lookupNames } from './account.js';
import type { AppKeyOption, Entry, Kept, Plain, Values, ValuesOption, When } from './catalogue.js';
import { GrantRevoked, ProviderHttpError } from './errors.js';
import { refused } from './guard.js';
import { appKeyOf, callBase, callRequest, checkSigned, createClient, defaultFetch, filledBase, filledHeaders, keyForms, preflight, type ProviderResponse } from './http.js';
import { classify, codeOf, emptyAnswers, readCappedBody, responseJson, safeDetail, sentWith } from './http-response.js';
import { ENGINE_PARAMS, exchangeParamsOf, fill, holds, listOf, namedHosts, oauthUrls, parseJson, placeholders, plainFields, plainValue, readPath, readValues } from './rules.js';

export type Grant = { accessToken: string; refreshToken: string | null; expiresAt: string | null };
/** The app's OAuth 2 client: a public client's (`clientAuth: 'none'`) has no secret. */
export type OAuthClient<E extends Entry = Entry> = E['auth'][0] extends { clientAuth: 'none' } ? { clientId: string }
  : { clientId: string; clientSecret: string };
type AnyClient = { clientId: string; clientSecret?: string }; // an untyped caller's secret for a public client is never sent
const rawBasic = (entry: Entry) => entry.auth[0].kind === 'oauth2' && entry.auth[0].clientAuth === 'basicRaw';
/** @internal The app's client id, checked as a `{clientId}` template checks it (a string, not blank), before a credential
 * is read: an entry whose URLs and headers name none still sends it. Raw Basic splits the user from the password at the
 * first colon, so under `'basicRaw'` the id holds none (the secret may), and sends it as UTF-8, which has no bytes for a
 * lone surrogate: `header_value_invalid`, as a header refuses a value it cannot carry. */
export function clientIdOf(entry: Entry, clientId: unknown): string {
  const id = fill('{clientId}', () => (typeof clientId === 'string' ? plainValue({ clientId }, 'clientId') : undefined), entry.id);
  if (!rawBasic(entry)) return id;
  if (id.includes(':')) throw new TypeError(`client_id_invalid: ${entry.id}`);
  if (!id.isWellFormed()) throw new TypeError(`header_value_invalid: ${entry.id} {clientId}`);
  return id;
}
/** HTTP Basic's value of a user and a password as given (RFC 7617), UTF-8. */
const basic = (user: string, password: string) => Buffer.from(`${user}:${password}`).toString('base64');
/** The client with its public id read and checked now and its secret read only when a request needs it, once. */
const idFirst = (entry: Entry, client: AnyClient): AnyClient => {
  const clientId = clientIdOf(entry, client.clientId);
  return { clientId, get clientSecret() { return client.clientSecret ?? ''; } };
};
/** A refresh's input, which may be left out only when its values may, and needs the app's `redirectUri` where the entry
 * repeats it. */
type RefreshInput<E extends Entry, I = { fetch?: typeof globalThis.fetch; redirectUri?: string } & ValuesOption<Kept<E>>
  & (E['auth'][0] extends { repeat: readonly (infer R)[] } ? 'redirect_uri' extends R ? { redirectUri: string } : unknown : unknown)>
  = Partial<I> extends I ? [input?: I] : [input: I];
/** The scope a token request repeats: the authorize request's (`scopes.default`, joined as it joins them). */
const askedScope = (entry: Entry, separator = ' ') => (entry.scopes?.default ?? []).join(separator);

/** @internal The entry's OAuth 2 URLs, each filled and checked by the base's rule from the plain fields alone (no secret,
 * no saved value: none exists before the exchange); the refresh URL as a refresh is sent, a named host also (Wrike's).
 * `{clientId}`, one encoded segment of the authorize URL and a `client` revoke's, is the app's id, else a stand-in. */
export function endpoints(entry: Entry, values: Values = {}, clientId = 'client') {
  const [auth] = entry.auth;
  const urls = oauthUrls(entry);
  if (auth.kind !== 'oauth2' || urls === undefined) throw new TypeError('oauth_unsupported');
  const pick = (names: string[]) => Object.fromEntries(names.map(name => [name, values[name]]));
  const plain = pick(plainFields(entry).map(({ name }) => name));
  const url = (template: string, from = plain) => new URL(filledBase(entry, from, template));
  const signed = entry.revoke !== undefined && 'client' in entry.revoke ? entry.revoke.client.url : undefined;
  return { config: auth, authorize: url(urls.authorize, { ...plain, clientId }), token: url(urls.token),
    refresh: () => url(urls.refresh, { ...plain, ...pick(Object.keys(namedHosts(entry))) }),
    revoke: urls.revoke === undefined ? undefined : url(urls.revoke), clientRevoke: signed === undefined ? undefined : url(signed, { ...plain, clientId }) };
}

/** The token answer's top-level keys the entry reads (`identify`, `save`), then `scope` when every scope must be granted.
 * Never the token's own key: the token is not returned or stored. */
function tokenAnswerKeys(entry: Entry): string[] {
  const [auth] = entry.auth;
  const withheld = auth.kind === 'token' ? [(auth.request.token ?? 'access_token').split('.')[0]] : ['access_token', 'refresh_token'];
  const keys = lookupNames(entry).filter(name => name.startsWith('tokenAnswer.')).map(name => name.split('.')[1] ?? '')
    .filter(key => !withheld.includes(key));
  return [...new Set([...keys, ...(entry.scopes?.requireGranted ? ['scope'] : [])])];
}

/** Only the token answer's keys the entry reads: nothing else of it leaves the engine. */
function tokenAnswerOf(entry: Entry, answer: unknown): Record<string, unknown> {
  return Object.fromEntries(tokenAnswerKeys(entry).map((key): [string, unknown] => [key, readPath(answer, key)])
    .filter(([, value]) => value !== undefined));
}

/** The consent URL. Every OAuth 2 URL of the entry but the refresh URL is filled from `values` and checked first, so a
 * value its token or revoke URL (an RFC 7009 or a `client` revoke) would refuse is refused before the person is sent anywhere. */
export function authorizeUrl<const E extends Entry>(entry: E, input: {
  clientId: string; redirectUri: string; scopes: readonly string[]; state: string; codeChallenge?: string } & ValuesOption<Plain<E>>): URL {
  // Each input read once, here, the client id after every check that needs none: the values checked are the values sent.
  const { redirectUri, state, codeChallenge, scopes: given } = input;
  const values = readValues(entry, input.values);
  const { config } = endpoints(entry, values); // every URL checked with a stand-in id, before the client id is read
  filledHeaders(entry, values, true, 'client', 'app-key'); // and the headers a connect sends
  if (!state.trim()) throw new TypeError('state_required');
  const asked = listOf(given); // the scopes compared are the scopes sent
  const fixed = config.repeat?.includes('scope') === true;
  if (fixed && JSON.stringify(asked) !== JSON.stringify(entry.scopes?.default ?? [])) throw new TypeError(`scopes_fixed: ${entry.id}`);
  const scopes = fixed ? entry.scopes?.default ?? [] : asked; // the entry's own, where its token requests repeat them
  if (config.pkce !== false && !codeChallenge) throw new TypeError('code_challenge_required');
  const clientId = clientIdOf(entry, input.clientId); // the id its path and its header take is the id sent
  const url = endpoints(entry, values, clientId).authorize;
  filledHeaders(entry, values, true, clientId, 'app-key');
  url.searchParams.set('client_id', clientId);
  if (scopes.length > 0) url.searchParams.set('scope', scopes.join(config.scopeSeparator ?? ' '));
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);
  if (codeChallenge) {
    url.searchParams.set('code_challenge', codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
  }
  // The entry's parameters never replace the engine's own; they still replace one the authorize URL carries.
  for (const [key, value] of Object.entries(config.authorizeParams ?? {})) if (!ENGINE_PARAMS.includes(key)) url.searchParams.set(key, value);
  return url;
}

export async function pkcePair(): Promise<{ verifier: string; challenge: string }> {
  const verifier = oauth.generateRandomCodeVerifier();
  return { verifier, challenge: await oauth.calculatePKCECodeChallenge(verifier) };
}

type CustomFetch = NonNullable<oauth.HttpRequestOptions<'POST', URLSearchParams>[typeof oauth.customFetch]>;

/** The form oauth4webapi builds, sent as one JSON object of the same names and values. */
const jsonBodies = (fetch: typeof globalThis.fetch): CustomFetch => (url, options) => fetch(url, { ...options,
  headers: { ...options.headers, 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(options.body)) });

/** A grant's 2xx answer (an exchange or a refresh; a revoke sends no `grant_type`) read as RFC 6749 §5.1 reads it, before
 * oauth4webapi does: no `token_type` is Bearer (ClickUp's states none); an `id_token` is a name an OAuth 2 client that
 * asked no `openid` ignores; a `null` scope is absent; a list of strings is those scopes, joined as the entry joins them. */
const asRfc6749 = (send: CustomFetch, separator: string): CustomFetch => async (url, options) => {
  const response = await send(url, options);
  if (!response.ok || !options.body.has('grant_type')) return response;
  const body: unknown = await response.clone().json().catch(() => null);
  if (typeof body !== 'object' || body === null || !('access_token' in body)) return response;
  const { scope, ...rest } = Object.fromEntries(Object.entries(body).filter(([key]) => key !== 'id_token'));
  const scopes = Array.isArray(scope) && scope.every(item => typeof item === 'string') ? scope.join(separator) : scope ?? undefined;
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return Response.json({ token_type: 'bearer', ...rest, ...(scopes === undefined ? {} : { scope: scopes }) }, { status: response.status, headers });
};

/** A refresh posts to the entry's `refreshUrl` when it names one; every other request to its `tokenUrl`. The app's
 * `fetch`, else the entry's default: the address guard for a typed host. */
function context(entry: Entry, credentials: AnyClient, given: typeof globalThis.fetch | undefined, refresh: boolean, urls: ReturnType<typeof endpoints>) {
  // Each URL passes the one check every URL the library sends to passes, before anything is sent.
  const { config, token, refresh: renew, revoke } = urls;
  const fetch = given ?? defaultFetch(entry);
  const as: oauth.AuthorizationServer = { issuer: token.origin, token_endpoint: (refresh ? renew() : token).href,
    ...(revoke ? { revocation_endpoint: revoke.href } : {}) };
  const clientId = clientIdOf(entry, credentials.clientId); // read once, after the URLs: the id sent is the id kept from any detail
  const client = { client_id: clientId };
  const secret = config.clientAuth === 'none' ? undefined : credentials.clientSecret ?? ''; // read once; a public client has none
  const auth: oauth.ClientAuth = secret === undefined ? oauth.None() : config.clientAuth === 'basicRaw'
    ? (_as, { client_id: id }, _body, headers) => { headers.set('authorization', `Basic ${basic(id, secret)}`); }
    : (config.clientAuth === 'basic' ? oauth.ClientSecretBasic : oauth.ClientSecretPost)(secret);
  return {
    config, as, client, auth, secrets: [secret ?? '', ...basicValues(entry, clientId, secret)],
    options: { [oauth.customFetch]: asRfc6749(config.json ? jsonBodies(fetch) : fetch, config.scopeSeparator ?? ' '), signal: AbortSignal.timeout(entry.http.timeoutMs ?? 30_000) },
    processing: { recognizedTokenTypes: Object.fromEntries((config.tokenTypes ?? []).map(type => [type.toLowerCase(), () => undefined])) },
  };
}

type Context = ReturnType<typeof context>;

/** The client's Basic values, raw and form-encoded first (as oauth4webapi sends it): no error detail echoes either,
 * whatever the request sends. None for a public client. Under `'basicRaw'`, the raw pair alone, its secret refused as
 * `'basic'` refuses it, before anything is sent: empty is `template_missing`, as a blank client id is, and a lone
 * surrogate `header_value_invalid`, as for the id. */
function basicValues(entry: Entry, clientId: string, secret: string | undefined): string[] {
  if (secret === undefined) return [];
  if (rawBasic(entry)) {
    if (secret === '') throw new TypeError(`template_missing: ${entry.id} {clientSecret}`);
    if (!secret.isWellFormed()) throw new TypeError(`header_value_invalid: ${entry.id} {clientSecret}`);
    return [basic(clientId, secret)];
  }
  return [basic(clientId, secret), formBasic(clientId, secret)];
}

/** RFC 6749 §2.3.1's Basic value of the client, its id and secret each form-encoded first, as oauth4webapi sends it for
 * `clientAuth: 'basic'`. */
function formBasic(clientId: string, secret: string): string {
  const sent = new Headers();
  void oauth.ClientSecretBasic(secret)({ issuer: 'https://client.invalid' }, { client_id: clientId }, new URLSearchParams(), sent);
  return sent.get('authorization')?.slice('Basic '.length) ?? '';
}

/** The first of a revoke's kinds the grant holds, refresh before access as the entry lists them, read once each: an
 * RFC 7009 revoke's list and a `client` revoke's alike. */
const firstToken = (kinds: readonly ('refresh' | 'access')[], grant: { accessToken?: string; refreshToken?: string | null }) =>
  kinds.map(kind => (kind === 'refresh' ? grant.refreshToken : grant.accessToken)).find((value): value is string => typeof value === 'string' && value !== '');

/** `send`, each request also ended by `signal`, its own signals (the call's, a `Request`'s) kept. A request asked for
 * once a signal has ended is never handed to `send`: a `fetch` that ignores the signal still gets no credential. */
const within = (signal: AbortSignal, send: typeof globalThis.fetch): typeof globalThis.fetch => (input, init) => {
  const ended = AbortSignal.any([signal, init?.signal, input instanceof Request ? input.signal : null].filter(each => each instanceof AbortSignal));
  return ended.aborted ? Promise.reject(ended.reason as Error) : send(input, { ...init, signal: ended });
};

/** A limit or an outage, read by its status and headers alone, as a call's answer with no body and no error rules is (the
 * wait `retry.wait` or a rate limit rule reads from a header, and `Retry-After`): whatever the body says, no refusal of
 * the grant. A 5xx is an outage, whatever rate limit rule its headers match: no rule is read, so it carries the wait a
 * call's 5xx no rule matches would. */
function limitOrOutage(entry: Entry, status: number, headers: Headers): Error | null {
  if (status !== 429 && status < 500) return null;
  const http = status === 429 ? entry.http : { ...entry.http, rateLimit: { when: [] } };
  return classify({ http }, { status, headers, data: undefined });
}

/** Whether an answer is read by its status alone: a redirect, a limit or an outage. */
const byStatus = (status: number) => (status >= 300 && status < 400) || status === 429 || status >= 500;

/** A revoke's answer read by its status alone (a 3xx `request_failed`, a 429 or a 5xx as `limitOrOutage` reads it), or
 * null: whatever its body says, no refusal of the grant. */
const unanswered = (entry: Entry, { status, headers }: { status: number; headers: Headers }) =>
  byStatus(status) ? limitOrOutage(entry, status, headers) ?? new ProviderHttpError('request_failed', status) : null;

/** The fetch a revoke sends through: an answer its status alone decides reaches no reader with its body, which is never
 * read (one that breaks mid-read keeps its status and wait). */
const statusFirst = (fetch: typeof globalThis.fetch): typeof globalThis.fetch => async (url, init) => {
  const response = await fetch(url, init);
  if (!byStatus(response.status)) return response;
  void response.body?.cancel().catch(() => undefined);
  return new Response(null, { status: response.status, headers: response.headers });
};

/** An OAuth refusal: `invalid_grant` or a revoked code is a gone grant; the detail never holds what the request sent. */
function refusal(code: string, entry: Entry, status: number, secrets: readonly string[]): Error {
  const detail = safeDetail(code, secrets);
  if (code === 'invalid_grant' || entry.errors?.revoked?.includes(code)) return new GrantRevoked(detail);
  return new ProviderHttpError('request_failed', status, detail);
}

async function send(c: Context, entry: Entry, secrets: readonly string[], work: () => Promise<Response>, exchange = false): Promise<Response> {
  let response: Response;
  try {
    response = await work();
  } catch (error) {
    if (refused(error)) throw error; // the address guard's refusal, by identity: never one an app's fetch made up
    throw new ProviderHttpError('unavailable', null);
  }
  if (exchange) return response; // the exchange reads every answer itself
  const limited = limitOrOutage(entry, response.status, response.headers);
  if (limited) throw limited;
  // A refusal is read from its body: oauth4webapi reads a `WWW-Authenticate` challenge (Doorkeeper's on every error) first.
  if (!response.ok && response.headers.has('www-authenticate')) {
    return new Response(response.body, { status: response.status, headers: [...response.headers].filter(([name]) => name !== 'www-authenticate') });
  }
  const { failed } = c.config;
  if (failed !== undefined && response.status === 200) {
    let body: unknown;
    try {
      body = await response.clone().json();
    } catch {
      throw new ProviderHttpError('invalid_response', response.status);
    }
    const code = codeOf(entry.errors, body);
    if (holds(failed, { status: response.status, headers: response.headers, body, code })) {
      throw refusal(code ?? '', entry, response.status, secrets);
    }
  }
  return response;
}

function processingError(error: unknown, entry: Entry, status: number, secrets: readonly string[]): Error {
  if (error instanceof oauth.ResponseBodyError) return refusal(error.error, entry, status, secrets);
  return new ProviderHttpError(status >= 200 && status < 300 ? 'invalid_response' : 'request_failed', status);
}

function grant(answer: oauth.TokenEndpointResponse, fallback: string | null): Grant {
  return { accessToken: answer.access_token, refreshToken: answer.refresh_token ?? fallback,
    expiresAt: answer.expires_in === undefined ? null : new Date(Date.now() + answer.expires_in * 1000).toISOString() };
}

export async function exchangeCode<const E extends Entry>(entry: E, client: OAuthClient<E>, input: { code: string; redirectUri: string;
  codeVerifier?: string | undefined; fetch?: typeof globalThis.fetch } & ValuesOption<Plain<E>>): Promise<{ grant: Grant; extras: Record<string, unknown> }> {
  const fixed = exchangeParamsOf(entry); // read and checked before the input and the client: the values checked are the values sent
  const { values, redirectUri, fetch } = input; // each input read once: the verifier, the client and the code after the checks
  if (typeof redirectUri !== 'string' || !redirectUri.trim()) throw new TypeError(`redirect_uri_required: ${entry.id}`);
  const urls = endpoints(entry, readValues(entry, values));
  const app = idFirst(entry, client); // the public id before the verifier, the client secret last
  const { codeVerifier } = input; // the verifier checked is the verifier sent and redacted
  if (urls.config.pkce !== false && !codeVerifier?.trim()) throw new TypeError('code_verifier_required');
  const { code } = input;
  const params = new URLSearchParams({ code, redirect_uri: redirectUri }); // the form, before the client secret is read
  if (codeVerifier) params.set('code_verifier', codeVerifier);
  if (urls.config.repeat?.includes('scope')) params.set('scope', askedScope(entry, urls.config.scopeSeparator));
  for (const [key, value] of fixed) params.set(key, value);
  const c = context(entry, app, fetch, false, urls);
  const secrets = [...c.secrets, code, codeVerifier ?? ''];
  const response = await send(c, entry, secrets, () => oauth.genericTokenEndpointRequest(c.as, c.client, c.auth, 'authorization_code', params, c.options), true);
  const refused = firstTokenError(entry, await firstAnswer(response.ok ? response.clone() : response, secrets), secrets, c.config.failed);
  if (refused) throw refused;
  try {
    const answer = await oauth.processGenericTokenEndpointResponse(c.as, c.client, response, c.processing);
    return { grant: grant(answer, null), extras: tokenAnswerOf(entry, answer) };
  } catch {
    throw new ProviderHttpError('invalid_response', response.status);
  }
}

export async function refreshGrant<const E extends Entry>(entry: E, client: OAuthClient<E>, refreshToken: string,
  ...[input]: RefreshInput<E>): Promise<Grant> {
  // Each input read once: the URI checked is the URI sent, the app's own, never a value.
  const { values, redirectUri, fetch } = input ?? {};
  const urls = endpoints(entry, readValues(entry, values));
  const repeat = urls.config.repeat ?? [];
  // Before the client or the refresh token is read.
  if (repeat.includes('redirect_uri') && (typeof redirectUri !== 'string' || !redirectUri.trim())) throw new TypeError(`redirect_uri_required: ${entry.id}`);
  const c = context(entry, client, fetch, true, urls);
  // oauth4webapi sets `refresh_token` and `grant_type` after these: the engine's own are never replaced.
  const additionalParameters = { ...repeat.includes('scope') && { scope: askedScope(entry, c.config.scopeSeparator) },
    ...typeof redirectUri === 'string' && repeat.includes('redirect_uri') && { redirect_uri: redirectUri } };
  const secrets = [...c.secrets, refreshToken];
  const response = await send(c, entry, secrets, () => oauth.refreshTokenGrantRequest(c.as, c.client, c.auth, refreshToken, { ...c.options, additionalParameters }));
  try {
    return grant(await oauth.processRefreshTokenResponse(c.as, c.client, response, c.processing), refreshToken);
  } catch (error) {
    throw processingError(error, entry, response.status, secrets);
  }
}

async function revokeToken(c: Context, entry: Entry, token: string): Promise<void> {
  const secrets = [...c.secrets, token];
  const response = await send(c, entry, secrets, () => oauth.revocationRequest(c.as, c.client, c.auth, token, c.options));
  // Any 2xx, as providers answer a revoke with 200 or 204; oauth4webapi accepts only 200.
  if (response.ok || response.status === 404) return;
  try {
    await oauth.processRevocationResponse(response);
  } catch (error) {
    throw processingError(error, entry, response.status, secrets);
  }
}

/** Revokes what the entry's `revoke` names. Done also when the entry declares none, when the grant lacks the token it
 * names once its URLs pass (each filled and checked before a token is read), on a 2xx (an empty one, a 204 among them,
 * included; a request revoke's other 2xx must be JSON), and when the grant is already gone:
 * `invalid_grant`, a revoked code, a `goneErrors` detail, and an RFC 7009 revoke's 404 (a request or `client` revoke's
 * 404 is a missing route, not a gone token); never a 3xx, a 429 or a 5xx, read by their status alone.
 * `client` is the OAuth app, sent by an RFC 7009 revoke and a `client` revoke, each refusing to start without it.
 * `signal` ends every request it sends; a request revoke's call then carries it, so, as any call with a caller's
 * signal, it is sent once, never again after a wait. */
export async function revokeGrant<const E extends Entry>(entry: E, input: { accessToken?: string; refreshToken?: string | null;
  client?: OAuthClient<E>; fetch?: typeof globalThis.fetch; signal?: AbortSignal } & ValuesOption<Kept<E>> & AppKeyOption<E>): Promise<void> {
  const { revoke } = entry;
  const { client, fetch: given, signal } = input; // each input read once; the tokens and the client's own once the URLs pass
  const fetch = signal === undefined ? given : within(signal, given ?? defaultFetch(entry));
  const values = readValues(entry, input.values);
  if (revoke === undefined) return;
  let refusedElsewhere = false;
  try {
    if ('url' in revoke) {
      if (client === undefined) throw new TypeError('oauth_client_required');
      const urls = endpoints(entry, values); // every URL filled and checked once, before a token is read
      const app = idFirst(entry, client); // the public id before the token, the client secret last
      const token = firstToken(revoke.token, input);
      if (token !== undefined) await revokeToken(context(entry, app, fetch, false, urls), entry, token);
      return;
    }
    if ('client' in revoke) {
      if (client === undefined) throw new TypeError('oauth_client_required');
      // Every URL filled and checked with a stand-in id, before the client id or a token is read; then plain values and
      // `{clientId}` fill its URL, never the secret or the token.
      const { config } = endpoints(entry, values);
      checkSigned(entry, values); // and its body, a stand-in for the token and the client's
      filledHeaders(entry, values, false, 'client', 'app-key'); // and its headers, a stand-in id and key
      const { client: signed } = revoke;
      const clientId = clientIdOf(entry, client.clientId); // read once: the id its URL takes is the id sent and kept from any detail
      const url = endpoints(entry, values, clientId).clientRevoke?.href ?? '';
      const appKey = appKeyOf(entry, input);
      const headers = filledHeaders(entry, values, false, clientId, appKey); // checked, as a call's are, before the token is read
      const token = firstToken(typeof signed.token === 'string' ? [signed.token] : signed.token, input);
      if (token === undefined) return;
      const clientSecret = config.clientAuth === 'none' ? undefined : (client as AnyClient).clientSecret; // read once; a public client has none
      const named: Values = { token, clientId, clientSecret };
      const read = (name: string) => (Object.hasOwn(named, name) ? named[name] : plainValue(values, name));
      const pair = signed.clientAuth === 'basic' ? formBasic(clientId, clientSecret ?? '') : undefined;
      if (pair !== undefined) headers.set('authorization', `Basic ${pair}`);
      const { response, secrets } = await sendSigned(entry, url, signed, headers, read, name => name === 'token' || name === 'clientSecret',
        statusFirst(fetch ?? defaultFetch(entry)), [token, clientSecret ?? '', pair ?? '', ...basicValues(entry, clientId, clientSecret), ...keyForms(appKey)]);
      // A limit, an outage or a redirect by its status alone, as an RFC 7009 revoke reads it: never a gone grant.
      const decided = unanswered(entry, response);
      if (decided) throw decided;
      // RFC 6749 §5.2: `invalid_grant`, in the OAuth `error` or the entry's own code, is a refusal (400 or 401), done
      // there; and a 2xx naming an OAuth error is a refusal, never a success, `request_failed` with that code before the
      // entry's rules read it. Neither is read as gone by a revoked code or `goneErrors`. Any other 2xx is done unless the
      // entry's rules find it failed.
      const codes = [readPath(response.data, 'error'), codeOf(entry.errors, response.data)];
      const invalidGrant = codes.includes('invalid_grant');
      if (invalidGrant && [400, 401].includes(response.status)) return;
      const oauthError = response.status < 300
        ? codes.find((code): code is string => typeof code === 'string' && RFC6749_ERRORS.includes(code)) : undefined;
      refusedElsewhere = invalidGrant || oauthError !== undefined;
      if (oauthError !== undefined) throw new ProviderHttpError('request_failed', response.status, safeDetail(oauthError, secrets));
      const failed = classify(invalidGrant ? { http: entry.http, errors: { ...entry.errors, revoked: [] } } : entry, response);
      if (failed) throw failed;
      return;
    }
    // Checked as a call is (its base, its credential, then its headers and the client id), then the token, read once: a
    // grant without it is done, unsent.
    let accessToken: Promise<string> | undefined;
    const http = createClient(entry, { token: () => (accessToken ??= Promise.resolve(input.accessToken).then(token => token ?? Promise.reject(UNSENT))),
      fetch: statusFirst(fetch ?? defaultFetch(entry)), values, get clientId() { return client && clientIdOf(entry, client.clientId); },
      get appKey() { return appKeyOf(entry, input); }, ...callBase(entry, revoke.request) });
    const response = await http.request(...callRequest(revoke.request, signal === undefined ? {} : { signal }));
    const decided = unanswered(entry, response);
    if (decided) throw decided;
    // An empty 2xx is done (Zendesk, Kustomer and Zettle answer 204 No Content); any other answer is read as a call's is.
    if (emptyAnswers.has(response) && classify(entry, response) === null) return;
    responseJson(entry, response);
  } catch (error) {
    const gone = error === UNSENT || (!refusedElsewhere && (error instanceof GrantRevoked || (error instanceof ProviderHttpError && error.detail !== null
      && (revoke.goneErrors ?? []).includes(error.detail))));
    if (!gone) throw error;
  }
}

/** A request revoke's grant that holds no access token: nothing to revoke. */
const UNSENT = new Error('unsent');
const RFC6749_ERRORS = ['invalid_request', 'invalid_client', 'invalid_grant', 'unauthorized_client', 'unsupported_grant_type', 'invalid_scope'];
/** A first token answer: a refusal read up to 10 MiB (the bound the HTTP library puts on a call's error body), else no body
 * and so no detail; a 2xx whole (an exchange's from a clone, oauth4webapi reading it after). A broken read is `unavailable`. */
async function firstAnswer(response: Response, secrets: readonly string[]): Promise<ProviderResponse> {
  const read = response.ok ? response.text() : readCappedBody(response, 10 * 1024 * 1024).then(bytes => new Response(bytes).text());
  const text = await read.catch(() => { throw new ProviderHttpError('unavailable', null); });
  return sentWith({ status: response.status, headers: response.headers, data: parseJson(text) }, secrets);
}
/** A first token request's answer (a code exchange, a `token` sign-in) as its error, or null: RFC 6749 §5.2's 400, 401,
 * 403 and a 200 `failed` marks are `rejected`, the detail the answer's `error` if one of the RFC's codes; any other is
 * classified as a call's answer is, but no code reads as a revoked grant: none existed. */
function firstTokenError(entry: Entry, response: ProviderResponse, secrets: readonly string[], failed?: When): Error | null {
  const { status, headers, data } = response;
  if ([400, 401, 403].includes(status) || (status === 200 && failed !== undefined && holds(failed, { status, headers, body: data, code: codeOf(entry.errors, data) }))) {
    const code = readPath(data, 'error');
    return new ProviderHttpError('rejected', status, typeof code === 'string' && RFC6749_ERRORS.includes(code) ? safeDetail(code, secrets) : null);
  }
  return status >= 200 && status < 300 ? null : classify({ http: entry.http, errors: { ...entry.errors, revoked: [] } }, response);
}
/** One request the engine signs itself (a token request, a client revoke): its body's templates and Basic filled by
 * `read`, sent once with the entry's `http.headers` as filled (`sent`), never retried or redirected. Its answer is read
 * as a first token answer is, the `known` secrets, a body value filled from a `secret` name and the Basic value kept
 * from any detail. */
async function sendSigned(entry: Entry, url: string, signed: { method?: 'DELETE'; body: Readonly<Record<string, string>>; json?: true;
  basic?: readonly [string, string] }, sent: Headers, read: (name: string) => unknown,
  secret: (name: string) => boolean, fetch: typeof globalThis.fetch, known: readonly string[]): Promise<{ response: ProviderResponse; secrets: string[] }> {
  const filled = (template: string) => fill(template, read, entry.id);
  const body = Object.fromEntries(Object.entries(signed.body).map(([name, template]) => [name, filled(template)]));
  const pair = signed.basic && basic(filled(signed.basic[0]), filled(signed.basic[1]));
  const secrets = [...known, pair ?? '', ...Object.entries(signed.body)
    .filter(([, template]) => placeholders(template).some(secret)).map(([name]) => body[name] ?? '')];
  const headers = new Headers(sent);
  headers.set('content-type', signed.json ? 'application/json' : 'application/x-www-form-urlencoded;charset=UTF-8');
  if (pair !== undefined) headers.set('authorization', `Basic ${pair}`);
  try {
    const answer = await fetch(url, { method: signed.method ?? 'POST', headers, redirect: 'manual',
      body: signed.json ? JSON.stringify(body) : new URLSearchParams(body), signal: AbortSignal.timeout(entry.http.timeoutMs ?? 30_000) });
    return { response: await firstAnswer(answer, secrets), secrets };
  } catch (error) {
    if (refused(error)) throw error; // the address guard's refusal, by identity: never one an app's fetch made up
    throw new ProviderHttpError('unavailable', null);
  }
}
type TokenInput = { secret: Readonly<Record<string, string>>; values?: Values; fetch?: typeof fetch; appKey?: string | undefined };

/** @internal Requests a token entry's token: the token, its expiry (ms since epoch) or null, and the answer's keys the
 * entry reads (`tokenAnswer.*`). Sent once, never retried (it is no read of the provider's API) and never redirected. Its
 * templates read the secret fields from `secret` and every other name as a plain value; no error detail holds a secret, a
 * body value filled from one, or the Basic value sent. */
export async function requestToken(entry: Entry, input: TokenInput): Promise<{ token: string; expiresAt: number | null; extras: Record<string, unknown> }> {
  const [auth] = entry.auth;
  if (auth.kind !== 'token') throw new TypeError('token_unsupported');
  const { request } = auth;
  // Each input read once: the plain and saved values given for the URLs, the body and Basic (never a secret field's name),
  // then the secret once they pass.
  const { fetch } = input;
  const values = readValues(entry, input.values);
  const secretNames = new Set((entry.fields ?? []).filter(field => field.secret).map(field => field.name));
  // Every URL of the entry, its base included, its headers and its credential are checked before any secret is read, with
  // the saved values given; the token request's URL is filled from the plain fields only (no saved value exists before
  // its answer).
  const appKey = appKeyOf(entry, input); // a credential, read before the secret fields
  const headers = preflight(entry, values, undefined, appKey);
  const url = filledBase(entry, Object.fromEntries(plainFields(entry).map(({ name }) => [name, values[name]])), request.url);
  // One read of each secret (an app's may be a getter), so the value redacted is the value sent.
  const secret = { ...input.secret };
  const { response, secrets } = await sendSigned(entry, url, request, headers, name => (name === 'appKey' ? appKey : plainValue(secretNames.has(name) ? secret : values, name)),
    name => secretNames.has(name) || name === 'appKey', fetch ?? defaultFetch(entry), [...Object.values(secret), ...keyForms(appKey)]);
  const { status, data } = response;
  const error = firstTokenError(entry, response, secrets);
  if (error) throw error;
  const token = readPath(data, request.token ?? 'access_token');
  if (typeof token !== 'string' || token.trim() === '') throw new ProviderHttpError('invalid_response', status, 'missing_fields');
  const life = readPath(data, 'expires_in');
  return { token, expiresAt: typeof life === 'number' && Number.isFinite(life) && life > 0 ? Date.now() + life * 1000 : null,
    extras: tokenAnswerOf(entry, data) };
}

/** The token function `client()` takes, for a `token` entry: requests a token, keeps it until it expires (60 s early) or
 * is refused, and shares one request among concurrent callers. A failed request is not kept. */
export function tokenSource<const E extends Entry>(entry: E, input: Omit<TokenInput, 'values' | 'appKey'> & ValuesOption<Kept<E>> & AppKeyOption<E>): (rejected?: string) => Promise<string> {
  let kept: Promise<{ token: string; expiresAt: number | null }> | undefined;
  let settled = false;
  // The values as built, as `client()` keeps its own copy, so a renewal goes to the host the calls go to; the rest of the
  // input is read through to `input` at each request, as before, with the app's own object as each getter's receiver.
  const fixed = { values: readValues(entry, input.values), get secret() { return input.secret; }, get fetch() { return input.fetch; },
    get appKey() { return input.appKey; } } as TokenInput;
  const request = () => {
    settled = false;
    const pending = requestToken(entry, fixed).then(answer => { if (kept === pending) settled = true; return answer; },
      (error: unknown) => { if (kept === pending) kept = undefined; throw error; });
    return (kept = pending);
  };
  return async rejected => {
    // A token requested by this call, or still being requested when it came, is fresh for it, however short its life.
    const fresh = kept === undefined || !settled;
    const held = kept ?? request();
    const { token, expiresAt } = await held;
    if (token !== rejected && (fresh || expiresAt === null || expiresAt - Date.now() > 60_000)) return token;
    // The first caller to find it stale requests again; the others wait for that request.
    return (await (kept === held ? request() : kept ?? request())).token;
  };
}
