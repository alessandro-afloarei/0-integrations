import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { afterAll, beforeAll, expect, expectTypeOf, test } from 'vitest';
import { defineProvider, signInWith, type Entry, type Values, type Webhook } from './catalogue.js';
import { attio } from './catalogue/attio.js';
import { breakcold } from './catalogue/breakcold.js';
import { close } from './catalogue/close.js';
import { stripe } from './catalogue/stripe.js';
import { discord } from './catalogue/discord.js';
import { slack } from './catalogue/slack.js';
import { google } from './catalogue/google.js';
import { lexware } from './catalogue/lexware.js';
import { shipstation } from './catalogue/shipstation.js';
import { hubspot } from './catalogue/hubspot.js';
import { linear } from './catalogue/linear.js';
import { mailjet } from './catalogue/mailjet.js';
import { mattermost } from './catalogue/mattermost.js';
import { notion } from './catalogue/notion.js';
import { nylas } from './catalogue/nylas.js';
import { aircall } from './catalogue/aircall.js';
import { front } from './catalogue/front.js';
import { toggl } from './catalogue/toggl.js';
import { gitlab } from './catalogue/gitlab.js';
import { metabase } from './catalogue/metabase.js';
import { trello } from './catalogue/trello.js';
import { zendesk } from './catalogue/zendesk.js';
import { zoom } from './catalogue/zoom.js';
import { client, type Client } from './client.js';
import { finishConnect, startConnect } from './connect.js';
import { ProviderHttpError } from './errors.js';
import { accessToken, lockFrom, type Keys, type WithLock } from './credentials.js';
import { integrations, type Integrations, type Owner } from './handler.js';
import { fakeHubSpot, type HubSpotFakeData } from './hubspot/fake.js';
import { refreshGrant, revokeGrant, tokenSource, type OAuthClient } from './oauth.js';
import { postgresKeys, postgresStore, type Query } from './postgres.js';
import { redisKeys, type Command } from './redis.js';
import { connectKey, connectPath, controlOf, listProviders, readLanding, wordsFor, type ListedProvider } from './screen.js';
import { sync, type Checkpoint } from './sync.js';
import { fakeDelivery, fakeFetch, fakeProvider } from './testing.js';
import { keySource, type SecretStore, type Vault } from './vault.js';
import { challengeAnswer, deliveryId, readCappedBody, verifyWebhook } from './webhooks.js';

// Every code example of README.md and docs/, as written, each in its own function. An import of
// `0-integrations/<subpath>` is the source file that subpath publishes (src/exports.test.ts holds the map). The
// parameters are what an example leaves to the app; a `return` keeps what it only shows. Never called: the types are the test.

async function readmeConnectKey(apiKey: string) {
  const key = signInWith(attio, 'key'); // Attio lists OAuth 2 first; this is its API key
  const { fields } = await startConnect(key); // the form to draw: one secret field, "API key"
  const { secret, account } = await finishConnect(key, { secret: { apiKey }, fetch });
  expectTypeOf(account).toEqualTypeOf<{ id: string; name: string }>();
  return [fields, secret];
}

// README.md › Quickstart, and docs/modules/handler.md › Quickstart (`export` dropped: this is a function body).
async function handlerQuickstart(env: { DATABASE_URL: string; LINEAR_CLIENT_ID: string; LINEAR_CLIENT_SECRET: string },
  session: (request: Request) => Promise<Owner | null>, report: (error: unknown) => void, connectionId: string, owner: Owner, issueId: string) {
  const sql = postgres(env.DATABASE_URL);
  const query: Query = (text, params) => sql.unsafe(text, params);

  const app = integrations({
    entries: [linear],
    baseUrl: 'https://app.example.com/api/integrations', // where the handler is mounted
    store: postgresStore(query), // the tables of 0-integrations/postgres.sql, applied by your migrations
    keys: postgresKeys(query),
    keySource: keySource({ 1: process.env.INTEGRATIONS_KEK_1 }), // 32 bytes as base64: openssl rand -base64 32
    oauth: { linear: { client: { clientId: env.LINEAR_CLIENT_ID, clientSecret: env.LINEAR_CLIENT_SECRET } } },
    user: request => session(request), // your own sign-in: { tenantId, ownerId }, or null
    returnTo: '/settings/integrations',
    onRevokeFailed: error => { report(error); },
  });

  // Next.js, in app/api/integrations/[...all]/route.ts:
  const GET = app.handler, POST = app.handler, DELETE = app.handler;
  // Taken apart from the object too, as a framework's route file does.
  const { open, disconnect } = app;

  // In your own code, for the person signed in:
  const api = await app.open(linear, connectionId, owner); // a typed client, or null when it is not theirs
  const issue = await api?.issues.get({ id: issueId });
  return [GET, POST, DELETE, open, disconnect, issue];
}

// README.md › Call a provider, and the first example of docs/modules/client.md.
async function readmeCall(apiKey: string, pageId: string) {
  const api = client(notion, { token: apiKey });
  const page = await api.pages.markdown({ pageId }); // typed: { markdown: string; truncated: boolean }
  const me = await api.json('/users/me'); // raw: authenticated, classified errors
  expectTypeOf(page).branded.toEqualTypeOf<{ markdown: string; truncated: boolean }>();
  return me;
}

