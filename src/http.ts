import { randomUUID } from 'node:crypto';
import type { ReadableStreamDefaultReader } from 'node:stream/web';
import ky, { HTTPError, isNetworkError } from 'ky';
import type { Call, Entry, Method, Path, Values } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { blockedHost, guardedFetch, refusal, refused } from './guard.js';
import { backoffMs, classify, codeOf, declaredLimit, declaredWait, emptyAnswers, foreignAnswers, responseJson, retryPolicy, sentWith } from './http-response.js';
import { decodings, normal } from './normal.js';
import { retryAfterMs } from './retry-after.js';
import { declaredUrls, fill, holds, hostPart, hostValue, namedHosts, namesAppKey, optionalIn, parseJson, placeholders, plainFields, plainValue, readPath, readValues } from './rules.js';
import { canonicalize, sha256, signedHeaders } from './sigv4.js';
import { readXml } from './xml.js';

/** A call holds one body at most: a JSON one or a form. */
export type RequestOptions = {
  method?: Method;
  query?: Readonly<Record<string, string>>;
  /** Over the entry's and the app's, under the credential and a form's type. */
  headers?: Readonly<Record<string, string>>;
  idempotent?: boolean;
  signal?: AbortSignal;
} & ({ json?: unknown; form?: undefined } | { form: Readonly<Record<string, string>>; json?: undefined });
export type ProviderResponse = { status: number; headers: Headers; data: unknown };
/** A declared call's options: a raw call's, and an operation's multipart `parts` (in order, each a text or a file) or a
 * `file` sent as the whole body; one body at most. */
export type CallOptions = RequestOptions & { parts?: readonly (readonly [name: string, value: string | Blob])[]; file?: Blob };

/** The request a declared call makes, with what the caller adds: GraphQL is a POST of the query and its variables to
 * the base. The one rule for every declared call (identify, a request revoke, an operation, a paged operation). */
export function callRequest(call: Call, extra: CallOptions & { variables?: Values } = {}): [path: string, options: CallOptions] {
  const { variables = {}, ...options } = extra;
  return call.graphql === undefined
    ? [call.path ?? '', { method: call.method ?? 'GET', ...(call.query ? { query: call.query } : {}),
      ...(call.json ? { ...options, json: {}, form: undefined } : options) }]
    : ['', { method: 'POST', json: { query: call.graphql, variables }, ...options, form: undefined }];
}
export type HttpClient = {
  /** The base every path is read after: the entry's, or the one the client was built with. */
  readonly baseUrl: string;
  json(path: string, options?: RequestOptions): Promise<unknown>;
  /** `json`'s answer with the response's headers (a `Link` header). */
  answer(path: string, options?: RequestOptions): Promise<{ data: unknown; headers: Headers }>;
  request(path: string, options?: CallOptions): Promise<ProviderResponse>;
  /** `request` for a file's bytes: a 2xx answers the platform `Response` as its `data`, its body unread; with `link`, the
   * 2xx is JSON naming the file's link there, fetched bare. */
  download(path: string, options?: CallOptions, link?: Path | true): Promise<ProviderResponse>;
  /** The query parameters the credential travels in, which no URL keeps from a link (`callUrl`). */
  readonly credentialQuery: readonly string[];
  /** Where a call goes, without a credential: the entry's headers as plain values fill them, and the URL of a call with no path. */
  readonly route: { headers: Record<string, string>; url: string };
  /** This client with the app's values and headers read now, once, for every call it makes: a walk's pages. */
  once(): HttpClient;
  /** This client on a fixed URL in place of the base, whatever base the app gave: an operation's named base. */
  at(url: string): HttpClient;
};

/** An answer's text, the retry's and the final answer's alike, as the HTTP dependency decodes an error body: UTF-8, a bad
 * byte replaced, one leading byte order mark skipped (the platform's `Response.text()` may skip two). */
const TEXT = new TextDecoder();
/** The most an error body and an XML entry's answer are read to (the HTTP dependency's own bound on an error body),
 * counted in bytes as received, a byte order mark's included: past it, the read stops and the body states nothing. */
const MAX_ANSWER_BYTES = 10 * 1024 * 1024;
/** A JSON 2xx's, sized to a message as base64 inside JSON: Gmail's 70 MB is about 93 MB, Exchange Online's 150 MB about 200 MB. */
const MAX_JSON_BYTES = 256 * 1024 * 1024;
/** An answer's body as received, or null when it does not arrive within `timeoutMs`, or undefined once past `maxBytes`:
 * read no further, the body cancelled. One that fails as it is read rejects. */
async function bodyText(response: Response, timeoutMs: number, maxBytes: number): Promise<string | null | undefined> {
  const reader = response.body?.getReader() as ReadableStreamDefaultReader<Uint8Array> | undefined;
  if (!reader) return '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>(resolve => {
    timer = setTimeout(() => { resolve(null); }, timeoutMs);
  });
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
    // A cloned stream can wait for its sibling to cancel, so disposal must not block the timeout.
    void reader.cancel().catch(() => undefined);
  }
}
/** A body as the retry reads it, and an error's: its text, or null when it does not arrive in time; one past
 * the bound is ''. A body that fails as it is read states no wait, and its error is the provider's, never ours. */
const retryText = (read: Promise<string | null | undefined>) => read.then(text => (text === undefined ? '' : text), () => '');

/** The errors the engine makes while a request is out, known by identity: what an app's fetch throws is never one. */
const made = new WeakSet<object>();
const ours = <T extends object>(error: T) => { made.add(error); return error; };
/** What a foreign hop's fetch rejected with, whatever it was, kept unread under a marker the engine made: no value of the
 * app's reaches the HTTP dependency, which could read it as an answer, or any code that would read it. */
const rejections = new WeakMap<object, unknown>();
const rejecting = (fetch: typeof globalThis.fetch): typeof globalThis.fetch => async (...args) => {
  try {
    return await fetch(...args);
  } catch (reason) {
    const marker = ours(new Error('rejected'));
    rejections.set(marker, reason);
    throw marker;
  }
};

/** What a body handed over keeps alive for as long as it lives, out of sight of all other code: what carries an abort to
 * its transport (`send`). */
const keeps = new WeakMap<ReadableStream, unknown>();

/** Whether an app's answer is the platform's error response (a `Response.error()`), read by the platform's own getters:
 * no property of the object's own can claim it. */
const isErrorResponse = (answer: Response) => {
  try {
    return Reflect.get(Response.prototype, 'type', answer) === 'error' && Reflect.get(Response.prototype, 'status', answer) === 0;
  } catch {
    return false; // no platform Response
  }
};

/** A URL as the parser reads it, or null: never asked of `URL.canParse` first, which, run hot, can accept a one-byte string
 * the parser then refuses with an error that names it (Node 22). */
const parsedUrl = (text: string, base?: URL) => { try { return new URL(text, base); } catch { return null; } };
const MAX_REDIRECTS = 5;
/** A GET or a HEAD: safe, and holding no body (RFC 9110). */
const bodiless = (method: string) => method === 'GET' || method === 'HEAD';
/** The statuses a read is retried after: a 429, a 408 (the server's request timeout) and the passing server failures
 * (never 501). */
