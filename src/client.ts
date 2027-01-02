import type { ClientAppKeyOption, Entry, Operation, Paging, Shape, TypeOf } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { appKeyOf, callBase, callRequest, createClient, defaultFetch, type CallEvent, type CallOptions, type CallRequest, type HttpOptions, type ProviderResponse, type RequestOptions, type RetryOptions, signsEach } from './http.js';
import { classify, emptyAnswers, requestIdOf, responseJson } from './http-response.js';
import { pages, walk, type Checkpoint } from './paging.js';
import { entryId } from './parse.js';
import { argumentShape, bytesPlaced, callKindOf, clashing, fill, firstPagePlaced, frozenMemo, headPlaced, isRead, isRecord, jsonPlaced, linkCursorPlaced, linkPlaced, multipartPlaced, namesClientAppKey, oncePlaced, optionalRecords, pagedParam, pagedRecords, pagingPlaced, placement, placeholders, readPath, readValues, setOwn, shapeAt, sinceRefused, type CallKind } from './rules.js';

export type { CallEvent, CallRequest, Checkpoint, ProviderResponse, RequestOptions, RetryOptions };
export { guardedFetch } from './guard.js';

type ArgOf<P> = (P extends { enum: readonly (infer E)[] } ? E : P extends { type: infer S } ? TypeOf<S> : never)
  | (P extends { nullable: true } ? null : never);
type Args<O> = O extends { params: infer Ps }
  ? { -readonly [K in keyof Ps as Ps[K] extends { required: true } ? K : never]: ArgOf<Ps[K]> }
    & { -readonly [K in keyof Ps as Ps[K] extends { required: true } ? never : K]?: ArgOf<Ps[K]> }
  : Record<string, never>;
/**
 * A field of a record that is not as the entry declares it. `field` is its path in the record, or `''` for the record itself. `got` is the kind of what was there, as
 * `null`, `text` or `missing`, and never the value. `skipped` says that the record was left out for it. Otherwise only the field was, by `lenient`.
 */
export type Misread = { id: string | null; field: string; expected: string; got: string; skipped: boolean };
type Lenient = {
  /** Keeps a record whose only trouble is in optional fields, without those fields. */
  lenient?: boolean };
type Paged = Lenient & { onSkipped?: (ids: (string | null)[]) => void; onMisread?: (found: Misread[]) => void };
type Resume = Lenient & { from?: Checkpoint | null; lookbackMs?: number };
type Walked<R> = { records: R[]; raw: unknown[]; skipped: (string | null)[]; misread: Misread[]; next: Checkpoint | null; done: boolean };
type Extra = {
  /** Fields of the provider that the entry does not declare, such as an account's custom ones, sent beside the declared arguments. */
  extra?: Readonly<Record<string, unknown>> };
type Keyed = {
  /** A text of your own for this write, such as the id of the order it is for. Sent again with the same one, it is made once. */
  idempotencyKey?: string };
type Held<P> = P extends { whole: true } | { type: 'bytes' } ? never : P extends { in: 'body' | 'form' | 'variables' } ? P : never;
type TakesExtra<O> = O extends { multipart: true } ? false : O extends { json: true } ? true : O extends { params: infer Ps } ? [Held<Ps[keyof Ps]>] extends [never] ? false : true : false;
type Common = Pick<RequestOptions, 'signal' | 'retry'>;
type Asked<O, Own = O extends { paging: string } ? Paged : (TakesExtra<O> extends true ? Extra : unknown) & (O extends { once: object } ? Keyed : unknown)> = Record<string, never> extends Args<O>
  ? [args?: Args<O>, options?: Common & Own] : [args: Args<O>, options?: Common & Own];
// An argument that is the key may be given as the option instead.
type KeyArgument<O> = O extends { once: { name: infer N }; params: infer Ps } ? N & keyof Ps : never;
type CallArgs<O, Own = never> = ([Own] extends [never] ? Asked<O> : Asked<O, Own>)
  | ([KeyArgument<O>] extends [never] ? never : [args: Omit<Args<O>, KeyArgument<O>>, options: Common & Extra & Required<Keyed>]);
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

