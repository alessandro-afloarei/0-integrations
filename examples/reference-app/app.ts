// The smallest HTTP app that wires the library as the README says: connect, call, disconnect and take webhooks.
import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { pipeline, Readable } from 'node:stream';
import type { ReadableStream as WebStream } from 'node:stream/web';
import type { Entry } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { finishConnect, startConnect } from '0-integrations/connect';
import { accessToken, readSecret, type WithLock } from '0-integrations/credentials';
import { ProviderHttpError } from '0-integrations/errors';
import { refreshGrant, revokeGrant, tokenSource, type Grant } from '0-integrations/oauth';
import { createVault, type KeySource, type Sealed, type SecretStore, type TenantKeyStore } from '0-integrations/vault';
import { challengeAnswer, deliveryId, eventIds, readCappedBody, verifyWebhook } from '0-integrations/webhooks';

export type AppConfig = {
  entries: readonly Entry[];
  /** The app's own origin, for its redirect URIs and webhook URLs. */
  baseUrl: string;
  /** Each OAuth 2 entry's client by entry id, with the plain values (a host) it was registered for: its secret goes to
   * that host alone, so neither is ever taken from a request. */
  oauth: Readonly<Record<string, { client: Client; values?: Readonly<Record<string, string>> }>>;
  keys: KeySource;
  secrets: SecretStore & { put(connectionId: string, tenantId: string, sealed: Sealed): void };
  tenantKeys: TenantKeyStore;
  withLock: WithLock;
  /** Each entry's webhook secret, by entry id. */
  webhookSecrets: Readonly<Record<string, string>>;
  /** The app's own key a provider issued it, by entry id, for an entry that names `{appKey}`: never a person's value. */
  appKeys: Readonly<Record<string, string>>;
  /** None in production: the engine's own fetch, the address guard included. */
  fetch?: typeof fetch;
};

const TENANT = 'app';
/** The app's cap on every body it reads, a webhook's or a JSON route's: its own choice, which the library takes as an
 * argument. */
const MAX_BODY_BYTES = 1024 * 1024;
type Client = { clientId: string; clientSecret: string };
type Connection = { entry: Entry; values: Readonly<Record<string, unknown>>; client?: Client; token?: (rejected?: string) => Promise<string> };

const json = (res: ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}) => {
  res.writeHead(status, body === undefined ? headers : { 'content-type': 'application/json', ...headers }).end(body === undefined ? undefined : JSON.stringify(body));
};
const capped = (req: IncomingMessage) => readCappedBody({ body: Readable.toWeb(req) as ReadableStream<Uint8Array> }, MAX_BODY_BYTES);
/** A JSON body read up to the cap; past it 413 and unparsable 400, each answered here (then undefined). */
async function bodyOf(req: IncomingMessage, res: ServerResponse): Promise<Record<string, unknown> | undefined> {
  const raw = await capped(req);
  if (raw === null) { json(res, 413, undefined, { connection: 'close' }); return undefined; }
  try {
    return raw.length === 0 ? {} : JSON.parse(Buffer.from(raw).toString('utf8')) as Record<string, unknown>;
  } catch {
    json(res, 400, { error: 'invalid_json' });
    return undefined;
  }
}
/** The cookie that binds a connect to the browser that started it. Behind https it is a `__Host-` cookie: `Secure`,
 * `Path=/` and no `Domain`, so no sibling host can set one of that name; the plain name only on loopback http. */
export function stateCookie(baseUrl: string): { name: string; set(state: string): string; clear: string } {
  const { protocol, hostname } = new URL(baseUrl);
  const secure = protocol === 'https:';
  if (!secure && !['127.0.0.1', 'localhost', '[::1]'].includes(hostname)) throw new Error('the base URL is https, or http on loopback');
  const name = secure ? '__Host-state' : 'state';
  const attributes = `${secure ? 'Secure; ' : ''}HttpOnly; Path=/; SameSite=Lax`;
  return { name, set: state => `${name}=${state}; ${attributes}`, clear: `${name}=; Max-Age=0; ${attributes}` };
}
/** An error as its status family, with its code alone: never a provider body or a secret. */
function fail(res: ServerResponse, error: unknown): void {
  if (error instanceof ProviderHttpError) {
    const status = { rejected: 401, rate_limited: 429, not_found: 404 }[error.code as string] ?? 502;
    json(res, status, { error: error.code }, error.code === 'rate_limited' && error.retryAfterMs !== null ? { 'retry-after': String(Math.ceil(error.retryAfterMs / 1000)) } : {});
  } else if (error instanceof TypeError) json(res, 400, { error: error.message });
  else json(res, 500, { error: error instanceof Error ? error.name : 'error' });
}

