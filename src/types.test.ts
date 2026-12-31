import { expect, expectTypeOf, test } from 'vitest';
import { defineProvider, signInWith, withScopes, type AppKeyOption, type Entry, type OAuthAppKeyOption, type SignIn, type TypeOf, type Webhook } from './catalogue.js';
import { attio } from './catalogue/attio.js';
import { brevo } from './catalogue/brevo.js';
import { encharge } from './catalogue/encharge.js';
import { everhour } from './catalogue/everhour.js';
import { firecrawl } from './catalogue/firecrawl.js';
import { grain } from './catalogue/grain.js';
import { hubspot } from './catalogue/hubspot.js';
import { linear } from './catalogue/linear.js';
import { notion } from './catalogue/notion.js';
import { zernio } from './catalogue/zernio.js';
import { zoom } from './catalogue/zoom.js';
import { client, type Checkpoint as ClientCheckpoint, type Client, type ClientOptions, type ProviderResponse } from './client.js';
import { finishConnect, startConnect, type Account as ConnectAccount } from './connect.js';
import { accessToken, type Keys, type WithLock } from './credentials.js';
import { crmCreate, crmFields, crmForm, crmGaps, crmObjects, crmRecord, crmUpdate, type CrmContact, type CrmDeal, type CrmObject, type CrmReader, type CrmShape, type CrmStream, type CrmWriter } from './crm.js';
import type { FirefliesTranscript } from './fireflies/fireflies.js';
import { integrations, type Integrations, type Owner } from './handler.js';
import { hubspotCrm } from './hubspot/hubspot.js';
import { authorizeUrl, exchangeCode, refreshGrant, revokeGrant, tokenSource, type Grant, type OAuthClient } from './oauth.js';
import { postgresKeys, postgresStore, type Query } from './postgres.js';
import { redisKeys, type Command } from './redis.js';
import { connectKey, connectPath, controlOf, listProviders, readLanding, wordsFor } from './screen.js';
import { catalogueSource, sync, syncWorker, type Checkpoint, type CustomStream, type Source, type SyncChange } from './sync.js';
import { fakeDelivery, fakeFetch, fakeProvider } from './testing.js';
import { keySource, type Account as VaultAccount, type Vault } from './vault.js';
import { challengeAnswer, deliveryId, readCappedBody, verifyWebhook } from './webhooks.js';