export type ClientOptions = Omit<HttpOptions, 'token' | 'fetch' | 'appKey' | 'foreignFetch'> & {
  token: string | undefined | HttpOptions['token'];
  fetch?: typeof fetch;
  /** @deprecated Ignored; pass `fetch` instead. */
  foreignFetch?: typeof fetch | undefined;
};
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

type Miss = { path: string; expected: string; got: string };
// What a check found wrong: `failed` with an answer of INVALID, `left` for the optional fields it went on without.
type Misses = { lenient: boolean; failed?: Miss | undefined; left: Miss[] };
type Check = (value: unknown, misses: Misses) => unknown;
const noted = (lenient = false): Misses => ({ lenient, left: [] });
const kindOf = (value: unknown) => (value === undefined ? 'missing' : value === null ? 'null' : Array.isArray(value) ? 'list' : typeof value === 'string' ? 'text' : typeof value);
const wanted = (shape: Shape) => (typeof shape === 'object' ? Array.isArray(shape) ? 'list' : 'object' : typeof shape === 'string' && Object.hasOwn(scalars, shape) ? shape === 'string' ? 'text' : shape : JSON.stringify(shape));
const missed = ({ failed }: Misses, shape: Shape, value: unknown): Miss => failed ?? { path: '', expected: wanted(shape), got: kindOf(value) };
// The same miss, seen from the object or the list that holds the value.
const under = (key: string, miss: Miss): Miss => ({ ...miss, path: miss.path === '' ? key : `${key}.${miss.path}` });
const leftUnder = ({ left }: Misses, key: string, before: number) => { if (left.length > before) for (const miss of left.splice(before)) left.push(under(key, miss)); };
// What the provider sent for each object of a typed answer.
const sources = new WeakMap<object, unknown>();

/**
 * The whole record the provider sent for a record or a nested object of a typed answer, with the fields the entry does not declare, custom ones too.
 * It belongs to that very object: a copy of it, or one read back from JSON, gives `undefined`.
 */
export const rawOf = (record: object): unknown => sources.get(record);

const scalars = {
  bytes: platformBlob,
  unknown: value => value,
  string: value => (typeof value === 'string' ? value : INVALID),
  integer: value => (Number.isSafeInteger(value) ? value : INVALID),
  number: value => (Number.isFinite(value) ? value : INVALID),
  boolean: value => (typeof value === 'boolean' ? value : INVALID),
} satisfies Record<string, (value: unknown) => unknown>;
// XML is text: an integer or a boolean is read only in its canonical form.
const xmlInteger = (value: unknown) => scalars.integer(typeof value === 'string' && /^(?:0|[1-9]\d*)$/u.test(value) ? Number(value) : value);
const xmlBoolean = (value: unknown) => (value === 'true' || value === 'false' ? value === 'true' : scalars.boolean(value));

