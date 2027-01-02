import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import postgres from 'postgres';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, inject, vi } from 'vitest';
import type { Entry, Operation, Shape } from '0-integrations/catalogue';
import { integrations, type ConnectionCall, type Delivery, type IntegrationEvent, type IntegrationsConfig, type Owner } from '0-integrations/handler';
import { postgresKeys, postgresStore } from '0-integrations/postgres';
import { ProviderForm } from '0-integrations/react';
import { redisKeys } from '0-integrations/redis';
import { connectKey, connectPath, listProviders, readLanding } from '0-integrations/screen';
import { kitValues, memoryKeys, memoryStore, type RecordedCall } from '0-integrations/testing';
import { keySource, type KeySource } from '0-integrations/vault';
import { referenceApp } from '../../examples/reference-app/app.js';
import { openRedis, REDIS_URL } from './redis.js';
import { loopbackFetch, type World } from './world.js';

export const GOOD_KEY = 'kit-good-key';

export async function nearExpiry<T>(work: () => Promise<T>): Promise<T> {
  const now = Date.now;
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => now() + 28_000);
  try { return await work(); }
  finally { clock.mockRestore(); }
}

export const KIT_APP_KEY = 'kit-app-key';
export const KIT_USER = 'x-kit-user';

export const NOT_RUN: Readonly<Record<string, string>> = {};
export const OAUTH_CLIENT = { clientId: 'kit-client', clientSecret: 'kit-secret' };

function storage(url = inject('databaseUrl')) {
  if (url === '') return { store: memoryStore(), keys: memoryKeys(), end: () => Promise.resolve() };
  const sql = postgres(url, { max: 2 });
  const query = (text: string, params: (string | number | null)[]) => sql.unsafe(text, params);
  return { store: postgresStore(query), keys: postgresKeys(query), end: () => sql.end() };
}

