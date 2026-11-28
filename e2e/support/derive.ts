import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Entry, Operation, Shape } from '0-integrations/catalogue';
import { kitValues, memoryLock, memoryStores } from '0-integrations/testing';
import { referenceApp, type AppConfig } from '../../examples/reference-app/app.js';
import type { World } from './world.js';

export const GOOD_KEY = 'kit-good-key';

/** The entries, or sign-ins (`id (kind)`), the sweep cannot run, each with the reason: a finding, never a silent skip. */
export const NOT_RUN: Readonly<Record<string, string>> = {};
const OAUTH_CLIENT = { clientId: 'kit-client', clientSecret: 'kit-secret' };

/** The reference app on its own loopback port, calling the providers through the world. */
export async function openApp(world: World, entries: readonly Entry[], webhookSecrets: Readonly<Record<string, string>> = {}) {
  const key = randomBytes(32);
  // Each OAuth 2 entry's client registered on the kit's host for it.
  const oauth = Object.fromEntries(entries.filter(entry => entry.auth[0].kind === 'oauth2').map(entry => [entry.id, { client: OAUTH_CLIENT, values: kitValues(entry) }]));
  const config: AppConfig = { entries, baseUrl: '', oauth, ...memoryStores(), withLock: memoryLock(), webhookSecrets,
    keys: { current: 1, writeFormat: 2, get: () => Promise.resolve(key) }, fetch: world.fetch };
  const server = referenceApp(config);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  config.baseUrl = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  const send = (method: string, path: string, body?: unknown) => fetch(config.baseUrl + path,
    { method, ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
  return { url: config.baseUrl, config, send, close() {
    server.closeAllConnections();
    return new Promise<void>(resolve => { server.close(() => { resolve(); }); });
  } };
}

/** A browser: follows each redirect by hand, through the world's fetch, carrying the cookie a page set. */
export async function browse(fetch: typeof globalThis.fetch, start: string): Promise<Response> {
  let url = start;
  let cookie = '';
  for (;;) {
    const response = await fetch(url, { redirect: 'manual', headers: cookie === '' ? {} : { cookie } });
    cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    const location = response.headers.get('location');
    if (location === null) return response;
    url = new URL(location, url).href;
  }
}

const SAMPLES: Readonly<Record<string, unknown>> = { string: 'kit-1', integer: 1, number: 1, boolean: true, unknown: 'kit-1' };
/** A value of a shape with only what it requires: each type name a kit value, a literal itself, a list one element, an
 * object its required keys. */
function sampled(shape: Shape): unknown {
  if (Array.isArray(shape)) return [sampled((shape as readonly [Shape])[0])];
  if (typeof shape === 'object') return Object.fromEntries(Object.entries(shape).filter(([key]) => !key.endsWith('?')).map(([key, inner]) => [key, sampled(inner)]));
  return typeof shape === 'string' && Object.hasOwn(SAMPLES, shape) ? SAMPLES[shape] : shape;
}
/** An operation's arguments as its parameters require: each required one (an `enum` its first value), and each path of
 * its first `anyOf` set. */
export function sampleArgs(op: Operation): Record<string, unknown> {
  const params = Object.entries(op.params ?? {});
  const args: Record<string, unknown> = Object.fromEntries(params.filter(([, param]) => param.required).map(([name, param]) => [name, param.enum?.[0] ?? sampled(param.type)]));
  for (const path of op.anyOf?.[0] ?? []) {
    const [name = '', ...keys] = path.split('.');
    const param = op.params?.[name];
    // The shape at the path (a key named with or without its `?`), written there inside what is already given.
    const shape = keys.reduce<Shape | undefined>((at, key) => { const object = at as Readonly<Record<string, Shape>> | undefined;
      return object?.[key] ?? object?.[`${key}?`]; }, param?.type);
    const parents = [name, ...keys];
    const leaf = parents.pop() ?? name;
    const into = parents.reduce((at, key) => (at[key] ??= {}) as Record<string, unknown>, args);
    into[leaf] ??= (keys.length === 0 ? param?.enum?.[0] : undefined) ?? sampled(shape ?? 'string');
  }
  return args;
}