function compiled(shape: Exclude<Shape, string | boolean>, xml: boolean): Check {
  if (Array.isArray(shape)) {
    const inner = (shape as readonly [Shape])[0], check = checkOf(inner, xml);
    return (value, misses) => {
      if (!Array.isArray(value)) return INVALID;
      const items: unknown[] = [];
      for (let index = 0; index < value.length; index++) {
        const before = misses.left.length, read = check(value[index], misses);
        if (read === INVALID) { misses.failed = under(String(index), missed(misses, inner, value[index])); return INVALID; }
        leftUnder(misses, String(index), before);
        items.push(read);
      }
      return items;
    };
  }
  const fields = Object.entries(shape).map(([key, inner]) => ({ name: key.endsWith('?') ? key.slice(0, -1) : key, optional: key.endsWith('?'),
    listed: xml && Array.isArray(inner), inner, check: checkOf(inner, xml) }));
  return (value, misses) => {
    const object = xml && value === '' ? {} : value;
    if (!isRecord(object)) return INVALID;
    const kept: Record<string, unknown> = {};
    for (const { name, optional, listed, inner, check } of fields) {
      const raw = Object.hasOwn(object, name) ? object[name] : undefined;
      const found = listed ? [raw ?? []].flat() : raw;
      if (optional && (found === undefined || found === null)) continue;
      const before = misses.left.length, read = Object.hasOwn(object, name) || listed ? check(found, misses) : INVALID;
      if (read === INVALID) {
        const miss = under(name, missed(misses, inner, found));
        // What was left out inside it goes with it.
        misses.left.length = before;
        misses.failed = miss;
        if (!misses.lenient || !optional) return INVALID;
        misses.left.push(miss);
        misses.failed = undefined;
        continue;
      }
      leftUnder(misses, name, before);
      setOwn(kept, name, read);
    }
    sources.set(kept, value);
    return kept;
  };
}
const jsonChecks = frozenMemo((shape: Exclude<Shape, string | boolean>) => compiled(shape, false));
const xmlChecks = frozenMemo((shape: Exclude<Shape, string | boolean>) => compiled(shape, true));

function checkOf(shape: Shape, xml = false): Check {
  if (typeof shape === 'object') return (xml ? xmlChecks : jsonChecks)(shape);
  if (xml && shape === 'integer') return xmlInteger;
  if (xml && shape === 'boolean') return xmlBoolean;
  return typeof shape === 'string' && Object.hasOwn(scalars, shape) ? scalars[shape as keyof typeof scalars] : value => (value === shape ? value : INVALID);
}

function answerOf(shape: Shape, xml: boolean, data: unknown, response?: ProviderResponse): unknown {
  const misses = noted(), value = checkOf(shape, xml)(data, misses);
  if (value !== INVALID) return value;
  const { path, expected, got } = missed(misses, shape, data);
  throw new ProviderHttpError('invalid_response', null, `${path === '' ? 'answer' : path}: expected ${expected}, got ${got}`, { requestId: response ? requestIdOf(response) : null });
}

function refuse(cause: string): never { throw new TypeError(cause); }
const bare = () => Object.create(null) as Record<string, unknown>;

// Puts undeclared fields beside the declared ones, also inside a declared object. A declared field is an argument: its check, or its fixed value, is not to be got around.
function added(held: Given, shape: Readonly<Record<string, Shape>>, extra: Given, at = ''): Record<string, unknown> {
  const joined: Record<string, unknown> = { ...held };
  for (const [name, value] of Object.entries(extra)) {
    if (value === undefined) continue;
    // A `toJSON` would write the whole object anew.
    if (typeof value === 'function') refuse(`extra_invalid: ${at}${name}`);
    const declared = Object.hasOwn(shape, name) ? shape[name] : Object.hasOwn(shape, `${name}?`) ? shape[`${name}?`] : undefined;
    // An object the call leaves out may only begin here if none of its fields is required, or fixed.
    const inner = Object.hasOwn(held, name) ? held[name] : declared !== undefined && checkOf(declared)({}, noted());
    if (declared === undefined) setOwn(joined, name, value);
    else if (isRecord(declared) && isRecord(value) && isRecord(inner)) setOwn(joined, name, added(inner, declared, value, `${at}${name}.`));
    else refuse(`extra_declared: ${at}${name}`);
  }
  return joined;
}

