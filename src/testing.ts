import { createHash, createHmac, createPrivateKey, createPublicKey, generateKeyPairSync, randomUUID, sign, timingSafeEqual, type KeyPairKeyObjectResult } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { lookupNames } from './account.js';
import type { Entry, Operation, Shape, Value, Values, Webhook } from './catalogue.js';
import { lockFrom, paceError, type Keys, type WithLock } from './credentials.js';
import { callBase, credentialOf, crlf, filledBase, filledHeaders, oauthHeaders } from './http.js';
import { formBasic, requestToken, revokeGrant, type OAuthClient } from './oauth.js';
import { callbackNames, echoable, fill, isLiteral, isRecord, namedHosts, oauthUrls, optionalRecords, parseJson, placeholders, readPath, secretFields, setOwn, textOf } from './rules.js';
import { canonicalize, canonicalRequest, sha256, signatureOf, type Signing } from './sigv4.js';
import type { Connection, ConnectionStatus, ConnectionStore, NewConnection, Sealed, TenantKey } from './vault.js';

const shown = ({ id, tenantId, ownerId, provider, kind, account, values, unverified, status = 'active', lastError = null, lastRefreshedAt = null }: Connection): Connection =>
  structuredClone({ id, tenantId, ownerId, provider, kind, account, values, ...unverified && { unverified }, status, lastError, lastRefreshedAt });

export function memoryStore(): ConnectionStore {
  const rows = new Map<string, NewConnection & { version: number; authorizedAt: number; status: ConnectionStatus; lastError: string | null; lastRefreshedAt: string | null; webhook?: Sealed }>();
  const accounts = new Map<string, string>();
  const accountOf = (row: NewConnection) => (row.accountKey === null ? null : JSON.stringify([row.tenantId, row.ownerId, row.provider, row.accountKey]));
  const tenantKeys = new Map<string, { wrapped: TenantKey; version: number }>();
  return {
    connections: {
      read(id) {
        const row = rows.get(id);
        return Promise.resolve(row ? structuredClone({ tenantId: row.tenantId, sealed: row.sealed, version: row.version }) : null);
      },
      replace(id, sealed, expected, reconnect) {
        const row = rows.get(id);
        if (!row || row.version !== expected) return Promise.resolve(false);
        rows.set(id, { ...row, sealed: structuredClone(sealed), status: 'active', lastError: null, lastRefreshedAt: new Date().toISOString(),
          ...reconnect && { authorizedAt: performance.timeOrigin + performance.now(), unverified: reconnect.unverified }, version: row.version + 1 });
        return Promise.resolve(true);
      },
      insert(row) {
        const account = accountOf(row);
        const kept = account === null ? undefined : rows.get(accounts.get(account) ?? '');
        if (kept) return Promise.resolve({ id: kept.id, version: kept.version });
        rows.set(row.id, { ...structuredClone(row), version: 1, authorizedAt: performance.timeOrigin + performance.now(), status: 'active', lastError: null, lastRefreshedAt: null });
        if (account !== null) accounts.set(account, row.id);
        return Promise.resolve({ id: row.id, version: 1 });
      },
      get: id => Promise.resolve(rows.has(id) ? shown(rows.get(id) as Connection) : null),
      list: (tenantId, ownerId) => Promise.resolve([...rows.values()].filter(row => row.tenantId === tenantId && row.ownerId === ownerId).map(shown)),
      withAccount: (provider, accountId) => Promise.resolve([...rows.values()].filter(row => row.provider === provider && row.account?.id === accountId).map(shown)),
      webhook: {
        read: id => Promise.resolve(structuredClone(rows.get(id)?.webhook ?? null)),
        write(id, sealed, replace) {
          const row = rows.get(id);
          if (!row || (row.webhook && !replace)) return Promise.resolve(false);
          rows.set(id, { ...row, webhook: structuredClone(sealed) });
          return Promise.resolve(true);
        },
      },
      reseal(id, from, to) {
        const row = rows.get(id), [sealed, webhook] = [row?.sealed, row?.webhook].map(kept => isDeepStrictEqual(kept, from));
        if (!row || (!sealed && !webhook)) return Promise.resolve(false);
        rows.set(id, { ...row, ...sealed && { sealed: structuredClone(to) }, ...webhook && { webhook: structuredClone(to) } });
        return Promise.resolve(true);
      },
      all: (after, limit, tenantId) => Promise.resolve([...rows.values()].filter(row => (after === null || row.id > after) && (tenantId === undefined || row.tenantId === tenantId)).sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, limit).map(shown)),
      remove(id, tenantId, ownerId, { expectedVersion, authorizedBy } = {}) {
        const row = rows.get(id);
        if (!row || row.tenantId !== tenantId || row.ownerId !== ownerId
          || (expectedVersion !== undefined && expectedVersion !== row.version)
          || (authorizedBy !== undefined && (!Number.isFinite(authorizedBy) || row.authorizedAt > authorizedBy))) return Promise.resolve(false);
        rows.delete(id);
        const account = accountOf(row);
        if (account !== null) accounts.delete(account);
        return Promise.resolve(true);
      },
      setStatus(id, status, error, expected) {
        const row = rows.get(id);
        if (!row || (expected !== undefined && row.version !== expected)) return Promise.resolve(false);
        rows.set(id, { ...row, status, lastError: error });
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
      list: () => Promise.resolve([...tenantKeys.keys()].sort()),
    },
  };
}

export type Route = { method?: string; url: string | RegExp | ((url: URL) => boolean); respond: (request: Request) => Response | Promise<Response> };
export type RecordedCall = { method: string; url: string; headers: Record<string, string>; body: string; bytes: Uint8Array };

export function respondFrom(routes: readonly Route[]): (request: Request) => Promise<Response | null> {
  return async request => {
    const url = new URL(request.url);
    const route = routes.find(r => (!r.method || r.method.toUpperCase() === request.method) && (
      typeof r.url === 'function' ? r.url(url) : typeof r.url === 'string' ? r.url === `${url.origin}${url.pathname}` : new RegExp(r.url).test(request.url)));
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

export type FakeCall = { url: string; path: Readonly<Record<string, string>>; query: Readonly<Record<string, string>>; body: unknown;
  headers: Readonly<Record<string, string>>; bytes: Uint8Array };
type Answer = (call: FakeCall) => unknown;

const DOWNLOADS = 'https://download.kit.test';
const KIT_BYTES = new TextEncoder().encode('kit-bytes');
const KIT_APP_KEY = 'kit-app-key';
const served = (bytes: Uint8Array) => new Response(bytes, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(bytes.length) } });
const objectOf = (op: Operation, call: FakeCall) => JSON.stringify([...Object.values(call.path), ...Object.entries(op.params ?? {})
  .filter(([name, param]) => param.in === 'query' && !isLiteral(param.type) && Object.hasOwn(call.query, name)).map(([name]) => call.query[name])]);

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

const target = (url: URL) => `${url.origin}${url.pathname === '/' ? '' : url.pathname}`;
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/gu, '\\$&');
const literal = (part: string) => escaped(new URL(`https://x/_${part}`).pathname.slice(2));
const specificity = (template: string) => template.split('/').map(segment => (placeholders(segment).length > 0 ? 1 : 0));
const moreSpecific = (a: readonly number[], b: readonly number[]) => {
  const at = a.findIndex((segment, index) => segment !== b[index]);
  return at === -1 || at >= b.length ? a.length - b.length : (a[at] ?? 0) - (b[at] ?? 0);
};

