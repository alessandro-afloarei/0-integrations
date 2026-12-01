import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import postgres from 'postgres';
import { expect, inject } from 'vitest';
import type { Entry, Operation, Shape } from '0-integrations/catalogue';
import { integrations, type Delivery, type IntegrationsConfig, type Owner } from '0-integrations/handler';
import { postgresKeys, postgresStore } from '0-integrations/postgres';
import { redisKeys } from '0-integrations/redis';
import { kitValues, memoryKeys, memoryStore, type RecordedCall } from '0-integrations/testing';
import { keySource } from '0-integrations/vault';
import { referenceApp } from '../../examples/reference-app/app.js';
import { openRedis, REDIS_URL } from './redis.js';
import { loopbackFetch, type World } from './world.js';

export const GOOD_KEY = 'kit-good-key';
/** The app's own key the derived fake expects where an entry names `{appKey}`. */
export const KIT_APP_KEY = 'kit-app-key';
/** The header the suite's stand-in session reads; each app's person (`app.owner`) is one of a tenant of its own. */
export const KIT_USER = 'x-kit-user';

/** The entries, or sign-ins (`id (kind)`), the sweep cannot run, each with the reason: a finding, never a silent skip. */
export const NOT_RUN: Readonly<Record<string, string>> = {};
const OAUTH_CLIENT = { clientId: 'kit-client', clientSecret: 'kit-secret' };

/** The store and keys an app runs on: the run's Postgres database when it has one (e2e/support/database.ts), else memory.
 * Two connections an app: no test holds more than two apps open, so the run stays far under a server's 100 however many
 * workers it has. */
function storage() {
  const url = inject('databaseUrl');
  if (url === '') return { store: memoryStore(), keys: memoryKeys(), end: () => Promise.resolve() };
  const sql = postgres(url, { max: 2 });
  const query = (text: string, params: (string | number | null)[]) => sql.unsafe(text, params);
  return { store: postgresStore(query), keys: postgresKeys(query), end: () => sql.end() };
}

/** The reference app on its own loopback port, the handler at `/integrations` over the store and keys of `storage()`,
 * its person of a tenant of its own and its keys under a prefix of its own, so apps sharing a database never meet,
 * calling the providers through the world; `values`, the values each OAuth 2 client is registered for, when not only the
 * kit's host typed whole (every other value the person gives at the start); `appKey`, the app's own key, when not the
 * kit's; `onDelivery`, run after a delivery is recorded; `keysOnRedis`, its keys on the run's Redis when it has one. */
export async function openApp(world: World, entries: readonly Entry[], options: { webhookSecrets?: Readonly<Record<string, string>>;
  values?: Readonly<Record<string, string>>; appKey?: string; onDelivery?: (delivery: Delivery) => Promise<void>; keysOnRedis?: boolean } = {}) {
  const { webhookSecrets = {}, values, appKey = KIT_APP_KEY, onDelivery, keysOnRedis = false } = options;
  // Each OAuth 2 entry's client, registered on the kit's host where the host is typed whole: a person never gives that one.
  const oauth = Object.fromEntries(entries.filter(entry => entry.auth[0].kind === 'oauth2')
    .map(entry => [entry.id, { client: OAUTH_CLIENT, values: values ?? (entry.http.host === '*' ? kitValues(entry) : {}) }]));
  // Each entry whose templates name the app's own key (a header, a token request's body) is given the kit's.
  const appKeys = Object.fromEntries(entries.filter(entry => [...Object.values(entry.http.headers ?? {}),
    ...entry.auth.flatMap(auth => (auth.kind === 'token' ? Object.values(auth.request.body) : []))].some(template => template.includes('{appKey}'))).map(entry => [entry.id, appKey]));
  const { store, keys: own, end: endOwn } = storage();
  // With `keysOnRedis` and a run's Redis (e2e/support/redis.ts), the keys are there instead, on a connection of the app's own.
  const redis = keysOnRedis && REDIS_URL !== '' ? openRedis(REDIS_URL) : undefined;
  const keys = redis ? redisKeys(redis.command) : own;
  const end = async () => { await Promise.all([endOwn(), redis?.close()]); };
  const owner: Owner = { tenantId: `kit-tenant-${randomUUID()}`, ownerId: 'kit-owner' };
  const prefix = `${randomUUID()}:`;
  // What the app did, as the suite reads it: each key added with its value, each delivery, each failed revoke, each error
  // it logged, and the origin of every request URL the handler was given.
  const added: [key: string, value: string][] = [];
  const deliveries: Delivery[] = [];
  const revokeFailures: unknown[] = [];
  const errors: unknown[] = [];
  const origins: string[] = [];
  let listener: ReturnType<typeof referenceApp> = () => undefined;
  const server = createServer((req, res) => { listener(req, res); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  const config: IntegrationsConfig = { entries, baseUrl: `${url}/integrations`, store, oauth, appKeys, returnTo: '/done',
    keys: { add: (key, value, ttl) => { added.push([key, value]); return keys.add(prefix + key, value, ttl); }, take: (key, value) => keys.take(prefix + key, value) },
    keySource: keySource({ 1: randomBytes(32) }),
    // The suite's stand-in for an app's session: a header it sets, `tenant:owner`. A real app reads its own sign-in.
    user: request => {
      origins.push(new URL(request.url).origin);
      const [tenantId, ownerId] = (request.headers.get(KIT_USER) ?? '').split(':');
      return Promise.resolve(tenantId && ownerId ? { tenantId, ownerId } : null);
    },
    onRevokeFailed: error => { revokeFailures.push(error); },
    webhooks: { secrets: webhookSecrets, onDelivery: async delivery => { deliveries.push(delivery); await onDelivery?.(delivery); } },
    fetch: world.fetch };
  listener = referenceApp(config, error => { errors.push(error); });
  /** Every answer the app gave the suite, its status, headers and body, for a search of the secrets. */
  const answers: string[] = [];
  const fetch = async (input: string | URL, init?: RequestInit) => {
    const answer = await loopbackFetch(input, init);
    // A body the world cut short is the caller's to read and see fail.
    answers.push(`${String(answer.status)} ${JSON.stringify([...answer.headers])} ${await answer.clone().text().catch(() => '')}`);
    return answer;
  };
  /** A request from the app's own page for the kit's person; a header given null is left out. */
  const send = (method: string, path: string, body?: unknown, headers: Readonly<Record<string, string | null>> = {}) => {
    const sent: Record<string, string | null> = { origin: url, [KIT_USER]: `${owner.tenantId}:${owner.ownerId}`, ...body !== undefined && { 'content-type': 'application/json' }, ...headers };
    return fetch(url + path, { method, headers: Object.entries(sent).filter((pair): pair is [string, string] => pair[1] !== null),
      ...body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) } });
  };
  return { url, owner, store: config.store, keySource: config.keySource, added, deliveries, revokeFailures, errors, origins, answers, fetch, send,
    /** `open` and `disconnect` of a second handler over the same store and keys, as a background job's would be. */
    jobs: integrations(config),
    async close() {
      server.closeAllConnections();
      await new Promise<void>(resolve => { server.close(() => { resolve(); }); });
      await end();
    } };
}
export type App = Awaited<ReturnType<typeof openApp>>;

