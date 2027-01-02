import { randomUUID } from 'node:crypto';
import type { ReadableStreamDefaultReader } from 'node:stream/web';
import type { Call, Entry, Method, Path, Values } from './catalogue.js';
import { paceMs, type PaceAsk } from './credentials.js';
import { failureCode, GrantRevoked, hasOutcome, maybeDone, ProviderHttpError, withOutcome, type FailureCode, type Outcome } from './errors.js';
import { blockedHost, guardedFetch, refusal, refused } from './guard.js';
import { backoffMs, classify, codeOf, declaredLimit, declaredWait, DEFAULT_MAX_WAIT_MS, emptyAnswers, foreignAnswers, repeatedAnswers, requestIdOf, responseJson, retryPolicy, sentWith } from './http-response.js';
import { decodings, normal } from './normal.js';
import { retryAfterMs } from './retry-after.js';
import { type CallKind, declaredUrls, fill, frozenMemo, holds, hostPart, hostValue, methodKind, namedHosts, namesAppKey, OAUTH_FORBIDDEN_HEADERS, optionalIn, parseJson, parseUrl, placeholders, plainFields, plainValue, readPath, readValues, secretFields } from './rules.js';
import { canonicalize, sha256, signedHeaders } from './sigv4.js';
import { tokenReader } from './token.js';
import { readXml } from './xml.js';

/** How often a call is sent again, at most 10 times, and the longest it waits before each, at most a day. What is left out is as the entry has it; `limit: 0` sends once. */
export type RetryOptions = { limit?: number; maxWaitMs?: number };
export type RequestOptions = {
  retry?: RetryOptions;
  method?: Method;
  query?: Readonly<Record<string, string>>;
  headers?: Readonly<Record<string, string>>;
  idempotent?: boolean;
  signal?: AbortSignal;
} & ({ json?: unknown; form?: undefined } | { form: Readonly<Record<string, string>>; json?: undefined });
export type ProviderResponse = { status: number; headers: Headers; data: unknown };
/** `write`: what the entry says is a write, also where it is a `GET`, such as a lookup that is paid for. */
export type CallOptions = RequestOptions & { write?: boolean; parts?: readonly (readonly [name: string, value: string | Blob])[]; file?: Blob };

/** One request of a call. `durationMs` is the time until the answer began, and `status` is null where none came. */
export type CallRequest = { method: Method; host: string; startedAt: number; durationMs: number; status: number | null };
/**
 * A call to a provider that has ended, with every request it took: each try, each redirect it followed, and the repeat with a renewed token.
 * It names the call and never holds what was sent or answered. Times are milliseconds since 1970.
 */
export type CallEvent = {
  provider: string;
  /** The entry's name for the call, such as `contacts.list`, or null for a raw one. */
  operation: string | null;
  method: Method;
  /** What it can do to the account: for a raw call, by its method. */
  kind: CallKind;
  /** The path as the entry declares it, such as `/contacts/{id}`, or null for a raw call, whose path may name a person. */
  path: string | null;
  startedAt: number;
  /** From asking for the token to the end of the answer, with every wait between. */
  durationMs: number;
  /** Of the last request. */
  status: number | null;
  /** `aborted`: the caller's own `signal` ended it. */
  errorCode: FailureCode | 'aborted' | null;
  /** The provider's own code for the error, where the entry says which field has it. */
  detail: string | null;
  requestId: string | null;
  requests: readonly CallRequest[];
};
/** What the entry says of the call. `mayMiss`: a 404 is an answer, and no failure. `mayBeEmpty`: so is a body with nothing in it, or only one with this status. */
type About = { operation: string; kind: CallKind; path: string | null; mayMiss: boolean; mayBeEmpty: boolean | 204 };
/** `json`: an answer that is no JSON, or empty, fails the call. */
type Target = { url?: string | undefined; about?: About | undefined; json?: true };

export function callRequest(call: Call, extra: CallOptions & { variables?: Values } = {}): [path: string, options: CallOptions] {
  const { variables = {}, ...options } = extra;
  return call.graphql === undefined
    ? [call.path ?? '', { method: call.method ?? 'GET', ...(call.query ? { query: call.query } : {}),
      ...(call.json ? { ...options, json: {}, form: undefined } : options) }]
    : ['', { method: 'POST', json: { query: call.graphql, variables }, ...options, form: undefined }];
}

export type HttpClient = {
  readonly baseUrl: string;
  json(path: string, options?: RequestOptions): Promise<unknown>;
  answer(path: string, options?: RequestOptions): Promise<{ data: unknown; headers: Headers }>;
  request(path: string, options?: CallOptions): Promise<ProviderResponse>;
  download(path: string, options?: CallOptions, link?: Path | true): Promise<ProviderResponse>;
  readonly credentialQuery: readonly string[];
  readonly route: { headers: Record<string, string>; url: string };
  once(): HttpClient;
  at(url: string | undefined, about?: About): HttpClient;
};

const TEXT = new TextDecoder();
export const MAX_ANSWER_BYTES = 10 * 1024 * 1024;
const MAX_JSON_BYTES = 256 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const RETRIED = [408, 429, 500, 502, 503, 504];
const PRINTABLE = /^[\t\x20-\x7e]*$/u;
const ACCESS_KEY = /^[!-+\-.0-:<>-~]{1,128}$/u;
const REGION = /^[a-z0-9-]{1,64}$/u;
const BASE_VALUE = /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*$/u;
const SITE = /^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*(?::([1-9]\d{0,4}))?(?:\/(?!\.\.?(?:\/|$))[\w.~-]+)*$/u;
const REFUSED_PORTS = new Set(('443 1 7 9 11 13 15 17 19 20 21 22 23 25 37 42 43 53 69 77 79 87 95 101 102 103 104 109 110 111 113 115 117 119 123 135 '
  + '137 139 143 161 179 389 427 465 512 513 514 515 526 530 531 532 540 548 554 556 563 587 601 636 989 990 993 995 1719 1720 1723 2049 3659 '
  + '4045 4190 5060 5061 6000 6566 6665 6666 6667 6668 6669 6679 6697 10080').split(' ').map(Number));

