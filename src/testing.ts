import { createHash, createHmac, createPrivateKey, createPublicKey, generateKeyPairSync, randomUUID, sign, timingSafeEqual, type KeyPairKeyObjectResult } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import * as oauth from 'oauth4webapi';
import { lookupNames } from './account.js';
import type { Entry, Operation, Shape, Value, Values, Webhook } from './catalogue.js';
import { lockFrom, type Keys, type WithLock } from './credentials.js';
import { callBase, credentialOf, crlf, filledBase, filledHeaders } from './http.js';
import { requestToken, revokeGrant, type OAuthClient } from './oauth.js';
import { callbackNames, echoable, fill, isLiteral, namedHosts, oauthUrls, optionalRecords, parseJson, placeholders, readPath, textOf } from './rules.js';
import { canonicalize, canonicalRequest, sha256, signatureOf, type Signing } from './sigv4.js';
import type { Connection, ConnectionStore, NewConnection, Sealed } from './vault.js';

/** A connection as `get` and `list` answer it: no sealed secret, version or account key. */
const shown = ({ id, tenantId, ownerId, provider, kind, account, values }: Connection): Connection =>
  structuredClone({ id, tenantId, ownerId, provider, kind, account, values });

/** A `ConnectionStore` in this process's memory: every row read or written is a copy. */
export function memoryStore(): ConnectionStore {
  const rows = new Map<string, NewConnection & { version: number }>();
  const accounts = new Map<string, string>(); // an account's key to its connection's id
  const accountOf = (row: NewConnection) => (row.accountKey === null ? null : JSON.stringify([row.tenantId, row.ownerId, row.provider, row.accountKey]));
  const tenantKeys = new Map<string, { wrapped: Sealed; version: number }>();
  return {
    connections: {
      read(id) {
        const row = rows.get(id);
        return Promise.resolve(row ? structuredClone({ tenantId: row.tenantId, sealed: row.sealed, version: row.version }) : null);
      },
      replace(id, sealed, expected) {
        const row = rows.get(id);
        if (!row || row.version !== expected) return Promise.resolve(false);
        rows.set(id, { ...row, sealed: structuredClone(sealed), version: row.version + 1 });
        return Promise.resolve(true);
      },
      insert(row) {
        const account = accountOf(row);
        const keptId = account === null ? undefined : accounts.get(account);
        const kept = keptId === undefined ? undefined : rows.get(keptId);
        if (kept) return Promise.resolve({ id: kept.id, version: kept.version });
        rows.set(row.id, { ...structuredClone(row), version: 1 });
        if (account !== null) accounts.set(account, row.id);
        return Promise.resolve({ id: row.id, version: 1 });
      },
      get(id) {
        const row = rows.get(id);
        return Promise.resolve(row ? shown(row) : null);
      },
      list: (tenantId, ownerId) => Promise.resolve([...rows.values()].filter(row => row.tenantId === tenantId && row.ownerId === ownerId).map(shown)),
      remove(id, tenantId, ownerId) {
        const row = rows.get(id);
        if (!row || row.tenantId !== tenantId || row.ownerId !== ownerId) return Promise.resolve(false);
        rows.delete(id);
        const account = accountOf(row);
        if (account !== null) accounts.delete(account);
        return Promise.resolve(true);
      },
    },
    tenantKeys: {
      read: id => Promise.resolve(structuredClone(tenantKeys.get(id) ?? null)),
      insert(id, wrapped) {
        const winner = tenantKeys.get(id) ?? { wrapped: structuredClone(wrapped), version: 1 };
        tenantKeys.set(id, winner);
        return Promise.resolve(structuredClone(winner));
      },
      replace(id, wrapped, expected) {
        const row = tenantKeys.get(id);
        if (!row || row.version !== expected) return Promise.resolve(false);
        tenantKeys.set(id, { wrapped: structuredClone(wrapped), version: row.version + 1 });
        return Promise.resolve(true);
      },
    },
  };
}

export type Route = {
  method?: string;
  /** The address without its query, a pattern over the whole address, or a test of the parsed address. */
  url: string | RegExp | ((url: URL) => boolean);
  respond: (request: Request) => Response | Promise<Response>;
};
/** A request as sent: its body as UTF-8 text, and `bytes`, the same body as its raw bytes (a file's). */
export type RecordedCall = { method: string; url: string; headers: Record<string, string>; body: string; bytes: Uint8Array };

/** The first route matching a request answers it; none is null, so an app's fixture mode can try the next fake. */
export function respondFrom(routes: readonly Route[]): (request: Request) => Promise<Response | null> {
  return async request => {
    const url = new URL(request.url);
    const matches = (pattern: Route['url']) => {
      if (typeof pattern === 'function') return pattern(url);
      if (typeof pattern === 'string') return pattern === `${url.origin}${url.pathname}`;
      return new RegExp(pattern).test(request.url);
    };
    const route = routes.find(route => (!route.method || route.method.toUpperCase() === request.method) && matches(route.url));
    return route ? route.respond(request) : null;
  };
}

export function fakeFetch(routes: readonly Route[]): { fetch: typeof fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const respond = respondFrom(routes);
  return {
    calls,
    async fetch(input, init) {
      const request = new Request(input, init);
      const bytes = new Uint8Array(await request.clone().arrayBuffer());
      calls.push({ method: request.method, url: request.url, headers: Object.fromEntries(request.headers), body: new TextDecoder().decode(bytes), bytes });
      const response = await respond(request);
      if (!response) throw new Error(`fakeFetch: no route for ${request.method} ${request.url}`);
      return response;
    },
  };
}

/** What a derived fake hands an operation's answer function: the request's URL (its credential's query left out), so an
 * answer can name its next page, its path parameters, query, body (JSON, a form's fields as strings, or a multipart
 * body's parts by name), headers, and the body's raw bytes (a file's). */
export type FakeCall = { url: string; path: Readonly<Record<string, string>>; query: Readonly<Record<string, string>>; body: unknown;
  headers: Readonly<Record<string, string>>; bytes: Uint8Array };
type Answer = (call: FakeCall) => unknown;

/** Where the derived fake serves every download's bytes: a second origin, as a provider's signed storage host is. */
const DOWNLOADS = 'https://download.kit.test';
/** The bytes a download answers when no upload put any there. */
const KIT_BYTES = new TextEncoder().encode('kit-bytes');
/** The app's own key the fake expects wherever an entry names `{appKey}`: a request without it is refused. */
const KIT_APP_KEY = 'kit-app-key';
const served = (bytes: Uint8Array) => new Response(bytes, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(bytes.length) } });
/** An object as the fake keeps it: its path values, then the values of the query parameters its operation declares and
 * does not fix, in declared order (an upload's and a download's of one object agree); `[]` when the request names none
 * (its answer names it). */
const objectOf = (op: Operation, call: FakeCall) => JSON.stringify([...Object.values(call.path), ...Object.entries(op.params ?? {})
  .filter(([name, param]) => param.in === 'query' && !isLiteral(param.type) && Object.hasOwn(call.query, name)).map(([name]) => call.query[name])]);
/** A multipart body's parts by name, in the order sent, as a server's own parser reads them: a part with a filename a
 * File of its bytes, any other its text; a malformed body none. */
function partsOf(body: Uint8Array, boundary: string): Record<string, string | File> {
  const bytes = Buffer.from(body);
  const delimiter = `--${boundary}`;
  const parts: [string, string | File][] = [];
  for (let at = bytes.indexOf(delimiter); at !== -1 && !bytes.subarray(at + delimiter.length).toString('latin1').startsWith('--');) {
    const next = bytes.indexOf(`\r\n${delimiter}`, at);
    if (next === -1) return {};
    const part = bytes.subarray(at + delimiter.length + 2, next);
    const split = part.indexOf('\r\n\r\n');
    const head = part.subarray(0, split).toString('utf8');
    const [name = '', filename] = [/ name="([^"]*)"/u.exec(head)?.[1], /filename="([^"]*)"/u.exec(head)?.[1]];
    const content = part.subarray(split + 4);
    parts.push([name, filename === undefined ? content.toString('utf8') : new File([content], filename, { type: /content-type: *(.*)/iu.exec(head)?.[1] ?? '' })]);
    at = next + 2;
  }
  return Object.fromEntries(parts);
}
/** A URL as a route compares it: no query, and a bare origin without its `/`. */
const target = (url: URL) => `${url.origin}${url.pathname === '/' ? '' : url.pathname}`;
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/gu, '\\$&');
/** A path's literal part as a pattern: percent-encoded as a request's URL is, then escaped. Read after a `_`, so `URL`
 * never takes a part for a dot segment and drops it (`.` in `/files/{name}.{ext}`). */
const literal = (part: string) => escaped(new URL(`https://x/_${part}`).pathname.slice(2));
/** A template's segments, each literal (0) or holding a placeholder (1): of two routes, the one whose first differing
 * segment is literal is the more specific. */
