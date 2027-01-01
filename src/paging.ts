import type { Entry, Operation, Paging, SinceValue, Where } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import type { HttpClient, RequestOptions } from './http.js';
import { classify, emptyAnswers, responseJson } from './http-response.js';
import { paginate } from './paginate.js';
import { httpDate } from './retry-after.js';
import { frozenMemo, isRecord, readPath, textOf } from './rules.js';
import { sha256 } from './sigv4.js';

export const { rawJSON, isRawJSON } = JSON as unknown as { rawJSON: (text: string) => { rawJSON: string }; isRawJSON: (value: unknown) => value is { rawJSON: string } };
type Cursor = Extract<Paging, { kind: 'cursor' | 'last' | 'nextUrl' }>;
type Linked = Extract<Paging, { kind: 'linkHeader' | 'nextUrl' }>;
type Listed = Extract<Paging, { kind: 'page' | 'offset' | 'last' }>;
type Reader = (path: string, options: RequestOptions) => Promise<{ data: unknown; headers: Headers } | null>;
export type Checkpoint = { page: string | null; read?: number; seen?: string; first?: string; call?: string; since?: string; started?: string };

const END = { items: [], skipped: [], cursor: null };
const digest = (text: string) => sha256(text).slice(0, 16);
export const instant = (time: number) => `${new Date(time).toISOString().slice(0, 19)}Z`;
// A day is the one 12 hours before the time: a provider may read it in the account's time zone, where the day can begin up to 12 hours after it does in UTC.
const stamped = (time: number, unit: NonNullable<Operation['since']>['unit']) => (unit === 'epochSeconds' ? Math.floor(time / 1000) : unit === 'epochMs' ? time
  : unit === 'date' ? new Date(time - 43_200_000).toISOString().slice(0, 10) : instant(time));

export function nextCursor(shape: Cursor, answer: unknown, record: unknown = answer): string | null {
  const value = readPath(record, shape.next);
  const cursor = value === 0 ? null : textOf(value);
  if (shape.more === undefined && (value === true || (typeof value === 'object' && value !== null))) throw new ProviderHttpError('invalid_response', null);
  if (shape.more === undefined) return cursor;
  const more = readPath(answer, shape.more);
  if ('requireMore' in shape && typeof more !== 'boolean') throw new ProviderHttpError('invalid_response', null, 'missing_fields');
  if (!more) return null;
  if (cursor === null) throw new ProviderHttpError('invalid_response', null, 'cursor_missing');
  return cursor;
}

export function ownPath(shape: Linked, baseUrl: string, address: string, hidden: readonly string[] = []): string | null {
  const base = new URL(baseUrl);
  let url: URL;
  try { url = new URL(/^\/(?![/\\])/u.test(address) ? base.origin + address : address); } catch { return null; }
  const root = base.pathname.replace(/\/$/u, '');
  const rest = url.pathname.slice(root.length);
  const under = rest.startsWith('/') ? rest.startsWith(shape.pathPrefix ?? '/') : rest === '' && shape.pathPrefix === undefined;
  for (const name of hidden) url.searchParams.delete(name);
  return url.origin === base.origin && url.pathname.startsWith(root) && under ? rest + url.search : null;
}

export function followed(shape: Linked, baseUrl: string, next: unknown, hidden?: readonly string[]): string | null {
  if (next === undefined || next === null) return null;
  const path = typeof next === 'string' ? ownPath(shape, baseUrl, next, hidden) : null;
  if (path === null) throw new ProviderHttpError('invalid_response', null, 'next_link_foreign');
  return path;
}

const PARAM = /\s*;\s*([^\s;,=]+)\s*(?:=\s*(?:"((?:[^"\\]|\\.)*)"|([^\s;,"]*)))?/gu;
const LINK = new RegExp(`<([^>]*)>((?:${PARAM.source})*)`, 'gu');
export function relNext(header: string | null): string | undefined {
  for (const [, target, params = ''] of (header ?? '').matchAll(LINK)) {
    const rel = [...params.matchAll(PARAM)].find(([, name = '']) => name.toLowerCase() === 'rel');
    if ((rel?.[2] ?? rel?.[3] ?? '').toLowerCase().split(/\s+/u).includes('next')) return target;
  }
  return undefined;
}

