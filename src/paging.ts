import type { Entry, Operation, Paging, Where } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import type { HttpClient, RequestOptions } from './http.js';
import { classify, emptyAnswers, responseJson } from './http-response.js';
import { paginate } from './paginate.js';
import { httpDate } from './retry-after.js';
import { readPath, textOf } from './rules.js';
import { sha256 } from './sigv4.js';

/** JSON's source text access, not yet in TypeScript's lib: a number held as the text it was serialized as. */
const { rawJSON, isRawJSON } = JSON as unknown as { rawJSON: (text: string) => object; isRawJSON: (value: unknown) => boolean };

type Cursor = Extract<Paging, { kind: 'cursor' | 'last' | 'nextUrl' }>;
type Linked = Extract<Paging, { kind: 'linkHeader' | 'nextUrl' }>;
type Listed = Extract<Paging, { kind: 'page' | 'offset' | 'last' }>;
/** A page's answer and headers, or null for a page with no records that names no next value. */
type Reader = (path: string, options: RequestOptions) => Promise<{ data: unknown; headers: Headers } | null>;
/** The end of a walk: no records, no next value. */
const END = { items: [], skipped: [], cursor: null };
/** What a walk resumes from, JSON an app stores as it is: the next page's value (a next link whole, without a query
 * credential), on a list with `total` the pages or entries read so far, on a page-number, offset or last-record list
 * the digests of the page just read (`seen`) and of the walk's first page (`first`), and the digest of the call that
 * read it (`call`). A `page` of null alone starts at the first page. On an operation that declares `since`: the bound
 * the pass sends (`since`) and the next pass's (`started`), each if any; a pass that reached the end with a next bound
 * gives a `page` of null with its call and that bound. */
export type Checkpoint = { page: string | null; read?: number; seen?: string; first?: string; call?: string; since?: string; started?: string };
/** A short digest of a text, as a stored value holds a page or a call. */
const digest = (text: string) => sha256(text).slice(0, 16);
/** An instant as a walk writes one: ISO 8601 in UTC, floored to the whole second (`2026-01-15T03:00:00Z`). */
const instant = (time: number) => `${new Date(time).toISOString().slice(0, 19)}Z`;

/** The next cursor, or null on the last page: with `more`, a falsy one ends the list and a truthy one needs a cursor;
 * without it, a blank cursor ends the list. `next` is read in `record` (the answer by default), as `textOf` reads it, 0
 * an end. Without `more`, an object, a list or `true` names neither a page nor an end: `invalid_response`. */
export function nextCursor(shape: Cursor, answer: unknown, record: unknown = answer): string | null {
  const value = readPath(record, shape.next);
  const cursor = value === 0 ? null : textOf(value);
  if (shape.more === undefined && (value === true || (typeof value === 'object' && value !== null))) throw new ProviderHttpError('invalid_response', null);
  if (shape.more === undefined) return cursor;
  if (!readPath(answer, shape.more)) return null;
  if (cursor === null) throw new ProviderHttpError('invalid_response', null, 'cursor_missing');
  return cursor;
}

/** An address on the base's origin, under the base's path as a whole segment and under `pathPrefix` (or, with no
 * `pathPrefix`, the base's path itself), read as it resolves (dot segments, `%2e%2e`), as the path after the base with
 * its search, the query parameters `hidden` names left out; null for any other. A path (one `/`, never `//` or `/\`,
 * which name a host) is read on the base's origin. */
export function ownPath(shape: Linked, baseUrl: string, address: string, hidden: readonly string[] = []): string | null {
  const base = new URL(baseUrl);
  const absolute = /^\/(?![/\\])/u.test(address) ? base.origin + address : address;
  // One parse (no `URL.parse`: Node 22.1+): hot, `URL.canParse` can pass what `new URL` throws with the link in `input`.
  let url: URL;
  try { url = new URL(absolute); } catch { return null; }
  const root = base.pathname.replace(/\/$/u, ''); // an origin-only base's path is `/`
  const rest = url.pathname.slice(root.length);
  const under = rest.startsWith('/') ? rest.startsWith(shape.pathPrefix ?? '/') : rest === '' && shape.pathPrefix === undefined;
  for (const name of hidden) url.searchParams.delete(name);
  return url.origin === base.origin && url.pathname.startsWith(root) && under ? rest + url.search : null;
}

