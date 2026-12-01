import { expect, expectTypeOf, test } from 'vitest';
import { defineProvider, signInWith, type Entry } from './catalogue.js';
import { aircall } from './catalogue/aircall.js';
import { attio } from './catalogue/attio.js';
import { deel } from './catalogue/deel.js';
import { intercom } from './catalogue/intercom.js';
import { metabase } from './catalogue/metabase.js';
import { paypal } from './catalogue/paypal.js';
import { zoom } from './catalogue/zoom.js';
import { client, type Client, type ProviderResponse, type RequestOptions } from './client.js';
import { finishConnect } from './connect.js';
import type { WithLock } from './credentials.js';
import { refreshGrant, revokeGrant, tokenSource } from './oauth.js';
import { sync } from './sync.js';

// A fake provider, pure data: its client's types are inferred from this literal.
const acme = defineProvider({
  id: 'acme', name: 'Acme Tasks', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test/v1' },
  paging: { cursor: { kind: 'cursor', next: 'meta.next', send: { query: 'cursor' } } },
  operations: {
    'issues.list': {
      method: 'GET', path: '/teams/{teamId}/issues', paging: 'cursor', records: 'data.items',
      params: {
        teamId: { in: 'path', type: 'string', required: true },
        state: { in: 'query', type: 'string', enum: ['open', 'closed'] },
        limit: { in: 'query', type: 'integer' },
      },
      result: { data: { items: [{ id: 'string', title: 'string', 'labels?': ['string'] }] }, meta: { 'next?': 'string' } },
    },
    'issues.get': {
      path: '/issues/{id}', notFound: 'null', params: { id: { in: 'path', type: 'string', required: true } },
      result: { id: 'string', 'assignee?': 'string', raw: 'unknown' },
    },
    'issues.create': {
      method: 'POST', path: '/issues',
      params: {
        title: { in: 'body', type: 'string', required: true },
        labels: { in: 'body', type: ['string'] },
        estimate: { in: 'body', type: { points: 'integer', 'unit?': 'string' } },
        parent: { in: 'body', type: 'string', nullable: true },
        from: { in: 'header', type: 'string' },
      },
      result: { id: 'string', url: 'string' },
    },
    // The records path reads `a.b` as one key before it reads `a` then `b`.
    'events.list': { path: '/events', paging: 'cursor', records: 'a.b',
      result: { 'a.b': [{ whole: 'string' }], a: { b: [{ split: 'string' }] } } },
    // Without `records`, a paged operation yields each page whole, as its `result` says.
    'pages.all': { path: '/pages', paging: 'cursor', result: { n: 'integer', 'next?': 'string' } },
    // A records list under an optional key is named without its `?`.
    'members.list': { path: '/members', paging: 'cursor', records: 'data.members', result: { 'data?': { 'members?': [{ id: 'string' }] } } },
    // A records list inside a list's element, by its index.
    'items.list': { path: '/items', paging: 'cursor', records: 'data.boards.0.page.items', result: { data: { boards: [{ page: { items: [{ id: 'integer' }] } }] } } },
    // A records list that is itself a list's element, by its index at the path's end.
    'nested.list': { path: '/nested', paging: 'cursor', records: 'pages.0', result: { pages: [[{ id: 'string' }]] } },
    // An index that is not canonical names no element, as the client reads it: the path is refused.
    'padded.list': { path: '/padded', paging: 'cursor', records: 'boards.01.items', result: { boards: [{ items: [{ id: 'integer' }] }] } },
    // A list at the answer's top level is the records themselves.
    'builds.list': { path: '/builds', paging: 'cursor', result: [{ id: 'string', 'number?': 'integer' }] },
    user: { path: '/user' },
    // An empty 204 answers null, whatever the result.
    'rooms.list': { path: '/rooms', noContent: 'null', result: [{ id: 'string' }] },
    viewer: {
      kind: 'read', graphql: 'query Viewer($first: Int) { viewer { id name teams(first: $first) { nodes { id } } } }',
      params: { first: { in: 'variables', type: 'integer' } },
      result: { viewer: { id: 'string', name: 'string', teams: { nodes: [{ id: 'string' }] } } },
    },
  },
});