function written(record: unknown, [key = '', ...rest]: readonly string[], value: unknown): Record<string, unknown> {
  const object = (record ?? {}) as Record<string, unknown>;
  if (!isRecord(object) || isRawJSON(object)) throw new ProviderHttpError('request_failed', null);
  return { ...object, [key]: rest.length === 0 ? value : written(Object.hasOwn(object, key) ? object[key] : undefined, rest, value) };
}

// The declared value with the time in it, joined with what the call gives that parameter. `undefined` where the call gives the same place a value of its own.
function filtered(value: SinceValue, time: string, given: unknown): unknown {
  if (typeof value === 'string') return given === undefined ? value.replace('{since}', time) : undefined;
  if (given !== undefined && (!isRecord(given) || isRawJSON(given))) return undefined;
  const joined = Object.entries(value).map(([key, inner]) => [key, filtered(inner, time, given?.[key])] as const);
  return joined.some(([, inner]) => inner === undefined) ? undefined : { ...given, ...Object.fromEntries(joined) };
}

function withCursor(where: Where, options: RequestOptions, cursor: unknown): RequestOptions {
  if ('query' in where) return { ...options, query: { ...options.query, [where.query]: String(cursor) } };
  if (options.form || (options.method ?? 'GET') === 'GET') throw new ProviderHttpError('request_failed', null);
  return { ...options, json: written(options.json, 'body' in where ? where.body.split('.') : ['variables', where.variables], cursor) };
}

function listed(pageOf: Reader, shape: Listed, path: string, options: RequestOptions, later: RequestOptions, progress: { read: number; seen?: string | undefined; first?: string | undefined }) {
  const start = shape.kind === 'offset' || (shape.kind === 'page' && !shape.zeroBased) ? shape.first : undefined;
  const total = shape.kind === 'last' ? undefined : shape.total;
  return async (page: string | undefined) => {
    const sent = page ?? (start === undefined ? undefined : String(start));
    const answered = await pageOf(path, sent === undefined ? options
      : withCursor(shape.send, page === undefined ? options : later, shape.kind === 'last' ? sent : Number(sent)));
    if (answered === null) return END;
    const answer = answered.data;
    const found = shape.list === undefined ? answer : readPath(answer, shape.list);
    const list = (found === undefined || found === null) && total !== undefined ? [] : found;
    if (!Array.isArray(list)) throw new ProviderHttpError('invalid_response', null, 'missing_fields');
    const keep = () => {
      const seen = digest(JSON.stringify(list));
      if (progress.seen !== undefined && (seen === progress.seen || seen === progress.first)) throw new ProviderHttpError('invalid_response', null, 'page_repeated');
      progress.seen = seen;
      progress.first ??= seen;
    };
    const follows = progress.seen !== undefined;
    if (follows) keep();
    let cursor: string | null;
    if (shape.kind === 'last') cursor = !list.length && !shape.requireMore ? null : nextCursor(shape, answer, list.at(-1) ?? null);
    else {
      const count = total && readPath(answer, 'pages' in total ? total.pages : total.entries);
      progress.read += total && 'pages' in total ? 1 : list.length;
      if (total && !(Number.isSafeInteger(count) && Number(count) >= 0 && (list.length > 0 || progress.read >= Number(count)))) throw new ProviderHttpError('invalid_response', null, 'missing_fields');
      const end = list.length === 0 || (shape.more !== undefined && !readPath(answer, shape.more)) || (total !== undefined && progress.read >= Number(count));
      const next = shape.kind === 'offset' ? Number(sent ?? 0) + list.length : Number(sent ?? (shape.zeroBased ? 0 : 1)) + 1;
      cursor = end ? null : String(next);
    }
    if (!follows && cursor !== null) keep();
    return { items: [answer], skipped: [], cursor };
  };
}