function put(into: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> {
  const [head = '', ...rest] = path.split('.');
  const inner = into[head];
  if (!Object.hasOwn(into, head)) setOwn(into, head, rest.length === 0 ? value : put({}, rest.join('.'), value));
  else if (rest.length > 0 && typeof inner === 'object' && inner !== null) put(inner as Record<string, unknown>, rest.join('.'), value);
  return into;
}

function write(into: unknown, path: string, value: unknown): void {
  const object = into as Record<string, unknown>;
  const [head = '', ...rest] = path.split('.');
  if (rest.length === 0 || Object.hasOwn(object, path)) { setOwn(object, path, value); return; }
  if (!Object.hasOwn(object, head) || typeof object[head] !== 'object' || object[head] === null) setOwn(object, head, {});
  write(object[head], rest.join('.'), value);
}

function sample(shape: Shape, n: number): unknown {
  if (Array.isArray(shape)) return [sample((shape as readonly [Shape])[0], n)];
  if (typeof shape === 'object') return Object.fromEntries(Object.entries(shape).map(([key, inner]) => [key.replace(/\?$/u, ''), sample(inner, n)]));
  if (isLiteral(shape)) return shape;
  return shape === 'integer' || shape === 'number' ? n : shape === 'boolean' ? true : `kit-${String(n)}`;
}

function literalsHeld(shape: Shape, value: unknown): number {
  if (typeof shape !== 'object') return isLiteral(shape) ? (value === shape ? 1 : -1) : 0;
  const held = Array.isArray(shape) ? (Array.isArray(value) ? value : [undefined]).map(item => literalsHeld((shape as readonly [Shape])[0], item))
    : Object.entries(shape).map(([key, inner]) => {
      const found = readPath(value, key.replace(/\?$/u, ''));
      return found === undefined ? (key.endsWith('?') ? 0 : -1)
        : found === null && (key.endsWith('?') || (typeof inner === 'string' && !isLiteral(inner))) ? 0 : literalsHeld(inner, found);
    });
  return held.includes(-1) ? -1 : held.reduce((sum, count) => sum + count, 0);
}

const answerPaths = (value: Value | undefined) => {
  const paths = value === undefined ? [] : lookupNames({ identify: { id: value } })
    .filter(name => !name.startsWith('tokenAnswer.') && !name.startsWith('connection.') && !name.startsWith('callback.'));
  return typeof value === 'string' && value.includes('{') ? paths : paths.slice(0, 1);
};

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

export function fakeProvider<const E extends Entry>(entry: E, data: { key: string; values?: Values; account?: unknown; client?: OAuthClient<E>; code?: string;
  expiresIn?: number; operations?: E extends { operations: infer O } ? { [K in keyof O]?: Answer } : Record<string, never> }): Route[] {
  const { key, code = 'kit-code', expiresIn = 3600 } = data;
  const { request: identify, id, name } = entry.identify ?? {};
  const pairs = [...answerPaths(id).map(path => [path, 'kit-account'] as const), ...answerPaths(name).map(path => [path, 'kit-name'] as const),
    ...Object.entries(entry.save ?? {}).flatMap(([saved, value]) => answerPaths(value).map(path => [path, `kit-${saved}`] as const))];
  const identified = (into: Record<string, unknown> = {}) => (data.account === undefined
    ? pairs.reduce((answer, [path, value]) => put(answer, path, value), into) : { ...into, ...data.account as object });
  const values: Values = { ...Object.fromEntries(Object.entries(entry.save ?? {}).map(([saved, value]): [string, unknown] => [saved, readPath(identified(), answerPaths(value)[0] ?? '')])
    .filter(([, value]) => value !== undefined)), ...Object.fromEntries(callbackNames(entry).map(name => [name, `kit-${name}`])), ...data.values };
  const { clientId, clientSecret = 'kit-secret' }: { clientId: string; clientSecret?: string } = data.client ?? { clientId: 'kit-client' };
  const operations = (data.operations ?? {}) as Readonly<Record<string, Answer | undefined>>;
  const files = new Map<string, Uint8Array>();
  const downloads = new Map<string, Uint8Array>();
  const [auth] = entry.auth;
  const { header, query = [] } = credentialOf(entry, auth.kind === 'token' ? 'kit-token' : key, values);
  const sigv4 = auth.send !== undefined && 'sigv4' in auth.send ? auth.send.sigv4 : undefined;
  const signing = sigv4 && { accessKey: fill(sigv4.accessKey, name => values[name], entry.id), region: fill(sigv4.region, name => values[name], entry.id),
    service: sigv4.service, secret: key };
  const unsigned = async (request: Request) => signing !== undefined && !signedRight(signing, request, new Uint8Array(await request.clone().arrayBuffer()));
  const base = (url?: string) => target(new URL(filledBase(entry, values, url)));
  const written = async (response: Response) => (entry.http.xml === true && response.headers.get('content-type')?.startsWith('application/json') === true
    ? xmlAnswer(await response.json(), response) : response);
  const forms = new WeakSet<FakeCall>();
  const carrying = new WeakSet<FakeCall>();
  const rawFile = (call: FakeCall) => (carrying.has(call) ? call.bytes : undefined);
  const savedIn = (template: string) => placeholders(template).some(name => Object.hasOwn(entry.save ?? {}, name));
  const filledHeader = Object.entries(entry.http.headers ?? {}).filter(([name, template]) => name.toLowerCase() !== 'content-type' && placeholders(template).length > 0
    && !(savedIn(template) && placeholders(template).some(name => values[name] === undefined)))
    .map(([name, template]) => [name, new Headers(filledHeaders({ ...entry, http: { ...entry.http, headers: { [name]: template } } }, values, false, clientId, KIT_APP_KEY)).get(name), savedIn(template)] as const);

  const route = (method: string, at: string, path: string, answer: (call: FakeCall, sent: Request) => unknown, open = false, operation = false,
    wide: readonly string[] = []): [number[], Route] => {
    const template = (path === '' && at.endsWith('/') ? '/' : path.split('?')[0] ?? '').replace(/^\/$/u, at === new URL(at).origin ? '' : '/');
    const names = placeholders(template);
    const segment = '(?:(?!%2[fF])[^/])+';
    const pattern = new RegExp(`^${escaped(at.replace(/\/$/u, ''))}${template.split(/\{[^{}]+\}/u).map(literal)
      .reduce((joined, part, index) => `${joined}(${wide.includes(names[index - 1] ?? '') ? `${segment}(?:/${segment})*` : '[^/]+'})${part}`)}$`, 'u');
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
      const boundary = /^multipart\/form-data; boundary=(.+)$/u.exec(type)?.[1];
      const carried = request.body !== null;
      const bytes = new Uint8Array(await request.clone().arrayBuffer());
      const parts = boundary === undefined ? undefined : partsOf(bytes, boundary);
      const text = parts === undefined ? new TextDecoder().decode(bytes) : '';
      const json = parseJson(text);
      const form = parts === undefined && json === undefined && type.toLowerCase().startsWith('application/x-www-form-urlencoded');
      const call = { url: url.href, path: Object.fromEntries(names.map((name, at) => [name, decodeURIComponent(params[at] ?? '')])),
        query: Object.fromEntries(url.searchParams), body: parts ?? (form ? Object.fromEntries(new URLSearchParams(text)) : json),
        headers: Object.fromEntries(request.headers), bytes };
      if (parts !== undefined || form) forms.add(call);
      if (carried) carrying.add(call);
      const value = await answer(call, request);
      return value instanceof Response ? value : value === undefined ? Response.json({ error: 'not_found' }, { status: 404 }) : Response.json(value);
    })(), written) }];
  };

  const derived = (op: Operation): Answer => call => {
    const shape = op.paging === undefined ? undefined : entry.paging?.[op.paging];
    if (op.result === 'bytes') {
      const location = `${DOWNLOADS}${new URL(call.url).pathname}?kit-download=${String(downloads.size)}`;
      downloads.set(location, files.get(objectOf(op, call)) ?? files.get('[]') ?? KIT_BYTES);
      return op.link === undefined ? new Response(null, { status: 302, headers: { location } }) : Response.json(op.link === true ? location : put({}, op.link, location));
    }
    if ('method' in op && op.method === 'HEAD') return new Response(null, { headers: Object.entries(sample(op.result ?? {}, 1) as object).map(([name, value]) => [name, String(value)]) });
    if (shape === undefined) return sample(op.result ?? {}, 1);
    const send = 'send' in shape ? shape.send : undefined;
    const sent = send === undefined ? undefined : 'query' in send ? call.query[send.query] : readPath(call.body, 'body' in send ? send.body : `variables.${send.variables}`);
    if (sent !== undefined && textOf(sent) !== String(shape.first) && Object.entries(op.params ?? {})
      .some(([name, param]) => param.firstPage && Object.hasOwn(Object(param.in === 'query' ? call.query : call.body) as object, name))) return Response.json({ error: 'invalid_request' }, { status: 400 });
    const next = new URL(call.url);
    const quiet = op.noContent !== undefined;
    const listed = shape.kind === 'page' || shape.kind === 'offset' || shape.kind === 'last';
    const sparse = !listed && optionalRecords(op) !== undefined;
    const linked = Number(next.searchParams.get('kit-page') ?? 1);
    next.searchParams.set('kit-page', String(quiet || sparse ? linked + 1 : 2));
    const n = shape.kind === 'offset' ? Number(sent ?? 0) - (shape.first ?? 0) + 1 : shape.kind === 'linkHeader' || shape.kind === 'nextUrl' ? linked
      : sent === undefined ? 1 : shape.kind === 'cursor' ? (sent === 'kit-cursor-3' ? 3 : 2) : Number((textOf(sent) ?? '').replace(/^kit-/u, '')) + (shape.kind === 'page' && !shape.zeroBased ? 0 : 1);
    if (quiet && n > 2) return new Response(null, { status: 204 });
    const goesOn = n === 1 || quiet || (sparse && n === 2);
    const body = sample(op.result ?? (op.records === undefined ? (listed ? ['unknown'] : {}) : put({}, op.records, ['unknown']) as Shape), n);
    let at: unknown = body;
    for (const key of op.records?.split('.') ?? []) {
      while (Array.isArray(at) && /^[1-9]\d*$/u.test(key) && at.length <= Number(key)) at.push(structuredClone(at[0]));
      at = readPath(at, key);
    }
    const records = op.records === undefined ? body : readPath(body, op.records);
    if (shape.kind === 'last' && Array.isArray(records)) for (const record of records) if (readPath(record, shape.next) === undefined) write(record, shape.next, `kit-${String(n)}`);
    if (shape.kind === 'cursor') write(body, shape.next, goesOn ? (n === 1 ? 'kit-cursor' : 'kit-cursor-3') : entry.http.xml ? undefined : '');
    if ('more' in shape) write(body, shape.more, goesOn);
    const total = shape.kind === 'page' || shape.kind === 'offset' ? shape.total : undefined;
    if (total !== undefined) write(body, 'pages' in total ? total.pages : total.entries, 2);
    if (shape.kind === 'nextUrl') write(body, shape.next, goesOn || (shape.more !== undefined && n === 2) ? next.href : null);
    if (listed && n > 2) return op.records === undefined ? [] : (write(body, op.records, []), body);
    if (sparse && n > 2) write(body, op.records ?? '', undefined);
    return shape.kind === 'linkHeader' && goesOn ? Response.json(body, { headers: { link: `<${next.href}>; rel="next"` } }) : body;
  };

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

  const whole = (op: Operation, answer: Answer): Answer => call => {
    const param = Object.values(op.params ?? {}).find(each => each.in === 'body' && each.type === 'bytes');
    if (param === undefined) return answer(call);
    const file = rawFile(call);
    if (file === undefined && param.required) return Response.json({ error: 'invalid_request' }, { status: 400 });
    if (file !== undefined) files.set(objectOf(op, call), file);
    return answer(call);
  };

  const bodied = (json: true | undefined, answer: Answer): Answer => call =>
    json && (forms.has(call) || !isRecord(call.body)) ? Response.json({ error: 'invalid_request' }, { status: 400 }) : answer(call);

  const saved = new Map(Object.entries(entry.save ?? {}).flatMap(([name, read]) => [read].flat().map(path => [path, values[name]] as const)));
  const tokenAnswer = (answer: Record<string, unknown>) => lookupNames(entry).filter(read => read.startsWith('tokenAnswer.'))
    .reduce((into, read) => put(into, read.slice('tokenAnswer.'.length), saved.get(read) ?? `kit-${read.slice('tokenAnswer.'.length)}`), answer);
  const routes: [number[], Route][] = [];
  const graphql: [at: string, query: string, answer: Answer, op?: Operation][] = [];
  const paths: [at: string, method: string, path: string, op: Operation, answer: Answer][] = [];
  const identifyQuery = new URL(`https://kit.test${identify?.path ?? ''}`).searchParams;
  for (const [name, value] of Object.entries(identify?.query ?? {})) identifyQuery.set(name, value);
  for (const [id, op] of Object.entries(entry.operations ?? {})) {
    const own = (Object.hasOwn(operations, id) ? operations[id] : undefined) ?? whole(op, parted(op, derived(op)));
    const onIdentify = identify !== undefined && identify.base === op.base && ('graphql' in op ? op.graphql === identify.graphql
      : identify.graphql === undefined && (op.method ?? 'GET') === (identify.method ?? 'GET') && op.path === (identify.path ?? ''));
    const answer: Answer = call => bodied(op.json ?? (onIdentify && new URL(call.url).searchParams.toString() === identifyQuery.toString() ? identify.json : undefined),
      onIdentify ? async call => {
        const value = await own(call);
        return isRecord(value) && !(value instanceof Response) ? identified(structuredClone(value)) : value;
      } : own)(call);
    if ('graphql' in op) graphql.push([base(callBase(entry, op).baseUrl), op.graphql, answer, op]);
    else paths.push([base(callBase(entry, op).baseUrl), op.method ?? 'GET', op.path, op, answer]);
  }

  const fit = (op: Operation, call: FakeCall) => {
    const params = Object.entries(op.params ?? {});
    const args = params.map(([name, param]) => {
      const found = param.in === 'path' || param.in === 'query' ? readPath(call[param.in], name)
        : param.in === 'header' ? readPath(call.headers, name.toLowerCase())
        : param.in === 'variables' ? readPath(readPath(call.body, 'variables'), name)
        : param.in === 'body' && param.type === 'bytes' ? rawFile(call)
        : param.in === 'body' && param.whole ? call.body
        : (param.in === 'form') === forms.has(call) ? readPath(call.body, name) : undefined;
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

  const identifyAnswer = bodied(identify?.json, () => data.account ?? identified());
  const same = (at: string, method: string, path: string) => ([a, m, p]: (typeof paths)[number]) => a === at && m === method && p === path;
  for (const [at, method, path] of paths.filter(([at, method, path], index) => paths.findIndex(same(at, method, path)) === index)) {
    const identifies = identify !== undefined && identify.graphql === undefined && at === base(callBase(entry, identify).baseUrl)
      && method === (identify.method ?? 'GET') && path === (identify.path ?? '');
    routes.push(route(method, at, path, call => {
      const candidates = paths.filter(same(at, method, path)).map(([, , , op, answer]) => [...fit(op, call), answer] as const);
      const [held, , answer] = candidates.reduce((best, next) => (next[0] > best[0] || (next[0] === best[0] && next[1] > best[1]) ? next : best));
      const own = identifies && new URL(call.url).searchParams.toString() === identifyQuery.toString() && Buffer.from(call.bytes).equals(Buffer.from(identify.json ? '{}' : ''));
      return held >= 0 ? answer(call) : own ? identifyAnswer(call) : Response.json({ error: 'invalid_request' }, { status: 400 });
    }, false, !identifies,
    paths.filter(same(at, method, path)).flatMap(([, , , op]) => Object.entries(op.params ?? {}).filter(([, param]) => param.segments).map(([name]) => name))));
  }
  if (identify !== undefined) {
    const at = base(callBase(entry, identify).baseUrl);
    if (identify.graphql === undefined) routes.push(route(identify.method ?? 'GET', at, identify.path ?? '', identifyAnswer));
    else graphql.push([at, identify.graphql, identifyAnswer]);
  }
  const revoke = entry.revoke !== undefined && 'request' in entry.revoke ? entry.revoke.request : undefined;
  if (revoke !== undefined) routes.push(route(revoke.method ?? 'GET', base(callBase(entry, revoke).baseUrl), revoke.path ?? '', bodied(revoke.json, () => ({}))));
  for (const at of new Set(graphql.map(([at]) => at))) {
    routes.push(route('POST', at, '', call => {
      const found = graphql.find(([where, text]) => where === at && text === readPath(call.body, 'query'));
      if (found === undefined) throw new Error(`fakeProvider: no answer for this GraphQL query at POST ${at}`);
      const identifies = identify !== undefined && found[1] === identify.graphql && at === base(callBase(entry, identify).baseUrl);
      if (!identifies && filledHeader.some(([name, value, saved]) => saved && call.headers[name.toLowerCase()] !== value)) return Response.json({ error: 'unauthorized' }, { status: 401 });
      const own = identifies && isDeepStrictEqual(call.body, { query: found[1], variables: {} });
      return found[3] !== undefined && !own && fit(found[3], call)[0] < 0 ? Response.json({ error: 'invalid_request' }, { status: 400 }) : found[2](call);
    }));
  }
  if (auth.kind === 'token') {
    const { request } = auth;
    const secret = secretFields(entry)[0]?.name ?? '';
    let expected: Promise<string> | undefined;
    routes.push(route('POST', target(new URL(filledBase(entry, values, request.url))), '', async (_call, sent) => {
      const built = await (expected ??= captured(entry, fetch => requestToken(entry, { secret: { [secret]: key }, values, fetch, appKey: KIT_APP_KEY })));
      if (await signature(entry, sent) !== built || !filledHeader.every(([name, value, saved]) => saved || sent.headers.get(name) === value)
        || Object.entries(entry.http.headers ?? {}).some(([name, template]) => savedIn(template) && sent.headers.has(name))) return Response.json({ error: 'invalid_client' }, { status: 400 });
      return tokenAnswer(put(put({}, request.token ?? 'access_token', 'kit-token'), 'expires_in', expiresIn));
    }, true));
  }
  const urls = oauthUrls(entry);
  if (auth.kind === 'oauth2' && urls !== undefined) {
    const client = { headers: new Headers(), body: new URLSearchParams() };
    if (auth.clientAuth === 'none') client.body.set('client_id', clientId);
    else if (auth.clientAuth === 'basic') client.headers.set('authorization', `Basic ${formBasic(clientId, clientSecret)}`);
    else if (auth.clientAuth === 'basicRaw') client.headers.set('authorization', `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`);
    else { client.body.set('client_id', clientId); client.body.set('client_secret', clientSecret); }
    const issued = new Map<string, { redirectUri: string; challenge: string | undefined }>();
    let consents = 0;
    const repeat = auth.repeat ?? [];
    const asked = entry.scopes?.default.join(auth.scopeSeparator ?? ' ') ?? '';
    const grantedTo = new Map<string, string>();
    routes.push(route('GET', target(new URL(filledBase(entry, { ...values, clientId }, urls.authorize))), '', ({ query }) => {
      const { client_id: id, redirect_uri: redirectUri = '', state, code_challenge: challenge, code_challenge_method: method } = query;
      if (id !== clientId || !URL.canParse(redirectUri) || (auth.pkce !== false && (method !== 'S256' || !challenge)) || (asked !== '' && query.scope !== asked)) {
        return Response.json({ error: 'invalid_request' }, { status: 400 });
      }
      consents += 1;
      const given = consents === 1 ? code : `${code}-${String(consents)}`;
      issued.set(given, { redirectUri, challenge });
      const back = new URL(redirectUri);
      for (const [name, value] of Object.entries({ code: given, state, ...Object.fromEntries(callbackNames(entry).map(name => [name, String(values[name])])) })) {
        if (value !== undefined) back.searchParams.set(name, value);
      }
      return new Response(null, { status: 302, headers: { location: back.href } });
    }, true));
    const expectedOAuthHeaders = [...oauthHeaders(entry, values, clientId, KIT_APP_KEY)];
    for (const url of new Set([urls.token, urls.refresh, urls.revoke ?? urls.token])) {
      routes.push(route('POST', target(new URL(filledBase(entry, values, url))), '', async (_call, sent) => {
        const type = sent.headers.get('content-type')?.split(';')[0];
        const revokeOnly = url === urls.revoke && url !== urls.token && url !== urls.refresh;
        if (!revokeOnly && type !== (auth.json ? 'application/json' : 'application/x-www-form-urlencoded')) return Response.json({ error: 'invalid_request' }, { status: 400 });
        if (expectedOAuthHeaders.some(([name, value]) => sent.headers.get(name) !== value)) return Response.json({ error: 'invalid_request' }, { status: 400 });
        const body = new URLSearchParams(auth.json ? parseJson(await sent.text()) as Record<string, string> : await sent.text());
        const sameClient = sent.headers.get('authorization') === client.headers.get('authorization') && [...client.body].every(([name, value]) => body.get(name) === value)
          && body.has('client_secret') === client.body.has('client_secret');
        if (!sameClient) return Response.json({ error: 'invalid_client' }, { status: 401 });
        if (url === urls.revoke && !body.has('grant_type')) return body.has('token') ? new Response(null, { status: 200 }) : Response.json({ error: 'invalid_request' }, { status: 400 });
        const verifier = body.get('code_verifier');
        const sentCode = body.get('code') ?? '';
        const bound = issued.get(sentCode);
        const refresh = body.get('grant_type') === 'refresh_token';
        if (!refresh && Object.entries(auth.exchangeParams ?? {}).some(([name, value]) => body.get(name) !== value)) return Response.json({ error: 'invalid_request' }, { status: 400 });
        if (repeat.includes('scope') && body.get('scope') !== asked) return Response.json({ error: 'invalid_scope' }, { status: 400 });
        const sentRefresh = body.get('refresh_token') ?? '';
        const granted = refresh ? url === urls.refresh && (sentRefresh === 'kit-refresh' || grantedTo.has(sentRefresh))
          && (!repeat.includes('redirect_uri') || body.get('redirect_uri') === grantedTo.get(sentRefresh)) : url === urls.token
          && body.get('grant_type') === 'authorization_code' && body.get('redirect_uri') === bound?.redirectUri
          && (auth.pkce === false || (verifier !== null && createHash('sha256').update(verifier).digest('base64url') === bound.challenge));
        if (!granted) return Response.json({ error: 'invalid_grant' }, { status: 400 });
        const refreshToken = refresh ? sentRefresh : grantedTo.size === 0 ? 'kit-refresh' : `kit-refresh-${String(grantedTo.size + 1)}`;
        if (!refresh) { issued.delete(sentCode); grantedTo.set(refreshToken, bound?.redirectUri ?? ''); }
        const scope = entry.scopes?.requireGranted ? { scope: entry.scopes.default.join(auth.scopeSeparator ?? ' ') } : {};
        return tokenAnswer({ access_token: key, token_type: 'bearer', refresh_token: refreshToken, expires_in: expiresIn, ...scope });
      }, true));
    }
    const signed = entry.revoke !== undefined && 'client' in entry.revoke ? entry.revoke.client : undefined;
    if (signed !== undefined) {
      routes.push(route(signed.method ?? 'POST', target(new URL(filledBase(entry, { ...values, clientId }, signed.url))), '', async (_call, sent) => {
        const built = await Promise.all([...new Set(['kit-refresh', ...grantedTo.keys()])].map(refreshToken => captured(entry, fetch => revokeGrant(entry as Entry,
          { accessToken: key, refreshToken, client: { clientId, clientSecret }, values, fetch, appKey: KIT_APP_KEY }))));
        return built.includes(await signature(entry, sent)) ? new Response(null, { status: 204 }) : Response.json({ error: 'invalid_client' }, { status: 401 });
      }, true));
    }
  }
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
  const foreign: Route[] = callbackNames(entry).length === 0 ? []
    : [{ url: url => url.origin === new URL(base()).origin, respond: () => Response.json({ error: 'forbidden' }, { status: 403 }) }];
  const unrouted: Route[] = signing === undefined ? [] : [{ url: url => url.origin === new URL(base()).origin,
    respond: async request => (await unsigned(request) ? SIGNATURE_REFUSED() : written(Response.json({ error: 'not_found' }, { status: 404 }))) }];
  return [...routes.sort(([a], [b]) => moreSpecific(a, b)).map(([, route]) => route), ...foreign, ...unrouted];
}

const headless = async (request: Request, answer: Response, written: (response: Response) => Promise<Response>) => (request.method === 'HEAD' ? new Response(null, answer) : written(answer));
const toXml = (value: unknown): string => Object.entries(value as Record<string, unknown>).flatMap(([name, inner]) => [inner].flat()
  .filter(item => item !== undefined && item !== null).map(item => `<${name}>${typeof item === 'object' ? toXml(item)
    : String(item as string | number | boolean).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</${name}>`)).join('');
const xmlAnswer = (value: unknown, { status, headers }: Response) => new Response(status >= 400 ? toXml({ Error: { Code: readPath(value, 'error') ?? 'error' } }) : toXml(value),
  { status, headers: [...[...headers].filter(([name]) => !['content-type', 'content-length'].includes(name)), ['content-type', 'application/xml']] });
const SIGNATURE_REFUSED = () => new Response('<Error><Code>SignatureDoesNotMatch</Code></Error>', { status: 403, headers: { 'content-type': 'application/xml' } });

function signedRight(signing: Signing, request: Request, body: Uint8Array): boolean {
  const url = new URL(request.url);
  if (/%2f/iu.test(url.pathname) || (request.headers.has('host') && request.headers.get('host') !== url.host)) return false;
  try { canonicalize(url); } catch { return false; }
  const [, accessKey, day, region, names = '', signature = ''] = /^AWS4-HMAC-SHA256 Credential=([^/,]+)\/(\d{8})\/([a-z0-9-]+)\/s3\/aws4_request, SignedHeaders=((?:[!#$%&'*+.^_`|~0-9A-Za-z-]+;)*[!#$%&'*+.^_`|~0-9A-Za-z-]+), Signature=([0-9a-f]{64})$/u
    .exec(request.headers.get('authorization') ?? '') ?? [];
  if (signature === '') return false;
  const date = request.headers.get('x-amz-date') ?? '';
  const at = Date.parse(date.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/u, '$1-$2-$3T$4:$5:$6Z'));
  const signed = names.split(';');
  const needed = ['host', ...[...request.headers.keys()].filter(name => name === 'content-type' || name.startsWith('x-amz-'))];
  const expected = signatureOf(signing.secret, date, `${day ?? ''}/${region ?? ''}/s3/aws4_request`, canonicalRequest(request.method, url, request.headers, signed));
  return accessKey === signing.accessKey && region === signing.region && day === date.slice(0, 8) && Math.abs(Date.now() - at) <= 300_000
    && request.headers.get('x-amz-content-sha256') === sha256(body) && needed.every(name => signed.includes(name))
    && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

const signature = async (entry: Entry, sent: Request) =>
  JSON.stringify([...['authorization', 'content-type', ...Object.keys(entry.http.headers ?? {})].map(name => sent.headers.get(name)), await sent.text()]);
const captured = (entry: Entry, send: (fetch: typeof globalThis.fetch) => Promise<unknown>) => new Promise<string>((resolve, reject) => {
  send(async (input, init) => { resolve(await signature(entry, new Request(input, init))); throw new Error('captured'); }).catch(reject);
});

const KIT_SECRET = Buffer.from('kit-webhook-secret');
const kitPair = () => createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'),
  createHash('sha256').update('kit').digest()]), format: 'der', type: 'pkcs8' });
let rsaPair: KeyPairKeyObjectResult | undefined;
const kitRsa = () => (rsaPair ??= generateKeyPairSync('rsa', { modulusLength: 2048 }));
let ecPair: KeyPairKeyObjectResult | undefined;
const kitEc = () => (ecPair ??= generateKeyPairSync('ec', { namedCurve: 'prime256v1' }));

export function fakeDelivery(webhook: Webhook, input: { url: string; body?: unknown; at?: number; challenge?: true }): { secret: string; request: Request } {
  const { at = Date.now() } = input;
  const url = new URL(input.url);
  const headers = new Headers({ 'content-type': 'application/json' });
  let body = structuredClone(input.body ?? {});
  const asked = input.challenge ? webhook.challenge : undefined;
  if (asked !== undefined) {
    const { when, echo } = asked;
    if (typeof echo === 'string') write(body, echo, 'kit-challenge');
    if (typeof echo === 'object' && 'header' in echo) headers.set(echo.header, 'kit-challenge');
    if (typeof echo === 'object' && 'query' in echo) url.searchParams.set(echo.query, 'kit-challenge');
    const echoed = when?.path === echo || (typeof echo === 'object' && 'header' in echo && when?.header === echo.header);
    const fits = (value: string) => value.startsWith(when?.startsWith ?? '') && value.toLowerCase().includes(when?.contains?.toLowerCase() ?? '') && (!echoed || echoable(value));
    const met = when?.equals ?? when?.in?.find(fits) ?? `${when?.startsWith ?? ''}kit-challenge${when?.contains ?? ''}`;
    if (when?.path !== undefined) write(body, when.path, met);
    if (when?.header !== undefined) headers.set(when.header, String(met));
  }
  const dedupe = webhook.deliveryId;
  if (dedupe !== undefined && 'header' in dedupe) headers.set(dedupe.header, 'kit-delivery');
  const [ids, each] = dedupe !== undefined && 'body' in dedupe ? [dedupe.body, dedupe.each] : [[], undefined];
  const marked = (into: unknown, id: string) => { for (const path of ids) write(into, path, id); return into; };
  const events = [1, 2].map(n => marked({}, `kit-delivery-${String(n)}`));
  if (each === undefined) marked(body, 'kit-delivery');
  else if (asked === undefined) { if (each === true) body = events; else write(body, each, events); }
  const stamp = webhook.kind === 'token' || webhook.kind === 'basic' || webhook.kind === 'standard' || webhook.kind === 'jwt' ? undefined : webhook.timestamp;
  if (stamp !== undefined && 'path' in stamp) write(body, stamp.path, stamp.unit === 'iso8601' ? new Date(at).toISOString() : stamp.unit === 'epochMs' ? at : Math.floor(at / 1000));
  const method = typeof asked?.echo === 'object' && 'query' in asked.echo ? 'GET' : 'POST';
  let raw = method === 'GET' ? '' : JSON.stringify(body);
  const jwksOf = (pair: KeyPairKeyObjectResult) => JSON.stringify({
    keys: [{ ...createPublicKey(kitPair()).export({ format: 'jwk' }), kid: 'kit-decoy' }, { ...pair.publicKey.export({ format: 'jwk' }), kid: 'kit-key' }],
  });
  const secret = webhook.kind === 'basic' ? 'kit-user:kit-password' : webhook.kind === 'standard' ? `whsec_${KIT_SECRET.toString('base64')}`
    : webhook.kind === 'ed25519' ? Buffer.from(createPublicKey(kitPair()).export({ format: 'jwk' }).x ?? '', 'base64url').toString('hex')
    : webhook.kind === 'publicKey' ? (webhook.keyId === undefined ? kitRsa().publicKey.export({ type: 'spki', format: 'pem' }).toString() : jwksOf(kitRsa()))
    : webhook.kind === 'jwt' ? (webhook.algorithm === 'hs256' ? KIT_SECRET.toString('utf8')
      : webhook.algorithm === 'rs256' ? (webhook.keyId ? jwksOf(kitRsa()) : kitRsa().publicKey.export({ type: 'spki', format: 'pem' }).toString())
      : (webhook.keyId ? jwksOf(kitEc()) : kitEc().publicKey.export({ type: 'spki', format: 'pem' }).toString()))
    : KIT_SECRET.toString(webhook.kind === 'hmac' ? webhook.secret ?? 'utf8' : 'utf8');
  const delivery = () => ({ secret, request: new Request(url, { method, headers, ...(method === 'GET' ? {} : { body: raw }) }) });
  if (asked?.unsigned) return delivery();
  const seconds = String(Math.floor(at / 1000));
  if (webhook.kind === 'token') headers.set(webhook.header, secret);
  else if (webhook.kind === 'basic') headers.set('authorization', `Basic ${btoa(secret)}`);
  else if (webhook.kind === 'standard') {
    const set = dedupe !== undefined && 'header' in dedupe && dedupe.header === 'svix-id' ? 'svix' : 'webhook';
    headers.set(`${set}-id`, 'kit-delivery');
    headers.set(`${set}-timestamp`, seconds);
    headers.set(`${set}-signature`, `v1,${createHmac('sha256', KIT_SECRET).update(`kit-delivery.${seconds}.${raw}`).digest('base64')}`);
  } else if (webhook.kind === 'jwt') {
    const detached = webhook.detached === true || webhook.detached === 'raw';
    const encodedHeader = Buffer.from(JSON.stringify({
      alg: webhook.algorithm.toUpperCase(), typ: 'JWT',
      ...webhook.keyId && { kid: 'kit-key' },
      ...webhook.detached === 'raw' && { b64: false, crit: ['b64'] },
    })).toString('base64url');
    const iat = Math.floor(at / 1000);
    const encodedPayload = detached ? ''
      : Buffer.from(JSON.stringify({
        ...(webhook.header === undefined && isRecord(body) ? body : {}),
        iat, exp: iat + 300,
        ...(webhook.issuer === undefined ? {} : { iss: webhook.issuer }),
        ...(webhook.bodyHash === undefined ? {} : put({}, webhook.bodyHash.claim, createHash('sha256').update(raw).digest('hex'))),
      })).toString('base64url');
    const signingInput = webhook.detached === 'raw' ? Buffer.concat([Buffer.from(`${encodedHeader}.`), Buffer.from(raw, 'utf8')])
      : Buffer.from(webhook.detached === true ? `${encodedHeader}.${Buffer.from(raw, 'utf8').toString('base64url')}` : `${encodedHeader}.${encodedPayload}`);
    const encodedSig = webhook.algorithm === 'hs256' ? createHmac('sha256', KIT_SECRET).update(signingInput).digest('base64url')
      : webhook.algorithm === 'rs256' ? sign('sha256', signingInput, kitRsa().privateKey).toString('base64url')
      : sign('sha256', signingInput, { key: kitEc().privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    const jws = `${encodedHeader}.${encodedPayload}.${encodedSig}`;
    if (webhook.header === undefined) { raw = jws; headers.set('content-type', 'text/plain'); }
    else headers.set(webhook.header, `${webhook.prefix ?? ''}${jws}`);
  } else {
    const timestamp = stamp === undefined ? '' : stamp.unit === 'epochMs' ? String(at) : stamp.unit === 'iso8601' ? new Date(at).toISOString()
      : stamp.unit === 'httpDate' ? new Date(at).toUTCString() : seconds;
    if (stamp !== undefined && 'header' in stamp) headers.set(stamp.header, timestamp);
    if (webhook.kind === 'publicKey' && webhook.keyId !== undefined) headers.set(webhook.keyId, 'kit-key');
    const parts = new Map([['{body}', raw], ['{timestamp}', timestamp], ['{method}', method], ['{url}', url.href]]);
    const content = (webhook.signed ?? '{body}').split(/(\{body\}|\{timestamp\}|\{method\}|\{url\})/u).map(piece => parts.get(piece) ?? piece).join('');
    const sig = (key: Buffer) => (webhook.kind === 'ed25519' ? sign(null, Buffer.from(content), kitPair()).toString('hex')
      : webhook.kind === 'publicKey' ? sign(webhook.algorithm === 'rsa-sha512' ? 'sha512' : 'sha256', Buffer.from(content), kitRsa().privateKey).toString('base64')
      : (webhook.prefix ?? '') + createHmac(webhook.hash ?? 'sha256', key).update(content).digest(webhook.encoding ?? 'hex'));
    const wrong = webhook.kind === 'hmac' && webhook.between !== undefined ? [sig(Buffer.from('kit-wrong'))] : [];
    headers.set(webhook.header, webhook.kind !== 'hmac' || (webhook.part === undefined && webhook.between === undefined) ? sig(KIT_SECRET)
      : [...stamp !== undefined && 'part' in stamp ? [`${stamp.part}=${timestamp}`] : [],
        ...[...wrong, sig(KIT_SECRET)].map(one => (webhook.part === undefined ? one : `${webhook.part}=${one}`))].join(webhook.between ?? ','));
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

export function memoryKeys(): Required<Keys> {
  const kept = new Map<string, { value: string; until: number }>();
  const paced = new Map<string, number>();
  const live = (key: string) => { const row = kept.get(key); if (row && row.until <= Date.now()) kept.delete(key); return kept.get(key); };
  return {
    add(key, value, ttlSeconds) {
      if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1) return Promise.reject(new TypeError('ttl_invalid'));
      if (live(key)) return Promise.resolve(false);
      kept.set(key, { value, until: Date.now() + ttlSeconds * 1000 });
      return Promise.resolve(true);
    },
    get: key => Promise.resolve(live(key)?.value ?? null),
    take(key, value) {
      const row = live(key);
      if (!row || (value !== undefined && row.value !== value)) return Promise.resolve(null);
      kept.delete(key);
      return Promise.resolve(row.value);
    },
    prune() {
      const now = Date.now();
      let deleted = 0;
      for (const [key, row] of kept) {
        if (row.until <= now) { kept.delete(key); deleted += 1; }
      }
      for (const [key, next] of paced) {
        if (next <= now) { paced.delete(key); deleted += 1; }
      }
      return Promise.resolve(deleted);
    },
    pace(key, intervalMs, ask) {
      const invalid = paceError(intervalMs, ask);
      if (invalid) return Promise.reject(invalid);
      const now = Date.now(), next = Math.max(paced.get(key) ?? 0, now);
      if (ask && 'holdMs' in ask) { paced.set(key, Math.max(next, now + ask.holdMs)); return Promise.resolve(0); }
      if (!ask || next - now <= ask.maxWaitMs) paced.set(key, next + intervalMs);
      return Promise.resolve(next - now);
    },
  };
}

export const memoryLock = (): WithLock => lockFrom(memoryKeys());
export const openLock = (): WithLock => (_key, _ttlSeconds, work) => work();

export async function checkKeys(keys: Keys): Promise<void> {
  const ok = (passed: boolean, message: string) => { if (!passed) throw new Error(`checkKeys: ${message}`); };
  const prefix = `check:${randomUUID()}:`;
  const key = (name: string) => prefix + name;
  ok(await keys.add(key('a'), 'first', 60), 'an add of a new key was refused');
  ok(!await keys.add(key('a'), 'second', 60), 'an add over a live key was kept');
  if (keys.get) ok(await keys.get(key('a')) === 'first', 'a read did not return the kept value');
  ok(await keys.take(key('a'), 'second') === null, 'a take with another value got the key');
  ok(await keys.take(key('a'), '') === null, 'a take of the empty value got another value');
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
  ok((await Promise.all(Array.from({ length: 8 }, (_, i) => keys.add(key('race'), String(i), 60)))).filter(Boolean).length === 1, 'adds at once kept a key more or fewer than once');
  ok((await Promise.all(Array.from({ length: 8 }, () => keys.take(key('race'))))).filter(v => v !== null).length === 1, 'takes at once got the value more than once, or never');
  ok(await keys.add(key('race'), 'kept', 60), 'an add of a new key was refused');
  ok((await Promise.all(Array.from({ length: 8 }, () => keys.take(key('race'), 'kept')))).filter(v => v !== null).length === 1, 'takes of the kept value at once got it more than once, or never');

  const lock = lockFrom(keys);
  const nested = await lock(key('lock'), 60, async () => ({ second: await lock(key('lock'), 60, () => Promise.resolve('in')) }));
  ok(typeof nested === 'object' && nested.second === 'busy', 'a second holder got in while the first held the lock');
  ok(await lock(key('lock'), 60, () => Promise.resolve('result')) === 'result', 'the lock did not run its work or was not released');
  const failure = new Error('work failed');
  ok(await lock(key('lock'), 60, () => Promise.reject(failure)).catch((error: unknown) => error) === failure, 'the lock did not rethrow its work\'s error');
  ok(await lock(key('lock'), 60, () => Promise.resolve('freed')) === 'freed', 'the lock was not released after its work threw');

  ok(await keys.add(key('old'), 'old', 1), 'an add of a new key was refused');
  ok(!await keys.add(key('old'), 'other', 60), 'an add over a live key was kept');
  ok(await keys.add(key('old-take'), 'old', 1) && await keys.add(key('old-prune'), 'old', 1) && await keys.add(key('kept'), 'kept', 60), 'an add of a new key was refused');
  let entered = () => {}, open = () => {}, second: Promise<unknown> = Promise.resolve();
  const secondIn = new Promise<boolean>(resolve => { entered = () => { resolve(true); }; });
  const gate = new Promise<void>(resolve => { open = resolve; });
  const first = await lock(key('lease'), 1, async () => {
    await new Promise(resolve => { setTimeout(resolve, 1100); });
    second = lock(key('lease'), 60, async () => { entered(); await gate; return 'second'; });
    return Promise.race([secondIn, second.then(() => false)]);
  });
  try {
    if (keys.get) ok(await keys.get(key('old-take')) === null, 'a read returned an expired key');
    if (keys.prune) {
      // Another contract check or a scheduled prune can already have removed this run's expired keys.
      const pruned = await keys.prune();
      ok(Number.isSafeInteger(pruned) && pruned >= 0, 'prune returned an invalid count');
      ok(await keys.take(key('old-prune')) === null, 'a pruned expired key was still taken');
    }
    ok(await keys.take(key('kept')) === 'kept', 'a key of 60 seconds was gone after one');
    ok(await keys.take(key('old-take')) === null, 'an expired key was taken');
    ok(await keys.add(key('old'), 'new', 60), 'an add over an expired key was refused');
    ok(first === true, 'a lease past its time kept a second holder out');
    ok(await lock(key('lease'), 60, () => Promise.resolve('third')) === 'busy', 'a holder whose lease had expired freed the next holder\'s');
  } finally { open(); }
  ok(await second === 'second', 'the second holder did not run its work');
  await keys.take(key('old'));

  if (keys.pace) {
    const pace = keys.pace.bind(keys);
    // Latency only shortens a wait: at most what was reserved, at least that minus the time since. The ninth send bounds the total reserved, exactly only when latency is small.
    const owed = (wait: number, reserved: number, since: number) => wait <= reserved && wait >= reserved - (performance.now() - since) - 10;
    let since = performance.now();
    ok(await pace(key('pace'), 200) === 0, 'the first send on a new pace key had to wait');
    ok(owed(await pace(key('pace'), 200), 200, since), 'the second send did not wait one interval');
    ok(await pace(key('other'), 200) === 0, 'one pace key slowed another');
    since = performance.now();
    const waits = (await Promise.all(Array.from({ length: 8 }, () => pace(key('crowd'), 100)))).sort((a, b) => a - b);
    ok(waits.every((wait, at) => owed(wait, at * 100, since)) && owed(await pace(key('crowd'), 100), 800, since), 'sends at once did not each get their own slot');
    since = performance.now();
    ok(await pace(key('hold'), 100, { holdMs: 1000 }) === 0, 'a hold made its own caller wait');
    ok(owed(await pace(key('hold'), 100), 1000, since), 'a hold did not push the next send back');
    await pace(key('hold'), 100, { holdMs: 50 });
    ok(owed(await pace(key('hold'), 100), 1100, since), 'a shorter hold shortened the wait');
    since = performance.now();
    await pace(key('refuse'), 100, { holdMs: 5000 });
    ok(owed(await pace(key('refuse'), 100, { maxWaitMs: 1000 }), 5000, since), 'a wait longer than the caller allows was not answered in full');
    ok(owed(await pace(key('refuse'), 100, { maxWaitMs: 10_000 }), 5000, since), 'a refused send reserved a slot');
    ok(owed(await pace(key('refuse'), 100), 5100, since), 'an allowed wait did not reserve its slot');
    ok(await pace(key('fresh'), 5000, { maxWaitMs: 1000 }) === 0, 'the first send on a new key was refused');
    since = performance.now();
    await pace(key('rush'), 100);
    const rush = await Promise.all(Array.from({ length: 30 }, () => pace(key('rush'), 100, { maxWaitMs: 500 })));
    // Every send told to go must have reserved its slot: a refusal answered from stale data lets extra sends through.
    ok(owed(await pace(key('rush'), 100), (rush.filter(wait => wait <= 500).length + 1) * 100, since), 'more sends were allowed than slots reserved');
    const rejected = (answer: Promise<number>) => answer.then(() => false, (error: unknown) => error instanceof TypeError && error.message === 'pace_invalid');
    for (const bad of [0, -1, 1.5, 86_400_001, Number.NaN]) {
      ok(await rejected(pace(key('bad'), bad)), 'an invalid interval was accepted');
      ok(await rejected(pace(key('bad'), 100, { holdMs: bad })), 'an invalid hold was accepted');
      ok(await rejected(pace(key('bad'), 100, { maxWaitMs: bad })), 'an invalid longest wait was accepted');
    }
  }
}

export async function checkConnectionStore(store: ConnectionStore): Promise<void> {
  const { connections, tenantKeys } = store;
  const ok: (passed: unknown, message: string) => asserts passed = (passed, message) => { if (!passed) throw new Error(`checkConnectionStore: ${message}`); };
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
    const first = connection({ unverified: true });
    const firstShown = shown(first);
    const answer = await insert(first);
    ok(answer.id === first.id, 'an insert of a new connection did not answer its own id');
    const read = await connections.read(first.id);
    ok(read?.tenantId === first.tenantId && read.version === answer.version && isDeepStrictEqual(read.sealed, sealed('first')), 'the secret round trip changed a field');
    read.sealed.ciphertext = 'changed';
    ok(isDeepStrictEqual((await connections.read(first.id))?.sealed, sealed('first')), 'a read answered the stored row, not a copy');
    const got = await connections.get(first.id);
    ok(got !== null && hidden(got), 'get answered the sealed secret, the version or the account key');
    ok(isDeepStrictEqual(shown(got), firstShown), 'the connection round trip changed a field');
    (got.values as Record<string, unknown>).host = 'changed';
    ok(isDeepStrictEqual(shown(await connections.get(first.id) as Connection), firstShown), 'a get answered the stored row, not a copy');

    if (connections.setStatus) {
      ok(!await connections.setStatus(first.id, 'needs_reauth', 'stale', answer.version + 99), 'setStatus at a stale version was accepted');
      ok(await connections.setStatus(first.id, 'needs_reauth', 'grant_revoked', answer.version), 'setStatus at the current version was refused');
      const degraded = await connections.get(first.id);
      ok(degraded?.status === 'needs_reauth' && degraded.lastError === 'grant_revoked', 'setStatus did not persist status and lastError');
      ok(!await connections.setStatus(randomUUID(), 'needs_reauth', 'grant_revoked'), 'setStatus accepted an unknown id');
    }

    ok(await connections.replace(first.id, sealed('second'), answer.version), 'a replace at the current version was refused');
    const moved = await connections.read(first.id);
    ok(moved && moved.version > answer.version, 'a replace did not move the version');
    ok(moved.tenantId === first.tenantId && isDeepStrictEqual(moved.sealed, sealed('second')), 'the replaced secret round trip changed a field');
    const afterReplace = await connections.get(first.id);
    ok(afterReplace !== null && (afterReplace.status ?? 'active') === 'active' && (afterReplace.lastError ?? null) === null, 'a replace did not clear needs_reauth status');
    const refreshedShown = shown(afterReplace);
    ok(refreshedShown.unverified, 'an ordinary replacement lost the key check result');
    ok(!await connections.replace(first.id, sealed('stale'), answer.version), 'a replace at an old version was accepted');
    ok(isDeepStrictEqual(await connections.read(first.id), moved), 'a stale replace changed the secret');

    const again = connection({ sealed: sealed('again'), account: { id: 'account', name: 'Renamed' } });
    const kept = await insert(again);
    ok(kept.id === first.id && await connections.get(again.id) === null, 'an insert of a kept account added a row');
    ok(kept.version === moved.version, 'an insert of a kept account answered another version than its row\'s');
    ok(isDeepStrictEqual(await connections.read(first.id), moved) && isDeepStrictEqual(shown(await connections.get(first.id) as Connection), refreshedShown), 'an insert of a kept account changed its secret or its row');
    const raced = await Promise.all(['left', 'right'].map(text => connections.replace(first.id, sealed(text), moved.version, { unverified: false })));
    const won = await connections.read(first.id);
    ok(raced.filter(Boolean).length === 1 && won !== null && won.version > moved.version && isDeepStrictEqual(won.sealed, sealed(raced[0] ? 'left' : 'right')),
      'two replaces at one version both won, or the version or the secret is not the winner\'s');
    const afterRaceShown = shown(await connections.get(first.id) as Connection);
    ok(!afterRaceShown.unverified, 'a checked reconnect left the key unverified');
    const loose = [connection({ accountKey: null, kind: 'oauth2', account: null }), connection({ accountKey: null, kind: 'token', account: null })];
    for (const row of loose) {
      ok((await insert(row)).id === row.id, 'an insert with no account key matched a kept connection');
      ok(isDeepStrictEqual(shown(await connections.get(row.id) as Connection), shown(row)), 'a kind or a null account did not round trip');
    }
    const others = [connection({ tenantId: `${run}:other-tenant` }), connection({ ownerId: `${run}:other-owner` }), connection({ tenantId: `${run}:Tenant` }),
      connection({ ownerId: `${run}:Owner` }), connection({ provider: 'check-other' }), connection({ accountKey: `${run}:other-account` }), connection({ accountKey: `${run}:Account` })];
    for (const row of others) ok((await insert(row)).id === row.id, 'an insert matched another tenant\'s, owner\'s, provider\'s or account\'s connection');
    const winners = new Set((await Promise.all(Array.from({ length: 8 }, () => connection({ accountKey: `${run}:race` })).map(insert))).map(({ id }) => id));
    ok(winners.size === 1, 'inserts at once of one account answered more than one connection');

    const mine = await connections.list(first.tenantId, first.ownerId);
    ok(mine.every(hidden), 'list answered the sealed secret, the version or the account key');
    const expected = [first, ...loose, ...others.slice(4)].map(({ id }) => id).concat([...winners]);
    ok(mine.every(row => expected.includes(row.id)), 'list answered another owner\'s or tenant\'s connection');
    ok(isDeepStrictEqual(mine.map(({ id }) => id), expected) && isDeepStrictEqual(shown(mine[0] as Connection), afterRaceShown), 'list did not answer oldest first, or changed or left out a connection');
    (mine[0]?.values as Record<string, unknown>).host = 'changed';
    ok(isDeepStrictEqual(shown((await connections.list(first.tenantId, first.ownerId))[0] as Connection), afterRaceShown), 'a list answered the stored rows, not copies');

    const stored = (await Promise.all(inserted.map(row => connections.get(row.id)))).filter(row => row !== null);
    if (connections.withAccount) {
      const theirs = new Set(stored.filter(row => row.provider === 'check' && row.account?.id === 'account').map(({ id }) => id));
      const found = (await connections.withAccount('check', 'account')).filter(row => stored.some(({ id }) => id === row.id));
      ok(found.every(hidden), 'withAccount answered the sealed secret, the version or the account key');
      ok(found.length === theirs.size && found.every(row => theirs.has(row.id)), 'withAccount left out an owner\'s connection to the account, or answered another provider\'s or account\'s');
    }
    if (connections.webhook) {
      const { webhook } = connections, other = inserted.at(-1)?.id ?? '';
      ok(await webhook.read(first.id) === null, 'a connection that was given no webhook secret has one');
      const wrote = await Promise.all(['one', 'two'].map(text => webhook.write(first.id, sealed(text), false)));
      ok(wrote.filter(Boolean).length === 1 && isDeepStrictEqual(await webhook.read(first.id), sealed(wrote[0] ? 'one' : 'two')), 'two first webhook secrets were both kept, or the one kept is not the one that was said to be');
      ok(!await webhook.write(first.id, sealed('three'), false) && await webhook.write(first.id, sealed('three'), true) && isDeepStrictEqual(await webhook.read(first.id), sealed('three')), 'a webhook secret was replaced unasked, or not when asked');
      ok(!await webhook.write(randomUUID(), sealed('four'), true) && await webhook.read(other) === null, 'a webhook secret was kept for no connection, or for another one');
      ok(hidden(await connections.get(first.id) as Connection) && !JSON.stringify(await connections.get(first.id)).includes(sealed('three').ciphertext), 'get answered the webhook secret');
    }
    if (connections.reseal) {
      const before = await connections.read(first.id), status = await connections.get(first.id), from = before?.sealed ?? sealed('none');
      ok(!await connections.reseal(first.id, sealed('not there'), sealed('fifth')) && !await connections.reseal(randomUUID(), from, sealed('fifth')), 'reseal replaced a secret that was not the one it was given');
      ok(await connections.reseal(first.id, from, sealed('fifth')) && isDeepStrictEqual(await connections.read(first.id), { ...before, sealed: sealed('fifth') }) && isDeepStrictEqual(await connections.get(first.id), status),
        'reseal did not replace the secret, or changed more than that');
      if (connections.webhook) ok(await connections.reseal(first.id, sealed('three'), sealed('sixth')) && isDeepStrictEqual(await connections.webhook.read(first.id), sealed('sixth'))
        && isDeepStrictEqual((await connections.read(first.id))?.sealed, sealed('fifth')), 'reseal did not replace the webhook secret, or replaced the other one');
    }
    if (connections.all) {
      const ids: string[] = [];
      for (let after: string | null = null; ;) {
        const page: readonly Connection[] = await connections.all(after, 5);
        ok(page.length <= 5 && page.every(hidden), 'all answered more than it was asked for, or the sealed secret, the version or the account key');
        ids.push(...page.map(({ id }) => id));
        after = page.at(-1)?.id ?? null;
        if (after === null) break;
      }
      ok(new Set(ids).size === ids.length && stored.every(({ id }) => ids.includes(id)), 'all left out a connection from its pages, or answered one twice');
      const theirs = await connections.all(null, 1000, `${run}:other-tenant`);
      ok(theirs.length === stored.filter(({ tenantId }) => tenantId === `${run}:other-tenant`).length && theirs.every(row => row.tenantId === `${run}:other-tenant`), 'all answered another tenant\'s connection for one, or left out one of theirs');
    }
    for (const [tenantId, ownerId] of [[`${run}:other-tenant`, first.ownerId], [first.tenantId, `${run}:other-owner`], [`${run}:Tenant`, first.ownerId], [first.tenantId, `${run}:Owner`]] as const) {
      ok(!await connections.remove(first.id, tenantId, ownerId) && await connections.get(first.id) !== null, `a remove by another tenant or owner deleted connection ${first.id}`);
    }
    ok(!await connections.remove(first.id, first.tenantId, first.ownerId, { expectedVersion: answer.version }), 'a stale remove deleted a replaced credential');
    for (const authorizedBy of [0, NaN, Infinity]) {
      ok(!await connections.remove(first.id, first.tenantId, first.ownerId, { authorizedBy }), 'an old or invalid cutoff deleted a newer grant');
    }
    ok(await connections.remove(first.id, first.tenantId, first.ownerId), 'a remove of the owner\'s connection was refused');
    ok(await connections.get(first.id) === null && await connections.read(first.id) === null, 'a removed connection was still there');
    ok(!await connections.remove(first.id, first.tenantId, first.ownerId), 'a connection was removed twice');
    const after = connection();
    ok((await insert(after)).id === after.id, 'an insert of a removed account matched it');
  } catch (error) {
    await removeAll().catch(() => undefined);
    throw error;
  }
  await removeAll();

  const tenantId = `${run}:tenant-key`;
  ok(await tenantKeys.read(tenantId) === null, 'a fresh tenant already has a key');
  const [one, two] = await Promise.all([tenantKeys.insert(tenantId, sealed('key')), tenantKeys.insert(tenantId, sealed('other key'))]);
  ok(isDeepStrictEqual(one, two), 'two inserts returned different keys');
  ok([sealed('key'), sealed('other key')].some(c => isDeepStrictEqual(one.wrapped, c)), 'the winning tenant key did not match an inserted candidate');
  ok(isDeepStrictEqual(await tenantKeys.read(tenantId), one), 'the inserted tenant-key round trip changed a field');
  const rewrapped = { ...sealed('rewrapped'), kekVersion: 4 };
  ok(await tenantKeys.replace(tenantId, rewrapped, one.version), 'a tenant-key replace at the current version was refused');
  const changed = await tenantKeys.read(tenantId);
  ok(changed && changed.version > one.version, 'a tenant-key replace did not move the version');
  ok(isDeepStrictEqual(changed.wrapped, rewrapped), 'the replaced tenant-key round trip changed a field');
  ok(!await tenantKeys.replace(tenantId, sealed('key'), one.version), 'a tenant-key replace at an old version was accepted');
  ok(isDeepStrictEqual(await tenantKeys.read(tenantId), changed), 'a stale replace changed the tenant key');
  if (connections.reseal) {
    const whole = { ...rewrapped, dekVersion: 9, madeAt: new Date().toISOString(), previous: sealed('before') };
    ok(await tenantKeys.replace(tenantId, whole, changed.version) && isDeepStrictEqual((await tenantKeys.read(tenantId))?.wrapped, whole), 'a tenant key lost `madeAt` or `previous`, without which its secrets could no longer be read after a change of keys');
  }
  if (tenantKeys.list) ok((await tenantKeys.list()).includes(tenantId), 'tenantKeys.list did not include the inserted tenant');
}
