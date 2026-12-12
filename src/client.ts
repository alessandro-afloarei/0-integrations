import type { ClientAppKeyOption, Entry, Operation, Shape, TypeOf } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { appKeyOf, callBase, callRequest, createClient, defaultFetch, type CallOptions, type HttpOptions, type ProviderResponse, type RequestOptions, signsEach } from './http.js';
import { classify, emptyAnswers, responseJson } from './http-response.js';
import { pages, walk, type Checkpoint } from './paging.js';
import { parseAnswer, parseEntries } from './parse.js';
import { argumentShape, bytesPlaced, clashing, fill, firstPagePlaced, headPlaced, isLiteral, isRead, isRecord, jsonPlaced, linkCursorPlaced, linkPlaced, listOf, multipartPlaced, namesClientAppKey, optionalRecords, pagedParam, pagedRecords, pagingPlaced, placement, placeholders, readPath, readValues, shapeAt, sinceRefused } from './rules.js';

export type { ProviderResponse, RequestOptions };
export { guardedFetch } from './guard.js';

type ArgOf<P> = (P extends { enum: readonly (infer E)[] } ? E : P extends { type: infer S } ? TypeOf<S> : never)
  | (P extends { nullable: true } ? null : never);
type Args<O> = O extends { params: infer Ps }
  ? { -readonly [K in keyof Ps as Ps[K] extends { required: true } ? K : never]: ArgOf<Ps[K]> }
    & { -readonly [K in keyof Ps as Ps[K] extends { required: true } ? never : K]?: ArgOf<Ps[K]> }
  : Record<string, never>;
type Paged = { onSkipped?: (ids: (string | null)[]) => void };
type Resume = { from?: Checkpoint | null };
type Walked<R> = { records: R[]; skipped: (string | null)[]; next: Checkpoint | null; done: boolean };
type CallArgs<O, Own = O extends { paging: string } ? Paged : unknown> = Record<string, never> extends Args<O>
  ? [args?: Args<O>, options?: Pick<RequestOptions, 'signal'> & Own] : [args: Args<O>, options?: Pick<RequestOptions, 'signal'> & Own];
type Index<H> = H extends `-${string}` ? false : H extends `${infer N extends bigint}` ? `${N}` extends H ? true : false : false;
type Get<T, P> = T extends readonly (infer E)[] ? P extends `${infer H}.${infer R}` ? Index<H> extends true ? Get<NonNullable<E>, R> : never
  : Index<P> extends true ? NonNullable<E> : never
  : P extends keyof T ? NonNullable<T[P]> : P extends `${infer H}.${infer R}` ? H extends keyof T ? Get<NonNullable<T[H]>, R> : never : never;
type Result<O> = O extends { result: 'bytes' } ? Response : O extends { result: infer S } ? TypeOf<S> : unknown;
type Item<O> = O extends { records: infer P } ? Get<Result<O>, P> extends readonly (infer E)[] ? E : unknown
  : O extends { result: readonly [infer S] } ? TypeOf<S> : Result<O>;
type MethodOf<O> = (...call: CallArgs<O>) => O extends { paging: string }
  ? AsyncGenerator<Item<O>, void, undefined> : Promise<Result<O> | (O extends { notFound: 'null' } | { noContent: 'null' } ? null : never)>;
type Nest<T> = { [K in keyof T as K extends `${infer H}.${string}` ? H : K]: K extends `${infer H}.${string}`
  ? Nest<{ [J in keyof T as J extends `${H}.${infer R}` ? R : never]: T[J] }> : T[K] };
type PagedId<Ops> = string extends keyof Ops ? string : { [K in keyof Ops]: Ops[K] extends { paging: string } ? K : never }[keyof Ops] & string;

