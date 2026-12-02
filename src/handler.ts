import { signInWith, type Auth, type Category, type Entry, type Field } from './catalogue.js';
import { client, type Client } from './client.js';
import { finishConnect, startConnect, type Connected } from './connect.js';
import { accessToken, lockFrom, readSecret, type Keys } from './credentials.js';
import { ProviderHttpError, SecretUnavailable } from './errors.js';
import { readCappedBody } from './http-response.js';
import { defaultFetch } from './http.js';
import { refreshGrant, revokeGrant, tokenSource, type Grant, type OAuthClient } from './oauth.js';
import { appPlaced, personFields, plainFields, plainValue } from './rules.js';
import { createVault, type Connection, type ConnectionStore, type KeySource, type Sealed } from './vault.js';
import { challengeAnswer, deliveryId, eventIds, verifyWebhook, type WebhookRequest } from './webhooks.js';

/** The person a request or a job acts for, as the app's own sign-in knows them. */
export type Owner = { tenantId: string; ownerId: string };
/** A verified delivery: the entry, the request with the bytes received, and each event's id (null when it has none) and
 * whether an earlier delivery already brought it. */
export type Delivery = { entry: Entry; request: WebhookRequest; events: readonly { id: string | null; duplicate: boolean }[] };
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
  /** Each entry's webhook secret by entry id (an entry without one has no webhook route), and the app's handler of a
   * verified delivery: its error is thrown on, the delivery's ids freed, so the framework's 500 makes the provider send
   * it again. */
  webhooks?: { secrets: Readonly<Record<string, string>>; onDelivery: (delivery: Delivery) => Promise<void> };
  /** None in production: the engine's own fetch, the address guard included. */
  fetch?: typeof fetch;
};
/** A provider as `GET providers` lists it: the sign-in's kind, the fields a person fills, and an OAuth 2 sign-in's
 * consent line, left out where it declares none. */
export type ListedProvider = { id: string; name: string; categories: readonly Category[]; kind: Auth['kind']; fields: readonly Field[];
  help?: string | undefined };
/** A connection as `GET connections` lists it: never a value or a secret. */
export type ListedConnection = Pick<Connection, 'id' | 'provider' | 'kind' | 'account'>;
/** Function properties, so each can be passed on alone: `export const GET = app.handler`. */
export type Integrations = {
  handler: (request: Request) => Promise<Response>;
  open: <const E extends Entry>(entry: E, connectionId: string, owner: Owner) => Promise<Client<E> | null>;
  disconnect: (connectionId: string, owner: Owner) => Promise<boolean>;
};

const MAX_BODY_BYTES = 1024 * 1024;
/** An OAuth 2 start's form: a host name is at most 253 bytes, and this keeps a connect in flight, sealed, under the keys
 * store's 8 KiB a value, once `UNSENDABLE` is refused. */
const START_BODY_BYTES = 2048;
/** What no host, path segment or choice holds: a control character, six bytes in JSON, and a byte no UTF-8 holds, read as
 * U+FFFD, three. */
const UNSENDABLE = /[\u0000-\u001f\u007f\ufffd]/u;
const LOOPBACK = ['127.0.0.1', 'localhost', '[::1]'];
/** How long a delivery's ids are kept once handled: a provider's retries end well within a week. */
const WEEK_SECONDS = 7 * 24 * 60 * 60;
/** How long a delivery's ids are claimed while `onDelivery` runs: a process that dies inside it frees them after this. */
const LEASE_SECONDS = 5 * 60;
/** How long `disconnect` waits on its revoke: a person waits on the answer and the revoke is best effort. A third of a
 * provider request's own 30 s timeout leaves a slow provider time to answer. */
const REVOKE_BUDGET_MS = 10_000;
/** `send`, each request also ended by `signal`, its own signals (the call's, a `Request`'s) kept. */
const within = (signal: AbortSignal, send: typeof fetch): typeof fetch => (input, init) => send(input, { ...init,
  signal: AbortSignal.any([signal, init?.signal, input instanceof Request ? input.signal : null].filter(each => each instanceof AbortSignal)) });