// docs/modules/catalogue.md, and the design's entry (`export` dropped: this is a function body).
function catalogueEntry() {
  const attio = defineProvider({
    id: 'attio', name: 'Attio', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
    auth: [
      { kind: 'oauth2', authorizeUrl: 'https://app.attio.com/authorize', tokenUrl: 'https://app.attio.com/oauth/token',
        authorizeParams: { response_type: 'code' } },
      { kind: 'key' },
    ],
    scopes: { default: [] },
    revoke: { url: 'https://app.attio.com/oauth/revoke', token: ['access'] },
    http: { baseUrl: 'https://api.attio.com/v2', retry: {} },
    identify: { request: { path: '/self' }, id: 'workspace_id', name: 'workspace_name',
      rejectWhen: [{ path: 'active', equals: false, detail: 'token_inactive' }, { status: 400 }] },
  });
  return attio;
}

function clientOAuthToken(oauthClient: OAuthClient, connectionId: string, secrets: SecretStore, vault: Vault, withLock: WithLock) {
  const refresh = (refreshToken: string) => refreshGrant(google, oauthClient, refreshToken, { fetch });
  const gmail = client(google, {
    token: rejected => accessToken({ connectionId, secrets, vault, withLock, provider: google, refresh, rejected }),
  });
  return gmail;
}

// docs/modules/client.md › A walk that resumes, on the own entry's `tasks`.
async function clientWalk(token: string, teamId: string, stored: () => Promise<{ page: string | null; read?: number } | null>,
  save: (records: { id: string; title: string }[], next: { page: string | null; read?: number } | null) => Promise<void>, deadline: number) {
  const tasks = defineProvider({
    id: 'tasks', name: 'Tasks', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.tasks.example/v1' },
    paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
    operations: {
      'issues.list': { path: '/teams/{teamId}/issues', paging: 'cursor', records: 'items',
        params: { teamId: { in: 'path', type: 'string', required: true } },
        result: { items: [{ id: 'string', title: 'string' }], 'next?': 'string' } },
    },
  });

  const api = client(tasks, { token });
  for await (const { records, next } of api.walk('issues.list', { teamId }, { from: await stored() })) {
    await save(records, next); // one write: the page's records and the value that reads on after it
    if (Date.now() > deadline) break;
  }
}

// docs/modules/sync.md › The one rule: the store the examples write through, printed there whole.
type Page = { records: unknown[]; next: Checkpoint | null };

const issuesDb = (query: Query) => ({
  /** One run's view of a connection's row, read as the run starts: the value to read from, and the run's writes. */
  async issues(connectionId: string) {
    const [row] = await query('select issues_next::text as next, revision from linear_syncs where connection_id = $1', [connectionId]);
    if (typeof row?.next !== 'string') throw new Error('sync_row_missing');
    let revision = Number(row.revision);
    /** Runs a write that holds this run's revision as $2. Until it is known to have landed the run holds -1, which no
     * row has: a run whose write failed writes nothing more. */
    const write = async (text: string, params: string[]) => {
      const held = revision;
      revision = -1;
      const written = await query(text, [connectionId, held, ...params]);
      if (written.length === 0) throw new Error('sync_overtaken'); // another run wrote since: this one stops
      revision = held + 1;
    };
    return {
      next: JSON.parse(row.next) as Checkpoint | null,
      save: ({ records, next }: Page) => write(`with moved as (update linear_syncs set issues_next = $3::text::jsonb,
          revision = revision + 1 where connection_id = $1 and revision = $2 returning connection_id),
        kept as (insert into issues (connection_id, id, data)
          select $1, issue->>'id', issue from moved, jsonb_array_elements($4::text::jsonb) issue
          on conflict (connection_id, id) do update set data = excluded.data)
        select connection_id from moved`, [JSON.stringify(next), JSON.stringify(records)]),
      reset: () => write(`update linear_syncs set issues_next = 'null', revision = revision + 1
        where connection_id = $1 and revision = $2 returning connection_id`, []), // the next run reads from the start
    };
  },
});
/** The examples' store, and the connections a cron script reads. */
type IssuesDb = ReturnType<typeof issuesDb> & { connections(entryId: string): Promise<{ id: string; owner: Owner; teamId: string }[]> };
type SyncJob = { connectionId: string; owner: Owner; teamId: string };

// docs/modules/sync.md, its first example, on a connection's client.
async function syncFirst(api: Client<typeof linear>, db: IssuesDb, keys: Keys, connectionId: string, teamId: string) {
  const issues = await db.issues(connectionId); // your row's stored value and revision, read as the run starts
  const run = await sync({
    client: api,                       // from the handler's open(entry, connectionId, owner), or client(entry, …)
    operation: 'issues.list',          // a paged operation of the entry
    args: { teamId },                  // its arguments, the same on every run
    from: issues.next,                 // the value stored last; null on the first run
    lock: lockFrom(keys),              // the keys the handler already uses
    key: `${connectionId}:issues.list`, // your name for this sync
    until: Date.now() + 4 * 60_000,    // no page starts after it
    onPage: issues.save,               // one write, only while your row still holds this run's revision
  });
  return run;
}