const specificity = (template: string) => template.split('/').map(segment => (placeholders(segment).length > 0 ? 1 : 0));
const moreSpecific = (a: readonly number[], b: readonly number[]) => {
  const at = a.findIndex((segment, index) => segment !== b[index]);
  return at === -1 || at >= b.length ? a.length - b.length : (a[at] ?? 0) - (b[at] ?? 0);
};
/** `value` as an own key of `into`: a key named `__proto__` is a key, never the object's prototype. */
const setOwn = (into: Record<string, unknown>, key: string, value: unknown) => {
  Object.defineProperty(into, key, { value, enumerable: true, writable: true, configurable: true });
};
/** `value` at a dotted path of `into`, the objects on the way made; never over a value already there. */
function put(into: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> {
  const [head = '', ...rest] = path.split('.');
  const inner = into[head];
  if (!Object.hasOwn(into, head)) setOwn(into, head, rest.length === 0 ? value : put({}, rest.join('.'), value));
  else if (rest.length > 0 && typeof inner === 'object' && inner !== null) put(inner as Record<string, unknown>, rest.join('.'), value);
  return into;
}
/** `value` at a dotted path of `into`, over what is there: a key holding the whole rest first, as `readPath` reads one. */
function write(into: unknown, path: string, value: unknown): void {
  const object = into as Record<string, unknown>;
  const [head = '', ...rest] = path.split('.');
  if (rest.length === 0 || Object.hasOwn(object, path)) { setOwn(object, path, value); return; }
  if (!Object.hasOwn(object, head) || typeof object[head] !== 'object' || object[head] === null) setOwn(object, head, {});
  write(object[head], rest.join('.'), value);
}
/** A value of a shape as the kit fills one for page `n`: `kit-<n>` for a string or `unknown`, `n` for a number, `true`
 * for a boolean, a literal itself, a list one element, an object every key (a `key?` too). */
function sample(shape: Shape, n: number): unknown {
  if (Array.isArray(shape)) return [sample((shape as readonly [Shape])[0], n)];
  if (typeof shape === 'object') return Object.fromEntries(Object.entries(shape).map(([key, inner]) => [key.replace(/\?$/u, ''), sample(inner, n)]));
  if (isLiteral(shape)) return shape;
  return shape === 'integer' || shape === 'number' ? n : shape === 'boolean' ? true : `kit-${String(n)}`;
}
/** How many of a shape's literals a value sent holds, or -1 when it breaks one or lacks a required key: an object's at
 * each key (a `key?` missing or null, or a null for a type name, holds none), a list's in every element. */
function literalsHeld(shape: Shape, value: unknown): number {
  if (typeof shape !== 'object') return isLiteral(shape) ? (value === shape ? 1 : -1) : 0;
  const held = Array.isArray(shape) ? (Array.isArray(value) ? value : [undefined]).map(item => literalsHeld((shape as readonly [Shape])[0], item))
    : Object.entries(shape).map(([key, inner]) => { const found = readPath(value, key.replace(/\?$/u, ''));
      return found === undefined ? (key.endsWith('?') ? 0 : -1) : found === null && (key.endsWith('?') || (typeof inner === 'string' && !isLiteral(inner))) ? 0
        : literalsHeld(inner, found); });
  return held.includes(-1) ? -1 : held.reduce((sum, count) => sum + count, 0);
}
/** The paths a value reads from identify's answer, never the token answer or a connection value: each a template
 * reads, else the first of a list of fallbacks. */
const answerPaths = (value: Value | undefined) => {
  const paths = value === undefined ? [] : lookupNames({ identify: { id: value } })
    .filter(name => !name.startsWith('tokenAnswer.') && !name.startsWith('connection.') && !name.startsWith('callback.'));
  return typeof value === 'string' && value.includes('{') ? paths : paths.slice(0, 1);
};

/** An entry's plain fields as the kit fills them: the default, else the first choice, else a field that is the base's
 * whole host the first name its `http.host` takes (`*.wrike.com`: `kit.wrike.com`; with `*`, as any field), else
 * `kit-<name>`; each host the token answer names, that same first name; each other value it names that the base places,
 * `kit-<name>`; and each value the callback carries, `kit-<name>`. */
export function kitValues(entry: Entry): Record<string, string> {
  const first = String([entry.http.host].flat()[0]).replace(/^\*/u, 'kit');
  const wholeHost = /^https:\/\/\{([^}]+)\}(?:\/|$)/u.exec(entry.http.baseUrl)?.[1];
  const host = (name: string) => (name === wholeHost && entry.http.host !== '*' ? first : undefined);
  const named = Object.keys(namedHosts(entry)).map((name): [string, string] => [name, first]);
  const placed = Object.entries(entry.save ?? {}).filter(([name, read]) => placeholders(entry.http.baseUrl).includes(name)
    && [read].flat()[0]?.startsWith('tokenAnswer.')).map(([name]): [string, string] => [name, `kit-${name}`]);
  return Object.fromEntries([...(entry.fields ?? []).filter(field => field.secret !== true)
    .map(({ name, default: given, choices }): [string, string] => [name, given ?? choices?.[0] ?? host(name) ?? `kit-${name}`]), ...placed, ...named,
    ...callbackNames(entry).map((name): [string, string] => [name, `kit-${name}`])]);
}

/** Routes that answer as the entry declares, for one credential: identify (by default an answer holding a kit account
 * at the entry's id and name paths), a token request for a `token` entry, an OAuth 2 entry's token, refresh and revoke
 * URLs for `client` and `code`, and each declared operation, as the app answers it or else from its `result`. A request
 * without the credential the entry sends, or without `kit-app-key` where the entry names `{appKey}`, is refused. Of two routes that match, the one whose first differing segment is
 * literal answers. */
