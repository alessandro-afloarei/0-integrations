import { randomUUID } from 'node:crypto';
import type { ReadableStreamDefaultReader } from 'node:stream/web';
import ky, { HTTPError, isNetworkError, isTimeoutError } from 'ky';
import type { Call, Entry, Method, Values } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { blockedHost, guardedFetch, refusal } from './guard.js';
import { backoffMs, classify, codeOf, declaredLimit, declaredWait, emptyAnswers, foreignAnswers, responseJson, retryPolicy, sentWith } from './http-response.js';
import { retryAfterMs } from './retry-after.js';
import { declaredUrls, fill, holds, hostPart, namedHosts, optionalIn, parseJson, placeholders, plainFields, plainValue, readValues } from './rules.js';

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
  /** `request` for a file's bytes: a 2xx answers the platform `Response` as its `data`, its body unread. */
  download(path: string, options?: CallOptions): Promise<ProviderResponse>;
  /** This client with the app's values and headers read now, once, for every call it makes: a walk's pages. */
  once(): HttpClient;
  /** This client on a fixed URL in place of the base, whatever base the app gave: an operation's named base. */
  at(url: string): HttpClient;
};

/** The body of an answer the retry reads, or null when it does not arrive within `timeoutMs`. */
async function retryBody(response: Response, timeoutMs: number): Promise<string | null> {
  const reader = response.body?.getReader() as ReadableStreamDefaultReader<Uint8Array> | undefined;
  if (!reader) return '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>(resolve => {
    timer = setTimeout(() => { resolve(null); }, timeoutMs);
  });
  const body = (async () => {
    const chunks: Uint8Array[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks).toString('utf8');
      chunks.push(value);
    }
  })().catch(() => ''); // a body that fails as it is read states no wait, and its error is the provider's, never ours
  try {
    return await Promise.race([body, timeout]);
  } finally {
    clearTimeout(timer);
    // A cloned stream can wait for its sibling to cancel, so disposal must not block the timeout.
    void reader.cancel().catch(() => undefined);
  }
}

/** Bytes with each `%XX` the byte XX; an escape that is no `%` and two hex digits (`%zz`, a lone `%`) kept as its bytes. */
function unescaped(bytes: Buffer): Buffer {
  const out: number[] = [];
  for (let at = 0; at < bytes.length; at++) {
    const hex = bytes.subarray(at + 1, at + 3).toString('latin1');
    if (bytes[at] === 0x25 && /^[0-9a-f]{2}$/iu.test(hex)) {
      out.push(Number.parseInt(hex, 16));
      at += 2;
    } else out.push(bytes[at] ?? 0);
  }
  return Buffer.from(out);
}
const asciiSpace = (byte: number | undefined) => byte === 0x20 || (byte !== undefined && byte >= 0x09 && byte <= 0x0d);
const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
/** The UTF-8 sequence's text at a lead byte, or undefined where the bytes there are no well-formed sequence. */
function sequenceAt(bytes: Buffer, at: number): [text: string, length: number] | undefined {
  const lead = bytes[at] ?? 0;
  const length = lead < 0x80 ? 1 : lead >= 0xc2 && lead <= 0xdf ? 2 : lead >= 0xe0 && lead <= 0xef ? 3 : lead >= 0xf0 && lead <= 0xf4 ? 4 : 0;
  try {
    return length === 0 ? undefined : [UTF8.decode(bytes.subarray(at, at + length)), length];
  } catch {
    return undefined; // a short, overlong or surrogate sequence
  }
}
/** Bytes in one case, sequence by sequence: each well-formed UTF-8 sequence its text's lower case (`É` is `é`, `A` is
 * `a`), each other byte kept as it is, so no byte elsewhere turns the folding off. */
