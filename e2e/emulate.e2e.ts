// Each entry the `emulate` dev dependency has a stand-in for, played through the library's handler against that
// emulator on loopback: a cross-check against an independently written emulator, never a proof against the provider.
// Where it and an entry disagree, one of them is wrong, or the provider's page leaves it open; an entry that passes keeps
// the tier it has, and a pass is the emulator's reading. One row each, read by the same cases; what the emulator does not
// model or check for an entry is a fact of its row, with the reason, shown as a skipped case.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { SeedConfig } from 'emulate';
import { afterAll, beforeAll, describe, expect, onTestFinished, test } from 'vitest';
import { signInWith, type Entry, type Operation } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { disconnect } from '0-integrations/screen';
import { kitValues } from '0-integrations/testing';
import { callBack, keyConnect, OAUTH_CLIENT, openApp, outcome, postStart, sampleArgs, sentFor, startForm, type App } from './support/derive.js';
import { consent, emulatorRefusal, holder, oauthApp, openEmulator, unrouted, type Answered, type EmulatorWorld, type Route,
  type Service } from './support/emulator.js';
import { loopbackFetch, type World } from './support/world.js';

/** Where the apps under test are: what a seed registers (each app's callback, the webhook URL). */
type At = { redirectUris: readonly string[]; webhookUrl: string };
type Args = Record<string, unknown>;
/** An operation called, its result answered; a case that needs what another call makes calls it first. */
type Invoke = (op: string, args: Args) => Promise<unknown>;
/** A request sent to a provider URL, answered 2xx: its answer's text. */
type Make = (method: string, url: string, init?: { body?: string; headers?: Record<string, string> }) => Promise<string>;
/** A request as the emulator is asked it: its method and provider URL, the query aside (`GET https://slack.com/api/auth.revoke`). */
type Asks = `${string} https://${string}`;
type Row = {
  service: Service;
  kind: 'oauth2' | 'key';
  /** Each provider URL prefix the entry sends to, and the emulator's path for it. */
  routes: readonly Route[];
  seed: (at: At) => SeedConfig;
  /** OAuth 2: the seeded user picked on the emulator's sign-in page. A key: the key sent, the seed's own where it holds one. */
  user: string;
  /** What the seed cannot hold (an object in a bucket, a charge), made at provider URLs once the emulator is open. */
  before?: (make: Make) => Promise<void>;
  /** What identify stores as the account, where the connect runs. */
  account?: { id?: string; name?: string };
  /** Each operation called through the app: its arguments (from another call's answer, an id the emulator makes), and
   * what it answers from the seed: a paged one's records in order across its pages, a download's bytes as text, else the
   * fields its result holds; `unpaged`, why the emulator answers a paged one in one page. */
  calls?: readonly { op: string; args: Args | ((invoke: Invoke) => Promise<Args>); answer: unknown; unpaged?: string }[];
  /** A write called through the app, what it answers, and the delivery the emulator then posts signed with `secret`;
   * `noId`, why its events carry no id where the entry declares where one is. */
  webhook?: { secret: string; op: string; args: Args; answer: unknown; noId?: string };
  /** A case the emulator cannot play for this entry, with the reason; `connect`, the identify request it does not serve. */
  not?: { connect?: { asks: Asks; reason: string }; webhook?: string };
  /** Each sign-in of the entry not played, by kind, with the reason. */
  signIns?: Readonly<Record<string, string>>;
  /** What the emulator does not check for this entry, with the reason: a pass says nothing of it. */
  unchecked?: Readonly<Record<string, string>>;
  /** Each declared operation not called, with the reason. */
  ops?: Readonly<Record<string, string>>;
  /** Where the revoke goes otherwise: `refused`, the request the emulator does not serve and why; `keeps`, why it still
   * answers the access token after the revoke it accepted. */
  revoke?: { refused: string; asks: Asks } | { keeps: string };
  /** Each operation the emulator answers otherwise, where the entry and it disagree: the case's own arguments (made
   * first, as the case needs them), what each side says, the status of each request of the operation the emulator
   * answers, text its last answer holds, the query parameter whose value it names again as the next cursor (`at`, where
   * in its answer), and what the app answers the call. */
  disagree?: Readonly<Record<string, { args: Args | ((invoke: Invoke) => Promise<Args>); reason: string; statuses: readonly number[]; says?: string;
    repeats?: { param: string; at: string }; app: { status: number; error: string } }>>;
};

/** The emulator's sign-in page grants every scope asked, and no call of the row is refused for one. */
const ANY_SCOPE = 'the emulator’s sign-in page grants every scope asked, and no call here is refused for a missing one';
/** Each row plays one sign-in. */
const ONE_SIGN_IN = 'each row plays one sign-in, here the OAuth 2 one; the key sign-in calls the same identify with a key the person pastes';
const GOOGLE = { service: 'google', kind: 'oauth2', user: 'dev@example.com' } as const;
// The emulator serves Google's token URL at /oauth2/token, and its OpenID Connect userinfo at /oauth2/v2/userinfo.
const GOOGLE_SIGN_IN: readonly Route[] = [['https://accounts.google.com', ''], ['https://oauth2.googleapis.com/token', '/oauth2/token']];
const GOOGLE_USERINFO: Route = ['https://openidconnect.googleapis.com/v1/userinfo', '/oauth2/v2/userinfo'];
const googleSeed = (at: At, more: Record<string, unknown> = {}): SeedConfig => ({ google: { strict_scopes: true, users: [{ email: 'dev@example.com', name: 'Dev' }],
  oauth_clients: [oauthApp(at.redirectUris)], ...more } });