const keeps = new WeakMap<ReadableStream, unknown>();
const bodiless = (method: string) => method === 'GET' || method === 'HEAD';
const slashed = (url: URL) => /%2f/iu.test(url.pathname);
export const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>(resolve => {
  if (signal?.aborted) { resolve(); return; }
  const done = () => { clearTimeout(timer); signal?.removeEventListener('abort', done); resolve(); };
  const timer = setTimeout(done, ms);
  signal?.addEventListener('abort', done, { once: true });
});
/** @internal Calls an app's observer, whose own failure is not to end what it is told of. */
export const observe = (call: () => unknown) => {
  try { void Promise.resolve(call()).catch(() => undefined); } catch { /* the app's own failure */ }
};
// Once the call is aborted the store's answer no longer matters: this ends with 0, and the caller checks its signal.
const unlessAborted = (answer: Promise<number>, signal?: AbortSignal) => new Promise<number>((resolve, reject) => {
  const stop = () => { resolve(0); };
  if (signal?.aborted) stop(); else signal?.addEventListener('abort', stop, { once: true });
  void answer.then(resolve, reject).finally(() => { signal?.removeEventListener('abort', stop); });
});
const NETWORK_ERRORS = new Set([
  'network error', 'Failed to fetch', 'NetworkError when attempting to fetch resource.',
  'The Internet connection appears to be offline.', 'Network request failed',
  'fetch failed', 'terminated', 'Network connection lost', ' A network error occurred.',
  'Unable to connect. Is the computer able to access the url?',
]);
const isNetworkError = (error: unknown): boolean => {
  try {
    if (typeof error !== 'object' || error === null || Object.prototype.toString.call(error) !== '[object Error]') return false;
    const { name, message, stack } = error as { name?: unknown; message?: unknown; stack?: unknown };
    if (name !== 'TypeError' || typeof message !== 'string') return false;
    if (NETWORK_ERRORS.has(message) || message.startsWith('error sending request for url') || /^Failed to fetch \([^)]+\)$/u.test(message)) return true;
    return (message === 'Load failed' || /^Load failed \([^)]+\)$/u.test(message)) && (stack === undefined || '__sentry__' in error);
  } catch { return false; }
};
// A request whose connection was never made did not leave. Node says at which step it failed, and an address with several IPs has an error for each.
const neverConnected = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) return false;
  try {
    const { cause, code, syscall, errors } = error as { cause?: unknown; code?: unknown; syscall?: unknown; errors?: unknown };
    return code === 'UND_ERR_CONNECT_TIMEOUT' || syscall === 'connect' || syscall === 'getaddrinfo' || (Array.isArray(errors) && errors.length > 0 && errors.every(neverConnected)) || neverConnected(cause);
  } catch { return false; }
};
const unsent = () => new ProviderHttpError('request_failed', null, null, { outcome: 'not_sent' });
const unavailable = (outcome: Outcome) => new ProviderHttpError('unavailable', null, null, { outcome });
const isErrorResponse = (answer: Response) => {
  try { return Reflect.get(Response.prototype, 'type', answer) === 'error' && Reflect.get(Response.prototype, 'status', answer) === 0; }
  catch { return false; }
};

export async function bodyText(response: Response, timeoutMs: number, maxBytes: number): Promise<string | null | undefined> {
  const reader = response.body?.getReader() as ReadableStreamDefaultReader<Uint8Array> | undefined;
  if (!reader) return '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>(resolve => { timer = setTimeout(() => { resolve(null); }, timeoutMs); });
  const body = (async () => {
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return TEXT.decode(Buffer.concat(chunks));
      bytes += value.byteLength;
      if (bytes > maxBytes) return undefined;
      chunks.push(value);
    }
  })();
  try {
    return await Promise.race([body, timeout]);
  } finally {
    clearTimeout(timer);
    void reader.cancel().catch(() => undefined);
  }
}
const retryText = (read: Promise<string | null | undefined>) => read.then(text => (text === undefined ? '' : text), () => '');

function redirectTarget(url: URL, method: string, status: number, read: () => URL | string | null, download: boolean): URL | null {
  if (![301, 302, 303, 307, 308].includes(status)) return null;
  const keepsRequest = status === 307 || status === 308 || (bodiless(method) && (status === 301 || status === 302 || status === 303));
  const location = read();
  const next = typeof location === 'string' ? parseUrl(location, url) : location;
  if (next === null) return null;
  const userinfo = next.username !== '' || next.password !== '';
  if (typeof location === 'string' && next.origin === url.origin && next.protocol === url.protocol && !userinfo) return keepsRequest ? next : null;
  if (!download) return null;
  if (next.protocol !== 'https:' || userinfo || (status >= 307 && method !== 'GET')) throw new ProviderHttpError('request_failed', null, 'redirect_refused');
  if (blockedHost(next.hostname)) throw refusal();
  return next;
}

type Credential = { header?: [name: string, value: string]; query?: [name: string, value: string][]; taken?: string[];
  sign?: (method: string, url: URL, headers: Headers) => [string, string][]; signed?: string[] };
type Prepared = { method: Method; headers: Headers; body: string | Blob | undefined; retry: Policy; signal: AbortSignal | undefined;
  download: boolean; appKey: string | undefined; link: Path | true | undefined; progress: Progress };
// `refusedOnly`: a write is sent again only where the provider said that it was too much, and so did not do it.
// `acceptMs`: the longest the call waits for its turn on a shared pace. `held`: how long it has the others wait on it, at most and where the provider states no wait.
type Held = { mostMs: number; unstatedMs: number };
type Policy = ReturnType<typeof retryPolicy> & { refusedOnly: boolean; acceptMs: number; held: Held };
// One call can be many requests: tried again, sent on by a redirect, sent anew with a renewed token. `unsure` once any of them may have been done, and no later one undoes that.
// `shown` is what they sent as credentials, which an answer to a later one may still name, and `answer` the headers of the last one, while its body is read.
type Progress = { unsure: boolean; shown: () => readonly string[]; answer?: ProviderResponse | undefined; requests: CallRequest[] };

const signatureForms = (value: string) => {
  const rest = value.slice(value.indexOf(' ') + 1);
  return [value, rest, ...rest.split(', ').flatMap(part => [part, part.slice(part.indexOf('=') + 1)])];
};
const sentForms = (token: string, { header, query = [] }: Credential, signed: readonly string[]) =>
  [token, ...header ? [header[1], header[1].slice(header[1].indexOf(' ') + 1)] : [], ...query.map(([, value]) => value), ...signed]
    .map(form => form.replace(/=+$/u, '')).filter(form => form.trim() !== '');