// docs/modules/sync.md › Three runners: a cron script.
async function syncCron(app: Integrations, db: IssuesDb, keys: Keys, log: (connectionId: string, error: unknown) => void) {
  const lock = lockFrom(keys);
  for (const row of await db.connections('linear')) {
    try {
      const api = await app.open(linear, row.id, row.owner);
      if (!api) continue;
      for (;;) {
        const issues = await db.issues(row.id); // read as each run starts
        try {
          const run = await sync({ client: api, operation: 'issues.list', args: { teamId: row.teamId }, from: issues.next,
            lock, key: `${row.id}:issues.list`, until: Date.now() + 10 * 60_000, onPage: issues.save });
          if (run === 'busy' || run.done) break; // 'busy': another run has it
        } catch (error) {
          if (!(error instanceof TypeError && error.message === 'from_invalid')) throw error;
          await issues.reset(); // the next night reads from the start; sync_overtaken if another run has moved on
          break;
        }
      }
    } catch (error) {
      log(row.id, error); // a rate limit, an outage, a needless reset: this connection waits for the next night
    }
  }
}

// docs/modules/sync.md › Three runners: a queue worker.
function syncWorker(app: Integrations, db: IssuesDb, keys: Keys, queue: { process(name: string, handle: (job: { data: SyncJob }) => Promise<void>): void;
  add(name: string, data: SyncJob, options?: { delay: number }): Promise<unknown> }) {
  const lock = lockFrom(keys);
  queue.process('sync', async job => {
    const { connectionId, owner, teamId } = job.data;
    const api = await app.open(linear, connectionId, owner);
    if (!api) return;
    const issues = await db.issues(connectionId); // read as the run starts
    try {
      const run = await sync({ client: api, operation: 'issues.list', args: { teamId }, from: issues.next, lock,
        key: `${connectionId}:issues.list`, until: Date.now() + 4 * 60_000, onPage: issues.save });
      if (run === 'busy') await queue.add('sync', job.data, { delay: 60_000 }); // another run has it: look again later
      else if (!run.done) await queue.add('sync', job.data); // a new job reads on
    } catch (error) {
      if (error instanceof TypeError && error.message === 'from_invalid') await issues.reset(); // the next run reads from the start
      else if (error instanceof ProviderHttpError && error.retryAfterMs !== null) await queue.add('sync', job.data, { delay: error.retryAfterMs });
      else throw error; // the queue's own retries, a needless reset's included
    }
  });
}

// docs/modules/sync.md › Three runners: a serverless function with a time limit.
function syncServerless(app: Integrations, db: IssuesDb, keys: Keys, secret: string, ownerOf: (connectionId: string) => Promise<Owner>,
  callSelf: (job: { connectionId: string; teamId: string }, delayMs?: number) => Promise<void>) {
  const lock = lockFrom(keys);
  async function POST(request: Request) {
    const started = Date.now();
    if (request.headers.get('authorization') !== `Bearer ${secret}`) return new Response(null, { status: 401 });
    const { connectionId, teamId } = await request.json() as { connectionId: string; teamId: string };
    const api = await app.open(linear, connectionId, await ownerOf(connectionId));
    if (!api) return new Response(null, { status: 404 });
    const issues = await db.issues(connectionId); // read as the run starts
    try {
      const run = await sync({ client: api, operation: 'issues.list', args: { teamId }, from: issues.next, lock,
        key: `${connectionId}:issues.list`, until: started + 300_000 - 240_000, // a 300 s limit
        onPage: issues.save });
      if (run !== 'busy' && !run.done) await callSelf({ connectionId, teamId }); // 'busy': the run holding it goes on
    } catch (error) {
      if (error instanceof TypeError && error.message === 'from_invalid') await issues.reset(); // the next run reads from the start
      else if (error instanceof ProviderHttpError && error.retryAfterMs !== null) await callSelf({ connectionId, teamId }, error.retryAfterMs);
      else throw error;
    }
    return new Response(null, { status: 204 });
  }
  return POST;
}

async function clientOwnEntry(token: string, teamId: string, skipped: (string | null)[], titles: string[]) {
  const tasks = defineProvider({
    id: 'tasks', name: 'Tasks', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.tasks.example/v1' },
    paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
    operations: {
      'issues.list': { path: '/teams/{teamId}/issues', paging: 'cursor', records: 'items',
        params: { teamId: { in: 'path', type: 'string', required: true } },
        result: { items: [{ id: 'string', title: 'string' }], 'next?': 'string' } },
    },
  });

  for await (const issue of client(tasks, { token }).issues.list({ teamId }, { onSkipped: ids => { skipped.push(...ids); } })) {
    titles.push(issue.title);
  }
}

async function connectKeyForm(apiToken: string, apiId: string) {
  const { fields } = await startConnect(aircall); // API ID, and API token (secret)
  const { secret, values, account } = await finishConnect(aircall, { secret: { apiToken }, values: { apiId }, fetch });
  // secret: { apiToken } to seal; values: { apiId } to keep; account: { id: apiId, name: the company's name }
  return [fields, secret, values, account];
}