// The emulator serves the v2.0 authorize and token URLs without a tenant, where the entries name `common`; its sign-in page
// posts to its own tenant-less path.
const MICROSOFT = { service: 'microsoft', kind: 'oauth2', user: 'dev@example.com', account: { name: 'dev@example.com' },
  routes: [['https://login.microsoftonline.com/common/oauth2/v2.0', '/oauth2/v2.0'], ['https://login.microsoftonline.com/oauth2/v2.0', '/oauth2/v2.0'],
    ['https://graph.microsoft.com', '']],
  seed: (at: At): SeedConfig => ({ microsoft: { users: [{ email: 'dev@example.com', name: 'Dev' }], oauth_clients: [oauthApp(at.redirectUris)] } }),
  unchecked: { scopes: ANY_SCOPE, 'the access token': 'the emulator answers any bearer token, and has no strict mode' } } as const;

const ROWS: Readonly<Record<string, Row>> = {
  github: {
    service: 'github', kind: 'oauth2', user: 'octo',
    routes: [['https://github.com', ''], ['https://api.github.com', '']],
    seed: at => ({ github: { strict_scopes: true, users: [{ login: 'octo', name: 'Octo', email: 'octo@example.com' }], oauth_apps: [oauthApp(at.redirectUris)] } }),
    account: { name: 'octo' },
    signIns: { key: ONE_SIGN_IN },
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
      oauth_apps: [{ ...oauthApp(at.redirectUris), scopes: ['read', 'write', 'issues:create'], actor: 'user' }],
      webhooks: [{ url: at.webhookUrl, secret: 'lin_wh_kit', resource_types: ['Issue'] }] } }),
    account: { name: 'Dev' },
    calls: [{ op: 'teams.list', args: { first: 1 }, answer: [{ name: 'Engineering' }, { id: 'team-kit', name: 'Kit' }, { id: 'team-kto', name: 'Kit two' }] },
      { op: 'issues.get', args: { id: 'issue-one' }, answer: { data: { issue: { id: 'issue-one', title: 'One', team: { id: 'team-kit' } } } } }],
    webhook: { secret: 'lin_wh_kit', op: 'issues.create', args: { input: { teamId: 'team-kit', title: 'Three' } },
      answer: { data: { issueCreate: { issue: { title: 'Three', team: { id: 'team-kit' } } } } } },
    signIns: { key: ONE_SIGN_IN },
    disagree: {
      'issues.list': { args: { teamId: 'team-kit', first: 1 }, statuses: [400], says: 'Unknown type \\"ID\\"', app: { status: 502, error: 'request_failed' },
        reason: 'the emulator’s schema has no `ID` type and filters an issue’s `team` as a string, where the entry sends `$teamId: ID!` and '
          + '`team: { id: { eq } }`; Linear’s filtering page filters a relation as an object (`assignee: { email: { eq } }`) and states neither' },
      'issues.update': { args: { id: 'issue-two', input: { title: 'Two again' } }, statuses: [400], says: 'Missing required Linear scope: write', app: { status: 502, error: 'request_failed' },
        reason: 'the emulator’s strict scopes ask `write` for `issueUpdate`, where the entry asks `read,issues:create`; Linear’s OAuth page says '
          + '`issues:create` “Allows creating and updating issues”' } },
    revoke: { keeps: 'the emulator keeps the access token; Linear’s OAuth page does not say which token to revoke, and RFC 7009 says revoking '
      + 'a refresh token SHOULD also invalidate all access tokens of the same grant (https://www.rfc-editor.org/rfc/rfc7009#section-2.1)' },
  },
  stripe: {
    service: 'stripe', kind: 'key', user: 'sk_test_kit',
    routes: [['https://api.stripe.com', '']],
    seed: at => ({ stripe: { strict_scopes: true, api_keys: ['sk_test_kit'],
      customers: [{ id: 'cus_kit1', email: 'one@example.com', name: 'One' }, { id: 'cus_kit2', email: 'two@example.com', name: 'Two' }],
      products: [{ id: 'prod_kit1', name: 'One' }, { id: 'prod_kit2', name: 'Two' }],
      webhooks: [{ url: at.webhookUrl, events: ['customer.created'], secret: 'whsec_kit' }] } }),
    // Its seed holds no charge, and one customer an email: a payment intent confirmed makes a charge, and the list's two
    // customers share an email, so it reads them apart from what the other cases write.
    before: async make => {
      const headers = { authorization: 'Bearer sk_test_kit', 'content-type': 'application/x-www-form-urlencoded' };
      for (const name of ['List one', 'List two']) {
        await make('POST', 'https://api.stripe.com/v1/customers', { headers, body: new URLSearchParams({ name, email: 'list@example.com' }).toString() });
      }
      for (const amount of ['1000', '2000']) {
        const { id } = JSON.parse(await make('POST', 'https://api.stripe.com/v1/payment_intents',
          { headers, body: `amount=${amount}&currency=usd&payment_method=pm_card_visa` })) as { id: string };
        await make('POST', `https://api.stripe.com/v1/payment_intents/${id}/confirm`, { headers });
      }
    },
    calls: [{ op: 'customers.list', args: { limit: 1, email: 'list@example.com' }, answer: [{ name: 'List two' }, { name: 'List one' }] },
      { op: 'customers.get', args: { id: 'cus_kit1' }, answer: { id: 'cus_kit1', email: 'one@example.com', name: 'One' } },
      { op: 'customers.update', args: { id: 'cus_kit2', name: 'Two again' }, answer: { id: 'cus_kit2', name: 'Two again' } },
      { op: 'products.list', args: { limit: 1 }, answer: [{ id: 'prod_kit2', name: 'Two' }, { id: 'prod_kit1', name: 'One' }] },
      { op: 'charges.list', args: { limit: 1 }, answer: [{ amount: 2000, currency: 'usd', status: 'succeeded' }, { amount: 1000, currency: 'usd', status: 'succeeded' }] },
      { op: 'charges.get', answer: { amount: 1000, currency: 'usd', status: 'succeeded' },
        args: async invoke => ({ id: (await invoke('charges.list', {}) as { id: string; amount: number }[]).find(charge => charge.amount === 1000)?.id }) }],
    webhook: { secret: 'whsec_kit', op: 'customers.create', args: { name: 'Three', email: 'three@example.com' }, answer: { name: 'Three' },
      noId: 'the emulator’s event has no `id`, which Stripe’s events carry (docs.stripe.com/webhooks: track event IDs)' },
    not: { connect: { asks: 'GET https://api.stripe.com/v1/balance',
      reason: 'the emulator serves no GET /v1/balance, the entry’s identify; the calls go through the client with the seeded key' } },
    ops: { 'invoices.list': 'the emulator serves no invoices', 'invoices.get': 'the emulator serves no invoices', 'invoices.create': 'the emulator serves no invoices',
      'subscriptions.list': 'the emulator serves no subscriptions', 'subscriptions.get': 'the emulator serves no subscriptions' },
  },
  slack: {
    service: 'slack', kind: 'oauth2', user: 'dev',
    routes: [['https://slack.com', '']],
    seed: at => ({ slack: { strict_scopes: true, team: { name: 'Kit', domain: 'kit' }, users: [{ name: 'dev', real_name: 'Dev', email: 'dev@example.com' }],
      oauth_apps: [{ ...oauthApp(at.redirectUris), scopes: ['chat:write', 'chat:write.public', 'channels:read', 'groups:read'] }] } }),
    account: { name: 'Kit' },
    calls: [{ op: 'chat.postMessage', args: { channel: 'C000000001', text: 'Hello, general' }, answer: { ts: expect.any(String) as string } }],
    disagree: { 'conversations.list': { args: { limit: 1 }, statuses: [404], app: { status: 404, error: 'not_found' },
      reason: 'the emulator serves only POST for conversations.list, where Slack documents GET (docs.slack.dev/reference/methods/conversations.list)' } },
    not: { webhook: 'the emulator takes no event subscription URL in its seed, so it sends no event callback here' },
    unchecked: { scopes: ANY_SCOPE },
    revoke: { asks: 'GET https://slack.com/api/auth.revoke', refused: 'the emulator serves `POST /api/auth.revoke` alone, where the entry sends a GET; Slack’s auth.revoke page names '
      + '`GET https://slack.com/api/auth.revoke`' },
  },
  okta: {
    service: 'okta', kind: 'oauth2', user: 'dev@okta.local',
    routes: [['https://kit.okta.com', '']],
    seed: at => ({ okta: { strict_scopes: true, users: [{ login: 'dev@okta.local', email: 'dev@okta.local', first_name: 'Dev', last_name: 'One' },
      { login: 'two@okta.local', email: 'two@okta.local', first_name: 'Two', last_name: 'Kit' }],
    groups: [{ name: 'Kit', okta_id: '00g_kit' }, { name: 'Kit two', okta_id: '00g_kit2' }], oauth_clients: [oauthApp(at.redirectUris)] } }),
    account: { name: 'dev@okta.local' },
    // Its own seed adds a user and the Everyone group beside the two.
    calls: [{ op: 'users.list', args: { limit: 1 }, unpaged: 'the emulator ignores `limit`, so no Link header is walked',
      answer: [{ profile: { login: 'testuser@okta.local' } }, { profile: { login: 'dev@okta.local' } }, { profile: { login: 'two@okta.local' } }] },
    { op: 'groups.list', args: { limit: 1 }, unpaged: 'the emulator ignores `limit`, so no Link header is walked',
      answer: [{ profile: { name: 'Everyone' } }, { id: '00g_kit', profile: { name: 'Kit' } }, { id: '00g_kit2', profile: { name: 'Kit two' } }] },
    { op: 'users.get', args: { id: 'dev@okta.local' }, answer: { profile: { login: 'dev@okta.local', firstName: 'Dev' } } }],
    not: { webhook: 'the emulator sends no event hook' },
    signIns: { key: ONE_SIGN_IN },
    unchecked: { scopes: ANY_SCOPE },
    revoke: { keeps: 'the emulator keeps the access token; Okta’s guide says revoking a refresh token revokes the associated access token '
      + '(https://developer.okta.com/docs/guides/revoke-tokens/main/)' },
  },
  vercel: {
    service: 'vercel', kind: 'key', user: 'vercel_kit',
    routes: [['https://api.vercel.com', '']],
    // The emulator seeds a project for its own first user, `admin`, so the key signs in as that user.
    seed: () => ({ tokens: { vercel_kit: { login: 'admin' } }, vercel: { projects: [{ name: 'kit-one' }, { name: 'kit-two' }] } }),
    account: { name: 'Admin' },
    calls: [{ op: 'deployments.create', args: { name: 'kit-one', project: 'kit-one' }, answer: { name: 'kit-one' } },
      { op: 'deployments.get', answer: { name: 'kit-two' },
        args: async invoke => ({ idOrUrl: (await invoke('deployments.create', { name: 'kit-two', project: 'kit-two' }) as { id: string }).id }) },
      // Both seeded projects, in the emulator's order: the entry declares none, and two seeded in the same millisecond tie.
      { op: 'projects.list', args: {}, answer: { projects: expect.arrayContaining(['kit-one', 'kit-two'].map(name => expect.objectContaining({ name }) as unknown)) as unknown } }],
    disagree: { 'deployments.list': {
      // Two deployments, so the first page of one names a next.
      args: async invoke => {
        for (const name of ['kit-one', 'kit-two']) await invoke('deployments.create', { name, project: name });
        return { limit: 1 };
      },
      statuses: [200, 200], repeats: { param: 'until', at: 'pagination.next' }, app: { status: 502, error: 'invalid_response' },
      reason: 'the emulator answers `until` with the deployments created at or before it, so its second page names the same `next` again and the '
        + 'client stops on a repeated cursor; Vercel’s list-deployments page says `until` gets those “created before this JavaScript timestamp”' } },
    not: { webhook: 'the emulator sends no webhook' },
    unchecked: { 'the key': 'the emulator answers any bearer token' },
  },
  resend: {
    service: 'resend', kind: 'key', user: 're_kit',
    routes: [['https://api.resend.com', '']],
    seed: () => ({ resend: { domains: [{ name: 'kit.example.com' }, { name: 'kit-two.example.com' }] } }),
    calls: [{ op: 'domains.list', args: { limit: 1 }, unpaged: 'the emulator ignores `limit` and `after`',
      answer: [{ name: 'kit.example.com' }, { name: 'kit-two.example.com' }] },
    { op: 'emails.get', answer: { subject: 'One', to: ['one@example.com'] },
      args: async invoke => ({ id: (await invoke('emails.create', { from: 'Kit <kit@kit.example.com>', to: ['one@example.com'], subject: 'One', text: 'One' }) as { id: string }).id }) },
    { op: 'emails.create', args: { from: 'Kit <kit@kit.example.com>', to: ['two@example.com'], subject: 'Two', text: 'Two' }, answer: { id: expect.any(String) as string } },
    // Its own two emails, among any the other cases sent.
    { op: 'emails.list', unpaged: 'the emulator ignores `limit` and `after`',
      answer: expect.arrayContaining(['List one', 'List two'].map(subject => expect.objectContaining({ subject }) as unknown)) as unknown,
      args: async invoke => {
        for (const subject of ['List one', 'List two']) await invoke('emails.create', { from: 'Kit <kit@kit.example.com>', to: ['one@example.com'], subject, text: subject });
        return { limit: 1 };
      } }],
    not: { webhook: 'the emulator sends no webhook' },
    signIns: { oauth2: 'the emulator serves no OAuth 2 for Resend, so neither its sign-in nor its revoke is played' },
    unchecked: { 'the key': 'the emulator answers any bearer token' },
  },
  google: {
    ...GOOGLE,
    routes: [...GOOGLE_SIGN_IN, ['https://gmail.googleapis.com', ''], ['https://www.googleapis.com', '']],
    seed: at => googleSeed(at),
    not: { connect: { asks: 'GET https://gmail.googleapis.com/gmail/v1/users/me/profile', reason: 'the emulator serves no GET /gmail/v1/users/me/profile, the entry’s identify' },
      webhook: 'the emulator sends no push notification' },
    unchecked: { scopes: ANY_SCOPE },
  },
  googledrive: {
    ...GOOGLE,
    routes: [...GOOGLE_SIGN_IN, ['https://www.googleapis.com', '']],
    seed: at => googleSeed(at, { drive_items: [{ id: 'drv_kit', user_email: 'dev@example.com', name: 'Kit', mime_type: 'text/plain', parent_ids: ['root'],
      data: 'kit drive text' }] }),
    calls: [{ op: 'files.get', args: { fileId: 'drv_kit' }, answer: { id: 'drv_kit', name: 'Kit', mimeType: 'text/plain' } },
      { op: 'folders.create', args: { name: 'Kit folder' }, answer: { name: 'Kit folder', mimeType: 'application/vnd.google-apps.folder' } },
      { op: 'files.create', args: {}, answer: { id: expect.any(String) as string, name: 'Untitled', mimeType: 'application/octet-stream', parents: ['root'] } },
      { op: 'files.download', args: { fileId: 'drv_kit' }, answer: 'kit drive text' }],
    not: { connect: { asks: 'GET https://www.googleapis.com/drive/v3/about',
      reason: 'the emulator serves no GET /drive/v3/about, the entry’s identify; the calls go through the client with the access token it issued' } },
    ops: { 'revisions.list': 'the emulator serves no revisions', 'quota.get': 'the emulator serves no GET /drive/v3/about' },
  },
  googlemeet: {
    ...GOOGLE,
    routes: [...GOOGLE_SIGN_IN, GOOGLE_USERINFO, ['https://meet.googleapis.com', '']],
    seed: at => googleSeed(at),
    account: { name: 'dev@example.com' },
    ops: Object.fromEntries(['conferenceRecords.list', 'conferenceRecords.get', 'recordings.list'].map(op => [op, 'the emulator serves no Meet API'])),
    unchecked: { scopes: ANY_SCOPE },
  },
  googlecloudstorage: {
    ...GOOGLE,
    routes: [...GOOGLE_SIGN_IN, GOOGLE_USERINFO, ['https://storage.googleapis.com', '']],
    seed: at => googleSeed(at),
    account: { name: 'dev@example.com' },
    ops: Object.fromEntries(['buckets.list', 'objects.list', 'objects.get', 'objects.download', 'objects.create'].map(op => [op, 'the emulator serves no Cloud Storage API'])),
    unchecked: { scopes: ANY_SCOPE },
  },
  microsoft: { ...MICROSOFT },
  onedrive: {
    ...MICROSOFT,
    ops: Object.fromEntries(['drives.list', 'items.list', 'items.get', 'versions.list', 'items.download'].map(op => [op, 'the emulator serves no OneDrive API'])),
  },
  amazons3: {
    service: 'aws', kind: 'key', user: 'kit-secret-key',
    routes: [['https://kit-bucket.s3.us-east-2.amazonaws.com', '/kit-bucket']],
    seed: () => ({ aws: { region: 'us-east-2', s3: { buckets: [{ name: 'kit-bucket' }] } } }),
    before: async make => {
      // Each object its own length, so a read of the wrong key fails.
      for (const [name, body] of [['one', 'one'], ['two', 'second']] as const) {
        await make('PUT', `https://kit-bucket.s3.us-east-2.amazonaws.com/kit/${name}.txt`, { body });
      }
    },
    calls: [{ op: 'objects.list', args: { 'max-keys': 1 }, answer: [{ Key: 'kit/one.txt' }, { Key: 'kit/two.txt' }] },
      { op: 'objects.get', args: { key: 'kit/one.txt' }, answer: { 'content-length': 3 } },
      { op: 'objects.download', args: { key: 'kit/two.txt' }, answer: 'second' }],
    unchecked: { 'the SigV4 signature': 'the emulator checks no request signature (its README: “request signatures are not checked”)',
      'the key': 'the emulator answers an unsigned request as a signed one' },
  },
};