export type Client<E extends Entry> = Nest<{ [K in keyof E['operations']]: MethodOf<E['operations'][K]> }> & {
  walk<K extends PagedId<NonNullable<E['operations']>>>(id: K, ...call: CallArgs<NonNullable<E['operations']>[K], Resume>):
    AsyncGenerator<Walked<Item<NonNullable<E['operations']>[K]>>, void, undefined>;
  json(path: string, options?: RequestOptions): Promise<unknown>;
  request(path: string, options?: RequestOptions): Promise<ProviderResponse>;
  paginate(paging: keyof NonNullable<E['paging']> & string, path: string, options?: RequestOptions): AsyncGenerator<unknown, void, undefined> };

export type ClientOptions = Omit<HttpOptions, 'token' | 'fetch' | 'appKey'> & { token: string | undefined | HttpOptions['token']; fetch?: typeof fetch };
type Headed<E extends Entry> = E['http'] extends { headers: infer H } ? H[keyof H] : never;
type ClientIdOption<E extends Entry> = [E['auth'][0]['kind']] extends ['oauth2'] ? string extends Headed<E> ? { clientId?: string }
  : [Extract<Headed<E>, `${string}{clientId}${string}`>] extends [never] ? { clientId?: never } : { clientId: string }
  : [E['auth'][0]['kind']] extends ['key' | 'token'] ? { clientId?: never } : { clientId?: string };
type Given = Readonly<Record<string, unknown>>;

const INVALID = Symbol('invalid');
const own = (prototype: object, key: string, value: unknown) => Object.getOwnPropertyDescriptor(prototype, key)?.get?.call(value) as unknown;

function platformBlob(value: unknown): Blob | typeof INVALID {
  try {
    if (!(value instanceof Blob)) return INVALID;
    const [size, type] = [own(Blob.prototype, 'size', value), own(Blob.prototype, 'type', value)] as [number, string];
    if (value.size !== size || value.type !== type) return INVALID;
    const bytes = Blob.prototype.slice.call(value, 0, size, type);
    return value instanceof File ? new File([bytes], own(File.prototype, 'name', value) as string, { type }) : bytes;
  } catch { return INVALID; }
}

function shaped(shape: Shape, value: unknown, xml = false): unknown {
  if (shape === 'bytes') return platformBlob(value);
  if (typeof shape !== 'object') {
    const read = !xml || typeof value !== 'string' ? value : shape === 'integer' && /^(?:0|[1-9]\d*)$/u.test(value) ? Number(value)
      : shape === 'boolean' && (value === 'true' || value === 'false') ? value === 'true' : value;
    const fits = shape === 'integer' ? Number.isSafeInteger(read) : shape === 'number' ? Number.isFinite(read)
      : isLiteral(shape) ? read === shape : typeof read === shape;
    return shape === 'unknown' || fits ? read : INVALID;
  }
  if (Array.isArray(shape)) {
    const items = Array.isArray(value) ? listOf(value as unknown[]).map(item => shaped((shape as readonly [Shape])[0], item, xml)) : [INVALID];
    return items.includes(INVALID) ? INVALID : items;
  }
  const object = xml && value === '' ? {} : value;
  if (!isRecord(object)) return INVALID;
  const kept: [string, unknown][] = [];
  for (const [key, inner] of Object.entries(shape)) {
    const name = key.endsWith('?') ? key.slice(0, -1) : key;
    const listed = xml && Array.isArray(inner);
    const raw = Object.hasOwn(object, name) ? object[name] : undefined;
    const found = listed ? [raw ?? []].flat() : raw;
    if (name !== key && (found === undefined || found === null)) continue;
    const read = Object.hasOwn(object, name) || listed ? shaped(inner, found, xml) : INVALID;
    if (read === INVALID) return INVALID;
    kept.push([name, read]);
  }
  return Object.fromEntries(kept);
}
const schemaOf = (shape: Shape, xml = false) => ({ safeParse(data: unknown) {
  const value = shaped(shape, data, xml);
  return value === INVALID ? { success: false as const } : { success: true as const, data: value };
} });