type Issue = { id: string; title: string; labels?: string[] };
type Yielded<G> = G extends AsyncGenerator<infer I, unknown> ? I : never;
declare const api: Client<typeof acme>;
declare const withLock: WithLock;
declare const anyApi: Client<Entry>;

// Never called: the types are the test. `branded` compares a shape's two halves (required and optional keys) as one type.
function typed() {
  expectTypeOf<Yielded<ReturnType<typeof api.issues.list>>>().branded.toEqualTypeOf<Issue>();
  expectTypeOf(api.issues.list({ teamId: 'T1' })).toEqualTypeOf<AsyncGenerator<Yielded<ReturnType<typeof api.issues.list>>, void, undefined>>();
  expectTypeOf<Yielded<ReturnType<typeof api.events.list>>>().branded.toEqualTypeOf<{ whole: string }>();
  expectTypeOf<Yielded<ReturnType<typeof api.members.list>>>().branded.toEqualTypeOf<{ id: string }>();
  expectTypeOf<Yielded<ReturnType<typeof api.items.list>>>().branded.toEqualTypeOf<{ id: number }>();
  expectTypeOf<Yielded<ReturnType<typeof api.nested.list>>>().branded.toEqualTypeOf<{ id: string }>();
  expectTypeOf<Yielded<ReturnType<typeof api.padded.list>>>().toEqualTypeOf<unknown>();
  expectTypeOf<Yielded<ReturnType<typeof api.pages.all>>>().branded.toEqualTypeOf<{ n: number; next?: string }>();
  expectTypeOf<Yielded<ReturnType<typeof api.builds.list>>>().branded.toEqualTypeOf<{ id: string; number?: number }>();
  expectTypeOf<Awaited<ReturnType<typeof api.issues.get>>>().branded.toEqualTypeOf<{ id: string; assignee?: string; raw: unknown } | null>();
  expectTypeOf<Awaited<ReturnType<typeof api.rooms.list>>>().branded.toEqualTypeOf<{ id: string }[] | null>();
  expectTypeOf<Awaited<ReturnType<typeof api.issues.create>>>().branded.toEqualTypeOf<{ id: string; url: string }>();
  expectTypeOf<Awaited<ReturnType<typeof api.viewer>>>()
    .branded.toEqualTypeOf<{ viewer: { id: string; name: string; teams: { nodes: { id: string }[] } } }>();
  // `branded` compares about two levels down, so the deeper part is compared again from where it starts.
  expectTypeOf<Awaited<ReturnType<typeof api.viewer>>['viewer']['teams']>().branded.toEqualTypeOf<{ nodes: { id: string }[] }>();
  expectTypeOf(api.user()).toEqualTypeOf<Promise<unknown>>();
  expectTypeOf(api.json('/self')).toEqualTypeOf<Promise<unknown>>();
  // The raw calls' option and answer types come from `./client`, as `client` itself does.
  expectTypeOf<Parameters<typeof api.request>[1]>().toEqualTypeOf<RequestOptions | undefined>();
  expectTypeOf(api.request('/self')).toEqualTypeOf<Promise<ProviderResponse>>();
  expectTypeOf<Parameters<typeof api.paginate>[0]>().toEqualTypeOf<'cursor'>();
  expectTypeOf<Parameters<Client<Entry>['paginate']>[0]>().toEqualTypeOf<string>();
  // `walk` takes a paged operation's id and yields its pages: the operation's own records, and what resumes after each.
  type Page = Yielded<ReturnType<typeof api.walk<'issues.list'>>>;
  expectTypeOf<Page['records'][number]>().branded.toEqualTypeOf<Issue>();
  expectTypeOf<Page['skipped']>().toEqualTypeOf<(string | null)[]>();
  expectTypeOf<Page['next']>().toEqualTypeOf<{ page: string | null; read?: number; seen?: string; first?: string; call?: string; since?: string | number;
    high?: string | number } | null>();
  expectTypeOf<Page['done']>().toEqualTypeOf<boolean>();
  expectTypeOf<Yielded<ReturnType<typeof api.walk<'builds.list'>>>['records'][number]>().branded.toEqualTypeOf<{ id: string; number?: number }>();
  expectTypeOf<Parameters<typeof api.walk>[0]>().toEqualTypeOf<'issues.list' | 'events.list' | 'pages.all' | 'members.list' | 'items.list'
    | 'nested.list' | 'padded.list' | 'builds.list'>();
  expectTypeOf<Parameters<Client<Entry>['walk']>[0]>().toEqualTypeOf<string>();
  // The README's example: an environment variable is a token as it is (a missing one is refused when a call needs it).
  expectTypeOf(client(attio, { token: process.env.ATTIO_KEY }).json('/self')).toEqualTypeOf<Promise<unknown>>();

  // No required parameter, no argument needed; an empty one, options and a nullable argument still work.
  void api.user({});
  void api.viewer();
  void api.issues.get({ id: 'I1' }, { signal: AbortSignal.timeout(1000) });
  // A paged operation reports each page's skipped records; an operation that pages nothing takes no such option.
  void api.issues.list({ teamId: 'T1' }, { onSkipped: (ids: (string | null)[]) => ids });
  // @ts-expect-error onSkipped is a paged operation's option
  void api.issues.get({ id: 'I1' }, { onSkipped: () => undefined });
  void api.issues.create({ title: 'Ship', estimate: { points: 3 }, parent: null });
  // @ts-expect-error id is a required path parameter, so the argument is too
  void api.issues.get();
  // @ts-expect-error teamId is a required path parameter
  void api.issues.list({ state: 'open' });
  // @ts-expect-error state is an enum
  void api.issues.list({ teamId: 'T1', state: 'merged' });
  // @ts-expect-error limit is an integer, not a string
  void api.issues.list({ teamId: 'T1', limit: '10' });
  // @ts-expect-error title is a required body parameter
  void api.issues.create({ labels: ['a'] });
  // @ts-expect-error estimate.points is required inside the nested body
  void api.issues.create({ title: 'x', estimate: { unit: 'h' } });
  // @ts-expect-error title is not nullable
  void api.issues.create({ title: null });
  // A header parameter is an argument.
  void api.issues.create({ title: 'Ship', from: 'ana@acme.test' });
  // @ts-expect-error from is a string header
  void api.issues.create({ title: 'Ship', from: 7 });
  // @ts-expect-error first is an integer variable
  void api.viewer({ first: 'five' });
  // An operation or a result field that is not declared is not there (asserted, since a read of it lints as unsafe).
  expectTypeOf(api.issues).not.toHaveProperty('delete');
  expectTypeOf<Awaited<ReturnType<typeof api.issues.create>>>().not.toHaveProperty('number');
  // @ts-expect-error a paging shape the entry does not declare
  void api.paginate('offset', '/issues');
  // A walk starts at the first page, or at a page's stored `next`; with no required argument, the argument may be left out.
  void api.walk('issues.list', { teamId: 'T1' }, { from: null, signal: AbortSignal.timeout(1000) });
  void api.walk('issues.list', { teamId: 'T1', state: 'open' }, { from: { page: 'c2' } });
  void api.walk('builds.list');
  void api.walk('pages.all', {}, { from: { page: '3', read: 40 } });
  // @ts-expect-error issues.get pages nothing
  void api.walk('issues.get', { id: 'I1' });
  // @ts-expect-error the entry has no such operation
  void api.walk('issues.delete');
  // @ts-expect-error teamId is a required path parameter
  void api.walk('issues.list', { state: 'open' });
  // @ts-expect-error state is an enum
  void api.walk('issues.list', { teamId: 'T1', state: 'merged' });
  // @ts-expect-error a stored value is the object a page yielded, never a bare cursor
  void api.walk('issues.list', { teamId: 'T1' }, { from: 'c2' });
  // @ts-expect-error onSkipped is the records method's: a walk's pages hold their skipped ids
  void api.walk('issues.list', { teamId: 'T1' }, { onSkipped: () => undefined });

  // `sync` takes a paged operation of the client's entry, its arguments as the walk takes them, and hands `onPage` the
  // operation's own records.
  const run = { client: api, from: null, lock: withLock, key: 'c1:issues', until: 0 };
  void sync({ ...run, operation: 'issues.list', args: { teamId: 'T1' }, onPage: async page => {
    expectTypeOf(page.records[0]).branded.toEqualTypeOf<Issue | undefined>();
    expectTypeOf(page.next).toEqualTypeOf<Page['next']>();
    expectTypeOf(page.done).toEqualTypeOf<boolean>();
    await Promise.resolve();
  } });
  void sync({ ...run, operation: 'builds.list', onPage: async ({ records: [build] }) => {
    expectTypeOf(build).branded.toEqualTypeOf<{ id: string; number?: number } | undefined>();
    await Promise.resolve();
  } });
  expectTypeOf(sync({ ...run, operation: 'builds.list', onPage: () => Promise.resolve() }))
    .toEqualTypeOf<Promise<{ next: Page['next']; done: boolean } | 'busy'>>();
  // @ts-expect-error issues.get pages nothing
  void sync({ ...run, operation: 'issues.get', args: { id: 'I1' }, onPage: () => Promise.resolve() });
  // @ts-expect-error the entry has no such operation
  void sync({ ...run, operation: 'issues.delete', onPage: () => Promise.resolve() });
  // @ts-expect-error teamId is a required path parameter, so the arguments are too
  void sync({ ...run, operation: 'issues.list', onPage: () => Promise.resolve() });
  // @ts-expect-error state is an enum
  void sync({ ...run, operation: 'issues.list', args: { teamId: 'T1', state: 'merged' }, onPage: () => Promise.resolve() });
  // @ts-expect-error a page's records are the operation's own
  void sync({ ...run, operation: 'builds.list', onPage: async (page: { records: Issue[] }) => { await Promise.resolve(page); } });
  // `onPage` may answer anything: a save that answers its query's result.
  void sync({ ...run, operation: 'builds.list', onPage: () => Promise.resolve({ rowCount: 1 }) });
  // Of a union of ids, each keeps its own arguments.
  const listed = (wide: boolean) => (wide ? { operation: 'issues.list' as const, args: { teamId: 'T1' } } : { operation: 'builds.list' as const });
  void sync({ ...run, ...listed(true), onPage: () => Promise.resolve() });
  const either = 'issues.list' as 'issues.list' | 'builds.list';
  // @ts-expect-error issues.list needs its teamId, whichever id the union holds
  void sync({ ...run, operation: either, onPage: () => Promise.resolve() });
  // On a client of an entry typed `Entry`, any id, arguments optional, records unknown.
  void sync({ ...run, client: anyApi, operation: 'any.list', onPage: async ({ records }) => {
    expectTypeOf(records).toEqualTypeOf<unknown[]>();
    await Promise.resolve();
  } });

  const base = { name: 'Bad', auth: [{ kind: 'key' }], http: { baseUrl: 'https://bad.test' } } as const;
  defineProvider({ ...base, id: 'bad', paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } }, operations: {
    // @ts-expect-error {id} is in the path but not declared as a path parameter
    get: { path: '/things/{id}', params: { other: { in: 'query', type: 'string' } } },
    // @ts-expect-error {id} is a path parameter, but not a required one
    find: { path: '/things/{id}', params: { id: { in: 'path', type: 'string' } } },
    // @ts-expect-error the entry declares no paging shape `offset`
    list: { path: '/things', paging: 'offset' },
    all: { path: '/things', paging: 'cursor' },
  } });
  // The client's own calls cannot be an operation's first segment; a prefix can.
  defineProvider({ ...base, id: 'reserved', operations: {
    // @ts-expect-error json is the client's own call
    json: { path: '/json' },
    // @ts-expect-error request is the client's own call
    'request.create': { method: 'POST', path: '/requests' },
    // @ts-expect-error paginate is the client's own call
    'paginate.all': { path: '/all' },
    // @ts-expect-error walk is the client's own call
    walk: { path: '/walk' },
    // @ts-expect-error walk is the client's own call
    'walk.all': { path: '/all' },
    // @ts-expect-error an object with a `then` is a thenable: `await client(...)` would call it
    then: { path: '/then' },
  } });
  defineProvider({ ...base, id: 'prefixed', operations: {
    'requests.create': { method: 'POST', path: '/requests' }, 'pages.markdown': { path: '/pages' }, jsonish: { path: '/jsonish' }, 'walks.list': { path: '/walks' },
    'then.later': { path: '/later' },
  } });
}