export async function openApp(world: World, entries: readonly Entry[], options: { webhookSecrets?: Readonly<Record<string, string | readonly string[]>>;
  values?: Readonly<Record<string, string>>; appKey?: string; onDelivery?: (delivery: Delivery) => Promise<void>; keysOnRedis?: boolean; keySource?: KeySource; databaseUrl?: string;
  onCall?: (call: ConnectionCall) => void; onEvent?: (event: IntegrationEvent) => void } = {}) {
  const { webhookSecrets = {}, values, appKey = KIT_APP_KEY, onDelivery, keysOnRedis = false } = options;
  const oauth = Object.fromEntries(entries.filter(entry => entry.auth[0].kind === 'oauth2')
    .map(entry => [entry.id, { client: OAUTH_CLIENT, values: values ?? (entry.http.host === '*' ? kitValues(entry) : {}) }]));
  const appKeys = Object.fromEntries(entries.filter(entry => [...Object.values(entry.http.headers ?? {}),
    ...entry.auth.flatMap(auth => (auth.kind === 'token' ? Object.values(auth.request.body)
      : auth.kind === 'oauth2' ? Object.values(auth.headers ?? {}) : []))].some(template => template.includes('{appKey}'))).map(entry => [entry.id, appKey]));
  const { store, keys: own, end: endOwn } = storage(options.databaseUrl);
  const redis = keysOnRedis && REDIS_URL !== '' ? openRedis(REDIS_URL) : undefined;
  const keys = redis ? redisKeys(redis.command) : own;
  const end = async () => { await Promise.all([endOwn(), redis?.close()]); };
  const owner: Owner = { tenantId: `kit-tenant-${randomUUID()}`, ownerId: 'kit-owner' };
  const prefix = `${randomUUID()}:`;
  const added: [key: string, value: string][] = [];
  const deliveries: Delivery[] = [];
  const events: IntegrationEvent[] = [], calls: ConnectionCall[] = [];
  const revokeFailures: unknown[] = [];
  const errors: unknown[] = [];
  const origins: string[] = [];
  let listener: ReturnType<typeof referenceApp> = () => undefined;
  const server = createServer((req, res) => { listener(req, res); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  const config: IntegrationsConfig = { entries, baseUrl: `${url}/integrations`, store, oauth, appKeys, returnTo: '/done',
    keys: { add: (key, value, ttl) => { added.push([key, value]); return keys.add(prefix + key, value, ttl); }, take: (key, value) => keys.take(prefix + key, value),
      get: key => keys.get(prefix + key),
      // Unprefixed: a pace key holds a random connection id, so apps sharing a database cannot collide on it.
      pace: keys.pace.bind(keys),
      ...keys.prune && { prune: () => keys.prune?.() ?? Promise.resolve(0) } },
    keySource: options.keySource ?? keySource({ 1: randomBytes(32) }),
    user: request => {
      origins.push(new URL(request.url).origin);
      const [tenantId, ownerId] = (request.headers.get(KIT_USER) ?? '').split(':');
      return Promise.resolve(tenantId && ownerId ? { tenantId, ownerId } : null);
    },
    onRevokeFailed: error => { revokeFailures.push(error); },
    onEvent: event => { events.push(event); options.onEvent?.(event); },
    onCall: call => { calls.push(call); options.onCall?.(call); },
    webhooks: { secrets: webhookSecrets, onDelivery: async delivery => { deliveries.push(delivery); await onDelivery?.(delivery); } },
    fetch: world.fetch };
  listener = referenceApp(config, error => { errors.push(error); });
  const answers: string[] = [];
  const raw: { status: number; body: string }[] = [];
  const fetch = async (input: Parameters<typeof loopbackFetch>[0], init?: RequestInit) => {
    const answer = await loopbackFetch(input, init);
    const body = await answer.clone().text().catch(() => '');
    raw.push({ status: answer.status, body });
    answers.push(`${String(answer.status)} ${JSON.stringify([...answer.headers])} ${body}`);
    return answer;
  };
  const send = (method: string, path: string, body?: unknown, headers: Readonly<Record<string, string | null>> = {}) => {
    const sent: Record<string, string | null> = { origin: url, [KIT_USER]: `${owner.tenantId}:${owner.ownerId}`, ...body !== undefined && { 'content-type': 'application/json' }, ...headers };
    return fetch(url + path, { method, headers: Object.entries(sent).filter((pair): pair is [string, string] => pair[1] !== null),
      ...body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) } });
  };
  const page: typeof globalThis.fetch = (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set('origin', url);
    headers.set(KIT_USER, `${owner.tenantId}:${owner.ownerId}`);
    return fetch(input, { ...init, headers });
  };
  return { url, owner, base: `${url}/integrations`, page, store: config.store, keys: config.keys, keySource: config.keySource, added, deliveries, events, calls, revokeFailures, errors, origins, answers, raw, fetch, send,
    jobs: integrations(config),
    async close() {
      server.closeAllConnections();
      await new Promise<void>(resolve => { server.close(() => { resolve(); }); });
      await end();
    } };
}
export type App = Awaited<ReturnType<typeof openApp>>;

export const secretOf = (entry: Entry, value: string) => Object.fromEntries((entry.fields ?? []).filter(field => field.secret === true).slice(0, 1).map(field => [field.name, value]));