// The arguments and the headers with the key in its place, and whether there is one. An app may give it as the argument that some entries have for it.
const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
function withKey(id: string, { once, params }: Operation, args: Given, key: string | undefined): { args: Given; header: Record<string, string>; keyed: boolean } {
  if (once === undefined) return key === undefined ? { args, header: {}, keyed: false } : refuse(`idempotency_key_unsupported: ${id}`);
  const { name, max = 255, uuid } = once, argument = params !== undefined && Object.hasOwn(params, name), given = argument && Object.hasOwn(args, name) ? args[name] : undefined;
  const usable = (value: unknown) => typeof value === 'string' && value.length <= max && /^[\x21-\x7e]+$/u.test(value) && (!uuid || UUID.test(value));
  // A blank argument is no key, and a write with it is not safe to send again.
  if (key === undefined) return { args, header: {}, keyed: usable(given) };
  if (given !== undefined) refuse(`idempotency_key_twice: ${id}`);
  if (!usable(key)) refuse(`idempotency_key_invalid: ${id}`);
  return argument ? { args: { ...args, [name]: key }, header: {}, keyed: true } : { args, header: { [name]: key }, keyed: true };
}

function operationRequest(id: string, op: Operation, asked: Given, signal: AbortSignal | undefined, signed: boolean, extra?: Given, idempotencyKey?: string): [string, CallOptions] {
  // Before what is missing: a misspelt name is why it is.
  for (const [name, value] of Object.entries(asked)) if (value !== undefined && !Object.hasOwn(op.params ?? {}, name)) refuse(`param_unknown: ${name}`);
  const { args, header, keyed } = withKey(id, op, asked, idempotencyKey);
  const at = { path: bare(), query: bare(), body: bare(), form: bare(), variables: bare(), header: Object.assign(bare(), header) };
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
    const checked = value === null ? null : checkOf(param.type)(value, noted());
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
  const params = Object.values(op.params ?? {});
  const json = op.json || params.some(param => param.in === 'body' && param.type !== 'bytes' && !param.whole);
  const form = !json && !op.multipart && params.some(param => param.in === 'form');
  if (extra !== undefined) {
    const place = 'graphql' in op ? 'variables' : json ? 'body' : form ? 'form' : refuse(`extra_unplaced: ${id}`);
    at[place] = added(at[place], Object.fromEntries(Object.entries(op.params ?? {}).filter(([, param]) => param.in === place).map(([name, param]) => [name, param.type])), extra);
    if (form) at.form = Object.fromEntries(Object.entries(at.form).map(([name, value]) => [name,
      typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : refuse(`extra_invalid: ${name}`)]));
  }
  // Retrying DELETE with notFound: 'null' is safe: 404 treats a prior success as done (RFC 9110 §9.2.2). So is any call the provider knows again by its key.
  // Any other write is left to the client, which sends it again only when it was refused. `false` would say never.
  const repeatable = isRead(op) || ('method' in op && op.method === 'DELETE' && op.notFound === 'null') || keyed;
  return callRequest('graphql' in op ? { graphql: op.graphql }
    : { method: op.method ?? 'GET', path: fill(op.path, name => at.path[name] ?? refuse(`param_missing: ${name}`), id) }, {
    ...(Object.keys(at.query).length > 0 ? { query: at.query as Record<string, string> } : {}),
    ...(Object.keys(at.header).length > 0 ? { headers: at.header } : {}),
    ...(op.multipart ? { parts } : file ? { file } : hasWholeBody ? { json: wholeBody }
      : json ? { json: at.body } : form ? { form: at.form as Record<string, string> } : {}),
    variables: at.variables, ...repeatable ? { idempotent: true } : { write: true }, ...(signal ? { signal } : {}) });
}

const pagingOf = (entry: Entry, name: string) => (entry.paging !== undefined && Object.hasOwn(entry.paging, name) ? entry.paging[name] : undefined) ?? refuse(`paging_unknown: ${name}`);
const namesKey = frozenMemo(namesClientAppKey);

const checked = frozenMemo((entry: Entry) => {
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
    if (!oncePlaced(entry, op)) refuse(`once_unplaced: ${id}`);
    if ('path' in op && placeholders(op.path).includes('appKey')) refuse(`app_key_unplaced: ${entry.id}`);
    if (op.noContent !== undefined && (!isRead(op) || op.result === undefined || op.result === 'bytes')) refuse(`no_content_unplaced: ${id}`);
    if (sinceRefused(op, op.paging === undefined ? undefined : entry.paging?.[op.paging])) refuse(`since_unplaced: ${id}`);
  }
  return bases;
});