function restored(shape: Paging, from: Checkpoint | null | undefined, bound: boolean, timed: boolean) {
  if (from === undefined || from === null) return undefined;
  const numbered = shape.kind === 'page' || shape.kind === 'offset';
  const { page, read = 0, seen, first, call, since, started } = from;
  const keys = JSON.stringify(typeof from === 'object' ? Object.keys(from).sort() : null);
  if (keys === '["page"]' && page === null) return undefined;
  const start = timed && page === null;
  const writtenKeys = ['call', 'first', 'page', 'read', 'seen', 'since', 'started'].filter(key => key === 'page' || (key === 'call' ? bound
    : key === 'since' ? timed && (start || since !== undefined) : key === 'started' ? timed && !start && (since !== undefined || started !== undefined)
    : !start && (key === 'read' ? numbered && shape.total !== undefined : numbered || shape.kind === 'last')));
  if (keys !== JSON.stringify(writtenKeys) || (typeof page === 'string' ? numbered && !/^(0|[1-9]\d{0,15})$/u.test(page) : !start) || !(Number.isSafeInteger(read) && read >= 0)
    || ![since, started].every(value => value === undefined || (typeof value === 'string' && instant(Date.parse(value) || 0) === value))
    || ![seen, first].every(value => value === undefined || (typeof value === 'string' && /^[\da-f]{16}$/u.test(value)))) throw new TypeError('from_invalid');
  return { page, read, seen, first, call, since, started };
}