const load = () => JSON.parse(readFileSync(fileURLToPath(import.meta.resolve('0-integrations/catalogue.json')), 'utf8')) as Entry[];
const catalogue = load();
// The emulator listens on loopback; a host that refuses it a port skips the layer, saying so. Anything else fails.
const refusal = await emulatorRefusal();

test('every row names an entry of the catalogue', () => {
  for (const id of Object.keys(ROWS)) expect(catalogue.some(entry => entry.id === id)).toBe(true);
});
if (refusal !== undefined) test.skip(`is not run: ${refusal}`);

/** The template of a URL the entry names, with the kit's values. */
const filled = (template: string, values: Readonly<Record<string, string>>) => template.replace(/\{([^{}]+)\}/gu, (_all, name: string) => values[name] ?? '');

describe.each(refusal === undefined ? Object.entries(ROWS) : [])('%s', (id, row) => {
  const entry = catalogue.find(each => each.id === id);
  if (entry === undefined) return;
  const one = signInWith(entry, row.kind);
  const operations = one.operations ?? {};
  const values = kitValues(one);
  const [auth] = one.auth;
  const tokenUrl = auth.kind === 'oauth2' ? filled(auth.tokenUrl, values) : undefined;
  const held = holder();
  let world: EmulatorWorld | undefined;
  // The app the cases share, and one of the revoke case's own: a second sign-in of the same account keeps the first
  // connection, which the revoke would end for every other case.
  let app: App | undefined;
  let apart: App | undefined;
  const opened = () => {
    if (world === undefined || app === undefined || apart === undefined) throw new Error('emulator: not open');
    return { world, app, apart };
  };
  // The app needs a world before it listens, and the emulator's seed names the app's URL: the world is bound once both are.
  const late: World = { seen: [], serve() {}, script() {}, close: () => Promise.resolve(),
    fetch: (input, init) => (world ? world.fetch(input, init) : Promise.reject(new Error('emulator: not open yet'))) };
  beforeAll(async () => {
    const open = () => held.add(openApp(late, [one], { webhookSecrets: row.webhook ? { [id]: row.webhook.secret } : {} }));
    const [shared, own] = await Promise.all([open(), open()]);
    [app, apart] = [shared, own];
    world = await held.add(openEmulator(row.service, row.seed({ redirectUris: [shared, own].map(each => `${each.base}/callback/${id}`),
      webhookUrl: `${shared.base}/webhooks/${id}` }), row.routes));
    const on = world;
    await row.before?.(async (method, url, init = {}) => {
      const made = await on.fetch(url, { method, ...init });
      const text = await made.text();
      expect({ method, url, status: made.status, ok: made.ok }).toMatchObject({ method, url, ok: true });
      return text;
    });
  });
  afterAll(() => held.close());

  /** The requests of an operation the emulator was asked since `from`. */
  const sent = (declared: Operation, from: number) => opened().world.answered.slice(from).filter(sentFor(declared));
  /** The identify request of the sign-in, where identify sends one: its query (GraphQL) or path. */
  const identifies = (asked: Answered) => {
    const request = one.identify?.request;
    if (request === undefined) return false;
    if ('graphql' in request) return sentFor({ graphql: request.graphql })(asked);
    return new URL(asked.url).pathname.endsWith(request.path ?? '');
  };

  /** A request as the emulator was asked it: its method and provider URL, the query aside. */
  const asking = (asked: Answered) => {
    const { origin, pathname } = new URL(asked.url);
    return `${asked.method} ${origin}${pathname}`;
  };

  /** A connect played through an app: its answer, and what the emulator was asked during it. */
  const signIn = async (at: App) => {
    const on = opened().world;
    const from = on.answered.length;
    let answer: Awaited<ReturnType<typeof outcome>>;
    if (row.kind === 'oauth2') {
      const start = await postStart(at, one, await startForm(at, one));
      expect(start.status).toBe(303);
      const back = await consent(on, new URL(start.headers.get('location') ?? ''), row.user);
      answer = await outcome(await callBack(at, one, back, start.headers.get('set-cookie')?.split(';')[0] ?? ''), one);
    } else {
      const secret = (one.fields ?? []).find(field => field.secret === true)?.name ?? '';
      answer = await keyConnect(at, one, { ...values, [secret]: row.user });
    }
    return { answer, asked: on.answered.slice(from) };
  };
  let connecting: ReturnType<typeof signIn> | undefined;
  /** The connect the cases share, played once, whichever runs first. */
  const connect = () => (connecting ??= signIn(opened().app));
  /** The token answer a connect was given at the emulator's token URL. */
  const tokensOf = (asked: readonly Answered[]) => JSON.parse(asked.find(each => each.url === tokenUrl)?.reply ?? '{}') as Record<string, unknown>;
  const tokens = async () => tokensOf((await connect()).asked);
  const connection = async () => {
    const { answer } = await connect();
    if (answer.connection === undefined) throw new Error(`${id}: not connected: ${JSON.stringify(answer)}`);
    return answer.connection;
  };

  /** An operation called through the app on the connection; where the connect is not played, through the library's
   * client with the seeded key or the access token the sign-in was issued. Arguments given as a function are made first. */
  const invoke = async (op: string, given: Args | ((invoke: Invoke) => Promise<Args>)): Promise<{ status: number; answer: unknown }> => {
    const made = typeof given === 'function' ? await given(async (other, args) => {
      const { status, answer } = await invoke(other, args);
      expect({ op: other, status }).toEqual({ op: other, status: 200 });
      return answer;
    }) : given;
    const declared = operations[op];
    // The operation's fixed values as the sweep fills them, the row's arguments over them.
    const args = { ...declared === undefined ? {} : sampleArgs(declared), ...made };
    if (row.not?.connect === undefined) {
      const response = await opened().app.send('POST', `/calls/${id}/${await connection()}/${op}`, args);
      return { status: response.status, answer: declared?.result === 'bytes' && response.ok ? await response.text() : await response.json() };
    }
    // A file goes to the client as the Blob the reference app makes of its base64 text.
    for (const [name, { type }] of Object.entries(declared?.params ?? {})) {
      if (type === 'bytes' && typeof args[name] === 'string') args[name] = new Blob([Buffer.from(args[name], 'base64')], { type: 'application/octet-stream' });
    }
    const token = row.kind === 'oauth2' ? String((await tokens()).access_token) : row.user;
    const api = client(one, { token, values, fetch: opened().world.fetch }) as unknown as Record<string, unknown>;
    const method = op.split('.').reduce<unknown>((at, name) => (at as Record<string, unknown>)[name], api) as (args: unknown) => unknown;
    if (declared?.result === 'bytes') return { status: 200, answer: await (await method(args) as Response).text() };
    if (declared?.paging === undefined) return { status: 200, answer: await method(args) };
    const answer: unknown[] = [];
    for await (const record of method(args) as AsyncIterable<unknown>) answer.push(record);
    return { status: 200, answer };
  };

  const unidentified = row.not?.connect;
  // A key the emulator does not check is not said to be the seed's.
  const how = row.kind === 'oauth2' ? 'through the emulator’s sign-in page and token URL' : row.unchecked?.['the key'] === undefined ? 'with the seeded key' : 'with a key';
  test(unidentified === undefined ? `connects ${how}, and identifies its account` : `goes ${how}, and is refused at identify: ${unidentified.reason}`, async () => {
    const { answer, asked } = await connect();
    // Identify's request is the connect's last.
    const identified = asked.at(-1);
    if (unidentified !== undefined) {
      // An OAuth 2 code was exchanged at the emulator's token URL first; identify's request, exactly as the row names it,
      // reached it, and it serves no such path.
      expect({ connection: answer.connection, exchanged: tokenUrl === undefined || asked.some(each => each.url === tokenUrl && each.status === 200),
        identify: identified === undefined ? undefined : asking(identified), unrouted: identified !== undefined && unrouted(identified) })
        .toEqual({ connection: undefined, exchanged: true, identify: unidentified.asks, unrouted: true });
      return;
    }
    expect(answer).toMatchObject({ connection: expect.any(String) as string });
    if (one.identify?.request !== undefined) expect([identified !== undefined && identifies(identified), identified?.status]).toEqual([true, 200]);
    const stored = await opened().app.store.connections.get(answer.connection ?? '');
    if (row.account !== undefined) expect(stored?.account).toMatchObject(row.account);
    expect(opened().app.errors).toEqual([]);
  });

  test('calls each operation of the sign-in, and its webhook, or names why the emulator cannot; each other sign-in is named', () => {
    expect(entry.webhook === undefined || row.webhook !== undefined || row.not?.webhook !== undefined).toBe(true);
    const named = [...(row.calls ?? []).map(({ op }) => op), ...row.webhook ? [row.webhook.op] : [], ...Object.keys(row.ops ?? {}),
      ...Object.keys(row.disagree ?? {})];
    expect([...new Set(named)].sort()).toEqual(Object.keys(operations).sort());
    expect(entry.auth.map(each => each.kind).sort()).toEqual([row.kind, ...Object.keys(row.signIns ?? {})].sort());
  });
  for (const [kind, reason] of Object.entries(row.signIns ?? {})) test.skip(`does not sign in with ${kind}: ${reason}`);
  for (const [what, reason] of Object.entries(row.unchecked ?? {})) test.skip(`does not check ${what}: ${reason}`);
  for (const [op, reason] of Object.entries(row.ops ?? {})) test.skip(`does not call ${op}: ${reason}`);

  for (const { op, args, answer: expected, unpaged } of row.calls ?? []) {
    const declared = operations[op];
    const how = declared?.paging === undefined ? '' : unpaged === undefined ? ', reading its records page by page' : `, its records in one page: ${unpaged}`;
    test(`calls ${op}${how}, and reads what the emulator holds`, async () => {
      if (declared === undefined) throw new Error(`${id} declares no ${op}`);
      const from = opened().world.answered.length;
      const { status, answer } = await invoke(op, args);
      // Each request reached the emulator and was answered 2xx; a paged one walked two pages at least.
      const statuses = sent(declared, from).map(each => each.status);
      expect({ status, statuses, pages: statuses.length >= (declared.paging !== undefined && unpaged === undefined ? 2 : 1),
        ok: statuses.every(each => each >= 200 && each < 300) }).toMatchObject({ status: 200, pages: true, ok: true });
      if (typeof expected === 'string') expect(answer).toBe(expected);
      else expect(answer).toMatchObject(expected as object);
    });
  }

  // A disagreement stays in sight: the emulator's own answer is named, so the day either side changes, this case says so.
  for (const [op, { args, reason, statuses, says, repeats, app: failed }] of Object.entries(row.disagree ?? {})) {
    test(`calls ${op}, which the emulator answers otherwise: ${reason}`, async () => {
      const declared = operations[op];
      if (declared === undefined) throw new Error(`${id} declares no ${op}`);
      const from = opened().world.answered.length;
      const { status, answer } = await invoke(op, args);
      const asked = sent(declared, from);
      const last = asked.at(-1);
      expect({ statuses: asked.map(each => each.status), status, answer }).toEqual({ statuses, status: failed.status, answer: { error: failed.error } });
      if (says !== undefined) expect(last?.reply).toContain(says);
      if (repeats !== undefined) {
        // The cursor the last request sent is the one its answer names as the next page's.
        const cursor = new URL(last?.url ?? '').searchParams.get(repeats.param);
        const next = repeats.at.split('.').reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], JSON.parse(last?.reply ?? '{}'));
        expect([cursor !== null, String(next)]).toEqual([true, cursor]);
      }
    });
  }

  if (row.webhook !== undefined) {
    const { op, args, answer: expected } = row.webhook;
    test(`verifies the delivery the emulator signs after ${op}, as the entry declares it`, async () => {
      const declared = operations[op];
      if (declared === undefined) throw new Error(`${id} declares no ${op}`);
      const { world: on, app: at } = opened();
      const [from, delivered] = [on.answered.length, at.deliveries.length];
      const { status, answer } = await invoke(op, args);
      expect([status, sent(declared, from).map(each => each.status)]).toEqual([200, [200]]);
      expect(answer).toMatchObject(expected as object);
      const deliveries = at.deliveries.slice(delivered);
      expect(deliveries.map(delivery => delivery.entry.id)).toContain(id);
      // Each event names its id where the entry declares one, unless the row says why the emulator's do not.
      const named = entry.webhook?.deliveryId !== undefined && row.webhook?.noId === undefined;
      expect(deliveries.flatMap(delivery => delivery.events.map(event => event.id !== null))).toEqual(deliveries.flatMap(delivery => delivery.events.map(() => named)));
      expect(at.errors).toEqual([]);
    });
  } else if (entry.webhook !== undefined) test.skip(`is not sent a delivery: ${row.not?.webhook ?? ''}`);

  // A key sign-in has no grant to revoke.
  if (row.kind === 'oauth2' && entry.revoke !== undefined && unidentified === undefined) {
    const { revoke } = row;
    const refused = revoke !== undefined && 'refused' in revoke ? revoke : undefined;
    const keeps = revoke !== undefined && 'keeps' in revoke ? revoke.keeps : undefined;
    const said = refused !== undefined ? `which the emulator refuses: ${refused.refused}` : keeps === undefined ? 'and the emulator refuses its token after'
      : `and the emulator keeps its access token: ${keeps}`;
    test(`revokes the grant on disconnect, ${said}`, async () => {
      const { world: on, apart: at } = opened();
      // A connection of its own, on its own app: the revoke ends the grant it disconnects.
      const { answer, asked } = await signIn(at);
      const [gone, issuedTokens] = [answer.connection, tokensOf(asked)];
      if (gone === undefined) throw new Error(`${id}: not connected: ${JSON.stringify(answer)}`);
      // Identify's request, answered before the revoke.
      const identified = one.identify?.request === undefined ? undefined : asked.at(-1);
      if (one.identify?.request !== undefined) expect([identified !== undefined && identifies(identified), identified?.status]).toEqual([true, 200]);
      const from = on.answered.length;
      expect(await disconnect(at.base, gone, at.page)).toEqual({ gone: true });
      const [revoked, ...more] = on.answered.slice(from);
      // The token the revoke sent is the one issued: the first of the entry's kinds the grant holds.
      const declared = entry.revoke;
      const kinds = declared === undefined ? [] : 'token' in declared ? declared.token : 'client' in declared ? [declared.client.token].flat() : ['access'];
      const issued = issuedTokens[`${kinds.find(each => typeof issuedTokens[`${each}_token`] === 'string') ?? 'access'}_token`];
      // Where the entry's revoke carries it: a call's Bearer header, RFC 7009's form `token`, or a value of the client request's JSON body.
      const sent = typeof issued === 'string' && revoked !== undefined && (declared !== undefined && 'request' in declared
        ? revoked.headers.authorization === `Bearer ${issued}`
        : declared !== undefined && 'client' in declared ? Object.values(JSON.parse(revoked.body || '{}') as object).includes(issued)
          : new URLSearchParams(revoked.body).get('token') === issued);
      if (refused !== undefined) {
        // The request, exactly as the row names it, with the issued token, then the emulator's answer for a path it does not serve.
        expect({ more, revoke: revoked === undefined ? undefined : asking(revoked), sent, unrouted: revoked !== undefined && unrouted(revoked),
          failures: at.revokeFailures.length }).toEqual({ more: [], revoke: refused.asks, sent: true, unrouted: true, failures: 1 });
        return;
      }
      expect({ more, ok: (revoked?.status ?? 0) < 300, sent, failures: at.revokeFailures }).toEqual({ more: [], ok: true, sent: true, failures: [] });
      if (identified !== undefined) {
        const again = await on.fetch(identified.url, { method: identified.method, headers: identified.headers,
          ...identified.method === 'GET' ? {} : { body: identified.bytes } });
        expect(again.status).toBe(keeps === undefined ? 401 : 200);
      }
      // A revoked grant's refresh token no longer exchanges, whichever token the revoke sent: refused as a grant
      // (`invalid_grant`, RFC 6749 §5.2), not for how the exchange was asked.
      if (typeof issuedTokens.refresh_token === 'string' && tokenUrl !== undefined) {
        const exchange = await on.fetch(tokenUrl, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: issuedTokens.refresh_token,
          client_id: OAUTH_CLIENT.clientId, client_secret: OAUTH_CLIENT.clientSecret }) });
        expect([exchange.status, await exchange.text()]).toEqual([400, expect.stringContaining('invalid_grant') as string]);
      }
    });
  }
});

// The world itself: a provider URL no route names is refused before anything is sent.
test.skipIf(refusal !== undefined)('the emulator world refuses a provider URL no route names, sending nothing', async () => {
  const held = holder();
  onTestFinished(() => held.close());
  const world = await held.add(openEmulator('github', {}, [['https://api.github.com', '']]));
  await expect(world.fetch('https://example.com/')).rejects.toThrow(/no route/u);
  expect((await world.fetch('https://api.github.com/zen')).status).toBe(200);
  expect((await loopbackFetch(`${world.url}/zen`)).status).toBe(200);
});