export function fakeProvider<const E extends Entry>(entry: E, data: { key: string; values?: Values; account?: unknown; client?: OAuthClient<E>; code?: string;
  /** The token answers' `expires_in`: under the 15-minute margin, the next call refreshes. */
  expiresIn?: number;
  operations?: E extends { operations: infer O } ? { [K in keyof O]?: Answer } : Record<string, never> }): Route[] {
  const { key, code = 'kit-code', expiresIn = 3600 } = data;
  const { request: identify, id, name } = entry.identify ?? {};
  // Identify's answer, each `save` path it reads holding `kit-<key>`; a saved value `values` leaves out is the one answered.
  const pairs = [...answerPaths(id).map(path => [path, 'kit-account'] as const), ...answerPaths(name).map(path => [path, 'kit-name'] as const),
    ...Object.entries(entry.save ?? {}).flatMap(([saved, value]) => answerPaths(value).map(path => [path, `kit-${saved}`] as const))];
  const identified = (into: Record<string, unknown> = {}) => (data.account === undefined
    ? pairs.reduce((answer, [path, value]) => put(answer, path, value), into) : { ...into, ...data.account as object });
  const values: Values = { ...Object.fromEntries(Object.entries(entry.save ?? {}).map(([saved, value]): [string, unknown] => [saved, readPath(identified(), answerPaths(value)[0] ?? '')])
    .filter(([, value]) => value !== undefined)), ...Object.fromEntries(callbackNames(entry).map(name => [name, `kit-${name}`])), ...data.values };
  const { clientId, clientSecret = 'kit-secret' }: { clientId: string; clientSecret?: string } = data.client ?? { clientId: 'kit-client' };
  const operations = (data.operations ?? {}) as Readonly<Record<string, Answer | undefined>>;
  // Each upload's bytes, by its object, for the connection; each download's, by the number its Location names.
  const files = new Map<string, Uint8Array>();
  const downloads = new Map<string, Uint8Array>();
  const [auth] = entry.auth;
  // The engine's own rules fill the base and the credential, so the fake and the engine never disagree.
  const { header, query = [] } = credentialOf(entry, auth.kind === 'token' ? 'kit-token' : key, values);
  const sigv4 = auth.send !== undefined && 'sigv4' in auth.send ? auth.send.sigv4 : undefined;
  const signing = sigv4 && { accessKey: fill(sigv4.accessKey, name => values[name], entry.id), region: fill(sigv4.region, name => values[name], entry.id),
    service: sigv4.service, secret: key };
  /** A signed entry's request as the provider checks it, before anything else: refused 403 unless signed right. */
  const unsigned = async (request: Request) => signing !== undefined && !signedRight(signing, request, new Uint8Array(await request.clone().arrayBuffer()));
  const base = (url?: string) => target(new URL(filledBase(entry, values, url)));
  /** An `xml` entry's answer written as XML (an error as `<Error><Code>`), as its provider writes one. */
  const written = async (response: Response) => (entry.http.xml === true && response.headers.get('content-type')?.startsWith('application/json') === true
    ? xmlAnswer(await response.json(), response) : response);
  // A body is read by what it is: JSON when it parses as JSON, else a form under a form's type. Its type is a label the
  // entry's template and the app's headers may set to anything, so it never decides more than that (a multipart body's
  // boundary aside). A form's fields and a multipart body's parts are a form's.
  const forms = new WeakSet<FakeCall>();
  const isForm = (call: FakeCall) => forms.has(call);
  // Each call whose request carries a body at all, read before the body is: presence is never its size or its headers.
  const carrying = new WeakSet<FakeCall>();
  /** A raw upload's file: the request's bytes, of any size (a zero-byte Blob's none), when it carries a body; none for a
   * request with no body, a file left out, whatever its headers say. */
  const rawFile = (call: FakeCall) => (carrying.has(call) ? call.bytes : undefined);
  // Each templated header as the engine fills it and `Headers` sends it (outer spaces trimmed): one naming a plain field
  // checked on every guarded route, one naming a saved value on an operation's alone (identify makes the value, so never
  // sees it), unless the value is unknown here. A `content-type` is never checked: it is a label the engine (a form's own
  // type) or the app may set.
  const savedIn = (template: string) => placeholders(template).some(name => Object.hasOwn(entry.save ?? {}, name));
  const filledHeader = Object.entries(entry.http.headers ?? {}).filter(([name, template]) => name.toLowerCase() !== 'content-type' && placeholders(template).length > 0
    && !(savedIn(template) && placeholders(template).some(name => values[name] === undefined)))
    .map(([name, template]) => [name, new Headers(filledHeaders({ ...entry, http: { ...entry.http, headers: { [name]: template } } }, values, false, clientId, KIT_APP_KEY)).get(name), savedIn(template)] as const);
  /** A route for a path template under a base, each `{name}` one segment (or, named in `wide`, one or more), and its
   * specificity; an API route answers 401 to a request without the credential. */
  const route = (method: string, at: string, path: string, answer: (call: FakeCall, sent: Request) => unknown, open = false, operation = false,
    wide: readonly string[] = []): [number[], Route] => {
    // Compared as `target` reads a URL: `/` on a bare origin is the origin; any other `/` is the path's own. A base
    // ending in `/` keeps it for a call with no path, as the engine sends one, and never makes `//` before a path.
    const template = (path === '' && at.endsWith('/') ? '/' : path.split('?')[0] ?? '').replace(/^\/$/u, at === new URL(at).origin ? '' : '/');
    const names = placeholders(template);
    // A `segments` value's parts, each `/` sent as itself, never encoded.
    const segment = '(?:(?!%2[fF])[^/])+';
    const pattern = new RegExp(`^${escaped(at.replace(/\/$/u, ''))}${template.split(/\{[^{}]+\}/u).map(literal)
      .reduce((joined, part, index) => `${joined}(${wide.includes(names[index - 1] ?? '') ? `${segment}(?:/${segment})*` : '[^/]+'})${part}`)}$`, 'u');
    // An answer to a HEAD carries no body, whatever it is, and is never converted: its status and headers as answered.
    return [specificity(template), { method, url: url => pattern.test(target(url)), respond: async request => headless(request, await (async () => {
      const url = new URL(request.url);
      if (!open && await unsigned(request)) return SIGNATURE_REFUSED();
      if (!open && !((header === undefined || request.headers.get(header[0]) === header[1])
        && query.every(([name, value]) => url.searchParams.get(name) === value)
        && filledHeader.every(([name, value, saved]) => (saved && !operation) || request.headers.get(name) === value))) {
        return Response.json({ error: 'unauthorized' }, { status: 401 });
      }
      for (const [name] of query) url.searchParams.delete(name);
      const params = pattern.exec(target(url))?.slice(1) ?? [];
      const type = request.headers.get('content-type') ?? '';
      // A multipart body as its parts by name, in the order sent: a file a File, a text a string. Any other is read by
      // what it is: JSON when it parses as JSON, else a form under a form's type.
      const boundary = /^multipart\/form-data; boundary=(.+)$/u.exec(type)?.[1];
      const carried = request.body !== null;
      const bytes = new Uint8Array(await request.clone().arrayBuffer());
      const parts = boundary === undefined ? undefined : partsOf(bytes, boundary);
      const text = parts === undefined ? new TextDecoder().decode(bytes) : '';
      const json = parseJson(text);
      const form = parts === undefined && json === undefined && type.toLowerCase().startsWith('application/x-www-form-urlencoded');
      const call = { url: url.href, path: Object.fromEntries(placeholders(template).map((name, at) => [name, decodeURIComponent(params[at] ?? '')])),
        query: Object.fromEntries(url.searchParams), body: parts ?? (form ? Object.fromEntries(new URLSearchParams(text)) : json),
        headers: Object.fromEntries(request.headers), bytes };
      if (parts !== undefined || form) forms.add(call);
      if (carried) carrying.add(call);
      const value = await answer(call, request);
      return value instanceof Response ? value : value === undefined ? Response.json({ error: 'not_found' }, { status: 404 }) : Response.json(value);
    })(), written) }];
  };
  /** An operation's answer from its `result` (none is `{}`); a paged one's page by its shape: two pages, then the end.
   * With `noContent`, page two names a third, and every page past the second is an empty 204; with a `key?` records list
   * on a `cursor`, `nextUrl` or `linkHeader` walk, page two names a third that leaves the list out and names none. A
   * `since` list's records hold their page's day, ascending. */
  const derived = (op: Operation): Answer => call => {
    const shape = op.paging === undefined ? undefined : entry.paging?.[op.paging];
    // A download moves to the second origin, as a signed host's does: the bytes its object holds, else those of the last
    // upload that named no object (`kit-bytes` before an upload), are served there, to a bare request. A linked one names
    // that address in its JSON answer, in the nested objects its `link` names, or as the whole answer.
    if (op.result === 'bytes') {
      const location = `${DOWNLOADS}${new URL(call.url).pathname}?kit-download=${String(downloads.size)}`;
      downloads.set(location, files.get(objectOf(op, call)) ?? files.get('[]') ?? KIT_BYTES);
      return op.link === undefined ? new Response(null, { status: 302, headers: { location } }) : Response.json(op.link === true ? location : put({}, op.link, location));
    }
    // A HEAD answers its result's sample as headers, each as its text.
    if ('method' in op && op.method === 'HEAD') return new Response(null, { headers: Object.entries(sample(op.result ?? {}, 1) as object).map(([name, value]) => [name, String(value)]) });
    if (shape === undefined) return sample(op.result ?? {}, 1);
    const send = 'send' in shape ? shape.send : undefined;
    const sent = send === undefined ? undefined : 'query' in send ? call.query[send.query] : readPath(call.body, 'body' in send ? send.body : `variables.${send.variables}`);
    // A first-page parameter beside a next value (the shape's `first` is none) is refused, as its provider refuses one.
    if (sent !== undefined && textOf(sent) !== String(shape.first) && Object.entries(op.params ?? {})
      .some(([name, param]) => param.firstPage && Object.hasOwn(Object(param.in === 'query' ? call.query : call.body) as object, name))) return Response.json({ error: 'invalid_request' }, { status: 400 });
    const next = new URL(call.url);
    const quiet = op.noContent !== undefined;
    const listed = shape.kind === 'page' || shape.kind === 'offset' || shape.kind === 'last';
    // A `key?` records list on a walk an empty list never ends: page two names a third, which leaves the list out.
    const sparse = !listed && optionalRecords(op) !== undefined;
    const linked = Number(next.searchParams.get('kit-page') ?? 1);
    next.searchParams.set('kit-page', String(quiet || sparse ? linked + 1 : 2));
    // An offset counted from `first`: the first page sends it.
    const n = shape.kind === 'offset' ? Number(sent ?? 0) - (shape.first ?? 0) + 1 : shape.kind === 'linkHeader' || shape.kind === 'nextUrl' ? linked
      : sent === undefined ? 1 : shape.kind === 'cursor' ? (sent === 'kit-cursor-3' ? 3 : 2) : Number((textOf(sent) ?? '').replace(/^kit-/u, '')) + (shape.kind === 'page' && !shape.zeroBased ? 0 : 1);
    if (quiet && n > 2) return new Response(null, { status: 204 });
    const goesOn = n === 1 || quiet || (sparse && n === 2); // the page names a next one
    const body = sample(op.result ?? (op.records === undefined ? (listed ? ['unknown'] : {}) : put({}, op.records, ['unknown']) as Shape), n);
    let at: unknown = body; // a records path through a later list element (`boards.1.items`): each list holds it
    for (const key of op.records?.split('.') ?? []) {
      while (Array.isArray(at) && /^[1-9]\d*$/u.test(key) && at.length <= Number(key)) at.push(structuredClone(at[0]));
      at = readPath(at, key);
    }
    const records = op.records === undefined ? body : readPath(body, op.records);
    if (shape.kind === 'last' && Array.isArray(records)) for (const record of records) if (readPath(record, shape.next) === undefined) write(record, shape.next, `kit-${String(n)}`);
    // A `since` list's records change in page order: a string time is the instant of day `n`, a number `n` itself.
    if (op.since !== undefined && Array.isArray(records)) for (const record of records) if (typeof readPath(record, op.since.field) === 'string') write(record, op.since.field, new Date(Date.UTC(2026, 0, n)).toISOString());
    // XML's last page names none.
    if (shape.kind === 'cursor') write(body, shape.next, goesOn ? (n === 1 ? 'kit-cursor' : 'kit-cursor-3') : entry.http.xml ? undefined : '');
    if ('more' in shape) write(body, shape.more, goesOn);
    const total = shape.kind === 'page' || shape.kind === 'offset' ? shape.total : undefined;
    if (total !== undefined) write(body, 'pages' in total ? total.pages : total.entries, 2);
    // With `more`, page two keeps its link, so only the flag can end the walk.
    if (shape.kind === 'nextUrl') write(body, shape.next, goesOn || (shape.more !== undefined && n === 2) ? next.href : null);
    if (listed && n > 2) return op.records === undefined ? [] : (write(body, op.records, []), body);
    if (sparse && n > 2) write(body, op.records ?? '', undefined);
    return shape.kind === 'linkHeader' && goesOn ? Response.json(body, { headers: { link: `<${next.href}>; rel="next"` } }) : body;
  };
  /** A multipart operation is answered from its `result` only when every required part is there, each in the order the
   * entry declares, a file part a File (of any size) and any other a string, as a provider that parses the form answers;
   * the file's bytes are kept for its object. */
  const parted = (op: Operation, answer: Answer): Answer => async call => {
    if (!op.multipart) return answer(call);
    const declared = Object.entries(op.params ?? {}).filter(([, param]) => param.in === 'form');
    const sent = typeof call.body === 'object' && call.body !== null ? call.body as Record<string, unknown> : {};
    const kept = declared.flatMap(([name, param]) => (param.type === 'bytes' && sent[name] instanceof File ? [sent[name]] : []));
    const fits = declared.every(([name, param]) => !Object.hasOwn(sent, name) || (param.type === 'bytes' ? kept.includes(sent[name] as File) : typeof sent[name] === 'string'));
    const whole = /^multipart\/form-data;/u.test(call.headers['content-type'] ?? '') && fits
      && declared.every(([name, param]) => !param.required || Object.hasOwn(sent, name))
      && Object.keys(sent).join('\n') === declared.map(([name]) => name).filter(name => Object.hasOwn(sent, name)).join('\n');
    if (!whole) return Response.json({ error: 'invalid_request' }, { status: 400 });
    for (const file of kept) files.set(objectOf(op, call), new Uint8Array(await file.arrayBuffer()));
    return answer(call);
  };
  /** A raw upload (a body parameter of type `'bytes'`) is answered from its `result` when it carries its file (of any
   * size), or leaves out an optional one; a file carried is kept for its object. */
  const whole = (op: Operation, answer: Answer): Answer => call => {
    const param = Object.values(op.params ?? {}).find(each => each.in === 'body' && each.type === 'bytes');
    if (param === undefined) return answer(call);
    const file = rawFile(call);
    if (file === undefined && param.required) return Response.json({ error: 'invalid_request' }, { status: 400 });
    if (file !== undefined) files.set(objectOf(op, call), file);
    return answer(call);
  };
  /** With `json`, a request is answered only when its body is a JSON object, as a provider that requires one answers. */
  const bodied = (json: true | undefined, answer: Answer): Answer => call => (json && (isForm(call) || typeof call.body !== 'object' || call.body === null
    || Array.isArray(call.body))
    ? Response.json({ error: 'invalid_request' }, { status: 400 }) : answer(call));
  // At each `tokenAnswer.<path>` the entry reads: the value given for the `save` key reading it, else `kit-<path>`.
  const saved = new Map(Object.entries(entry.save ?? {}).flatMap(([name, read]) => [read].flat().map(path => [path, values[name]] as const)));
  const tokenAnswer = (answer: Record<string, unknown>) => lookupNames(entry).filter(read => read.startsWith('tokenAnswer.'))
    .reduce((into, read) => put(into, read.slice('tokenAnswer.'.length), saved.get(read) ?? `kit-${read.slice('tokenAnswer.'.length)}`), answer);
  const routes: [number[], Route][] = [];
  // GraphQL posts every query to its base; the app's answers come first, so an operation sharing identify's request answers it.
  const graphql: [at: string, query: string, answer: Answer, op?: Operation][] = [];
  const paths: [at: string, method: string, path: string, op: Operation, answer: Answer][] = [];
  // Identify's query as the engine sends it, its path's then its declared one set over it: a call carrying any other is an operation's.
  const identifyQuery = new URL(`https://kit.test${identify?.path ?? ''}`).searchParams;
  for (const [name, value] of Object.entries(identify?.query ?? {})) identifyQuery.set(name, value);
  for (const [id, op] of Object.entries(entry.operations ?? {})) {
    const own = (Object.hasOwn(operations, id) ? operations[id] : undefined) ?? whole(op, parted(op, derived(op)));
    // An answer on identify's request holds identify's answer too, so the sign-in it shares reads its account: `account`
    // over it at its own keys, else the default kit values where it holds none.
    const onIdentify = identify !== undefined && identify.base === op.base && ('graphql' in op ? op.graphql === identify.graphql
      : identify.graphql === undefined && (op.method ?? 'GET') === (identify.method ?? 'GET') && op.path === (identify.path ?? ''));
    // Identify's `json` holds on identify's own call, never on an operation's at another query.
    const answer: Answer = call => bodied(op.json ?? (onIdentify && new URL(call.url).searchParams.toString() === identifyQuery.toString() ? identify.json : undefined),
      onIdentify ? async call => { const value = await own(call);
      return typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Response)
        ? identified(structuredClone(value) as Record<string, unknown>) : value; } : own)(call);
    if ('graphql' in op) graphql.push([base(callBase(entry, op).baseUrl), op.graphql, answer, op]);
    else paths.push([base(callBase(entry, op).baseUrl), op.method ?? 'GET', op.path, op, answer]);
  }
  /** How many of an operation's literals a call holds, or -1 when it breaks one or leaves out a required parameter. A
   * body parameter is read only from a JSON body (one of type `'bytes'` from the body's bytes, `rawFile`), a form
   * one only from a form or a multipart body's parts (an object or a list as its JSON text), a variable from the GraphQL
   * body's `variables`: a body that is neither carries none. */
  const fit = (op: Operation, call: FakeCall) => {
    const params = Object.entries(op.params ?? {});
    // The call's arguments as one object of the parameters, `name?` for an optional one; a boolean literal outside a
    // JSON body arrives as its text, a `null` for a `nullable` one is carried with no literal, and one for any other
    // required parameter is not carried.
    const args = params.map(([name, param]) => {
      const found = param.in === 'path' || param.in === 'query' ? readPath(call[param.in], name)
        : param.in === 'header' ? readPath(call.headers, name.toLowerCase())
        : param.in === 'variables' ? readPath(readPath(call.body, 'variables'), name)
        : param.in === 'body' && param.type === 'bytes' ? rawFile(call)
        : (param.in === 'form') === isForm(call) ? readPath(call.body, name) : undefined;
      // A multipart text part is compared in its wire form, its line breaks CRLF on both sides, as the engine sends it.
      const part = op.multipart === true && param.in === 'form' && typeof found === 'string';
      const value = part && typeof param.type === 'object' ? parseJson(found) : part ? crlf(found) : found;
      const type = param.nullable && value === null ? 'unknown' : part && typeof param.type === 'string' ? crlf(param.type)
        : param.in === 'body' || param.in === 'variables' || typeof param.type !== 'boolean' ? param.type : String(param.type);
      return [name, param, type, value === null && param.required && !param.nullable ? undefined : value] as const;
    });
    const sent = Object.fromEntries(args.map(([name, , , value]) => [name, value]));
    const held = literalsHeld(Object.fromEntries(args.map(([name, param, type]) => [param.required ? name : `${name}?`, type])), sent);
    return [held, held < 0 ? 0 : params.filter(([, param]) => param.required).length] as const;
  };
  // Identify's own answer: the app's account, else the kit one.
  const identifyAnswer = bodied(identify?.json, () => data.account ?? identified());
  // One route per base, method and path: of its operations, one whose required path, query, body, form and header
  // parameters the call all carries and whose literals all hold in it, the most literals first, then the most required
  // parameters. A call that fits none is 400, as a provider refuses it, unless it is identify's own: at its base, on its
  // route, at its query, carrying exactly the bytes identify sends (none, or `{}` with `json`), whatever its headers,
  // answered identify's answer.
  const same = (at: string, method: string, path: string) => ([a, m, p]: (typeof paths)[number]) => a === at && m === method && p === path;
  for (const [at, method, path] of paths.filter(([at, method, path], index) => paths.findIndex(same(at, method, path)) === index)) {
    const identifies = identify !== undefined && identify.graphql === undefined && at === base(callBase(entry, identify).baseUrl)
      && method === (identify.method ?? 'GET') && path === (identify.path ?? '');
    routes.push(route(method, at, path, call => {
      const candidates = paths.filter(same(at, method, path)).map(([, , , op, answer]) => [...fit(op, call), answer] as const);
      const [held, , answer] = candidates.reduce((best, next) => (next[0] > best[0] || (next[0] === best[0] && next[1] > best[1]) ? next : best));
      const own = identifies && new URL(call.url).searchParams.toString() === identifyQuery.toString()
        && Buffer.from(call.bytes).equals(Buffer.from(identify.json ? '{}' : ''));
      return held >= 0 ? answer(call) : own ? identifyAnswer(call) : Response.json({ error: 'invalid_request' }, { status: 400 });
    }, false, !identifies,
    paths.filter(same(at, method, path)).flatMap(([, , , op]) => Object.entries(op.params ?? {}).filter(([, param]) => param.segments).map(([name]) => name))));
  }
  if (identify !== undefined) {
    const at = base(callBase(entry, identify).baseUrl);
    if (identify.graphql === undefined) routes.push(route(identify.method ?? 'GET', at, identify.path ?? '', identifyAnswer));
    else graphql.push([at, identify.graphql, identifyAnswer]);
  }
  // A revoke the entry sends as a request carries the credential, as identify does, and is answered `{}`.
  const revoke = entry.revoke !== undefined && 'request' in entry.revoke ? entry.revoke.request : undefined;
  if (revoke !== undefined) routes.push(route(revoke.method ?? 'GET', base(callBase(entry, revoke).baseUrl), revoke.path ?? '', bodied(revoke.json, () => ({}))));
  for (const at of new Set(graphql.map(([at]) => at))) {
    routes.push(route('POST', at, '', call => {
      const found = graphql.find(([where, text]) => where === at && text === readPath(call.body, 'query'));
      if (found === undefined) throw new Error(`fakeProvider: no answer for this GraphQL query at POST ${at}`);
      // Identify's query at identify's own base.
      const identifies = identify !== undefined && found[1] === identify.graphql && at === base(callBase(entry, identify).baseUrl);
      // A saved header is checked per query, as on an operation's route: identify's never carries one.
      const unsaved = !identifies && filledHeader.some(([name, value, saved]) => saved && call.headers[name.toLowerCase()] !== value);
      if (unsaved) return Response.json({ error: 'unauthorized' }, { status: 401 });
      // Its variables are held as an operation's route holds its parameters, unless the request is identify's own body.
      const own = identifies && isDeepStrictEqual(call.body, { query: found[1], variables: {} });
      return found[3] !== undefined && !own && fit(found[3], call)[0] < 0 ? Response.json({ error: 'invalid_request' }, { status: 400 }) : found[2](call);
    }));
  }
  if (auth.kind === 'token') {
    const { request } = auth;
    const secret = entry.fields?.find(field => field.secret === true)?.name ?? '';
    // What the engine's own token request sends for the good key, captured once.
    let expected: Promise<string> | undefined;
    // At the token URL exactly as `requestToken` sends it (its own `filledBase`), a trailing `/` included.
    routes.push(route('POST', target(new URL(filledBase(entry, values, request.url))), '', async (_call, sent) => {
      const built = await (expected ??= captured(entry, fetch => requestToken(entry, { secret: { [secret]: key }, values, fetch, appKey: KIT_APP_KEY })));
      // RFC 6749 §5.2: a client whose request differs is refused, and so is one without a plain templated header the
      // engine sends here, or with one naming a saved value, which comes only after this request (known here or not).
      if (await signature(entry, sent) !== built
        || !filledHeader.every(([name, value, saved]) => saved || sent.headers.get(name) === value)
        || Object.entries(entry.http.headers ?? {}).some(([name, template]) => savedIn(template) && sent.headers.has(name))) return Response.json({ error: 'invalid_client' }, { status: 400 });
      return tokenAnswer(put(put({}, request.token ?? 'access_token', 'kit-token'), 'expires_in', expiresIn));
    }, true));
  }
  const urls = oauthUrls(entry);
  if (auth.kind === 'oauth2' && urls !== undefined) {
    // The client authentication the entry declares, encoded as RFC 6749 §2.3.1 says: a Basic header, the body's pair, or
    // a public client's id alone; `'basicRaw'`, the Basic pair as given, in UTF-8 as the engine sends it.
    const client = { headers: new Headers(), body: new URLSearchParams() };
    void (auth.clientAuth === 'none' ? oauth.None() : (auth.clientAuth?.startsWith('basic') ? oauth.ClientSecretBasic : oauth.ClientSecretPost)(clientSecret))(
      { issuer: '' }, { client_id: clientId }, client.body, client.headers);
    if (auth.clientAuth === 'basicRaw') client.headers.set('authorization', `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`);
    // Each consent (RFC 6749 §4.1.1) issues its own code for the client, `code` first, then `<code>-2` and on, bound to the
    // redirect URI and the S256 challenge it was asked with (RFC 7636 §4.3), until it is granted once.
    const issued = new Map<string, { redirectUri: string; challenge: string | undefined }>();
    let consents = 0;
    // A token request that repeats the scope asks the consent's own; one that repeats the redirect URI names the one the
    // kit's grant was issued on.
    const repeat = auth.repeat ?? [];
    const asked = entry.scopes?.default.join(auth.scopeSeparator ?? ' ') ?? '';
    // Each refresh token issued, with the redirect URI its code was bound to: the first `kit-refresh`, then `kit-refresh-2` and on.
    const grantedTo = new Map<string, string>();
    // At the authorize URL its path names, the registered client id in its `{clientId}` segment.
    routes.push(route('GET', target(new URL(filledBase(entry, { ...values, clientId }, urls.authorize))), '', ({ query }) => {
      const { client_id: id, redirect_uri: redirectUri = '', state, code_challenge: challenge, code_challenge_method: method } = query;
      // The scopes the entry asks for, where it asks for any, joined as it declares.
      if (id !== clientId || !URL.canParse(redirectUri) || (auth.pkce !== false && (method !== 'S256' || !challenge)) || (asked !== '' && query.scope !== asked)) {
        return Response.json({ error: 'invalid_request' }, { status: 400 });
      }
      consents += 1;
      const given = consents === 1 ? code : `${code}-${String(consents)}`;
      issued.set(given, { redirectUri, challenge });
      const back = new URL(redirectUri);
      // Each value the callback carries beside the code: the one the base is filled with.
      for (const [name, value] of Object.entries({ code: given, state, ...Object.fromEntries(callbackNames(entry).map(name => [name, String(values[name])])) })) {
        if (value !== undefined) back.searchParams.set(name, value);
      }
      return new Response(null, { status: 302, headers: { location: back.href } });
    }, true));
    for (const url of new Set([urls.token, urls.refresh, urls.revoke ?? urls.token])) {
      routes.push(route('POST', target(new URL(filledBase(entry, values, url))), '', async (_call, sent) => {
        // A grant comes in the encoding the entry declares, as the engine sends it: checked before its body is read.
        const type = sent.headers.get('content-type')?.split(';')[0];
        const revokeOnly = url === urls.revoke && url !== urls.token && url !== urls.refresh;
        if (!revokeOnly && type !== (auth.json ? 'application/json' : 'application/x-www-form-urlencoded')) return Response.json({ error: 'invalid_request' }, { status: 400 });
        const body = new URLSearchParams(auth.json ? parseJson(await sent.text()) as Record<string, string> : await sent.text());
        // One method per request (RFC 6749 §2.3.1): a client secret in the body only where the method puts it there.
        const sameClient = sent.headers.get('authorization') === client.headers.get('authorization') && [...client.body].every(([name, value]) => body.get(name) === value)
          && body.has('client_secret') === client.body.has('client_secret');
        if (!sameClient) return Response.json({ error: 'invalid_client' }, { status: 401 });
        // A revoke names its token (RFC 7009 §2.1); on a URL it shares with a grant, a request with a `grant_type` is that grant.
        if (url === urls.revoke && !body.has('grant_type')) {
          return body.has('token') ? new Response(null, { status: 200 }) : Response.json({ error: 'invalid_request' }, { status: 400 });
        }
        const verifier = body.get('code_verifier');
        const sentCode = body.get('code') ?? '';
        const bound = issued.get(sentCode);
        const refresh = body.get('grant_type') === 'refresh_token';
        // An exchange lacking a fixed value the entry declares (Shopify's `expiring`) is refused, as its provider refuses it.
        if (!refresh && Object.entries(auth.exchangeParams ?? {}).some(([name, value]) => body.get(name) !== value)) return Response.json({ error: 'invalid_request' }, { status: 400 });
        if (repeat.includes('scope') && body.get('scope') !== asked) return Response.json({ error: 'invalid_scope' }, { status: 400 });
        const sentRefresh = body.get('refresh_token') ?? '';
        const granted = refresh ? url === urls.refresh && (sentRefresh === 'kit-refresh' || grantedTo.has(sentRefresh))
          && (!repeat.includes('redirect_uri') || body.get('redirect_uri') === grantedTo.get(sentRefresh)) : url === urls.token
          && body.get('grant_type') === 'authorization_code' && body.get('redirect_uri') === bound?.redirectUri
          && (auth.pkce === false || (verifier !== null && createHash('sha256').update(verifier).digest('base64url') === bound.challenge));
        if (!granted) return Response.json({ error: 'invalid_grant' }, { status: 400 });
        const refreshToken = refresh ? sentRefresh : grantedTo.size === 0 ? 'kit-refresh' : `kit-refresh-${String(grantedTo.size + 1)}`;
        if (!refresh) { issued.delete(sentCode); grantedTo.set(refreshToken, bound?.redirectUri ?? ''); } // RFC 6749 §4.1.2: a code is used once, by its own exchange
        const scope = entry.scopes?.requireGranted ? { scope: entry.scopes.default.join(auth.scopeSeparator ?? ' ') } : {};
        return tokenAnswer({ access_token: key, token_type: 'bearer', refresh_token: refreshToken, expires_in: expiresIn, ...scope });
      }, true));
    }
    // A revoke the client signs: its declared method and URL, answered 204 to the request the engine builds for one of the
    // kit's grants (each refresh token it issued) and the good client, as a token request is compared.
    const signed = entry.revoke !== undefined && 'client' in entry.revoke ? entry.revoke.client : undefined;
    if (signed !== undefined) {
      routes.push(route(signed.method ?? 'POST', target(new URL(filledBase(entry, { ...values, clientId }, signed.url))), '', async (_call, sent) => {
        const built = await Promise.all([...new Set(['kit-refresh', ...grantedTo.keys()])].map(refreshToken => captured(entry, fetch => revokeGrant(entry as Entry,
          { accessToken: key, refreshToken, client: { clientId, clientSecret }, values, fetch, appKey: KIT_APP_KEY }))));
        if (!built.includes(await signature(entry, sent))) return Response.json({ error: 'invalid_client' }, { status: 401 });
        return new Response(null, { status: 204 });
      }, true));
    }
  }
  // The second origin answers a request that carries the credential, a signature, a credential query, an entry's header,
  // an authorization or a cookie 400, and serves a download's bytes only at the address it issued for it (else 404).
  const bare = (request: Request) => (header === undefined || !request.headers.has(header[0]))
    && (signing === undefined || ![...request.headers.keys()].some(name => name === 'authorization' || name.startsWith('x-amz-')));
  const unheaded = (request: Request) => Object.keys(entry.http.headers ?? {}).every(name => !request.headers.has(name));
  if (Object.values(entry.operations ?? {}).some(op => op.result === 'bytes')) {
    routes.push([[], { method: 'GET', url: url => url.origin === DOWNLOADS, respond: request => {
      const bytes = downloads.get(request.url);
      return bare(request) && unheaded(request) && !['authorization', 'cookie'].some(name => request.headers.has(name))
        && query.every(([name]) => !new URL(request.url).searchParams.has(name))
        ? bytes === undefined ? Response.json({ error: 'not_found' }, { status: 404 }) : served(bytes) : Response.json({ error: 'credential_sent' }, { status: 400 });
    } }]);
  }
  // Stable: the more specific route first, and on a tie an operation beats identify. Where the callback carries a base
  // value, any other one on the base's origin is a company the grant was not given: 403.
  const foreign: Route[] = callbackNames(entry).length === 0 ? []
    : [{ url: url => url.origin === new URL(base()).origin, respond: () => Response.json({ error: 'forbidden' }, { status: 403 }) }];
  // A signed entry's provider checks the signature before the path: a request no route takes is refused first.
  const unrouted: Route[] = signing === undefined ? [] : [{ url: url => url.origin === new URL(base()).origin,
    respond: async request => (await unsigned(request) ? SIGNATURE_REFUSED() : written(Response.json({ error: 'not_found' }, { status: 404 }))) }];
  return [...routes.sort(([a], [b]) => moreSpecific(a, b)).map(([, route]) => route), ...foreign, ...unrouted];
}