// A plain field with a default may be left out of `values`; the result still holds it, as a string.
async function defaults(accessToken: string) {
  const { values } = await finishConnect(signInWith(intercom, 'key'), { secret: { accessToken }, fetch });
  expectTypeOf(values.apiHost).toEqualTypeOf<string>();
  await finishConnect(signInWith(intercom, 'key'), { secret: { accessToken }, values: { apiHost: 'api.eu.intercom.io' }, fetch });
  // @ts-expect-error a plain field without a default (Aircall's apiId) still requires `values`
  await finishConnect(aircall, { secret: { apiToken: accessToken }, fetch });
  // @ts-expect-error a misspelt field is no plain field of Intercom
  await finishConnect(signInWith(intercom, 'key'), { secret: { accessToken }, values: { apiHots: 'x' }, fetch });
}

// The headers naming a saved value go on every call of an app's client: no option leaves them out.
function savedHeaders() {
  // @ts-expect-error leaving saved headers out is identify's own request, never an app's option
  client(acme, { token: 't', beforeSave: true });
}

// Intercom's OAuth 2 connection keeps its region: a refresh takes `values: { appHost }`, required.
async function region(refreshToken: string) {
  const app = { clientId: 'c', clientSecret: 's' };
  await refreshGrant(intercom, app, refreshToken, { values: { appHost: 'app.intercom.com' } });
  // @ts-expect-error a misspelt field is no plain field of Intercom's OAuth 2 sign-in
  await refreshGrant(intercom, app, refreshToken, { values: { appHots: 'app.intercom.com' } });
  // @ts-expect-error `appHost` is required: a refresh fills the authorize URL with it
  await refreshGrant(intercom, app, refreshToken, { values: {} });
  // @ts-expect-error `values` is required on a refresh
  await refreshGrant(intercom, app, refreshToken);
}

