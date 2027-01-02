import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { identifyAccount } from './account.js';
import { credentialCache } from './cache.js';
import { signInWith, type Auth, type Category, type Entry, type Field, type Webhook } from './catalogue.js';
import { deepFreeze } from './catalogue-helpers.js';
import { client, type Client } from './client.js';
import { finishConnect, startConnect, type Connected } from './connect.js';
import { accessGrant, lockFrom, paceMs, readSecret, release, storedGrant, type Keys, type PaceAsk } from './credentials.js';
import { ConnectionChanged, failureCode, GrantRevoked, ProviderHttpError, SecretUnavailable, type FailureCode } from './errors.js';
import { defaultFetch, observe, reporting, type CallEvent, type RetryOptions } from './http.js';
import { instantMs, readCappedBody } from './http-response.js';
import { exchangeSource, refreshGrant, requestToken, revokeGrant, type Grant, type OAuthClient } from './oauth.js';
import { appPlaced, holds, isImmutable, isRecord, parseJson, personFields, plainFields, plainValue, readPath, requireId, secretFields, textOf } from './rules.js';
import { managedToken } from './token.js';
import { createVault, type Connection, type ConnectionStatus, type ConnectionStore, type KeySource, type Sealed } from './vault.js';
import { challengeAnswer, deliveryId, eventIds, newWebhookSecret, verifyWebhook, type WebhookRequest, type WebhookSecret } from './webhooks.js';

export type Owner = { tenantId: string; ownerId: string };
export type Delivery = { entry: Entry; request: WebhookRequest; events: readonly { id: string | null; duplicate: boolean }[];
  /** Whose address it came to: that of one connection, or null for the one all customers of the provider share. */
  connection: (Owner & { id: string }) | null };
export type ReauthReason = 'grant_revoked' | 'rejected' | 'reauth_required';
export type IntegrationErrorCode =
  | FailureCode
  | 'connect_field_required' | 'connect_field_invalid' | 'value_undeclared' | 'base_value_invalid'
  | 'base_host_refused' | 'header_value_invalid' | 'param_missing' | 'param_invalid' | 'param_unknown' | 'param_group_missing'
  | 'provider_unknown' | 'oauth_client_missing' | 'sign_in_unknown';
export type IntegrationEvent =
  | { type: 'connection.connected'; provider: string; connectionId: string; tenantId: string; ownerId: string; kind: Auth['kind']; reconnected: boolean }
  | { type: 'connection.disconnected'; provider: string; connectionId: string; tenantId: string; ownerId: string;
    /** Who removed it: the owner on the handler's own route, whom you name to `disconnect`, or null. */
    actor: string | null;
    /** Whether it was removed at the provider, which said so. */
    deauthorized: boolean }
  | { type: 'connection.needs_reauth'; provider: string; connectionId: string; tenantId: string; ownerId: string; reason: ReauthReason }
  | { type: 'connection.status_update_failed'; provider: string; connectionId: string; tenantId: string; ownerId: string; errorCode: IntegrationErrorCode }
  | { type: 'token.refreshed'; provider: string; connectionId: string; tenantId: string; ownerId: string }
  | { type: 'token.refresh_failed'; provider: string; connectionId: string; tenantId: string; ownerId: string; errorCode: IntegrationErrorCode }
  // One at a connection's own address says whose it is.
  | ({ type: 'webhook.rejected'; provider: string; reason: 'invalid_signature' | 'body_too_large' | 'delivery_in_progress' } & Partial<Owner & { connectionId: string }>)
  | ({ type: 'webhook.delivered'; provider: string; events: number; duplicates: number } & Partial<Owner & { connectionId: string }>)
  | ({ type: 'webhook.failed'; provider: string; errorCode: IntegrationErrorCode } & Partial<Owner & { connectionId: string }>)
  | { type: 'revoke.failed'; provider: string; connectionId?: string; tenantId: string; ownerId: string; errorCode: IntegrationErrorCode };
/**
 * A call for a connection. `purpose` is `sync` for those of the sync worker, and `sign_in` for the requests the library makes itself: to exchange, renew or give back a token, and to ask whose account it is.
 * `connectionId` is null while a connection is being made.
 */
export type ConnectionCall = CallEvent & ConnectionRef & { purpose: 'call' | 'sync' | 'sign_in';
  /** Who made it, as you named them to `open`, or null. */
  actor: string | null };
type ConnectionRef = Owner & { connectionId: string | null };
type ClientConfig<E extends Entry> = { client: OAuthClient<E>; values?: Readonly<Record<string, string>> };
export type IntegrationsConfig<Entries extends readonly Entry[] = readonly Entry[]> = {
  entries: Entries;
  baseUrl: string;
  store: ConnectionStore;
  keys: Keys;
  keySource: KeySource;
  user: (request: Request) => Promise<Owner | null>;
  returnTo: string;
  onRevokeFailed: (error: unknown) => void;
  onEvent?: (event: IntegrationEvent) => void | Promise<void>;
  /** Told of each call to a provider once it has ended. What it throws is ignored. */
  onCall?: (call: ConnectionCall) => void | Promise<void>;
  oauth?: { readonly [E in Entries[number] as E['id']]?: ClientConfig<E> };
  appKeys?: Readonly<Record<string, string>>;
  webhooks?: {
    /** By entry, what its deliveries to the address all customers share are signed with. */
    secrets?: Readonly<Record<string, WebhookSecret>>;
    onDelivery: (delivery: Delivery) => Promise<void> };
  fetch?: typeof fetch;
};
export type ListedProvider = { id: string; name: string; categories: readonly Category[]; kind: Auth['kind']; fields: readonly Field[]; help?: string | undefined };
export type ListedConnection = Pick<Connection, 'id' | 'provider' | 'kind' | 'account'> & {
  status: ConnectionStatus; lastError: ReauthReason | null; lastRefreshedAt: string | null; unverified?: true;
};
export type OpenOptions = { minIntervalMs?: number; retry?: RetryOptions;
  /** What `onCall` is told the calls are for: `call` unless you say. */
  purpose?: 'call' | 'sync';
  /** Who makes the calls, for `onCall`: a colleague, an assistant or a job, as your app names them. */
  actor?: string };
export type KeepAliveOptions = {
  /** Told of each connection that could not be renewed or asked about, with the reason. It stays as it was. */
  onError: (error: unknown, connection: Connection) => void;
  /** A sign-in that was renewed in this time is left alone: 7 days unless you say. */
  idleMs?: number;
  /** When to stop, in milliseconds since 1970: what is under way is finished. */
  until?: number;
  /** The `next` of a run that stopped before the end. */
  after?: string | null;
  /** How many connections at once, 4 unless you say. */
  concurrency?: number };