function lowered(bytes: Buffer): Buffer {
  const out: Buffer[] = [];
  for (let at = 0; at < bytes.length;) {
    const sequence = sequenceAt(bytes, at);
    out.push(sequence === undefined ? bytes.subarray(at, at + 1) : Buffer.from(sequence[0].toLowerCase(), 'utf8'));
    at += sequence?.[1] ?? 1;
  }
  return Buffer.concat(out);
}
/** Bytes in one case, one byte a character as Latin-1 reads them: `A`–`Z` and 0xC0–0xDE but 0xD7 (`×`) their lower-case
 * partners (`É` 0xC9 is `é` 0xE9). 0xDF (`ß`) and 0xFF (`ÿ`) are lower-case letters whose capitals no one byte holds
 * (`SS`, U+0178), kept as they are; a U+0178 can only come in UTF-8, where `lowered` makes it `ÿ`. */
const latinLowered = (bytes: Buffer) => Buffer.from(bytes.map(byte => ((byte >= 0x41 && byte <= 0x5a) || (byte >= 0xc0 && byte <= 0xde && byte !== 0xd7) ? byte + 0x20 : byte)));
/** The one normalisation a foreign `Location` and the credential's forms are compared in, as BYTES, never as text: each
 * byte sequence a string stands for (its UTF-8, as a URL encodes it, and, when every code unit is one byte, those bytes,
 * as a header carries it), percent-decoded byte by byte until stable (four passes at most: `%252F` is `/`), in one case,
 * each `+` a space (as a query is read), without surrounding ASCII whitespace or a base64 padding. Case is folded because
 * some providers compare a hex or base32 credential without regard to case, so an echo with its case changed is still
 * that credential; each reading in each encoding its bytes may be in: the UTF-8 one by Unicode case (`lowered`), the
 * one-byte one by Latin-1 case (`latinLowered`) and by Unicode case too, since the bytes a header carried may be a
 * provider's UTF-8 (`CLÃ\x89` is `CLÉ`). */
const normal = (text: string): Buffer[] => [[Buffer.from(text, 'utf8'), lowered] as const,
  ...(/^[\0-\xff]*$/u.test(text) ? [lowered, latinLowered].map(fold => [Buffer.from(text, 'latin1'), fold] as const) : [])].map(([bytes, fold]) => {
  let out: Buffer = bytes;
  for (let pass = 0, next = unescaped(out); pass < 4 && !next.equals(out); pass++, next = unescaped(out)) out = next;
  const folded = Buffer.from(fold(out).map(byte => (byte === 0x2b ? 0x20 : byte)));
  let [start, end] = [0, folded.length];
  while (start < end && asciiSpace(folded[start])) start++;
  while (end > start && asciiSpace(folded[end - 1])) end--;
  while (end > start && folded[end - 1] === 0x3d) end--;
  return folded.subarray(start, end);
});

/** A rejection of a foreign hop's fetch, whatever it was: never an answer the HTTP dependency could read one as. */
class Rejected extends Error {
  constructor(readonly reason: unknown) { super('rejected'); }
}
const rejecting = (fetch: typeof globalThis.fetch): typeof globalThis.fetch => async (...args) => {
  try {
    return await fetch(...args);
  } catch (reason) {
    throw new Rejected(reason);
  }
};

const MAX_REDIRECTS = 5;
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
function redirectTarget(url: URL, method: string, response: ProviderResponse, download: boolean): URL | null {
  const { status } = response;
  const keepsRequest = status === 307 || status === 308 || (method === 'GET' && (status === 301 || status === 302 || status === 303));
  const location = response.headers.get('location');
  const next = location !== null && URL.canParse(location, url.href) ? new URL(location, url) : null;
  if (next === null || ![301, 302, 303, 307, 308].includes(status)) return null;
  const userinfo = next.username !== '' || next.password !== '';
  if (next.origin === url.origin && !userinfo) return keepsRequest ? next : null;
  if (!download) return null;
  if (next.protocol !== 'https:' || userinfo || (status >= 307 && method !== 'GET')) throw new ProviderHttpError('request_failed', null, 'redirect_refused');
  if (blockedHost(next.hostname)) throw refusal();
  return next;
}