export const sorted = (_key: string, value: unknown) => (isRecord(value) && !isRawJSON(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value);

const declared = frozenMemo((op: Operation) => {
  const params = op.params && Object.fromEntries(Object.entries(op.params).map(([name, param]) => [name, { ...param, description: undefined }]));
  return JSON.stringify({ ...op, docs: undefined, params }, sorted);
});

export async function* pages(client: HttpClient, shape: Paging, path: string, given: RequestOptions & { write?: boolean } = {}, noContent?: Pick<Entry, 'http' | 'errors'>,
  firstPage: readonly string[] = [], from?: Checkpoint | null, call?: readonly [entry: string, operation: string, declared: Operation], lookbackMs = 0): AsyncGenerator<{ items: unknown[]; next: Checkpoint | null; done: boolean }, void, undefined> {
  if (!(Number.isSafeInteger(lookbackMs) && lookbackMs >= 0 && lookbackMs <= 86_400_000)) throw new TypeError('lookback_invalid');
  const http = client.once();
  const { method, query, headers, idempotent, write, signal, retry, json, form } = given;
  const text = json === undefined ? undefined : JSON.stringify(json);
  const kept = (_key: string, value: unknown, context?: { source: string }) => (typeof value !== 'object' && context ? rawJSON(context.source) : value);
  const asked = { method, query: query && { ...query }, headers: headers && { ...headers }, idempotent, signal, ...write && { write }, ...retry && { retry },
    json: text === undefined ? json && Symbol('nothing') : JSON.parse(text, kept) as unknown, form: form && { ...form } } as RequestOptions;
  const op = call?.[2], seed = op?.since?.param, value = op?.since?.value;
  const place = seed === undefined ? undefined : op?.params?.[seed]?.in;
  const inBody = place === 'body';
  const fields = inBody ? asked.json : place === 'variables' ? readPath(asked.json, 'variables') : asked.query;
  const own = seed !== undefined && isRecord(fields) && Object.hasOwn(fields, seed) ? fields[seed] : undefined;
  const since = value !== undefined && filtered(value, '', own) === undefined ? undefined : op?.since;
  const resume = restored(shape, from, call !== undefined, since !== undefined);
  if ('send' in shape) withCursor(shape.send, asked, 0);
  const { headers: sent, url } = http.route;
  const base = url.replace(/\/$/u, '');
  const bind = (request: RequestOptions, legacy = false) => {
    if (!call) return undefined;
    // A call that may not be repeated was once told as `false`, which the bookmarks of then hold.
    const rest = [sent, path === '' ? url : base, path, { ...request, idempotent: request.idempotent ?? false, write: undefined, signal: undefined, retry: undefined }];
    // 0.17.0 hashed the full declaration including editorial text.
    if (legacy) return digest(JSON.stringify([...call, 'requireMore' in shape ? { ...shape, requireMore: undefined } : shape, ...rest], sorted));
    return digest(`[2,${JSON.stringify(call[0])},${JSON.stringify(call[1])},${declared(call[2])},${JSON.stringify([shape, ...rest], sorted).slice(1)}`);
  };
  const bound = bind(asked);
  let completed = bound;
  if (seed !== undefined && value === undefined && isRecord(fields) && Object.hasOwn(fields, seed)) {
    if (resume?.since !== undefined) throw new TypeError(`param_invalid: ${seed}`);
    // Only the completed checkpoint drops the seed. Empty queries are omitted, empty JSON bodies are sent.
    const stable = { ...asked };
    if (inBody) stable.json = { ...fields, [seed]: undefined };
    else {
      const retained = Object.fromEntries(Object.entries(asked.query ?? {}).filter(([key]) => key !== seed));
      if (Object.keys(retained).length) stable.query = retained;
      else delete stable.query;
    }
    completed = bind(stable);
  }
  let options = asked;
  if (seed !== undefined && resume?.since !== undefined) {
    const time = stamped(Date.parse(resume.since) - lookbackMs, since?.unit);
    options = withCursor(inBody ? { body: seed } : place === 'variables' ? { variables: seed } : { query: seed }, asked, value === undefined ? time : filtered(value, String(time), own));
  }
  const without = (record: unknown) => (isRecord(record) ? Object.fromEntries(Object.entries(record).filter(([key]) => !firstPage.includes(key))) : record);
  const later = firstPage.length === 0 ? options : { ...options, query: without(options.query), json: without(options.json) } as RequestOptions;
  const progress = { read: resume?.read ?? 0, seen: resume?.seen, first: resume?.first };
  const answered: Reader = noContent === undefined ? (at, sent) => http.answer(at, sent) : async (at, sent) => {
    const response = await http.request(at, sent);
    return response.status === 204 && emptyAnswers.has(response) && classify(noContent, response) === null ? null : { data: responseJson(noContent, response), headers: response.headers };
  };
  let started = typeof resume?.page === 'string' ? resume.started ?? '' : undefined;
  const read: Reader = since === undefined ? answered : async (at, sent) => {
    const before = Date.now(), sending = performance.now();
    const page = await answered(at, sent);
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
      const next = shape.kind === 'linkHeader' ? relNext(page.headers.get('link')) : shape.more === undefined ? readPath(page.data, shape.next) : nextCursor(shape, page.data);
      return { items: [page.data], skipped: [], cursor: followed(shape, base, next, http.credentialQuery) };
    };
  const linked = shape.kind === 'linkHeader' || shape.kind === 'nextUrl';
  const link = linked && typeof resume?.page === 'string' ? ownPath(shape, base, resume.page, http.credentialQuery) : undefined;
  if (link === null || (link !== undefined && base + link !== resume?.page) || (resume !== undefined && resume.call !== bound && resume.call !== bind(asked, true))) throw new TypeError('from_invalid');
  const start = linked ? link : resume?.page ?? undefined;
  const numbered = shape.kind === 'page' || shape.kind === 'offset';
  for await (const { items, cursor } of paginate(load, start)) {
    const timed = { ...resume?.since !== undefined && { since: resume.since }, ...started && { started } };
    yield { items, done: cursor === null, next: cursor === null ? started ? { page: null, ...completed !== undefined && { call: completed }, since: started } : null
      : { page: linked ? base + cursor : cursor, ...numbered && shape.total !== undefined && { read: progress.read },
        ...progress.seen !== undefined && { seen: progress.seen }, ...progress.first !== undefined && { first: progress.first }, ...bound !== undefined && { call: bound }, ...timed } };
  }
}

export async function* walk(...walked: Parameters<typeof pages>): AsyncGenerator<unknown, void, undefined> {
  for await (const page of pages(...walked)) yield* page.items;
}