/** `renewed` sign-ins, `accepted` keys, `ended` ones that now wait for the customer, and `skipped` ones with nothing to do. When it stopped before the end, `done` is false and `next` is what to give as `after`. */
export type KeptAlive = { renewed: number; accepted: number; ended: number; failed: number; skipped: number; done: boolean; next: string | null };
export type RotateKeysOptions = {
  /** Told of a tenant's key that could not be changed, or a connection whose secrets could not be sealed anew. Both stay as they were, and the next run tries again. */
  onError: (error: unknown, at: { tenantId: string; connectionId?: string }) => void;
  /** How old a tenant's key may get: 90 days unless you say. */
  maxAgeMs?: number;
  /** When to stop, in milliseconds since 1970: what is under way is finished. */
  until?: number };
/** `started` keys made anew, `resealed` secrets, and `ended` changes, whose old key is gone. `done` is false where it had to stop. */
export type RotatedKeys = { started: number; resealed: number; ended: number; failed: number; done: boolean };
export type Integrations = {
  handler: (request: Request) => Promise<Response>;
  open: <const E extends Entry>(entry: E, connectionId: string, owner: Owner, options?: OpenOptions) => Promise<Client<E> | null>;
  /** `false` when the owner has no such connection. Throws `ConnectionChanged` when a refresh or a reconnect saved a new grant meanwhile: it is still connected. */
  disconnect: (connectionId: string, owner: Owner, options?: {
    /** Who removes it, for `onEvent`. */
    actor?: string }) => Promise<boolean>;
  markNeedsReauth: (connectionId: string, owner: Owner, reason?: ReauthReason, options?: { expectedVersion?: number }) => Promise<boolean>;
  /** Everyone's connections, or those of one tenant or one owner, one after the other, for a job or a page of your own team. */
  allConnections: (of?: { tenantId?: string } | Owner) => AsyncGenerator<Connection, void, undefined>;
  /** Renews the sign-ins nobody used lately, before the provider ends them, and asks whether each key is still accepted. For a job that runs every day. */
  keepAlive: (options: KeepAliveOptions) => Promise<KeptAlive>;
  /**
   * The webhook address of one connection, and the secret its deliveries are signed with: made on the first call, or the one the provider gave, which you pass as
   * `secret`. Null when the owner has no such connection.
   */
  webhook: (connectionId: string, owner: Owner, options?: { secret?: WebhookSecret }) => Promise<{ url: string; secret: string } | null>;
  pruneKeys: () => Promise<number>;
  /** Gives each tenant whose key has grown old a new one, and seals its secrets with it. For a job that runs every day: a change takes two runs. */
  rotateTenantKeys: (options: RotateKeysOptions) => Promise<RotatedKeys>;
  rewrapTenantKey: (tenantId: string) => Promise<boolean>;
  rewrapAllTenantKeys: () => Promise<{ rotated: number; skipped: number; conflicts: number }>;
};

const MAX_BODY_BYTES = 1024 * 1024;
const START_BODY_BYTES = 2048;
const UNSENDABLE = /[\u0000-\u001f\u007f\ufffd]/u;
const LOOPBACK = ['127.0.0.1', 'localhost', '[::1]'];
const WEEK_SECONDS = 7 * 24 * 60 * 60;
const LEASE_SECONDS = 5 * 60;
const WEBHOOK_BATCH = 16;
const REVOKE_BUDGET_MS = 10_000;
const IDLE_MS = WEEK_SECONDS * 1000, PAGE = 100;
// A process goes by the key it has for five minutes, and a sign-in under way is sealed for ten. Most of a day is for one that stood still with a secret it had sealed
// and not yet written, and less than a day for the next run to find it over.
const KEY_MAX_AGE_MS = 90 * 24 * 60 * 60_000, KEY_SETTLED_MS = 20 * 60 * 60_000;
const REAUTH_REASONS = new Set<ReauthReason>(['grant_revoked', 'rejected', 'reauth_required']);
type Pending = { provider: string; ownerId: string; codeVerifier: string | undefined; values: Record<string, string>; reconnectId?: string };
type Kept = Partial<{ tenantId: string; sealed: Sealed }>;

async function inBatches<T>(items: readonly T[], work: (item: T) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += WEBHOOK_BATCH) {
    // Let every outstanding claim finish before releasing the batch on an error.
    const results = await Promise.allSettled(items.slice(i, i + WEBHOOK_BATCH).map(work));
    const failed = results.find(result => result.status === 'rejected');
    if (failed) throw failed.reason;
  }
}

const answer = (status: number, body?: unknown, headers: Record<string, string> = {}) => new Response(
  body === undefined ? null : JSON.stringify(body),
  { status, headers: { 'cache-control': 'no-store', ...body !== undefined && { 'content-type': 'application/json' }, ...headers } });
const decoded = (segment: string) => { try { return decodeURIComponent(segment); } catch { return null; } };
const formPost = ({ auth: [auth] }: Entry) => auth.kind === 'oauth2' && auth.authorizeParams?.response_mode === 'form_post';

const REFUSALS = new Set(['connect_field_required', 'connect_field_invalid', 'value_undeclared', 'base_value_invalid', 'base_host_refused',
  'header_value_invalid', 'param_missing', 'param_invalid', 'param_unknown', 'param_group_missing']);
const messageOf = (error: unknown): unknown => error instanceof TypeError ? Object.getOwnPropertyDescriptor(error, 'message')?.value : undefined;
const refusalOf = (error: unknown) => {
  const message = messageOf(error);
  const code = typeof message === 'string' ? message.split(':')[0] : undefined;
  return code !== undefined && REFUSALS.has(code) ? code : undefined;
};
const refusedField = (fields: readonly Field[], error: unknown) => fields.find(({ name }) =>
  ['connect_field_required', 'connect_field_invalid'].some(code => messageOf(error) === `${code}: ${name}`))?.name;

const KNOWN_ERROR_CODES = new Set<IntegrationErrorCode>([...REFUSALS, 'provider_unknown', 'oauth_client_missing', 'sign_in_unknown'] as IntegrationErrorCode[]);
function errorCodeOf(error: unknown): IntegrationErrorCode {
  const message = messageOf(error);
  const code = typeof message === 'string' ? message.split(':')[0] : undefined;
  return code !== undefined && KNOWN_ERROR_CODES.has(code as IntegrationErrorCode) ? code as IntegrationErrorCode : failureCode(error);
}
const reauthReasonOf = (value: string | null | undefined): ReauthReason | null =>
  value === null || value === undefined ? null : REAUTH_REASONS.has(value as ReauthReason) ? value as ReauthReason : 'reauth_required';

export function errorResponse(error: unknown): Response {
  if (error instanceof ProviderHttpError) {
    const status = ({ rejected: 401, rate_limited: 429, not_found: 404 } as Record<string, number>)[error.code] ?? 502;
    return answer(status, { error: error.code }, error.code === 'rate_limited' && error.retryAfterMs !== null
      ? { 'retry-after': String(Math.ceil(error.retryAfterMs / 1000)) } : {});
  }
  const code = refusalOf(error);
  if (code !== undefined) return answer(400, { error: code });
  throw error;
}