const RETRIED = [408, 429, 500, 502, 503, 504];

/**
 * The redirect to follow, as fetch would: on the same origin, carrying the credential, only when it keeps the request as
 * it was (307/308, or 301–303 for a GET). Breakcold's universal endpoint redirects a signed-in request to its region this
 * way. A download's 301–303 (or 307/308 of a GET) to another origin is followed too, as a bodiless GET carrying nothing
 * the call set (`follow`): one to http, with a username or a password, or a 307/308 that would resend a body there, is
 * `redirect_refused`, and one to an address the guard blocks is refused whatever fetch sends it, since an app's own
 * cannot be seen to dial.
 */
function redirectTarget(url: URL, method: string, status: number, read: () => URL | string | null, download: boolean): URL | null {
  // A Location is read only for a redirect: no other answer's header is read here, a 2xx handed over included.
  if (![301, 302, 303, 307, 308].includes(status)) return null;
  const keepsRequest = status === 307 || status === 308 || (bodiless(method) && (status === 301 || status === 302 || status === 303));
  const location = read();
  const next = typeof location === 'string' ? parsedUrl(location, url) : location; // a link comes parsed, alone
  if (next === null) return null;
  const userinfo = next.username !== '' || next.password !== '';
  if (typeof location === 'string' && next.origin === url.origin && next.protocol === url.protocol && !userinfo) return keepsRequest ? next : null; // a link takes every check below
  if (!download) return null;
  if (next.protocol !== 'https:' || userinfo || (status >= 307 && method !== 'GET')) throw new ProviderHttpError('request_failed', null, 'redirect_refused');
  if (blockedHost(next.hostname)) throw refusal();
  return next;
}

/** What a request's credential adds: a header, query parameters set on every hop, or the headers that sign one attempt;
 * `taken`, each value its templates took (and each signature made), which a provider code may echo; `signed`, the access
 * key id and each `authorization` a signature was sent with. */
type Credential = { header?: [name: string, value: string]; query?: [name: string, value: string][]; taken?: string[];
  sign?: (method: string, url: URL, headers: Headers) => [string, string][]; signed?: string[] };
/** A signature header's forms: its whole value, its part after the scheme word, and each of its parts with its value
 * alone (the credential scope with the access key id, the signature). */
const signatureForms = (value: string) => {
  const rest = value.slice(value.indexOf(' ') + 1);
  return [value, rest, ...rest.split(', ').flatMap(part => [part, part.slice(part.indexOf('=') + 1)])];
};
/** Every form in which a request's credential travels, read from what it sends: the token, the credential header's whole
 * value and its part after the scheme word (a Basic pair's base64), each query value, and a signed request's forms
 * (`signed`); each without a base64 padding, which a reader adds back. A form that changes how the credential is sent is
 * in here by construction. */
const sentForms = (token: string, { header, query = [] }: Credential, signed: readonly string[]) =>
  [token, ...header ? [header[1], header[1].slice(header[1].indexOf(' ') + 1)] : [], ...query.map(([, value]) => value), ...signed]
    .map(form => form.replace(/=+$/u, '')).filter(form => form.trim() !== '');
/** A call as every hop, retry and renewal sends it: its body's bytes and every header but the credential; `download`
 * hands a 2xx over unread; `appKey`, the app's own key its headers carry, kept from every detail and foreign Location. */
type Prepared = { method: Method; headers: Headers; body: string | Blob | undefined; limit: number; signal: AbortSignal | undefined; download: boolean; appKey: string | undefined;
  /** A linked download's: where its JSON 2xx names the file's link (`true`: the whole answer). */
  link: Path | true | undefined };

/** A multipart text part as the platform writes it: every line break CRLF. */
export const crlf = (text: string) => text.replace(/\r\n|\r|\n/gu, '\r\n');
/** A part's name or filename as the platform's form encoding writes it: `"`, CR and LF percent-encoded. */
const quoted = (name: string) => `"${name.replaceAll('"', '%22').replaceAll('\r', '%0D').replaceAll('\n', '%0A')}"`;
/** A multipart body as one Blob over its parts, a file part's bytes never copied: each text's line breaks CRLF, as the
 * platform writes them; a file's name its filename, else the part's name. */
function multipartBody(parts: readonly (readonly [string, string | Blob])[], boundary: string): Blob {
  return new Blob([...parts.flatMap(([name, value]) => {
    const head = `--${boundary}\r\nContent-Disposition: form-data; name=${quoted(name)}`;
    return typeof value === 'string' ? [`${head}\r\n\r\n${crlf(value)}\r\n`]
      : [`${head}; filename=${quoted(value instanceof File ? value.name : name)}\r\nContent-Type: ${value.type || 'application/octet-stream'}\r\n\r\n`, value, '\r\n'];
  }), `--${boundary}--\r\n`]);
}

/** What an `http.headers` value may hold: printable ASCII, space and tab. Anything else would end or split the header. */
const PRINTABLE = /^[\t\x20-\x7e]*$/u;

/** The app's own key, read once where the entry's templates name `{appKey}` and never elsewhere, checked as a header value
 * is before any secret is read: blank or no string is `template_missing`, one a header cannot carry `header_value_invalid`. */
export function appKeyOf(entry: Entry, input: { appKey?: unknown }): string | undefined {
  if (!namesAppKey(entry)) return undefined;
  const given = input.appKey;
  const key = fill('{appKey}', () => (typeof given === 'string' && given.trim() !== '' ? given : undefined), entry.id);
  if (!PRINTABLE.test(key)) throw new TypeError(`header_value_invalid: ${entry.id} {appKey}`);
  return key;
}
/** The forms of the app's key no error detail may hold: as given and case-folded, each matched trimmed, as sent. */
export const keyForms = (key: string | undefined) => (key === undefined ? [] : [key, key.toLowerCase(), key.toUpperCase()]);

/** Whether the transport carries a header, asked of `Headers` itself under its own name: Node's fetch (undici) takes a
 * value as a ByteString (no code unit past U+00FF: `Québec` passes, `€` does not) holding no NUL, CR or LF (its
 * `isValidHeaderValue`), and a name as a token. A CR, LF or NUL is refused at either end too, where the transport would
 * strip it. */
const carried = (value: string, name = 'value') => {
  if (/[\0\n\r]/u.test(value)) return false;
  try {
    return new Headers([[name, value]]).has(name);
  } catch {
    return false;
  }
};

/** Header lists as one set, each later one over the earlier: one the transport refuses is `request_failed`. */
function headerSet(...lists: Iterable<[string, string]>[]): Headers {
  try {
    const headers = new Headers();
    for (const list of lists) for (const [name, value] of list) headers.set(name, value);
    return headers;
  } catch {
    throw new ProviderHttpError('request_failed', null);
  }
}