// docs/modules/connect.md › An entry with two sign-ins.
async function connectTwoSignIns(oauthClient: OAuthClient, redirectUri: string, state: string, code: string,
  report: (error: unknown) => void, teamId: string, apiKey: string, kept: { kind: 'oauth2' | 'key'; token: string }) {
  // Send the browser to `url`; keep `state` and `codeVerifier` on the server.
  const { url, codeVerifier } = await startConnect(linear, { clientId: oauthClient.clientId, redirectUri, state });

  // In the callback, once the state matches:
  const { secret, account } = await finishConnect(linear, { client: oauthClient, code, redirectUri, codeVerifier,
    onRevokeFailed: report });
  // secret: the grant to seal, with `kind: 'oauth2'` kept beside it; account: the Linear user

  const api = client(linear, { token: secret.accessToken });
  const titles: string[] = [];
  for await (const issue of api.issues.list({ teamId, first: 50 })) titles.push(issue.title); // every page, 50 at a time

  // A person's own key instead: a form, then one call.
  const key = signInWith(linear, 'key');
  const own = await finishConnect(key, { secret: { apiKey } }); // own.secret: { apiKey }, with `kind: 'key'` kept beside it

  // Every later call narrows again with the kind kept (`'oauth2' | 'key'`): a union of the two narrowings.
  const later = client(signInWith(linear, kept.kind), { token: kept.token });
  expectTypeOf(later.issues.get).toBeFunction();
  expectTypeOf(own.secret).toEqualTypeOf<Readonly<Record<'apiKey', string>>>();
  return [url, account, titles, later];
}

// docs/modules/connect.md › OAuth 2 on the person's own server.
async function connectOwnServer(clients: Map<string, OAuthClient>, pending: Map<string, { codeVerifier: string | undefined; values: { host: string } }>,
  host: string, redirectUri: string, state: string, code: string, refreshToken: string, report: (error: unknown) => void) {
  // The app's client for the server the person typed: one per server, never another's.
  const registered = clients.get(host);
  if (registered === undefined) throw new Error('not_registered_on_this_server');
  const start = await startConnect(mattermost, { clientId: registered.clientId, redirectUri, state, values: { host } });
  pending.set(state, { codeVerifier: start.codeVerifier, values: start.values }); // on the server; send the browser to `start.url`

  // In the callback: what was kept, found by `state`, and that server's client.
  const kept = pending.get(state);
  const own = kept && clients.get(kept.values.host);
  if (kept === undefined || own === undefined) throw new Error('unknown_state');
  const { secret, values } = await finishConnect(mattermost, { client: own, code, redirectUri, codeVerifier: kept.codeVerifier,
    values: kept.values, onRevokeFailed: report });
  // secret: the grant to seal; values: { host } to keep with it

  const api = client(mattermost, { token: secret.accessToken, values });
  const renewed = await refreshGrant(mattermost, own, refreshToken, { values }); // through the address guard

  // When the person disconnects, with the same values:
  await revokeGrant(mattermost, { ...secret, client: own, values });
  expectTypeOf(values.host).toEqualTypeOf<string>();
  return [api, renewed];
}

// docs/modules/connect.md: "To ask for other scopes, derive an entry".
function connectOtherScopes() {
  return defineProvider({ ...google, scopes: { default: ['https://www.googleapis.com/auth/gmail.readonly'] } });
}

async function hubspotFakeConnect(portalData: Omit<HubSpotFakeData, 'client' | 'redirectUri'>, client: OAuthClient,
  state: string, onRevokeFailed: (error: unknown) => void) {
  const redirectUri = 'https://app.test/api/integrations/hubspot/callback';
  const http = fakeFetch(fakeHubSpot({ ...portalData, client, redirectUri }));
  const { url, codeVerifier } = await startConnect(hubspot, { clientId: client.clientId, redirectUri, state });
  const consent = await http.fetch(url, { redirect: 'manual' });
  const back = new URL(consent.headers.get('location') ?? '');
  if (back.searchParams.get('state') !== state) throw new Error('state_mismatch');
  const code = back.searchParams.get('code');
  if (!code) throw new Error('missing_code');
  const connected = await finishConnect(hubspot, {
    client, code, redirectUri, codeVerifier, fetch: http.fetch, onRevokeFailed,
  });
  return connected;
}

// docs/modules/client.md › The address guard.
async function clientGuarded(accessToken: string, host: string) {
  const api = client(gitlab, { token: accessToken, values: { host } }); // `host` as the person typed it
  const user = await api.json('/user');
  return user;
}

// docs/modules/connect.md › A token provider's connect.
async function connectToken(password: string, host: string, username: string) {
  // Once, at sign-in:
  const { secret, values, account } = await finishConnect(metabase, { secret: { password }, values: { host, username } });
  // secret: { password } to seal; values: { host, username } to keep; account: { id: username, name: username }

  // Outside any request handler, once per connection:
  const api = client(metabase, { token: tokenSource(metabase, { secret, values }), values });

  async function handler() {
    return api.json('/user/current');
  }
  return [handler, account];
}

// docs/modules/oauth.md: a wrapper generic over the entry, as one over `startConnect`.
function oauthWrapper(client: OAuthClient, refreshToken: string, clientId: string, state: string) {
  const redirectUri = 'https://app.test/cb';
  const renew = (entry: Entry, values: Values) => refreshGrant(entry, client, refreshToken, { values, redirectUri });
  const start = (entry: Entry, values: Values) => startConnect(entry, { clientId, redirectUri, state, values });
  return [renew, start];
}