/** The answer as sent to a HEAD: its status and headers, no body; any other as `written` writes it. */
const headless = async (request: Request, answer: Response, written: (response: Response) => Promise<Response>) => (request.method === 'HEAD' ? new Response(null, answer) : written(answer));

/** A value as XML, each key an element, a list's items its element repeated, a leaf its text escaped; nothing for an
 * absent value. */
const toXml = (value: unknown): string => Object.entries(value as Record<string, unknown>).flatMap(([name, inner]) => [inner].flat()
  .filter(item => item !== undefined && item !== null).map(item => `<${name}>${typeof item === 'object' ? toXml(item)
    : String(item as string | number | boolean).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</${name}>`)).join('');
const xmlAnswer = (value: unknown, { status, headers }: Response) => new Response(status >= 400 ? toXml({ Error: { Code: readPath(value, 'error') ?? 'error' } }) : toXml(value),
  { status, headers: [...[...headers].filter(([name]) => !['content-type', 'content-length'].includes(name)), ['content-type', 'application/xml']] });
const SIGNATURE_REFUSED = () => new Response('<Error><Code>SignatureDoesNotMatch</Code></Error>', { status: 403, headers: { 'content-type': 'application/xml' } });

/** Whether a request is signed as a `sigv4` entry declares it, checked as AWS's page says a provider checks one: its
 * `authorization` naming the kit's access key id, region and `s3` on the day of `x-amz-date`, that time within five
 * minutes of now, `x-amz-content-sha256` the received body's hash, `host`, `content-type` when received and every
 * `x-amz-*` received among the signed headers, and the signature recomputed from the request as received (its path and
 * query read as the provider reads them, decoded and encoded again; `host` its URL's), compared in constant time. */