export function referenceApp(config: AppConfig): Server {
  const { secrets, tenantKeys, withLock, fetch } = config;
  const vault = createVault({ tenantKeys, keys: config.keys });
  const options = fetch === undefined ? {} : { fetch };
  // The app's own records: a connect in flight by its state, a connection by its id, and the deliveries handled.
  const pending = new Map<string, { entry: Entry; codeVerifier: string | undefined; values: Readonly<Record<string, string>> }>();
  const connections = new Map<string, Connection>();
  const delivered = new Set<string>();
  const entryOf = (id: string) => config.entries.find(entry => entry.id === id);
  /** The app's own key for an entry, given only where it holds one. */
  const appKeyFor = (id: string) => (Object.hasOwn(config.appKeys, id) ? { appKey: config.appKeys[id] } : {});

  /** An OAuth 2 connection keeps the client it was made with, for its refresh and its revoke. */
  async function keep(entry: Entry, secret: unknown, values: Readonly<Record<string, unknown>>, client?: Client) {
    const connection = randomUUID();
    secrets.put(connection, TENANT, await vault.seal(TENANT, connection, secret));
    const [auth] = entry.auth;
    const token = auth.kind === 'oauth2' && client ? (rejected?: string) => accessToken({ connectionId: connection, secrets, vault, withLock, provider: entry, rejected,
      // The app's one redirect URI per entry, which it keeps for every connection, for an entry whose refresh repeats it.
      refresh: (refreshToken: string) => refreshGrant(entry, client, refreshToken, { ...options, values, redirectUri: `${config.baseUrl}/callback/${entry.id}` }) })
      : auth.kind === 'token' ? tokenSource(entry, { secret: secret as Record<string, string>, values, ...appKeyFor(entry.id), ...options }) : undefined;
    connections.set(connection, { entry, values, ...(client ? { client } : {}), ...(token ? { token } : {}) });
    return connection;
  }

  async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', config.baseUrl);
    const [, area = '', id = '', part, op = ''] = url.pathname.split('/').map(decodeURIComponent);
    const entry = entryOf(id);
    const own = Object.hasOwn(config.oauth, id) ? config.oauth[id] : undefined;
    if (area === 'connect' && entry && req.method === 'GET') {
      // OAuth 2: the state and the verifier stay on the server, the state bound to this browser by a cookie.
      if (own === undefined) { json(res, 400, { error: 'not_oauth' }); return; }
      const state = randomUUID();
      const start = await startConnect(entry, { clientId: own.client.clientId, redirectUri: `${config.baseUrl}/callback/${id}`, state,
        values: own.values ?? {} });
      if (start.kind !== 'redirect') { json(res, 400, { error: 'not_oauth' }); return; }
      pending.set(state, { entry, codeVerifier: start.codeVerifier, values: start.values });
      json(res, 302, undefined, { location: start.url, 'set-cookie': stateCookie(config.baseUrl).set(state) });
    } else if (area === 'connect' && entry && req.method === 'POST') {
      const body = await bodyOf(req, res);
      if (body === undefined) return;
      const { secret, values = {} } = body as { secret: string; values?: Record<string, string> };
      const field = entry.fields?.find(each => each.secret === true)?.name ?? '';
      const done = await finishConnect(entry, { secret: { [field]: secret }, values, ...appKeyFor(id), ...options });
      json(res, 201, { connection: await keep(entry, done.secret, done.values), account: done.account });
    } else if (area === 'callback' && entry) {
      const state = url.searchParams.get('state') ?? '';
      const kept = pending.get(state);
      const cookie = stateCookie(config.baseUrl);
      if (kept === undefined || own === undefined || kept.entry !== entry || !(req.headers.cookie ?? '').split(/;\s*/u).includes(`${cookie.name}=${state}`)) { json(res, 400, { error: 'state_mismatch' }); return; }
      pending.delete(state);
      const done = await finishConnect(entry, { client: own.client, code: url.searchParams.get('code') ?? '', redirectUri: `${config.baseUrl}/callback/${id}`,
        codeVerifier: kept.codeVerifier, values: kept.values, callback: url.searchParams, onRevokeFailed: () => undefined, ...appKeyFor(id), ...options });
      json(res, 201, { connection: await keep(entry, done.secret, done.values, own.client), account: done.account }, { 'set-cookie': cookie.clear });
    } else if (area === 'connections') {
      const connection = connections.get(id);
      if (connection === undefined) { json(res, 404, { error: 'connection_unknown' }); return; }
      const { entry: provider, values, client: held } = connection;
      if (req.method === 'DELETE') {
        if (held !== undefined && provider.revoke !== undefined) {
          const grant = (await readSecret({ connectionId: id, secrets, vault })).value as Grant;
          await revokeGrant(provider, { ...grant, client: held, values, ...appKeyFor(provider.id), ...options });
        }
        connections.delete(id);
        json(res, 204);
        return;
      }
      // A declared operation only: never the client's raw methods, which reach any path with the credential.
      if (part !== 'calls' || !Object.hasOwn(provider.operations ?? {}, op)) { json(res, 404, { error: 'operation_unknown' }); return; }
      const args = await bodyOf(req, res);
      if (args === undefined) return;
      const declared = provider.operations?.[op];
      // A 'bytes' argument comes as its base64 text and goes on as a Blob of those bytes.
      for (const [name, param] of Object.entries(declared?.params ?? {})) {
        const text = args[name];
        if (param.type === 'bytes' && typeof text === 'string') args[name] = new Blob([Buffer.from(text, 'base64')], { type: 'application/octet-stream' });
      }
      const token = connection.token ?? (async () => Object.values((await readSecret({ connectionId: id, secrets, vault })).value as Record<string, string>)[0] ?? '');
      const api = client(provider, { token, values, ...held && { clientId: held.clientId }, ...appKeyFor(provider.id), ...options }) as unknown as Record<string, unknown>;
      const method = op.split('.').reduce<unknown>((at, name) => (at as Record<string, unknown>)[name], api) as (args: unknown) => unknown;
      const answer = method(args);
      if (declared?.result === 'bytes') {
        // A download's bytes go on as they arrive: a body cut short ends this answer short too, never as a whole file.
        const download = await answer as Response | null;
        if (download === null) { json(res, 404, { error: 'not_found' }); return; }
        // A body the platform decoded keeps the provider's length, which counts the encoded bytes: sent chunked instead.
        const encoding = download.headers.get('content-encoding');
        const length = encoding === null || encoding === 'identity' ? download.headers.get('content-length') : null;
        res.writeHead(200, { 'content-type': download.headers.get('content-type') ?? 'application/octet-stream', ...(length === null ? {} : { 'content-length': length }) });
        if (download.body === null) res.end();
        else pipeline(Readable.fromWeb(download.body as WebStream<Uint8Array>), res, error => { if (error) res.destroy(error); });
        return;
      }
      if (declared?.paging === undefined) { json(res, 200, await answer); return; }
      // A paged operation answers every record as one list.
      const records: unknown[] = [];
      for await (const record of answer as AsyncIterable<unknown>) records.push(record);
      json(res, 200, records);
    } else if (area === 'webhooks' && entry?.webhook) {
      const { webhook } = entry;
      const rawBody = await capped(req);
      if (rawBody === null) { json(res, 413, undefined, { connection: 'close' }); return; }
      const delivery = { method: req.method ?? 'POST', url: url.href, headers: new Headers(req.headers as Record<string, string>), rawBody };
      const secret = config.webhookSecrets[id] ?? '';
      const answer = challengeAnswer(webhook, delivery, secret);
      if (answer !== null) { res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text()); return; }
      if (!verifyWebhook(webhook, delivery, secret)) { json(res, 401); return; }
      // A delivery of many events (`deliveryId.each`) is deduped event by event: one answer each, in the list's order.
      const seen = (key: string | null) => {
        const duplicate = key !== null && delivered.has(`${id}:${key}`);
        if (key !== null) delivered.add(`${id}:${key}`);
        return duplicate;
      };
      const each = eventIds(webhook, delivery);
      json(res, 200, { duplicate: each === null ? seen(deliveryId(webhook, delivery)) : each.map(seen) });
    } else json(res, 404, { error: 'route_unknown' });
  }

  return createServer((req, res) => { route(req, res).catch((error: unknown) => { fail(res, error); }); });
}