/** An access key id: 1 to 128 printable ASCII characters, none of space, `,`, `/`, `;` or `=`. A region: 1 to 64 of
 * `a–z`, `0–9` and `-`. Either way, nothing that could end or reshape the `authorization` it is written in. */
const ACCESS_KEY = /^[!-+\-.0-:<>-~]{1,128}$/u;
const REGION = /^[a-z0-9-]{1,64}$/u;

/** Whether the entry's sign-in signs each request (`send: { sigv4 }`). */
export const signsEach = (entry: Entry) => { const { send } = entry.auth[0]; return send !== undefined && 'sigv4' in send; };

/** Bearer by default, a header's bare token or its `value` filled, Basic from a template, the query's parameters from
 * templates, or a signer of each attempt. A plain value its header cannot carry is `header_value_invalid`. */
export function credentialOf(entry: Entry, token: string, values: Values): Credential {
  const [auth] = entry.auth;
  const send = 'send' in auth ? auth.send : undefined;
  if (send === undefined) return { header: ['authorization', `Bearer ${token}`] };
  const secret = entry.fields?.find(field => field.secret === true)?.name;
  if ('sigv4' in send) {
    // Plain values alone: the access key id and the region travel in clear, so a secret field never fills them.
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
      taken.push(authorization[1].slice(-64)); // the signature, which ends the header
      signed.push(authorization[1]);
      return [date, authorization];
    } };
  }
  // Only a key entry's secret field is its credential: any other kind's never goes with a call, whatever `values` holds.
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

/** The credential with a stand-in token, its header under its own name with its whole value (the template's own text too),
 * as the transport carries it: checked before the token or a secret is read. */
function checkCredential(entry: Entry, values: Values): void {
  const { header, sign } = credentialOf(entry, 'token', values);
  // A signature's header is built whole too, for a stand-in request at the time now.
  const sent = header ?? sign?.('GET', new URL('https://kit.invalid'), new Headers()).at(-1);
  if (sent !== undefined && !carried(sent[1], sent[0])) throw new TypeError(`header_value_invalid: ${entry.id} ${sent[0]}`);
}

/** A path holding an encoded slash, in any case: a provider reading an object key decoded signs it as `/`. */
const slashed = (url: URL) => /%2f/iu.test(url.pathname);

/** A signed request's URL rewritten into the form signed and sent (`canonicalize`), or false: a path holding an encoded
 * slash, a part that does not decode, or an `x-amz-*` query parameter in any case, which would make it a pre-signed URL. */
function signable(url: URL): boolean {
  if (slashed(url)) return false;
  try {
    canonicalize(url);
  } catch {
    return false;
  }
  return ![...url.searchParams.keys()].some(name => name.toLowerCase().startsWith('x-amz-'));
}

/** A value a base's placeholder takes: a host name's ASCII labels. Never a `/`, `@`, `#`, space or empty label, nor a
 * port but on a typed host (`SITE`); no `i` flag, which would let the Kelvin sign and the long s pass as `k` and `s`. */
const BASE_VALUE = /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*$/u;
/** A typed host's value: a name, a port written canonically and a path prefix of plain segments, none `.` or `..`. */
const SITE = /^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*(?::([1-9]\d{0,4}))?(?:\/(?!\.\.?(?:\/|$))[\w.~-]+)*$/u;
/** The ports a typed host never names: 443, which the URL parser drops (`name:443` and `name` are one origin), and the
 * Fetch standard's bad ports, which the platform's fetch refuses and `guardedFetch` would dial.
 * The standard's list also holds 0, left out: `SITE` refuses it, and `port` reads 0 when no port is typed. */
const REFUSED_PORTS = new Set(('443 1 7 9 11 13 15 17 19 20 21 22 23 25 37 42 43 53 69 77 79 87 95 101 102 103 104 109 110 111 113 115 117 119 123 135 '
  + '137 139 143 161 179 389 427 465 512 513 514 515 526 530 531 532 540 548 554 556 563 587 601 636 989 990 993 995 1719 1720 1723 2049 3659 '
  + '4045 4190 5060 5061 6000 6566 6665 6666 6667 6668 6669 6679 6697 10080').split(' ').map(Number));

/** The one check of every URL the library sends to (an entry's base, an app's own, a token URL): it parses, is https and
 * holds no username or password. Refused by entry id alone: Node's own errors name the URL (`ERR_INVALID_URL` keeps it
 * in `input`) and its query key. No `URL.parse`: Node 22.1+. */
function sendable(entry: Entry, url: string): URL {
  const parsed = URL.canParse(url) ? new URL(url) : undefined;
  if (parsed?.protocol !== 'https:' || parsed.username !== '' || parsed.password !== '') {
    throw new TypeError(`base_host_refused: ${entry.id}`);
  }
  return parsed;
}

/** The entry's base (or another URL of it: a token request's), its placeholders filled from plain or saved values: one
 * in the host a host name, one in the path one encoded segment; a URL with none is used as written. A `sendable` URL,
 * its host, when templated, matching `http.host` or one of its list (equal, `*.d` a name ending in `.d`; `*` alone any,
 * in a list none), and a value of a field with `choices` exactly one of them, case included. Throws before anything is
 * read or sent. */
export function filledBase(entry: Entry, values: Values, baseUrl = entry.http.baseUrl): string {
  const { host = '' } = entry.http;
  const head = hostPart(baseUrl);
  if (head === undefined) throw new TypeError(`base_host_refused: ${entry.id}`);
  const tail = baseUrl.slice(head.length);
  const invalid = (name: string) => new TypeError(`base_value_invalid: ${entry.id} {${name}}`);
  const filled = fill(head, name => {
    const given = hostValue(entry, name, values);
    const named = Object.hasOwn(namedHosts(entry), name);
    // A named host may be an https origin (Pipedrive's `api_domain`): its host, checked as a typed one, is the rest.
    const value = named && typeof given === 'string' ? /^https:\/\/([^/]*)\/?$/u.exec(given)?.[1] ?? given : given;
    // The URL parser lowercases a name before `http.host` reads it: only the choices refuse `API.EU.INTERCOM.IO`.
    const field = entry.fields?.find(each => each.name === name);
    const choices = field?.choices;
    // A typed host (the whole host, `http.host: '*'`, a plain field the person types that no `save` key shares, so never
    // a value an answer gave) alone may add a port and a path prefix: `name[:port][/segment…]`.
    const site = host === '*' && head === `https://{${name}}` && field !== undefined && field.secret !== true
      && !Object.hasOwn(entry.save ?? {}, name) && !Array.isArray(choices) ? SITE.exec(String(value)) : null;
    const port = Number(site?.[1] ?? 0);
    if (value !== undefined && (site === null ? !BASE_VALUE.test(String(value)) : port > 65535 || REFUSED_PORTS.has(port))) throw invalid(name);
    // A named host is never a host a field chooses (Zoho's accounts hosts): the access token never goes to a sign-in host.
    if (value !== undefined && named && entry.fields?.some(field => [...field.choices ?? [], ...Object.values(field.hosts ?? {}).flatMap(record => Object.values(record))]
      .some(host => host.toLowerCase() === String(value).toLowerCase()))) throw new TypeError(`base_host_refused: ${entry.id}`);
    // On a signed entry a host value no field chooses is one lowercase DNS label (a bucket): a dot would reach another
    // host, and a capital another bucket, since the URL parser lowercases a host. Refused, never lowercased.
    if (value !== undefined && !Array.isArray(choices) && signsEach(entry) && !/^[a-z0-9-]+$/u.test(String(value))) throw invalid(name);
    if (value !== undefined && Array.isArray(choices) && (typeof value !== 'string' || !choices.includes(value))) throw new TypeError(`base_host_refused: ${entry.id}`);
    return value;
  }, entry.id) + fill(tail, name => {
    const value = plainValue(values, name);
    if (value === undefined) return value;
    // A lone surrogate is no well-formed Unicode: `encodeURIComponent` would throw a raw URIError. A signed entry's value
    // never holds `/`, as an operation's path value never does.
    if (value === '.' || value === '..' || !String(value).isWellFormed() || (signsEach(entry) && String(value).includes('/'))) throw invalid(name);
    return encodeURIComponent(value);
  }, entry.id);
  const url = sendable(entry, filled);
  const hosted = placeholders(head).length === 0 || host === '*' || [host].flat().some(pattern => url.hostname === pattern
    || (pattern.startsWith('*.') && url.hostname.endsWith(pattern.slice(1))));
  if (!hosted) throw new TypeError(`base_host_refused: ${entry.id}`);
  // A typed host that is an address is checked here too, since an app's own fetch cannot be seen to dial; a name is
  // only checked by guardedFetch.
  if (host === '*' && blockedHost(url.hostname)) throw refusal();
  return filled;
}

