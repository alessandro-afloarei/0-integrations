import { createHash, randomBytes } from 'node:crypto';
import { lookupNames } from './account.js';
import type { AppKeyOption, Entry, Kept, OAuthAppKeyOption, Plain, Values, ValuesOption, When } from './catalogue.js';
import { GrantRevoked, ProviderHttpError } from './errors.js';
import { refused } from './guard.js';
import { appKeyOf, callBase, callRequest, checkSigned, createClient, defaultFetch, filledBase, filledHeaders, keyForms, oauthHeaders, preflight, type ProviderResponse } from './http.js';
import { classify, codeOf, emptyAnswers, readCappedBody, responseJson, safeDetail, sentWith } from './http-response.js';
import { ENGINE_PARAMS, exchangeParamsOf, fill, holds, isRecord, listOf, namedHosts, namesOAuthAppKey, oauthUrls, parseJson, placeholders, plainFields, plainValue, readPath, readValues } from './rules.js';
import { managedToken, refreshAt } from './token.js';

export type Grant = { accessToken: string; refreshToken: string | null; expiresAt: string | null; issuedAt?: number; grantedScopes?: string[] | null };
export type OAuthClient<E extends Entry = Entry> = E['auth'][0] extends { clientAuth: 'none' } ? { clientId: string }
  : { clientId: string; clientSecret: string };
type AnyClient = { clientId: string; clientSecret?: string };
type RefreshInput<E extends Entry, I = { fetch?: typeof globalThis.fetch; redirectUri?: string } & ValuesOption<Kept<E>> & OAuthAppKeyOption<E>
  & (E['auth'][0] extends { repeat: readonly (infer R)[] } ? 'redirect_uri' extends R ? { redirectUri: string } : unknown : unknown)>
  = Partial<I> extends I ? [input?: I] : [input: I];
type TokenInput = { secret: Readonly<Record<string, string>>; values?: Values; fetch?: typeof fetch; appKey?: string | undefined };

