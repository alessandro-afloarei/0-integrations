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
import { callBack, keyConnect, OAUTH_CLIENT, openApp, outcome, postStart, sentFor, startForm, type App } from './support/derive.js';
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
  /** What identify stores as the account, where the connect runs. */
  account?: { id?: string; name?: string };
  /** Each operation called through the app with these arguments; a paged one with the records its pages hold. */
  calls?: readonly { op: string; args: Record<string, unknown>; records?: number }[];
  /** A write called through the app after which the emulator posts a delivery signed with `secret`; `noId`, why its
   * events carry no id where the entry declares where one is. */
  webhook?: { secret: string; op: string; args: Record<string, unknown>; noId?: string };
  /** A case the emulator cannot play for this entry, with the reason. */
  not?: Partial<Record<'connect' | 'revoke' | 'webhook', string>>;
  /** Each declared operation not called, with the reason. */
  ops?: Readonly<Record<string, string>>;
  /** Why the emulator still answers the access token after the revoke it accepted. */
  revokeKeeps?: string;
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
    not: { webhook: 'the entry declares no webhook' },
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
    revokeKeeps: 'the entry revokes the refresh token, which the emulator accepts, keeping the access token; Linear’s OAuth page does not say '
      + 'whether revoking one token revokes the other',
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
  /** An operation called through the app on the connection; where the connect is not played, a key sign-in's through the
   * library's client with the seeded key. */
  const invoke = async (op: string, args: Record<string, unknown>) => {
    if (row.not?.connect === undefined) {
      const response = await app.send('POST', `/calls/${id}/${connection}/${op}`, args);
      return { status: response.status, answer: await response.json() };
    }
    const api = client(one, { token: row.user, values: kitValues(one), fetch: on().fetch }) as unknown as Record<string, unknown>;
    const method = op.split('.').reduce<unknown>((at, name) => (at as Record<string, unknown>)[name], api) as (args: unknown) => unknown;
    if (operations[op]?.paging === undefined) return { status: 200, answer: await method(args) };
    const answer: unknown[] = [];
    for await (const record of method(args) as AsyncIterable<unknown>) answer.push(record);
    return { status: 200, answer };
  };
  beforeAll(async () => {
    app = await openApp(late, [one], { webhookSecrets: row.webhook ? { [id]: row.webhook.secret } : {} });
    world = await openEmulator(row.service, row.seed({ redirectUri: `${app.base}/callback/${id}`, webhookUrl: `${app.base}/webhooks/${id}` }), row.routes);
  });
  afterAll(async () => { await Promise.all([world?.close(), app.close()]); });

  if (row.not?.connect !== undefined) test.skip(`is not connected: ${row.not.connect}`);
  else {
    test(row.kind === 'oauth2' ? 'connects through the emulator’s sign-in page and token URL, and identifies its user' : 'connects with the seeded key, and identifies its account', async () => {
      let answer: Awaited<ReturnType<typeof outcome>>;
      if (row.kind === 'oauth2') {
        const start = await postStart(app, one, await startForm(app, one));
        expect(start.status).toBe(303);
        const back = await consent(on(), new URL(start.headers.get('location') ?? ''), row.user);
        answer = await outcome(await callBack(app, one, back, start.headers.get('set-cookie')?.split(';')[0] ?? ''), one);
      } else {
        const secret = (one.fields ?? []).find(field => field.secret === true)?.name ?? '';
        answer = await keyConnect(app, one, { [secret]: row.user });
      }
      expect(answer).toMatchObject({ connection: expect.any(String) as string });
      connection = answer.connection ?? '';
      const stored = await app.store.connections.get(connection);
      if (row.account !== undefined) expect(stored?.account).toMatchObject(row.account);
      expect(app.errors).toEqual([]);
    });
  }

  test('calls each operation of the sign-in, or names why the emulator cannot answer it', () => {
    const named = [...(row.calls ?? []).map(({ op }) => op), ...row.webhook ? [row.webhook.op] : [], ...Object.keys(row.ops ?? {}),
      ...Object.keys(row.disagree ?? {})];
    expect([...new Set(named)].sort()).toEqual(Object.keys(operations).sort());
  });

  for (const { op, args, records } of row.calls ?? []) {
    test(`calls ${op}${records === undefined ? '' : `, reading its ${String(records)} records page by page`}`, async () => {
      const declared = operations[op];
      if (declared === undefined) throw new Error(`${id} declares no ${op}`);
      const before = on().answered.length;
      const { status, answer } = await invoke(op, args);
      expect({ status, answer }).toMatchObject({ status: 200 });
      const asked = on().answered.slice(before).filter(sentFor(declared));
      expect(asked.map(each => each.status).every(status => status >= 200 && status < 300)).toBe(true);
      if (records !== undefined) expect([(answer as unknown[]).length, asked.length >= 2]).toEqual([records, true]);
    });
  }

  // A disagreement stays in sight: the day either side changes, this case says so.
  for (const [op, { args, reason }] of Object.entries(row.disagree ?? {})) {
    test(`calls ${op}, which the emulator refuses: ${reason}`, async () => {
      const before = on().answered.length;
      expect((await invoke(op, args).catch(() => ({ status: 502 }))).status).not.toBe(200);
      expect(on().answered.slice(before).some(asked => asked.status >= 400)).toBe(true);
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
  } else if (entry.webhook !== undefined || row.not?.webhook !== undefined) test.skip(`is not sent a delivery: ${row.not?.webhook ?? 'no row reason'}`);

  // A key sign-in has no grant to revoke.
  if (row.kind === 'oauth2' && entry.revoke !== undefined) {
    if (row.not?.revoke !== undefined) test.skip(`is not revoked: ${row.not.revoke}`);
    else {
      test(`revokes the grant on disconnect, and the emulator ${row.revokeKeeps === undefined ? 'refuses its token after' : `keeps its access token: ${row.revokeKeeps}`}`, async () => {
        const identified = on().answered.find(asked => asked.headers.authorization !== undefined && !asked.url.includes('token'));
        const before = on().answered.length;
        const gone = await disconnect(app.base, connection, app.page);
        expect([gone, app.revokeFailures]).toEqual([{ gone: true }, []]);
        expect(on().answered.slice(before).map(asked => asked.status)).toEqual([expect.any(Number) as number]);
        expect((on().answered[before]?.status ?? 0) < 300).toBe(true);
        if (identified === undefined) return;
        const again = await on().fetch(identified.url, { method: identified.method, headers: identified.headers,
          ...identified.method === 'GET' ? {} : { body: identified.bytes } });
        expect(again.status).toBe(row.revokeKeeps === undefined ? 401 : 200);
      });
    }
  }
});

// A loopback request with no row: the world never sends one off loopback.
test('the emulator world refuses a provider URL no route names, sending nothing', async () => {
  const world = await openEmulator('github', {}, [['https://api.github.com', '']]);
  try {
    await expect(world.fetch('https://example.com/')).rejects.toThrow(/no route/u);
    expect((await world.fetch('https://api.github.com/zen')).status).toBe(200);
    expect((await loopbackFetch(`${world.url}/zen`)).status).toBe(200);
  } finally { await world.close(); }
});