// Deel's refresh sends the app's redirect URI again: a refresh takes `redirectUri`, required.
async function repeated(refreshToken: string) {
  const app = { clientId: 'c', clientSecret: 's' };
  await refreshGrant(deel, app, refreshToken, { redirectUri: 'https://app.test/callback' });
  // @ts-expect-error `redirectUri` is required: Deel checks it on a refresh
  await refreshGrant(deel, app, refreshToken);
  // @ts-expect-error `redirectUri` is required: Deel checks it on a refresh
  await refreshGrant(deel, app, refreshToken, {});
}

// A token entry's finish is a form's: its secret fields, its plain fields unless each has a default, `fetch` optional.
async function tokenFinish(clientSecret: string, password: string, host: string, username: string) {
  // @ts-expect-error Zoom's account and client ids have no default, so `values` is required
  await finishConnect(zoom, { secret: { clientSecret }, fetch });
  const { secret } = await finishConnect(zoom, { secret: { clientSecret }, values: { accountId: 'a', clientId: 'c' }, fetch });
  expectTypeOf(secret).toEqualTypeOf<Readonly<Record<'clientSecret', string>>>();
  await finishConnect(metabase, { secret: { password }, values: { host, username } });
  await finishConnect(paypal, { secret: { clientSecret }, values: { clientId: 'c' } });
}

