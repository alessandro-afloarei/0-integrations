import type { ClientAppKeyOption, Entry, Operation, Paging, Param, Shape, TypeOf } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { appKeyOf, callBase, callRequest, createClient, defaultFetch, type CallOptions, type HttpClient, type HttpOptions, type ProviderResponse, type RequestOptions, signsEach } from './http.js';
import { classify, emptyAnswers, responseJson } from './http-response.js';
import { pages, walk, type Checkpoint } from './paging.js';
import { argumentShape, bytesPlaced, clashing, fill, firstPagePlaced, headPlaced, isImmutable, isRead, isRecord, jsonPlaced, linkCursorPlaced, linkPlaced, multipartPlaced, namesClientAppKey, optionalRecords, pagedParam, pagedRecords, pagingPlaced, placement, placeholders, readPath, readValues, setOwn, shapeAt, sinceRefused } from './rules.js';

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
const HEADER_PRINTABLE = /^[\t\x20-\x7e]*$/u;
const XML_INT = /^(?:0|[1-9]\d*)$/u;
const EMPTY_OBJ: Record<string, unknown> = {};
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

type Check = (value: unknown) => unknown;
const enum FieldKind { Other = 0, String = 1, Int = 2, Number = 3, Bool = 4, Unknown = 5 }
type CompiledField = { name: string; optional: boolean; listed: boolean; kind: FieldKind; check: Check };

function checkAnswer(check: Check, data: unknown): unknown {
  const value = check(data);
  if (value === INVALID) throw new ProviderHttpError('invalid_response', null);
  return value;
}

const fieldKindOf = (shape: Shape): FieldKind => shape === 'string' ? FieldKind.String
  : shape === 'integer' ? FieldKind.Int
  : shape === 'number' ? FieldKind.Number
  : shape === 'boolean' ? FieldKind.Bool
  : shape === 'unknown' ? FieldKind.Unknown : FieldKind.Other;

const checkUnknown: Check = value => value;
const checkString: Check = value => (typeof value === 'string' ? value : INVALID);
const checkInt: Check = value => (Number.isSafeInteger(value) ? value : INVALID);
const checkXmlInt: Check = value => {
  const read = typeof value === 'string' && XML_INT.test(value) ? Number(value) : value;
  return Number.isSafeInteger(read) ? read : INVALID;
};
const checkNumber: Check = value => (Number.isFinite(value) ? value : INVALID);
const checkBool: Check = value => (typeof value === 'boolean' ? value : INVALID);
const checkXmlBool: Check = value => (value === 'true' ? true : value === 'false' ? false : typeof value === 'boolean' ? value : INVALID);

const compiledShapes = new WeakMap<object, Check>();
const compiledXmlShapes = new WeakMap<object, Check>();

