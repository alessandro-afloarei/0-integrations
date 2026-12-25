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
import type { FirefliesTranscript } from './fireflies/fireflies.js';
import { integrations, type Integrations, type Owner } from './handler.js';
import { authorizeUrl, exchangeCode, refreshGrant, revokeGrant, tokenSource, type Grant, type OAuthClient } from './oauth.js';
import { postgresKeys, postgresStore, type Query } from './postgres.js';
import { redisKeys, type Command } from './redis.js';
import { connectKey, connectPath, controlOf, listProviders, readLanding, wordsFor } from './screen.js';
import { catalogueSource, sync, type Checkpoint, type Source } from './sync.js';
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

test('public API types compile cleanly', () => {
  expect(typeof checkTypes).toBe('function');
  expect(acme.id).toBe('acme');
});