/** The path after the base a next link names (`ownPath`), or null with none; a link that leaves is `next_link_foreign`. */
export function followed(shape: Linked, baseUrl: string, next: unknown, hidden?: readonly string[]): string | null {
  if (next === undefined || next === null) return null;
  const path = typeof next === 'string' ? ownPath(shape, baseUrl, next, hidden) : null;
  if (path === null) throw new ProviderHttpError('invalid_response', null, 'next_link_foreign');
  return path;
}

/** A link-value's parameters: each `;`, its name, and a value quoted (RFC 8288 quoted-string) or bare. */
const PARAM = /\s*;\s*([^\s;,=]+)\s*(?:=\s*(?:"((?:[^"\\]|\\.)*)"|([^\s;,"]*)))?/gu;
/** The target of the `Link` header's link-value whose `rel` (split on spaces) holds `next`. A quoted value is read
 * whole, so a `<`, `,` or `; rel=next` inside one is neither a link nor a `rel`. */
function relNext(header: string | null): string | undefined {
  for (const [, target, params = ''] of (header ?? '').matchAll(new RegExp(`<([^>]*)>((?:${PARAM.source})*)`, 'gu'))) {
    const rel = [...params.matchAll(PARAM)].find(([, name = '']) => name.toLowerCase() === 'rel');
    if ((rel?.[2] ?? rel?.[3] ?? '').toLowerCase().split(/\s+/u).includes('next')) return target;
  }
  return undefined;
}

/** `value` at `keys` in a copy of `record`, each object on the way copied and a missing one made; one that is no object
 * is `request_failed`. */
function written(record: unknown, [key = '', ...rest]: readonly string[], value: unknown): Record<string, unknown> {
  const object = (record ?? {}) as Record<string, unknown>;
  if (typeof object !== 'object' || Array.isArray(object) || isRawJSON(object)) throw new ProviderHttpError('request_failed', null);
  return { ...object, [key]: rest.length === 0 ? value : written(Object.hasOwn(object, key) ? object[key] : undefined, rest, value) };
}

function withCursor(where: Where, options: RequestOptions, cursor: string | number): RequestOptions {
  if ('query' in where) return { ...options, query: { ...options.query, [where.query]: String(cursor) } };
  // A form or a GET holds no body cursor: its next page would carry a JSON body as well, or a GET one.
  if (options.form || (options.method ?? 'GET') === 'GET') throw new ProviderHttpError('request_failed', null);
  return { ...options, json: written(options.json, 'body' in where ? where.body.split('.') : ['variables', where.variables], cursor) };
}

/** A page-number, offset or last-record list's loader: nothing first (or the shape's `first`), then each next value,
 * until the list is empty or `more` is falsy; without `more`, a last-record list also ends on a blank value
 * (`nextCursor`). An offset grows by the entries the list holds, a skipped record included, never a number the answer
 * names; a last-record value is read from the answer's own last entry, so a skipped record still gives it. A missing
 * list, or one that is no list, is `invalid_response`: a malformed answer never reads as an empty list. A list with
 * the same JSON text as the page before's or the walk's first page's (on a resumed walk, as its stored value holds
 * them: `seen`, `first`) is `page_repeated`: the provider ignores the value, or answers a page past the end, and
 * would never end. A `page` or `offset` list with `total` also ends once the pages, or the entries (a skipped record
 * included), it read reach the number each answer names; an empty page before then is `invalid_response`, and a list
 * missing or null is an empty page. */