/** What a request's credential adds: a header, or query parameters set on every hop; `taken`, each value its templates
 * took, which a provider code may echo. */
type Credential = { header?: [name: string, value: string]; query?: [name: string, value: string][]; taken?: string[] };
/** Every form in which a request's credential travels, read from what it sends: the token, the credential header's whole
 * value and its part after the scheme word (a Basic pair's base64), each query value; each without a base64 padding, which
 * a reader adds back. A form that changes how the credential is sent is in here by construction. */
const sentForms = (token: string, { header, query = [] }: Credential) =>
  [token, ...header ? [header[1], header[1].slice(header[1].indexOf(' ') + 1)] : [], ...query.map(([, value]) => value)]
    .map(form => form.replace(/=+$/u, '')).filter(form => form.trim() !== '');
/** A call as every hop, retry and renewal sends it: its body's bytes and every header but the credential; `download`
 * hands a 2xx over unread. */
type Prepared = { method: Method; headers: Headers; body: string | Blob | undefined; limit: number; signal: AbortSignal | undefined; download: boolean };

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

/** Bearer by default, a header's bare token or its `value` filled, Basic from a template, or the query's parameters from
 * templates. A plain value its header cannot carry is `header_value_invalid`. */
export function credentialOf(entry: Entry, token: string, values: Values): Credential {
  const [auth] = entry.auth;
  const send = 'send' in auth ? auth.send : undefined;
  if (send === undefined) return { header: ['authorization', `Bearer ${token}`] };
  const secret = entry.fields?.find(field => field.secret === true)?.name;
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
  const { header } = credentialOf(entry, 'token', values);
  if (header !== undefined && !carried(header[1], header[0])) throw new TypeError(`header_value_invalid: ${entry.id} ${header[0]}`);
}

/** A value a base's placeholder takes: a host name's ASCII labels. Never a port (`http.host` checks the name alone), a
 * `/`, `@`, `#`, space or empty label; no `i` flag, which would let the Kelvin sign and the long s pass as `k` and `s`. */
