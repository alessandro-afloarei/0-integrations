import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { expect } from 'vitest';
import type { Entry, Operation, Shape } from '0-integrations/catalogue';
import { kitValues, memoryLock, memoryStores, type RecordedCall } from '0-integrations/testing';
import { referenceApp, type AppConfig } from '../../examples/reference-app/app.js';
import { loopbackFetch, type World } from './world.js';

export const GOOD_KEY = 'kit-good-key';
/** The app's own key the derived fake expects where an entry names `{appKey}`. */
export const KIT_APP_KEY = 'kit-app-key';

/** The entries, or sign-ins (`id (kind)`), the sweep cannot run, each with the reason: a finding, never a silent skip. */
export const NOT_RUN: Readonly<Record<string, string>> = {};
const OAUTH_CLIENT = { clientId: 'kit-client', clientSecret: 'kit-secret' };

/** The reference app on its own loopback port, calling the providers through the world; `values`, the host each OAuth 2
 * client is registered for, when not the kit's; `appKey`, the app's own key, when not the kit's. */
export async function openApp(world: World, entries: readonly Entry[], webhookSecrets: Readonly<Record<string, string>> = {}, values?: Readonly<Record<string, string>>, appKey = KIT_APP_KEY) {
  const key = randomBytes(32);
  // Each OAuth 2 entry's client registered on the kit's host for it.
  const oauth = Object.fromEntries(entries.filter(entry => entry.auth[0].kind === 'oauth2').map(entry => [entry.id, { client: OAUTH_CLIENT, values: values ?? kitValues(entry) }]));
  // Each entry whose templates name the app's own key (a header, a token request's body) is given the kit's.
  const appKeys = Object.fromEntries(entries.filter(entry => [...Object.values(entry.http.headers ?? {}),
    ...entry.auth.flatMap(auth => (auth.kind === 'token' ? Object.values(auth.request.body) : []))].some(template => template.includes('{appKey}'))).map(entry => [entry.id, appKey]));
  const config: AppConfig = { entries, baseUrl: '', oauth, ...memoryStores(), withLock: memoryLock(), webhookSecrets, appKeys,
    keys: { current: 1, writeFormat: 2, get: () => Promise.resolve(key) }, fetch: world.fetch };
  const server = referenceApp(config);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  config.baseUrl = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  const send = (method: string, path: string, body?: unknown) => loopbackFetch(config.baseUrl + path,
    { method, ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
  return { url: config.baseUrl, config, send, close() {
    server.closeAllConnections();
    return new Promise<void>(resolve => { server.close(() => { resolve(); }); });
  } };
}

/** A browser: follows each redirect by hand, through the world's fetch, carrying the cookie a page set back to that
 * page's origin alone. */
export async function browse(fetch: typeof globalThis.fetch, start: string): Promise<Response> {
  let url = start;
  let cookie: { origin: string; value: string } | undefined;
  for (;;) {
    const { origin } = new URL(url);
    const response = await fetch(url, { redirect: 'manual', headers: cookie?.origin === origin ? { cookie: cookie.value } : {} });
    const set = response.headers.get('set-cookie')?.split(';')[0];
    if (set !== undefined) cookie = { origin, value: set };
    const location = response.headers.get('location');
    if (location === null) return response;
    url = new URL(location, url).href;
  }
}

/** The file the sweep uploads: bytes that are no UTF-8, longer than one stream chunk. */
export const KIT_FILE = new Uint8Array(96 * 1024).map((_, at) => (at * 31 + 255) % 256);
/** A file goes to the reference app as its base64 text, and on to the provider as those bytes. */
const SAMPLES: Readonly<Record<string, unknown>> = { string: 'kit-1', integer: 1, number: 1, boolean: true, unknown: 'kit-1',
  bytes: Buffer.from(KIT_FILE).toString('base64') };
/** A value of a shape with only what it requires, or with `whole` every key: each type name a kit value (a file the
 * kit's), a literal itself, a list one element, an object its required keys (with `whole`, an optional one too, named
 * without its `?`). */
export function sampled(shape: Shape, whole = false): unknown {
  if (Array.isArray(shape)) return [sampled((shape as readonly [Shape])[0], whole)];
  if (typeof shape === 'object') return Object.fromEntries(Object.entries(shape).filter(([key]) => whole || !key.endsWith('?'))
    .map(([key, inner]) => [key.replace(/\?$/u, ''), sampled(inner, whole)]));
  return typeof shape === 'string' && Object.hasOwn(SAMPLES, shape) ? SAMPLES[shape] : shape;
}
/** The path of each literal in a shape, through list elements (index 0) and optional keys alike, as `sampled` writes it
 * whole. */
export function literalPaths(shape: Shape): (string | number)[][] {
  if (Array.isArray(shape)) return literalPaths((shape as readonly [Shape])[0]).map(path => [0, ...path]);
  if (typeof shape === 'object') return Object.entries(shape).flatMap(([key, inner]) => literalPaths(inner).map(path => [key.replace(/\?$/u, ''), ...path]));
  return typeof shape === 'string' && Object.hasOwn(SAMPLES, shape) ? [] : [[]];
}
/** The shape at a path of keys, each named with or without its `?`. */
const within = (shape: Shape | undefined, keys: readonly string[]) => keys.reduce<Shape | undefined>((at, key) => {
  const object = at as Readonly<Record<string, Shape>> | undefined;
  return object?.[key] ?? object?.[`${key}?`];
}, shape);
/** What the derived fake answers for a shape on page `n`, as a matcher: `kit-<n>` for a string or `unknown`, `n` for a
 * number, `true`, a literal itself, a list of one, an object holding each key (a `key?` too). */
function kitLike(shape: Shape, n: number): unknown {
  if (Array.isArray(shape)) return [kitLike((shape as readonly [Shape])[0], n)];
  if (typeof shape === 'object') return expect.objectContaining(Object.fromEntries(Object.entries(shape).map(([key, inner]) => [key.replace(/\?$/u, ''), kitLike(inner, n)])));
  return shape === 'string' || shape === 'unknown' ? `kit-${String(n)}` : shape === 'integer' || shape === 'number' ? n
    : shape === 'boolean' ? true : shape;
}
/** An operation's answer as the derived fake gives it, through the client: its result, or for a paged one its records
 * in order, page one's then page two's (each an element of the list at `records`, else of a list result, else the
 * page's whole answer). */
export function answerLike(op: Operation): unknown {
  if (op.paging === undefined) return kitLike(op.result ?? {}, 1);
  const list = op.records === undefined ? op.result : op.result === undefined ? ['unknown'] as const : within(op.result, op.records.split('.'));
  const record = Array.isArray(list) ? (list as readonly [Shape])[0] : op.result ?? {};
  return [kitLike(record, 1), kitLike(record, 2)];
}
/** Whether the world was asked a request of the operation: its method and path (a GraphQL one, its query). */
export function sentFor(op: Operation): (call: RecordedCall) => boolean {
  if ('graphql' in op) {
    return call => call.method === 'POST' && (call.headers['content-type'] ?? '').startsWith('application/json')
      && (JSON.parse(call.body) as { query?: unknown } | null)?.query === op.graphql;
  }
  // Each literal part as a request's URL encodes it, each `{name}` one segment (a `segments` one, one or more).
  const template = op.path.split('?')[0] ?? '';
  const names = [...template.matchAll(/\{([^{}]+)\}/gu)].map(([, name = '']) => name);
  const parts = template.split(/\{[^{}]+\}/u).map(part => new URL(`https://x/_${part}`).pathname.slice(2).replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'));
  const path = new RegExp(`${parts.reduce((joined, part, at) => `${joined}${op.params?.[names[at - 1] ?? '']?.segments ? '.+' : '[^/]+'}${part}`)}$`, 'u');
  return call => call.method === (op.method ?? 'GET') && path.test(new URL(call.url).pathname);
}
/** An operation's arguments as its parameters require: each required or first-page one (an `enum` its first value, a
 * `segments` path value two segments), and each path of its first `anyOf` set. */
export function sampleArgs(op: Operation): Record<string, unknown> {
  const params = Object.entries(op.params ?? {});
  const args: Record<string, unknown> = Object.fromEntries(params.filter(([, param]) => param.required || param.firstPage)
    .map(([name, param]) => [name, param.enum?.[0] ?? (param.segments ? 'kit-1/kit-2' : sampled(param.type))]));
  for (const path of op.anyOf?.[0] ?? []) {
    const [name = '', ...keys] = path.split('.');
    const param = op.params?.[name];
    // The shape at the path, written there inside what is already given.
    const shape = within(param?.type, keys);
    const parents = [name, ...keys];
    const leaf = parents.pop() ?? name;
    const into = parents.reduce((at, key) => (at[key] ??= {}) as Record<string, unknown>, args);
    into[leaf] ??= (keys.length === 0 ? param?.enum?.[0] : undefined) ?? sampled(shape ?? 'string');
  }
  return args;
}