function listed(pageOf: Reader, shape: Listed, path: string, options: RequestOptions, later: RequestOptions, progress: { read: number; seen?: string | undefined; first?: string | undefined }) {
  // Read by value and by kind: a key that holds undefined, or stands where its kind reads none, is the key left out.
  const start = shape.kind === 'offset' || (shape.kind === 'page' && !shape.zeroBased) ? shape.first : undefined;
  const total = shape.kind === 'last' ? undefined : shape.total;
  return async (page: string | undefined) => {
    const sent = page ?? (start === undefined ? undefined : String(start)); // nothing first unless the shape names it
    const answered = await pageOf(path, sent === undefined ? options
      : withCursor(shape.send, page === undefined ? options : later, shape.kind === 'last' ? sent : Number(sent)));
    if (answered === null) return END;
    const answer = answered.data;
    const found = shape.list === undefined ? answer : readPath(answer, shape.list);
    const list = (found === undefined || found === null) && total !== undefined ? [] : found; // the count decides
    if (!Array.isArray(list)) throw new ProviderHttpError('invalid_response', null, 'missing_fields');
    const seen = digest(JSON.stringify(list));
    if (progress.seen !== undefined && (seen === progress.seen || seen === progress.first)) throw new ProviderHttpError('invalid_response', null, 'page_repeated');
    progress.seen = seen;
    progress.first ??= seen;
    if (shape.kind === 'last') return { items: [answer], skipped: [], cursor: list.length === 0 ? null : nextCursor(shape, answer, list.at(-1)) };
    const count = total && readPath(answer, 'pages' in total ? total.pages : total.entries);
    progress.read += total && 'pages' in total ? 1 : list.length;
    // A count that is no count, or an empty page before it is reached, would end the walk short.
    if (total && !(Number.isSafeInteger(count) && Number(count) >= 0 && (list.length > 0 || progress.read >= Number(count)))) throw new ProviderHttpError('invalid_response', null, 'missing_fields');
    const end = list.length === 0 || (shape.more !== undefined && !readPath(answer, shape.more)) || (total !== undefined && progress.read >= Number(count));
    const next = shape.kind === 'offset' ? Number(sent ?? 0) + list.length
      : Number(sent ?? (shape.zeroBased ? 0 : 1)) + 1;
    return { items: [answer], skipped: [], cursor: end ? null : String(next) };
  };
}

/** `from` as a walk on `shape` (for a call, with `bound`) wrote it, read once, or undefined to start at the first page
 * (null, left out or `{ page: null }` alone); any other value is `from_invalid`: its keys are exactly those the walk
 * writes, a page-number or offset value is canonical digits, `read` a whole number, and `seen` and `first` digests;
 * `call` is compared once the walk has its own (`pages`). `timed`, on an operation that declares `since`: a value also
 * holds `since` where its pass sends one and `started` where it has a next bound (always beside `since`), each an
 * instant as the walk writes it; a pass's start is a `page` of null with its `call` and its `since` alone. */
function restored(shape: Paging, from: Checkpoint | null | undefined, bound: boolean, timed: boolean) {
  if (from === undefined || from === null) return undefined;
  const numbered = shape.kind === 'page' || shape.kind === 'offset';
  const { page, read = 0, seen, first, call, since, started } = from;
  const keys = JSON.stringify(typeof from === 'object' ? Object.keys(from).sort() : null);
  if (keys === '["page"]' && page === null) return undefined;
  const start = timed && page === null;
  const written = ['call', 'first', 'page', 'read', 'seen', 'since', 'started'].filter(key => key === 'page' || (key === 'call' ? bound
    : key === 'since' ? timed && (start || since !== undefined) : key === 'started' ? timed && !start && (since !== undefined || started !== undefined)
    : !start && (key === 'read' ? numbered && shape.total !== undefined : numbered || shape.kind === 'last')));
  if (keys !== JSON.stringify(written) || (typeof page === 'string' ? numbered && !/^(0|[1-9]\d{0,15})$/u.test(page) : !start) || !(Number.isSafeInteger(read) && read >= 0)
    || ![since, started].every(value => value === undefined || (typeof value === 'string' && instant(Date.parse(value) || 0) === value))
    || ![seen, first].every(value => value === undefined || (typeof value === 'string' && /^[\da-f]{16}$/u.test(value)))) throw new TypeError('from_invalid');
  return { page, read, seen, first, call, since, started };
}