function compileShape(shape: Shape, xml = false): Check {
  if (shape === 'bytes') return platformBlob;
  if (typeof shape !== 'object') {
    if (shape === 'unknown') return checkUnknown;
    if (shape === 'string') return checkString;
    if (shape === 'integer') return xml ? checkXmlInt : checkInt;
    if (shape === 'number') return checkNumber;
    if (shape === 'boolean') return xml ? checkXmlBool : checkBool;
    return value => (value === shape ? value : INVALID);
  }
  const cache = xml ? compiledXmlShapes : compiledShapes;
  const immutable = isImmutable(shape);
  if (immutable) {
    const cached = cache.get(shape);
    if (cached !== undefined) return cached;
  }
  let check: Check;
  if (Array.isArray(shape)) {
    const elem = compileShape((shape as readonly [Shape])[0], xml);
    check = value => {
      if (!Array.isArray(value)) return INVALID;
      const len = value.length;
      const out = new Array<unknown>(len);
      for (let i = 0; i < len; i++) {
        const read = elem(value[i]);
        if (read === INVALID) return INVALID;
        out[i] = read;
      }
      return out;
    };
  } else {
    const entries = Object.entries(shape);
    const fields: CompiledField[] = new Array<CompiledField>(entries.length);
    for (let i = 0; i < entries.length; i++) {
      const [key, inner] = entries[i] as [string, Shape];
      const optional = key.endsWith('?');
      const name = optional ? key.slice(0, -1) : key;
      fields[i] = { name, optional, listed: xml && Array.isArray(inner), kind: fieldKindOf(inner), check: compileShape(inner, xml) };
    }
    const len = fields.length;
    check = !xml ? value => {
      if (!isRecord(value)) return INVALID;
      const out: Record<string, unknown> = {};
      for (let i = 0; i < len; i++) {
        const field = fields[i] as CompiledField;
        const { name, optional, kind } = field;
        if (!Object.hasOwn(value, name)) { if (optional) continue; return INVALID; }
        const raw = value[name];
        if (optional && (raw === undefined || raw === null)) continue;
        let read: unknown;
        if (kind === FieldKind.String) read = typeof raw === 'string' ? raw : INVALID;
        else if (kind === FieldKind.Int) read = Number.isSafeInteger(raw) ? raw : INVALID;
        else if (kind === FieldKind.Number) read = Number.isFinite(raw) ? raw : INVALID;
        else if (kind === FieldKind.Bool) read = typeof raw === 'boolean' ? raw : INVALID;
        else if (kind === FieldKind.Unknown) read = raw;
        else read = field.check(raw);
        if (read === INVALID) return INVALID;
        setOwn(out, name, read);
      }
      return out;
    } : value => {
      const object = value === '' ? EMPTY_OBJ : value;
      if (!isRecord(object)) return INVALID;
      const out: Record<string, unknown> = {};
      for (let i = 0; i < len; i++) {
        const field = fields[i] as CompiledField;
        const { name, optional, listed, check: innerCheck } = field;
        const has = Object.hasOwn(object, name);
        if (listed) {
          const raw = has ? object[name] : undefined;
          const found = raw === undefined || raw === null ? [] : Array.isArray(raw) ? [raw].flat() : [raw];
          const read = innerCheck(found);
          if (read === INVALID) return INVALID;
          setOwn(out, name, read);
          continue;
        }
        if (!has) { if (optional) continue; return INVALID; }
        const raw = object[name];
        if (optional && (raw === undefined || raw === null)) continue;
        const read = innerCheck(raw);
        if (read === INVALID) return INVALID;
        setOwn(out, name, read);
      }
      return out;
    };
  }
  if (immutable) cache.set(shape, check);
  return check;
}

const checkEmptyRecord = compileShape({}, false);
const checkXmlEmptyRecord = compileShape({}, true);

function refuse(cause: string): never { throw new TypeError(cause); }
const bare = () => Object.create(null) as Record<string, unknown>;
const blank = (value: unknown) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

type CompiledParam = { name: string; param: Param; check: Check; needsScalar: boolean };
type CompiledOp = {
  id: string;
  op: Operation;
  segments: readonly string[];
  last: string;
  baseUrl: string | undefined;
  head: boolean;
  idempotent: boolean;
  defaultBody: 'json' | 'form' | 'none';
  params: readonly CompiledParam[];
  resultCheck: Check | undefined;
  paged?: {
    shape: Paging;
    holder: readonly string[] | undefined;
    counted: boolean;
    firstNames: readonly string[];
    hasItem: boolean;
    itemCheck: Check | undefined;
  };
};
type CompiledEntry = {
  xml: boolean;
  signed: boolean;
  namesAppKey: boolean;
  ops: readonly CompiledOp[];
};
const compiledEntries = new WeakMap<Entry, CompiledEntry>();

function validateEntryStructure(entry: Entry): { operations: [string, Operation][]; bases: Map<string, string | undefined> } {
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
  return { operations, bases };
}