type Planned = { id: string; op: Operation; kind: CallKind; head: boolean; records: Operation['records']; result: Operation['result'];
  paged?: { shape: Paging; holder: readonly string[] | undefined; item: Shape | undefined; counted: boolean; firstNames: string[] } };

const plans = frozenMemo((entry: Entry) => Object.entries(entry.operations ?? {}).map(([id, op]): Planned => {
  const { paging, records, result } = op;
  const head = 'method' in op && op.method === 'HEAD', kind = callKindOf(op);
  for (const path of op.anyOf?.flat() ?? []) if (argumentShape(op, path) === undefined) refuse(`param_group_unknown: ${id} ${path}`);
  if (op.anyOf?.length === 0 || op.anyOf?.some(set => set.length === 0)) refuse(`param_group_unknown: ${id}`);
  if (paging === undefined) return { id, op, kind, head, records, result };
  const shape = op.notFound === undefined ? pagingOf(entry, paging) : refuse(`not_found_paged: ${id}`);
  const holder = optionalRecords(op);
  if (!pagedRecords(op, shape) || (shape.kind === 'last' && holder !== undefined)) refuse(`records_unpaged: ${id}`);
  if (!pagingPlaced(op, shape)) refuse(`paging_unplaced: ${id}`);
  const sent = pagedParam(op, shape);
  if (sent !== undefined) refuse(`param_paged: ${id} ${sent}`);
  const list = records === undefined ? result : result === undefined ? ['unknown'] as const : shapeAt(result, records);
  const item = Array.isArray(list) ? (list as readonly [Shape])[0] : records === undefined ? undefined : refuse(`records_unshaped: ${id}`);
  const counted = (shape.kind === 'page' || shape.kind === 'offset') && shape.total !== undefined;
  const firstNames = Object.keys(op.params ?? {}).filter(name => op.params?.[name]?.firstPage);
  return { id, op, kind, head, records, result, paged: { shape, holder, item, counted, firstNames } };
}));