export const crlf = (text: string) => text.replace(/\r\n|\r|\n/gu, '\r\n');
const quoted = (name: string) => `"${name.replaceAll('"', '%22').replaceAll('\r', '%0D').replaceAll('\n', '%0A')}"`;
function multipartBody(parts: readonly (readonly [string, string | Blob])[], boundary: string): Blob {
  return new Blob([...parts.flatMap(([name, value]) => {
    const head = `--${boundary}\r\nContent-Disposition: form-data; name=${quoted(name)}`;
    return typeof value === 'string' ? [`${head}\r\n\r\n${crlf(value)}\r\n`]
      : [`${head}; filename=${quoted(value instanceof File ? value.name : name)}\r\nContent-Type: ${value.type || 'application/octet-stream'}\r\n\r\n`, value, '\r\n'];
  }), `--${boundary}--\r\n`]);
}

export function appKeyOf(entry: Entry, input: { appKey?: unknown }, required = namesAppKey(entry)): string | undefined {
  if (!required) return undefined;
  const given = input.appKey;
  const key = fill('{appKey}', () => (typeof given === 'string' && given.trim() !== '' ? given : undefined), entry.id);
  if (!PRINTABLE.test(key)) throw new TypeError(`header_value_invalid: ${entry.id} {appKey}`);
  return key;
}
export const keyForms = (key: string | undefined) => (key === undefined ? [] : [key, key.toLowerCase(), key.toUpperCase()]);

const carried = (value: string, name = 'value') => {
  if (/[\0\n\r]/u.test(value)) return false;
  try { return new Headers([[name, value]]).has(name); } catch { return false; }
};

function headerSet(...lists: Iterable<[string, string]>[]): Headers {
  try {
    const headers = new Headers();
    for (const list of lists) for (const [name, value] of list) headers.set(name, value);
    return headers;
  } catch {
    throw unsent();
  }
}

export const signsEach = (entry: Entry) => { const { send } = entry.auth[0]; return send !== undefined && 'sigv4' in send; };

export function credentialOf(entry: Entry, token: string, values: Values): Credential {
  const [auth] = entry.auth;
  const send = 'send' in auth ? auth.send : undefined;
  if (send === undefined) return { header: ['authorization', `Bearer ${token}`] };
  const secret = secretFields(entry)[0]?.name;
  if ('sigv4' in send) {
    const plain = (template: string, valid: RegExp) => {
      const value = fill(template, name => (name === secret ? undefined : plainValue(values, name)), entry.id);
      if (!valid.test(value)) throw new TypeError(`header_value_invalid: ${entry.id} ${template}`);
      return value;
    };
    const signing = { accessKey: plain(send.sigv4.accessKey, ACCESS_KEY), region: plain(send.sigv4.region, REGION), service: send.sigv4.service, secret: token };
    const taken = [signing.accessKey];
    const signed = [signing.accessKey];
    return { taken, signed, sign: (method, url, headers) => {
      const [date, authorization] = signedHeaders(signing, method, url, headers, new Date());
      taken.push(authorization[1].slice(-64));
      signed.push(authorization[1]);
      return [date, authorization];
    } };
  }
  const taken: string[] = [];
  const lookup = (name: string) => {
    const plain = name !== 'token' && name !== secret;
    const value = !plain ? (name === 'token' || auth.kind === 'key' ? token : undefined) : plainValue(values, name);
    if (plain && 'header' in send && value !== undefined && !carried(String(value), send.header)) throw new TypeError(`header_value_invalid: ${entry.id} {${name}}`);
    if (value !== undefined) taken.push(String(value));
    return value;
  };
  if ('header' in send) return { header: [send.header, fill(send.value ?? '{token}', lookup, entry.id)], taken };
  if ('query' in send) return { query: Object.entries(send.query).map(([name, template]) => [name, fill(template, lookup, entry.id)]), taken };
  const pair = `${fill(send.basic[0], lookup, entry.id)}:${fill(send.basic[1], lookup, entry.id)}`;
  return { header: ['authorization', `Basic ${Buffer.from(pair).toString('base64')}`], taken };
}

function checkCredential(entry: Entry, values: Values): void {
  const { header } = credentialOf(entry, 'token', values);
  if (header !== undefined && !carried(header[1], header[0])) throw new TypeError(`header_value_invalid: ${entry.id} ${header[0]}`);
}

function signable(url: URL): boolean {
  if (slashed(url)) return false;
  try { canonicalize(url); } catch { return false; }
  return ![...url.searchParams.keys()].some(name => name.toLowerCase().startsWith('x-amz-'));
}

function sendable(entry: Entry, url: string): URL {
  const parsed = URL.canParse(url) ? new URL(url) : undefined;
  if (parsed?.protocol !== 'https:' || parsed.username !== '' || parsed.password !== '') throw new TypeError(`base_host_refused: ${entry.id}`);
  return parsed;
}

export function filledBase(entry: Entry, values: Values, baseUrl = entry.http.baseUrl): string {
  const { host = '' } = entry.http;
  const head = hostPart(baseUrl);
  if (head === undefined) throw new TypeError(`base_host_refused: ${entry.id}`);
  const tail = baseUrl.slice(head.length);
  const invalid = (name: string) => new TypeError(`base_value_invalid: ${entry.id} {${name}}`);
  const filled = fill(head, name => {
    const given = hostValue(entry, name, values);
    const named = Object.hasOwn(namedHosts(entry), name);
    const value = named && typeof given === 'string' ? /^https:\/\/([^/]*)\/?$/u.exec(given)?.[1] ?? given : given;
    const field = entry.fields?.find(each => each.name === name);
    const choices = field?.choices;
    const site = host === '*' && head === `https://{${name}}` && field !== undefined && field.secret !== true
      && !Object.hasOwn(entry.save ?? {}, name) && !Array.isArray(choices) ? SITE.exec(String(value)) : null;
    const port = Number(site?.[1] ?? 0);
    if (value !== undefined && (site === null ? !BASE_VALUE.test(String(value)) : port > 65535 || REFUSED_PORTS.has(port))) throw invalid(name);
    if (value !== undefined && named && entry.fields?.some(f => [...f.choices ?? [], ...Object.values(f.hosts ?? {}).flatMap(record => Object.values(record))]
      .some(h => h.toLowerCase() === String(value).toLowerCase()))) throw new TypeError(`base_host_refused: ${entry.id}`);
    if (value !== undefined && !Array.isArray(choices) && signsEach(entry) && !/^[a-z0-9-]+$/u.test(String(value))) throw invalid(name);
    if (value !== undefined && Array.isArray(choices) && (typeof value !== 'string' || !choices.includes(value))) throw new TypeError(`base_host_refused: ${entry.id}`);
    return value;
  }, entry.id) + fill(tail, name => {
    const value = plainValue(values, name);
    if (value === undefined) return value;
    if (value === '.' || value === '..' || !String(value).isWellFormed() || (signsEach(entry) && String(value).includes('/'))) throw invalid(name);
    return encodeURIComponent(value);
  }, entry.id);
  const url = sendable(entry, filled);
  const hosted = placeholders(head).length === 0 || host === '*' || [host].flat().some(pattern => url.hostname === pattern
    || (pattern.startsWith('*.') && url.hostname.endsWith(pattern.slice(1))));
  if (!hosted) throw new TypeError(`base_host_refused: ${entry.id}`);
  if (host === '*' && blockedHost(url.hostname)) throw refusal();
  return filled;
}