// docs/modules/oauth.md › A `token` entry.
function oauthTokenSource(secret: { clientSecret: string }, values: { accountId: string; clientId: string }) {
  // One source per connection, built outside any request handler and kept for the process's life.
  const api = client(zoom, { token: tokenSource(zoom, { secret, values }), values });

  async function handler() {
    return api.json('/users/me'); // every request reuses the kept token
  }
  return handler;
}

// docs/design/entries-and-engine.md › The engine (its operation line is a comment there).
async function designClient() {
  const api = client(signInWith(attio, 'key'), { token: process.env.ATTIO_KEY });
  const self = await api.json('/self');                          // raw, authenticated, retried
  return self;
}

// docs/modules/webhooks.md › Declaring a webhook.
function webhooksDeclared() {
  // `hmac` with a timestamp header, its age unchecked, deduped on the signed body's id (Breakcold)
  const timestamped: Webhook = { kind: 'hmac', header: 'x-webhook-signature', signed: '{timestamp}.{body}', prefix: 'sha256=',
    timestamp: { header: 'x-webhook-timestamp', unchecked: true }, deliveryId: { body: ['eventId'] } };
  // `hmac` with `part`: `t=…,v1=…` pieces in one header (Stripe)
  const pieces: Webhook = { kind: 'hmac', header: 'stripe-signature', signed: '{timestamp}.{body}', part: 'v1',
    timestamp: { part: 't' }, deliveryId: { body: ['id'] } };
  // `ed25519`: the secret is the provider's public key (Discord)
  const signedWithKey: Webhook = { kind: 'ed25519', header: 'x-signature-ed25519', signed: '{timestamp}{body}',
    timestamp: { header: 'x-signature-timestamp' } };
  // `publicKey`: the secret is the provider's RSA public key, SPKI as PEM (Lexware Office)
  const signedWithRsa: Webhook = { kind: 'publicKey', header: 'x-lxo-signature', algorithm: 'rsa-sha512' };
  // `publicKey` with `keyId`: the secret is the key set the app fetched (ShipStation)
  const keySet: Webhook = { kind: 'publicKey', header: 'x-shipengine-rsa-sha256-signature', algorithm: 'rsa-sha256',
    signed: '{timestamp}.{body}', timestamp: { header: 'x-shipengine-timestamp', unit: 'iso8601' },
    keyId: 'x-shipengine-rsa-sha256-key-id', deliveryId: { body: ['data.event_id'] } };
  // `token`: the header is the secret itself (Google Calendar push)
  const sharedToken: Webhook = { kind: 'token', header: 'x-goog-channel-token' };
  // `hmac` over an ISO 8601 timestamp header and the body, base64 (Zendesk)
  const instant: Webhook = { kind: 'hmac', header: 'x-zendesk-webhook-signature', signed: '{timestamp}{body}', encoding: 'base64',
    timestamp: { header: 'x-zendesk-webhook-signature-timestamp', unit: 'iso8601' } };
  // `hmac` keyed with the secret's hex decoding, over the timestamp header's text and the body, its age unchecked (Close)
  const decoded: Webhook = { kind: 'hmac', header: 'close-sig-hash', signed: '{timestamp}{body}', secret: 'hex',
    timestamp: { header: 'close-sig-timestamp', unchecked: true } };
  // `basic`: `authorization` holds HTTP Basic of the secret, `user:password` (Mailjet)
  const credentials: Webhook = { kind: 'basic' };
  // `standard`: Standard Webhooks fixes the headers and what is signed (GitLab)
  const standard: Webhook = { kind: 'standard', deliveryId: { header: 'webhook-id' } };
  // A `challenge` beside any kind: echo the body's `challenge` when its `type` is `url_verification` (Slack)
  const challenged: Webhook = { kind: 'hmac', header: 'x-slack-signature', signed: 'v0:{timestamp}:{body}', prefix: 'v0=',
    timestamp: { header: 'x-slack-request-timestamp' },
    challenge: { when: { path: 'type', equals: 'url_verification' }, echo: 'challenge' } };
  // A `challenge` read from a GET's query and answered as text, unsigned: the secret comes after it (Nylas)
  const queried: Webhook = { kind: 'hmac', header: 'x-nylas-signature',
    challenge: { echo: { query: 'challenge' }, text: true, unsigned: true } };
  // A `challenge` read from a request header and answered as text, after the request verifies (Front)
  const headed: Webhook = { kind: 'hmac', header: 'x-front-signature', signed: '{timestamp}:{body}', encoding: 'base64',
    timestamp: { header: 'x-front-request-timestamp', unit: 'epochMs' }, deliveryId: { body: ['payload.id'] },
    challenge: { when: { path: 'type', equals: 'sync' }, echo: { header: 'x-front-challenge' }, text: true } };
  // `hmac` of the body alone, its time read from the signed body and checked within a minute (Toggl Track)
  const bodyTime: Webhook = { kind: 'hmac', header: 'x-webhook-signature-256', prefix: 'sha256=',
    timestamp: { path: 'timestamp', unit: 'iso8601', toleranceSeconds: 60 } };
  return [timestamped, pieces, signedWithKey, signedWithRsa, keySet, sharedToken, instant, decoded, credentials, standard, challenged, queried, headed, bodyTime];
}