export function callBack(app: App, entry: Entry, back: URL, cookie: string) {
  const [auth] = entry.auth;
  if (auth.kind !== 'oauth2' || auth.authorizeParams?.response_mode !== 'form_post') return app.fetch(back, { headers: { cookie } });
  return app.fetch(back.origin + back.pathname, { method: 'POST', body: back.search.slice(1), headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' } });
}

export async function listedRow(app: App, entry: Entry) {
  const listed = await listProviders(app.base, app.page);
  const row = 'error' in listed ? undefined : listed.find(({ id }) => id === entry.id);
  if (row === undefined) throw new Error(`the providers list has no ${entry.id}: ${JSON.stringify(listed)}`);
  return row;
}

const unescaped = (text: string) => text.replace(/&(amp|lt|gt|quot|#x27);/gu, (_all, name: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[name] ?? "'");
const elements = (html: string) => [...html.matchAll(/<([a-z]+)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*\/?>([^<]*)/gu)]
  .map(([, tag = '', attrs = '', text = '']) => ({ tag, text: unescaped(text),
    attrs: new Map([...attrs.matchAll(/([^\s=]+)(?:="([^"]*)")?/gu)].map(([, name = '', value = '']) => [name.toLowerCase(), unescaped(value)])) }));
export async function startForm(app: App, entry: Entry): Promise<URLSearchParams> {
  const values = kitValues(entry);
  const html = renderToStaticMarkup(createElement(ProviderForm, { provider: await listedRow(app, entry),
    state: { base: '/integrations', words: {}, landed: null, connect: (provider, data) => connectKey(app.base, provider, data, app.page) } }));
  const forms = [...html.matchAll(/<form[\s>][\s\S]*?<\/form>/gu)].map(([inside]) => inside);
  expect(forms).toHaveLength(1);
  const all = elements(forms[0] ?? '');
  const form = all.filter(({ tag }) => tag === 'form').map(({ attrs }) => [attrs.get('method'), attrs.get('action')]);
  expect(form).toEqual([['post', connectPath('/integrations', entry)]]);
  return new URLSearchParams(all.flatMap(({ tag, attrs }, at): [string, string][] => {
    const name = attrs.get('name');
    if (name === undefined) return [];
    if (tag !== 'select') {
      expect([name, tag, attrs.get('type')]).toEqual([name, tag, tag === 'button' ? 'submit' : 'text']);
      return [[name, tag === 'button' ? attrs.get('value') ?? '' : values[name] ?? '']];
    }
    const end = all.findIndex((next, index) => index > at && next.tag !== 'option');
    const options = all.slice(at + 1, end === -1 ? undefined : end);
    const shown = (options.find(option => option.attrs.has('selected')) ?? options[0])?.attrs.get('value');
    expect([name, shown]).toEqual([name, values[name]]);
    return [[name, shown ?? '']];
  }));
}
export const postStart = (app: App, entry: Entry, form: URLSearchParams, query = '') =>
  app.send('POST', `${connectPath('/integrations', entry)}${query}`, form.toString(), { 'content-type': 'application/x-www-form-urlencoded' });

export function screened<T>(app: App, result: T): [status: number, result: T] {
  const { status, body } = app.raw.at(-1) ?? { status: 0, body: '' };
  expect(body === '' ? { gone: true } : JSON.parse(body) as unknown).toEqual(result);
  return [status, result];
}

export async function keyConnect(app: App, entry: Entry, data: Readonly<Record<string, string>>):
  Promise<{ status: number; connection?: string; account?: unknown; error?: string; field?: string }> {
  const [status, result] = screened(app, await connectKey(app.base, await listedRow(app, entry), data, app.page));
  return { status, ...result };
}

export async function connectOAuth(app: App, world: World, entry: Entry, query = '') {
  const start = await postStart(app, entry, await startForm(app, entry), query);
  const cookie = start.headers.get('set-cookie')?.split(';')[0] ?? '';
  const back = new URL((await world.fetch(start.headers.get('location') ?? '', { redirect: 'manual' })).headers.get('location') ?? '', app.url);
  return { start, cookie, back, done: await callBack(app, entry, back, cookie) };
}

export async function outcome(done: Response, entry?: Entry): Promise<{ status: number; connection?: string; error?: string; field?: string; account?: unknown }> {
  if (done.status !== 303) return { status: done.status, ...await done.json() as { connection?: string; error?: string; account?: unknown } };
  const location = new URL(done.headers.get('location') ?? '');
  const { connected, error, field, provider, url } = readLanding(location) ?? {};
  expect([provider, url]).toEqual([entry?.id ?? provider, `${location.origin}/done`]);
  return { status: 303, ...connected !== undefined && { connection: connected }, ...error !== undefined && { error }, ...field !== undefined && { field } };
}

export const KIT_FILE = new Uint8Array(96 * 1024).map((_, at) => (at * 31 + 255) % 256);
const SAMPLES: Readonly<Record<string, unknown>> = { string: 'kit-1', integer: 1, number: 1, boolean: true, unknown: 'kit-1',
  bytes: Buffer.from(KIT_FILE).toString('base64') };
export function sampled(shape: Shape, whole = false): unknown {
  if (Array.isArray(shape)) return [sampled((shape as readonly [Shape])[0], whole)];
  if (typeof shape === 'object') return Object.fromEntries(Object.entries(shape).filter(([key]) => whole || !key.endsWith('?'))
    .map(([key, inner]) => [key.replace(/\?$/u, ''), sampled(inner, whole)]));
  return typeof shape === 'string' && Object.hasOwn(SAMPLES, shape) ? SAMPLES[shape] : shape;
}
export function literalPaths(shape: Shape): (string | number)[][] {
  if (Array.isArray(shape)) return literalPaths((shape as readonly [Shape])[0]).map(path => [0, ...path]);
  if (typeof shape === 'object') return Object.entries(shape).flatMap(([key, inner]) => literalPaths(inner).map(path => [key.replace(/\?$/u, ''), ...path]));
  return typeof shape === 'string' && Object.hasOwn(SAMPLES, shape) ? [] : [[]];
}
const within = (shape: Shape | undefined, keys: readonly string[]) => keys.reduce<Shape | undefined>((at, key) => {
  const object = at as Readonly<Record<string, Shape>> | undefined;
  return object?.[key] ?? object?.[`${key}?`];
}, shape);
function kitLike(shape: Shape, n: number): unknown {
  if (Array.isArray(shape)) return [kitLike((shape as readonly [Shape])[0], n)];
  if (typeof shape === 'object') return expect.objectContaining(Object.fromEntries(Object.entries(shape).map(([key, inner]) => [key.replace(/\?$/u, ''), kitLike(inner, n)])));
  return shape === 'string' || shape === 'unknown' ? `kit-${String(n)}` : shape === 'integer' || shape === 'number' ? n
    : shape === 'boolean' ? true : shape;
}
export function answerLike(op: Operation): unknown {
  if (op.paging === undefined) return kitLike(op.result ?? {}, 1);
  const list = op.records === undefined ? op.result : op.result === undefined ? ['unknown'] as const : within(op.result, op.records.split('.'));
  const record = Array.isArray(list) ? (list as readonly [Shape])[0] : op.result ?? {};
  return [kitLike(record, 1), kitLike(record, 2)];
}
export function sentFor(op: Operation): (call: RecordedCall) => boolean {
  if ('graphql' in op) {
    return call => call.method === 'POST' && (call.headers['content-type'] ?? '').startsWith('application/json')
      && (JSON.parse(call.body) as { query?: unknown } | null)?.query === op.graphql;
  }
  const template = op.path.split('?')[0] ?? '';
  const names = [...template.matchAll(/\{([^{}]+)\}/gu)].map(([, name = '']) => name);
  const parts = template.split(/\{[^{}]+\}/u).map(part => new URL(`https://x/_${part}`).pathname.slice(2).replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'));
  const path = new RegExp(`${parts.reduce((joined, part, at) => `${joined}${op.params?.[names[at - 1] ?? '']?.segments ? '.+' : '[^/]+'}${part}`)}$`, 'u');
  return call => call.method === (op.method ?? 'GET') && path.test(new URL(call.url).pathname);
}
export function sampleArgs(op: Operation): Record<string, unknown> {
  const params = Object.entries(op.params ?? {});
  const args: Record<string, unknown> = Object.fromEntries(params.filter(([name, param]) => param.required || (param.firstPage && name !== op.since?.param))
    .map(([name, param]) => [name, param.enum?.[0] ?? (param.segments ? 'kit-1/kit-2' : sampled(param.type))]));
  for (const path of op.anyOf?.[0] ?? []) {
    const [name = '', ...keys] = path.split('.');
    const param = op.params?.[name];
    const shape = within(param?.type, keys);
    const parents = [name, ...keys];
    const leaf = parents.pop() ?? name;
    const into = parents.reduce((at, key) => (at[key] ??= {}) as Record<string, unknown>, args);
    into[leaf] ??= (keys.length === 0 ? param?.enum?.[0] : undefined) ?? sampled(shape ?? 'string');
  }
  return args;
}
