import { signInWith, type Entry } from './catalogue.js';
import { client, type Client } from './client.js';
import { finishConnect, type Connected } from './connect.js';
import { accessToken, lockFrom, readSecret, type Keys } from './credentials.js';
import { ProviderHttpError, SecretUnavailable } from './errors.js';
import { readCappedBody } from './http-response.js';
import { refreshGrant, revokeGrant, tokenSource, type Grant, type OAuthClient } from './oauth.js';
import { createVault, type ConnectionStore, type KeySource } from './vault.js';

/** The person a request or a job acts for, as the app's own sign-in knows them. */
export type Owner = { tenantId: string; ownerId: string };
export type IntegrationsConfig = {
  entries: readonly Entry[];
  /** Where the handler is mounted: its origin and its path, https (or http on loopback), no query, no trailing `/`. */
  baseUrl: string;
  store: ConnectionStore;
  keys: Keys;
  keySource: KeySource;
  /** The app's own session: the person signed in, or null. */
  user: (request: Request) => Promise<Owner | null>;
  /** The app's page a connect returns to: a path on `baseUrl`'s origin. */
  returnTo: string;
  onRevokeFailed: (error: unknown) => void;
  /** Each OAuth 2 entry's client by entry id, with the plain values (a host) it was registered for. */
  oauth?: Readonly<Record<string, { client: OAuthClient; values?: Readonly<Record<string, string>> }>>;
  /** The app's own key a provider issued it, by entry id, for an entry that names `{appKey}`. */
  appKeys?: Readonly<Record<string, string>>;
  /** None in production: the engine's own fetch, the address guard included. */
  fetch?: typeof fetch;
};
export type Integrations = {
  handler(request: Request): Promise<Response>;
  open<const E extends Entry>(entry: E, connectionId: string, owner: Owner): Promise<Client<E> | null>;
  disconnect(connectionId: string, owner: Owner): Promise<boolean>;
};

const MAX_BODY_BYTES = 1024 * 1024;
const LOOPBACK = ['127.0.0.1', 'localhost', '[::1]'];

const answer = (status: number, body?: unknown, headers: Record<string, string> = {}) => new Response(
  body === undefined ? null : JSON.stringify(body),
  { status, headers: { 'cache-control': 'no-store', ...body !== undefined && { 'content-type': 'application/json' }, ...headers } });
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const decoded = (segment: string) => { try { return decodeURIComponent(segment); } catch { return null; } };

/** An error as its status and its code alone, never a provider body or a secret: a provider error by its code, the
 * library's `TypeError` by its message (a code); any other error is thrown, for the app's own error handling. */
export function errorResponse(error: unknown): Response {
  if (error instanceof ProviderHttpError) {
    const status = ({ rejected: 401, rate_limited: 429, not_found: 404 } as Record<string, number>)[error.code] ?? 502;
    return answer(status, { error: error.code }, error.code === 'rate_limited' && error.retryAfterMs !== null
      ? { 'retry-after': String(Math.ceil(error.retryAfterMs / 1000)) } : {});
  }
  // The library's codes alone: a runtime's own TypeError (a store's bug) is the app's to see, not a 400.
  if (error instanceof TypeError && /^[a-z][a-z0-9_]*(?::|$)/u.test(error.message)) return answer(400, { error: error.message });
  throw error;
}