export function integrations<const Entries extends readonly Entry[]>(config: IntegrationsConfig<Entries>): Integrations;
export function integrations(config: IntegrationsConfig): Integrations {
  const { entries, baseUrl, store, keys, keySource, user, returnTo, onRevokeFailed, onEvent, onCall, webhooks, fetch } = config;
  const emit = (event: IntegrationEvent) => { observe(() => onEvent?.(event)); };
  const revokeFailed = (error: unknown, provider: string, { tenantId, ownerId }: Owner, connectionId?: string) => {
    onRevokeFailed(error);
    emit({ type: 'revoke.failed', provider, ...connectionId !== undefined && { connectionId }, tenantId, ownerId, errorCode: errorCodeOf(error) });
  };
  const base = URL.canParse(baseUrl) ? new URL(baseUrl) : null;
  const path = base?.pathname === '/' ? '' : base?.pathname ?? '';
  if (!base || `${base.origin}${path}` !== baseUrl || path.endsWith('/')
    || !(base.protocol === 'https:' || (base.protocol === 'http:' && LOOPBACK.includes(base.hostname)))) throw new TypeError('base_url_invalid');
  const { origin } = base;
  if (!returnTo.startsWith('/') || new URL(returnTo, origin).origin !== origin) throw new TypeError('return_to_invalid');
  if (keySource.writeFormat !== 2) throw new TypeError('key_format_unsupported');
  const secure = base.protocol === 'https:';
  const cookieName = secure ? '__Host-integrations-connect' : 'integrations-connect';
  const cookie = (entry: Entry, state: string) => `${cookieName}=${state}; ${state ? '' : 'Max-Age=0; '}${secure || formPost(entry) ? 'Secure; ' : ''}`
    + `HttpOnly; Path=/; SameSite=${formPost(entry) ? 'None' : 'Lax'}`;
  const redirectUri = (id: string) => `${baseUrl}/callback/${id}`;
  const { oauth = {}, appKeys = {}, secrets = {} } = structuredClone({ oauth: config.oauth, appKeys: config.appKeys, secrets: webhooks?.secrets });
  for (const [id, secret] of Object.entries(secrets)) {
    if (Array.isArray(secret) && (secret.length === 0 || secret.some(item => typeof item !== 'string'))) {
      throw new TypeError(`webhook_secret_invalid: ${id}`);
    }
  }
  const onDelivery = webhooks?.onDelivery;
  const byId = new Map<string, Entry>();
  const pinned = (id: string) => oauth[id]?.values ?? {};
  const fieldsOf = (entry: Entry) => personFields(entry, pinned(entry.id));
  for (const entry of entries) {
    if (byId.has(entry.id)) throw new TypeError(`entry_duplicate: ${entry.id}`);
    if (entry.auth[0].kind === 'oauth2' && !Object.hasOwn(oauth, entry.id)) throw new TypeError(`oauth_client_missing: ${entry.id}`);
    if (!appPlaced(entry)) throw new TypeError(`app_field_unplaced: ${entry.id}`);
    const missing = entry.auth[0].kind === 'oauth2' ? plainFields(entry).find(field => field.default === undefined && !field.optional
      && (Object.hasOwn(pinned(entry.id), field.name) ? plainValue(pinned(entry.id), field.name) === undefined : entry.http.host === '*' || field.app)) : undefined;
    if (missing) throw new TypeError(`oauth_value_missing: ${entry.id} ${missing.name}`);
    if (entry.webhook?.deauthorize && Object.hasOwn(secrets, entry.id) && !store.connections.withAccount) throw new TypeError(`store_account_lookup_missing: ${entry.id}`);
    if ((entry.webhook?.deliveryId || entry.webhook?.deauthorize) && Object.hasOwn(secrets, entry.id) && !keys.get) throw new TypeError(`keys_get_missing: ${entry.id}`);
    byId.set(entry.id, entry);
  }
  const signIns = new Map<string, Entry>();
  const signInOf = (entry: Entry, kind: Auth['kind']): Entry => {
    if (!isImmutable(entry)) return signInWith(entry, kind);
    const key = `${entry.id} ${kind}`;
    const kept = signIns.get(key) ?? deepFreeze(signInWith(entry, kind));
    signIns.set(key, kept);
    return kept;
  };
  const { connections } = store;
  const vault = createVault({ tenantKeys: store.tenantKeys, keys: keySource });
  const withLock = lockFrom(keys);
  const options = (id: string) => ({ ...fetch && { fetch }, ...Object.hasOwn(appKeys, id) && { appKey: appKeys[id] } });
  const observerFor = (ref: ConnectionRef, purpose: ConnectionCall['purpose'], actor: string | null = null) => onCall && ((call: CallEvent) => onCall({ ...call, ...ref, purpose, actor }));
  const signInOptions = (entry: Entry, ref: ConnectionRef) => {
    const onRequest = observerFor(ref, 'sign_in');
    return { ...options(entry.id), ...onRequest && { fetch: reporting(entry, fetch ?? defaultFetch(entry), onRequest) } };
  };
  const clientOf = (id: string) => {
    if (!Object.hasOwn(oauth, id)) throw new TypeError(`oauth_client_missing: ${id}`);
    return (oauth[id] as NonNullable<typeof oauth[string]>).client;
  };
  const sources = credentialCache<{ version: number; token: ReturnType<typeof exchangeSource> }>();
  const configuredEntry = (id: string) => { const entry = byId.get(id); if (entry) return entry; throw new TypeError(`provider_unknown: ${id}`); };
  const signedIn = (request: Request) => user(request).then(session => session && { tenantId: session.tenantId, ownerId: session.ownerId });
  const owned = async (id: string, owner: Owner) => {
    const row = await connections.get(id);
    return row?.tenantId === owner.tenantId && row.ownerId === owner.ownerId ? row : null;
  };

  const landing = (entry: Entry, outcome: 'connected' | 'error', value: string, headers: Record<string, string> = {}, field?: string) => {
    const to = new URL(returnTo, origin);
    to.searchParams.set(outcome, value);
    to.searchParams.delete(outcome === 'connected' ? 'error' : 'connected');
    to.searchParams.set('provider', entry.id);
    if (field === undefined) to.searchParams.delete('field'); else to.searchParams.set('field', field);
    return answer(303, undefined, { location: to.href, ...headers });
  };

  async function flagReauth(row: Pick<Connection, 'id' | 'provider' | 'tenantId' | 'ownerId'>, reason: ReauthReason, expected?: number): Promise<boolean> {
    if (!connections.setStatus) return false;
    const updated = await connections.setStatus(row.id, 'needs_reauth', reason, expected);
    if (updated) emit({ type: 'connection.needs_reauth', provider: row.provider, connectionId: row.id, tenantId: row.tenantId, ownerId: row.ownerId, reason });
    return updated;
  }

  async function tryFlagReauth(row: Pick<Connection, 'id' | 'provider' | 'tenantId' | 'ownerId'>, reason: ReauthReason, expected: number): Promise<void> {
    try { await flagReauth(row, reason, expected); }
    catch (error) { emit({ type: 'connection.status_update_failed', provider: row.provider, connectionId: row.id, tenantId: row.tenantId, ownerId: row.ownerId, errorCode: errorCodeOf(error) }); }
  }

  // The request the key was checked with when it was entered.
  const checkKey = (provider: Entry, key: string, values: Connection['values'], ref: ConnectionRef) =>
    identifyAccount(provider, { fetch: defaultFetch(provider), ...signInOptions(provider, ref), token: key, values });
  const isRefusal = (error: unknown) => error instanceof GrantRevoked || (error instanceof ProviderHttpError && error.code === 'rejected');

  async function save(owner: Owner, entry: Entry, done: Connected, reconnectId?: string, retry = true): Promise<string | { error: 'connection_unknown' | 'account_mismatch' }> {
    const { secret, values, account } = done;
    const kind = entry.auth[0].kind;
    const authorization = { unverified: done.unverified === true };
    if (reconnectId !== undefined) {
      const existing = await owned(reconnectId, owner);
      if (existing?.provider !== entry.id || existing.kind !== kind) return { error: 'connection_unknown' };
      if ((existing.account !== null && (account === null || existing.account.id !== account.id)) || !isDeepStrictEqual(existing.values, values)) {
        return { error: 'account_mismatch' };
      }
      const current = await connections.read(reconnectId);
      if (current?.tenantId !== owner.tenantId) return { error: 'connection_unknown' };
      if (await connections.replace(reconnectId, await vault.seal(owner.tenantId, reconnectId, secret), current.version, authorization)) {
        emit({ type: 'connection.connected', provider: entry.id, connectionId: reconnectId, tenantId: owner.tenantId, ownerId: owner.ownerId, kind, reconnected: true });
        return reconnectId;
      }
      if (!retry) throw new Error('connection_busy');
      return save(owner, entry, done, reconnectId, false);
    }
    const id = randomUUID();
    const kept = await connections.insert({ id, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: entry.id, kind, account, values, ...authorization,
      accountKey: account === null ? null : JSON.stringify([kind, account.id, values]), sealed: await vault.seal(owner.tenantId, id, secret) });
    if (kept.id === id) {
      emit({ type: 'connection.connected', provider: entry.id, connectionId: id, tenantId: owner.tenantId, ownerId: owner.ownerId, kind, reconnected: false });
      return id;
    }
    if (await connections.replace(kept.id, await vault.seal(owner.tenantId, kept.id, secret), kept.version, authorization)) {
      emit({ type: 'connection.connected', provider: entry.id, connectionId: kept.id, tenantId: owner.tenantId, ownerId: owner.ownerId, kind, reconnected: true });
      return kept.id;
    }
    if (!retry) throw new Error('connection_busy');
    return save(owner, entry, done, undefined, false);
  }

  async function start(request: Request, owner: Owner, entry: Entry, formType: boolean): Promise<Response> {
    const raw = await readCappedBody(request, START_BODY_BYTES);
    if (raw === null) return answer(413, { error: 'body_too_large' });
    if (raw.byteLength > 0 && !formType) return answer(415, { error: 'form_required' });
    const reconnectId = new URL(request.url).searchParams.get('reconnect') || undefined;
    const existing = reconnectId === undefined ? null : await owned(reconnectId, owner);
    if (reconnectId !== undefined && (existing?.provider !== entry.id || existing.kind !== 'oauth2')) return landing(entry, 'error', 'connection_unknown');
    const form = [...new URLSearchParams(new TextDecoder().decode(raw))];
    const names = form.map(([name]) => name);
    if (names.some(name => !fieldsOf(entry).some(field => field.name === name))) return landing(entry, 'error', 'value_undeclared');
    const [invalid] = form.find(([name, value], at) => names.indexOf(name) !== at || UNSENDABLE.test(value)) ?? [];
    if (invalid !== undefined) return landing(entry, 'error', 'connect_field_invalid', {}, invalid);
    const state = randomBytes(32).toString('base64url');
    const { clientId } = clientOf(entry.id);
    const existingPlain = existing === null ? {} : Object.fromEntries(
      fieldsOf(entry).flatMap(({ name }) => (typeof existing.values[name] === 'string' ? [[name, existing.values[name]]] : [])),
    );
    let begun: { url: string; codeVerifier?: string; values: Record<string, string> };
    try {
      begun = await startConnect(entry, { clientId, redirectUri: redirectUri(entry.id), state, values: { ...existingPlain, ...Object.fromEntries(form), ...pinned(entry.id) } }) as typeof begun;
    } catch (error) {
      const code = refusalOf(error);
      if (code === undefined) throw error;
      return landing(entry, 'error', code, {}, refusedField(fieldsOf(entry), error));
    }
    if (existing !== null && Object.entries(begun.values).some(([name, value]) => Object.hasOwn(existing.values, name) && existing.values[name] !== value)) {
      return landing(entry, 'error', 'account_mismatch');
    }
    const sealed = await vault.seal(owner.tenantId, `connect:${state}`,
      { provider: entry.id, ownerId: owner.ownerId, codeVerifier: begun.codeVerifier, values: begun.values, ...reconnectId !== undefined && { reconnectId } } satisfies Pending);
    await keys.add(`connect:${state}`, JSON.stringify({ tenantId: owner.tenantId, sealed }), 600);
    return answer(303, undefined, { location: begun.url, 'set-cookie': cookie(entry, state) });
  }

  async function callback(request: Request, entry: Entry): Promise<Response> {
    const params = request.method === 'POST' && formPost(entry)
      ? new URLSearchParams(new TextDecoder().decode(await readCappedBody(request, MAX_BODY_BYTES) ?? new Uint8Array()))
      : new URL(request.url).searchParams;
    const state = params.get('state') ?? '';
    const kept = /^[\w-]{43}$/u.test(state) ? await keys.take(`connect:${state}`) : null;
    let record: Kept | null = null;
    try { record = JSON.parse(kept ?? 'null') as Kept | null; } catch { /* mismatch */ }
    const pending = record?.tenantId === undefined || record.sealed === undefined ? null
      : { ...await vault.open(record.tenantId, `connect:${state}`, record.sealed) as Pending, tenantId: record.tenantId };
    const land = (outcome: 'connected' | 'error', value: string) => landing(entry, outcome, value, { 'set-cookie': cookie(entry, '') });
    if (pending?.provider !== entry.id || !request.headers.get('cookie')?.split(/;\s*/u).includes(`${cookieName}=${state}`)) return land('error', 'state_mismatch');
    const owner = { tenantId: pending.tenantId, ownerId: pending.ownerId };
    const session = await signedIn(request);
    if (session && (session.tenantId !== owner.tenantId || session.ownerId !== owner.ownerId)) return land('error', 'user_mismatch');
    const code = params.get('code');
    if (!code) return land('error', 'denied');
    const client = clientOf(entry.id);
    const failedRevokes: unknown[] = [], ref = { ...owner, connectionId: pending.reconnectId ?? null };
    let done: Connected | { refused: unknown };
    try {
      done = await finishConnect(entry, { client, code, redirectUri: redirectUri(entry.id), codeVerifier: pending.codeVerifier,
        values: pending.values, callback: params, onRevokeFailed: error => { failedRevokes.push(error); }, ...signInOptions(entry, ref) });
    } catch (error) { done = { refused: error }; }
    for (const error of failedRevokes) {
      revokeFailed(error, entry.id, owner);
    }
    if (!('refused' in done)) {
      const saved = await save(owner, entry, done, pending.reconnectId);
      if (typeof saved === 'string') return land('connected', saved);
      const [auth] = entry.auth;
      if (auth.kind === 'oauth2' && !auth.reusesGrant && entry.revoke !== undefined) {
        const failed = await revokeWithBudget(entry, done.values, ref, () => Promise.resolve(done.secret as Grant));
        if (failed) {
          revokeFailed(failed.error, entry.id, owner);
        }
      }
      return land('error', saved.error);
    }
    const refusal = done.refused instanceof ProviderHttpError ? done.refused.code : refusalOf(done.refused);
    if (refusal !== undefined) return land('error', refusal);
    throw done.refused;
  }

  async function deauthorize(entry: Entry, { deauthorize: notice }: Webhook, { headers, rawBody }: WebhookRequest, receivedAt: number, only: Delivery['connection'], deliveryKey?: string): Promise<void> {
    if (notice === undefined) return;
    const body = parseJson(new TextDecoder().decode(rawBody));
    const account = textOf(readPath(body, notice.account));
    if (account === null || !holds(notice.when, { status: 200, headers, body })) return;
    // Cleanup and onDelivery can fail independently; keep the original cutoff across retries.
    const effect = `webhook:deauthorized:${deliveryKey ?? createHash('sha256').update(only ? JSON.stringify([entry.id, only.id]) : entry.id).update(rawBody).digest('base64url')}`;
    if (await keys.get?.(effect)) return;
    const occurred = notice.at && readPath(body, notice.at);
    const at = occurred === undefined ? receivedAt : instantMs(occurred);
    if (at === undefined || at <= 0) throw new TypeError('deauthorization_time_invalid');
    const cutoff = `${effect}:cutoff`, through = Math.min(at, receivedAt);
    const authorizedBy = await keys.add(cutoff, String(through), WEEK_SECONDS) ? through : Number(await keys.get?.(cutoff));
    if (!Number.isFinite(authorizedBy) || authorizedBy <= 0) throw new Error('deauthorization_cutoff_missing');
    // What is signed with one connection's secret says nothing of another's.
    const named = only ? [await connections.get(only.id)].filter(row => row?.account?.id === account) : await connections.withAccount?.(entry.id, account) ?? [];
    for (const row of named) {
      if (!row) continue;
      if (row.kind === 'oauth2' && await connections.remove(row.id, row.tenantId, row.ownerId, { authorizedBy })) {
        emit({ type: 'connection.disconnected', provider: row.provider, connectionId: row.id, tenantId: row.tenantId, ownerId: row.ownerId, actor: null, deauthorized: true });
      }
    }
    await keys.add(effect, '1', WEEK_SECONDS);
  }

  const webhookName = (connectionId: string) => `webhook:${connectionId}`;
  const keptSecret = async ({ id, tenantId }: Pick<Connection, 'id' | 'tenantId'>): Promise<WebhookSecret | undefined> => {
    const sealed = await connections.webhook?.read(id);
    return sealed ? await vault.open(tenantId, webhookName(id), sealed) as WebhookSecret : undefined;
  };
  const validSecret = (secret: unknown): secret is WebhookSecret => [secret].flat().every(each => typeof each === 'string' && each !== '') && [secret].flat().length > 0;

  async function webhookOf(connectionId: string, owner: Owner, { secret }: { secret?: WebhookSecret } = {}): Promise<{ url: string; secret: string } | null> {
    const row = await owned(connectionId, owner);
    if (!row) return null;
    const { webhook: kept } = connections, hook = byId.get(row.provider)?.webhook;
    if (!kept) throw new TypeError('store_webhook_missing');
    if (!hook || !onDelivery) throw new TypeError(`webhook_unknown: ${row.provider}`);
    if ((hook.deliveryId || hook.deauthorize) && !keys.get) throw new TypeError(`keys_get_missing: ${row.provider}`);
    if (secret !== undefined && !validSecret(secret)) throw new TypeError(`webhook_secret_invalid: ${row.provider}`);
    const url = `${baseUrl}/webhooks/${row.provider}/${connectionId}`, seal = (value: WebhookSecret) => vault.seal(row.tenantId, webhookName(connectionId), value);
    const answerWith = (value: WebhookSecret) => ({ url, secret: typeof value === 'string' ? value : value[0] ?? '' });
    if (secret !== undefined) return await kept.write(connectionId, await seal(secret), true) ? answerWith(secret) : null;
    const before = await keptSecret(row);
    if (before !== undefined) return answerWith(before);
    const made = newWebhookSecret(hook);
    if (made === undefined) throw new TypeError(`webhook_secret_required: ${row.provider}`);
    // Of two first calls one is kept, and both answer it.
    if (await kept.write(connectionId, await seal(made), false)) return answerWith(made);
    const winner = await keptSecret(row);
    return winner === undefined ? null : answerWith(winner);
  }

  // The secret of a connection's own address, and whose it is.
  async function addressed(entry: Entry, connectionId: string): Promise<{ secret: WebhookSecret; connection: NonNullable<Delivery['connection']> } | undefined> {
    const row = await connections.get(connectionId);
    if (row?.provider !== entry.id) return undefined;
    const secret = await keptSecret(row);
    return secret === undefined ? undefined : { secret, connection: { id: row.id, tenantId: row.tenantId, ownerId: row.ownerId } };
  }

  async function webhook(request: Request, entry: Entry | undefined, connectionId?: string): Promise<Response> {
    const receivedAt = performance.timeOrigin + performance.now();
    const hook = entry?.webhook;
    const own = entry && hook && connectionId !== undefined ? await addressed(entry, connectionId) : undefined, connection = own?.connection ?? null, about = connection && { connectionId: connection.id, tenantId: connection.tenantId, ownerId: connection.ownerId };
    const secret = connectionId !== undefined ? own?.secret : entry && Object.hasOwn(secrets, entry.id) ? secrets[entry.id] : undefined;
    if (!entry || !hook || secret === undefined || !onDelivery) return answer(404, { error: 'webhook_unknown' });
    const rawBody = await readCappedBody(request, MAX_BODY_BYTES);
    if (rawBody === null) {
      emit({ type: 'webhook.rejected', provider: entry.id, ...about, reason: 'body_too_large' });
      return answer(413, { error: 'body_too_large' });
    }
    const { pathname, search } = new URL(request.url);
    const delivery: WebhookRequest = { method: request.method, url: `${origin}${pathname}${search}`, headers: request.headers, rawBody };
    const challenge = challengeAnswer(hook, delivery, secret);
    if (challenge) { challenge.headers.set('cache-control', 'no-store'); return challenge; }
    if (!verifyWebhook(hook, delivery, secret)) {
      emit({ type: 'webhook.rejected', provider: entry.id, ...about, reason: 'invalid_signature' });
      return answer(401);
    }
    const token = randomUUID();
    const claims: string[] = [];
    const fresh: string[] = [];
    const seen = new Set<string>();
    const ids = eventIds(hook, delivery) ?? [deliveryId(hook, delivery)];
    const events = ids.map(id => {
      const duplicate = id !== null && seen.has(id);
      if (id !== null) seen.add(id);
      return { id, duplicate };
    });
    try {
      await inBatches(events, async event => {
        const { id } = event;
        if (id === null || event.duplicate) return;
        const hash = createHash('sha256').update(JSON.stringify([entry.id, ...connection ? [connection.id] : [], id])).digest('base64url');
        const claim = `webhook:claim:${hash}`;
        if (!await keys.add(claim, token, LEASE_SECONDS)) return;
        claims.push(claim);
        event.duplicate = typeof await keys.get?.(`webhook:done:${hash}`) === 'string';
        if (!event.duplicate) fresh.push(hash);
      });
      if (claims.length !== seen.size) {
        emit({ type: 'webhook.rejected', provider: entry.id, ...about, reason: 'delivery_in_progress' });
        return answer(503, { error: 'delivery_in_progress' });
      }
      const duplicates = events.filter(event => event.duplicate).length;
      if (events.every(event => event.duplicate)) {
        emit({ type: 'webhook.delivered', provider: entry.id, ...about, events: events.length, duplicates });
        return answer(200);
      }
      try {
        await deauthorize(entry, hook, delivery, receivedAt, connection, events.length === 1 ? fresh[0] : undefined);
        await onDelivery({ entry, request: delivery, events, connection });
      } catch (error) {
        emit({ type: 'webhook.failed', provider: entry.id, ...about, errorCode: errorCodeOf(error) });
        throw error;
      }
      await inBatches(fresh, async hash => keys.add(`webhook:done:${hash}`, '', WEEK_SECONDS));
      emit({ type: 'webhook.delivered', provider: entry.id, ...about, events: events.length, duplicates });
      return answer(200);
    } finally {
      await inBatches(claims, claim => release(keys, claim, token));
    }
  }

  async function connect(request: Request, owner: Owner, entry: Entry): Promise<Response> {
    const header = request.headers.get('content-type') ?? '';
    const type = header.includes(',') ? undefined : header.split(';')[0]?.trim().toLowerCase();
    if (entry.auth[0].kind === 'oauth2') return start(request, owner, entry, type === 'application/x-www-form-urlencoded');
    if (type !== 'application/json') return answer(415, { error: 'json_required' });
    const raw = await readCappedBody(request, MAX_BODY_BYTES);
    if (raw === null) return answer(413, { error: 'body_too_large' });
    const body: unknown = await new Response(raw).json().catch(() => null);
    if (!isRecord(body)) return answer(400, { error: 'invalid_json' });
    let done: Connected;
    try {
      done = await finishConnect(entry, { secret: isRecord(body.secret) ? body.secret : {}, values: isRecord(body.values) ? body.values : {},
        ...signInOptions(entry, { ...owner, connectionId: null }) } as Parameters<typeof finishConnect<Entry>>[1]);
    } catch (error) {
      const field = refusedField(entry.fields ?? [], error);
      return field === undefined ? errorResponse(error) : answer(400, { error: refusalOf(error), field });
    }
    const saved = await save(owner, entry, done);
    return answer(201, { connection: typeof saved === 'string' ? saved : '', account: done.account, unverified: done.unverified });
  }

  // The token of an OAuth connection, renewed when it has run out or is the one given as rejected. `flag` marks one whose grant has ended.
  const accessFor = (row: Connection, provider: Entry, flag: (row: Connection, reason: ReauthReason, version: number) => Promise<unknown> = tryFlagReauth) => {
    const { id: connectionId, tenantId: owns, ownerId, values } = row, app = clientOf(provider.id), signIn = signInOptions(provider, { tenantId: owns, ownerId, connectionId });
    return async (rejected?: string, rejectedVersion?: number) => accessGrant({ connectionId, secrets: connections, vault, provider, withLock, rejected,
      refresh: refreshToken => refreshGrant(provider, app, refreshToken, { values, redirectUri: redirectUri(provider.id), ...signIn }),
      onRefreshed: ({ tenantId }) => { emit({ type: 'token.refreshed', provider: provider.id, connectionId, tenantId, ownerId }); },
      onRefreshFailed: async ({ tenantId, version, error, revoked }) => {
        emit({ type: 'token.refresh_failed', provider: provider.id, connectionId, tenantId, ownerId, errorCode: errorCodeOf(error) });
        if (revoked) await flag(row, 'grant_revoked', version);
      } }, rejectedVersion);
  };
  const credentialsOf = (provider: Entry, value: unknown): [first: readonly [string, string], ...(readonly [string, string])[]] => {
    if (!isRecord(value)) throw new SecretUnavailable();
    const [first, ...rest] = secretFields(provider).map(({ name }) => {
      const item = value[name];
      if (typeof item !== 'string' || item.trim() === '') throw new SecretUnavailable();
      return [name, item] as const;
    });
    if (first === undefined) throw new SecretUnavailable();
    return [first, ...rest];
  };

  async function open<const E extends Entry>(entry: E, connectionId: string, owner: Owner, opened?: OpenOptions): Promise<Client<E> | null> {
    const configured = configuredEntry(entry.id);
    const row = await owned(connectionId, owner);
    if (row?.provider !== entry.id) return null;
    const provider: Entry = signInOf(configured, row.kind);
    const minIntervalMs = opened?.minIntervalMs ?? provider.http.minIntervalMs;
    const sharedPace = keys.pace?.bind(keys);
    const pace = sharedPace && minIntervalMs !== undefined && minIntervalMs > 0
      ? (ask: PaceAsk) => sharedPace(`pace:${entry.id}:${connectionId}`, paceMs(minIntervalMs), ask) : undefined;
    const ref = { tenantId: row.tenantId, ownerId: row.ownerId, connectionId };
    const clientOptions = { ...options(entry.id), minIntervalMs, pace, retry: opened?.retry, onCall: observerFor(ref, opened?.purpose ?? 'call', opened?.actor) };
    const { values } = row;
    if (row.kind === 'oauth2') {
      const grant = accessFor(row, provider);
      const token = managedToken(async (rejected, rejectedVersion) => {
        const access = await grant(rejected, rejectedVersion);
        return { ...access, revoked: () => tryFlagReauth(row, 'grant_revoked', access.version) };
      });
      return client(provider, { token, values, clientId: clientOf(entry.id).clientId, ...clientOptions }) as unknown as Client<E>;
    }
    const { value, version } = await readSecret({ connectionId, secrets: connections, vault });
    const credentials = credentialsOf(provider, value), [[, key]] = credentials;
    if (row.kind === 'token') {
      const kept = sources.get(connectionId);
      const token = kept?.version === version ? kept.token : exchangeSource(provider,
        { secret: Object.fromEntries(credentials), values, ...signInOptions(provider, ref) }, () => tryFlagReauth(row, 'rejected', version));
      if (!kept || kept.version < version) sources.set(connectionId, { version, token });
      return client(provider, { token, values, ...clientOptions }) as unknown as Client<E>;
    }
    let flagged = row.status === 'needs_reauth';
    // A 401 may be about one endpoint only, so the sign-in check decides. When it cannot tell, the caller still gets its 401.
    const token = managedToken(async rejected => {
      if (rejected !== undefined && !flagged && await checkKey(provider, key, values, ref).then(() => false, isRefusal)) {
        flagged = true;
        await tryFlagReauth(row, 'rejected', version);
      }
      return { token: key };
    });
    return client(provider, { token, values, ...clientOptions }) as unknown as Client<E>;
  }

  // Everyone's connections, a page at a time.
  async function* pagesAfter(start: string | null, tenantId?: string): AsyncGenerator<readonly Connection[], void, undefined> {
    if (!connections.all) throw new TypeError('store_all_missing');
    for (let after = start; ;) {
      const page = await connections.all(after, PAGE, tenantId), last = page.at(-1);
      if (!last) return;
      yield page;
      after = last.id;
    }
  }
  async function* allConnections(of: { tenantId?: string } | Owner = {}): AsyncGenerator<Connection, void, undefined> {
    const { tenantId } = of;
    if ('tenantId' in of || 'ownerId' in of) requireId(tenantId, 'tenant_invalid');
    if ('ownerId' in of) {
      requireId(of.ownerId, 'owner_invalid');
      yield* await connections.list(of.tenantId, of.ownerId);
      return;
    }
    for await (const page of pagesAfter(null, tenantId)) yield* page.filter(row => tenantId === undefined || row.tenantId === tenantId);
  }

  async function rotateTenantKeys({ onError, maxAgeMs = KEY_MAX_AGE_MS, until = Infinity }: RotateKeysOptions): Promise<RotatedKeys> {
    if (!(maxAgeMs >= 0)) throw new TypeError('max_age_invalid');
    if (Number.isNaN(until)) throw new TypeError('until_invalid');
    const reseal = connections.reseal?.bind(connections);
    if (!reseal) throw new TypeError('store_reseal_missing');
    if (!connections.all) throw new TypeError('store_all_missing');
    if (!store.tenantKeys.list) throw new TypeError('tenant_key_list_unsupported');
    const began = Date.now(), counts: RotatedKeys = { started: 0, resealed: 0, ended: 0, failed: 0, done: false };
    // The tenants that have two keys. One of whose secrets could not be looked at, or changed meanwhile, keeps both until the next run.
    const changing = new Set<string>();
    const failed = (error: unknown, at: { tenantId: string; connectionId?: string }) => { counts.failed++; changing.delete(at.tenantId); onError(error, at); };
    for (const tenantId of await store.tenantKeys.list()) {
      if (Date.now() >= until) return counts;
      try {
        const state = await vault.beginRotation(tenantId, began - maxAgeMs);
        if (state === 'started') counts.started++;
        if (state !== 'current') changing.add(tenantId);
      } catch (error) { failed(error, { tenantId }); }
    }
    const resealOne = async ({ id, tenantId }: Connection) => {
      try {
        for (const [name, sealed] of [[id, (await connections.read(id))?.sealed], [webhookName(id), await connections.webhook?.read(id)]] as const) {
          const anew = sealed && await vault.renewed(tenantId, name, sealed);
          if (!sealed || !anew) continue;
          if (await reseal(id, sealed, anew)) counts.resealed++; else changing.delete(tenantId);
        }
      } catch (error) { failed(error, { tenantId, connectionId: id }); }
    };
    // Tenant by tenant, so that each tenant's keys are unwrapped once.
    for (const tenantId of [...changing]) for await (const page of pagesAfter(null, tenantId)) {
      if (Date.now() >= until) return counts;
      await inBatches(page.filter(row => row.tenantId === tenantId), resealOne);
    }
    for (const tenantId of changing) {
      if (Date.now() >= until) return counts;
      try { if (await vault.endRotation(tenantId, began - KEY_SETTLED_MS)) counts.ended++; } catch (error) { failed(error, { tenantId }); }
    }
    return { ...counts, done: true };
  }

  // False where the customer has signed in anew meanwhile. What keeps it from being written is the run's to report.
  const markEnded: typeof flagReauth = async (...given) => await flagReauth(...given) || !connections.setStatus;

  async function keepOne(row: Connection, idleSince: number): Promise<'renewed' | 'accepted' | 'ended' | 'skipped'> {
    const { id: connectionId, tenantId, ownerId, kind, values } = row, configured = byId.get(row.provider);
    // One that waits for the customer, or whose provider or way to sign in the app no longer offers.
    if (row.status === 'needs_reauth' || !configured?.auth.some(auth => auth.kind === kind)) return 'skipped';
    const provider = signInOf(configured, kind);
    if (kind === 'oauth2') {
      const isFresh = (at: Connection | null) => at === null || Date.parse(at.lastRefreshedAt ?? '') > idleSince;
      if (isFresh(row) || !Object.hasOwn(oauth, row.provider)) return 'skipped';
      const { value, version } = await readSecret({ connectionId, secrets: connections, vault }), { accessToken, refreshToken } = storedGrant(value);
      // With nothing to renew it with, its token is good until the provider says otherwise. And it may have been renewed since the page was read: asked only now, one
      // that is renewed after this has another version than the one read above, and is not renewed again.
      if (refreshToken === null || isFresh(await connections.get(connectionId))) return 'skipped';
      const marked = { ended: false };
      try { await accessFor(row, provider, async (...given) => { marked.ended = await markEnded(...given); })(accessToken, version); } catch (error) { if (error instanceof GrantRevoked) return marked.ended ? 'ended' : 'skipped'; throw error; }
      return 'renewed';
    }
    if (kind === 'key' && provider.identify?.request === undefined) return 'skipped';
    const { value, version } = await readSecret({ connectionId, secrets: connections, vault }), credentials = credentialsOf(provider, value), ref = { tenantId, ownerId, connectionId };
    try {
      await (kind === 'token' ? requestToken(provider, { secret: Object.fromEntries(credentials), values, ...signInOptions(provider, ref) }) : checkKey(provider, credentials[0][1], values, ref));
      return 'accepted';
    } catch (error) {
      if (!isRefusal(error)) throw error;
      return await markEnded(row, 'rejected', version) ? 'ended' : 'skipped';
    }
  }

  async function keepAlive({ onError, idleMs = IDLE_MS, until = Infinity, after = null, concurrency = 4 }: KeepAliveOptions): Promise<KeptAlive> {
    if (!(idleMs >= 0)) throw new TypeError('idle_invalid');
    if (Number.isNaN(until)) throw new TypeError('until_invalid');
    if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new TypeError('concurrency_invalid');
    const kept: KeptAlive = { renewed: 0, accepted: 0, ended: 0, failed: 0, skipped: 0, done: false, next: after };
    for await (const page of pagesAfter(after)) {
      for (let at = 0; at < page.length; at += concurrency) {
        if (Date.now() >= until) return kept;
        const some = page.slice(at, at + concurrency);
        await Promise.all(some.map(async row => {
          try { kept[await keepOne(row, Date.now() - idleMs)]++; } catch (error) { kept.failed++; onError(error, row); }
        }));
        kept.next = some.at(-1)?.id ?? kept.next;
      }
    }
    return { ...kept, done: true, next: null };
  }

  async function disconnect(connectionId: string, owner: Owner, actor: string | null = null): Promise<boolean | 'changed'> {
    const row = await owned(connectionId, owner);
    if (!row) return false;
    const kept = await connections.read(connectionId);
    if (kept?.tenantId !== owner.tenantId) {
      if (await owned(connectionId, owner)) throw new SecretUnavailable();
      return false;
    }
    sources.delete(connectionId);
    const configured = row.kind === 'oauth2' ? byId.get(row.provider) : undefined;
    const offered = configured?.auth.some(auth => auth.kind === 'oauth2') === true;
    const provider: Entry | null = configured && offered && Object.hasOwn(oauth, row.provider) ? signInOf(configured, 'oauth2') : null;
    const failed = row.kind === 'oauth2' && !provider ? { error: new TypeError(!configured ? `provider_unknown: ${row.provider}`
      : offered ? `oauth_client_missing: ${row.provider}` : `sign_in_unknown: ${row.provider} oauth2`) }
      : provider?.revoke === undefined ? null : await revokeWithBudget(provider, row.values, { tenantId: row.tenantId, ownerId: row.ownerId, connectionId }, async () => await vault.open(kept.tenantId, row.id, kept.sealed) as Grant);
    const removed = await connections.remove(connectionId, owner.tenantId, owner.ownerId, { expectedVersion: kept.version });
    if (failed) {
      revokeFailed(failed.error, row.provider, row, connectionId);
    }
    if (removed) emit({ type: 'connection.disconnected', provider: row.provider, connectionId, tenantId: owner.tenantId, ownerId: owner.ownerId, actor, deauthorized: false });
    return !removed && await owned(connectionId, owner) ? 'changed' : removed;
  }

  async function markNeedsReauth(connectionId: string, owner: Owner, reason: ReauthReason = 'reauth_required',
    options?: { expectedVersion?: number }): Promise<boolean> {
    if (!REAUTH_REASONS.has(reason)) throw new TypeError('reauth_reason_invalid');
    if (!connections.setStatus) return false;
    const row = await owned(connectionId, owner);
    if (!row) return false;
    const expected = options?.expectedVersion ?? (await connections.read(connectionId))?.version;
    return expected === undefined ? false : flagReauth(row, reason, expected);
  }

  async function revokeWithBudget(provider: Entry, values: Readonly<Record<string, unknown>>, ref: ConnectionRef, loadGrant: () => Promise<Grant>): Promise<{ error: unknown } | null> {
    const budget = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<{ error: unknown }>(resolve => {
      timer = setTimeout(() => { const error = new ProviderHttpError('unavailable', null); budget.abort(error); resolve({ error }); }, REVOKE_BUDGET_MS);
    });
    const revoke = async () => {
      let grant: Grant;
      try { grant = await loadGrant(); }
      catch (error) { if (error instanceof SecretUnavailable) return { error }; throw error; }
      if (budget.signal.aborted) return null;
      try { await revokeGrant(provider, { ...grant, client: clientOf(provider.id), values, ...signInOptions(provider, ref), signal: budget.signal }); return null; }
      catch (error) { return { error }; }
    };
    try { return await Promise.race([late, revoke()]); } finally { clearTimeout(timer); }
  }

  async function handler(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const segments = pathname.startsWith(`${path}/`) ? pathname.slice(path.length + 1).split('/').map(decoded) : [];
    const [area, id, ...rest] = segments;
    const { method } = request;
    // A connection's own webhook address has its id at the end.
    const route = segments.includes(null) || rest.length > (area === 'webhooks' ? 1 : 0) ? undefined
      : method === 'GET' && id === undefined && (area === 'providers' || area === 'connections') ? area
      : method === 'POST' && area === 'connect' && id !== undefined ? 'connect'
      : (method === 'GET' || method === 'POST') && (area === 'callback' || area === 'webhooks') && id !== undefined ? area
      : method === 'DELETE' && area === 'connections' && id !== undefined ? 'disconnect' : undefined;
    if (route === undefined) return answer(404, { error: 'route_unknown' });
    const entry = byId.get(id ?? '');
    if (route === 'webhooks') return webhook(request, entry, rest[0] ?? undefined);
    if (route === 'callback') return entry?.auth[0].kind === 'oauth2' ? callback(request, entry) : answer(404, { error: 'provider_unknown' });
    if ((route === 'connect' || route === 'disconnect') && request.headers.get('origin') !== origin) return answer(403, { error: 'origin_refused' });
    const owner = await signedIn(request);
    if (!owner) return answer(401, { error: 'unauthenticated' });
    if (route === 'providers') {
      return answer(200, [...byId.values()].map((listed): ListedProvider => ({ id: listed.id, name: listed.name, categories: listed.categories ?? [],
        kind: listed.auth[0].kind, fields: fieldsOf(listed), help: listed.auth[0].help })));
    }
    if (route === 'connect') return entry ? connect(request, owner, entry) : answer(404, { error: 'provider_unknown' });
    if (route === 'disconnect') {
      const removed = await disconnect(id ?? '', owner, owner.ownerId);
      if (removed === 'changed') return answer(409, { error: 'connection_changed' });
      return removed ? answer(204) : answer(404, { error: 'connection_unknown' });
    }
    return answer(200, (await connections.list(owner.tenantId, owner.ownerId)).map(
      ({ id: connection, provider, kind, account, unverified, status = 'active', lastError = null, lastRefreshedAt = null }): ListedConnection =>
        ({ id: connection, provider, kind, account, ...unverified && { unverified }, status, lastError: reauthReasonOf(lastError), lastRefreshedAt })));
  }

  return {
    handler,
    open,
    disconnect: async (id, owner, given) => {
      const removed = await disconnect(id, owner, given?.actor);
      if (removed === 'changed') throw new ConnectionChanged();
      return removed;
    },
    markNeedsReauth,
    allConnections,
    keepAlive,
    webhook: webhookOf,
    pruneKeys: () => (keys.prune ? keys.prune() : Promise.resolve(0)),
    rotateTenantKeys,
    rewrapTenantKey: tenantId => vault.rewrapTenantKey(tenantId),
    rewrapAllTenantKeys: () => vault.rewrapAllTenantKeys(),
  };
}
