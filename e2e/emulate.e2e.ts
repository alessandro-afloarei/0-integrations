// Each entry the `emulate` dev dependency has a stand-in for, played through the library's handler against that
// emulator on loopback: a cross-check against an independent emulator, never a proof against the provider. The emulator
// is written from the providers' documentation by other people, so where it and an entry disagree, one of them is
// wrong; an entry that passes keeps the tier it has. One row each, read by the same cases; what the emulator does not
// model for an entry is a fact of its row, with the reason.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { SeedConfig } from 'emulate';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { signInWith, type Entry } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { disconnect } from '0-integrations/screen';
import { kitValues } from '0-integrations/testing';
import { callBack, keyConnect, OAUTH_CLIENT, openApp, outcome, postStart, sampleArgs, sentFor, startForm, type App } from './support/derive.js';
import { consent, openEmulator, type EmulatorWorld, type Route, type Service } from './support/emulator.js';
import { loopbackFetch, type World } from './support/world.js';

/** Where the app under test is: what a seed registers (its callback, its webhook URL). */
type At = { redirectUri: string; webhookUrl: string };
type Row = {
  service: Service;
  kind: 'oauth2' | 'key';
  /** Each provider URL prefix the entry sends to, and the emulator's path for it. */
  routes: readonly Route[];
  seed: (at: At) => SeedConfig;
  /** OAuth 2: the seeded user picked on the emulator's sign-in page. A key: the key the seed accepts. */
  user: string;
  /** Requests at provider URLs that make what the seed cannot (an object in a bucket), sent once the emulator is open. */
  before?: readonly { method: string; url: string; body?: string }[];
  /** Where the connect is not played, the token an OAuth 2 sign-in's calls send: the emulator takes any by default. */
  token?: string;
  /** What identify stores as the account, where the connect runs. */
  account?: { id?: string; name?: string };
  /** Each operation called through the app with these arguments; a paged one with the records its pages hold, and
   * `unpaged`, why the emulator answers them in one page. */
  calls?: readonly { op: string; args: Record<string, unknown>; records?: number; unpaged?: string }[];
  /** A write called through the app after which the emulator posts a delivery signed with `secret`; `noId`, why its
   * events carry no id where the entry declares where one is. */
  webhook?: { secret: string; op: string; args: Record<string, unknown>; noId?: string };
  /** A case the emulator cannot play for this entry, with the reason. */
  not?: Partial<Record<'connect' | 'webhook', string>>;
  /** Each declared operation not called, with the reason. */
  ops?: Readonly<Record<string, string>>;
  /** Where the revoke goes otherwise: `refused`, why the emulator refuses it; `keeps`, why it still answers the
   * access token after the revoke it accepted. */
  revoke?: { refused: string } | { keeps: string };
  /** Each operation the emulator refuses where the entry and it disagree, with these arguments and what each side says. */
  disagree?: Readonly<Record<string, { args: Record<string, unknown>; reason: string }>>;
};