const BASE_VALUE = /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*$/u;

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
    const given = plainValue(values, name);
    // A named host may be an https origin (Pipedrive's `api_domain`): its host, checked as a typed one, is the rest.
    const value = Object.hasOwn(namedHosts(entry), name) && typeof given === 'string' ? /^https:\/\/([^/]*)\/?$/u.exec(given)?.[1] ?? given : given;
    if (value !== undefined && !BASE_VALUE.test(String(value))) throw invalid(name);
    // A named host is never a host a field chooses (Zoho's accounts hosts): the access token never goes to a sign-in host.
    if (value !== undefined && Object.hasOwn(namedHosts(entry), name) && entry.fields?.some(field => field.choices?.some(choice => choice.toLowerCase() === String(value).toLowerCase()))) throw new TypeError(`base_host_refused: ${entry.id}`);
    // The URL parser lowercases a name before `http.host` reads it: only the choices refuse `API.EU.INTERCOM.IO`.
    const choices = entry.fields?.find(field => field.name === name)?.choices;
    if (value !== undefined && Array.isArray(choices) && (typeof value !== 'string' || !choices.includes(value))) throw new TypeError(`base_host_refused: ${entry.id}`);
    return value;
  }, entry.id) + fill(tail, name => {
    const value = plainValue(values, name);
    if (value === undefined) return value;
    // A lone surrogate is no well-formed Unicode: `encodeURIComponent` would throw a raw URIError.
    if (value === '.' || value === '..' || !String(value).isWellFormed()) throw invalid(name);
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

/** The entry's `http.headers` as the set sent, each filled from the plain fields and the `save` keys, never a secret or the token, and
 * on an OAuth 2 sign-in `{clientId}` from the app's client id (a blank one is missing); one naming a `save` key left out `beforeSave` (identify's
 * request and a token request, which come before the value), its plain values still checked, one naming
 * `{clientId}` on a sign-in with neither left out whole, and one that is exactly an optional field's placeholder left out
 * whole while the field is blank. A value holding anything but printable ASCII, space and tab
 * would end or split the header: refused before it is sent, a character the template itself holds included. */
export function filledHeaders(entry: Entry, values: Values, beforeSave = false, clientId?: string): Headers {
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
      const given = oauth && name === 'clientId' ? plainValue({ clientId }, name) : named.includes(name) ? plainValue(values, name) : undefined;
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
  if (auth.kind === 'token') filled(auth.request, (entry.fields ?? []).filter(field => field.secret).map(field => field.name));
  if (entry.revoke !== undefined && 'client' in entry.revoke) filled(entry.revoke.client, ['token', 'clientId', 'clientSecret']);
}

/** The check a sign-in step (a connect's start and finish, a token request) runs over its values before it reads the client
 * id (a stand-in where none is given), a secret or the token: every URL the entry declares (`checkUrls`), the requests it
 * signs, its `http.headers` (the saved ones left out) and its credential, each as it will be sent. The headers, as sent. */
export function preflight(entry: Entry, values: Values, clientId?: string): Headers {
  checkUrls(entry, values, clientId);
  checkSigned(entry, values);
  const headers = filledHeaders(entry, values, true, clientId ?? 'client');
  checkCredential(entry, values);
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
  baseUrl?: string | undefined; headers?: Readonly<Record<string, string>> | undefined; minIntervalMs?: number | undefined;
  /** The fetch a download's redirect to another origin is sent with: the app's own, else the address guard. */
  foreignFetch?: typeof fetch | undefined;
  /** Runs once per call, before anything is sent (an app's metering); what it throws reaches the caller unchanged. */
  beforeRequest?: ((url: URL) => void | Promise<void>) | undefined;
};

/** `beforeSave`: identify's client, which leaves out a header naming a `save` key, since identify makes the value. */
export function createClient(entry: Entry, input: HttpOptions, beforeSave = false): HttpClient {
  // Kept from the first call whose checks pass, filled from that call's values: a wrong value throws before it is sent,
  // never when the client is built, and a refused call keeps nothing. An app's own base is used as given. Read without a
  // trailing slash, so a path after it never makes `//` (`https://x/v1/` + `/a`).
  let base: { url: string; origin: string } | undefined;
  const based = (values: Values) => {
    if (base) return base;
    const url = (input.baseUrl ?? filledBase(entry, values)).replace(/\/+$/u, '');
    // An app's own base passes the same check as the entry's; on a typed host it may move the path, never the origin.
    const origin = sendable(entry, url).origin;
    const authority = hostPart(entry.http.baseUrl) ?? ''; // well formed: `checkHosts` ran
    if (input.baseUrl !== undefined && placeholders(authority).length > 0
      && origin !== new URL(filledBase(entry, values, authority)).origin) throw new TypeError(`base_host_refused: ${entry.id}`);
    return { url, origin };
  };
  const [auth] = entry.auth;
  const queried = 'send' in auth && 'query' in auth.send ? Object.keys(auth.send.query) : [];
  const retry = retryPolicy(entry.http.retry);
  const onlyStated = entry.http.retry?.onlyStated === true;
  const wait = entry.http.retry?.wait;
  const limits = entry.http.rateLimit?.when ?? [];
  const unless = entry.http.retry?.unless ?? [];
  /** An answer `retry.unless` names: reported as it is, never sent again. */
  const stops = (answer: { status: number; headers: Headers; body: unknown }) =>
    unless.some(rule => holds(rule, { ...answer, code: codeOf(entry.errors, answer.body) }));
  const timeoutMs = entry.http.timeoutMs ?? 30_000;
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

  /** One hop: the prepared request, the credential put in last (only the token can fail there). */
  async function send(url: URL, credential: [string, string] | undefined, { method, headers: prepared, body, limit, signal, download }: Prepared,
    fetch = input.fetch): Promise<ProviderResponse> {
    const headers = headerSet(prepared, credential ? [credential] : []);
    // A download's 2xx is kept here as the transport answered it, and ky is handed a bodiless copy of its status and
    // headers: ky passes every response it gets to its hook as a clone, a tee of its body. Any other answer goes to ky
    // as it is, so the hook below decides its retry. A 2xx kept is handed to the caller or cancelled, on every path: one
    // that arrives once this hop has ended (after its timeout or the caller's abort), and one this hop leaves for an
    // error or another attempt, has its body cancelled, never left open.
    let kept: Response | undefined;
    let ended = false;
    const release = () => {
      void kept?.body?.cancel().catch(() => undefined);
      kept = undefined;
    };
    const keeping: typeof globalThis.fetch = async (...args) => {
      const answer = await fetch(...args);
      if (answer.status < 200 || answer.status > 299) return answer;
      release();
      kept = answer;
      if (ended) release();
      return new Response(null, { status: answer.status, headers: answer.headers });
    };
    try {
      const pending = ky(url, {
        // Redirects are followed by `follow`, which never sends the credential to another host.
        method, headers, timeout: timeoutMs, fetch: download ? keeping : fetch, redirect: 'manual',
        ...(signal ? { signal } : {}),
        ...(body !== undefined ? { body } : {}),
        // A status is retried by the hook below; ky retries only a network failure, after the backoff, on the request's
        // own method (`limit` already says whether it is a read). A timeout has spent the time budget: never retried.
        retry: { limit, methods: [method], statusCodes: [], delay: attempt => backoffMs(retry.maxWaitMs, attempt - 1),
          shouldRetry: ({ error }) => isNetworkError(error) && !onlyStated },
        hooks: {
          beforeRequest: [pace], beforeRetry: [pace],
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
            const text = read ? await retryBody(response, timeoutMs) : '';
            // A body that never arrives is not retried: the answer is classified by its status and headers.
            if (text === null) return;
            const body = parseJson(text);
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
            return ky.retry({ delay: Math.min(Math.max(stated ?? fallback, own), retry.maxWaitMs) });
          }],
        },
      });
      const response = await pending;
      // Only a 2xx gets here. A download's goes over as a fresh Response over the body the transport answered, never read
      // or teed here: ky's own body reads race its timeout, which bounds the wait for the headers alone. It stays kept
      // until that Response exists: one that cannot be built (a body already read or locked) is cancelled by `finally`.
      if (download && kept !== undefined) {
        let handed: ProviderResponse;
        try {
          handed = { status: kept.status, headers: kept.headers, data: new Response(kept.body, kept) };
        } catch {
          throw new ProviderHttpError('invalid_response', kept.status);
        }
        kept = undefined;
        return handed;
      }
      const text = await pending.text();
      const answer = { status: response.status, headers: response.headers, data: parseJson(text) };
      if (text.trim() === '') emptyAnswers.add(answer);
      return answer;
    } catch (error) {
      if (error instanceof HTTPError) {
        return { status: error.response.status, headers: error.response.headers,
          data: typeof error.data === 'string' ? parseJson(error.data) : error.data };
      }
      if (isNetworkError(error) || isTimeoutError(error) || signal?.aborted) throw new ProviderHttpError('unavailable', null);
      throw error;
    } finally {
      ended = true;
      release();
    }
  }

  async function follow(start: URL, bearer: string, credential: Credential, prepared: Prepared): Promise<ProviderResponse> {
    // A code echoing a value the credential rendered (each form `sentForms` reads, each value a template took) is no detail.
    const rendered = [...sentForms(bearer, credential), ...credential.taken ?? []];
    const { header, query = [] } = credential;
    // The forms as sent, read back after `Headers` and the URL serializer took them (a header value trimmed, a query
    // value encoded): the token, the header's whole value and its part after the scheme word, each query value as the
    // URL holds it and as a host decodes it. A form that is empty once normalised is no form.
    const home = new URL(start);
    for (const [name, value] of query) home.searchParams.set(name, value);
    const headed = header === undefined ? undefined : headerSet([header]).get(header[0]) ?? '';
    const pairs = home.search.slice(1).split('&');
    const forms = [bearer, ...headed === undefined ? [] : [headed, headed.slice(headed.indexOf(' ') + 1)],
      ...query.flatMap(([name]) => [home.searchParams.get(name) ?? '', ...pairs.filter(pair => new URLSearchParams(pair).has(name)).map(pair => pair.slice(pair.indexOf('=') + 1))])]
      .map(form => [form, normal(form).filter(bytes => bytes.length > 0)] as const).filter(([, folded]) => folded.length > 0);
    // A download's hop that has left the origin, and every hop after it, even one that comes back: a bodiless GET with
    // no header at all, sent once by the app's own fetch, else through the address guard.
    const away = { ...prepared, method: 'GET' as const, headers: new Headers(), body: undefined, limit: 0 };
    let url = start;
    let left = false;
    for (let hop = 0; ; hop++) {
      // Set on each hop's copy, replacing the caller's or a Location's value; `start` never holds it. Away, a name of the
      // credential's that a Location echoes is dropped, the rest of its query kept as written (a signed URL's bytes).
      const sent = new URL(url);
      if (!left) for (const [name, value] of query) sent.searchParams.set(name, value);
      else if (query.length > 0) sent.search = sent.search.slice(1).split('&').filter(pair => !query.some(([name]) => new URLSearchParams(pair).has(name))).join('&');
      // What another host answers or fails with is the hop's own, never the provider's: what its fetch returns is an
      // answer, its status kept, and a 2xx is handed over unclassified; what it rejects with, of any type (an `HTTPError`
      // around a 404 included), is marked as a rejection before the HTTP dependency can read it, and is
      // `redirect_host_answered` with no status. Only two stay as they are, each known by what it is, never by a
      // message: the address guard's refusal, and the caller's abort.
      const response: ProviderResponse = await (left ? send(sent, undefined, away, rejecting(input.foreignFetch ?? guardedFetch)).catch((error: unknown) => {
        const reason = error instanceof Rejected ? error.reason : error;
        if (prepared.signal?.aborted === true || (reason instanceof ProviderHttpError && reason.detail === 'address_blocked')) throw reason;
        throw new ProviderHttpError('request_failed', null, 'redirect_host_answered');
      }) : send(sent, header, prepared));
      const next: URL | null = hop < MAX_REDIRECTS ? redirectTarget(url, left ? 'GET' : prepared.method, response, prepared.download) : null;
      if (next === null) {
        // No refused credential, missing file or rate limit of the other host's is the provider's.
        if (left && (response.status < 200 || response.status > 299)) throw new ProviderHttpError('request_failed', response.status, 'redirect_host_answered');
        if (left) foreignAnswers.add(response);
        return sentWith(response, rendered);
      }
      left ||= next.origin !== start.origin;
      // A Location away that holds the credential in any form it was sent, anywhere: raw against raw, and normalised
      // against normalised, byte for byte (encoded again, decoded, in any case, in any byte form): no hop can strip it.
      const texts = [next.href, response.headers.get('location') ?? ''];
      const folded = texts.flatMap(normal);
      if (left && forms.some(([raw, readings]) => texts.some(text => text.includes(raw)) || folded.some(bytes => readings.some(form => bytes.includes(form))))) {
        throw new ProviderHttpError('request_failed', null, 'redirect_refused');
      }
      url = next;
    }
  }

  /** The app's values and headers, each read once: every declared URL well formed, the hosts one, before a base is used. */
  const appSide = () => ({ values: readValues(entry, input.values), appHeaders: Object.entries(input.headers ?? {}) });

  const request = async (path: string, call: CallOptions = {}, { values, appHeaders } = appSide(), named?: string, download = false): Promise<ProviderResponse> => {
    // The call read once, here, and the app's values and headers once a call (a walk's once): what is checked below is
    // what every hop, retry and renewal sends, and nothing of the caller's is read once the token is.
    const { method = 'GET', query = {}, headers: own = {}, idempotent, signal, json, form, parts, file } = call;
    // A named base is a fixed URL of the entry: its origin is the call's, and no app's own base moves it.
    const { url: baseUrl, origin } = named === undefined ? based(values) : { url: named, origin: sendable(entry, named).origin };
    const url = new URL(baseUrl + path);
    // The credential never leaves the base's origin, the first request included (`https://api.x.test` + `@evil.test`).
    if (url.origin !== origin) throw new TypeError('url_outside_origin');
    // A path is read after the base, so one without its `/` would run into the base's last segment (`/v1users`).
    if (path !== '' && !path.startsWith('/') && !path.startsWith('?')) throw new TypeError('url_path_relative');
    // A call holds one body: an untyped caller's second would go out under the other's type.
    if ([json, form, parts, file].filter(body => body !== undefined).length > 1) throw new ProviderHttpError('request_failed', null);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    // A next link may echo a query credential: `beforeRequest` never sees one.
    for (const name of queried) url.searchParams.delete(name);
    // The body as the bytes sent; the entry's headers, the app's, the call's, then the body's type (JSON's unless one is set).
    const boundary = parts === undefined ? undefined : `0-integrations-${randomUUID()}`;
    const body = form !== undefined ? new URLSearchParams(form).toString() : boundary !== undefined ? multipartBody(parts ?? [], boundary)
      : file ?? (json === undefined ? undefined : JSON.stringify(json));
    // A GET holds none: the transport would refuse it only once the token is read.
    if (body !== undefined && method === 'GET') throw new ProviderHttpError('request_failed', null);
    checkCredential(entry, values); // its templates and its header
    filledHeaders(entry, values, beforeSave, 'client'); // every other value first, before the client id is read
    const headers = headerSet(filledHeaders(entry, values, beforeSave, input.clientId), appHeaders, Object.entries(own));
    if (form !== undefined) headers.set('content-type', 'application/x-www-form-urlencoded;charset=UTF-8');
    else if (boundary !== undefined) headers.set('content-type', `multipart/form-data; boundary=${boundary}`);
    else if (file !== undefined) headers.set('content-type', file.type || 'application/octet-stream');
    else if (json !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
    // A file's body says its length, which a fetch that sees only a Request's stream cannot read (`guardedFetch`), and
    // that alone: an app's or a call's `transfer-encoding` beside it would frame one request two ways.
    if (body instanceof Blob) {
      headers.set('content-length', String(body.size));
      headers.delete('transfer-encoding');
    }
    if (named === undefined) base ??= { url: baseUrl, origin }; // every check passed
    // A GET is a read unless the caller says otherwise (an operation declared a write). A file's bytes (a raw or a
    // multipart body) are a write whatever the caller says: never retried, and never held in memory (a renewal or a
    // same-origin 307 or 308 sends the same bytes again).
    const read = (idempotent ?? method === 'GET') && !signal && !(body instanceof Blob);
    const prepared = { method, headers, body, limit: read ? retry.limit : 0, signal, download };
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
  const view = (app?: ReturnType<typeof appSide>, named?: string): HttpClient => ({
    get baseUrl() { return named ?? based((app ?? appSide()).values).url; },
    request: (path, options) => request(path, options, app, named),
    download: (path, options) => request(path, options, app, named, true),
    answer: (path, options) => answer(path, options, app, named),
    async json(path, options) { return (await answer(path, options, app, named)).data; },
    once: () => view(appSide(), named),
    at: url => view(app, url.replace(/\/+$/u, '')),
  });
  return view();
}