/** A connect in flight, sealed under its starter's tenant as `connect:<state>`. */
type Pending = { provider: string; ownerId: string; codeVerifier: string | undefined; values: Record<string, string> };
/** What `connect:<state>` holds: the tenant it is sealed under, and the sealed connect. */
type Kept = Partial<{ tenantId: string; sealed: Sealed }>;

const answer = (status: number, body?: unknown, headers: Record<string, string> = {}) => new Response(
  body === undefined ? null : JSON.stringify(body),
  { status, headers: { 'cache-control': 'no-store', ...body !== undefined && { 'content-type': 'application/json' }, ...headers } });
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const decoded = (segment: string) => { try { return decodeURIComponent(segment); } catch { return null; } };
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/u, '');
/** An entry whose provider posts its callback as a form, which a `SameSite=Lax` cookie does not reach. */
const formPost = ({ auth: [auth] }: Entry) => auth.kind === 'oauth2' && auth.authorizeParams?.response_mode === 'form_post';

/** The library's refusals of what a person typed into a connect form or sent as an operation's arguments: only these are a 400. */
const REFUSALS = new Set(['connect_field_required', 'connect_field_invalid', 'value_undeclared', 'base_value_invalid', 'base_host_refused',
  'header_value_invalid', 'param_missing', 'param_invalid', 'param_group_missing']);
/** A `TypeError`'s message as the value it holds, never read through a getter, so reading it never throws. */
const messageOf = (error: unknown): unknown => error instanceof TypeError ? Object.getOwnPropertyDescriptor(error, 'message')?.value : undefined;
/** The code of a `TypeError` whose message begins with one of the refusals, or undefined. */
const refusalOf = (error: unknown) => {
  const message = messageOf(error);
  const code = typeof message === 'string' ? message.split(':')[0] : undefined;
  return code !== undefined && REFUSALS.has(code) ? code : undefined;
};
/** The name of the field, of those given, that a refusal of a field is exactly about: the field's own, never read out of
 * the message. */
const refusedField = (fields: readonly Field[], error: unknown) => fields.find(({ name }) =>
  ['connect_field_required', 'connect_field_invalid'].some(code => messageOf(error) === `${code}: ${name}`))?.name;

/** A library refusal as its status and its code alone, never its detail, a provider body or another error's text: a
 * provider error by its code, a `TypeError` whose message begins with one of the refusals a person's input causes by that
 * code; any other error is thrown, for the app's own error handling (its config's refusals, a store's error, whatever it
 * says). Meant for the catch around one library call. */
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