// docs/modules/webhooks.md › Receiving a delivery (its last line, a comment there, is the three calls below).
async function webhooksReceive(webhook: Webhook, request: Request, secret: string,
  handle: (id: string | null, rawBody: Buffer) => Promise<Response>): Promise<Response> {
  const rawBody = await readCappedBody(request, 1024 * 1024);
  if (rawBody === null) return new Response(null, { status: 413 });
  const delivery = { method: request.method, url: request.url, headers: request.headers, rawBody };
  const answer = challengeAnswer(webhook, delivery, secret); // a handshake, verified unless the entry marks it unsigned
  if (answer !== null) return answer;
  if (!verifyWebhook(webhook, delivery, secret)) return new Response(null, { status: 401 }); // Discord requires a 401
  return handle(deliveryId(webhook, delivery), rawBody); // the app dedupes on the id, when the entry declares one
}
function webhooksReceiveCalls(request: Request, signingSecret: string, publicKey: string, webhookSecret: string,
  handle: (id: string | null, rawBody: Buffer) => Promise<Response>) {
  return [webhooksReceive(slack.webhook, request, signingSecret, handle), webhooksReceive(discord.webhook, request, publicKey, handle),
    webhooksReceive(nylas.webhook, request, webhookSecret, handle)];
}

// docs/modules/webhooks.md › Receiving a delivery, its test.
async function webhooksFakeDelivery(handle: (id: string | null, rawBody: Buffer) => Promise<Response>) {
  const { secret, request } = fakeDelivery(slack.webhook, { url: 'https://app.example.test/webhooks/slack', body: { type: 'event_callback' } });
  const response = await webhooksReceive(slack.webhook, request, secret, handle); // verified, so handled
  return response;
}

// docs/modules/testing.md › A fake derived from an entry (its four examples).
async function testingDerivedFake() {
  // An app's test, for an entry with no module:
  const key = signInWith(trello, 'key'); // Trello lists OAuth 2 first; this is its API key and token
  const { fetch } = fakeFetch(fakeProvider(key, { key: 'kit-token', values: { apiKey: 'kit-key' } }));
  const { account } = await finishConnect(key, { secret: { apiToken: 'kit-token' }, values: { apiKey: 'kit-key' }, fetch });
  return account;
}
async function testingDerivedOperation() {
  // An operation the app answers:
  const { fetch } = fakeFetch(fakeProvider(notion, { key: 'kit-token', operations: {
    'pages.markdown': call => ({ markdown: `# Page ${call.path.pageId ?? ''}`, truncated: false }) } }));
  const page = await client(notion, { token: 'kit-token', fetch }).pages.markdown({ pageId: 'p1' });
  return page;
}
async function testingDerivedToken() {
  // A token entry: `key` is its secret field's value, and its calls carry `kit-token`.
  const values = { accountId: 'kit-account', clientId: 'kit-client' };
  const { fetch } = fakeFetch(fakeProvider(zoom, { key: 'kit-secret', values }));
  const { account } = await finishConnect(zoom, { secret: { clientSecret: 'kit-secret' }, values, fetch });
  return account;
}
async function testingDerivedOAuth() {
  // An OAuth 2 entry: the kit's client, and the code its authorize URL sends back, connect; the grant holds `key`.
  const redirectUri = 'https://app.example.test/callback';
  const start = await startConnect(linear, { clientId: 'kit-client', redirectUri, state: 'kit-state' });
  const { fetch } = fakeFetch(fakeProvider(linear, { key: 'kit-token' }));
  const code = new URL((await fetch(start.url)).headers.get('location') ?? '').searchParams.get('code') ?? '';
  const { account } = await finishConnect(linear, { client: { clientId: 'kit-client', clientSecret: 'kit-secret' },
    code, redirectUri, codeVerifier: start.codeVerifier, fetch, onRevokeFailed: () => undefined });
  return account;
}

