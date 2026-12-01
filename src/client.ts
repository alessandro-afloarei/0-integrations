import type { AppKeyOption, Entry, Operation, Shape, TypeOf } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { appKeyOf, callBase, callRequest, createClient, defaultFetch, type CallOptions, type HttpOptions, type ProviderResponse, type RequestOptions, signsEach } from './http.js';
import { classify, emptyAnswers, responseJson } from './http-response.js';
import { isBound, pages, walk, type Checkpoint } from './paging.js';
import { parseAnswer, parseEntries } from './parse.js';
import { argumentShape, bytesPlaced, clashing, fill, firstPagePlaced, headPlaced, isLiteral, isRead, jsonPlaced, linkPlaced, listOf, multipartPlaced, optionalRecords, pagedParam, pagedRecords, pagingPlaced, placed, placeholders, readPath, readValues, shapeAt, sinceRefused } from './rules.js';

export type { ProviderResponse, RequestOptions };
export { guardedFetch } from './guard.js';

/** An argument's type: one of its `enum`, else its shape's, and `null` when it is `nullable`. */
type ArgOf<P> = (P extends { enum: readonly (infer E)[] } ? E : P extends { type: infer S } ? TypeOf<S> : never)
  | (P extends { nullable: true } ? null : never);
/** An operation's arguments: the required ones required, the rest optional. */
type Args<O> = O extends { params: infer Ps }
  ? { -readonly [K in keyof Ps as Ps[K] extends { required: true } ? K : never]: ArgOf<Ps[K]> }
    & { -readonly [K in keyof Ps as Ps[K] extends { required: true } ? never : K]?: ArgOf<Ps[K]> }
  : Record<string, never>;
/** A paged operation's own option: called once for each page that skipped a record, with what it skipped. */
type Paged = { onSkipped?: (ids: (string | null)[]) => void };
/** `walk`'s own option: a page's `next`, as it was yielded, to read on after that page. */
type Resume = { from?: Checkpoint | null };
/** A page as `walk` yields it: its records, the ids of those skipped, the value that resumes after it, and whether it
 * is the pass's last. */
type Walked<R> = { records: R[]; skipped: (string | null)[]; next: Checkpoint | null; done: boolean };
/** A call's arguments and options (with `Own`, a paged operation's own), the arguments left out when none is required. */
type CallArgs<O, Own = O extends { paging: string } ? Paged : unknown> = Record<string, never> extends Args<O>
  ? [args?: Args<O>, options?: Pick<RequestOptions, 'signal'> & Own] : [args: Args<O>, options?: Pick<RequestOptions, 'signal'> & Own];
/** Whether a segment is a canonical list index (`0`, `12`; never `01`, `-1`, `1e0`), as `shapeAt` reads one. */
type Index<H> = H extends `-${string}` ? false : H extends `${infer N extends bigint}` ? `${N}` extends H ? true : false : false;
/** The type at a dotted path: a list's element by a canonical index, the path's last segment too; else an object's key
 * (a `key?` named without its `?`, its undefined dropped), the whole rest tried as one key first, as `readPath` reads
 * keys. */
type Get<T, P> = T extends readonly (infer E)[] ? P extends `${infer H}.${infer R}` ? Index<H> extends true ? Get<NonNullable<E>, R> : never
  : Index<P> extends true ? NonNullable<E> : never
  : P extends keyof T ? NonNullable<T[P]> : P extends `${infer H}.${infer R}` ? H extends keyof T ? Get<NonNullable<T[H]>, R> : never : never;
/** An operation's answer: its `result`'s type, else unknown. */
type Result<O> = O extends { result: 'bytes' } ? Response : O extends { result: infer S } ? TypeOf<S> : unknown;
/** What a paged operation yields: an element of the list at `records`, else of a list `result`, else each page's whole
 * answer. */