const ROWS: Readonly<Record<string, Row>> = {
  github: {
    service: 'github', kind: 'oauth2', user: 'octo',
    routes: [['https://github.com', ''], ['https://api.github.com', '']],
    seed: at => ({ github: { users: [{ login: 'octo', name: 'Octo', email: 'octo@example.com' }],
      oauth_apps: [{ client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret, name: 'Kit', redirect_uris: [at.redirectUri] }] } }),
    account: { name: 'octo' },
  },
  linear: {
    service: 'linear', kind: 'oauth2', user: 'dev@example.com',
    routes: [['https://linear.app', ''], ['https://api.linear.app', '']],
    // Keys of its own: a team whose key the emulator's own seed holds (ENG) keeps that team's id.
    seed: at => ({ linear: { strict_scopes: true, organization: { name: 'Kit', url_key: 'kit' },
      users: [{ email: 'dev@example.com', name: 'Dev' }],
      teams: [{ id: 'team-kit', key: 'KIT', name: 'Kit', states: [{ name: 'Todo', type: 'unstarted' }] },
        { id: 'team-kto', key: 'KTO', name: 'Kit two', states: [{ name: 'Todo', type: 'unstarted' }] }],
      issues: [{ id: 'issue-one', team: 'KIT', title: 'One' }, { id: 'issue-two', team: 'KIT', title: 'Two' }],
      oauth_apps: [{ client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret, name: 'Kit', redirect_uris: [at.redirectUri],
        scopes: ['read', 'write', 'issues:create'], actor: 'user' }],
      webhooks: [{ url: at.webhookUrl, secret: 'lin_wh_kit', resource_types: ['Issue'] }] } }),
    account: { name: 'Dev' },
    calls: [{ op: 'teams.list', args: { first: 1 }, records: 3 }, { op: 'issues.get', args: { id: 'issue-one' } }],
    webhook: { secret: 'lin_wh_kit', op: 'issues.create', args: { input: { teamId: 'team-kit', title: 'Three' } } },
    disagree: { 'issues.list': { args: { teamId: 'team-kit', first: 1 }, reason: 'the emulator’s schema has no `ID` type and filters an issue’s `team` as a string, '
      + 'where the entry sends `$teamId: ID!` and `team: { id: { eq } }`; Linear’s filtering page filters a relation as an object (`assignee: { email: { eq } }`) '
      + 'and states neither' },
    'issues.update': { args: { id: 'issue-two', input: { title: 'Two again' } }, reason: 'the emulator’s strict scopes ask `write` for `issueUpdate`, where '
      + 'the entry asks `read,issues:create`; Linear’s OAuth page says `issues:create` “Allows creating and updating issues”' } },
    revoke: { keeps: 'the entry revokes the refresh token, which the emulator accepts, keeping the access token; Linear’s OAuth page does not '
      + 'say whether revoking one token revokes the other' },
  },
  stripe: {
    service: 'stripe', kind: 'key', user: 'sk_test_kit',
    routes: [['https://api.stripe.com', '']],
    seed: at => ({ stripe: { strict_scopes: true, api_keys: ['sk_test_kit'],
      customers: [{ id: 'cus_kit1', email: 'one@example.com', name: 'One' }, { id: 'cus_kit2', email: 'two@example.com', name: 'Two' }],
      products: [{ id: 'prod_kit1', name: 'One' }, { id: 'prod_kit2', name: 'Two' }],
      webhooks: [{ url: at.webhookUrl, events: ['customer.created'], secret: 'whsec_kit' }] } }),
    // Its own seed adds a customer of its own beside the two.
    calls: [{ op: 'customers.list', args: { limit: 1 }, records: 3 }, { op: 'customers.get', args: { id: 'cus_kit1' } },
      { op: 'customers.update', args: { id: 'cus_kit2', name: 'Two again' } }, { op: 'products.list', args: { limit: 1 }, records: 2 },
      { op: 'charges.list', args: {} }],
    webhook: { secret: 'whsec_kit', op: 'customers.create', args: { name: 'Three', email: 'three@example.com' },
      noId: 'the emulator’s event has no `id`, which Stripe’s events carry (docs.stripe.com/webhooks: track event IDs)' },
    not: { connect: 'the emulator serves no GET /v1/balance, the entry’s identify' },
    ops: { 'charges.get': 'the emulator seeds no charge, and no operation of the entry makes one',
      'invoices.list': 'the emulator serves no invoices', 'invoices.get': 'the emulator serves no invoices', 'invoices.create': 'the emulator serves no invoices',
      'subscriptions.list': 'the emulator serves no subscriptions', 'subscriptions.get': 'the emulator serves no subscriptions' },
  },
  slack: {
    service: 'slack', kind: 'oauth2', user: 'dev',
    routes: [['https://slack.com', '']],
    seed: at => ({ slack: { team: { name: 'Kit', domain: 'kit' }, users: [{ name: 'dev', real_name: 'Dev', email: 'dev@example.com' }],
      oauth_apps: [{ client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret, name: 'Kit', redirect_uris: [at.redirectUri],
        scopes: ['chat:write', 'chat:write.public', 'channels:read', 'groups:read'] }] } }),
    account: { name: 'Kit' },
    not: { webhook: 'the emulator takes no event subscription URL in its seed, so it sends no event callback here' },
    revoke: { refused: 'the emulator serves `POST /api/auth.revoke` alone, where the entry sends a GET; Slack’s auth.revoke page names '
      + '`GET https://slack.com/api/auth.revoke`' },
  },
  okta: {
    service: 'okta', kind: 'oauth2', user: 'dev@okta.local',
    routes: [['https://kit.okta.com', '']],
    seed: at => ({ okta: { users: [{ login: 'dev@okta.local', email: 'dev@okta.local', first_name: 'Dev', last_name: 'One' },
      { login: 'two@okta.local', email: 'two@okta.local', first_name: 'Two', last_name: 'Kit' }],
    groups: [{ name: 'Kit', okta_id: '00g_kit' }, { name: 'Kit two', okta_id: '00g_kit2' }],
    oauth_clients: [{ client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret, name: 'Kit', redirect_uris: [at.redirectUri] }] } }),
    account: { name: 'dev@okta.local' },
    // Its own seed adds a user and the Everyone group beside the two.
    calls: [{ op: 'users.list', args: { limit: 1 }, records: 3, unpaged: 'the emulator ignores `limit`, so no Link header is walked' },
      { op: 'groups.list', args: { limit: 1 }, records: 3, unpaged: 'the emulator ignores `limit`, so no Link header is walked' },
      { op: 'users.get', args: { id: 'dev@okta.local' } }],
    not: { webhook: 'the emulator sends no event hook' },
    revoke: { keeps: 'the entry revokes the refresh token, which the emulator accepts, keeping the access token; Okta’s OAuth overview does '
      + 'not say whether revoking one token revokes the other' },
  },
  vercel: {
    service: 'vercel', kind: 'key', user: 'vercel_kit',
    routes: [['https://api.vercel.com', '']],
    seed: () => ({ tokens: { vercel_kit: { login: 'dev' } }, vercel: { users: [{ username: 'dev', name: 'Dev', email: 'dev@example.com' }],
      projects: [{ name: 'kit-one' }, { name: 'kit-two' }] } }),
    account: { name: 'Dev' },
    calls: [{ op: 'deployments.create', args: { name: 'kit-one', project: 'kit-one' } }, { op: 'deployments.create', args: { name: 'kit-two', project: 'kit-two' } },
      { op: 'projects.list', args: {} }],
    disagree: { 'deployments.list': { args: { limit: 1 }, reason: 'the emulator answers `until` with the deployments created at or before it, '
      + 'so its second page names the same `next` again and the client stops on a repeated cursor; Vercel’s list-deployments page says '
      + '`until` gets those “created before this JavaScript timestamp”' } },
    ops: { 'deployments.get': 'a deployment’s id is the emulator’s own: no seed names one' },
    not: { webhook: 'the emulator sends no webhook' },
  },
  resend: {
    service: 'resend', kind: 'key', user: 're_kit',
    routes: [['https://api.resend.com', '']],
    seed: () => ({ resend: { domains: [{ name: 'kit.example.com' }, { name: 'kit-two.example.com' }] } }),
    calls: [{ op: 'domains.list', args: { limit: 1 }, records: 2, unpaged: 'the emulator ignores `limit` and `after`' },
      { op: 'emails.create', args: { from: 'Kit <kit@kit.example.com>', to: ['one@example.com'], subject: 'One', text: 'One' } },
      { op: 'emails.list', args: { limit: 1 }, records: 1, unpaged: 'the emulator ignores `limit` and `after`' }],
    ops: { 'emails.get': 'an email’s id is the emulator’s own: no seed names one' },
    not: { webhook: 'the emulator sends no webhook' },
  },
  google: {
    service: 'google', kind: 'oauth2', user: 'dev@example.com',
    // The emulator serves Google's token URL at /oauth2/token.
    routes: [['https://accounts.google.com', ''], ['https://oauth2.googleapis.com/token', '/oauth2/token'], ['https://gmail.googleapis.com', ''],
      ['https://www.googleapis.com', '']],
    seed: at => ({ google: { users: [{ email: 'dev@example.com', name: 'Dev' }],
      oauth_clients: [{ client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret, redirect_uris: [at.redirectUri] }] } }),
    not: { connect: 'the emulator serves no GET /gmail/v1/users/me/profile, the entry’s identify',
      webhook: 'the emulator sends no push notification' },
  },
  googledrive: {
    service: 'google', kind: 'oauth2', user: 'dev@example.com', token: 'kit-drive',
    routes: [['https://accounts.google.com', ''], ['https://oauth2.googleapis.com/token', '/oauth2/token'], ['https://www.googleapis.com', '']],
    seed: at => ({ google: { users: [{ email: 'dev@example.com', name: 'Dev' }],
      oauth_clients: [{ client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret, redirect_uris: [at.redirectUri] }],
      drive_items: [{ id: 'drv_kit', user_email: 'dev@example.com', name: 'Kit', mime_type: 'text/plain', parent_ids: ['root'] }] } }),
    calls: [{ op: 'files.get', args: { fileId: 'drv_kit' } }, { op: 'folders.create', args: { name: 'Kit folder' } }, { op: 'files.create', args: {} },
      { op: 'files.download', args: { fileId: 'drv_kit' } }],
    not: { connect: 'the emulator serves no GET /drive/v3/about, the entry’s identify; its calls go through the client with a token the emulator takes' },
    ops: { 'revisions.list': 'the emulator serves no revisions', 'quota.get': 'the emulator serves no GET /drive/v3/about' },
  },
  googlemeet: {
    service: 'google', kind: 'oauth2', user: 'dev@example.com',
    // The emulator serves its userinfo at /oauth2/v2/userinfo, the entry reads OpenID Connect's.
    routes: [['https://accounts.google.com', ''], ['https://oauth2.googleapis.com/token', '/oauth2/token'],
      ['https://openidconnect.googleapis.com/v1/userinfo', '/oauth2/v2/userinfo'], ['https://meet.googleapis.com', '']],
    seed: at => ({ google: { users: [{ email: 'dev@example.com', name: 'Dev' }],
      oauth_clients: [{ client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret, redirect_uris: [at.redirectUri] }] } }),
    account: { name: 'dev@example.com' },
    ops: { 'conferenceRecords.list': 'the emulator serves no Meet API', 'conferenceRecords.get': 'the emulator serves no Meet API',
      'recordings.list': 'the emulator serves no Meet API' },
  },
  googlecloudstorage: {
    service: 'google', kind: 'oauth2', user: 'dev@example.com',
    routes: [['https://accounts.google.com', ''], ['https://oauth2.googleapis.com/token', '/oauth2/token'],
      ['https://openidconnect.googleapis.com/v1/userinfo', '/oauth2/v2/userinfo'], ['https://storage.googleapis.com', '']],
    seed: at => ({ google: { users: [{ email: 'dev@example.com', name: 'Dev' }],
      oauth_clients: [{ client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret, redirect_uris: [at.redirectUri] }] } }),
    account: { name: 'dev@example.com' },
    ops: Object.fromEntries(['buckets.list', 'objects.list', 'objects.get', 'objects.download', 'objects.create'].map(op => [op, 'the emulator serves no Cloud Storage API'])),
  },
  microsoft: {
    service: 'microsoft', kind: 'oauth2', user: 'dev@example.com',
    // The emulator serves the v2.0 authorize and token URLs without a tenant, where the entry names `common`; its sign-in
    // page posts to its own tenant-less path.
    routes: [['https://login.microsoftonline.com/common/oauth2/v2.0', '/oauth2/v2.0'], ['https://login.microsoftonline.com/oauth2/v2.0', '/oauth2/v2.0'],
      ['https://graph.microsoft.com', '']],
    seed: at => ({ microsoft: { users: [{ email: 'dev@example.com', name: 'Dev' }],
      oauth_clients: [{ client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret, name: 'Kit', redirect_uris: [at.redirectUri] }] } }),
    account: { name: 'dev@example.com' },
  },
  onedrive: {
    service: 'microsoft', kind: 'oauth2', user: 'dev@example.com',
    routes: [['https://login.microsoftonline.com/common/oauth2/v2.0', '/oauth2/v2.0'], ['https://login.microsoftonline.com/oauth2/v2.0', '/oauth2/v2.0'],
      ['https://graph.microsoft.com', '']],
    seed: at => ({ microsoft: { users: [{ email: 'dev@example.com', name: 'Dev' }],
      oauth_clients: [{ client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret, name: 'Kit', redirect_uris: [at.redirectUri] }] } }),
    account: { name: 'dev@example.com' },
    ops: Object.fromEntries(['drives.list', 'items.list', 'items.get', 'versions.list', 'items.download'].map(op => [op, 'the emulator serves no OneDrive API'])),
  },
  amazons3: {
    service: 'aws', kind: 'key', user: 'kit-secret-key',
    routes: [['https://kit-bucket.s3.us-east-2.amazonaws.com', '/kit-bucket']],
    seed: () => ({ aws: { region: 'us-east-2', s3: { buckets: [{ name: 'kit-bucket' }] } } }),
    before: [{ method: 'PUT', url: 'https://kit-bucket.s3.us-east-2.amazonaws.com/kit/one.txt', body: 'one' },
      { method: 'PUT', url: 'https://kit-bucket.s3.us-east-2.amazonaws.com/kit/two.txt', body: 'two' }],
    calls: [{ op: 'objects.list', args: { 'max-keys': 1 }, records: 2 }, { op: 'objects.get', args: { key: 'kit/one.txt' } },
      { op: 'objects.download', args: { key: 'kit/two.txt' } }],
  },
};