const UNSENT = new Error('unsent');
const SCOPE_TOKEN = /^[\x21\x23-\x5b\x5d-\x7e]+$/u; // RFC 6749 §3.3
const RFC6749_ERRORS = ['invalid_request', 'invalid_client', 'invalid_grant', 'unauthorized_client', 'unsupported_grant_type', 'invalid_scope'];
const rawBasic = (entry: Entry) => entry.auth[0].kind === 'oauth2' && entry.auth[0].clientAuth === 'basicRaw';
const basic = (user: string, password: string) => Buffer.from(`${user}:${password}`).toString('base64');
const formEncode = (text: string) => encodeURIComponent(text).replace(/[!'()*~_.-]/gu, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`).replace(/%20/gu, '+');
/** @internal */
export const formBasic = (clientId: string, secret: string) => basic(formEncode(clientId), formEncode(secret));
const askedScope = (entry: Entry, separator = ' ') => (entry.scopes?.default ?? []).join(separator);
const dropBody = (response: Response) => { void response.body?.cancel().catch(() => undefined); };

/** @internal */
export function clientIdOf(entry: Entry, clientId: unknown): string {
  const id = fill('{clientId}', () => (typeof clientId === 'string' ? plainValue({ clientId }, 'clientId') : undefined), entry.id);
  if (!rawBasic(entry)) return id;
  if (id.includes(':')) throw new TypeError(`client_id_invalid: ${entry.id}`);
  if (!id.isWellFormed()) throw new TypeError(`header_value_invalid: ${entry.id} {clientId}`);
  return id;
}

const idFirst = (entry: Entry, client: AnyClient): AnyClient => {
  const clientId = clientIdOf(entry, client.clientId);
  return { clientId, get clientSecret() { return client.clientSecret ?? ''; } };
};

/** @internal */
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

function tokenAnswerOf(entry: Entry, answer: unknown): Record<string, unknown> {
  const [auth] = entry.auth;
  const withheld = auth.kind === 'token' ? [(auth.request.token ?? 'access_token').split('.')[0]] : ['access_token', 'refresh_token', 'id_token'];
  const keys = [...new Set([...lookupNames(entry).filter(name => name.startsWith('tokenAnswer.')).map(name => name.split('.')[1] ?? '')
    .filter(key => !withheld.includes(key)), ...(entry.scopes?.requireGranted ? ['scope'] : [])])];
  return Object.fromEntries(keys.map((key): [string, unknown] => [key, readPath(answer, key)]).filter(([, value]) => value !== undefined));
}

export function authorizeUrl<const E extends Entry>(entry: E, input: {
  clientId: string; redirectUri: string; scopes: readonly string[]; state: string; codeChallenge?: string } & ValuesOption<Plain<E>>): URL {
  const { redirectUri, state, codeChallenge, scopes: given } = input;
  const values = readValues(entry, input.values);
  const { config } = endpoints(entry, values);
  filledHeaders(entry, values, true, 'client', 'app-key');
  if (!state.trim()) throw new TypeError('state_required');
  const asked = listOf(given);
  const fixed = config.repeat?.includes('scope') === true;
  if (fixed && JSON.stringify(asked) !== JSON.stringify(entry.scopes?.default ?? [])) throw new TypeError(`scopes_fixed: ${entry.id}`);
  const scopes = fixed ? entry.scopes?.default ?? [] : asked;
  if (config.pkce !== false && !codeChallenge) throw new TypeError('code_challenge_required');
  const clientId = clientIdOf(entry, input.clientId);
  const url = endpoints(entry, values, clientId).authorize;
  filledHeaders(entry, values, true, clientId, 'app-key');
  oauthHeaders(entry, values, clientId, 'app-key');
  url.searchParams.set('client_id', clientId);
  if (scopes.length > 0) url.searchParams.set('scope', scopes.join(config.scopeSeparator ?? ' '));
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);
  if (codeChallenge) { url.searchParams.set('code_challenge', codeChallenge); url.searchParams.set('code_challenge_method', 'S256'); }
  for (const [key, value] of Object.entries(config.authorizeParams ?? {})) if (!ENGINE_PARAMS.includes(key)) url.searchParams.set(key, value);
  return url;
}

export function pkcePair(): Promise<{ verifier: string; challenge: string }> {
  const verifier = randomBytes(32).toString('base64url');
  return Promise.resolve({ verifier, challenge: createHash('sha256').update(verifier).digest('base64url') });
}

function basicValues(entry: Entry, clientId: string, secret: unknown): string[] {
  if (secret === undefined) return [];
  if (entry.auth[0].kind === 'oauth2') {
    if (typeof secret !== 'string' || secret === '') throw new TypeError(`template_missing: ${entry.id} {clientSecret}`);
    if (rawBasic(entry) && !secret.isWellFormed()) throw new TypeError(`header_value_invalid: ${entry.id} {clientSecret}`);
  }
  const text = typeof secret === 'string' ? secret : '';
  return rawBasic(entry) ? [basic(clientId, text)] : [basic(clientId, text), formBasic(clientId, text)];
}

const firstToken = (kinds: readonly ('refresh' | 'access')[], grant: { accessToken?: string; refreshToken?: string | null }) =>
  kinds.map(kind => (kind === 'refresh' ? grant.refreshToken : grant.accessToken)).find((value): value is string => typeof value === 'string' && value !== '');

const within = (signal: AbortSignal, send: typeof globalThis.fetch): typeof globalThis.fetch => (input, init) => {
  const ended = AbortSignal.any([signal, init?.signal, input instanceof Request ? input.signal : null].filter(each => each instanceof AbortSignal));
  return ended.aborted ? Promise.reject(ended.reason as Error) : send(input, { ...init, signal: ended });
};

const limitOrOutage = (entry: Entry, status: number, headers: Headers) => status !== 429 && status < 500 ? null
  : classify({ http: status === 429 ? entry.http : { ...entry.http, rateLimit: { when: [] } } }, { status, headers, data: undefined });

const byStatus = (status: number) => (status >= 300 && status < 400) || status === 429 || status >= 500;
const unanswered = (entry: Entry, { status, headers }: { status: number; headers: Headers }) =>
  byStatus(status) ? limitOrOutage(entry, status, headers) ?? new ProviderHttpError('request_failed', status) : null;

const statusFirst = (fetch: typeof globalThis.fetch): typeof globalThis.fetch => async (url, init) => {
  const response = await fetch(url, init);
  if (!byStatus(response.status)) return response;
  dropBody(response);
  return new Response(null, { status: response.status, headers: response.headers });
};

const refusal = (code: string, entry: Entry, status: number, secrets: readonly string[]) => {
  const detail = safeDetail(code, secrets);
  return code === 'invalid_grant' || entry.errors?.revoked?.includes(code) ? new GrantRevoked(detail) : new ProviderHttpError('request_failed', status, detail);
};

const MAX_OAUTH_BYTES = 10 * 1024 * 1024;
const UTF8 = new TextDecoder();

async function readAnswer(response: Response, secrets: readonly string[]): Promise<ProviderResponse> {
  const bytes = await readCappedBody(response, MAX_OAUTH_BYTES).catch(() => { throw new ProviderHttpError('unavailable', null); });
  if (bytes === null) {
    if (response.ok) throw new ProviderHttpError('invalid_response', response.status);
    return sentWith({ status: response.status, headers: response.headers, data: undefined }, secrets);
  }
  return sentWith({ status: response.status, headers: response.headers, data: parseJson(UTF8.decode(bytes)) }, secrets);
}

function firstTokenError(entry: Entry, response: ProviderResponse, secrets: readonly string[], failed?: When): Error | null {
  const { status, headers, data } = response;
  if ([400, 401, 403].includes(status) || (status === 200 && failed !== undefined && holds(failed, { status, headers, body: data, code: codeOf(entry.errors, data) }))) {
    const code = readPath(data, 'error');
    return new ProviderHttpError('rejected', status, typeof code === 'string' && RFC6749_ERRORS.includes(code) ? safeDetail(code, secrets) : null);
  }
  return status >= 200 && status < 300 ? null : classify({ http: entry.http, errors: { ...entry.errors, revoked: [] } }, response);
}

async function sendHttp(entry: Entry, url: string, fetch: typeof globalThis.fetch, init: {
  method?: string; headers: Headers; body: Record<string, string>; json?: true;
}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('content-type', init.json ? 'application/json' : 'application/x-www-form-urlencoded;charset=UTF-8');
  try {
    return await fetch(url, { method: init.method ?? 'POST', headers, redirect: 'manual',
      body: init.json ? JSON.stringify(init.body) : new URLSearchParams(init.body), signal: AbortSignal.timeout(entry.http.timeoutMs ?? 30_000) });
  } catch (error) {
    if (refused(error)) throw error;
    throw new ProviderHttpError('unavailable', null);
  }
}

async function postOAuth(entry: Entry, url: URL, client: AnyClient, params: Record<string, string>, givenFetch: typeof globalThis.fetch | undefined,
  extraSecrets: readonly string[], values: Values = {}, appKey?: string) {
  const config = entry.auth[0] as Extract<Entry['auth'][number], { kind: 'oauth2' }>;
  const clientId = clientIdOf(entry, client.clientId);
  const secret = config.clientAuth === 'none' ? undefined : client.clientSecret ?? '';
  const secrets = [typeof secret === 'string' ? secret : '', ...basicValues(entry, clientId, secret), ...keyForms(appKey), ...extraSecrets];
  const headers = new Headers({ accept: 'application/json', 'user-agent': '0-integrations' });
  for (const [name, value] of oauthHeaders(entry, values, clientId, appKey)) headers.set(name, value);
  const body = { ...params };
  if (secret === undefined) body.client_id = clientId;
  else if (config.clientAuth === 'basic') headers.set('authorization', `Basic ${formBasic(clientId, secret)}`);
  else if (config.clientAuth === 'basicRaw') headers.set('authorization', `Basic ${basic(clientId, secret)}`);
  else { body.client_id = clientId; body.client_secret = secret; }
  const response = await sendHttp(entry, url.href, givenFetch ?? defaultFetch(entry), { headers, body, ...(config.json ? { json: true as const } : {}) });
  return { config, response, secrets };
}

function normalizeGrantBody(config: Extract<Entry['auth'][number], { kind: 'oauth2' }>, data: unknown): unknown {
  if (!isRecord(data) || !('access_token' in data)) return data;
  const { scope, ...rest } = data;
  const scopes = Array.isArray(scope) && scope.every(item => typeof item === 'string') ? scope.join(config.scopeSeparator ?? ' ') : scope ?? undefined;
  const out: Record<string, unknown> = { token_type: 'bearer', ...rest, ...(scopes === undefined ? {} : { scope: scopes }) };
  delete out.id_token;
  return out;
}

function lifetime(raw: unknown, status: number) {
  if (raw === undefined) return null;
  const seconds = typeof raw === 'string' && /^\d+$/u.test(raw) ? Number(raw) : raw;
  if (typeof seconds !== 'number' || seconds < 0) throw new ProviderHttpError('invalid_response', status);
  const issuedAt = Date.now(), expiresAt = new Date(issuedAt + seconds * 1000);
  if (Number.isNaN(expiresAt.getTime())) throw new ProviderHttpError('invalid_response', status);
  return { seconds, issuedAt, expiresAt };
}

function parseGrant(entry: Entry, config: Extract<Entry['auth'][number], { kind: 'oauth2' }>, { status, data }: ProviderResponse, fallback: string | null) {
  const fail = (): never => { throw new ProviderHttpError('invalid_response', status); };
  if (status !== 200 || !isRecord(data)) fail();
  const body = data as Record<string, unknown>;
  const { access_token: access, token_type: type, expires_in: rawExp, refresh_token: refresh, scope } = body;
  const allowed = ['bearer', 'dpop', ...(config.tokenTypes ?? []).map(each => each.toLowerCase())];
  if (typeof access !== 'string' || access === '' || typeof type !== 'string' || !allowed.includes(type.toLowerCase())) fail();
  if (refresh !== undefined && refresh !== null && (typeof refresh !== 'string' || refresh === '')) fail();
  if (scope !== undefined && typeof scope !== 'string') fail();
  const reported = config.grantedScopes === 'scopes' ? body.scopes : undefined;
  const grantedScopes = Array.isArray(reported) && reported.every((item): item is string => typeof item === 'string' && SCOPE_TOKEN.test(item))
    ? reported : null;
  const expiry = lifetime(rawExp, status);
  const normalized = { ...body, token_type: (type as string).toLowerCase(), ...expiry && { expires_in: expiry.seconds } };
  return {
    grant: { accessToken: access as string, refreshToken: (refresh as string | undefined) ?? fallback,
      expiresAt: expiry?.expiresAt.toISOString() ?? null, ...expiry && { issuedAt: expiry.issuedAt }, ...reported !== undefined && { grantedScopes } },
    extras: tokenAnswerOf(entry, normalized),
  };
}

const isJsonMediaType = (headers: Headers) => (headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() === 'application/json';
const oauthError = (entry: Entry, response: ProviderResponse, secrets: readonly string[]) => {
  const isJson4xx = response.status >= 400 && response.status < 500 && isJsonMediaType(response.headers) && isRecord(response.data);
  const code = isJson4xx ? readPath(response.data, 'error') : undefined;
  return typeof code === 'string' && code !== '' ? refusal(code, entry, response.status, secrets) : new ProviderHttpError('request_failed', response.status);
};

export async function exchangeCode<const E extends Entry>(entry: E, client: OAuthClient<E>, input: { code: string; redirectUri: string;
  codeVerifier?: string | undefined; fetch?: typeof globalThis.fetch } & ValuesOption<Plain<E>> & OAuthAppKeyOption<E>): Promise<{ grant: Grant; extras: Record<string, unknown> }> {
  const fixed = exchangeParamsOf(entry);
  const { redirectUri, fetch } = input;
  if (typeof redirectUri !== 'string' || !redirectUri.trim()) throw new TypeError(`redirect_uri_required: ${entry.id}`);
  const values = readValues(entry, input.values);
  const urls = endpoints(entry, values);
  const app = idFirst(entry, client);
  const appKey = appKeyOf(entry, input, namesOAuthAppKey(entry));
  const { codeVerifier } = input;
  if (urls.config.pkce !== false && !codeVerifier?.trim()) throw new TypeError('code_verifier_required');
  const { code } = input;
  const params = new URLSearchParams({ code, redirect_uri: redirectUri });
  if (codeVerifier) params.set('code_verifier', codeVerifier);
  if (urls.config.repeat?.includes('scope')) params.set('scope', askedScope(entry, urls.config.scopeSeparator));
  for (const [key, value] of fixed) params.set(key, value);
  params.set('grant_type', 'authorization_code');
  const { config, response, secrets } = await postOAuth(entry, urls.token, app, Object.fromEntries(params), fetch, [code, codeVerifier ?? ''], values, appKey);
  const raw = await readAnswer(response, secrets);
  const answered = raw.status >= 200 && raw.status < 300 ? { ...raw, data: normalizeGrantBody(config, raw.data) } : raw;
  const refused = firstTokenError(entry, answered, secrets, config.failed);
  if (refused) throw refused;
  return parseGrant(entry, config, answered, null);
}

export async function refreshGrant<const E extends Entry>(entry: E, client: OAuthClient<E>, refreshToken: string, ...[input]: RefreshInput<E>): Promise<Grant> {
  const { redirectUri, fetch } = input ?? {};
  const values = readValues(entry, input?.values);
  const urls = endpoints(entry, values);
  const appKey = appKeyOf(entry, input ?? {}, namesOAuthAppKey(entry));
  const repeat = urls.config.repeat ?? [];
  if (repeat.includes('redirect_uri') && (typeof redirectUri !== 'string' || !redirectUri.trim())) throw new TypeError(`redirect_uri_required: ${entry.id}`);
  const params: Record<string, string> = { ...repeat.includes('scope') && { scope: askedScope(entry, urls.config.scopeSeparator) },
    ...typeof redirectUri === 'string' && repeat.includes('redirect_uri') && { redirect_uri: redirectUri },
    refresh_token: refreshToken, grant_type: 'refresh_token' };
  const { config, response, secrets } = await postOAuth(entry, urls.refresh(), client, params, fetch, [refreshToken], values, appKey);
  const decided = unanswered(entry, response);
  if (decided) { dropBody(response); throw decided; }
  if (response.status !== 200) {
    if (response.status < 400 || response.status >= 500 || !isJsonMediaType(response.headers)) {
      dropBody(response);
      throw new ProviderHttpError('request_failed', response.status);
    }
    const err = await readAnswer(response, secrets).catch(() => { throw new ProviderHttpError('request_failed', response.status); });
    throw oauthError(entry, err, secrets);
  }
  const raw = await readAnswer(response, secrets);
  const answered = { ...raw, data: normalizeGrantBody(config, raw.data) };
  if (config.failed !== undefined && holds(config.failed, { status: 200, headers: answered.headers, body: answered.data, code: codeOf(entry.errors, answered.data) })) {
    throw refusal(codeOf(entry.errors, answered.data) ?? '', entry, 200, secrets);
  }
  return parseGrant(entry, config, answered, refreshToken).grant;
}

export async function revokeGrant<const E extends Entry>(entry: E, input: { accessToken?: string; refreshToken?: string | null;
  client?: OAuthClient<E>; fetch?: typeof globalThis.fetch; signal?: AbortSignal } & ValuesOption<Kept<E>> & AppKeyOption<E>): Promise<void> {
  const { revoke } = entry;
  const { client, fetch: given, signal } = input;
  const fetch = signal === undefined ? given : within(signal, given ?? defaultFetch(entry));
  const values = readValues(entry, input.values);
  if (revoke === undefined) return;
  let refusedElsewhere = false;
  try {
    if ('url' in revoke) {
      if (client === undefined) throw new TypeError('oauth_client_required');
      const urls = endpoints(entry, values);
      const app = idFirst(entry, client);
      const token = firstToken(revoke.token, input);
      if (token === undefined || urls.revoke === undefined) return;
      const appKey = appKeyOf(entry, input, namesOAuthAppKey(entry));
      const { response, secrets } = await postOAuth(entry, urls.revoke, app, { token }, fetch, [token], values, appKey);
      const decided = unanswered(entry, response);
      if (decided) { dropBody(response); throw decided; }
      if (response.ok || response.status === 404) { dropBody(response); return; }
      if (response.status < 400 || response.status >= 500 || !isJsonMediaType(response.headers)) {
        dropBody(response);
        throw new ProviderHttpError('request_failed', response.status);
      }
      const err = await readAnswer(response, secrets).catch(() => { throw new ProviderHttpError('request_failed', response.status); });
      throw oauthError(entry, err, secrets);
    }
    if ('client' in revoke) {
      if (client === undefined) throw new TypeError('oauth_client_required');
      const { config } = endpoints(entry, values);
      checkSigned(entry, values);
      filledHeaders(entry, values, false, 'client', 'app-key');
      const { client: signed } = revoke;
      const clientId = clientIdOf(entry, client.clientId);
      const url = endpoints(entry, values, clientId).clientRevoke?.href ?? '';
      const appKey = appKeyOf(entry, input);
      const headers = filledHeaders(entry, values, false, clientId, appKey);
      const token = firstToken(typeof signed.token === 'string' ? [signed.token] : signed.token, input);
      if (token === undefined) return;
      const clientSecret: unknown = config.clientAuth === 'none' ? undefined : (client as AnyClient).clientSecret;
      if (signed.clientAuth === 'basic' && (typeof clientSecret !== 'string' || clientSecret === '')) throw new TypeError(`template_missing: ${entry.id} {clientSecret}`);
      const secretText = typeof clientSecret === 'string' ? clientSecret : undefined;
      const named: Values = { token, clientId, clientSecret: secretText };
      const pair = signed.clientAuth === 'basic' ? formBasic(clientId, secretText ?? '') : undefined;
      if (pair !== undefined) headers.set('authorization', `Basic ${pair}`);
      const { response, secrets } = await sendSigned(entry, url, signed, headers, name => (Object.hasOwn(named, name) ? named[name] : plainValue(values, name)),
        name => name === 'token' || name === 'clientSecret', statusFirst(fetch ?? defaultFetch(entry)),
        [token, secretText ?? '', pair ?? '', ...basicValues(entry, clientId, clientSecret), ...keyForms(appKey)]);
      const decided = unanswered(entry, response);
      if (decided) throw decided;
      const codes = [readPath(response.data, 'error'), codeOf(entry.errors, response.data)];
      const invalidGrant = codes.includes('invalid_grant');
      if (invalidGrant && [400, 401].includes(response.status)) return;
      const found = response.status < 300 ? codes.find((code): code is string => typeof code === 'string' && RFC6749_ERRORS.includes(code)) : undefined;
      refusedElsewhere = invalidGrant || found !== undefined;
      if (found !== undefined) throw new ProviderHttpError('request_failed', response.status, safeDetail(found, secrets));
      const failed = classify(invalidGrant ? { http: entry.http, errors: { ...entry.errors, revoked: [] } } : entry, response);
      if (failed) throw failed;
      return;
    }
    let accessToken: Promise<string> | undefined;
    const http = createClient(entry, { token: () => (accessToken ??= Promise.resolve(input.accessToken).then(token => token ?? Promise.reject(UNSENT))),
      fetch: statusFirst(fetch ?? defaultFetch(entry)), values, get clientId() { return client && clientIdOf(entry, client.clientId); },
      get appKey() { return appKeyOf(entry, input); }, ...callBase(entry, revoke.request) });
    const response = await http.request(...callRequest(revoke.request, signal === undefined ? {} : { signal }));
    const decided = unanswered(entry, response);
    if (decided) throw decided;
    if (emptyAnswers.has(response) && classify(entry, response) === null) return;
    responseJson(entry, response);
  } catch (error) {
    const gone = error === UNSENT || (!refusedElsewhere && (error instanceof GrantRevoked || (error instanceof ProviderHttpError && error.detail !== null
      && (revoke.goneErrors ?? []).includes(error.detail))));
    if (!gone) throw error;
  }
}

async function sendSigned(entry: Entry, url: string, signed: { method?: 'DELETE'; body: Readonly<Record<string, string>>; json?: true;
  basic?: readonly [string, string] }, sent: Headers, read: (name: string) => unknown,
  secret: (name: string) => boolean, fetch: typeof globalThis.fetch, known: readonly string[]) {
  const filled = (template: string) => fill(template, read, entry.id);
  const body = Object.fromEntries(Object.entries(signed.body).map(([name, template]) => [name, filled(template)]));
  const pair = signed.basic && basic(filled(signed.basic[0]), filled(signed.basic[1]));
  const secrets = [...known, pair ?? '', ...Object.entries(signed.body).filter(([, template]) => placeholders(template).some(secret)).map(([name]) => body[name] ?? '')];
  const headers = new Headers(sent);
  if (pair !== undefined) headers.set('authorization', `Basic ${pair}`);
  const answer = await sendHttp(entry, url, fetch, { ...(signed.method ? { method: signed.method } : {}), headers, body, ...(signed.json ? { json: true as const } : {}) });
  return { response: await readAnswer(answer, secrets), secrets };
}

/** @internal */
export async function requestToken(entry: Entry, input: TokenInput): Promise<{ token: string; expiresAt: number | null; extras: Record<string, unknown> }> {
  const [auth] = entry.auth;
  if (auth.kind !== 'token') throw new TypeError('token_unsupported');
  const { request } = auth;
  const { fetch } = input;
  const values = readValues(entry, input.values);
  const secretNames = new Set((entry.fields ?? []).filter(field => field.secret).map(field => field.name));
  const appKey = appKeyOf(entry, input);
  const headers = preflight(entry, values, undefined, appKey);
  const url = filledBase(entry, Object.fromEntries(plainFields(entry).map(({ name }) => [name, values[name]])), request.url);
  const secret = { ...input.secret };
  const { response, secrets } = await sendSigned(entry, url, request, headers, name => (name === 'appKey' ? appKey : plainValue(secretNames.has(name) ? secret : values, name)),
    name => secretNames.has(name) || name === 'appKey', fetch ?? defaultFetch(entry), [...Object.values(secret), ...keyForms(appKey)]);
  const error = firstTokenError(entry, response, secrets);
  if (error) throw error;
  const token = readPath(response.data, request.token ?? 'access_token');
  if (typeof token !== 'string' || token.trim() === '') throw new ProviderHttpError('invalid_response', response.status, 'missing_fields');
  const expiry = lifetime(readPath(response.data, 'expires_in'), response.status);
  if (expiry?.seconds === 0) throw new ProviderHttpError('invalid_response', response.status);
  return { token, expiresAt: expiry?.expiresAt.getTime() ?? null, extras: tokenAnswerOf(entry, response.data) };
}

export function tokenSource<const E extends Entry>(entry: E, input: Omit<TokenInput, 'values' | 'appKey'> & ValuesOption<Kept<E>> & AppKeyOption<E>): (rejected?: string) => Promise<string> {
  return exchangeSource(entry, input);
}

/** @internal */
export function exchangeSource(entry: Entry, input: TokenInput, onRejected?: () => Promise<void>) {
  const fixed = { values: readValues(entry, input.values), get secret() { return input.secret; }, get fetch() { return input.fetch; },
    get appKey() { return input.appKey; } } as TokenInput;
  return managedToken(async () => {
    try {
      const { token, expiresAt } = await requestToken(entry, fixed);
      return expiresAt === null ? { token } : { token, refreshAt: refreshAt(expiresAt, Date.now(), 60_000) };
    } catch (error) {
      if (error instanceof ProviderHttpError && error.code === 'rejected') await onRejected?.();
      throw error;
    }
  });
}