function refuse(cause: string): never { throw new TypeError(cause); }
const bare = () => Object.create(null) as Record<string, unknown>;

function operationRequest(id: string, op: Operation, args: Given, signal: AbortSignal | undefined, signed: boolean): [string, CallOptions] {
  const at = { path: bare(), query: bare(), body: bare(), form: bare(), variables: bare(), header: bare() };
  const parts: [string, string | Blob][] = [];
  let file: Blob | undefined;
  let wholeBody: unknown;
  let hasWholeBody = false;
  const given = bare();
  for (const [name, param] of Object.entries(op.params ?? {})) {
    const value = Object.hasOwn(args, name) ? args[name] : undefined;
    if (value === undefined || (value === null && param.nullable !== true)) {
      if (param.required) refuse(`param_missing: ${name}`);
      continue;
    }
    const checked = value === null ? null : shaped(param.type, value);
    const scalar = typeof checked === 'string' || typeof checked === 'number' || typeof checked === 'boolean';
    const segments = param.in !== 'path' || !scalar ? [] : param.segments ? String(checked).split('/') : [String(checked)];
    if (checked === INVALID || (checked !== null && param.enum !== undefined && !(typeof checked === 'string' && param.enum.includes(checked)))
      || (param.in === 'path' || param.in === 'query' || (param.in === 'form' && !op.multipart) || param.in === 'header') && !scalar
      || (param.in === 'header' && !/^[\t\x20-\x7e]*$/u.test(String(checked)))
      || (param.in === 'path' && (segments.some(segment => ['', '.', '..'].includes(segment)) || (signed && param.segments !== true && String(checked).includes('/'))))) refuse(`param_invalid: ${name}`);
    given[name] = checked;
    if (param.in === 'form' && op.multipart) parts.push([name, param.type === 'bytes' ? checked as Blob : scalar ? String(checked) : JSON.stringify(checked)]);
    else if (param.type === 'bytes') file = checked as Blob;
    else if (param.in === 'body' && param.whole) { wholeBody = checked; hasWholeBody = true; }
    else at[param.in][name] = param.in === 'body' || param.in === 'variables' ? checked
      : param.in === 'path' ? segments.map(encodeURIComponent).join('/') : String(checked);
  }
  const blank = (value: unknown) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
  if (op.anyOf !== undefined && !op.anyOf.some(set => set.every(path => !blank(readPath(given, path))))) refuse(`param_group_missing: ${id}`);
  return callRequest('graphql' in op ? { graphql: op.graphql }
    : { method: op.method ?? 'GET', path: fill(op.path, name => at.path[name] ?? refuse(`param_missing: ${name}`), id) }, {
    ...(Object.keys(at.query).length > 0 ? { query: at.query as Record<string, string> } : {}),
    ...(Object.keys(at.header).length > 0 ? { headers: at.header as Record<string, string> } : {}),
    ...(op.multipart ? { parts } : file ? { file } : hasWholeBody ? { json: wholeBody }
      : op.json || Object.values(op.params ?? {}).some(param => param.in === 'body' && param.type !== 'bytes' && !param.whole) ? { json: at.body }
      : Object.values(op.params ?? {}).some(param => param.in === 'form') ? { form: at.form as Record<string, string> } : {}),
    // A DELETE whose 404 is done is safe to send again: a retry after a first try that landed answers 404 (RFC 9110 §9.2.2).
    variables: at.variables, idempotent: isRead(op) || ('method' in op && op.method === 'DELETE' && op.notFound === 'null'), ...(signal ? { signal } : {}) });
}