// docs/modules/screen.md › A screen with no framework: `location` and `history` are the browser's.
async function screenNoFramework(location: { href: string }, history: { replaceState(data: null, unused: string, url: string): void }) {
  const base = '/api/integrations';
  const text = (value = '') => value.replace(/[&<>"']/gu, char => `&#${String(char.codePointAt(0))};`);
  const formOf = (provider: ListedProvider) => `<form method="post" action="${text(connectPath(base, provider))}">${provider.fields.map(field => {
    const control = controlOf(field);
    const input = control.type === 'select'
      ? `<select name="${text(control.name)}">${control.options.map(option => `<option${option === control.selected ? ' selected' : ''}>${text(option)}</option>`).join('')}</select>`
      : `<input name="${text(control.name)}" type="${control.type}" placeholder="${text(control.placeholder)}"${control.required ? ' required' : ''}>`;
    return `<label>${text(field.title)} ${input}</label><p>${text(field.help)}</p>`;
  }).join('')}<p>${text(provider.help)}</p><button>Connect ${text(provider.name)}</button></form>`;

  const providers = await listProviders(base);
  const forms = 'error' in providers ? wordsFor(providers.error) : providers.map(formOf).join('');
  // A key or token form is sent by script, as JSON; an OAuth 2 form is left to the browser.
  const sent = async (provider: ListedProvider, data: Record<string, string>) => {
    const done = await connectKey(base, provider, data);
    return wordsFor('error' in done ? done.error : 'connected', { provider: provider.name, kind: provider.kind });
  };
  const landed = readLanding(location.href);
  if (landed) history.replaceState(null, '', landed.url);
  // A landing is always an OAuth 2 sign-in's; its provider is the entry's id, its name the list's.
  const named = 'error' in providers ? undefined : providers.find(({ id }) => id === landed?.provider)?.name;
  const shown = landed && wordsFor(landed.error ?? 'connected', { provider: named, kind: 'oauth2' });
  return [forms, sent, shown];
}
// docs/modules/screen.md › Words.
function screenWords() {
  const words = { denied: 'Verbindung bei {provider} abgebrochen.', unknown: 'Etwas ist schiefgelaufen.' };
  const line = wordsFor('denied', { provider: 'Linear', words }); // "Verbindung bei Linear abgebrochen."
  return line;
}

test('every docs example compiles', () => {
  expect([readmeConnectKey, handlerQuickstart, readmeCall, catalogueEntry, clientOAuthToken, clientOwnEntry, clientWalk, issuesDb, syncFirst, syncCron, syncWorker, syncServerless, connectKeyForm,
    connectTwoSignIns, connectOwnServer, connectOtherScopes, hubspotFakeConnect, designClient, clientGuarded, postgresClients, redisClients, oauthTokenSource, oauthWrapper, connectToken, webhooksReceive,
    webhooksReceiveCalls, webhooksDeclared, webhooksFakeDelivery, testingDerivedFake, testingDerivedOperation,
    testingDerivedToken, testingDerivedOAuth, screenNoFramework, screenWords].every(example => typeof example === 'function')).toBe(true);
});

test("webhooks.md's declarations are the entries' own (Discord's without its challenge)", () => {
  // `toEqual` reads a property set to undefined as missing.
  expect(webhooksDeclared()).toEqual([breakcold.webhook, stripe.webhook, { ...discord.webhook, challenge: undefined }, lexware.webhook,
    shipstation.webhook, google.webhook, zendesk.webhook, close.webhook, mailjet.webhook, gitlab.webhook, slack.webhook, nylas.webhook,
    front.webhook, toggl.webhook]);
});

// docs/modules/postgres.md › Your client, as one function. `pool` is a `pg` Pool or Client: pg is not installed here, so
// it is typed by hand after pg's declared `query(text, values)`, whose values are an array and whose result has `rows`.
function postgresClients(pool: { query(text: string, values: unknown[]): Promise<{ rows: Record<string, unknown>[] }> }, sql: postgres.Sql) {
  const viaPg: Query = (text, params) => pool.query(text, params).then(result => result.rows);
  const viaPostgres: Query = (text, params) => sql.unsafe(text, params);
  const query = viaPg;
  const store = postgresStore(query);
  const keys = postgresKeys(query);
  return [viaPostgres, store, keys];
}

// docs/modules/redis.md › Your client, as one function. Neither client is installed here: `redis` is typed by hand after
// ioredis's `call(...args: [command: string, ...args: (string | Buffer | number)[]])`, `client` after node-redis's
// `sendCommand(args)`, whose args are an array of strings or buffers; each answers a promise of the reply.
function redisClients(redis: { call(...args: [command: string, ...args: (string | Buffer | number)[]]): Promise<unknown> },
  client: { sendCommand(args: readonly (string | Buffer)[]): Promise<unknown> }, query: Query) {
  const viaIoredis: Command = args => redis.call(...args);
  const viaRedis: Command = args => client.sendCommand(args);
  const command = viaIoredis;
  const store = postgresStore(query);
  const keys = redisKeys(command);
  return [viaRedis, store, keys];
}

// docs/modules/handler.md › The Node bridge: printed from the reference app, which `pnpm e2e` type-checks and runs.
test("handler.md's Node bridge is the reference app's own, line for line", () => {
  const page = readFileSync(new URL('../docs/modules/handler.md', import.meta.url), 'utf8');
  const printed = /## The Node bridge[\s\S]*?```ts\n([\s\S]*?)```/u.exec(page)?.[1] ?? '';
  const app = readFileSync(new URL('../examples/reference-app/app.ts', import.meta.url), 'utf8').split('\n');
  const lines = printed.split('\n').filter(line => line.trim() !== '');
  expect([lines.length > 20, lines.filter(line => !app.includes(line))]).toEqual([true, []]);
});

test("screen.md's words example says what its comment says", () => {
  expect(screenWords()).toBe('Verbindung bei Linear abgebrochen.');
});

test("postgres.md prints the shipped postgres.sql whole", () => {
  const page = readFileSync(new URL('../docs/modules/postgres.md', import.meta.url), 'utf8');
  const printed = /## The tables[\s\S]*?```sql\n([\s\S]*?)```/u.exec(page)?.[1];
  expect(printed).toBe(readFileSync(new URL('postgres.sql', import.meta.url), 'utf8'));
});

test("testing.md's derived-fake examples run", async () => {
  await expect(testingDerivedFake()).resolves.toEqual({ id: 'kit-account', name: 'kit-name' });
  await expect(testingDerivedOperation()).resolves.toEqual({ markdown: '# Page p1', truncated: false });
  await expect(testingDerivedToken()).resolves.toEqual({ id: 'kit-account', name: 'kit-account' });
  await expect(testingDerivedOAuth()).resolves.toEqual({ id: 'kit-account', name: 'kit-name' });
});

// docs/modules/sync.md › The one rule: its tables and its store, as printed, on PGlite, Postgres in this process. One
// connection, so a race here is an order two runs' statements arrive in, each statement whole; the revision is what
// tells an overtaken run, where a comparison of the stored value would find it again.
const syncPage = readFileSync(new URL('../docs/modules/sync.md', import.meta.url), 'utf8');
const oneRule = /## The one rule([\s\S]*?)\n## /u.exec(syncPage)?.[1] ?? '';
type PGlite = { exec(sql: string): Promise<unknown>; query(text: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[] }>; close(): Promise<void> };
const PGLITE = '@electric-sql/pglite';
let syncDb: PGlite;
let db: ReturnType<typeof issuesDb>;
beforeAll(async () => {
  const { PGlite } = await import(/* @vite-ignore */ PGLITE) as { PGlite: new () => PGlite };
  syncDb = new PGlite();
  await syncDb.exec(/```sql\n([\s\S]*?)```/u.exec(oneRule)?.[1] ?? '');
  db = issuesDb(async (text, params) => (await syncDb.query(text, params)).rows);
});
afterAll(() => syncDb.close());

/** A connection's row as made with the connection, and what it holds now: its value, its revision and its records. */
const made = async () => {
  const id = crypto.randomUUID();
  await syncDb.query('insert into linear_syncs (connection_id) values ($1)', [id]);
  return id;
};
const held = async (id: string) => ({
  ...(await syncDb.query('select issues_next as next, revision from linear_syncs where connection_id = $1', [id])).rows[0],
  issues: (await syncDb.query("select id, data->>'title' as title from issues where connection_id = $1 order by id", [id])).rows,
});
/** Three pages of a list, their records titled `title`. */
const pages = (title: string) => [{ records: [{ id: 'a1', title }], next: { page: 'c2' } },
  { records: [{ id: 'b1', title }], next: { page: 'c3' } }, { records: [{ id: 'c1', title }], next: null }];
const titled = (title: string) => ['a1', 'b1', 'c1'].map(id => ({ id, title }));

test("sync.md prints its store whole: the statements run below are the page's", () => {
  const printed = (/```ts\n([\s\S]*?)```/u.exec(oneRule)?.[1] ?? '').split('\n').filter(line => !line.startsWith('import ')).join('\n').trim();
  expect([printed.length > 0, readFileSync(new URL(import.meta.url), 'utf8').includes(printed)]).toEqual([true, true]);
});

test('sync store: a run of three pages saves each, its revision one further a page, and ends at null', async () => {
  const id = await made();
  const run = await db.issues(id);
  expect(run.next).toBeNull();
  for (const page of pages('new')) await run.save(page);
  expect(await held(id)).toEqual({ next: null, revision: 3, issues: titled('new') });
  expect((await db.issues(id)).next).toBeNull();
});

test('sync store: a run overtaken by a whole run, both from null, fails its first write; the newer records and value stand', async () => {
  const id = await made();
  const paused = await db.issues(id); // reads null, then pauses before its first write
  const other = await db.issues(id);
  for (const page of pages('new')) await other.save(page); // reads the whole list and stores null again
  await expect(paused.save(pages('old')[0] ?? { records: [], next: null })).rejects.toThrow('sync_overtaken');
  expect(await held(id)).toEqual({ next: null, revision: 3, issues: titled('new') });
});

test("sync store: the last page's write advances the revision, so a run that held the one before cannot write", async () => {
  const id = await made();
  const run = await db.issues(id);
  const [first, second, last] = pages('new');
  for (const page of [first, second]) if (page) await run.save(page);
  const before = await db.issues(id); // holds revision 2, the value c3
  if (last) await run.save(last);
  expect(await held(id)).toEqual({ next: null, revision: 3, issues: titled('new') });
  await expect(before.save({ records: [{ id: 'c1', title: 'old' }], next: null })).rejects.toThrow('sync_overtaken');
  await expect(before.reset()).rejects.toThrow('sync_overtaken');
  expect(await held(id)).toEqual({ next: null, revision: 3, issues: titled('new') });
});

test('sync store: a reset after another run moved on resets nothing; one by the run that holds the revision does', async () => {
  const id = await made();
  const invalid = await db.issues(id); // its run meets from_invalid
  const other = await db.issues(id);
  await other.save(pages('new')[0] ?? { records: [], next: null });
  await expect(invalid.reset()).rejects.toThrow('sync_overtaken');
  expect(await held(id)).toMatchObject({ next: { page: 'c2' }, revision: 1 });
  await (await db.issues(id)).reset();
  expect(await held(id)).toMatchObject({ next: null, revision: 2 });
});

test("sync store: a failed write leaves the row's revision behind, so the run's next write matches no row", async () => {
  const id = await made();
  const run = await db.issues(id);
  const [first, second] = pages('new');
  if (first) await run.save(first);
  await expect(run.save({ records: [{ title: 'no id' }], next: { page: 'c3' } })).rejects.toThrow(); // nothing written
  expect(await held(id)).toMatchObject({ next: { page: 'c2' }, revision: 1 });
  await expect(run.save(second ?? { records: [], next: null })).rejects.toThrow('sync_overtaken');
  expect(await held(id)).toMatchObject({ next: { page: 'c2' }, revision: 1, issues: [{ id: 'a1', title: 'new' }] });
});