const load = () => JSON.parse(readFileSync(fileURLToPath(import.meta.resolve('0-integrations/catalogue.json')), 'utf8')) as Entry[];
const catalogue = load();

test('every row names an entry of the catalogue', () => {
  for (const id of Object.keys(ROWS)) expect(catalogue.some(entry => entry.id === id)).toBe(true);
});

describe.each(Object.entries(ROWS))('%s', (id, row) => {
  const entry = catalogue.find(each => each.id === id);
  if (entry === undefined) return;
  const one = signInWith(entry, row.kind);
  const operations = one.operations ?? {};
  let world: EmulatorWorld | undefined;
  let app: App;
  let connection = '';
  // The app needs a world before it listens, and the emulator's seed names the app's URL: the world is bound once both are.
  const late: World = { seen: [], serve() {}, script() {}, close: () => Promise.resolve(),
    fetch: (input, init) => (world ? world.fetch(input, init) : Promise.reject(new Error('emulator: not open yet'))) };
  const on = () => {
    if (world === undefined) throw new Error('emulator: not open');
    return world;
  };
  /** An operation called through the app on the connection; where the connect is not played, through the library's
   * client with the seeded key or the row's token. */
  const invoke = async (op: string, given: Record<string, unknown>) => {
    const declared = operations[op];
    // The operation's fixed values as the sweep fills them, the row's arguments over them.
    const args = { ...declared === undefined ? {} : sampleArgs(declared), ...given };
    if (row.not?.connect === undefined) {
      const response = await app.send('POST', `/calls/${id}/${connection}/${op}`, args);
      return { status: response.status, answer: declared?.result === 'bytes' ? await response.text() : await response.json() };
    }
    // A file goes to the client as the Blob the reference app makes of its base64 text.
    for (const [name, { type }] of Object.entries(declared?.params ?? {})) {
      if (type === 'bytes' && typeof args[name] === 'string') args[name] = new Blob([Buffer.from(args[name], 'base64')], { type: 'application/octet-stream' });
    }
    const api = client(one, { token: row.token ?? row.user, values: kitValues(one), fetch: on().fetch }) as unknown as Record<string, unknown>;
    const method = op.split('.').reduce<unknown>((at, name) => (at as Record<string, unknown>)[name], api) as (args: unknown) => unknown;
    if (declared?.result === 'bytes') return { status: 200, answer: await (await method(args) as Response).text() };
    if (declared?.paging === undefined) return { status: 200, answer: await method(args) };
    const answer: unknown[] = [];
    for await (const record of method(args) as AsyncIterable<unknown>) answer.push(record);
    return { status: 200, answer };
  };
  beforeAll(async () => {
    app = await openApp(late, [one], { webhookSecrets: row.webhook ? { [id]: row.webhook.secret } : {} });
    world = await openEmulator(row.service, row.seed({ redirectUri: `${app.base}/callback/${id}`, webhookUrl: `${app.base}/webhooks/${id}` }), row.routes);
    for (const { method, url, body } of row.before ?? []) expect((await world.fetch(url, { method, ...body === undefined ? {} : { body } })).ok).toBe(true);
  });
  afterAll(async () => { await Promise.all([world?.close(), app.close()]); });

  const unidentified = row.not?.connect;
  const signIn = row.kind === 'oauth2' ? 'through the emulator’s sign-in page and token URL' : 'with the seeded key';
  test(unidentified === undefined ? `connects ${signIn}, and identifies its account` : `goes ${signIn}, and is not connected: ${unidentified}`, async () => {
    let answer: Awaited<ReturnType<typeof outcome>>;
    if (row.kind === 'oauth2') {
      const start = await postStart(app, one, await startForm(app, one));
      expect(start.status).toBe(303);
      const back = await consent(on(), new URL(start.headers.get('location') ?? ''), row.user);
      answer = await outcome(await callBack(app, one, back, start.headers.get('set-cookie')?.split(';')[0] ?? ''), one);
    } else {
      const secret = (one.fields ?? []).find(field => field.secret === true)?.name ?? '';
      answer = await keyConnect(app, one, { ...kitValues(one), [secret]: row.user });
    }
    if (unidentified !== undefined) {
      // Refused at identify, which the emulator does not serve; an OAuth 2 code was exchanged at its token URL first.
      const [auth] = one.auth;
      const token = auth.kind === 'oauth2' ? auth.tokenUrl.replace(/\{([^{}]+)\}/gu, (_all, name: string) => kitValues(one)[name] ?? '') : undefined;
      expect([answer.connection, token === undefined || on().answered.some(asked => asked.url === token && asked.status === 200)]).toEqual([undefined, true]);
      return;
    }
    expect(answer).toMatchObject({ connection: expect.any(String) as string });
    connection = answer.connection ?? '';
    const stored = await app.store.connections.get(connection);
    if (row.account !== undefined) expect(stored?.account).toMatchObject(row.account);
    expect(app.errors).toEqual([]);
  });

  test('calls each operation of the sign-in, and its webhook, or names why the emulator cannot', () => {
    expect(entry.webhook === undefined || row.webhook !== undefined || row.not?.webhook !== undefined).toBe(true);
    const named = [...(row.calls ?? []).map(({ op }) => op), ...row.webhook ? [row.webhook.op] : [], ...Object.keys(row.ops ?? {}),
      ...Object.keys(row.disagree ?? {})];
    expect([...new Set(named)].sort()).toEqual(Object.keys(operations).sort());
  });

  for (const { op, args, records, unpaged } of row.calls ?? []) {
    const how = records === undefined ? '' : unpaged === undefined ? `, reading its ${String(records)} records page by page`
      : `, its ${String(records)} records in one page: ${unpaged}`;
    test(`calls ${op}${how}`, async () => {
      const declared = operations[op];
      if (declared === undefined) throw new Error(`${id} declares no ${op}`);
      const before = on().answered.length;
      const { status, answer } = await invoke(op, args);
      expect({ status, answer }).toMatchObject({ status: 200 });
      const asked = on().answered.slice(before).filter(sentFor(declared));
      expect(asked.map(each => each.status).every(status => status >= 200 && status < 300)).toBe(true);
      if (records !== undefined) expect([(answer as unknown[]).length, asked.length >= 2]).toEqual([records, unpaged === undefined]);
    });
  }

  // A disagreement stays in sight: the day either side changes, this case says so. The emulator refuses the call, or the
  // client refuses the emulator's answer.
  for (const [op, { args, reason }] of Object.entries(row.disagree ?? {})) {
    test(`calls ${op}, which fails on the emulator: ${reason}`, async () => {
      expect((await invoke(op, args).catch(() => ({ status: 502 }))).status).not.toBe(200);
    });
  }

  if (row.webhook !== undefined) {
    const { op, args } = row.webhook;
    test(`verifies the delivery the emulator signs after ${op}, as the entry declares it`, async () => {
      const before = app.deliveries.length;
      expect((await invoke(op, args)).status).toBe(200);
      const delivered = app.deliveries.slice(before);
      expect(delivered.map(delivery => delivery.entry.id)).toContain(id);
      // Each event names its id where the entry declares one, unless the row says why the emulator's do not.
      const named = entry.webhook?.deliveryId !== undefined && row.webhook?.noId === undefined;
      expect(delivered.flatMap(delivery => delivery.events.map(event => event.id !== null))).toEqual(delivered.flatMap(delivery => delivery.events.map(() => named)));
      expect(app.errors).toEqual([]);
    });
  } else if (entry.webhook !== undefined) test.skip(`is not sent a delivery: ${row.not?.webhook ?? ''}`);

  // A key sign-in has no grant to revoke.
  if (row.kind === 'oauth2' && entry.revoke !== undefined && unidentified === undefined) {
    const { revoke } = row;
    const how = revoke === undefined ? 'and the emulator refuses its token after' : 'refused' in revoke ? `which the emulator refuses: ${revoke.refused}`
      : `and the emulator keeps its access token: ${revoke.keeps}`;
    test(`revokes the grant on disconnect, ${how}`, async () => {
      // The first request that carried the connection's credential: identify's, past the token URL's.
      const identified = on().answered.find(asked => asked.headers.authorization !== undefined && !asked.url.includes('token'));
      const before = on().answered.length;
      expect(await disconnect(app.base, connection, app.page)).toEqual({ gone: true });
      const [sent, ...more] = on().answered.slice(before);
      const refused = revoke !== undefined && 'refused' in revoke;
      expect([more, (sent?.status ?? 0) < 300, app.revokeFailures.length]).toEqual([[], !refused, refused ? 1 : 0]);
      if (identified === undefined || refused) return;
      const again = await on().fetch(identified.url, { method: identified.method, headers: identified.headers,
        ...identified.method === 'GET' ? {} : { body: identified.bytes } });
      expect(again.status).toBe(revoke === undefined ? 401 : 200);
    });
  }
});

// The world itself: a provider URL no route names is refused before anything is sent.
test('the emulator world refuses a provider URL no route names, sending nothing', async () => {
  const world = await openEmulator('github', {}, [['https://api.github.com', '']]);
  try {
    await expect(world.fetch('https://example.com/')).rejects.toThrow(/no route/u);
    expect((await world.fetch('https://api.github.com/zen')).status).toBe(200);
    expect((await loopbackFetch(`${world.url}/zen`)).status).toBe(200);
  } finally { await world.close(); }
});