function signedRight(signing: Signing, request: Request, body: Uint8Array): boolean {
  const url = new URL(request.url);
  // A provider reads `%2F` in a path's key as `/`, which no signature of the path as sent covers; and it signs the host
  // it received, so a `host` header other than the URL's authority signs another request.
  if (/%2f/iu.test(url.pathname) || (request.headers.has('host') && request.headers.get('host') !== url.host)) return false;
  try {
    canonicalize(url);
  } catch {
    return false;
  }
  // Each signed name a header name (RFC 9110's token), `;` between them.
  const [, accessKey, day, region, names = '', signature = ''] = /^AWS4-HMAC-SHA256 Credential=([^/,]+)\/(\d{8})\/([a-z0-9-]+)\/s3\/aws4_request, SignedHeaders=((?:[!#$%&'*+.^_`|~0-9A-Za-z-]+;)*[!#$%&'*+.^_`|~0-9A-Za-z-]+), Signature=([0-9a-f]{64})$/u
    .exec(request.headers.get('authorization') ?? '') ?? [];
  if (signature === '') return false; // no header to check: never a name read from it
  const date = request.headers.get('x-amz-date') ?? '';
  const at = Date.parse(date.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/u, '$1-$2-$3T$4:$5:$6Z'));
  const signed = names.split(';');
  const needed = ['host', ...[...request.headers.keys()].filter(name => name === 'content-type' || name.startsWith('x-amz-'))];
  const expected = signatureOf(signing.secret, date, `${day ?? ''}/${region ?? ''}/s3/aws4_request`, canonicalRequest(request.method, url, request.headers, signed));
  return accessKey === signing.accessKey && region === signing.region && day === date.slice(0, 8) && Math.abs(Date.now() - at) <= 300_000
    && request.headers.get('x-amz-content-sha256') === sha256(body) && needed.every(name => signed.includes(name))
    && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

/** What a request the engine signs sends that the fake compares: its Basic, its content type, the entry's own headers
 * and its body. */
const signature = async (entry: Entry, sent: Request) =>
  JSON.stringify([...['authorization', 'content-type', ...Object.keys(entry.http.headers ?? {})].map(name => sent.headers.get(name)), await sent.text()]);

/** What the engine's own request sends, read from a fetch that answers nothing; a no-op after. */
const captured = (entry: Entry, send: (fetch: typeof globalThis.fetch) => Promise<unknown>) => new Promise<string>((resolve, reject) => {
  send(async (input, init) => {
    resolve(await signature(entry, new Request(input, init)));
    throw new Error('captured');
  }).catch(reject);
});

/** The bytes every kit secret holds: a secret that decodes (base64, hex, Standard Webhooks') is their encoding. */
const KIT_SECRET = Buffer.from('kit-webhook-secret');
/** The kit's Ed25519 pair, the same on every call: a PKCS #8 prefix (RFC 8410) and a fixed 32-byte seed. */
const kitPair = () => createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'),
  createHash('sha256').update('kit').digest()]), format: 'der', type: 'pkcs8' });