function resolveHeaders(entry: Entry, declared: Readonly<Record<string, string>>, values: Values,
  opts: { saved?: readonly string[]; beforeSave?: boolean; forbid?: readonly string[]; clientId?: string | undefined; appKey?: string | undefined }): Headers {
  const { saved = [], beforeSave = false, forbid, clientId, appKey } = opts;
  const oauth = entry.auth[0].kind === 'oauth2';
  const named = [...plainFields(entry).map(field => field.name), ...saved];
  return headerSet(Object.entries(declared).flatMap(([header, template]): [string, string][] => {
    if (forbid?.includes(header.toLowerCase())) throw new TypeError(`oauth_header_refused: ${entry.id} ${header}`);
    if (!oauth && !named.includes('clientId') && placeholders(template).includes('clientId')) return [];
    const optional = optionalIn(entry, template);
    const entered = optional === undefined || !Object.hasOwn(values, optional) ? undefined : values[optional];
    if (optional !== undefined && (entered === undefined || entered === null || (typeof entered === 'string' && entered.trim() === ''))) return [];
    const later = beforeSave && placeholders(template).some(name => saved.includes(name));
    const value = fill(template, name => {
      if (later && saved.includes(name)) return '';
      const given = name === 'appKey' ? plainValue({ appKey }, name) : oauth && name === 'clientId' ? plainValue({ clientId }, name) : named.includes(name) ? plainValue(values, name) : undefined;
      if (given !== undefined && !PRINTABLE.test(String(given))) throw new TypeError(`header_value_invalid: ${entry.id} {${name}}`);
      return given;
    }, entry.id);
    if (!PRINTABLE.test(value)) throw new TypeError(`header_value_invalid: ${entry.id} ${header}`);
    return later ? [] : [[header, value]];
  }));
}

export const filledHeaders = (entry: Entry, values: Values, beforeSave = false, clientId?: string, appKey?: string): Headers =>
  resolveHeaders(entry, entry.http.headers ?? {}, values, { saved: Object.keys(entry.save ?? {}), beforeSave, clientId, appKey });

const namesIdentity = frozenMemo((entry: Entry) => Object.values(entry.http.headers ?? {}).some(template => placeholders(template).some(name => name === 'clientId' || name === 'appKey')));

export function oauthHeaders(entry: Entry, values: Values, clientId?: string, appKey?: string): Headers {
  const [auth] = entry.auth;
  if (auth.kind !== 'oauth2' || auth.headers === undefined) return new Headers();
  return resolveHeaders(entry, auth.headers, values, { forbid: OAUTH_FORBIDDEN_HEADERS, clientId, appKey });
}

function checkUrls(entry: Entry, values: Values, clientId?: string): void {
  const check = (url: string, given: Values, names: string[]) => {
    const later = names.filter(name => !Object.hasOwn(given, name));
    const head = hostPart(url) ?? '';
    filledBase(entry, { ...given, ...Object.fromEntries(later.map(name => [name, 'later'])) },
      placeholders(head).some(name => later.includes(name)) ? `https://later.invalid${url.slice(head.length)}` : url);
  };
  const saved = Object.keys(entry.save ?? {});
  const [auth] = entry.auth;
  const signs = [auth.kind === 'oauth2' ? auth.authorizeUrl : undefined, entry.revoke !== undefined && 'client' in entry.revoke ? entry.revoke.client.url : undefined];
  const token = auth.kind === 'token' ? auth.request.url : undefined;
  if (auth.kind === 'oauth2' && entry.revoke !== undefined && !('url' in entry.revoke) && Object.values(entry.http.headers ?? {})
    .some(template => placeholders(template).some(name => saved.includes(name)))) throw new TypeError(`revoke_header_saved: ${entry.id}`);
  for (const url of declaredUrls(entry)) {
    if (!signs.includes(url)) check(url, values, url === token ? [] : saved);
    else check(url, clientId === undefined ? values : { ...values, clientId }, clientId === undefined ? [...saved, 'clientId'] : saved);
  }
}

export function checkSigned(entry: Entry, values: Values): void {
  const [auth] = entry.auth;
  const filled = ({ body, basic = ['', ''] }: { body: Readonly<Record<string, string>>; basic?: readonly [string, string] }, secrets: string[]) => {
    for (const template of [...Object.values(body), ...basic]) fill(template, name => (secrets.includes(name) ? 'secret' : plainValue(values, name)), entry.id);
  };
  if (auth.kind === 'token') filled(auth.request, [...secretFields(entry).map(field => field.name), 'appKey']);
  if (entry.revoke !== undefined && 'client' in entry.revoke) filled(entry.revoke.client, ['token', 'clientId', 'clientSecret']);
}

function homeOf(entry: Entry, base: string): { url: string; origin: string; slash: boolean } {
  const { origin, pathname } = sendable(entry, base);
  if (pathname.endsWith('//')) throw new TypeError(`base_host_refused: ${entry.id}`);
  return { url: base.replace(/\/+$/u, ''), origin, slash: base.endsWith('/') };
}

function baseOf(entry: Entry, values: Values, appBase?: string): ReturnType<typeof homeOf> {
  const home = homeOf(entry, appBase ?? filledBase(entry, values));
  const authority = hostPart(entry.http.baseUrl) ?? '';
  if (appBase !== undefined && placeholders(authority).length > 0
    && home.origin !== new URL(filledBase(entry, values, authority)).origin) throw new TypeError(`base_host_refused: ${entry.id}`);
  return home;
}

const credentialQuery = (entry: Entry) => { const [auth] = entry.auth; return 'send' in auth && 'query' in auth.send ? Object.keys(auth.send.query) : []; };

function callUrl(entry: Entry, { url: baseUrl, origin }: { url: string; origin: string }, path: string, query: Readonly<Record<string, string>>): URL {
  const url = new URL(baseUrl + path);
  if (url.origin !== origin) throw new TypeError('url_outside_origin');
  if (path !== '' && !path.startsWith('/') && !path.startsWith('?')) throw new TypeError('url_path_relative');
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  for (const name of credentialQuery(entry)) url.searchParams.delete(name);
  if (signsEach(entry) && !signable(url)) throw unsent();
  return url;
}