/** The entry's `http.headers` as the set sent, each filled from the plain fields and the `save` keys, never a secret or the token,
 * `{appKey}` from the app's own key, and on an OAuth 2 sign-in `{clientId}` from the app's client id (a blank one is missing); one naming a `save` key left out `beforeSave` (identify's
 * request and a token request, which come before the value), its plain values still checked, one naming
 * `{clientId}` on a sign-in with neither left out whole, and one that is exactly an optional field's placeholder left out
 * whole while the field is blank. A value holding anything but printable ASCII, space and tab
 * would end or split the header: refused before it is sent, a character the template itself holds included. */
export function filledHeaders(entry: Entry, values: Values, beforeSave = false, clientId?: string, appKey?: string): Headers {
  const saved = Object.keys(entry.save ?? {});
  const named = [...plainFields(entry).map(field => field.name), ...saved];
  const oauth = entry.auth[0].kind === 'oauth2';
  return headerSet(Object.entries(entry.http.headers ?? {}).flatMap(([header, template]): [string, string][] => {
    if (!oauth && !named.includes('clientId') && placeholders(template).includes('clientId')) return [];
    // An optional field left out, null or blank: its header is not sent, rather than sent empty.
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

/** Every URL the entry declares (the base, `http.bases`, the OAuth 2 URLs, a revoke's, a token request's), filled and
 * checked as `filledBase` checks it from the plain values, before a credential is read. A value the provider supplies
 * later (a `save` key: identify's, the token answer's, the callback's) stands in while it is absent, and a host it fills
 * is checked when it arrives: the rest of its URL now; never in a token request's URL, sent before any of them exists. One
 * given, `undefined` included, is checked as given. `{clientId}` fills
 * an OAuth 2 authorize URL and a `client` revoke's URL alone: the app's id where it is known (an OAuth 2 start and
 * finish), else a stand-in. */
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
  // A token request's URL is filled from the plain fields alone, as it is sent: no saved value exists before its answer.
  const token = auth.kind === 'token' ? auth.request.url : undefined;
  // A connect revokes its fresh grant after a failed identify, before any value is saved: a revoke carrying a header
  // that names one would fail unsent and leave the grant live.
  if (auth.kind === 'oauth2' && entry.revoke !== undefined && !('url' in entry.revoke) && Object.values(entry.http.headers ?? {})
    .some(template => placeholders(template).some(name => saved.includes(name)))) throw new TypeError(`revoke_header_saved: ${entry.id}`);
  for (const url of declaredUrls(entry)) {
    if (!signs.includes(url)) check(url, values, url === token ? [] : saved);
    else check(url, clientId === undefined ? values : { ...values, clientId }, clientId === undefined ? [...saved, 'clientId'] : saved);
  }
}

/** The requests the engine signs that the entry declares (a token request, a `client` revoke), each body value and Basic
 * filled as it will be, a stand-in for each secret it names: a plain value missing is refused before a secret is read. */
export function checkSigned(entry: Entry, values: Values): void {
  const [auth] = entry.auth;
  const filled = ({ body, basic = ['', ''] }: { body: Readonly<Record<string, string>>; basic?: readonly [string, string] }, secrets: string[]) => {
    for (const template of [...Object.values(body), ...basic]) fill(template, name => (secrets.includes(name) ? 'secret' : plainValue(values, name)), entry.id);
  };
  if (auth.kind === 'token') filled(auth.request, [...(entry.fields ?? []).filter(field => field.secret).map(field => field.name), 'appKey']);
  if (entry.revoke !== undefined && 'client' in entry.revoke) filled(entry.revoke.client, ['token', 'clientId', 'clientSecret']);
}

/** A base as every call reads it (the entry's, a named one, an app's own): without its trailing `/`, so a path after it
 * never makes `//` (`https://x/v1/` + `/a`), and `slash` when it ends in one, which a call with no path keeps. One whose
 * path ends in `//` is refused. */
function homeOf(entry: Entry, base: string): { url: string; origin: string; slash: boolean } {
  const { origin, pathname } = sendable(entry, base);
  if (pathname.endsWith('//')) throw new TypeError(`base_host_refused: ${entry.id}`);
  return { url: base.replace(/\/+$/u, ''), origin, slash: base.endsWith('/') };
}

/** The base a call's path is read after: the app's own (identify's named base among them), else the entry's filled. An
 * app's own base passes the same check as the entry's; on a typed host it may move the path, never the origin. */
function baseOf(entry: Entry, values: Values, appBase?: string): ReturnType<typeof homeOf> {
  const home = homeOf(entry, appBase ?? filledBase(entry, values));
  const authority = hostPart(entry.http.baseUrl) ?? ''; // well formed: `checkHosts` ran
  if (appBase !== undefined && placeholders(authority).length > 0
    && home.origin !== new URL(filledBase(entry, values, authority)).origin) throw new TypeError(`base_host_refused: ${entry.id}`);
  return home;
}

/** The query parameters an entry's credential travels in. */
const credentialQuery = (entry: Entry) => { const [auth] = entry.auth; return 'send' in auth && 'query' in auth.send ? Object.keys(auth.send.query) : []; };

/** A call's URL as it is sent: its path after the base, on the base's origin and never run into its last segment, the
 * call's query set, a query credential's names left out, and on a signed entry one that can be signed (`signable`). The
 * one assembly of a dispatched call and of identify's URL at a connect's preflight: each refusal before anything is read. */
function callUrl(entry: Entry, { url: baseUrl, origin }: { url: string; origin: string }, path: string, query: Readonly<Record<string, string>>): URL {
  const url = new URL(baseUrl + path);
  // The credential never leaves the base's origin, the first request included (`https://api.x.test` + `@evil.test`).
  if (url.origin !== origin) throw new TypeError('url_outside_origin');
  // A path is read after the base, so one without its `/` would run into the base's last segment (`/v1users`).
  if (path !== '' && !path.startsWith('/') && !path.startsWith('?')) throw new TypeError('url_path_relative');
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  // A next link may echo a query credential: `beforeRequest` never sees one.
  for (const name of credentialQuery(entry)) url.searchParams.delete(name);
  if (signsEach(entry) && !signable(url)) throw new ProviderHttpError('request_failed', null);
  return url;
}

/** A signed entry's identify request as its URL is sent, assembled and checked as dispatch does (`callUrl`): refused
 * before a secret is read. */
function checkIdentify(entry: Entry, values: Values): void {
  const call = entry.identify?.request;
  if (!signsEach(entry) || call === undefined) return;
  const [path, { query = {} }] = callRequest(call);
  callUrl(entry, baseOf(entry, values, callBase(entry, call).baseUrl), path, query);
}

/** The check a sign-in step (a connect's start and finish, a token request) runs over its values before it reads the client
 * id or the app's key (a stand-in for each where none is given), a secret or the token: every URL the entry declares
 * (`checkUrls`), the requests it signs, its `http.headers` (the saved ones left out), its credential and a signed entry's
 * identify URL, each as it will be sent. The headers, as sent. */
export function preflight(entry: Entry, values: Values, clientId?: string, appKey?: string): Headers {
  checkUrls(entry, values, clientId);
  checkSigned(entry, values);
  const headers = filledHeaders(entry, values, true, clientId ?? 'client', appKey ?? 'app-key');
  checkCredential(entry, values);
  checkIdentify(entry, values);
  return headers;
}

/** The base a declared call names (`Call.base`), as an app's own base: one of `http.bases`, used as written, so one with a
 * placeholder is refused, and a URL `sendable` refuses (a port past 65535) is `base_host_refused` here, before a
 * credential is read; the client checks every declared URL before it sends (`checkHosts`). */
export function callBase(entry: Entry, { base }: Pick<Call, 'base'>): { baseUrl?: string } {
  if (base === undefined) return {};
  const baseUrl = Object.hasOwn(entry.http.bases ?? {}, base) ? entry.http.bases?.[base] : undefined;
  if (baseUrl === undefined) throw new TypeError(`base_unknown: ${base}`);
  if (placeholders(baseUrl).length > 0) throw new TypeError(`base_templated: ${base}`);
  sendable(entry, baseUrl);
  return { baseUrl };
}

/** The fetch an entry uses when the app passes none: guardedFetch for `http.host: '*'`, else the global one. */
export function defaultFetch(entry: Entry): typeof fetch {
  return entry.http.host === '*' ? guardedFetch : globalThis.fetch;
}

export type HttpOptions = {
  token: (rejected?: string) => Promise<string>; fetch: typeof fetch;
  /** The connection's plain values, for a credential or a base built from them (Aircall's `{apiId}`, Intercom's `{apiHost}`). */
  values?: Values | undefined;
  /** The app's OAuth client id, for an `http.headers` value naming `{clientId}` (Deel's `x-client-id`). */
  clientId?: string | undefined;
  /** The app's own key, for an `http.headers` value naming `{appKey}` (e-conomic's `x-appsecrettoken`). */
  appKey?: string | undefined;
  baseUrl?: string | undefined; headers?: Readonly<Record<string, string>> | undefined; minIntervalMs?: number | undefined;
  /** Each attempt's timeout, over the entry's (`client()` checks it: a whole number from 1 to 2,147,483,647). */
  timeoutMs?: number | undefined;
  /** The fetch a download's redirect to another origin is sent with: the app's own, else the address guard. */
  foreignFetch?: typeof fetch | undefined;
  /** Runs once per call, before anything is sent (an app's metering); what it throws reaches the caller unchanged. */
  beforeRequest?: ((url: URL) => void | Promise<void>) | undefined;
};

/** `beforeSave`: identify's client, which leaves out a header naming a `save` key, since identify makes the value. */
export function createClient(entry: Entry, input: HttpOptions, beforeSave = false): HttpClient {
  // Kept from the first call whose checks pass, filled from that call's values: a wrong value throws before it is sent,
  // never when the client is built, and a refused call keeps nothing. An app's own base is used as given.
  let base: ReturnType<typeof homeOf> | undefined;
  const based = (values: Values) => base ?? baseOf(entry, values, input.baseUrl);
  const sigv4 = signsEach(entry);
  // An entry's answers are read one way: XML, error bodies included, or JSON.
  const xml = entry.http.xml === true;
  const parse = xml ? readXml : parseJson;
  const retry = retryPolicy(entry.http.retry);
  const onlyStated = entry.http.retry?.onlyStated === true;
  const wait = entry.http.retry?.wait;
  const limits = entry.http.rateLimit?.when ?? [];
  const unless = entry.http.retry?.unless ?? [];
  /** An answer `retry.unless` names: reported as it is, never sent again. */
  const stops = (answer: { status: number; headers: Headers; body: unknown }) =>
    unless.some(rule => holds(rule, { ...answer, code: codeOf(entry.errors, answer.body) }));
  const timeoutMs = input.timeoutMs ?? entry.http.timeoutMs ?? 30_000;
  const minIntervalMs = input.minIntervalMs ?? entry.http.minIntervalMs ?? 0;
  let nextSend = 0;
  let cachedToken: Promise<string> | undefined;
  const renewals = new Map<string, Promise<string>>();

  /** A blank token is never sent: it would be an empty credential. */
  const nonBlank = (value: string) => {
    if (value.trim() === '') throw new TypeError('token_missing');
    return value;
  };

  function token(): Promise<string> {
    cachedToken ??= input.token().then(nonBlank).catch((error: unknown) => { cachedToken = undefined; throw error; });
    return cachedToken;
  }

  /** Requests refused with the same token share one renewal. */
  function renew(rejected: string): Promise<string> {
    let renewal = renewals.get(rejected);
    if (!renewal) {
      renewal = input.token(rejected).then(nonBlank).catch((error: unknown) => { renewals.delete(rejected); cachedToken = undefined; throw error; });
      renewals.set(rejected, renewal);
      cachedToken = renewal;
    }
    return renewal;
  }

  async function pace(): Promise<void> {
    const wait = Math.max(0, nextSend - Date.now());
    nextSend = Math.max(nextSend, Date.now()) + minIntervalMs;
    if (wait > 0) await new Promise<void>(resolve => { setTimeout(resolve, wait); });
  }

  /** One hop: the prepared request, the credential put in last (only the token can fail there), or each attempt signed
   * after its pace, as it is sent: a retry carries its own time. */
  async function send(url: URL, { header: credential, sign }: Credential, { method, headers: prepared, body, limit, signal, download }: Prepared,
    fetch = input.fetch): Promise<ProviderResponse> {
    const headers = headerSet(prepared, credential ? [credential] : []);
    const signs = sign === undefined ? [] : [({ request }: { request: Request }) => {
      for (const [name, value] of sign(request.method, new URL(request.url), request.headers)) request.headers.set(name, value);
    }];
    // Every answer is kept here as the transport answered it, and ky is handed a bodiless copy of its status and headers:
    // ky passes every response it gets to its hook as a clone, a tee of its body. An answer's body but a download's 2xx's
    // is read once (`answered`), by whichever of the retry and the answer asks first, within one timeout and its bound,
    // and both read that one result; a download's 2xx is handed over unread. A kept answer is handed to the caller, read
    // or cancelled, on every path: one that arrives once this hop has ended (after its timeout or the caller's abort),
    // and one this hop leaves for an error or another attempt, has its body cancelled, never left open.
    let kept: Response | undefined;
    let reading: Promise<string | null | undefined> | undefined;
    let sent: Parameters<typeof globalThis.fetch> | undefined;
    let ended = false;
    const release = () => {
      void kept?.body?.cancel().catch(() => undefined);
      kept = undefined;
      reading = undefined;
    };
    const answered = (maxBytes = MAX_ANSWER_BYTES) => (reading ??= kept ? bodyText(kept, timeoutMs, maxBytes) : Promise.resolve(''));
    const keeping: typeof globalThis.fetch = async (...args) => {
      // Anything but a Response (an object, an Error an app's wrapper returned) is no answer, as the HTTP dependency reads it.
      const answer = await fetch(...args);
      if (Object.prototype.toString.call(answer) !== '[object Response]') throw ours(new ProviderHttpError('invalid_response', null));
      release();
      kept = answer;
      sent = args;
      // An answer to a HEAD is never read, whatever the app's fetch answered: its body is cancelled at once.
      if (ended || method === 'HEAD') release();
      // ky is always handed a Response the engine made, never the app's object, whose `clone()` or `body` could hand it a
      // stream to tee. A `Response.error()`, whose status 0 no copy can carry, is handed a fresh one; any other answer no
      // copy can be made of (a status or headers no Response holds) is no answer. An answer's getter that throws fails as
      // its fetch would: unavailable.
      const { status, headers } = answer;
      try {
        return new Response(null, { status, headers });
      } catch {
        if (isErrorResponse(answer)) return Response.error();
        throw ours(new ProviderHttpError('invalid_response', null));
      }
    };
    try {
      const response = await ky(url, {
        // Redirects are followed by `follow`, which never sends the credential to another host.
        method, headers, timeout: timeoutMs, fetch: keeping, redirect: 'manual', throwHttpErrors: false,
        ...(signal ? { signal } : {}),
        ...(body !== undefined ? { body } : {}),
        // A status is retried by the hook below; ky retries only a network failure, after the backoff, on the request's
        // own method (`limit` already says whether it is a read). A timeout has spent the time budget: never retried.
        retry: { limit, methods: [method], statusCodes: [], delay: attempt => backoffMs(retry.maxWaitMs, attempt - 1),
          shouldRetry: ({ error }) => isNetworkError(error) && !onlyStated },
        hooks: {
          beforeRequest: [pace, ...signs], beforeRetry: [pace, ...signs],
          afterResponse: [async ({ response, retryCount }) => {
            const { status, headers } = response;
            // A rate limit the entry declares on another status (a 403, a 529) is retried as a 429 is. The body is read
            // only when a rule may hold for the status, or for a body wait past no positive Retry-After.
            const mayLimit = status >= 400 && limits.some(rule => [undefined, 'error', status].includes(rule.status));
            if ((!RETRIED.includes(status) && !mayLimit) || retryCount >= limit) return;
            const now = Date.now();
            // An `unless` condition reads the body only for a path or a provider code, on the statuses it names.
            const mayStop = unless.some(rule => (rule.path !== undefined || rule.detail !== undefined) && [undefined, 'error', status].includes(rule.status));
            const read = mayLimit || mayStop || (wait !== undefined && 'path' in wait && !retryAfterMs(headers, now));
            const text = read ? await retryText(answered()) : '';
            // A body that never arrives is not retried: the answer is classified by its status and headers.
            if (text === null) return;
            const body = parse(text);
            if (stops({ status, headers, body })) return;
            const declared = mayLimit ? declaredLimit(classify(entry, { status, headers, data: body }, now)) : undefined;
            const limited = status === 429 || declared !== undefined;
            if (!limited && !RETRIED.includes(status)) return;
            // The stated wait (Retry-After, else `retry.wait`, a header's on a rate limit alone); none with `onlyStated`
            // is not retried. Never before it or the rule's own wait, the later of the two: past the cap, reported.
            const stated = retryAfterMs(headers, now, declaredWait(wait, { status: limited ? 429 : status, headers, body }, now)) || undefined;
            const own = Math.ceil(declared?.own ?? 0);
            if ((stated === undefined ? onlyStated : stated > retry.maxWaitMs) || own > retry.maxWaitMs) return;
            // Without a stated wait, a rate limit waits the provider's default, no jitter; another status the backoff.
            const fallback = limited ? retry.defaultWaitMs : backoffMs(retry.maxWaitMs, retryCount);
            release();
            return ky.retry({ delay: Math.min(Math.max(stated ?? fallback, own), retry.maxWaitMs) });
          }],
        },
      });
      // A download's 2xx goes over as a fresh Response over the body the transport answered, never read or teed here:
      // ky's own body reads race its timeout, which bounds the wait for the headers alone. It stays kept until that
      // Response exists: one that cannot be built (a body already read or locked) is cancelled by `finally`.
      if (download && kept !== undefined && response.status >= 200 && response.status <= 299) {
        let handed: ProviderResponse;
        try {
          handed = { status: kept.status, headers: kept.headers, data: new Response(kept.body, kept) };
        } catch {
          throw ours(new ProviderHttpError('invalid_response', kept.status));
        }
        // The body, which whoever reads it holds, keeps what carries an abort to its transport: the request the transport
        // was handed (the platform's fetch follows a Request's signal only while that Request lives, and the HTTP
        // dependency drops its own once the call returns) and the caller's signal.
        if (kept.body !== null) keeps.set(kept.body, [sent, signal]);
        kept = undefined;
        return handed;
      }
      // An error is read as a 2xx is, never by its label (the HTTP dependency picks a decoder by `content-type`): UTF-8,
      // within the error's bound and the same time, and the retry's read is this one.
      if (response.status < 200 || response.status > 299) {
        const text = await retryText(answered());
        if (signal?.aborted) throw new ProviderHttpError('unavailable', null);
        return { status: response.status, headers: response.headers, data: text === null ? undefined : parse(text) };
      }
      // A 2xx past its bound is no answer; one that fails or does not arrive in time is unavailable, as any is.
      const text = await answered(xml ? MAX_ANSWER_BYTES : MAX_JSON_BYTES).catch(() => null);
      if (text === null || signal?.aborted) throw new ProviderHttpError('unavailable', null);
      if (text === undefined) throw ours(new ProviderHttpError('invalid_response', response.status));
      const answer = { status: response.status, headers: response.headers, data: parse(text) };
      if (text.trim() === '') emptyAnswers.add(answer);
      return answer;
    } catch (error) {
      if (!signal?.aborted && error instanceof HTTPError) {
        // An error is never thrown (`throwHttpErrors`): one here is an app's fetch's. On an XML entry its data, parsed or
        // text, is no body the engine read: classified by its status and headers alone, as a HEAD's error always is.
        return { status: error.response.status, headers: error.response.headers,
          data: xml || method === 'HEAD' ? undefined : typeof error.data === 'string' ? parse(error.data) : error.data };
      }
      // Only what the engine made passes, and the guard's refusal: anything else an app's fetch throws (an adapter's error
      // can hold the request's headers) is unavailable, as a network failure, a timeout and the caller's abort are.
      if (signal?.aborted || !(made.has(error as object) || refused(error))) throw new ProviderHttpError('unavailable', null);
      throw error;
    } finally {
      ended = true;
      release();
    }
  }

  async function follow(start: URL, bearer: string, credential: Credential, prepared: Prepared): Promise<ProviderResponse> {
    const { header, query = [], sign, signed = [] } = credential;
    // A signed request's forms, known once it has left with every attempt home signed: each signature header's forms, the
    // access key id, and a session token it carries.
    const signedForms = () => (sign === undefined ? [] : [...signed.flatMap(signatureForms), prepared.headers.get('x-amz-security-token') ?? '']);
    // A code echoing a value the credential rendered (each form `sentForms` reads, the signed ones among them, each value a
    // template took or signature made) is no detail. Read once answered, as each attempt adds its signature.
    const app = keyForms(prepared.appKey);
    const rendered = () => [...sentForms(bearer, credential, signedForms()), ...credential.taken ?? [], ...app];
    // The forms as sent, read back after `Headers` and the URL serializer took them (a header value trimmed, a query
    // value encoded): the token, the header's whole value and its part after the scheme word, each query value as the
    // URL holds it and as a host decodes it. They are normalised only at the call's first hop away, once: a call that
    // stays home never pays for it. Each form is matched as given, trimmed and normalised, whichever of them is not empty.
    const home = new URL(start);
    for (const [name, value] of query) home.searchParams.set(name, value);
    const headed = header === undefined ? undefined : headerSet([header]).get(header[0]) ?? '';
    const pairs = home.search.slice(1).split('&');
    const asSent = [bearer, ...headed === undefined ? [] : [headed, headed.slice(headed.indexOf(' ') + 1)],
      ...query.flatMap(([name]) => [home.searchParams.get(name) ?? '', ...pairs.filter(pair => new URLSearchParams(pair).has(name)).map(pair => pair.slice(pair.indexOf('=') + 1))]),
      ...app];
    let forms: (readonly [raws: string[], readings: Buffer[]])[] | undefined;
    // A download's hop that has left the origin, and every hop after it, even one that comes back: a bodiless GET with
    // no header at all, sent once by the app's own fetch, else through the address guard.
    const away = { ...prepared, method: 'GET' as const, headers: new Headers(), body: undefined, limit: 0, download: true };
    // What another host answers or fails with is the hop's own, never the provider's. The caller's abort is decided
    // first, by the caller's signal, however the hop ended: the HTTP dependency rejects with the abort's own reason, and
    // reads one of its own type (an `HTTPError`) as an answer, whose data is then the caller's. It is `unavailable` as any
    // call's abort, nothing of the hop's outcome read, and only a body the engine handed over on this hop is cancelled:
    // the transport's own answer, known as one by `keeps`. Otherwise what its fetch returns is an answer, its status
    // kept, and a 2xx is handed over unclassified; what it rejects with, of any type (an `HTTPError` around a 404
    // included), is marked as a rejection before the HTTP dependency can read it, and is `redirect_host_answered` with no
    // status, unless it is the address guard's refusal, known by being one the guard made, without reading or running
    // anything of the rejection's own (its type, a getter, a prototype).
    const foreign = async (sent: URL): Promise<ProviderResponse> => {
      const transport = input.foreignFetch ?? guardedFetch;
      let answered: Response | undefined;
      const hop = await send(sent, {}, away, rejecting(async (...args) => (answered = await transport(...args)))).then(answer => ({ answer }), (error: unknown) => ({ error }));
      if (prepared.signal?.aborted === true) {
        const body = answered?.body;
        if (body && keeps.has(body)) void body.cancel().catch(() => undefined);
        throw new ProviderHttpError('unavailable', null);
      }
      if ('answer' in hop) return hop.answer;
      // What its fetch resolved with that is no answer is the engine's own error, as on every call (no rejection is one).
      if (hop.error instanceof ProviderHttpError && hop.error.code === 'invalid_response' && hop.error.status === null) throw hop.error;
      const reason = rejections.get(hop.error as object);
      if (refused(reason)) throw reason;
      throw new ProviderHttpError('request_failed', null, 'redirect_host_answered');
    };
    /** The link a linked download's 2xx names, the answer classified first, as written and as parsed alone: http or https, else `link_missing`. */
    const linkIn = (response: ProviderResponse, at: Path | true) => {
      const text = at === true ? responseJson(entry, response) : readPath(responseJson(entry, response), at);
      const url = typeof text === 'string' ? parsedUrl(text) : null;
      if (typeof text !== 'string' || url === null || !/^https?:$/u.test(url.protocol)) throw new ProviderHttpError('invalid_response', response.status, 'link_missing');
      return { text, url };
    };
    let url = start;
    let left = false;
    for (let hop = 0; ; hop++) {
      // Set on each hop's copy, replacing the caller's or a Location's value; `start` never holds it. Away, a name of the
      // credential's that a Location echoes is dropped, the rest of its query kept as written (a signed URL's bytes).
      const sent = new URL(url);
      if (!left) for (const [name, value] of query) sent.searchParams.set(name, value);
      else if (query.length > 0) sent.search = sent.search.slice(1).split('&').filter(pair => !query.some(([name]) => new URLSearchParams(pair).has(name))).join('&');
      const response: ProviderResponse = await (left ? foreign(sent) : send(sent, credential, prepared));
      // A linked download's 2xx at home names its link, which is then followed as a GET's 302 away from the origin is, even
      // to the origin's own address.
      const link: { text: string; url: URL } | undefined = !left && response.status >= 200 && response.status <= 299 && prepared.link !== undefined ? linkIn(sentWith(response, rendered()), prepared.link) : undefined;
      const location = () => link?.url ?? response.headers.get('location');
      const next: URL | null = hop < MAX_REDIRECTS ? redirectTarget(url, left || link !== undefined ? 'GET' : prepared.method,
        link === undefined ? response.status : 302, location, left || link !== undefined || prepared.download) : null;
      if (next === null) {
        if (link !== undefined) throw new ProviderHttpError('request_failed', null, 'redirect_refused'); // past the hops
        // No refused credential, missing file or rate limit of the other host's is the provider's.
        if (left && (response.status < 200 || response.status > 299)) throw new ProviderHttpError('request_failed', response.status, 'redirect_host_answered');
        if (left) foreignAnswers.add(response);
        return sentWith(response, rendered());
      }
      left ||= link !== undefined || next.origin !== start.origin;
      // A signed hop home goes in the form it is signed in, never to a pre-signed URL or a path holding an encoded slash
      // (refused); a hop away is never signed.
      if (sign !== undefined && !left && slashed(next)) throw new ProviderHttpError('request_failed', null, 'redirect_refused');
      if (sign !== undefined && !left && !signable(next)) return sentWith(response, rendered());
      // A Location away that holds the credential in any form it was sent, anywhere: raw against raw and its decodings, and
      // normalised against normalised, byte for byte (encoded again, decoded, in any case, in any byte form): no hop strips it.
      if (left) {
        forms ??= [...asSent, ...signedForms()].map(form => [[form, form.trim()].filter(raw => raw !== ''), normal(form).filter(bytes => bytes.length > 0)] as const);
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

  /** The app's values and headers, each read once: every declared URL well formed, the hosts one, before a base is used. */
  const appSide = () => ({ values: readValues(entry, input.values), appHeaders: Object.entries(input.headers ?? {}) });

  const request = async (path: string, call: CallOptions = {}, { values, appHeaders } = appSide(), named?: string, download = false, link?: Path | true): Promise<ProviderResponse> => {
    // The call read once, here, and the app's values and headers once a call (a walk's once): what is checked below is
    // what every hop, retry and renewal sends, and nothing of the caller's is read once the token is.
    const { method = 'GET', query = {}, headers: own = {}, idempotent, signal, json, form, parts, file } = call;
    // A named base is a fixed URL of the entry: its origin is the call's, and no app's own base moves it.
    const home = named === undefined ? based(values) : homeOf(entry, named);
    // A call with no path (GraphQL) goes to the base as written, its one trailing `/` kept (Saleor's `/graphql/`).
    const url = callUrl(entry, home, path === '' && home.slash ? '/' : path, query);
    // A call holds one body: an untyped caller's second would go out under the other's type.
    if ([json, form, parts, file].filter(body => body !== undefined).length > 1) throw new ProviderHttpError('request_failed', null);
    // The body as the bytes sent; the entry's headers, the app's, the call's, then the body's type (JSON's unless one is set).
    const boundary = parts === undefined ? undefined : `0-integrations-${randomUUID()}`;
    const body = form !== undefined ? new URLSearchParams(form).toString() : boundary !== undefined ? multipartBody(parts ?? [], boundary)
      : file ?? (json === undefined ? undefined : JSON.stringify(json));
    // A GET or a HEAD holds none: the transport would refuse it only once the token is read. A signed request never
    // carries a file (a raw or a multipart body): its payload hash would read the file before it is sent.
    if ((body !== undefined && bodiless(method)) || (sigv4 && body instanceof Blob)) throw new ProviderHttpError('request_failed', null);
    checkCredential(entry, values); // its templates and its header
    filledHeaders(entry, values, beforeSave, 'client', 'app-key'); // every other value first, before the client id and the app's key are read
    const { clientId, appKey } = input;
    const headers = headerSet(filledHeaders(entry, values, beforeSave, clientId, appKey), appHeaders, Object.entries(own));
    if (form !== undefined) headers.set('content-type', 'application/x-www-form-urlencoded;charset=UTF-8');
    else if (boundary !== undefined) headers.set('content-type', `multipart/form-data; boundary=${boundary}`);
    else if (file !== undefined) headers.set('content-type', file.type || 'application/octet-stream');
    else if (json !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
    // An app's or a call's framing never goes out: beside the transport's own it would frame one request two ways. A
    // file's body says its length, which a fetch that sees only a Request's stream cannot read (`guardedFetch`).
    headers.delete('content-length');
    headers.delete('transfer-encoding');
    if (body instanceof Blob) headers.set('content-length', String(body.size));
    if (sigv4) {
      headers.delete('host'); // the signature covers the URL's host: an app's own fetch could send another
      headers.set('x-amz-content-sha256', sha256(typeof body === 'string' ? body : '')); // the text sent, hashed once for every attempt
    }
    if (named === undefined) base ??= home; // every check passed
    // A GET or a HEAD is a read unless the caller says otherwise (an operation declared a write). A file's bytes (a raw
    // or a multipart body) are a write whatever the caller says: never retried, and never held in memory (a renewal or a
    // same-origin 307 or 308 sends the same bytes again).
    const read = (idempotent ?? bodiless(method)) && !signal && !(body instanceof Blob);
    const prepared = { method, headers, body, limit: read ? retry.limit : 0, signal, download: download && link === undefined, appKey, link };
    await input.beforeRequest?.(new URL(url));
    const sendAs = (bearer: string) => follow(url, bearer, credentialOf(entry, bearer, values), prepared);
    const bearer = await token();
    const response = await sendAs(bearer);
    // A 401 a rate-limit rule marks is a limit, not a refused token: never renewed and sent before its stated time. One
    // `retry.unless` names is reported as it is: neither renewed nor sent again.
    if (response.status !== 401 || declaredLimit(classify(entry, response))
      || stops({ status: 401, headers: response.headers, body: response.data })) return response;
    const renewed = await renew(bearer);
    return renewed === bearer ? response : sendAs(renewed);
  };

  const answer = async (path: string, options?: RequestOptions, app?: ReturnType<typeof appSide>, named?: string) => {
    const response = await request(path, options, app, named);
    return { data: responseJson(entry, response), headers: response.headers };
  };
  const hidden = credentialQuery(entry);
  const view = (app?: ReturnType<typeof appSide>, named?: string): HttpClient => ({
    get baseUrl() { return (named === undefined ? based((app ?? appSide()).values) : homeOf(entry, named)).url; },
    credentialQuery: hidden,
    get route() { const { values } = app ?? appSide(); const home = named === undefined ? based(values) : homeOf(entry, named); return { headers: Object.fromEntries(filledHeaders(entry, values, beforeSave, 'client', 'app-key')), url: callUrl(entry, home, home.slash ? '/' : '', {}).href }; },
    request: (path, options) => request(path, options, app, named),
    download: (path, options, link) => request(path, options, app, named, true, link),
    answer: (path, options) => answer(path, options, app, named),
    async json(path, options) { return (await answer(path, options, app, named)).data; },
    once: () => view(appSide(), named),
    at: url => view(app, url),
  });
  return view();
}