/** The kit's RSA pair, made once and the same on every later call. */
let rsaPair: KeyPairKeyObjectResult | undefined;
const kitRsa = () => (rsaPair ??= generateKeyPairSync('rsa', { modulusLength: 2048 }));

/** A delivery signed as the webhook declares, for an app's webhook route: the secret to configure, and the request. The
 * kit chooses the secret (an Ed25519 pair's public key, an RSA public key as SPKI PEM or, with `keyId`, in a key set
 * under `kit-key` beside an Ed25519 decoy, a `user:password`, base64 or hex where the scheme decodes one).
 * The body holds `kit-delivery` at each body `deliveryId` path, or, with `each`, a list of two events at that path (or
 * as the body), each holding `kit-delivery-<n>` at those paths; `challenge` makes the handshake instead. */
export function fakeDelivery(webhook: Webhook, input: { url: string; body?: unknown; at?: number; challenge?: true }): { secret: string; request: Request } {
  const { at = Date.now() } = input;
  const url = new URL(input.url);
  const headers = new Headers({ 'content-type': 'application/json' });
  let body = structuredClone(input.body ?? {});
  const asked = input.challenge ? webhook.challenge : undefined;
  if (asked !== undefined) {
    const { when, echo } = asked;
    // The echo first, so a condition on the same field keeps its value there.
    if (typeof echo === 'string') write(body, echo, 'kit-challenge');
    if (typeof echo === 'object' && 'header' in echo) headers.set(echo.header, 'kit-challenge');
    if (typeof echo === 'object' && 'query' in echo) url.searchParams.set(echo.query, 'kit-challenge');
    // A value that holds every comparison `when` declares, at its body path or in its header; where that field also
    // supplies the echo, one the engine echoes.
    const echoed = when?.path === echo || (typeof echo === 'object' && 'header' in echo && when?.header === echo.header);
    const fits = (value: string) => value.startsWith(when?.startsWith ?? '') && value.toLowerCase().includes(when?.contains?.toLowerCase() ?? '')
      && (!echoed || echoable(value));
    const met = when?.equals ?? when?.in?.find(fits) ?? `${when?.startsWith ?? ''}kit-challenge${when?.contains ?? ''}`;
    if (when?.path !== undefined) write(body, when.path, met);
    if (when?.header !== undefined) headers.set(when.header, String(met));
  }
  const dedupe = webhook.deliveryId;
  if (dedupe !== undefined && 'header' in dedupe) headers.set(dedupe.header, 'kit-delivery');
  const [ids, each] = dedupe !== undefined && 'body' in dedupe ? [dedupe.body, dedupe.each] : [[], undefined];
  const marked = (into: unknown, id: string) => { for (const path of ids) write(into, path, id); return into; };
  const events = [1, 2].map(n => marked({}, `kit-delivery-${String(n)}`));
  // A handshake is no delivery of events: its body stays the challenge.
  if (each === undefined) marked(body, 'kit-delivery');
  else if (asked === undefined) {
    if (each === true) body = events;
    else write(body, each, events);
  }
  // A body time is written into the body it signs, in its unit.
  const stamp = webhook.kind === 'token' || webhook.kind === 'basic' || webhook.kind === 'standard' ? undefined : webhook.timestamp;
  if (stamp !== undefined && 'path' in stamp) write(body, stamp.path, stamp.unit === 'iso8601' ? new Date(at).toISOString() : stamp.unit === 'epochMs' ? at : Math.floor(at / 1000));
  // A query handshake is a GET with no body.
  const method = typeof asked?.echo === 'object' && 'query' in asked.echo ? 'GET' : 'POST';
  const raw = method === 'GET' ? '' : JSON.stringify(body);
  const secret = webhook.kind === 'basic' ? 'kit-user:kit-password' : webhook.kind === 'standard' ? `whsec_${KIT_SECRET.toString('base64')}`
    : webhook.kind === 'ed25519' ? Buffer.from(createPublicKey(kitPair()).export({ format: 'jwk' }).x ?? '', 'base64url').toString('hex')
      : webhook.kind === 'publicKey' ? (webhook.keyId === undefined ? kitRsa().publicKey.export({ type: 'spki', format: 'pem' }).toString()
        : JSON.stringify({ keys: [{ ...createPublicKey(kitPair()).export({ format: 'jwk' }), kid: 'kit-decoy' }, { ...kitRsa().publicKey.export({ format: 'jwk' }), kid: 'kit-key' }] }))
      : KIT_SECRET.toString(webhook.kind === 'hmac' ? webhook.secret ?? 'utf8' : 'utf8');
  // A Request copies its headers when it is made: made last.
  const delivery = () => ({ secret, request: new Request(url, { method, headers, ...(method === 'GET' ? {} : { body: raw }) }) });
  if (asked?.unsigned) return delivery();
  const seconds = String(Math.floor(at / 1000));
  if (webhook.kind === 'token') headers.set(webhook.header, secret);
  else if (webhook.kind === 'basic') headers.set('authorization', `Basic ${btoa(secret)}`);
  else if (webhook.kind === 'standard') {
    // The set an entry dedupes on, else Standard Webhooks' own; the id is the delivery's.
    const set = dedupe !== undefined && 'header' in dedupe && dedupe.header === 'svix-id' ? 'svix' : 'webhook';
    headers.set(`${set}-id`, 'kit-delivery');
    headers.set(`${set}-timestamp`, seconds);
    headers.set(`${set}-signature`, `v1,${createHmac('sha256', KIT_SECRET).update(`kit-delivery.${seconds}.${raw}`).digest('base64')}`);
  } else {
    const timestamp = stamp === undefined ? '' : stamp.unit === 'epochMs' ? String(at) : stamp.unit === 'iso8601' ? new Date(at).toISOString()
      : stamp.unit === 'httpDate' ? new Date(at).toUTCString() : seconds;
    if (stamp !== undefined && 'header' in stamp) headers.set(stamp.header, timestamp);
    if (webhook.kind === 'publicKey' && webhook.keyId !== undefined) headers.set(webhook.keyId, 'kit-key');
    const parts = new Map([['{body}', raw], ['{timestamp}', timestamp], ['{method}', method], ['{url}', url.href]]);
    const content = (webhook.signed ?? '{body}').split(/(\{body\}|\{timestamp\}|\{method\}|\{url\})/u).map(piece => parts.get(piece) ?? piece).join('');
    const signature = (key: Buffer) => (webhook.kind === 'ed25519' ? sign(null, Buffer.from(content), kitPair()).toString('hex')
      : webhook.kind === 'publicKey' ? sign(webhook.algorithm === 'rsa-sha512' ? 'sha512' : 'sha256', Buffer.from(content), kitRsa().privateKey).toString('base64')
      : (webhook.prefix ?? '') + createHmac(webhook.hash ?? 'sha256', key).update(content).digest(webhook.encoding ?? 'hex'));
    // With `between`, a wrong signature comes first: any one of the pieces may match.
    const wrong = webhook.kind === 'hmac' && webhook.between !== undefined ? [signature(Buffer.from('kit-wrong'))] : [];
    headers.set(webhook.header, webhook.kind !== 'hmac' || (webhook.part === undefined && webhook.between === undefined) ? signature(KIT_SECRET)
      : [...stamp !== undefined && 'part' in stamp ? [`${stamp.part}=${timestamp}`] : [],
        ...[...wrong, signature(KIT_SECRET)].map(one => (webhook.part === undefined ? one : `${webhook.part}=${one}`))].join(webhook.between ?? ','));
  }
  return delivery();
}