export function preflight(entry: Entry, values: Values, clientId?: string, appKey?: string): Headers {
  checkUrls(entry, values, clientId);
  checkSigned(entry, values);
  const headers = filledHeaders(entry, values, true, clientId ?? 'client', appKey ?? 'app-key');
  oauthHeaders(entry, values, clientId ?? 'client', appKey ?? 'app-key');
  checkCredential(entry, values);
  const call = entry.identify?.request;
  if (signsEach(entry) && call !== undefined) {
    const [path, { query = {} }] = callRequest(call);
    callUrl(entry, baseOf(entry, values, callBase(entry, call).baseUrl), path, query);
  }
  return headers;
}

export function callBase(entry: Entry, { base }: Pick<Call, 'base'>): { baseUrl?: string } {
  if (base === undefined) return {};
  const baseUrl = Object.hasOwn(entry.http.bases ?? {}, base) ? entry.http.bases?.[base] : undefined;
  if (baseUrl === undefined) throw new TypeError(`base_unknown: ${base}`);
  if (placeholders(baseUrl).length > 0) throw new TypeError(`base_templated: ${base}`);
  sendable(entry, baseUrl);
  return { baseUrl };
}

export function defaultFetch(entry: Entry): typeof fetch {
  return entry.http.host === '*' ? guardedFetch : globalThis.fetch;
}

export type HttpOptions = {
  token: string | ((rejected?: string) => Promise<string>); fetch: typeof fetch;
  values?: Values | undefined; clientId?: string | undefined; appKey?: string | undefined;
  baseUrl?: string | undefined; headers?: Readonly<Record<string, string>> | undefined;
  minIntervalMs?: number | undefined; timeoutMs?: number | undefined; retry?: RetryOptions | undefined;
  foreignFetch?: typeof fetch | undefined; beforeRequest?: ((url: URL) => void | Promise<void>) | undefined;
  pace?: ((ask: PaceAsk) => Promise<number>) | undefined;
  /** Told of each call once it has ended. What it throws is ignored. */
  onCall?: ((call: CallEvent) => void | Promise<void>) | undefined;
};

const msSince = (time: number) => Math.max(0, Date.now() - time);
/** @internal A `fetch` that reports each request as a call of its own, for those the engine makes to sign in. */
export const reporting = (entry: Entry, fetch: typeof globalThis.fetch, onCall: NonNullable<HttpOptions['onCall']>): typeof globalThis.fetch => async (input, init) => {
  const { host } = new URL(input instanceof Request ? input.url : input), method = (init?.method ?? (input instanceof Request ? input.method : 'GET')) as Method;
  const startedAt = Date.now();
  const report = (status: number | null, errorCode: FailureCode | null) => {
    const durationMs = msSince(startedAt);
    observe(() => onCall({ provider: entry.id, operation: null, method, kind: methodKind(method), path: null, startedAt, durationMs, status, errorCode, detail: null, requestId: null,
      requests: [{ method, host, startedAt, durationMs, status }] }));
  };
  try {
    const response = await fetch(input, init);
    const failed = classify({ http: entry.http }, { status: response.status, headers: response.headers, data: undefined });
    report(response.status, failed && failureCode(failed));
    return response;
  } catch (error) {
    report(null, hasOutcome(error) ? failureCode(error) : 'unavailable');
    throw error;
  }
};

const within = (value: number | undefined, most: number) => value === undefined || (Number.isSafeInteger(value) && value >= 0 && value <= most);
function given(retry: RetryOptions | undefined): RetryOptions {
  const { limit, maxWaitMs } = retry ?? {};
  if (!within(limit, 10) || !within(maxWaitMs, 86_400_000)) throw new TypeError('retry_invalid');
  return { ...limit !== undefined && { limit }, ...maxWaitMs !== undefined && { maxWaitMs } };
}