/** One handler an app mounts at `baseUrl`, with `open` and `disconnect` for its own code. The config is read once. */
export function integrations(config: IntegrationsConfig): Integrations {
  const { entries, baseUrl, store, keys, keySource, user, returnTo, onRevokeFailed, webhooks, fetch } = config;
  const base = URL.canParse(baseUrl) ? new URL(baseUrl) : null;
  const path = base?.pathname === '/' ? '' : base?.pathname ?? '';
  if (!base || `${base.origin}${path}` !== baseUrl || path.endsWith('/')
    || !(base.protocol === 'https:' || (base.protocol === 'http:' && LOOPBACK.includes(base.hostname)))) throw new TypeError('base_url_invalid');
  const { origin } = base;
  if (!returnTo.startsWith('/') || new URL(returnTo, origin).origin !== origin) throw new TypeError('return_to_invalid');
  // Format 2 binds a sealed value to its tenant and key, a connect in flight to its state; older rows are still read.
  if (keySource.writeFormat !== 2) throw new TypeError('key_format_unsupported');
  // The state cookie: `__Host-` behind https, so no sibling host can set one of that name; a form post's crosses sites.
  const secure = base.protocol === 'https:';
  const cookieName = secure ? '__Host-integrations-connect' : 'integrations-connect';
  const cookie = (entry: Entry, state: string) => `${cookieName}=${state}; ${state ? '' : 'Max-Age=0; '}${secure || formPost(entry) ? 'Secure; ' : ''}`
    + `HttpOnly; Path=/; SameSite=${formPost(entry) ? 'None' : 'Lax'}`;
  /** The one redirect URI per entry: the start, the exchange and a refresh that repeats it send this. */
  const redirectUri = (id: string) => `${baseUrl}/callback/${id}`;
  const { oauth = {}, appKeys = {}, secrets = {} } = structuredClone({ oauth: config.oauth, appKeys: config.appKeys, secrets: webhooks?.secrets }); // checked as kept: own values alone
  const onDelivery = webhooks?.onDelivery;
  const byId = new Map<string, Entry>();
  /** The values the app's config pins for an OAuth 2 entry: the person never sends these. */
  const pinned = (id: string) => oauth[id]?.values ?? {};
  /** The fields a person fills, by `personFields`' rule under this config's pins. */
  const fieldsOf = (entry: Entry) => personFields(entry, pinned(entry.id));
  for (const entry of entries) {
    if (byId.has(entry.id)) throw new TypeError(`entry_duplicate: ${entry.id}`);
    if (entry.auth[0].kind === 'oauth2' && !Object.hasOwn(oauth, entry.id)) throw new TypeError(`oauth_client_missing: ${entry.id}`);
    if (!appPlaced(entry)) throw new TypeError(`app_field_unplaced: ${entry.id}`);
    // A required field with no default that the config pins empty (or to spaces alone, which the engine reads as none) could
    // never be filled; nor could a host typed whole or a field only the app sets (`app`), the app's alone, that it leaves unset.
    const missing = entry.auth[0].kind === 'oauth2' ? plainFields(entry).find(field => field.default === undefined && !field.optional
      && (Object.hasOwn(pinned(entry.id), field.name) ? plainValue(pinned(entry.id), field.name) === undefined : entry.http.host === '*' || field.app)) : undefined;
    if (missing) throw new TypeError(`oauth_value_missing: ${entry.id} ${missing.name}`);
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
  /** A token connection's token source by connection id, kept while its secret's version holds, so an app that opens per
   * request asks for one token, not one per open; a reconnect moves the version and gets a new one. */
  const sources = new Map<string, { version: number; token: (rejected?: string) => Promise<string> }>();
  const configuredEntry = (id: string) => { const entry = byId.get(id); if (entry) return entry; throw new TypeError(`provider_unknown: ${id}`); };
  /** The person signed in as their two ids, each read once: nothing else of the app's session, and no later read. */
  const signedIn = (request: Request) => user(request).then(session => session && { tenantId: session.tenantId, ownerId: session.ownerId });
  /** The connection, when it is that owner's. */
  const owned = async (id: string, owner: Owner) => {
    const row = await connections.get(id);
    return row?.tenantId === owner.tenantId && row.ownerId === owner.ownerId ? row : null;
  };

  /** A 303 to `returnTo`, as an absolute URL on the base's origin (never a `//` path), with the outcome, the entry and the
   * field refused; `connected`, `error`, `provider` and `field` in `returnTo`'s own query are the handler's, so a landing
   * carries one outcome, and no field unless it names one. */
  const landing = (entry: Entry, outcome: 'connected' | 'error', value: string, headers: Record<string, string> = {}, field?: string) => {
    const to = new URL(returnTo, origin);
    to.searchParams.set(outcome, value);
    to.searchParams.delete(outcome === 'connected' ? 'error' : 'connected');
    to.searchParams.set('provider', entry.id);
    if (field === undefined) to.searchParams.delete('field'); else to.searchParams.set('field', field);
    return answer(303, undefined, { location: to.href, ...headers });
  };

  /** Keeps a finished sign-in for its owner; a second connect of the same account, kind and values keeps the first id. */
  async function save(owner: Owner, entry: Entry, done: Connected, retry = true): Promise<string> {
    const { secret, values, account } = done;
    const id = crypto.randomUUID();
    const kind = entry.auth[0].kind;
    const kept = await connections.insert({ id, tenantId: owner.tenantId, ownerId: owner.ownerId, provider: entry.id, kind, account, values,
      accountKey: account === null ? null : JSON.stringify([kind, account.id, values]), sealed: await vault.seal(owner.tenantId, id, secret) });
    if (kept.id === id) return id;
    if (await connections.replace(kept.id, await vault.seal(owner.tenantId, kept.id, secret), kept.version)) return kept.id;
    if (!retry) throw new Error('connection_busy');
    return save(owner, entry, done, false);
  }

  /** An OAuth 2 start: the person's values from its form, each a field they fill, given once, with the config's pinned
   * ones; the connect in flight sealed, kept ten minutes under a random state, the state bound to this browser. A refused
   * value lands on `returnTo`, keeping nothing and setting no cookie. A body that is not empty must be the form. */
  async function start(request: Request, owner: Owner, entry: Entry, formType: boolean): Promise<Response> {
    const raw = await readCappedBody(request, START_BODY_BYTES);
    if (raw === null) return answer(413, { error: 'body_too_large' });
    if (raw.byteLength > 0 && !formType) return answer(415, { error: 'form_required' });
    const form = [...new URLSearchParams(new TextDecoder().decode(raw))];
    const names = form.map(([name]) => name);
    if (names.some(name => !fieldsOf(entry).some(field => field.name === name))) return landing(entry, 'error', 'value_undeclared');
    // Each name is a listed field by now: the first given twice or holding what no value may hold is named.
    const [invalid] = form.find(([name, value], at) => names.indexOf(name) !== at || UNSENDABLE.test(value)) ?? [];
    if (invalid !== undefined) return landing(entry, 'error', 'connect_field_invalid', {}, invalid);
    const state = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const { clientId } = clientOf(entry.id);
    let begun: { url: string; codeVerifier?: string; values: Record<string, string> };
    try {
      begun = await startConnect(entry, { clientId, redirectUri: redirectUri(entry.id), state, values: { ...Object.fromEntries(form), ...pinned(entry.id) } }) as typeof begun;
    } catch (error) {
      const code = refusalOf(error);
      if (code === undefined) throw error;
      return landing(entry, 'error', code, {}, refusedField(fieldsOf(entry), error));
    }
    const sealed = await vault.seal(owner.tenantId, `connect:${state}`,
      { provider: entry.id, ownerId: owner.ownerId, codeVerifier: begun.codeVerifier, values: begun.values } satisfies Pending);
    await keys.add(`connect:${state}`, JSON.stringify({ tenantId: owner.tenantId, sealed }), 600);
    return answer(303, undefined, { location: begun.url, 'set-cookie': cookie(entry, state) });
  }

  /** The provider's redirect back. The state is taken first; then the entry, the cookie and the session are checked, and
   * only then is the code exchanged. Every outcome lands on `returnTo` with the cookie cleared. */
  async function callback(request: Request, entry: Entry): Promise<Response> {
    // A form post's parameters are its body's (any other body reads as no state); every other callback's, its query's.
    const params = request.method === 'POST' && formPost(entry)
      ? new URLSearchParams(new TextDecoder().decode(await readCappedBody(request, MAX_BODY_BYTES) ?? new Uint8Array()))
      : new URL(request.url).searchParams;
    const state = params.get('state') ?? '';
    // Taken first, so every outcome spends it; only a state of the shape the start draws (32 bytes, base64url) is looked up.
    const kept = /^[\w-]{43}$/u.test(state) ? await keys.take(`connect:${state}`) : null;
    let record: Kept | null = null;
    try { record = JSON.parse(kept ?? 'null') as Kept | null; } catch { /* not the start's record: a mismatch */ }
    const pending = record?.tenantId === undefined || record.sealed === undefined ? null
      : { ...await vault.open(record.tenantId, `connect:${state}`, record.sealed) as Pending, tenantId: record.tenantId };
    const land = (outcome: 'connected' | 'error', value: string) => landing(entry, outcome, value, { 'set-cookie': cookie(entry, '') });
    if (pending?.provider !== entry.id || !request.headers.get('cookie')?.split(/;\s*/u).includes(`${cookieName}=${state}`)) return land('error', 'state_mismatch');
    const owner = { tenantId: pending.tenantId, ownerId: pending.ownerId };
    const session = await signedIn(request); // none on a form post's cross-site request: the cookie and the state bind it
    if (session && (session.tenantId !== owner.tenantId || session.ownerId !== owner.ownerId)) return land('error', 'user_mismatch');
    const code = params.get('code');
    if (!code) return land('error', 'denied'); // the provider's refusal: its text is never repeated
    const client = clientOf(entry.id);
    const failedRevokes: unknown[] = []; // the app's hook is called after the try: what it throws is its own
    let done: Connected | { refused: unknown };
    try {
      done = await finishConnect(entry, { client, code, redirectUri: redirectUri(entry.id), codeVerifier: pending.codeVerifier,
        values: pending.values, callback: params, onRevokeFailed: error => { failedRevokes.push(error); }, ...options(entry.id) });
    } catch (error) { done = { refused: error }; }
    for (const error of failedRevokes) onRevokeFailed(error);
    if (!('refused' in done)) return land('connected', await save(owner, entry, done));
    // The provider's refusal, or a person's: a value the callback carries comes through their browser.
    const refusal = done.refused instanceof ProviderHttpError ? done.refused.code : refusalOf(done.refused);
    if (refusal !== undefined) return land('error', refusal);
    throw done.refused;
  }

  /** A provider's delivery, verified over the bytes received before any id is read. Each id has two keys, from the hash
   * of the pair (entry, id): its claim, this request's token for the lease, and its done mark, kept a week. A claim held
   * by another request makes this one a 503; holding its claim, an id with a done mark is a duplicate. What is new goes
   * to the app; once it returns each new id is marked done, and only then are the claims freed, on every way out. */
  async function webhook(request: Request, entry: Entry | undefined): Promise<Response> {
    const hook = entry?.webhook;
    const secret = entry && Object.hasOwn(secrets, entry.id) ? secrets[entry.id] : undefined;
    if (!entry || !hook || secret === undefined || !onDelivery) return answer(404, { error: 'webhook_unknown' });
    const rawBody = await readCappedBody(request, MAX_BODY_BYTES);
    if (rawBody === null) return answer(413, { error: 'body_too_large' });
    const { pathname, search } = new URL(request.url);
    const delivery: WebhookRequest = { method: request.method, url: `${origin}${pathname}${search}`, headers: request.headers, rawBody };
    const challenge = challengeAnswer(hook, delivery, secret);
    if (challenge) { challenge.headers.set('cache-control', 'no-store'); return challenge; }
    if (!verifyWebhook(hook, delivery, secret)) return answer(401);
    const token = crypto.randomUUID();
    const claims: string[] = [];
    const fresh: string[] = []; // the done keys of the ids new to the app
    const events: { id: string | null; duplicate: boolean }[] = [];
    try {
      for (const id of eventIds(hook, delivery) ?? [deliveryId(hook, delivery)]) {
        // An event with no id is never a duplicate; an id twice in one delivery is one, its second a duplicate.
        if (id === null || events.some(event => event.id === id)) { events.push({ id, duplicate: id !== null }); continue; }
        const hash = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([entry.id, id])))));
        if (!await keys.add(`webhook:claim:${hash}`, token, LEASE_SECONDS)) return answer(503, { error: 'delivery_in_progress' });
        claims.push(`webhook:claim:${hash}`);
        const done = await keys.take(`webhook:done:${hash}`) !== null; // read under the claim, kept again just below
        if (done) await keys.add(`webhook:done:${hash}`, '', WEEK_SECONDS);
        else fresh.push(`webhook:done:${hash}`);
        events.push({ id, duplicate: done });
      }
      if (events.every(event => event.duplicate)) return answer(200);
      await onDelivery({ entry, request: delivery, events }); // its error is the app's, thrown on: the retry is delivered
      for (const done of fresh) await keys.add(done, '', WEEK_SECONDS);
      return answer(200);
    } finally {
      // Every way out frees this request's claims, its own token only; a failed free is dropped, and its lease ends it.
      await Promise.allSettled(claims.map(async claim => keys.take(claim, token)));
    }
  }

  /** A connect, once the Origin, the person and the entry are known; then its body's type: a key connect takes JSON alone,
   * which no other site's form can send, checked before the body is read; an OAuth 2 start, a form or no body. */
  async function connect(request: Request, owner: Owner, entry: Entry): Promise<Response> {
    // One media type and its parameters: two headers reach here joined by a comma, which neither type ever needs.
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
        ...options(entry.id) } as Parameters<typeof finishConnect<Entry>>[1]);
    } catch (error) {
      const field = refusedField(entry.fields ?? [], error);
      return field === undefined ? errorResponse(error) : answer(400, { error: refusalOf(error), field });
    }
    return answer(201, { connection: await save(owner, entry, done), account: done.account });
  }

  async function open<const E extends Entry>(entry: E, connectionId: string, owner: Owner): Promise<Client<E> | null> {
    const configured = configuredEntry(entry.id);
    const row = await owned(connectionId, owner);
    if (row?.provider !== entry.id) return null;
    const provider: Entry = signInWith(configured, row.kind);
    const stored = { connectionId, secrets: connections, vault };
    const { values } = row;
    if (row.kind === 'oauth2') {
      const app = clientOf(entry.id);
      const token = (rejected?: string) => accessToken({ ...stored, provider, withLock, rejected,
        refresh: refreshToken => refreshGrant(provider, app, refreshToken, { values, redirectUri: redirectUri(entry.id), ...fetch && { fetch } }) });
      return client(provider, { token, values, clientId: app.clientId, ...options(entry.id) }) as unknown as Client<E>;
    }
    if (row.kind === 'token') {
      const { value, version } = await readSecret(stored);
      const kept = sources.get(connectionId);
      const token = kept?.version === version ? kept.token : tokenSource(provider, { secret: value as Record<string, string>, values, ...options(entry.id) });
      if (!kept || kept.version <= version) sources.set(connectionId, { version, token }); // a late older read keeps the newer
      return client(provider, { token, values, ...options(entry.id) }) as unknown as Client<E>;
    }
    // A key, its first secret field by name, read here: the store is read by `open`, not inside an operation's call.
    const key = ((await readSecret(stored)).value as Record<string, unknown>)[provider.fields?.find(each => each.secret)?.name ?? ''];
    if (typeof key !== 'string' || key === '') throw new SecretUnavailable();
    return client(provider, { token: () => Promise.resolve(key), values, ...options(entry.id) }) as unknown as Client<E>;
  }

  async function disconnect(connectionId: string, owner: Owner): Promise<boolean> {
    const row = await owned(connectionId, owner);
    if (!row) return false;
    sources.delete(connectionId);
    const configured = row.kind === 'oauth2' ? byId.get(row.provider) : undefined;
    const offered = configured?.auth.some(auth => auth.kind === 'oauth2') === true;
    const provider: Entry | null = configured && offered && Object.hasOwn(oauth, row.provider) ? signInWith(configured, 'oauth2') : null;
    if (row.kind === 'oauth2' && !provider) {
      // No configured sign-in or client to revoke with: reported outside any try, so what the hook throws is thrown, the row kept.
      onRevokeFailed(new TypeError(!configured ? `provider_unknown: ${row.provider}`
        : offered ? `oauth_client_missing: ${row.provider}` : `sign_in_unknown: ${row.provider} oauth2`));
    }
    if (provider?.revoke !== undefined) {
      // Reported by the app's hook, called outside the try, and never stopping the delete: a grant the vault cannot open
      // and the revoke's own failure. Any other failed read (the store, the keys) is thrown, revoking and removing nothing.
      const failed = await revokeStored(provider, row);
      if (failed) onRevokeFailed(failed.error);
    }
    return connections.remove(connectionId, owner.tenantId, owner.ownerId);
  }

  /** A disconnect's revoke, or what failed: `SecretUnavailable` for a grant the vault cannot open, else the revoke's
   * error, `unavailable` once `REVOKE_BUDGET_MS` passes (its request aborted, its retries' waits not waited). */
  async function revokeStored(provider: Entry, { id, provider: providerId, values }: Connection): Promise<{ error: unknown } | null> {
    let grant: Grant;
    try {
      grant = (await readSecret({ connectionId: id, secrets: connections, vault })).value as Grant;
    } catch (error) {
      if (error instanceof SecretUnavailable) return { error };
      throw error;
    }
    const budget = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ended = new Promise<never>((_, reject) => {
      timer = setTimeout(() => { const late = new ProviderHttpError('unavailable', null); budget.abort(late); reject(late); }, REVOKE_BUDGET_MS);
    });
    try {
      await Promise.race([ended, revokeGrant(provider, { ...grant, client: clientOf(providerId), values, ...options(providerId),
        fetch: within(budget.signal, fetch ?? defaultFetch(provider)) })]);
      return null;
    } catch (error) {
      return { error };
    } finally {
      clearTimeout(timer);
    }
  }

  async function handler(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url); // the path alone: never the request's host
    const segments = pathname.startsWith(`${path}/`) ? pathname.slice(path.length + 1).split('/').map(decoded) : [];
    const [area, id, ...rest] = segments;
    const { method } = request;
    const route = segments.includes(null) || rest.length > 0 ? undefined
      : method === 'GET' && id === undefined && (area === 'providers' || area === 'connections') ? area
      : method === 'POST' && area === 'connect' && id !== undefined ? 'connect'
      : (method === 'GET' || method === 'POST') && (area === 'callback' || area === 'webhooks') && id !== undefined ? area
      : method === 'DELETE' && area === 'connections' && id !== undefined ? 'disconnect' : undefined;
    if (route === undefined) return answer(404, { error: 'route_unknown' });
    const entry = byId.get(id ?? '');
    // From the provider: no Origin and no session, which the callback reads itself.
    if (route === 'webhooks') return webhook(request, entry);
    if (route === 'callback') return entry?.auth[0].kind === 'oauth2' ? callback(request, entry) : answer(404, { error: 'provider_unknown' });
    // A change is acted on only from the app's own page, checked before anything else is read.
    if ((route === 'connect' || route === 'disconnect') && request.headers.get('origin') !== origin) return answer(403, { error: 'origin_refused' });
    const owner = await signedIn(request);
    if (!owner) return answer(401, { error: 'unauthenticated' });
    if (route === 'providers') {
      return answer(200, [...byId.values()].map((listed): ListedProvider => ({ id: listed.id, name: listed.name, categories: listed.categories ?? [],
        kind: listed.auth[0].kind, fields: fieldsOf(listed), help: listed.auth[0].help })));
    }
    if (route === 'connect') return entry ? connect(request, owner, entry) : answer(404, { error: 'provider_unknown' });
    if (route === 'disconnect') return await disconnect(id ?? '', owner) ? answer(204) : answer(404, { error: 'connection_unknown' });
    return answer(200, (await connections.list(owner.tenantId, owner.ownerId)).map(({ id: connection, provider, kind, account }): ListedConnection =>
      ({ id: connection, provider, kind, account })));
  }

  return { handler, open, disconnect };
}