export function client<const E extends Entry>(entry: E, options: ClientOptions & ClientIdOption<E> & ClientAppKeyOption<E>): Client<E> {
  const { values: given, baseUrl, headers, minIntervalMs, beforeRequest, fetch, timeoutMs, pace, retry, onCall } = options;
  if (timeoutMs !== undefined && !(Number.isSafeInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= 2_147_483_647)) refuse('timeout_invalid');
  const values = readValues(entry, given);
  const bases = checked(entry);
  const { clientId } = options;
  let key: [unknown] | undefined;
  const app = { get appKey() { return (key ??= [options.appKey])[0]; } };
  const http = createClient(entry, { values, clientId, get appKey() { return appKeyOf(entry, app, namesKey(entry)); }, baseUrl, headers, minIntervalMs, timeoutMs, beforeRequest, pace, retry, onCall,
    fetch: fetch ?? defaultFetch(entry), foreignFetch: fetch,
    get token() { return options.token ?? ''; } });
  const xml = entry.http.xml === true;
  const signed = signsEach(entry);
  const walkers = new Map<string, (args?: Given, options?: Common & Resume) => AsyncGenerator<Walked<unknown>>>();

  function operation({ id, op, kind, head, records, result, paged }: Planned) {
    const on = () => http.at(bases.get(id), { operation: id, kind, path: 'path' in op ? op.path : null, mayMiss: op.notFound === 'null', mayBeEmpty: head || result === undefined || (op.noContent !== undefined && 204) });
    if (paged === undefined) {
      return async (args: Given = {}, { signal, retry, extra, idempotencyKey }: Common & Extra & Keyed = {}) => {
        try {
          const [path, sent] = operationRequest(id, op, args, signal, signed, extra, idempotencyKey), request = [path, { ...sent, ...retry && { retry } }] as const;
          const response = await (result === 'bytes' ? on().download(...request, op.link) : on().request(...request));
          // A copy, which has no `rawOf`: the other headers are not part of the answer.
          if (head && classify(entry, response) === null) return { ...answerOf(result ?? {}, true, Object.fromEntries(response.headers), response) as object };
          if ((result === undefined || (op.noContent !== undefined && response.status === 204)) && emptyAnswers.has(response)
            && classify(entry, response) === null) return null;
          const answer = responseJson(entry, response);
          return result === undefined || result === 'bytes' ? answer : answerOf(result, xml, answer, response);
        } catch (error) {
          if (op.notFound === 'null' && error instanceof ProviderHttpError && error.code === 'not_found') return null;
          throw error;
        }
      };
    }
    const { shape, holder, item, counted, firstNames } = paged;
    const walked = async function* (args: Given = {}, { signal, retry, from, lookbackMs, lenient, idempotencyKey }: { signal?: AbortSignal | undefined } & Pick<Common, 'retry'> & Resume & Keyed = {}) {
      const [path, request] = operationRequest(id, op, args, undefined, signed, undefined, idempotencyKey);
      for await (const { items, next, done } of pages(on(), shape, path, { ...request, ...(signal ? { signal } : {}), ...retry && { retry } }, op.noContent && entry, firstNames, from, [entry.id, id, op], lookbackMs)) {
        const page: Walked<unknown> = { records: [], raw: [], skipped: [], misread: [], next, done };
        for (const answer of items) {
          if (item === undefined) { page.raw.push(answer); page.records.push(result === undefined ? answer : answerOf(result, xml, answer)); continue; }
          const read = records === undefined ? answer : readPath(answer, records);
          const found = xml && (read !== undefined || holder === undefined) ? [read ?? []].flat() : read;
          if ((found === undefined || found === null) && (counted || (holder !== undefined && checkOf({}, xml)(holder.reduce<unknown>((value, key) => readPath(value, key), answer), noted()) !== INVALID))) continue;
          if (!Array.isArray(found)) throw new ProviderHttpError('invalid_response', null);
          page.raw = page.raw.concat(found);
          // Once for the page: an entry that is not frozen has its checks built anew at each call.
          const check = checkOf(item, xml);
          for (const entry of found as unknown[]) {
            const misses = noted(lenient), record = check(entry, misses), id = entryId(entry), skipped = record === INVALID;
            if (skipped) page.skipped.push(id);
            else page.records.push(record);
            for (const { path, expected, got } of skipped ? [missed(misses, item, entry)] : misses.left) page.misread.push({ id, field: path, expected, got, skipped });
          }
        }
        yield page;
      }
    };
    walkers.set(id, walked);
    return async function* (args: Given = {}, { signal, retry, onSkipped, onMisread, lenient = false, idempotencyKey }: Common & Paged & Keyed = {}) {
      for await (const { records, skipped, misread } of walked(args, { signal, lenient, ...retry && { retry }, ...idempotencyKey !== undefined && { idempotencyKey } })) {
        if (skipped.length > 0) onSkipped?.(skipped);
        if (misread.length > 0) onMisread?.(misread);
        yield* records;
      }
    };
  }

  const api = bare();
  for (const planned of plans(entry)) {
    const segments = planned.id.split('.');
    const last = segments.pop() ?? planned.id;
    let at = api;
    for (const segment of segments) at = (at[segment] ??= bare()) as Record<string, unknown>;
    at[last] = operation(planned);
  }
  return Object.assign(api, {
    walk: (id: string, args?: Given, options?: Common & Resume) => (walkers.get(id) ?? refuse(`operation_unpaged: ${id}`))(args, options),
    json: (path: string, options?: RequestOptions) => http.json(path, options),
    request: (path: string, options?: RequestOptions) => http.request(path, options),
    paginate: (name: string, path: string, options?: RequestOptions) => walk(http, pagingOf(entry, name), path, options),
  }) as unknown as Client<E>;
}