/** The secret fields of a key or token sign-in, each `value`: what its connect sends as `secret`. */
export const secretOf = (entry: Entry, value: string) => Object.fromEntries((entry.fields ?? []).filter(field => field.secret === true).slice(0, 1).map(field => [field.name, value]));

/** The provider's redirect back, as the browser sends it: a GET with the start's cookie, or, where the entry's callback
 * is a form post (read from the entry), its parameters posted as a form. */
export function callBack(app: App, entry: Entry, back: URL, cookie: string) {
  const [auth] = entry.auth;
  if (auth.kind !== 'oauth2' || auth.authorizeParams?.response_mode !== 'form_post') return app.fetch(back, { headers: { cookie } });
  return app.fetch(back.origin + back.pathname, { method: 'POST', body: back.search.slice(1), headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' } });
}

/** An OAuth 2 start's form as a connect screen draws it from the providers list alone: each field listed for the entry,
 * the kit's value. */
export async function startForm(app: App, entry: Entry): Promise<URLSearchParams> {
  const listed = await (await app.send('GET', '/integrations/providers')).json() as { id: string; fields: { name: string }[] }[];
  const values = kitValues(entry);
  return new URLSearchParams(listed.find(({ id }) => id === entry.id)?.fields.map(({ name }): [string, string] => [name, values[name] ?? '']));
}
/** An OAuth 2 start posting a form, as the browser sends it. */
export const postStart = (app: App, entry: Entry, form: URLSearchParams, query = '') =>
  app.send('POST', `/integrations/connect/${entry.id}${query}`, form.toString(), { 'content-type': 'application/x-www-form-urlencoded' });

/** An OAuth 2 connect as a browser plays it, its consent played by the world: the start posting the form the providers
 * list draws, the provider's redirect back, the start's cookie and the callback's answer. */
export async function connectOAuth(app: App, world: World, entry: Entry, query = '') {
  const start = await postStart(app, entry, await startForm(app, entry), query);
  const cookie = start.headers.get('set-cookie')?.split(';')[0] ?? '';
  const back = new URL((await world.fetch(start.headers.get('location') ?? '', { redirect: 'manual' })).headers.get('location') ?? '', app.url);
  return { start, cookie, back, done: await callBack(app, entry, back, cookie) };
}

/** A connect's outcome, from a key connect's JSON or a callback's landing (`connected` or `error` on `/done`). */
export async function outcome(done: Response): Promise<{ status: number; connection?: string; error?: string; account?: unknown }> {
  if (done.status !== 303) return { status: done.status, ...await done.json() as { connection?: string; error?: string; account?: unknown } };
  const landed = new URL(done.headers.get('location') ?? '', 'http://kit.test');
  return { status: 303, ...Object.fromEntries([...landed.searchParams].filter(([name]) => name === 'connected' || name === 'error')
    .map(([name, value]) => [name === 'connected' ? 'connection' : name, value])) };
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