const acme = defineProvider({
  id: 'acme', name: 'Acme', categories: ['tasks'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }, { kind: 'oauth2', authorizeUrl: 'https://acme.test/auth', tokenUrl: 'https://acme.test/token' }],
  http: { baseUrl: 'https://api.acme.test/v1' },
  paging: { cursor: { kind: 'cursor', next: 'meta.next', send: { query: 'cursor' } } },
  operations: {
    'issues.list': { path: '/teams/{teamId}/issues', paging: 'cursor', records: 'data.items',
      params: { teamId: { in: 'path', type: 'string', required: true }, state: { in: 'query', type: 'string', enum: ['open', 'closed'] }, limit: { in: 'query', type: 'integer' } },
      result: { data: { items: [{ id: 'string', title: 'string', 'labels?': ['string'] }] }, meta: { 'next?': 'string' } } },
    'issues.get': { path: '/issues/{id}', notFound: 'null', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string', raw: 'unknown' } },
    'issues.create': { method: 'POST', path: '/issues', params: { title: { in: 'body', type: 'string', required: true }, parent: { in: 'body', type: 'string', nullable: true } }, result: { id: 'string' } },
    'files.get': { path: '/files/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: 'bytes' },
    'files.head': { method: 'HEAD', path: '/files/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { 'content-length?': 'integer' } },
    'rooms.list': { path: '/rooms', noContent: 'null', result: [{ id: 'string' }] },
    viewer: { graphql: 'query { viewer { id } }', result: { viewer: { id: 'string' } } },
  },
});

type Yielded<G> = G extends AsyncGenerator<infer I, unknown> ? I : never;
declare const api: Client<typeof acme>;
declare const withLock: WithLock;
declare const query: Query;
declare const redis: Command;
declare const owner: Owner;

function checkTypes() {
  expectTypeOf(acme.id).toEqualTypeOf<'acme'>();
  expectTypeOf<TypeOf<{ id: 'string'; 'n?': 'integer'; tags: ['string'] }>>().branded.toEqualTypeOf<{ id: string; n?: number; tags: string[] }>();
  expectTypeOf<SignIn<typeof acme, 'oauth2'>['auth']>().toEqualTypeOf<readonly [{ readonly kind: 'oauth2'; readonly authorizeUrl: 'https://acme.test/auth'; readonly tokenUrl: 'https://acme.test/token' }]>();
  expectTypeOf<Yielded<ReturnType<typeof api.issues.list>>>().branded.toEqualTypeOf<{ id: string; title: string; labels?: string[] }>();
  expectTypeOf<Awaited<ReturnType<typeof api.issues.get>>>().branded.toEqualTypeOf<{ id: string; raw: unknown } | null>();
  expectTypeOf<Awaited<ReturnType<typeof api.issues.create>>>().branded.toEqualTypeOf<{ id: string }>();
  expectTypeOf(api.files.get({ id: '1' })).toEqualTypeOf<Promise<Response>>();
  expectTypeOf<Awaited<ReturnType<typeof api.files.head>>>().branded.toEqualTypeOf<{ 'content-length'?: number }>();
  expectTypeOf<Awaited<ReturnType<typeof api.rooms.list>>>().branded.toEqualTypeOf<{ id: string }[] | null>();
  expectTypeOf<Awaited<ReturnType<typeof api.viewer>>>().branded.toEqualTypeOf<{ viewer: { id: string } }>();
  expectTypeOf(api.request('/x', {})).toEqualTypeOf<Promise<ProviderResponse>>();
  expectTypeOf<Awaited<ReturnType<ReturnType<typeof client<typeof notion>>['pages']['markdown']>>>().branded.toEqualTypeOf<{ markdown: string; truncated: boolean }>();
  expectTypeOf<Parameters<ReturnType<typeof client<typeof encharge>>['people']['create']>[0]>().branded.toEqualTypeOf<{ people: unknown[] }>();
  const hubspotTickets = withScopes(hubspot, ['tickets']);
  expectTypeOf(hubspotTickets.id).toEqualTypeOf<'hubspot'>();
  expectTypeOf(hubspotTickets.scopes.default).toEqualTypeOf<readonly string[]>();
  const keyedEntry = defineProvider({ id: 'ke', name: 'KE', auth: [{ kind: 'oauth2', authorizeUrl: 'https://k.test/a', tokenUrl: 'https://k.test/t', headers: { 'x-k': '{appKey}' } }], http: { baseUrl: 'https://k.test', headers: { 'x-k': '{appKey}' } } });
  const oauthOnlyKeyed = defineProvider({ id: 'ok', name: 'OK', auth: [{ kind: 'oauth2', authorizeUrl: 'https://k.test/a', tokenUrl: 'https://k.test/t', headers: { 'x-k': '{appKey}' } }], http: { baseUrl: 'https://k.test' } });
  const tokenOnlyKeyed = defineProvider({ id: 'tk', name: 'TK', fields: [{ name: 's', title: 'S', secret: true }], auth: [{ kind: 'token', request: { url: 'https://k.test/t', body: { s: '{s}', k: '{appKey}' } } }], http: { baseUrl: 'https://k.test' } });
  const scopedA = defineProvider({ id: 'sa', name: 'SA', auth: [{ kind: 'oauth2', authorizeUrl: 'https://a.test/a', tokenUrl: 'https://a.test/t' }], scopes: { default: ['r'], sets: { extra: ['e'] } }, http: { baseUrl: 'https://a.test' }, operations: { 'a.get': { path: '/a', result: { a: 'string' } } } });
  const scopedB = defineProvider({ id: 'sb', name: 'SB', auth: [{ kind: 'oauth2', authorizeUrl: 'https://b.test/a', tokenUrl: 'https://b.test/t' }], scopes: { default: ['r'], sets: { extra: ['e'] } }, http: { baseUrl: 'https://b.test' }, operations: { 'b.get': { path: '/b', result: { b: 'string' } } } });
  const unionScoped = withScopes(scopedA as typeof scopedA | typeof scopedB, ['extra']);
  if (unionScoped.id === 'sa') expectTypeOf(unionScoped.operations['a.get'].path).toEqualTypeOf<'/a'>();
  expectTypeOf(scopedB.id).toEqualTypeOf<'sb'>();
  expectTypeOf(keyedEntry.id).toEqualTypeOf<'ke'>();
  expectTypeOf<AppKeyOption<typeof keyedEntry | typeof linear>>().toEqualTypeOf<{ appKey?: string | undefined }>();
  expectTypeOf<OAuthAppKeyOption<typeof keyedEntry | typeof linear>>().toEqualTypeOf<{ appKey?: string | undefined }>();
  void client(oauthOnlyKeyed, { token: 't' });
  void client(tokenOnlyKeyed, { token: 't', appKey: 'k' });
  void client(tokenOnlyKeyed, { token: 't' });

  // @ts-expect-error header JWT webhook must bind body via detached or bodyHash
  expectTypeOf<{ kind: 'jwt'; header: 'authorization'; algorithm: 'hs256' }>().toExtend<Webhook>();
  // @ts-expect-error unknown scope set name
  withScopes(hubspot, ['nonexistent']);
  // @ts-expect-error entry has no scope sets
  withScopes(linear, ['anything']);
  // @ts-expect-error an entry needs a base URL
  defineProvider({ id: 'bad', name: 'Bad', auth: [{ kind: 'key' }], http: {} });
  // @ts-expect-error an entry needs at least one sign-in
  defineProvider({ id: 'bad', name: 'Bad', auth: [], http: { baseUrl: 'https://x.test' } });
  // @ts-expect-error OAuth 2 token never goes in query
  defineProvider({ id: 'bad', name: 'Bad', auth: [{ kind: 'oauth2', authorizeUrl: 'https://x.test/a', tokenUrl: 'https://x.test/t', send: { query: { k: '{token}' } } }], http: { baseUrl: 'https://x.test' } });
  // @ts-expect-error unknown sign-in kind
  signInWith(acme, 'token');
  // @ts-expect-error missing required param
  void api.issues.list({});
  // @ts-expect-error enum value must match
  void api.issues.list({ teamId: '1', state: 'invalid' });

  const key = signInWith(attio, 'key');
  const oauth = signInWith(acme, 'oauth2');
  const s2s = signInWith(zoom, 'token');
  const oauthClient: OAuthClient<typeof linear> = { clientId: 'id', clientSecret: 'sec' };
  const grant: Grant = { accessToken: 'a', refreshToken: 'r', expiresAt: null };
  const setup = { baseUrl: 'https://app.test/api', store: postgresStore(query), keys: postgresKeys(query),
    keySource: keySource({ 1: 'A'.repeat(44) }), user: () => Promise.resolve(owner), returnTo: '/', onRevokeFailed: () => undefined };
  const publicClient = { client: { clientId: 'public' } };
  const app: Integrations = integrations({
    ...setup, entries: [linear, brevo, everhour, firecrawl, grain, zernio],
    oauth: { linear: { client: oauthClient }, brevo: publicClient, everhour: publicClient, firecrawl: publicClient, grain: publicClient, zernio: publicClient },
  });
  // @ts-expect-error a public sign-in alongside Linear does not make the Linear client public
  integrations({ ...setup, entries: [brevo, linear], oauth: { brevo: publicClient, linear: publicClient } });
  const keys: Keys = redisKeys(redis);
  const cp: Checkpoint | null = null;
  const clientCp: ClientCheckpoint | null = cp;
  expectTypeOf<ConnectAccount>().toEqualTypeOf<VaultAccount>();
  expectTypeOf<FirefliesTranscript['id']>().toEqualTypeOf<string>();
  expectTypeOf<Pick<ClientOptions, 'foreignFetch'>>().toEqualTypeOf<{ foreignFetch?: typeof fetch | undefined }>();
  expectTypeOf<{ foreignFetch: undefined }>().toExtend<Pick<ClientOptions, 'foreignFetch'>>();
  return [clientCp,
    startConnect(key), finishConnect<typeof key>(key, { secret: { apiKey: 'k' } }),
    startConnect(s2s), authorizeUrl(oauth, { clientId: 'id', redirectUri: 'https://app.test/cb', scopes: [], state: 's' }),
    exchangeCode(oauth, oauthClient, { code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v' }),
    refreshGrant(oauth, oauthClient, 'r'), revokeGrant(linear, { client: oauthClient, accessToken: 'a' }),
    tokenSource(s2s, { secret: { clientSecret: 's' }, values: { accountId: 'a', clientId: 'c' } }),
    accessToken({ vault: {} as Vault, secrets: postgresStore(query).connections, connectionId: 'c1', provider: linear, withLock, refresh: () => Promise.resolve(grant) }),
    app.open(linear, 'c1', owner), app.open(linear, 'c1', owner, { minIntervalMs: 100 }), app.disconnect('c1', owner),
    sync({ client: api, operation: 'issues.list', args: { teamId: '1' }, from: cp, lock: withLock, key: 'k', until: Date.now() + 1000, onPage: page => { expectTypeOf(page.raw).toEqualTypeOf<unknown[]>(); return Promise.resolve(); } }),
    expectTypeOf(api.walk('issues.list', { teamId: '1' })).toExtend<AsyncGenerator<{ raw: unknown[] }>>(),
    [catalogueSource(acme, { issues: { operation: 'issues.list' } }), catalogueSource(linear, {})] satisfies readonly Source[],
    verifyWebhook, challengeAnswer, deliveryId, readCappedBody, fakeProvider, fakeFetch, fakeDelivery,
    listProviders, connectPath, connectKey, readLanding, controlOf, wordsFor, keys, {} as Vault, {} as Entry,
  ];
}

declare const text: string;
declare const texts: string[];
declare const everyEntry: Entry;
declare const ownCrm: CrmShape<'contacts' | 'deals'>;
declare const reader: CrmReader;
declare const writer: CrmWriter;
declare const base: Pick<Parameters<typeof syncWorker>[0], 'app' | 'store' | 'query'>;

function checkNames() {
  const issues = catalogueSource(acme, { issues: { operation: 'issues.list', args: { teamId: '1', limit: 5 }, stable: true } });
  expectTypeOf<keyof typeof issues.streams>().toEqualTypeOf<'issues'>();
  // @ts-expect-error no such operation
  catalogueSource(acme, { issues: { operation: 'issue.list' } });
  // @ts-expect-error an operation that is not paged
  catalogueSource(acme, { issues: { operation: 'issues.get' } });
  // @ts-expect-error a filter the operation does not have
  catalogueSource(acme, { issues: { operation: 'issues.list', args: { team: '1' } } });
  // @ts-expect-error a value the filter does not take
  catalogueSource(acme, { issues: { operation: 'issues.list', args: { state: 'done' } } });
  // What the compiler knows only as text still compiles, and is checked as the app runs.
  catalogueSource(acme, { issues: { operation: text, args: { team: '1' } } });
  // So does a call that names its own type arguments, which leaves none to infer.
  expectTypeOf(catalogueSource<typeof acme>(acme, { issues: { operation: 'issues.list', args: { teamId: '1' } } })).toExtend<Source<typeof acme>>();
  expectTypeOf(crmRecord<'contacts'>(text, 'contacts', {})).toEqualTypeOf<CrmContact>();
  expectTypeOf(catalogueSource(everyEntry, { issues: { operation: 'issues.list', args: { team: '1' } } })).toExtend<Source>();

  const worker = syncWorker({ ...base, sources: [issues, hubspotCrm()], onChanges: ({ provider, stream, records }) => {
    expectTypeOf(provider).toEqualTypeOf<'acme' | 'hubspot'>();
    expectTypeOf(stream).toEqualTypeOf<'issues' | CrmStream | CustomStream>();
    // The stream says which provider it is of.
    if (stream !== 'issues') for (const { raw } of records) crmRecord(provider, stream, raw);
    // @ts-expect-error neither source has it
    if (stream === 'invoices') return Promise.resolve();
    return Promise.resolve();
  } });
  void worker.enable('c1', owner, { streams: ['issues', 'contacts'], args: { issues: { teamId: '1' } } });
  void worker.enable('c1', owner, { streams: texts });
  void worker.syncNow('c1', owner, texts);
  void worker.restart('c1', owner, text);
  // A stream that has left the sources is stopped by its name.
  void worker.disable('c1', owner, ['tickets']);
  // A kind of record that one account made is named after it.
  void worker.enable('c1', owner, { streams: ['contacts', 'custom:2-7'], omit: { 'custom:2-7': ['price'] } });
  // @ts-expect-error only a source that has such kinds takes one
  void syncWorker({ ...base, sources: [issues] }).enable('c1', owner, { streams: ['custom:2-7'] });
  // @ts-expect-error no such stream
  void worker.enable('c1', owner, { streams: ['issues', 'contact'] });
  // @ts-expect-error no such stream to filter
  void worker.enable('c1', owner, { args: { issue: { teamId: '1' } } });
  void worker.enable('c1', owner, { omit: { contacts: ['Phone'] } });
  // @ts-expect-error no such stream to switch fields off in
  void worker.enable('c1', owner, { omit: { contact: ['Phone'] } });
  // A kind of record that has left the sources is erased by its name.
  void worker.remove('c1', owner, ['tickets']);
  // @ts-expect-error no such stream
  void worker.syncNow('c1', owner, ['contact']);
  // @ts-expect-error no such stream
  void worker.restart('c1', owner, 'contact');
  // @ts-expect-error no such stream
  void worker.confirmDeletions('c1', owner, 'contact', 1);
  // An app that wrote its own function for any change, or keeps its sources in a list, goes on as it was.
  void syncWorker({ ...base, sources: [issues], onChanges: async (change: SyncChange) => { await Promise.resolve(change); } });
  void syncWorker({ ...base, sources: [issues] as readonly Source[], onChanges: ({ stream }) => { expectTypeOf(stream).toEqualTypeOf<string>(); return Promise.resolve(); } }).enable('c1', owner, { streams: ['any'] });

  expectTypeOf(crmRecord('hubspot', 'contacts', {})).toEqualTypeOf<CrmContact>();
  expectTypeOf(crmRecord(text, 'contacts', {})).toEqualTypeOf<CrmContact>();
  expectTypeOf(crmRecord(ownCrm, 'deals', {})).toEqualTypeOf<CrmDeal>();
  expectTypeOf(crmRecord(ownCrm, 'deals', {}, { tier: 'Tier' }).custom).toEqualTypeOf<Record<'tier', unknown>>();
  expectTypeOf(crmRecord('hubspot', 'custom:2-7', {}, { price: 'price' })).toEqualTypeOf<CrmObject & { custom: Record<'price', unknown> }>();
  expectTypeOf(crmCreate('hubspot', 'contacts', writer, { firstName: 'Ana', emails: ['a@b.test'], addresses: [{ city: 'Lisboa' }], custom: { tier: 1 } })).toEqualTypeOf<Promise<{ id: string }>>();
  void crmUpdate(text, 'deals', writer, '7', { status: 'won', closeDate: null });
  // @ts-expect-error a contact has no name of one part
  void crmCreate('hubspot', 'contacts', writer, { name: 'Ana' });
  // @ts-expect-error the time of a change is the CRM's to say
  void crmUpdate('hubspot', 'contacts', writer, '7', { updatedAt: null });
  void crmForm(text, 'deals', reader);
  // @ts-expect-error a note is not written
  void crmForm('hubspot', 'notes', reader);
  // @ts-expect-error a note is not written
  void crmCreate('hubspot', 'notes', writer, {});
  // @ts-expect-error no such CRM
  void crmCreate('hubspt', 'contacts', writer, {});
  void crmFields(text, 'deals', reader);
  void crmFields('salesforce', 'custom:Invoice__c', reader);
  void crmObjects('salesforcesandbox', reader);
  // @ts-expect-error a provider whose own kinds of record are not read
  void crmObjects('pipedrive', reader);
  // @ts-expect-error no such provider
  crmRecord('hubspoot', 'contacts', {});
  // @ts-expect-error no such provider, with fields too
  crmRecord('hubspoot', 'contacts', {}, { tier: 'tier' });
  // @ts-expect-error no such provider
  crmGaps('hubspoot', 'contacts', {});
  // @ts-expect-error no such provider
  void crmFields('hubspoot', 'contacts', reader);
  // @ts-expect-error a kind of record the app's own shape leaves out
  crmRecord(ownCrm, 'notes', {});
  // @ts-expect-error a shape says of every common field how it reads
  ({ streams: { owners: { name: 'unmapped' } } }) satisfies CrmShape<'owners'>;
}

test('public API types compile cleanly', () => {
  for (const check of [checkTypes, checkNames]) expect(typeof check).toBe('function');
  expect(acme.id).toBe('acme');
});