type Item<O> = O extends { records: infer P } ? Get<Result<O>, P> extends readonly (infer E)[] ? E : unknown
  : O extends { result: readonly [infer S] } ? TypeOf<S> : Result<O>;
/** An operation as a method: a paged one yields its records. */
type MethodOf<O> = (...call: CallArgs<O>) => O extends { paging: string }
  ? AsyncGenerator<Item<O>, void, undefined> : Promise<Result<O> | (O extends { notFound: 'null' } | { noContent: 'null' } ? null : never)>;
/** Dotted ids as nested objects, by each id's first segment: `'issues.list'` is `issues.list`. */
type Nest<T> = { [K in keyof T as K extends `${infer H}.${string}` ? H : K]: K extends `${infer H}.${string}`
  ? Nest<{ [J in keyof T as J extends `${H}.${infer R}` ? R : never]: T[J] }> : T[K] };

/** The ids of an entry's paged operations; any id on an entry typed `Entry`. */
type PagedId<Ops> = string extends keyof Ops ? string : { [K in keyof Ops]: Ops[K] extends { paging: string } ? K : never }[keyof Ops] & string;

/** The typed client of an entry: its operations, nested by id, `walk` page by page, and the raw calls. */
export type Client<E extends Entry> = Nest<{ [K in keyof E['operations']]: MethodOf<E['operations'][K]> }> & {
  walk<K extends PagedId<NonNullable<E['operations']>>>(id: K, ...call: CallArgs<NonNullable<E['operations']>[K], Resume>):
    AsyncGenerator<Walked<Item<NonNullable<E['operations']>[K]>>, void, undefined>;
  json(path: string, options?: RequestOptions): Promise<unknown>;
  request(path: string, options?: RequestOptions): Promise<ProviderResponse>;
  paginate(paging: keyof NonNullable<E['paging']> & string, path: string, options?: RequestOptions): AsyncGenerator<unknown, void, undefined> };

/** `createClient`'s options, with `token` also a plain string (a missing or blank one is refused when a request needs it)
 * and `fetch` by default the global one, or `guardedFetch` for an entry whose host is typed (`http.host: '*'`). */
export type ClientOptions = Omit<HttpOptions, 'token' | 'fetch' | 'appKey'> & { token: string | undefined | HttpOptions['token']; fetch?: typeof fetch };
/** `clientId` is required where the entry's sign-in is OAuth 2 and its headers name `{clientId}`, refused on a key or
 * token sign-in and on an OAuth 2 sign-in whose headers do not name it, and optional where the types cannot tell (an
 * entry typed `Entry`). */
type Headed<E extends Entry> = E['http'] extends { headers: infer H } ? H[keyof H] : never;
type ClientIdOption<E extends Entry> = [E['auth'][0]['kind']] extends ['oauth2'] ? string extends Headed<E> ? { clientId?: string }
  : [Extract<Headed<E>, `${string}{clientId}${string}`>] extends [never] ? { clientId?: never } : { clientId: string }
  : [E['auth'][0]['kind']] extends ['key' | 'token'] ? { clientId?: never } : { clientId?: string };
type Given = Readonly<Record<string, unknown>>;

const INVALID = Symbol('invalid');
/** A platform getter's answer for a value, never a subclass's own: it throws for an object that is no real Blob. */
const own = (prototype: object, key: string, value: unknown) => Object.getOwnPropertyDescriptor(prototype, key)?.get?.call(value) as unknown;
/** A `Blob` argument as the platform's own Blob (or File) over the same bytes, read once here: no getter or `stream` of a
 * subclass reaches the request, and one whose `size` or `type` says other than its bytes is INVALID. A slice shares the
 * bytes, so a file opened from disk stays there. */