function compileOp(entry: Entry, id: string, op: Operation, xml: boolean, baseUrl: string | undefined, pagingOf: (name: string) => Paging): CompiledOp {
  const { paging, records, result } = op;
  const head = 'method' in op && op.method === 'HEAD';
  for (const path of op.anyOf?.flat() ?? []) if (argumentShape(op, path) === undefined) refuse(`param_group_unknown: ${id} ${path}`);
  if (op.anyOf?.length === 0 || op.anyOf?.some(set => set.length === 0)) refuse(`param_group_unknown: ${id}`);
  const params: CompiledParam[] = [];
  let hasBody = false;
  let hasForm = false;
  for (const [name, param] of Object.entries(op.params ?? {})) {
    if (param.in === 'body' && param.type !== 'bytes' && !param.whole) hasBody = true;
    if (param.in === 'form') hasForm = true;
    params.push({
      name, param, check: compileShape(param.type),
      needsScalar: param.in === 'path' || param.in === 'query' || (param.in === 'form' && !op.multipart) || param.in === 'header',
    });
  }
  const defaultBody = op.json || hasBody ? 'json' : hasForm ? 'form' : 'none';
  const idempotent = isRead(op) || ('method' in op && op.method === 'DELETE' && op.notFound === 'null');
  const segments = id.split('.');
  const last = segments.pop() ?? id;
  if (paging === undefined) {
    const resultCheck = head ? compileShape(result ?? {}, true)
      : result === undefined || result === 'bytes' ? undefined : compileShape(result, xml);
    return { id, op, segments, last, baseUrl, head, idempotent, defaultBody, params, resultCheck };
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
  const itemCheck = item === undefined ? (result === undefined ? undefined : compileShape(result, xml))
    : compileShape(item, xml);
  return {
    id, op, segments, last, baseUrl, head, idempotent, defaultBody, params, resultCheck: undefined,
    paged: { shape, holder, counted, firstNames, hasItem: item !== undefined, itemCheck },
  };
}

function compileEntryOps(entry: Entry, operations: readonly [string, Operation][], bases: ReadonlyMap<string, string | undefined>): CompiledEntry {
  const xml = entry.http.xml === true;
  const signed = signsEach(entry);
  const pagingOf = (name: string) => (entry.paging !== undefined && Object.hasOwn(entry.paging, name) ? entry.paging[name] : undefined) ?? refuse(`paging_unknown: ${name}`);
  const ops: CompiledOp[] = [];
  for (const [id, op] of operations) ops.push(compileOp(entry, id, op, xml, bases.get(id), pagingOf));
  return { xml, signed, namesAppKey: namesClientAppKey(entry), ops };
}

function operationRequest(compiled: CompiledOp, args: Given, signal: AbortSignal | undefined, signed: boolean): [string, CallOptions] {
  const { id, op, params, idempotent, defaultBody } = compiled;
  let pathVals: Record<string, unknown> | undefined;
  let queryVals: Record<string, string> | undefined;
  let bodyVals: Record<string, unknown> | undefined;
  let formVals: Record<string, string> | undefined;
  let varVals: Record<string, unknown> | undefined;
  let headerVals: Record<string, string> | undefined;
  const parts: [string, string | Blob][] | undefined = op.multipart ? [] : undefined;
  let file: Blob | undefined;
  let wholeBody: unknown;
  let hasWholeBody = false;
  const given = op.anyOf !== undefined ? bare() : undefined;
  for (let i = 0; i < params.length; i++) {
    const { name, param, check, needsScalar } = params[i] as CompiledParam;
    const value = Object.hasOwn(args, name) ? args[name] : undefined;
    if (value === undefined || (value === null && param.nullable !== true)) {
      if (param.required) refuse(`param_missing: ${name}`);
      continue;
    }
    const checked = value === null ? null : check(value);
    const scalar = typeof checked === 'string' || typeof checked === 'number' || typeof checked === 'boolean';
    const segments = param.in !== 'path' || !scalar ? undefined : param.segments ? String(checked).split('/') : [String(checked)];
    if (checked === INVALID || (checked !== null && param.enum !== undefined && !(typeof checked === 'string' && param.enum.includes(checked)))
      || (needsScalar && !scalar)
      || (param.in === 'header' && !HEADER_PRINTABLE.test(String(checked)))
      || (segments !== undefined && (segments.some(segment => segment === '' || segment === '.' || segment === '..')
        || (signed && param.segments !== true && String(checked).includes('/'))))) refuse(`param_invalid: ${name}`);
    if (given !== undefined) given[name] = checked;
    if (parts !== undefined && param.in === 'form') parts.push([name, param.type === 'bytes' ? checked as Blob : scalar ? String(checked) : JSON.stringify(checked)]);
    else if (param.type === 'bytes') file = checked as Blob;
    else if (param.in === 'body' && param.whole) { wholeBody = checked; hasWholeBody = true; }
    else if (param.in === 'path') (pathVals ??= bare())[name] = (segments ?? []).map(encodeURIComponent).join('/');
    else if (param.in === 'query') (queryVals ??= bare() as Record<string, string>)[name] = String(checked);
    else if (param.in === 'header') (headerVals ??= bare() as Record<string, string>)[name] = String(checked);
    else if (param.in === 'body') (bodyVals ??= bare())[name] = checked;
    else if (param.in === 'variables') (varVals ??= bare())[name] = checked;
    else (formVals ??= bare() as Record<string, string>)[name] = String(checked);
  }
  if (op.anyOf !== undefined && !op.anyOf.some(set => set.every(path => !blank(readPath(given, path))))) refuse(`param_group_missing: ${id}`);
  const bodyOpt: Partial<CallOptions> = parts !== undefined ? { parts }
    : file !== undefined ? { file }
    : hasWholeBody ? { json: wholeBody }
    : defaultBody === 'json' ? { json: bodyVals ?? bare() }
    : defaultBody === 'form' ? { form: formVals ?? (bare() as Record<string, string>) } : {};
  // A DELETE whose 404 is done is safe to send again: a retry after a first try that landed answers 404 (RFC 9110 §9.2.2).
  return callRequest('graphql' in op ? { graphql: op.graphql }
    : { method: op.method ?? 'GET', path: fill(op.path, name => pathVals?.[name] ?? refuse(`param_missing: ${name}`), id) }, {
    ...queryVals !== undefined && { query: queryVals },
    ...headerVals !== undefined && { headers: headerVals },
    ...bodyOpt,
    ...varVals !== undefined && { variables: varVals },
    idempotent,
    ...signal !== undefined && { signal },
  });
}

export function client<const E extends Entry>(entry: E, options: ClientOptions & ClientIdOption<E> & ClientAppKeyOption<E>): Client<E> {
  const { values: given, baseUrl, headers, minIntervalMs, beforeRequest, fetch, timeoutMs } = options;
  if (timeoutMs !== undefined && !(Number.isSafeInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= 2_147_483_647)) refuse('timeout_invalid');
  const values = readValues(entry, given);
  const immutable = isImmutable(entry);
  const cached = immutable ? compiledEntries.get(entry) : undefined;
  const validated = cached === undefined ? validateEntryStructure(entry) : undefined;
  const { clientId } = options;
  let key: [unknown] | undefined;
  const app = { get appKey() { return (key ??= [options.appKey])[0]; } };
  let compiled: CompiledEntry | undefined = cached;
  const http = createClient(entry, { values, clientId, get appKey() { return appKeyOf(entry, app, immutable ? compiled?.namesAppKey : namesClientAppKey(entry)); }, baseUrl, headers, minIntervalMs, timeoutMs, beforeRequest,
    fetch: fetch ?? defaultFetch(entry), foreignFetch: fetch,
    get token() { return options.token ?? ''; } });
  if (compiled === undefined) {
    const { operations, bases } = validated as { operations: [string, Operation][]; bases: Map<string, string | undefined> };
    compiled = compileEntryOps(entry, operations, bases);
    if (immutable) compiledEntries.set(entry, compiled);
  }
  const { xml, signed } = compiled;
  const holderCheck = xml ? checkXmlEmptyRecord : checkEmptyRecord;
  let baseClients: Map<string, HttpClient> | undefined;
  const clientAt = (url: string | undefined) => {
    if (url === undefined) return http;
    let found = baseClients?.get(url);
    if (found === undefined) {
      found = http.at(url);
      (baseClients ??= new Map()).set(url, found);
    }
    return found;
  };
  const walkers = new Map<string, (args?: Given, options?: Pick<RequestOptions, 'signal'> & Resume) => AsyncGenerator<Walked<unknown>>>();
  const pagingOf = (name: string) => (entry.paging !== undefined && Object.hasOwn(entry.paging, name) ? entry.paging[name] : undefined) ?? refuse(`paging_unknown: ${name}`);

  const api = bare();
  for (let i = 0; i < compiled.ops.length; i++) {
    const spec = compiled.ops[i] as CompiledOp;
    const { id, op, segments, last, paged } = spec;
    const on = clientAt(spec.baseUrl);
    let at = api;
    for (let s = 0; s < segments.length; s++) {
      const segment = segments[s] as string;
      at = (at[segment] ??= bare()) as Record<string, unknown>;
    }
    if (paged === undefined) {
      at[last] = async (args: Given = {}, { signal }: Pick<RequestOptions, 'signal'> = {}) => {
        try {
          const live = immutable ? spec : compileOp(entry, id, op, xml, spec.baseUrl, pagingOf);
          const request = operationRequest(live, args, signal, signed);
          const response = await (op.result === 'bytes' ? on.download(...request, op.link) : on.request(...request));
          const { result } = op;
          if (live.head && classify(entry, response) === null) {
            return checkAnswer(immutable ? spec.resultCheck as Check : compileShape(result ?? {}, true), Object.fromEntries(response.headers));
          }
          if ((result === undefined || (op.noContent !== undefined && response.status === 204)) && emptyAnswers.has(response)
            && classify(entry, response) === null) return null;
          const answer = responseJson(entry, response);
          const check = immutable ? spec.resultCheck : result === undefined || result === 'bytes' ? undefined : compileShape(result, xml);
          return check === undefined ? answer : checkAnswer(check, answer);
        } catch (error) {
          if (op.notFound === 'null' && error instanceof ProviderHttpError && error.code === 'not_found') return null;
          throw error;
        }
      };
      continue;
    }
    const walked = async function* (args: Given = {}, { signal, from }: { signal?: AbortSignal | undefined } & Resume = {}) {
      const live = immutable ? spec : compileOp(entry, id, op, xml, spec.baseUrl, pagingOf);
      const { shape, holder, counted, firstNames, hasItem, itemCheck } = live.paged ?? paged;
      const { records } = op;
      const [path, request] = operationRequest(live, args, undefined, signed);
      for await (const { items, next, done } of pages(on, shape, path, signal ? { ...request, signal } : request, op.noContent && entry, firstNames, from, [entry.id, id, op])) {
        const page: Walked<unknown> = { records: [], skipped: [], next, done };
        let liveHasItem = hasItem;
        let liveCheck = itemCheck;
        if (!immutable) {
          const liveResult = op.result;
          const liveList = records === undefined ? liveResult : liveResult === undefined ? ['unknown'] as const : shapeAt(liveResult, records);
          const liveItem = Array.isArray(liveList) ? (liveList as readonly [Shape])[0] : undefined;
          liveHasItem = liveItem !== undefined;
          liveCheck = liveItem === undefined ? (liveResult === undefined ? undefined : compileShape(liveResult, xml)) : compileShape(liveItem, xml);
        }
        for (const answer of items) {
          if (!liveHasItem) { page.records.push(liveCheck === undefined ? answer : checkAnswer(liveCheck, answer)); continue; }
          const read = records === undefined ? answer : readPath(answer, records);
          const found = xml && (read !== undefined || holder === undefined) ? [read ?? []].flat() : read;
          if ((found === undefined || found === null) && (counted || (holder !== undefined && holderCheck(holder.reduce<unknown>((value, key) => readPath(value, key), answer)) !== INVALID))) continue;
          if (!Array.isArray(found)) throw new ProviderHttpError('invalid_response', null);
          const check = liveCheck as Check;
          for (let j = 0; j < found.length; j++) {
            const item: unknown = found[j];
            const parsed = check(item);
            if (parsed !== INVALID) { page.records.push(parsed); continue; }
            const itemId = typeof item === 'object' && item !== null && 'id' in item ? item.id : null;
            page.skipped.push(typeof itemId === 'string' || typeof itemId === 'number' ? String(itemId) : null);
          }
        }
        yield page;
      }
    };
    walkers.set(id, walked);
    at[last] = async function* (args: Given = {}, { signal, onSkipped }: Pick<RequestOptions, 'signal'> & Paged = {}) {
      for await (const { records: batch, skipped } of walked(args, { signal })) {
        if (skipped.length > 0) onSkipped?.(skipped);
        yield* batch;
      }
    };
  }
  return Object.assign(api, {
    walk: (id: string, args?: Given, options?: Pick<RequestOptions, 'signal'> & Resume) => (walkers.get(id) ?? refuse(`operation_unpaged: ${id}`))(args, options),
    json: (path: string, options?: RequestOptions) => http.json(path, options),
    request: (path: string, options?: RequestOptions) => http.request(path, options),
    paginate: (name: string, path: string, options?: RequestOptions) => walk(http, pagingOf(name), path, options),
  }) as unknown as Client<E>;
}