export function sequence(...responses: readonly (() => Response)[]): () => Response {
  let index = 0;
  return () => {
    const respond = responses[Math.min(index++, responses.length - 1)];
    if (!respond) throw new Error('sequence_empty');
    return respond();
  };
}

/** Expiring keys in this process's memory, their time read from `Date.now()`, so fake timers move it. */
export function memoryKeys(): Keys {
  const kept = new Map<string, { value: string; until: number }>();
  const live = (key: string) => {
    const row = kept.get(key);
    if (row && row.until <= Date.now()) kept.delete(key);
    return kept.get(key);
  };
  return {
    add(key, value, ttlSeconds) {
      if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1) return Promise.reject(new TypeError('ttl_invalid'));
      if (live(key)) return Promise.resolve(false);
      kept.set(key, { value, until: Date.now() + ttlSeconds * 1000 });
      return Promise.resolve(true);
    },
    take(key, value) {
      const row = live(key);
      if (!row || (value !== undefined && row.value !== value)) return Promise.resolve(null);
      kept.delete(key);
      return Promise.resolve(row.value);
    },
  };
}

/** The lock on `memoryKeys()`, as `lockFrom` builds it on any store: a lease that ends after its `ttlSeconds`. */
export function memoryLock(): WithLock {
  return lockFrom(memoryKeys());
}

export function openLock(): WithLock {
  return (_key, _ttlSeconds, work) => work();
}

/** Checks an app's `Keys` against what the lock (`lockFrom`) and a connect or a webhook route rely on, under keys of a
 * random prefix, so a shared database will do. It waits just over a second, on the real clock, for 1-second keys to
 * expire. A failure throws `checkKeys: <what broke>`. */
export async function checkKeys(keys: Keys): Promise<void> {
  const ok = (passed: boolean, message: string) => { if (!passed) throw new Error(`checkKeys: ${message}`); };
  const prefix = `check:${randomUUID()}:`;
  const key = (name: string) => prefix + name;
  ok(await keys.add(key('a'), 'first', 60), 'an add of a new key was refused');
  ok(!await keys.add(key('a'), 'second', 60), 'an add over a live key was kept');
  ok(await keys.take(key('a'), 'second') === null, 'a take with another value got the key');
  ok(await keys.take(key('a'), '') === null, 'a take of the empty value got another value'); // a webhook's handled mark
  ok(await keys.take(key('a'), 'first') === 'first', 'a take with the kept value did not get it');
  ok(await keys.take(key('a')) === null, 'a key was taken twice');
  ok(await keys.add(key('b'), 'b', 60) && await keys.add(key('c'), 'c', 60), 'an add of a new key was refused');
  ok(await keys.take(key('b')) === 'b' && await keys.take(key('c')) === 'c', 'one key changed another');
  for (const [name, value] of [['a:b/c', 'x:y/z'], ['ключ ✓ 🔑', 'значение ✓ 🔑'], ['empty', '']] as const) {
    ok(await keys.add(key(name), value, 60), 'an add of a new key was refused');
    ok(!await keys.add(key(name), 'other', 60), `an add over the live key ${name} was kept`);
    ok(await keys.take(key(name)) === value, `the key ${name} and its value did not round trip`);
  }
  const long = key('k'.repeat(511 - prefix.length));
  ok(await keys.add(`${long}a`, 'v'.repeat(8192), 60) && await keys.add(`${long}A`, 'other', 60),
    'two 512-character keys differing only in the case of their last letter were one');
  ok(await keys.take(`${long}a`) === 'v'.repeat(8192) && await keys.take(`${long}A`) === 'other',
    'a 512-character key and its 8 KiB value did not round trip');
  const adds = await Promise.all(Array.from({ length: 8 }, (_, index) => keys.add(key('race'), String(index), 60)));
  ok(adds.filter(Boolean).length === 1, 'adds at once kept a key more or fewer than once');
  const takes = await Promise.all(Array.from({ length: 8 }, () => keys.take(key('race'))));
  ok(takes.filter(found => found !== null).length === 1, 'takes at once got the value more than once, or never');
  ok(await keys.add(key('race'), 'kept', 60), 'an add of a new key was refused');
  const matching = await Promise.all(Array.from({ length: 8 }, () => keys.take(key('race'), 'kept')));
  ok(matching.filter(found => found !== null).length === 1, 'takes of the kept value at once got it more than once, or never');

  const lock = lockFrom(keys);
  const nested = await lock(key('lock'), 60, async () => ({
    second: await lock(key('lock'), 60, () => Promise.resolve('in')),
  }));
  ok(typeof nested === 'object' && nested.second === 'busy', 'a second holder got in while the first held the lock');
  ok(await lock(key('lock'), 60, () => Promise.resolve('result')) === 'result', 'the lock did not run its work or was not released');
  const failure = new Error('work failed');
  ok(await lock(key('lock'), 60, () => Promise.reject(failure)).catch((error: unknown) => error) === failure,
    'the lock did not rethrow its work\'s error');
  ok(await lock(key('lock'), 60, () => Promise.resolve('freed')) === 'freed', 'the lock was not released after its work threw');

  // One wait serves both: the keys added for a second, and a lease of a second its work outlives. A 1-second key is
  // asserted live only by the call right after its add, so a store answering each call well under a second passes.
  ok(await keys.add(key('old'), 'old', 1), 'an add of a new key was refused');
  ok(!await keys.add(key('old'), 'other', 60), 'an add over a live key was kept');
  ok(await keys.add(key('old-take'), 'old', 1) && await keys.add(key('kept'), 'kept', 60), 'an add of a new key was refused');
  let entered = () => {};
  const secondIn = new Promise<boolean>(resolve => { entered = () => { resolve(true); }; });
  let open = () => {};
  const gate = new Promise<void>(resolve => { open = resolve; });
  let second: Promise<unknown> = Promise.resolve();
  const first = await lock(key('lease'), 1, async () => {
    await new Promise(resolve => { setTimeout(resolve, 1100); });
    second = lock(key('lease'), 60, async () => { entered(); await gate; return 'second'; });
    return Promise.race([secondIn, second.then(() => false)]);
  });
  ok(await keys.take(key('kept')) === 'kept', 'a key of 60 seconds was gone after one');
  ok(await keys.take(key('old-take')) === null, 'an expired key was taken');
  ok(await keys.add(key('old'), 'new', 60), 'an add over an expired key was refused');
  ok(first === true, 'a lease past its time kept a second holder out');
  ok(await lock(key('lease'), 60, () => Promise.resolve('third')) === 'busy',
    'a holder whose lease had expired freed the next holder\'s');
  open();
  ok(await second === 'second', 'the second holder did not run its work');
  await keys.take(key('old'));
}