function platformBlob(value: unknown): Blob | typeof INVALID {
  try {
    if (!(value instanceof Blob)) return INVALID;
    const [size, type] = [own(Blob.prototype, 'size', value), own(Blob.prototype, 'type', value)] as [number, string];
    if (value.size !== size || value.type !== type) return INVALID;
    const bytes = Blob.prototype.slice.call(value, 0, size, type);
    return value instanceof File ? new File([bytes], own(File.prototype, 'name', value) as string, { type }) : bytes;
  } catch {
    return INVALID; // no real Blob: the platform's getter or its prototype refused it
  }
}
/** A value read by its shape: declared keys only, a `key?` missing or null left out, a literal only itself; INVALID when it
 * does not fit. Read from text (XML, or a HEAD's headers), an `integer` is canonical digits (`0`, or no leading zero) and
 * a `boolean` exactly `true` or `false`; from XML, which cannot say a list of none or of one, a list key absent is `[]`
 * and one element `[it]`, and an object an empty element (`''`) is `{}`. */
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
  if (typeof object !== 'object' || object === null || Array.isArray(object)) return INVALID;
  const kept: [string, unknown][] = [];
  for (const [key, inner] of Object.entries(shape)) {
    const name = key.endsWith('?') ? key.slice(0, -1) : key;
    const listed = xml && Array.isArray(inner);
    const own = Object.hasOwn(object, name) ? (object as Given)[name] : undefined;
    const found = listed ? [own ?? []].flat() : own;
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
/** A record with no prototype, so a key such as `__proto__` stays an own key. */
const bare = () => Object.create(null) as Record<string, unknown>;

/** The request an operation's arguments make: each declared one checked by its shape and sent in its place. */
function operationRequest(id: string, op: Operation, args: Given, signal: AbortSignal | undefined, signed: boolean): [string, CallOptions] {
  const at = { path: bare(), query: bare(), body: bare(), form: bare(), variables: bare(), header: bare() };
  const parts: [string, string | Blob][] = []; // a multipart operation's form arguments, in declared order
  let file: Blob | undefined; // a body parameter of type 'bytes': the whole body
  const given = bare(); // each argument as checked, for `anyOf`
  for (const [name, param] of Object.entries(op.params ?? {})) {
    const value = Object.hasOwn(args, name) ? args[name] : undefined;
    if (value === undefined || (value === null && param.nullable !== true)) {
      if (param.required) refuse(`param_missing: ${name}`);
      continue;
    }
    const checked = value === null ? null : shaped(param.type, value);
    const scalar = typeof checked === 'string' || typeof checked === 'number' || typeof checked === 'boolean';
    // A path value is one segment, or with `segments` several split on `/`: never empty or a dot segment, which the URL
    // would resolve away, and on a signed entry one segment never holds `/`, signed as `%2F` where a provider reading the
    // key decoded signs `/`. Only a path value is split and encoded; every other is left as given. A header value is
    // printable ASCII, space and tab: a CR or an LF would end the header.
    const segments = param.in !== 'path' || !scalar ? [] : param.segments ? String(checked).split('/') : [String(checked)];
    if (checked === INVALID || (checked !== null && param.enum !== undefined && !(typeof checked === 'string' && param.enum.includes(checked)))
      || (param.in === 'path' || param.in === 'query' || (param.in === 'form' && !op.multipart) || param.in === 'header') && !scalar
      || (param.in === 'header' && !/^[\t\x20-\x7e]*$/u.test(String(checked)))
      || (param.in === 'path' && (segments.some(segment => ['', '.', '..'].includes(segment)) || (signed && param.segments !== true && String(checked).includes('/'))))) refuse(`param_invalid: ${name}`);
    given[name] = checked;
    // A part is a file (a `'bytes'` one's Blob), a scalar's text or an object's or a list's JSON text; a `'bytes'` body
    // parameter is the whole body. Chosen by the declared type, never by what the value is.
    if (param.in === 'form' && op.multipart) parts.push([name, param.type === 'bytes' ? checked as Blob : scalar ? String(checked) : JSON.stringify(checked)]);
    else if (param.type === 'bytes') file = checked as Blob;
    else at[param.in][name] = param.in === 'body' || param.in === 'variables' ? checked
      : param.in === 'path' ? segments.map(encodeURIComponent).join('/') : String(checked);
  }
  const blank = (value: unknown) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
  if (op.anyOf !== undefined && !op.anyOf.some(set => set.every(path => !blank(readPath(given, path))))) refuse(`param_group_missing: ${id}`);
  return callRequest('graphql' in op ? { graphql: op.graphql }
    : { method: op.method ?? 'GET', path: fill(op.path, name => at.path[name] ?? refuse(`param_missing: ${name}`), id) }, {
    ...(Object.keys(at.query).length > 0 ? { query: at.query as Record<string, string> } : {}),
    ...(Object.keys(at.header).length > 0 ? { headers: at.header as Record<string, string> } : {}),
    // A provider may require a JSON body: an operation with a JSON body parameter, or `json`, always sends one. A raw
    // file left out sends no body. One operation never declares both (`param_unplaced`).
    ...(op.multipart ? { parts } : file ? { file } : op.json || Object.values(op.params ?? {}).some(param => param.in === 'body' && param.type !== 'bytes') ? { json: at.body }
      : Object.values(op.params ?? {}).some(param => param.in === 'form') ? { form: at.form as Record<string, string> } : {}),
    variables: at.variables, idempotent: isRead(op), ...(signal ? { signal } : {}) });
}

/** The client of an entry: its operations, nested by id, `walk`, and `json`, `request` and `paginate` for raw calls. A wrong
 * entry throws here, as the table test refuses one of this library's; a wrong argument throws when it is called. */
export function client<const E extends Entry>(entry: E, options: ClientOptions & ClientIdOption<E> & AppKeyOption<E>): Client<E> {
  const { values: given, baseUrl, headers, minIntervalMs, beforeRequest, fetch, timeoutMs } = options; // each option read once
  // A whole number of milliseconds a timer can wait.
  if (timeoutMs !== undefined && !(Number.isSafeInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= 2_147_483_647)) refuse('timeout_invalid');
  // The values as built, each read once, the entry checked, before the client id, the app's key and the token are read:
  // an app that changes its object later moves no call, as `tokenSource` keeps its own copy.
  const values = readValues(entry, given);
  const operations = Object.entries(entry.operations ?? {});
  const clash = clashing(operations.map(([id]) => id));
  if (clash !== undefined) refuse(`operation_clash: ${clash}`);
  // A named base that is no fixed URL, resolved once and kept, and a parameter or a body with no place: before the
  // client id and the token.
  const bases = new Map<string, string | undefined>();
  for (const [id, op] of operations) {
    bases.set(id, callBase(entry, op).baseUrl);
    if (!headPlaced(op)) refuse(`head_unplaced: ${id}`);
    for (const [name, param] of Object.entries(op.params ?? {})) {
      if (!placed(entry, op, name, param)) refuse(`param_unplaced: ${id} ${name}`);
      if (!firstPagePlaced(entry, op, param)) refuse(`param_first_unplaced: ${id} ${name}`);
    }
    if (!jsonPlaced(op)) refuse(`json_unplaced: ${id}`);
    if (!bytesPlaced(op)) refuse(`bytes_unplaced: ${id}`);
    if (!linkPlaced(op, entry.http.xml)) refuse(`link_unplaced: ${id}`);
    if (!multipartPlaced(op)) refuse(`multipart_unplaced: ${id}`);
    if ('path' in op && placeholders(op.path).includes('appKey')) refuse(`app_key_unplaced: ${entry.id}`); // a path value is the caller's, never the app's key
    // A download hands its 2xx over unread, so it has no empty 204 to read.
    if (op.noContent !== undefined && (!isRead(op) || op.result === undefined || op.result === 'bytes')) refuse(`no_content_unplaced: ${id}`);
    const since = sinceRefused(op, op.paging === undefined ? undefined : entry.paging?.[op.paging]);
    if (since !== undefined) refuse(`since_${since === 'param' ? 'unplaced' : since === 'field' ? 'unshaped' : 'unordered'}: ${id}`);
  }
  const { clientId } = options;
  // The app's key and the token option are each read once, where a call first needs them, after every check: a refusal
  // reads neither. The key, a credential, is checked where named on each call, before the token is read.
  let key: [unknown] | undefined;
  const app = { get appKey() { return (key ??= [options.appKey])[0]; } };
  let read: [ClientOptions['token']] | undefined;
  const http = createClient(entry, { values, clientId, get appKey() { return appKeyOf(entry, app); }, baseUrl, headers, minIntervalMs, timeoutMs, beforeRequest,
    fetch: fetch ?? defaultFetch(entry), foreignFetch: fetch,
    token: (...rejected) => { const [token] = read ??= [options.token]; return typeof token === 'function' ? token(...rejected) : Promise.resolve(token ?? ''); } });
  const xml = entry.http.xml === true;
  const signed = signsEach(entry);
  const walkers = new Map<string, (args?: Given, options?: Pick<RequestOptions, 'signal'> & Resume, incremental?: boolean) => AsyncGenerator<Walked<unknown>>>();
  const pagingOf = (name: string) => (entry.paging !== undefined && Object.hasOwn(entry.paging, name) ? entry.paging[name] : undefined)
    ?? refuse(`paging_unknown: ${name}`);

  function operation(id: string, op: Operation) {
    const { paging, records, result } = op;
    const head = 'method' in op && op.method === 'HEAD';
    const baseUrl = bases.get(id);
    const on = baseUrl === undefined ? http : http.at(baseUrl);
    for (const path of op.anyOf?.flat() ?? []) if (argumentShape(op, path) === undefined) refuse(`param_group_unknown: ${id} ${path}`);
    // An empty set is always given whole, so it would let every call through.
    if (op.anyOf?.length === 0 || op.anyOf?.some(set => set.length === 0)) refuse(`param_group_unknown: ${id}`);
    if (paging === undefined) {
      return async (args: Given = {}, { signal }: Pick<RequestOptions, 'signal'> = {}) => {
        try {
          const request = operationRequest(id, op, args, signal, signed);
          // A download's 2xx is the platform Response, handed over unread: never read as empty, as JSON or as XML; with
          // `link`, the Response of the link its JSON answer names.
          const response = await (result === 'bytes' ? on.download(...request, op.link) : on.request(...request));
          // A HEAD's 2xx is its headers, lowercase names to text (repeats joined by `, `), its body never read.
          if (head && classify(entry, response) === null) return parseAnswer(schemaOf(result ?? {}, true), Object.fromEntries(response.headers));
          // An empty 2xx answers null when no result is declared, and an empty 204 with `noContent`; any other answer
          // without JSON is `invalid_response`.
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
    // Where a `key?` records list sits; refused on `last`, whose walk an empty list ends and which has no `total`.
    const holder = optionalRecords(op);
    if (!pagedRecords(op, shape) || (shape.kind === 'last' && holder !== undefined)) refuse(`records_unpaged: ${id}`);
    if (!pagingPlaced(op, shape)) refuse(`paging_unplaced: ${id}`);
    const sent = pagedParam(op, shape);
    if (sent !== undefined) refuse(`param_paged: ${id} ${sent}`);
    // The records: the list at `records`, or a list `result` itself (a list at the answer's top level).
    const list = records === undefined ? result : result === undefined ? ['unknown'] as const : shapeAt(result, records);
    const item = Array.isArray(list) ? (list as readonly [Shape])[0] : records === undefined ? undefined : refuse(`records_unshaped: ${id}`);
    const counted = (shape.kind === 'page' || shape.kind === 'offset') && shape.total !== undefined;
    const firstNames = Object.keys(op.params ?? {}).filter(name => op.params?.[name]?.firstPage);
    // A walk of a `since` list: a record without a modification time it may send is a bad one, and `high`, the newest
    // read, moves into the value after each page; a page that runs backwards breaks the list's `ordered`.
    const { since } = op;
    const sinceType = since && op.params?.[since.param]?.type;
    const timed = (schema: ReturnType<typeof schemaOf>) => ({ safeParse(data: unknown) {
      const parsed = schema.safeParse(data);
      return parsed.success && !isBound(readPath(parsed.data, since?.field ?? ''), sinceType) ? { success: false as const } : parsed;
    } });
    // Each page's records, a bad one skipped; with none, each page's whole answer; and the value that resumes after it.
    const walked = async function* (args: Given = {}, { signal, from }: { signal?: AbortSignal | undefined } & Resume = {}, incremental = since !== undefined) {
      const [path, request] = operationRequest(id, op, args, undefined, signed);
      let high = from?.high;
      for await (const { items, next, done } of pages(on, shape, path, { ...request, ...(signal ? { signal } : {}) }, op.noContent && entry, firstNames, from, [entry.id, id, op])) {
        const page: Walked<unknown> = { records: [], skipped: [], next, done };
        for (const answer of items) {
          if (item === undefined) { page.records.push(result === undefined ? answer : parseAnswer(schemaOf(result, xml), answer)); continue; }
          const read = records === undefined ? answer : readPath(answer, records);
          const found = xml && (read !== undefined || holder === undefined) ? [read ?? []].flat() : read; // XML's records: none, one or several
          // An empty page the walk ended on, or, on a walk an empty list never ends, a `key?` list left out beside its holder
          // (the walk has read the page's next value, or refused it).
          if ((found === undefined || found === null) && (counted || (holder !== undefined && shaped({}, holder.reduce<unknown>((value, key) => readPath(value, key), answer), xml) !== INVALID))) continue;
          if (!Array.isArray(found)) throw new ProviderHttpError('invalid_response', null);
          const parsed = parseEntries(incremental ? timed(schemaOf(item, xml)) : schemaOf(item, xml), found);
          page.records = page.records.concat(parsed.items);
          page.skipped = page.skipped.concat(parsed.skipped);
        }
        if (incremental && since !== undefined && next !== null) {
          for (const value of page.records.map(record => readPath(record, since.field) as string | number)) {
            if (high !== undefined && value < high && since.ordered) throw new ProviderHttpError('invalid_response', null, 'since_unordered');
            if (high === undefined || value > high) high = value;
          }
          if (high !== undefined) page.next = done ? { ...next, since: since.unit === 'date' ? String(high).slice(0, 10) : high } : { ...next, high };
        }
        yield page;
      }
    };
    walkers.set(id, walked);
    // Each page's records, its skipped ones reported.
    return async function* (args: Given = {}, { signal, onSkipped }: Pick<RequestOptions, 'signal'> & Paged = {}) {
      for await (const { records, skipped } of walked(args, { signal }, false)) {
        if (skipped.length > 0) onSkipped?.(skipped);
        yield* records;
      }
    };
  }

  // The ids passed `clashing`, so every container below is one this loop made; none has a prototype to climb.
  const api = bare();
  for (const [id, op] of operations) {
    const segments = id.split('.');
    const last = segments.pop() ?? id;
    let at = api;
    for (const segment of segments) at = (at[segment] ??= bare()) as Record<string, unknown>;
    at[last] = operation(id, op);
  }
  return Object.assign(api, { walk: (id: string, args?: Given, options?: Pick<RequestOptions, 'signal'> & Resume) =>
    (walkers.get(id) ?? refuse(`operation_unpaged: ${id}`))(args, options), json: (path: string, options?: RequestOptions) => http.json(path, options),
    request: (path: string, options?: RequestOptions) => http.request(path, options),
    paginate: (name: string, path: string, options?: RequestOptions) => walk(http, pagingOf(name), path, options) }) as unknown as Client<E>;
}
