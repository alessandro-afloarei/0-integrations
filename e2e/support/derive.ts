import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Entry } from '0-integrations/catalogue';
import { memoryLock, memoryStores } from '0-integrations/testing';
import { referenceApp, type AppConfig } from '../../examples/reference-app/app.js';
import type { World } from './world.js';

export const GOOD_KEY = 'kit-good-key';
export const OAUTH_CLIENT = { clientId: 'kit-client', clientSecret: 'kit-secret' };

/** The reference app on its own loopback port, calling the providers through the world. */
export async function openApp(world: World, entries: readonly Entry[], webhookSecrets: Readonly<Record<string, string>> = {}) {
  const key = randomBytes(32);
  const config: AppConfig = { entries, baseUrl: '', oauthClient: OAUTH_CLIENT, ...memoryStores(), withLock: memoryLock(), webhookSecrets,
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