/** Every page's answers, in order, each with the value that resumes after it and `done` on the last, until the shape
 * names no next page; a cursor that comes back is `cursor_repeated`. `noContent`, an operation's entry where it declares
 * the key: an empty 204 its rules read as no error is a page with no records that names no next value, whatever the
 * shape would read. `firstPage`: names every page after the first leaves out of its query and its JSON body's top level.
 * `from`, a value a walk gave (`restored`), starts at its page as a later one; `call`, the entry and the operation the
 * walk reads for, by id and as declared: the digest of those, the base and the first page's request goes in each value it gives and must be
 * the one `from` holds. A next link stored is the very one a walk writes, else `from_invalid` (a base that moved
 * since, or a link no walk gave); a next value equal to `from`'s is `cursor_repeated` before its page is handed out,
 * so a run of one page never stores the same value again. The last page's value is null, but on an operation that
 * declares `since`: there the pass's stored bound is sent in its parameter's place on every page (on a link list, a
 * `query` one on the first page, then the provider's link as given), after the call's
 * digest is taken (an app's own value of that parameter beside one is `param_invalid`), and the last page's value
 * starts the next pass, bounded by the pass's first answer: a second before the earlier of the app's clock and the
 * provider's (its `Date`, an HTTP date, less the time the request took) as the request was sent; with none, this pass's bound. */