// The app's client id goes with an OAuth 2 sign-in whose headers name it, never with the key, and is a string.
const clientIds = () => {
  // @ts-expect-error Deel's OAuth 2 calls carry `x-client-id`: the client needs the app's client id
  client(deel, { token: 't' });
  client(deel, { token: 't', clientId: 'app' });
  client(signInWith(deel, 'key'), { token: 't' });
  // @ts-expect-error a key sign-in has no OAuth client
  client(signInWith(deel, 'key'), { token: 't', clientId: 'app' });
  // @ts-expect-error a client id is a string
  client(deel, { token: 't', clientId: 7 });
  // An entry typed `Entry` may take one.
  client(deel as Entry, { token: 't', clientId: 'app' });
};

// The app's own key goes with an entry whose templates name `{appKey}`, on every step that sends them, and with no other.
const appKeys = async () => {
  const keyed = defineProvider({ id: 'keyed', name: 'Keyed', fields: [{ name: 'grantToken', title: 'Grant token', secret: true }],
    auth: [{ kind: 'key', send: { header: 'x-grant' } }], http: { baseUrl: 'https://api.keyed.test', headers: { 'x-app-secret': '{appKey}' } } });
  const minted = defineProvider({ id: 'minted', name: 'Minted', fields: [{ name: 'syncToken', title: 'Sync token', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://api.minted.test/login', body: { password: '{syncToken}', devKey: '{appKey}' } } }],
    http: { baseUrl: 'https://api.minted.test' } });
  // @ts-expect-error e-conomic's calls carry the app's own key: the client needs it
  client(keyed, { token: 't' });
  client(keyed, { token: 't', appKey: 'app' });
  // @ts-expect-error an app's key is a string
  client(keyed, { token: 't', appKey: 7 });
  // @ts-expect-error a token request whose body names it needs it too
  await finishConnect(minted, { secret: { syncToken: 's' } });
  await finishConnect(minted, { secret: { syncToken: 's' }, appKey: 'app' });
  // @ts-expect-error so does its token source
  tokenSource(minted, { secret: { syncToken: 's' } });
  tokenSource(minted, { secret: { syncToken: 's' }, appKey: 'app' });
  // @ts-expect-error an entry that names none takes none
  client(deel, { token: 't', clientId: 'app', appKey: 'app' });
  // @ts-expect-error nor does its revoke
  await revokeGrant(deel, { client: { clientId: 'c', clientSecret: 's' }, appKey: 'app' });
  // An entry typed `Entry` may take one.
  client(keyed as Entry, { token: 't', appKey: 'app' });
  // A union whose members differ may take one, as the member chosen at run time may name it, or leave it out.
  const bare = defineProvider({ ...keyed, id: 'bare', http: { baseUrl: 'https://api.bare.test' } });
  const either = Date.now() % 2 === 0 ? keyed : bare;
  client(either, { token: 't', appKey: 'app' });
  client(either, { token: 't' });
  // A union whose every member names it needs it.
  const both = Date.now() % 2 === 0 ? keyed : defineProvider({ ...keyed, id: 'keyed2' });
  // @ts-expect-error each member's calls carry the app's own key
  client(both, { token: 't' });
};

test('defineProvider keeps an entry with operations', () => {
  expect(appKeys).toBeTypeOf('function');
  expect(clientIds).toBeTypeOf('function');
  expect(repeated).toBeTypeOf('function');
  expect(defaults).toBeTypeOf('function');
  expect(tokenFinish).toBeTypeOf('function');
  expect(region).toBeTypeOf('function');
  expect(savedHeaders).toBeTypeOf('function');
  expect(acme.id).toBe('acme');
  expect(typed).toBeTypeOf('function');
});

test("a download's method answers the platform Response, or null with notFound; a segments path value is a string", () => {
  const stored = defineProvider({ id: 'stored', name: 'Stored', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.stored.test' },
    operations: {
      'objects.download': { path: '/object/{path}', result: 'bytes', params: { path: { in: 'path', type: 'string', required: true, segments: true } } },
      'items.download': { path: '/items/{id}', result: 'bytes', notFound: 'null', params: { id: { in: 'path', type: 'string', required: true } } },
    } });
  const api = client(stored, { token: 'k' });
  expectTypeOf(api.objects.download).toBeCallableWith({ path: 'a/b' });
  // @ts-expect-error a segments path value is a string
  expectTypeOf(api.objects.download).toBeCallableWith({ path: 1 });
  expectTypeOf(api.objects.download).returns.toEqualTypeOf<Promise<Response>>();
  expectTypeOf(api.items.download).returns.toEqualTypeOf<Promise<Response | null>>();
  expect(api.objects.download).toBeTypeOf('function');
});

test("a multipart file part takes a Blob, a File included, and nothing else", () => {
  const parted = defineProvider({ id: 'parted', name: 'Parted', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.parted.test' },
    operations: { 'files.create': { method: 'POST', path: '/files', multipart: true,
      params: { file: { in: 'form', type: 'bytes', required: true }, name: { in: 'form', type: 'string' } } } } });
  const api = client(parted, { token: 'k' });
  expectTypeOf(api.files.create).toBeCallableWith({ file: new Blob(['x']) });
  expectTypeOf(api.files.create).toBeCallableWith({ file: new File(['x'], 'x.txt'), name: 'x' });
  // @ts-expect-error a file part is a Blob, never a string
  expectTypeOf(api.files.create).toBeCallableWith({ file: 'x' });
  // @ts-expect-error nor a byte array
  expectTypeOf(api.files.create).toBeCallableWith({ file: new Uint8Array([1]) });
});