export function createClient(entry: Entry, input: HttpOptions, beforeSave = false): HttpClient {
  let base: ReturnType<typeof homeOf> | undefined;
  const based = (values: Values) => base ?? baseOf(entry, values, input.baseUrl);
  const sigv4 = signsEach(entry);
  const xml = entry.http.xml === true;
  const parse = xml ? readXml : parseJson;
  const clients = given(input.retry);
  const chosen = (own?: RetryOptions) => {
    const asked = { ...entry.http.retry, ...clients, ...given(own) };
    // A wait alone turns nothing on for an entry that declares no retry.
    return retryPolicy(entry.http.retry === undefined && asked.limit === undefined ? undefined : asked);
  };
  const onlyStated = entry.http.retry?.onlyStated === true;
  const wait = entry.http.retry?.wait;
  const limits = entry.http.rateLimit?.when ?? [];
  const unless = entry.http.retry?.unless ?? [];
  const stops = (answer: { status: number; headers: Headers; body: unknown }) =>
    unless.some(rule => holds(rule, { ...answer, code: codeOf(entry.errors, answer.body) }));
  const timeoutMs = input.timeoutMs ?? entry.http.timeoutMs ?? 30_000;
  const minIntervalMs = input.minIntervalMs ?? entry.http.minIntervalMs ?? 0;
  let readToken: ReturnType<typeof tokenReader> | undefined;
  let nextSend = 0;
  const entryWaitMs = paceMs(entry.http.retry?.maxWaitMs ?? DEFAULT_MAX_WAIT_MS);
  // A provider's stated wait moves every caller's clock, so it is held no longer than one of them would wait for it.
  // The clock is the others' too: a call that waits less than the entry says, or not at all, does not let them send sooner.
  const shares = (own?: RetryOptions) => {
    const asked = own?.maxWaitMs ?? clients.maxWaitMs;
    return { acceptMs: asked === undefined ? entryWaitMs || DEFAULT_MAX_WAIT_MS : Math.max(asked, 1),
      held: { mostMs: Math.max(entryWaitMs, clients.maxWaitMs ?? 0, own?.maxWaitMs ?? 0), unstatedMs: Math.max(retryPolicy(entry.http.retry).defaultWaitMs, chosen(own).defaultWaitMs) } };
  };
  const askPace = (ask: PaceAsk, progress: Progress, signal?: AbortSignal) => unlessAborted((async () => {
    try { return await input.pace?.(ask) ?? 0; } catch (error) { throw progress.unsure ? withOutcome(error, 'unknown') : error; }
  })(), signal);
  async function pace(maxWaitMs: number, progress: Progress, signal?: AbortSignal): Promise<void> {
    if (input.pace) {
      const shared = await askPace({ maxWaitMs }, progress, signal);
      if (shared > maxWaitMs) throw new ProviderHttpError('rate_limited', null, 'paced', { retryAfterMs: shared, outcome: 'not_sent' });
      if (shared > 0) await sleep(shared, signal);
      return;
    }
    const gap = Math.max(0, nextSend - Date.now());
    nextSend = Math.max(nextSend, Date.now()) + minIntervalMs;
    if (gap > 0) await sleep(gap, signal);
  }
  const hold = async (error: ProviderHttpError, { mostMs, unstatedMs }: Held, progress: Progress, signal?: AbortSignal) => {
    const holdMs = Math.min(paceMs(error.retryAfterMs || unstatedMs), mostMs);
    if (input.pace && holdMs > 0) await askPace({ holdMs }, progress, signal);
  };
  const holdLimit = async (response: ProviderResponse, held: Held, progress: Progress, signal?: AbortSignal) => {
    const error = classify(entry, response);
    if (!(error instanceof ProviderHttpError) || error.code !== 'rate_limited') return;
    try { await hold(error, held, progress, signal); } catch (cause) { error.cause = cause; throw error; }
  };

  async function send(url: URL, { header: credential, sign }: Credential, { method, headers: prepared, body, retry: { limit, maxWaitMs: longest, defaultWaitMs, refusedOnly, acceptMs, held }, signal, download, progress }: Prepared,
    fetch = input.fetch, isForeign = false): Promise<ProviderResponse> {
    const baseHeaders = headerSet(prepared, credential ? [credential] : []);
    for (let retryCount = 0; ; retryCount++) {
      progress.answer = undefined;
      if (signal?.aborted) throw unavailable('not_sent');
      await pace(acceptMs, progress, signal);
      if (signal?.aborted) throw unavailable('not_sent');
      const headers = sign === undefined ? baseHeaders : new Headers(baseHeaders);
      if (sign !== undefined) for (const [name, value] of sign(method, url, headers)) headers.set(name, value);
      const attempt = new AbortController();
      const combined = signal ? AbortSignal.any([signal, attempt.signal]) : attempt.signal;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let ended = false;
      let invalid = false;
      let sent = false as boolean;
      let kept: Response | undefined;
      const tried: CallRequest = { method, host: url.host, startedAt: Date.now(), durationMs: 0, status: null };
      const clear = () => { clearTimeout(timer); timer = undefined; };
      // A body being read is locked, and cancelling it only rejects: the reader ends it.
      const release = () => { if (kept?.body?.locked === false) void kept.body.cancel().catch(() => undefined); kept = undefined; };
      const req = new Request(url, { method, headers, redirect: 'manual', signal: combined, ...(body !== undefined ? { body } : {}) });
      let status: number;
      let respHeaders: Headers;
      try {
        const fetched = Promise.resolve().then(() => {
          if (combined.aborted) throw unavailable('not_sent');
          sent = true;
          progress.requests.push(tried);
          return fetch(req);
        }).then(raw => {
          if (ended && Object.prototype.toString.call(raw) === '[object Response]') void raw.body?.cancel().catch(() => undefined);
          return raw;
        });
        fetched.catch(() => undefined);
        const raw = await Promise.race([fetched, new Promise<never>((_, reject) => {
          timer = setTimeout(() => { ended = true; attempt.abort(new DOMException('timeout', 'TimeoutError')); reject(new DOMException('timeout', 'TimeoutError')); }, timeoutMs);
        })]).finally(() => { tried.durationMs = msSince(tried.startedAt); });
        clear();
        if (Object.prototype.toString.call(raw) !== '[object Response]') { invalid = true; throw new ProviderHttpError('invalid_response', null); }
        kept = raw;
        if (method === 'HEAD') release();
        ({ status, headers: respHeaders } = raw);
        tried.status = status;
        progress.unsure ||= maybeDone(status);
        progress.answer = { status, headers: respHeaders, data: undefined };
        try {
          respHeaders = new Response(null, { status, headers: respHeaders }).headers;
        } catch {
          if (!isErrorResponse(raw)) { invalid = true; throw new ProviderHttpError('invalid_response', null); }
          respHeaders = Response.error().headers;
        }
      } catch (error) {
        clear();
        ended = true;
        release();
        const outcome: Outcome = !sent || refused(error) || neverConnected(error) ? 'not_sent' : 'unknown';
        progress.unsure ||= outcome === 'unknown';
        if (signal?.aborted) throw unavailable(outcome);
        if (invalid) throw error;
        if (refused(error)) throw error;
        if (isForeign) throw new ProviderHttpError('request_failed', null, 'redirect_host_answered');
        if (!attempt.signal.aborted && isNetworkError(error) && !onlyStated && !refusedOnly && retryCount < limit) {
          await sleep(backoffMs(longest, retryCount), signal);
          continue;
        }
        throw unavailable(outcome);
      }
      let reading: Promise<string | null | undefined> | undefined;
      const answered = (maxBytes = MAX_ANSWER_BYTES) => (reading ??= kept ? bodyText(kept, timeoutMs, maxBytes) : Promise.resolve(''));
      try {
        const mayLimit = status >= 400 && limits.some(rule => [undefined, 'error', status].includes(rule.status));
        if (retryCount < limit && (RETRIED.includes(status) || mayLimit) && !(refusedOnly && (progress.unsure || status >= 500))) {
          const now = Date.now();
          const mayStop = unless.some(rule => (rule.path !== undefined || rule.detail !== undefined) && [undefined, 'error', status].includes(rule.status));
          const needBody = mayLimit || mayStop || (wait !== undefined && 'path' in wait && !retryAfterMs(respHeaders, now));
          const text = needBody ? await retryText(answered()) : '';
          if (text !== null) {
            const parsed = parse(text);
            if (!stops({ status, headers: respHeaders, body: parsed })) {
              const error = status === 429 || mayLimit ? classify(entry, { status, headers: respHeaders, data: parsed }, now) : null;
              const declared = declaredLimit(error);
              const limited = status === 429 || declared !== undefined;
              if (limited || RETRIED.includes(status)) {
                const stated = retryAfterMs(respHeaders, now, declaredWait(wait, { status: limited ? 429 : status, headers: respHeaders, body: parsed }, now)) || undefined;
                const own = Math.ceil(declared?.own ?? 0);
                if ((stated === undefined ? !onlyStated : stated <= longest) && own <= longest) {
                  const fallback = limited ? defaultWaitMs : backoffMs(longest, retryCount);
                  const waitMs = Math.min(Math.max(stated ?? fallback, own), longest);
                  release();
                  if (limited && error instanceof ProviderHttpError) await hold(error, held, progress, signal);
                  await sleep(waitMs, signal);
                  continue;
                }
              }
            }
          }
        }
        if (download && method !== 'HEAD' && status >= 200 && status <= 299) {
          if (signal?.aborted) { release(); throw new ProviderHttpError('unavailable', null); }
          let handed: ProviderResponse;
          try {
            handed = { status, headers: respHeaders, data: new Response(kept.body, { status, statusText: kept.statusText, headers: respHeaders }) };
          } catch {
            release();
            throw isForeign ? new ProviderHttpError('request_failed', null, 'redirect_host_answered') : new ProviderHttpError('invalid_response', status);
          }
          if (kept.body !== null) keeps.set(kept.body, [req, combined, signal]);
          kept = undefined;
          return handed;
        }
        if (status < 200 || status > 299) {
          const text = await retryText(answered());
          if (signal?.aborted) throw new ProviderHttpError('unavailable', null);
          return { status, headers: respHeaders, data: text === null ? undefined : parse(text) };
        }
        const text = await answered(xml ? MAX_ANSWER_BYTES : MAX_JSON_BYTES).catch(() => null);
        if (text === null || signal?.aborted) throw new ProviderHttpError('unavailable', null);
        if (text === undefined) throw new ProviderHttpError('invalid_response', status);
        const answer = { status, headers: respHeaders, data: parse(text) };
        if (text.trim() === '') emptyAnswers.add(answer);
        return answer;
      } finally {
        release();
      }
    }
  }

  async function follow(start: URL, bearer: string, credential: Credential, prepared: Prepared): Promise<ProviderResponse> {
    const { header, query = [], sign, signed = [] } = credential;
    const signedForms = () => (sign === undefined ? [] : [...signed.flatMap(signatureForms), prepared.headers.get('x-amz-security-token') ?? '']);
    const app = keyForms(prepared.appKey);
    const before = prepared.progress.shown, rendered = () => [...before(), ...sentForms(bearer, credential, signedForms()), ...credential.taken ?? [], ...app];
    prepared.progress.shown = rendered;
    const asSent = () => {
      const home = new URL(start);
      for (const [name, value] of query) home.searchParams.set(name, value);
      const headed = header === undefined ? undefined : headerSet([header]).get(header[0]) ?? '';
      const pairs = home.search.slice(1).split('&');
      return [bearer, ...headed === undefined ? [] : [headed, headed.slice(headed.indexOf(' ') + 1)],
        ...query.flatMap(([name]) => [home.searchParams.get(name) ?? '', ...pairs.filter(pair => new URLSearchParams(pair).has(name)).map(pair => pair.slice(pair.indexOf('=') + 1))]),
        ...app];
    };
    let forms: (readonly [raws: string[], readings: Buffer[]])[] | undefined;
    const away = () => ({ ...prepared, method: 'GET' as const, headers: new Headers(), body: undefined, retry: { ...prepared.retry, limit: 0 }, download: true });
    const linkIn = (response: ProviderResponse, at: Path | true): { text: string; url: URL } => {
      const text = at === true ? responseJson(entry, response) : readPath(responseJson(entry, response), at);
      const parsed = typeof text === 'string' ? parseUrl(text) : null;
      if (typeof text !== 'string' || parsed === null || !/^https?:$/u.test(parsed.protocol)) throw new ProviderHttpError('invalid_response', response.status, 'link_missing');
      return { text, url: parsed };
    };
    let url = start;
    let left = false;
    for (let hop = 0; ; hop++) {
      const sent = new URL(url);
      if (!left) for (const [name, value] of query) sent.searchParams.set(name, value);
      else if (query.length > 0) sent.search = sent.search.slice(1).split('&').filter(pair => !query.some(([name]) => new URLSearchParams(pair).has(name))).join('&');
      const response: ProviderResponse = await (left ? send(sent, {}, away(), input.foreignFetch ?? guardedFetch, true) : send(sent, credential, prepared));
      if (!left && input.pace && (response.status < 200 || response.status > 299 || entry.errors?.failed !== undefined)) await holdLimit(sentWith(response, rendered()), prepared.retry.held, prepared.progress, prepared.signal);
      const link: { text: string; url: URL } | undefined = !left && response.status >= 200 && response.status <= 299 && prepared.link !== undefined
        ? linkIn(sentWith(response, rendered()), prepared.link) : undefined;
      const next: URL | null = hop < MAX_REDIRECTS ? redirectTarget(url, left || link !== undefined ? 'GET' : prepared.method,
        link === undefined ? response.status : 302, () => link?.url ?? response.headers.get('location'), left || link !== undefined || prepared.download) : null;
      if (next === null) {
        if (link !== undefined) throw new ProviderHttpError('request_failed', null, 'redirect_refused');
        if (left && (response.status < 200 || response.status > 299)) throw new ProviderHttpError('request_failed', response.status, 'redirect_host_answered');
        if (left) foreignAnswers.add(response);
        return sentWith(response, rendered());
      }
      left ||= link !== undefined || next.origin !== start.origin;
      if (sign !== undefined && !left && slashed(next)) throw new ProviderHttpError('request_failed', null, 'redirect_refused');
      if (sign !== undefined && !left && !signable(next)) return sentWith(response, rendered());
      if (left) {
        forms ??= [...asSent(), ...signedForms()].map(form => [[form, form.trim()].filter(raw => raw !== ''), normal(form).filter(bytes => bytes.length > 0)] as const);
        const texts = [next.href, link?.text ?? response.headers.get('location') ?? ''];
        const decoded = texts.flatMap(text => decodings(Buffer.from(text, 'latin1')).map(bytes => bytes.toString('latin1')));
        const folded = texts.flatMap(normal);
        if (forms.some(([raws, readings]) => decoded.some(text => raws.some(raw => text.includes(raw))) || folded.some(bytes => readings.some(form => bytes.includes(form))))) {
          throw new ProviderHttpError('request_failed', null, 'redirect_refused');
        }
      }
      url = next;
    }
  }

  const appSide = () => ({ values: readValues(entry, input.values), appHeaders: Object.entries(input.headers ?? {}) });

  const request = async (path: string, call: CallOptions = {}, { values, appHeaders } = appSide(), { url: named, about, json: needsJson }: Target = {}, download = false, link?: Path | true): Promise<ProviderResponse> => {
    const { method = 'GET', query = {}, headers: own = {}, idempotent, write = !bodiless(method), signal, json, form, parts, file } = call, policy = chosen(call.retry);
    const home = named === undefined ? based(values) : homeOf(entry, named);
    const url = callUrl(entry, home, path === '' && home.slash ? '/' : path, query);
    if ([json, form, parts, file].filter(body => body !== undefined).length > 1) throw unsent();
    const boundary = parts === undefined ? undefined : `0-integrations-${randomUUID()}`;
    const body = form !== undefined ? new URLSearchParams(form).toString() : boundary !== undefined ? multipartBody(parts ?? [], boundary)
      : file ?? (json === undefined ? undefined : JSON.stringify(json));
    if ((body !== undefined && bodiless(method)) || (sigv4 && body instanceof Blob)) throw unsent();
    checkCredential(entry, values);
    const checked = filledHeaders(entry, values, beforeSave, 'client', 'app-key');
    const { clientId, appKey } = input;
    const headers = headerSet(namesIdentity(entry) ? filledHeaders(entry, values, beforeSave, clientId, appKey) : checked, appHeaders, Object.entries(own));
    if (form !== undefined) headers.set('content-type', 'application/x-www-form-urlencoded;charset=UTF-8');
    else if (boundary !== undefined) headers.set('content-type', `multipart/form-data; boundary=${boundary}`);
    else if (file !== undefined) headers.set('content-type', file.type || 'application/octet-stream');
    else if (json !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
    headers.delete('content-length');
    headers.delete('transfer-encoding');
    if (body instanceof Blob) headers.set('content-length', String(body.size));
    if (sigv4) {
      headers.delete('host');
      headers.set('x-amz-content-sha256', sha256(typeof body === 'string' ? body : ''));
    }
    if (named === undefined) base ??= home;
    const progress: Progress = { unsure: false, shown: () => [], requests: [] };
    // An upload is not sent again, nor what the caller says must not be.
    const once = idempotent === false || body instanceof Blob;
    const prepared = { method, headers, body, retry: { ...policy, ...once && { limit: 0 }, refusedOnly: write && idempotent !== true, ...shares(call.retry) }, signal, download: download && link === undefined, appKey, link, progress };
    await input.beforeRequest?.(new URL(url));
    const sendAs = (bearer: string) => follow(url, bearer, credentialOf(entry, bearer, values), prepared);
    const reader = readToken ??= tokenReader(input.token);
    // What a renewal fails with is about the renewal. The call itself was not sent, or was refused for its old token.
    let renewalFailed = false;
    const token = (rejected?: Parameters<typeof reader>[0]) => reader(rejected).catch((error: unknown) => {
      renewalFailed = true;
      progress.answer = undefined;
      throw withOutcome(error, progress.unsure ? 'unknown' : progress.requests.length > 0 ? 'refused' : 'not_sent');
    });
    const startedAt = Date.now();
    const report = (ended: { response: ProviderResponse } | { thrown: unknown }) => {
      const { onCall } = input;
      if (!onCall) return;
      const response = 'response' in ended ? ended.response : undefined, error = 'thrown' in ended ? ended.thrown : classify(entry, ended.response);
      const failure = about?.mayMiss === true && error instanceof ProviderHttpError && error.code === 'not_found' ? null : error;
      const empty = response !== undefined && emptyAnswers.has(response) && (about?.mayBeEmpty === true || about?.mayBeEmpty === response.status);
      const unreadable = error === null && response?.data === undefined && !empty && (needsJson === true || about !== undefined);
      // The error of a renewal can be one the app's own token function made, whose texts nobody has checked.
      const told = renewalFailed ? null : failure;
      observe(() => onCall({ provider: entry.id, operation: about?.operation ?? null, method, kind: about?.kind ?? methodKind(method), path: about?.path ?? null, startedAt, durationMs: msSince(startedAt),
        status: progress.requests.at(-1)?.status ?? null, errorCode: failure === null ? unreadable ? 'invalid_response' : null : !response && signal?.aborted ? 'aborted' : failureCode(failure),
        detail: told instanceof ProviderHttpError || told instanceof GrantRevoked ? told.detail : null, requestId: response ? requestIdOf(response) : told instanceof ProviderHttpError ? told.requestId : null,
        requests: progress.requests }));
    };
    try {
      let used = await token();
      let response = await sendAs(used.token);
      if (response.status === 401 && !declaredLimit(classify(entry, response))
        && !stops({ status: 401, headers: response.headers, body: response.data })) {
        const renewed = await token(used);
        if (renewed.token !== used.token) {
          used = renewed;
          response = await sendAs(used.token);
        }
      }
      if (progress.unsure) repeatedAnswers.add(response);
      if (used.revoked && entry.errors?.revoked && classify(entry, response) instanceof GrantRevoked) await used.revoked();
      report({ response });
      return response;
    } catch (error) {
      // One made for this call is still what it was: the guard's refusal, or a limit with its own wait.
      if (progress.unsure && hasOutcome(error) && error.outcome !== 'unknown') Object.assign(error, { outcome: 'unknown' });
      if (progress.answer && error instanceof ProviderHttpError && error.requestId === null) Object.assign(error, { requestId: requestIdOf(sentWith(progress.answer, progress.shown())) });
      report({ thrown: error });
      throw error;
    }
  };

  const answer = async (path: string, options?: RequestOptions, app?: ReturnType<typeof appSide>, to?: Target) => {
    const response = await request(path, options, app, { ...to, json: true });
    return { data: responseJson(entry, response), headers: response.headers };
  };
  const hidden = credentialQuery(entry);
  const view = (app?: ReturnType<typeof appSide>, to: Target = {}): HttpClient => ({
    get baseUrl() { return (to.url === undefined ? based((app ?? appSide()).values) : homeOf(entry, to.url)).url; },
    credentialQuery: hidden,
    get route() { const { values } = app ?? appSide(); const home = to.url === undefined ? based(values) : homeOf(entry, to.url); return { headers: Object.fromEntries(filledHeaders(entry, values, beforeSave, 'client', 'app-key')), url: callUrl(entry, home, home.slash ? '/' : '', {}).href }; },
    request: (path, options) => request(path, options, app, to),
    download: (path, options, link) => request(path, options, app, to, true, link),
    answer: (path, options) => answer(path, options, app, to),
    async json(path, options) { return (await answer(path, options, app, to)).data; },
    once: () => view(appSide(), to),
    at: (url, about) => view(app, { url, about }),
  });
  return view();
}