/** One handler an app mounts at `baseUrl`, with `open` and `disconnect` for its own code. The config is read once. */
export function integrations(config: IntegrationsConfig): Integrations {
  const { entries, baseUrl, store, keys, keySource, user, returnTo, onRevokeFailed, oauth: clients = {}, appKeys: givenKeys = {}, fetch } = config;
  const base = URL.canParse(baseUrl) ? new URL(baseUrl) : null;
  const path = base?.pathname === '/' ? '' : base?.pathname ?? '';
  if (!base || `${base.origin}${path}` !== baseUrl || path.endsWith('/')
    || !(base.protocol === 'https:' || (base.protocol === 'http:' && LOOPBACK.includes(base.hostname)))) throw new TypeError('base_url_invalid');
  const { origin } = base;
  if (!returnTo.startsWith('/') || new URL(returnTo, origin).origin !== origin) throw new TypeError('return_to_invalid');
  const { oauth, appKeys } = structuredClone({ oauth: clients, appKeys: givenKeys }); // checked as kept: own values alone
  const byId = new Map<string, Entry>();
  for (const entry of entries) {
    if (byId.has(entry.id)) throw new TypeError(`entry_duplicate: ${entry.id}`);
    if (entry.auth[0].kind === 'oauth2' && !Object.hasOwn(oauth, entry.id)) throw new TypeError(`oauth_client_missing: ${entry.id}`);
    byId.set(entry.id, entry);
  }
  const { connections } = store;
  const vault = createVault({ tenantKeys: store.tenantKeys, keys: keySource });
  const withLock = lockFrom(keys);
  const options = (id: string) => ({ ...fetch && { fetch }, ...Object.hasOwn(appKeys, id) && { appKey: appKeys[id] } });
  const clientOf = (id: string) => {
    if (!Object.hasOwn(oauth, id)) throw new TypeError(`oauth_client_missing: ${id}`);
    return (oauth[id] as NonNullable<typeof oauth[string]>).client;
  };
  /** The connection, when it is that owner's. */
  const owned = async (id: string, owner: Owner) => {
    const row = await connections.get(id);
    return row?.tenantId === owner.tenantId && row.ownerId === owner.ownerId ? row : null;
  };

  /** Keeps a finished sign-in for its owner; a second connect of the same account, kind and values keeps the first id. */
  async function save(owner: Owner, entry: Entry, done: Connected, retry = true): Promise<string> {
    const { secret, values, account } = done;
    const id = crypto.randomUUID();
    const kind = entry.auth[0].kind;
    const kept = await connections.insert({ id, ...owner, provider: entry.id, kind, account, values,
      accountKey: account === null ? null : JSON.stringify([kind, account.id, values]), sealed: await vault.seal(owner.tenantId, id, secret) });
    if (kept.id === id) return id;
    if (await connections.replace(kept.id, await vault.seal(owner.tenantId, kept.id, secret), kept.version)) return kept.id;
    if (!retry) throw new Error('connection_busy');
    return save(owner, entry, done, false);
  }

  async function connect(request: Request, owner: Owner, entry: Entry): Promise<Response> {
    if (entry.auth[0].kind === 'oauth2') return answer(404, { error: 'route_unknown' });
    const raw = await readCappedBody(request, MAX_BODY_BYTES);
    if (raw === null) return answer(413, { error: 'body_too_large' });
    let body: unknown;
    try { body = JSON.parse(new TextDecoder().decode(raw)); } catch { return answer(400, { error: 'invalid_json' }); }
    if (!isRecord(body)) return answer(400, { error: 'invalid_json' });
    try {
      const done = await finishConnect(entry, { secret: isRecord(body.secret) ? body.secret : {}, values: isRecord(body.values) ? body.values : {},
        ...options(entry.id) } as Parameters<typeof finishConnect<Entry>>[1]);
      return answer(201, { connection: await save(owner, entry, done), account: done.account });
    } catch (error) { return errorResponse(error); }
  }

  async function open<const E extends Entry>(entry: E, connectionId: string, owner: Owner): Promise<Client<E> | null> {
    const configured = byId.get(entry.id);
    if (!configured) throw new TypeError(`provider_unknown: ${entry.id}`);
    const row = await owned(connectionId, owner);
    if (row?.provider !== entry.id) return null;
    const provider: Entry = signInWith(configured, row.kind);
    const secrets = { connectionId, secrets: connections, vault };
    const { values } = row;
    if (row.kind === 'oauth2') {
      const app = clientOf(entry.id);
      // The redirect URI the start and the exchange sent, for an entry whose refresh repeats it.
      const redirectUri = `${baseUrl}/callback/${entry.id}`;
      const token = (rejected?: string) => accessToken({ ...secrets, provider, withLock, rejected,
        refresh: refreshToken => refreshGrant(provider, app, refreshToken, { values, redirectUri, ...fetch && { fetch } }) });
      return client(provider, { token, values, clientId: app.clientId, ...options(entry.id) }) as unknown as Client<E>;
    }
    // A token sign-in's secret is opened once, here; a key's on each call, its first secret field by name.
    const field = provider.fields?.find(each => each.secret)?.name ?? '';
    const token = row.kind === 'token'
      ? tokenSource(provider, { secret: (await readSecret(secrets)).value as Record<string, string>, values, ...options(entry.id) })
      : async () => {
        const key = ((await readSecret(secrets)).value as Record<string, unknown>)[field];
        if (typeof key !== 'string' || key === '') throw new SecretUnavailable();
        return key;
      };
    return client(provider, { token, values, ...options(entry.id) }) as unknown as Client<E>;
  }

  async function disconnect(connectionId: string, owner: Owner): Promise<boolean> {
    const row = await owned(connectionId, owner);
    if (!row) return false;
    if (row.kind === 'oauth2') {
      try {
        const configured = byId.get(row.provider);
        if (!configured) throw new TypeError(`provider_unknown: ${row.provider}`);
        const provider: Entry = signInWith(configured, 'oauth2');
        if (provider.revoke !== undefined) {
          const grant = (await readSecret({ connectionId, secrets: connections, vault })).value as Grant;
          await revokeGrant(provider, { ...grant, client: clientOf(row.provider), values: row.values, ...options(row.provider) });
        }
      } catch (error) { onRevokeFailed(error); }
    }
    return connections.remove(connectionId, owner.tenantId, owner.ownerId);
  }

  async function handler(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url); // the path alone: never the request's host
    const segments = pathname.startsWith(`${path}/`) ? pathname.slice(path.length + 1).split('/').map(decoded) : [];
    const [area, id, ...rest] = segments;
    const { method } = request;
    const route = segments.includes(null) || rest.length > 0 ? undefined
      : method === 'GET' && id === undefined && (area === 'providers' || area === 'connections') ? area
      : method === 'POST' && area === 'connect' && id !== undefined ? 'connect'
      : method === 'DELETE' && area === 'connections' && id !== undefined ? 'disconnect' : undefined;
    if (route === undefined) return answer(404, { error: 'route_unknown' });
    // A change is acted on only from the app's own page, checked before anything else is read.
    if ((route === 'connect' || route === 'disconnect') && request.headers.get('origin') !== origin) return answer(403, { error: 'origin_refused' });
    const entry = route === 'connect' ? byId.get(id ?? '') : undefined;
    // A key connect takes JSON alone, which no other site's form can send.
    if (route === 'connect' && entry?.auth[0].kind !== 'oauth2'
      && request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') return answer(415, { error: 'json_required' });
    const owner = await user(request);
    if (!owner) return answer(401, { error: 'unauthenticated' });
    if (route === 'providers') {
      return answer(200, [...byId.values()].map(({ id: provider, name, categories = [], fields = [], auth: [{ kind }] }) =>
        ({ id: provider, name, categories, kind, fields: kind === 'oauth2' ? [] : fields })));
    }
    if (route === 'connect') return entry ? connect(request, owner, entry) : answer(404, { error: 'provider_unknown' });
    if (route === 'disconnect') return await disconnect(id ?? '', owner) ? answer(204) : answer(404, { error: 'connection_unknown' });
    return answer(200, (await connections.list(owner.tenantId, owner.ownerId)).map(({ id: connection, provider, kind, account }) =>
      ({ id: connection, provider, kind, account })));
  }

  return { handler, open, disconnect };
}