/** Checks an app's `ConnectionStore` against what the handler and `accessToken` rely on, under random ids, tenants and
 * owners, removing every connection it inserted, so a shared database will do. A failure throws
 * `checkConnectionStore: <what broke>`. */
export async function checkConnectionStore(store: ConnectionStore): Promise<void> {
  const { connections, tenantKeys } = store;
  const ok: (passed: unknown, message: string) => asserts passed = (passed, message) => {
    if (!passed) throw new Error(`checkConnectionStore: ${message}`);
  };
  const run = randomUUID();
  const sealed = (text: string): Sealed => ({ ciphertext: Buffer.from(text).toString('base64'), iv: 'AQEBAQEBAQEBAQEB',
    authTag: 'AgICAgICAgICAgICAgICAg==', kekVersion: 2, dekVersion: 3, format: 2 });
  const connection = (change: Partial<NewConnection> = {}): NewConnection => ({ id: randomUUID(), tenantId: `${run}:tenant`,
    ownerId: `${run}:owner`, provider: 'check', kind: 'key', account: { id: 'account', name: 'Account' }, values: { host: 'check.example' },
    accountKey: `${run}:account`, sealed: sealed('first'), ...change });
  const inserted: NewConnection[] = [];
  const insert = (row: NewConnection) => { inserted.push(row); return connections.insert(row); };
  const hidden = (row: object) => !['sealed', 'version', 'accountKey'].some(name => name in row);
  const removeAll = () => Promise.all(inserted.map(row => connections.remove(row.id, row.tenantId, row.ownerId)));
  try {
    const first = connection();
    // Compared against this copy: a store keeping the rows it was given would carry a change made through them into `first`.
    const firstShown = shown(first);
    const answer = await insert(first);
    ok(answer.id === first.id, 'an insert of a new connection did not answer its own id');
    const read = await connections.read(first.id);
    ok(read?.tenantId === first.tenantId && read.version === answer.version && isDeepStrictEqual(read.sealed, sealed('first')),
      'the secret round trip changed a field');
    read.sealed.ciphertext = 'changed';
    ok(isDeepStrictEqual((await connections.read(first.id))?.sealed, sealed('first')), 'a read answered the stored row, not a copy');
    const got = await connections.get(first.id);
    ok(got !== null && hidden(got), 'get answered the sealed secret, the version or the account key');
    ok(isDeepStrictEqual(got, firstShown), 'the connection round trip changed a field');
    (got.values as Record<string, unknown>).host = 'changed';
    ok(isDeepStrictEqual(await connections.get(first.id), firstShown), 'a get answered the stored row, not a copy');

    ok(await connections.replace(first.id, sealed('second'), answer.version), 'a replace at the current version was refused');
    const moved = await connections.read(first.id);
    ok(moved && moved.version > answer.version, 'a replace did not move the version');
    ok(moved.tenantId === first.tenantId && isDeepStrictEqual(moved.sealed, sealed('second')), 'the replaced secret round trip changed a field');
    ok(!await connections.replace(first.id, sealed('stale'), answer.version), 'a replace at an old version was accepted');
    ok(isDeepStrictEqual(await connections.read(first.id), moved), 'a stale replace changed the secret');

    const again = connection({ sealed: sealed('again'), account: { id: 'account', name: 'Renamed' } });
    const kept = await insert(again);
    ok(kept.id === first.id && await connections.get(again.id) === null, 'an insert of a kept account added a row');
    ok(kept.version === moved.version, 'an insert of a kept account answered another version than its row\'s');
    ok(isDeepStrictEqual(await connections.read(first.id), moved) && isDeepStrictEqual(await connections.get(first.id), firstShown),
      'an insert of a kept account changed its secret or its row');
    const raced = await Promise.all(['left', 'right'].map(text => connections.replace(first.id, sealed(text), moved.version)));
    const won = await connections.read(first.id);
    ok(raced.filter(Boolean).length === 1 && won !== null && won.version > moved.version && isDeepStrictEqual(won.sealed, sealed(raced[0] ? 'left' : 'right')),
      'two replaces at one version both won, or the version or the secret is not the winner\'s');
    const loose = [connection({ accountKey: null, kind: 'oauth2', account: null }), connection({ accountKey: null, kind: 'token', account: null })];
    for (const row of loose) {
      ok((await insert(row)).id === row.id, 'an insert with no account key matched a kept connection');
      ok(isDeepStrictEqual(await connections.get(row.id), shown(row)), 'a kind or a null account did not round trip');
    }
    // Ids are case-sensitive: a tenant, an owner or an account key differing in case alone is another.
    const others = [connection({ tenantId: `${run}:other-tenant` }), connection({ ownerId: `${run}:other-owner` }), connection({ tenantId: `${run}:Tenant` }),
      connection({ ownerId: `${run}:Owner` }), connection({ provider: 'check-other' }), connection({ accountKey: `${run}:other-account` }),
      connection({ accountKey: `${run}:Account` })];
    for (const row of others) ok((await insert(row)).id === row.id, 'an insert matched another tenant\'s, owner\'s, provider\'s or account\'s connection');
    const racing = Array.from({ length: 8 }, () => connection({ accountKey: `${run}:race` }));
    const winners = new Set((await Promise.all(racing.map(insert))).map(({ id }) => id));
    ok(winners.size === 1, 'inserts at once of one account answered more than one connection');

    const mine = await connections.list(first.tenantId, first.ownerId);
    ok(mine.every(hidden), 'list answered the sealed secret, the version or the account key');
    const expected = [first, ...loose, ...others.slice(4)].map(({ id }) => id).concat([...winners]);
    ok(mine.every(row => expected.includes(row.id)), 'list answered another owner\'s or tenant\'s connection');
    ok(isDeepStrictEqual(mine.map(({ id }) => id), expected) && isDeepStrictEqual(mine[0], firstShown),
      'list did not answer oldest first, or changed or left out a connection');
    (mine[0]?.values as Record<string, unknown>).host = 'changed';
    ok(isDeepStrictEqual((await connections.list(first.tenantId, first.ownerId))[0], firstShown), 'a list answered the stored rows, not copies');

    for (const [tenantId, ownerId] of [[`${run}:other-tenant`, first.ownerId], [first.tenantId, `${run}:other-owner`], [`${run}:Tenant`, first.ownerId],
      [first.tenantId, `${run}:Owner`]] as const) {
      ok(!await connections.remove(first.id, tenantId, ownerId) && await connections.get(first.id) !== null,
        `a remove by another tenant or owner deleted connection ${first.id}`);
    }
    ok(await connections.remove(first.id, first.tenantId, first.ownerId), 'a remove of the owner\'s connection was refused');
    ok(await connections.get(first.id) === null && await connections.read(first.id) === null, 'a removed connection was still there');
    ok(!await connections.remove(first.id, first.tenantId, first.ownerId), 'a connection was removed twice');
    const after = connection();
    ok((await insert(after)).id === after.id, 'an insert of a removed account matched it');
  } catch (error) {
    // The rule broken is the one to report; a cleanup failing after it would hide it.
    await removeAll().catch(() => undefined);
    throw error;
  }
  await removeAll();

  const tenantId = `${run}:tenant-key`;
  ok(await tenantKeys.read(tenantId) === null, 'a fresh tenant already has a key');
  const [one, two] = await Promise.all([tenantKeys.insert(tenantId, sealed('key')), tenantKeys.insert(tenantId, sealed('other key'))]);
  ok(isDeepStrictEqual(one, two), 'two inserts returned different keys');
  ok([sealed('key'), sealed('other key')].some(candidate => isDeepStrictEqual(one.wrapped, candidate)),
    'the winning tenant key did not match an inserted candidate');
  ok(isDeepStrictEqual(await tenantKeys.read(tenantId), one), 'the inserted tenant-key round trip changed a field');
  const rewrapped = { ...sealed('rewrapped'), kekVersion: 4 };
  ok(await tenantKeys.replace(tenantId, rewrapped, one.version), 'a tenant-key replace at the current version was refused');
  const changed = await tenantKeys.read(tenantId);
  ok(changed && changed.version > one.version, 'a tenant-key replace did not move the version');
  ok(isDeepStrictEqual(changed.wrapped, rewrapped), 'the replaced tenant-key round trip changed a field');
  ok(!await tenantKeys.replace(tenantId, sealed('key'), one.version), 'a tenant-key replace at an old version was accepted');
  ok(isDeepStrictEqual(await tenantKeys.read(tenantId), changed), 'a stale replace changed the tenant key');
}