export function client<const E extends Entry>(entry: E, options: ClientOptions & ClientIdOption<E> & ClientAppKeyOption<E>): Client<E> {
  const { values: given, baseUrl, headers, minIntervalMs, beforeRequest, fetch, timeoutMs } = options;
  if (timeoutMs !== undefined && !(Number.isSafeInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= 2_147_483_647)) refuse('timeout_invalid');
  const values = readValues(entry, given);
  const operations = Object.entries(entry.operations ?? {});
  const clash = clashing(operations.map(([id]) => id));
  if (clash !== undefined) refuse(`operation_clash: ${clash}`);
  for (const [name, shape] of Object.entries(entry.paging ?? {})) if (!linkCursorPlaced(shape)) refuse(`link_cursor_unplaced: ${name}`);
  const bases = new Map<string, string | undefined>();
  for (const [id, op] of operations) {
    bases.set(id, callBase(entry, op).baseUrl);
    if (!headPlaced(op)) refuse(`head_unplaced: ${id}`);
    const { params, placed } = placement(entry, op);
    for (const [name, param] of params) {
      if (!placed(name, param)) refuse(`param_unplaced: ${id} ${name}`);
      if (!firstPagePlaced(entry, op, param)) refuse(`param_first_unplaced: ${id} ${name}`);
    }
    if (!jsonPlaced(op)) refuse(`json_unplaced: ${id}`);
    if (!bytesPlaced(op)) refuse(`bytes_unplaced: ${id}`);
    if (!linkPlaced(op, entry.http.xml)) refuse(`link_unplaced: ${id}`);
    if (!multipartPlaced(op)) refuse(`multipart_unplaced: ${id}`);
    if ('path' in op && placeholders(op.path).includes('appKey')) refuse(`app_key_unplaced: ${entry.id}`);
    if (op.noContent !== undefined && (!isRead(op) || op.result === undefined || op.result === 'bytes')) refuse(`no_content_unplaced: ${id}`);
    if (sinceRefused(op, op.paging === undefined ? undefined : entry.paging?.[op.paging])) refuse(`since_unplaced: ${id}`);
  }
  const { clientId } = options;
  let key: [unknown] | undefined;
  const app = { get appKey() { return (key ??= [options.appKey])[0]; } };
  let read: [ClientOptions['token']] | undefined;
  const http = createClient(entry, { values, clientId, get appKey() { return appKeyOf(entry, app, namesClientAppKey(entry)); }, baseUrl, headers, minIntervalMs, timeoutMs, beforeRequest,
    fetch: fetch ?? defaultFetch(entry), foreignFetch: fetch,
    token: (...rejected) => { const [token] = read ??= [options.token]; return typeof token === 'function' ? token(...rejected) : Promise.resolve(token ?? ''); } });
  const xml = entry.http.xml === true;
  const signed = signsEach(entry);
  const walkers = new Map<string, (args?: Given, options?: Pick<RequestOptions, 'signal'> & Resume) => AsyncGenerator<Walked<unknown>>>();
  const pagingOf = (name: string) => (entry.paging !== undefined && Object.hasOwn(entry.paging, name) ? entry.paging[name] : undefined) ?? refuse(`paging_unknown: ${name}`);

  function operation(id: string, op: Operation) {
    const { paging, records, result } = op;
    const head = 'method' in op && op.method === 'HEAD';
    const baseUrl = bases.get(id);
    const on = baseUrl === undefined ? http : http.at(baseUrl);
    for (const path of op.anyOf?.flat() ?? []) if (argumentShape(op, path) === undefined) refuse(`param_group_unknown: ${id} ${path}`);
    if (op.anyOf?.length === 0 || op.anyOf?.some(set => set.length === 0)) refuse(`param_group_unknown: ${id}`);
    if (paging === undefined) {
      return async (args: Given = {}, { signal }: Pick<RequestOptions, 'signal'> = {}) => {
        try {
          const request = operationRequest(id, op, args, signal, signed);
          const response = await (result === 'bytes' ? on.download(...request, op.link) : on.request(...request));
          if (head && classify(entry, response) === null) return parseAnswer(schemaOf(result ?? {}, true), Object.fromEntries(response.headers));
          if ((result === undefined || (op.noContent !== undefined && response.status === 204)) && emptyAnswers.has(response)
            && classify(entry, response) === null) return null;
          const answer = responseJson(entry, response);
          return result === undefined || result === 'bytes' ? answer : parseAnswer(schemaOf(result, xml), answer);
        } catch (error) {
          if (op.notFound === 'null' && error instanceof ProviderHttpError && error.code === 'not_found') return null;
          throw error;
        }
      };
    }
    const shape = op.notFound === undefined ? pagingOf(paging) : refuse(`not_found_paged: ${id}`);
    const holder = optionalRecords(op);
    if (!pagedRecords(op, shape) || (shape.kind === 'last' && holder !== undefined)) refuse(`records_unpaged: ${id}`);
    if (!pagingPlaced(op, shape)) refuse(`paging_unplaced: ${id}`);
    const sent = pagedParam(op, shape);
    if (sent !== undefined) refuse(`param_paged: ${id} ${sent}`);
    const list = records === undefined ? result : result === undefined ? ['unknown'] as const : shapeAt(result, records);
    const item = Array.isArray(list) ? (list as readonly [Shape])[0] : records === undefined ? undefined : refuse(`records_unshaped: ${id}`);
    const counted = (shape.kind === 'page' || shape.kind === 'offset') && shape.total !== undefined;
    const firstNames = Object.keys(op.params ?? {}).filter(name => op.params?.[name]?.firstPage);
    const walked = async function* (args: Given = {}, { signal, from }: { signal?: AbortSignal | undefined } & Resume = {}) {
      const [path, request] = operationRequest(id, op, args, undefined, signed);
      for await (const { items, next, done } of pages(on, shape, path, { ...request, ...(signal ? { signal } : {}) }, op.noContent && entry, firstNames, from, [entry.id, id, op])) {
        const page: Walked<unknown> = { records: [], skipped: [], next, done };
        for (const answer of items) {
          if (item === undefined) { page.records.push(result === undefined ? answer : parseAnswer(schemaOf(result, xml), answer)); continue; }
          const read = records === undefined ? answer : readPath(answer, records);
          const found = xml && (read !== undefined || holder === undefined) ? [read ?? []].flat() : read;
          if ((found === undefined || found === null) && (counted || (holder !== undefined && shaped({}, holder.reduce<unknown>((value, key) => readPath(value, key), answer), xml) !== INVALID))) continue;
          if (!Array.isArray(found)) throw new ProviderHttpError('invalid_response', null);
          const parsed = parseEntries(schemaOf(item, xml), found);
          page.records = page.records.concat(parsed.items);
          page.skipped = page.skipped.concat(parsed.skipped);
        }
        yield page;
      }
    };
    walkers.set(id, walked);
    return async function* (args: Given = {}, { signal, onSkipped }: Pick<RequestOptions, 'signal'> & Paged = {}) {
      for await (const { records, skipped } of walked(args, { signal })) {
        if (skipped.length > 0) onSkipped?.(skipped);
        yield* records;
      }
    };
  }

  const api = bare();
  for (const [id, op] of operations) {
    const segments = id.split('.');
    const last = segments.pop() ?? id;
    let at = api;
    for (const segment of segments) at = (at[segment] ??= bare()) as Record<string, unknown>;
    at[last] = operation(id, op);
  }
  return Object.assign(api, {
    walk: (id: string, args?: Given, options?: Pick<RequestOptions, 'signal'> & Resume) => (walkers.get(id) ?? refuse(`operation_unpaged: ${id}`))(args, options),
    json: (path: string, options?: RequestOptions) => http.json(path, options),
    request: (path: string, options?: RequestOptions) => http.request(path, options),
    paginate: (name: string, path: string, options?: RequestOptions) => walk(http, pagingOf(name), path, options),
  }) as unknown as Client<E>;
}