export async function* pages(client: HttpClient, shape: Paging, path: string, given: RequestOptions = {}, noContent?: Pick<Entry, 'http' | 'errors'>,
  firstPage: readonly string[] = [], from?: Checkpoint | null, call?: readonly [entry: string, operation: string, declared: Operation]): AsyncGenerator<{ items: unknown[]; next: Checkpoint | null; done: boolean }, void, undefined> {
  const since = call?.[2].since;
  const resume = restored(shape, from, call !== undefined, since !== undefined);
  // A walk is one call: the app's values and headers and the caller's options read once, before the first page, and
  // every page built from this copy, its JSON body as a call serializes it, as the root value, read back with each
  // string, number and boolean as the text it was serialized as (a raw string, or a number no double holds, included;
  // a null stays one, so a body cursor may still go beneath it). A body that serializes to nothing is still
  // one, sent with no bytes under JSON's type as a call sends it, and no cursor can be written into it.
  const http = client.once();
  const { method, query, headers, idempotent, signal, json, form } = given;
  const text = json === undefined ? undefined : JSON.stringify(json);
  const kept = (_key: string, value: unknown, context?: { source: string }) => (typeof value !== 'object' && context ? rawJSON(context.source) : value);
  const asked = { method, query: query && { ...query }, headers: headers && { ...headers }, idempotent, signal,
    json: text === undefined ? json && Symbol('nothing') : JSON.parse(text, kept) as unknown, form: form && { ...form } } as RequestOptions;
  if ('send' in shape) withCursor(shape.send, asked, 0); // a request no next value can be written into fails before the first
  // The call a stored value belongs to: the entry, the operation by id and as declared, the shape it names and the first request from this copy, no credential
  // or app's header, its base as sent (`/` kept only with no path), each object's keys in order. A next link is stored on it.
  const { headers: sent, url } = http.route;
  const base = url.replace(/\/$/u, '');
  const bound = call && digest(JSON.stringify([...call, shape, sent, path === '' ? url : base, path, { ...asked, signal: undefined }], (_key, value: unknown) => (value !== null
    && typeof value === 'object' && !Array.isArray(value) && !isRawJSON(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value)));
  const param = resume?.since === undefined ? undefined : since?.param; // a stored bound, sent in the parameter's place
  if (param !== undefined && Object.hasOwn({ ...asked.query, ...asked.json as object }, param)) throw new TypeError(`param_invalid: ${param}`);
  const options = param === undefined ? asked : withCursor(call?.[2].params?.[param]?.in === 'body' ? { body: param } : { query: param }, asked, resume?.since ?? '');
  const without = (record: object | undefined) => record && Object.fromEntries(Object.entries(record).filter(([key]) => !firstPage.includes(key)));
  const later = firstPage.length === 0 ? options : { ...options, query: without(options.query), json: without(options.json as object | undefined) } as RequestOptions;
  const progress = { read: resume?.read ?? 0, seen: resume?.seen, first: resume?.first };
  const answered: Reader = noContent === undefined ? (at, sent) => http.answer(at, sent) : async (at, sent) => {
    const response = await http.request(at, sent);
    return response.status === 204 && emptyAnswers.has(response) && classify(noContent, response) === null ? null
      : { data: responseJson(noContent, response), headers: response.headers };
  };
  let started = typeof resume?.page === 'string' ? resume.started ?? '' : undefined; // the next pass's bound ('' none)
  const read: Reader = since === undefined ? answered : async (at, sent) => {
    const before = Date.now(), sending = performance.now();
    const page = await answered(at, sent);
    // Set by the pass's first answer alone. Its Date is stamped after the provider read: less the time the request took,
    // at or before its clock at the send, a second earlier for an "after" filter. With none, or one no HTTP date (NaN), the bound stays.
    const date = (httpDate(page?.headers.get('date') ?? '', before) ?? NaN) - (performance.now() - sending);
    started ??= Number.isNaN(date) ? resume?.since ?? '' : instant(Math.max(0, Math.min(before, date) - 1000));
    return page;
  };
  const load = shape.kind === 'cursor'
    ? async (cursor: string | undefined) => {
      const page = await read(path, cursor === undefined ? options : withCursor(shape.send, later, cursor));
      return page === null ? END : { items: [page.data], skipped: [], cursor: nextCursor(shape, page.data) };
    }
    : shape.kind === 'page' || shape.kind === 'offset' || shape.kind === 'last' ? listed(read, shape, path, options, later, progress)
    : async (link: string | undefined) => {
      const page = await read(link ?? path, link === undefined ? options : { ...options, query: {} });
      if (page === null) return END;
      const { data } = page;
      const next = shape.kind === 'linkHeader' ? relNext(page.headers.get('link')) : shape.more === undefined ? readPath(data, shape.next) : nextCursor(shape, data);
      return { items: [data], skipped: [], cursor: followed(shape, base, next, http.credentialQuery) };
    };
  const linked = shape.kind === 'linkHeader' || shape.kind === 'nextUrl';
  const link = linked && typeof resume?.page === 'string' ? ownPath(shape, base, resume.page, http.credentialQuery) : undefined;
  if (link === null || (link !== undefined && base + link !== resume?.page) || (resume !== undefined && resume.call !== bound)) throw new TypeError('from_invalid');
  const start = linked ? link : resume?.page ?? undefined;
  const numbered = shape.kind === 'page' || shape.kind === 'offset';
  for await (const { items, cursor } of paginate(load, start)) {
    if (cursor !== null && cursor === start) throw new ProviderHttpError('invalid_response', null, 'cursor_repeated');
    const timed = { ...resume?.since !== undefined && { since: resume.since }, ...started && { started } };
    yield { items, done: cursor === null, next: cursor === null ? started ? { page: null, ...bound !== undefined && { call: bound }, since: started } : null
      : { page: linked ? base + cursor : cursor, ...numbered && shape.total !== undefined && { read: progress.read },
        ...progress.seen !== undefined && { seen: progress.seen }, ...progress.first !== undefined && { first: progress.first }, ...bound !== undefined && { call: bound }, ...timed } };
  }
}

/** Every answer of a walk from its first page, in order (`pages`, its pages' answers one by one). */
export async function* walk(...walked: Parameters<typeof pages>): AsyncGenerator<unknown, void, undefined> {
  for await (const page of pages(...walked)) yield* page.items;
}
