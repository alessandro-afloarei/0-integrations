import { createHmac, generateKeyPairSync, sign, verify, type KeyObject } from 'node:crypto';
import { inspect } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineProvider, type Entry } from './catalogue.js';
import { client, guardedFetch } from './client.js';
import { finishConnect, startConnect } from './connect.js';
import { ProviderHttpError } from './errors.js';
import { authorizeUrl, exchangeCode, refreshGrant, requestToken, revokeGrant, tokenSource } from './oauth.js';
import { sha256 } from './sigv4.js';
import { fakeDelivery, fakeFetch, fakeProvider, respondFrom } from './testing.js';
import { challengeAnswer, deliveryId, verifyWebhook, type WebhookRequest } from './webhooks.js';

// The real verify, counted: a key's refusal comes before any signature is checked.
vi.mock('node:crypto', async original => {
  const crypto = await original<typeof import('node:crypto')>();
  return { ...crypto, verify: vi.fn(crypto.verify) };
});

/** Every read of a caller's object, each plain object and list nested in it wrapped in a Proxy that counts, in order with
 * the secret reads (a secret path read, the token function called) and the requests the stub fetch received. */
function watcher(secretPaths: readonly string[]) {
  const secret = (path: string) => secretPaths.some(pattern => (pattern.endsWith('.*') ? path.startsWith(pattern.slice(0, -1)) : path === pattern));
  const phases: { reads: Map<string, number>; log: { path: string; secret: boolean }[] }[] = [{ reads: new Map(), log: [] }];
  const current = () => phases.at(-1) ?? { reads: new Map<string, number>(), log: [] };
  const note = (path: string, isSecret: boolean) => {
    current().reads.set(path, (current().reads.get(path) ?? 0) + 1);
    current().log.push({ path, secret: isSecret });
  };
  const proxies = new WeakMap<object, unknown>();
  const plain = (value: unknown): value is object => typeof value === 'object' && value !== null
    && [Object.prototype, Array.prototype, null].includes(Object.getPrototypeOf(value) as object | null);
  let requests = 0;
  const w = {
    wrap<T>(value: T, path: string): T {
      if (!plain(value)) return value;
      const known = proxies.get(value);
      if (known !== undefined) return known as T;
      const proxy = new Proxy(value, { get(target, key, receiver) {
        const at = `${path}.${String(key)}`;
        note(at, secret(at));
        return w.wrap(Reflect.get(target, key, receiver), at);
      } });
      proxies.set(value, proxy);
      return proxy;
    },
    /** The token function a client is given: each call a secret read. */
    token: () => { note('token()', true); return Promise.resolve('tok'); },
    fetch: (() => { requests += 1; return Promise.resolve(Response.json({ id: 'x', access_token: 'a', refresh_token: 'r', token_type: 'bearer', next: null })); }) as typeof fetch,
    /** A new call on the same objects: what one call may read is counted per call. */
    phase: () => { phases.push({ reads: new Map(), log: [] }); },
    verdict: () => ({
      twice: phases.flatMap(({ reads }) => [...reads].filter(([, count]) => count > 1).map(([path, count]) => `${path} ×${String(count)}`)),
      late: phases.flatMap(({ log }) => (log.some(read => read.secret) ? log.slice(log.findIndex(read => read.secret)) : [])
        .filter(read => !read.secret).map(read => read.path)),
      /** The last step's: a refusal is that step's own. */
      secrets: (phases.at(-1)?.log ?? []).filter(read => read.secret).map(read => read.path),
      requests,
    }),
  };
  return w;
}
type Watcher = ReturnType<typeof watcher>;

const keyed = defineProvider({ id: 'keyed', name: 'Keyed', fields: [{ name: 'region', title: 'Region' }, { name: 'apiKey', title: 'Key', secret: true }],
  auth: [{ kind: 'key', send: { header: 'x-auth', value: 'K {region} {apiKey}' } }],
  http: { baseUrl: 'https://api.keyed.test', headers: { 'x-region': '{region}' } }, identify: { request: { path: '/me' }, id: 'id' },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } }, posted: { kind: 'cursor', next: 'next', send: { body: 'cursor' } } },
  operations: { 'items.create': { kind: 'write', method: 'POST', path: '/items', params: { item: { in: 'body', type: { name: 'string', tags: ['string'] }, required: true } } },
    'items.list': { path: '/items', paging: 'cursor', params: { q: { in: 'query', type: 'string' } } } } });
const named = defineProvider({ id: 'named', name: 'Named', fields: [{ name: 'apiKey', title: 'Key', secret: true }],
  auth: [{ kind: 'key', send: { header: 'bad name' } }], http: { baseUrl: 'https://api.named.test' }, identify: { request: { path: '/me' } } });
const oauthBase = { id: 'hosted', name: 'Hosted', scopes: { default: ['a'] }, fields: [{ name: 'sub', title: 'Sub' }],
  http: { baseUrl: 'https://{sub}.hosted.test/api', host: '*.hosted.test', headers: { 'x-client-id': '{clientId}' } },
  identify: { request: { path: '/me' }, id: 'id' } } as const;
const oauthAuth = { kind: 'oauth2', authorizeUrl: 'https://{sub}.hosted.test/authorize', tokenUrl: 'https://{sub}.hosted.test/token' } as const;
const hosted = defineProvider({ ...oauthBase, auth: [oauthAuth], revoke: { url: 'https://{sub}.hosted.test/revoke', token: ['refresh', 'access'] } });
const repeating = defineProvider({ ...oauthBase, auth: [{ ...oauthAuth, repeat: ['redirect_uri'] }] });
const signing = defineProvider({ ...oauthBase, http: { ...oauthBase.http, headers: { 'x-sub': '{sub}' } }, auth: [oauthAuth],
  revoke: { client: { url: 'https://{sub}.hosted.test/revoke', body: { token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' }, token: 'access' } } });
const badlyHeaded = defineProvider({ ...signing, http: { ...signing.http, headers: { 'bad name': 'v' } } });
const requesting = defineProvider({ ...oauthBase, auth: [{ ...oauthAuth, send: { header: 'authorization', value: 'R {sub} {token}' } }],
  revoke: { request: { method: 'POST', path: '/revoke' } } });
const tokenFields = [{ name: 'region', title: 'Region' }, { name: 'clientSecret', title: 'Secret', secret: true }] as const;
const minted = defineProvider({ id: 'minted', name: 'Minted', fields: tokenFields,
  auth: [{ kind: 'token', request: { url: 'https://auth.minted.test/token', body: { secret: '{clientSecret}', region: '{region}' } } }],
  http: { baseUrl: 'https://api.minted.test', headers: { 'x-region': '{region}' } }, identify: { request: { path: '/me' }, id: 'id' } });
const mintedHeaded = defineProvider({ ...minted, http: { ...minted.http, headers: { 'bad name': 'v' } } });
const kept = defineProvider({ ...minted, save: { account: 'id' }, http: { baseUrl: 'https://api.minted.test/accounts/{account}' } });
const regional = defineProvider({ id: 'regional', name: 'Regional', fields: [{ name: 'sub', title: 'Sub' }, { name: 'region', title: 'Region' }, { name: 'apiKey', title: 'Key', secret: true }],
  auth: [{ kind: 'key', send: { header: 'x-auth' } }], http: { baseUrl: 'https://{sub}.regional.test', host: '*.regional.test', headers: { 'x-region': '{region}' } },
  identify: { request: { path: '/me' } } });
/** A plain field that may be left blank: its whole-value header is then not sent. */
const tenancy = defineProvider({ id: 'tenancy', name: 'Tenancy', fields: [{ name: 'apiKey', title: 'Key', secret: true }, { name: 'orgId', title: 'Organization', optional: true }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }], http: { baseUrl: 'https://api.tenancy.test', headers: { 'x-org-id': '{orgId}' } }, identify: { request: { path: '/me' }, id: 'id' } });
/** An OAuth 2 entry whose one plain field is optional: every call may leave `values` out. */
const parented = defineProvider({ id: 'parented', name: 'Parented', fields: [{ name: 'orgId', title: 'Organization', optional: true }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.parented.test/authorize', tokenUrl: 'https://auth.parented.test/token' }], scopes: { default: [] },
  revoke: { url: 'https://auth.parented.test/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.parented.test', headers: { 'x-org-id': '{orgId}' } }, identify: { request: { path: '/me' }, id: 'id' } });
/** Values whose optional field answers a value on its first read and blank after: one read decides presence and value. */
const fickle = () => { let reads = 0; return { get orgId() { reads += 1; return reads === 1 ? 'org-1' : ''; } }; };
/** The stub fetch, keeping the `x-org-id` each request sent. */
const orgSent = (w: Watcher, sent: (string | null)[]) => (async (input: Request) => { sent.push(input.headers.get('x-org-id')); return w.fetch(input); }) as typeof fetch;

const onBase = defineProvider({ ...keyed, http: { ...keyed.http, bases: { upload: 'https://upload.keyed.test/v1', templated: 'https://upload.keyed.test/{region}' } },
  operations: { 'files.get': { base: 'upload', path: '/files/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string' } } } });
const stored = defineProvider({ ...keyed, operations: { 'objects.download': { path: '/object/{path}', result: 'bytes',
  params: { path: { in: 'path', type: 'string', required: true, segments: true } } } } });
const redirected = defineProvider({ ...stored, http: { ...stored.http, headers: { 'x-region': '{region}' } },
  operations: { ...stored.operations, 'objects.export': { method: 'POST', kind: 'read', path: '/export/{path}', result: 'bytes',
    params: { path: { in: 'path', type: 'string', required: true } } } } });
const queriedDownloads = defineProvider({ ...redirected, auth: [{ kind: 'key', send: { query: { api_key: '{apiKey}' } } }] });
type Downloads = { objects: { download: (args: unknown) => Promise<unknown>; export: (args: unknown) => Promise<unknown> } };
const SIGNED = 'https://signed.keyed.test/b.bin?sig=s';
const uploads = defineProvider({ ...keyed, http: { ...keyed.http, headers: { 'x-region': '{region}', 'content-type': 'application/json' } },
  operations: { 'files.create': { method: 'POST', path: '/files', multipart: true, result: { id: 'string' },
    params: { name: { in: 'form', type: 'string', required: true }, file: { in: 'form', type: 'bytes', required: true } } } } });
type Uploads = { files: { create: (args: unknown) => Promise<unknown> } };
const rawly = defineProvider({ ...keyed, operations: { 'objects.create': { method: 'POST', kind: 'write', path: '/object/{path}', result: { id: 'string' },
  params: { path: { in: 'path', type: 'string', required: true, segments: true }, file: { in: 'body', type: 'bytes', required: true } } } } });
const guarded = defineProvider({ ...keyed, operations: { 'objects.create': { ...rawly.operations['objects.create'],
  params: { ...rawly.operations['objects.create'].params, 'x-overwrite': { in: 'header', type: 'false', required: true } } } } });
const movedTo = (location: string, status = 302) => () => new Response(null, { status, headers: { location } });
/** `onBase` with one operation on `base`, as an app's own entry built without the types. */
const basedOn = (base: string) => ({ ...onBase, operations: { op: { base, path: '/a' } } }) as Entry;

/** A typed host, as a self-hosted server's: a key, an OAuth 2 sign-in on that host, and a token request there (Seafile's). */
const typedKey = defineProvider({ id: 'typed', name: 'Typed', fields: [{ name: 'host', title: 'Host' }, { name: 'apiKey', title: 'Key', secret: true }],
  auth: [{ kind: 'key' }], http: { baseUrl: 'https://{host}/api', host: '*' }, identify: { request: { path: '/me' }, id: 'id' } });
const typedOauth = defineProvider({ id: 'typed', name: 'Typed', scopes: { default: ['a'] }, fields: [{ name: 'host', title: 'Host' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/oauth/authorize', tokenUrl: 'https://{host}/oauth/token' }],
  revoke: { url: 'https://{host}/oauth/revoke', token: ['refresh', 'access'] }, http: { baseUrl: 'https://{host}/api', host: '*' },
  identify: { request: { path: '/me' }, id: 'id' } });
const typedToken = defineProvider({ id: 'typed', name: 'Typed', fields: [{ name: 'server', title: 'Server' }, { name: 'password', title: 'Password', secret: true }],
  auth: [{ kind: 'token', request: { url: 'https://{server}/api2/auth-token/', body: { password: '{password}' } } }],
  http: { baseUrl: 'https://{server}/api2', host: '*' }, identify: { request: { path: '/me' }, id: 'id' } });
/** A whole host on `*` that `save` alone fills (a value the connect kept), never a field the person types. */
const typedSaved = defineProvider({ id: 'typed', name: 'Typed', fields: [{ name: 'domain', title: 'Domain' }, { name: 'apiKey', title: 'Key', secret: true }],
  auth: [{ kind: 'key' }], http: { baseUrl: 'https://{site}/api', host: '*' }, identify: { id: 'connection.domain' }, save: { site: 'connection.domain' } });
const PORT_REFUSED = /base_value_invalid: typed \{(host|server|site)\}/u;

const signedFields = [{ name: 'region', title: 'Region' }, { name: 'accessKeyId', title: 'Access key' }, { name: 'secretAccessKey', title: 'Secret key', secret: true }] as const;
const signed = defineProvider({ id: 'signed', name: 'Signed', fields: signedFields,
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://s3.signed.test', retry: { limit: 1, maxWaitMs: 10 } }, identify: { request: { path: '/' }, id: 'id' },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } }, operations: { 'items.list': { path: '/items', paging: 'cursor', result: { next: 'string' } } } });
const bucketed = defineProvider({ ...signed, fields: [...signedFields, { name: 'bucket', title: 'Bucket' }],
  http: { ...signed.http, baseUrl: 'https://{bucket}.s3.signed.test', host: '*.s3.signed.test' } });
const signedValues = { region: 'fr-par', accessKeyId: 'AK' };
/** A signed entry carrying a file, as an app's own entry the table would refuse. */
const signedFiles = defineProvider({ ...signed, operations: {
  'objects.raw': { method: 'POST', kind: 'write', path: '/a', params: { file: { in: 'body', type: 'bytes', required: true } } },
  'objects.multipart': { method: 'POST', kind: 'write', path: '/a', multipart: true, params: { file: { in: 'form', type: 'bytes', required: true } } } } });
/** A signed entry with a path-style bucket and an object read: path values a provider reads as the key's. */
const pathStyled = defineProvider({ ...bucketed, http: { ...signed.http, baseUrl: 'https://s3.signed.test/{bucket}' },
  operations: { 'objects.get': { path: '/{prefix}', params: { prefix: { in: 'path', type: 'string', required: true } } } } });

/** A HEAD read of an object's headers, on a signed entry, and an app's own HEAD the engine refuses. */
const signedHead = defineProvider({ ...signed, operations: { 'objects.get': { method: 'HEAD', path: '/{key}', params: { key: { in: 'path', type: 'string', required: true } },
  result: { 'content-type?': 'string' } } } });
const ownHead = (op: object) => ({ ...keyed, paging: { c: { kind: 'cursor', next: 'n', send: { query: 'c' } } },
  operations: { 'o.get': { method: 'HEAD', path: '/o', result: { 'content-length': 'integer' }, ...op } } }) as Entry;

/** One chosen field filling a region's two hosts: its own, the API's, and a paired one, the sign-in's (Clover's shape on
 * OAuth 2, commercetools' on a token request). */
const REGIONS = { 'api.paired.test': 'www.paired.test', 'api.eu.paired.test': 'www.eu.paired.test' } as const;
const PAIRED_HOSTS = ['api.paired.test', 'api.eu.paired.test', 'www.paired.test', 'www.eu.paired.test'];
const regionField = (pair: string, record: Readonly<Record<string, string>> = REGIONS) =>
  ({ name: 'apiHost', title: 'Region', choices: ['api.paired.test', 'api.eu.paired.test'], default: 'api.paired.test', hosts: { [pair]: record } }) as const;
const pairedOauth = defineProvider({ id: 'paired', name: 'Paired', scopes: { default: ['a'] }, fields: [regionField('webHost')],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{webHost}/authorize', tokenUrl: 'https://{apiHost}/token' }],
  revoke: { url: 'https://{apiHost}/revoke', token: ['refresh', 'access'] }, http: { baseUrl: 'https://{apiHost}/v3', host: PAIRED_HOSTS },
  identify: { request: { path: '/me' }, id: 'id' } });
const pairedToken = defineProvider({ id: 'paired', name: 'Paired', fields: [regionField('authHost'), { name: 'clientSecret', title: 'Secret', secret: true }],
  auth: [{ kind: 'token', request: { url: 'https://{authHost}/oauth/token', body: { secret: '{clientSecret}' } } }],
  http: { baseUrl: 'https://{apiHost}', host: PAIRED_HOSTS }, identify: { request: { path: '/me' }, id: 'id' } });
/** Beside a host the token answer names, which is never one of the region's hosts. */
const pairedNamed = defineProvider({ ...pairedOauth, revoke: { request: { method: 'POST', path: '/revoke' } }, save: { apiDomain: 'tokenAnswer.api_domain' },
  http: { ...pairedOauth.http, baseUrl: 'https://{apiDomain}/v3' } });
/** An app's own entries: a record that lacks a choice, one whose host holds a port, and two fields that each choose a host. */
const pairedHoled = { ...pairedOauth, fields: [regionField('webHost', { 'api.paired.test': 'www.paired.test' })] } as Entry;
const pairedPorted = { ...pairedOauth, fields: [regionField('webHost', { ...REGIONS, 'api.paired.test': 'www.paired.test:8443' })] } as Entry;
const twoChosen = { ...pairedOauth, fields: [{ ...regionField('webHost'), hosts: undefined },
  { name: 'webHost', title: 'Sign-in region', choices: ['www.paired.test', 'www.eu.paired.test'] }] } as Entry;
const PAIRED_REFUSED = /base_host_refused: paired/u;
/** A site the person types under the provider's domain, beside its fixed API host (Thinkific's shape), and the two shapes
 * beside it that stay refused: a fixed token URL beside a typed base (Keka's), and two typed fields. */
const siteOauth = defineProvider({ id: 'site', name: 'Site', scopes: { default: ['a'] }, fields: [{ name: 'v', title: 'Site' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{v}.site.test/authorize', tokenUrl: 'https://{v}.site.test/token' }],
  http: { baseUrl: 'https://api.site.test/v1', host: '*.site.test' }, identify: { request: { path: '/me' }, id: 'id' } });
const kekaShaped = { ...siteOauth, auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.site.test/authorize', tokenUrl: 'https://login.site.test/token' }],
  http: { baseUrl: 'https://{v}.site.test/api', host: '*.site.test' } } as Entry;
/** A typed token URL beside a fixed refresh URL and a typed base: the token the fixed host issues would reach the typed host. */
const refreshedAtFixed = { ...siteOauth, auth: [{ ...siteOauth.auth[0], refreshUrl: 'https://login.site.test/refresh' }],
  http: { baseUrl: 'https://{v}.site.test/api', host: '*.site.test' } } as Entry;
const twoTyped = { ...siteOauth, fields: [{ name: 'v', title: 'Site' }, { name: 'w', title: 'Org' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{w}.site.test/authorize', tokenUrl: 'https://{w}.site.test/token' }],
  http: { baseUrl: 'https://{v}.site.test', host: '*.site.test' } } as Entry;

/** OAuth 2 entries whose URLs and headers name no `{clientId}`: no template sees a blank id, one of each kind of revoke. */
const bareBase = { ...oauthBase, http: { baseUrl: oauthBase.http.baseUrl, host: oauthBase.http.host } } as const;
const bare = defineProvider({ ...bareBase, auth: [oauthAuth], revoke: { url: 'https://{sub}.hosted.test/revoke', token: ['refresh', 'access'] } });
const bareSigning = defineProvider({ ...bareBase, auth: [oauthAuth],
  revoke: { client: { url: 'https://{sub}.hosted.test/revoke', body: { token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' }, token: 'access' } } });
const bareRequesting = defineProvider({ ...bareBase, auth: [oauthAuth], revoke: { request: { method: 'POST', path: '/revoke' } } });
const BLANK_ID = /template_missing: hosted \{clientId\}/u;
/** Raw Basic client authentication: a colon in the client id would move Basic's split. */
const raw = defineProvider({ ...hosted, auth: [{ ...oauthAuth, clientAuth: 'basicRaw' }] });
const rawSigning = defineProvider({ ...signing, auth: [{ ...oauthAuth, clientAuth: 'basicRaw' }] });
const rawRequesting = defineProvider({ ...requesting, auth: [{ ...requesting.auth[0], clientAuth: 'basicRaw' }] });
const COLON_ID = /client_id_invalid: hosted/u;
const colonClient = { clientId: 'c:x', clientSecret: 's' };
/** Raw Basic sends the pair as UTF-8, which has no bytes for a lone surrogate; an empty secret is no secret. */
const SURROGATE_ID = /header_value_invalid: hosted \{clientId\}/u;
const SURROGATE_SECRET = /header_value_invalid: hosted \{clientSecret\}/u;
const EMPTY_SECRET = /template_missing: hosted \{clientSecret\}/u;

/** The app's own key on every call: a key, a token (its request's body too) and an OAuth 2 entry, one of each revoke. */
const appKeyed = defineProvider({ ...keyed, http: { ...keyed.http, headers: { 'x-region': '{region}', 'x-app': '{appKey}' } } });
const appMinted = defineProvider({ ...minted, http: { ...minted.http, headers: { 'x-app': '{appKey}' } },
  auth: [{ kind: 'token', request: { ...minted.auth[0].request, body: { ...minted.auth[0].request.body, devKey: '{appKey}' } } }] });
const appRequesting = defineProvider({ ...bareRequesting, http: { ...bareRequesting.http, headers: { 'x-app': '{appKey}' } } });
const appSigning = defineProvider({ ...bareSigning, http: { ...bareSigning.http, headers: { 'x-app': '{appKey}' } } });
const APP_KEYS = [['blank', ''], ['a CR', 'k\r'], ['U+0100', 'k\u0100']] as const;

const CB = 'https://app.test/cb';
type Api = ReturnType<typeof client<typeof keyed>>;
/** The client id is public: it is sent in every consent URL. */
const OAUTH_SECRETS = ['options.token', 'client.clientSecret', 'input.client.clientSecret', 'input.code', 'input.codeVerifier', 'input.accessToken', 'input.refreshToken'];
const FORM_SECRETS = ['input.secret', 'input.secret.*'];
/** The app's own key is a credential: its read is a secret read. */
const APP_SECRETS = ['options.appKey', 'input.appKey'];
/** One entry point driven through the watcher: `refused` is the error a refusal throws, `allowed` the secrets a refusal
 * of a secret's own value reads first, by the step's order. */
type Case = { name: string; run: (w: Watcher) => unknown; refused?: RegExp; allowed?: string[]; quiet?: true; check?: (result: unknown) => void };
/** A client built, then one call: two steps, each counted on its own. */
const built = (w: Watcher, entry: Entry, options: Record<string, unknown>) => {
  const api = client(entry, w.wrap({ token: w.token, fetch: w.fetch, ...options }, 'options') as never) as { request: (path: string, options: unknown) => Promise<unknown> };
  w.phase();
  return api;
};
const call = (entry: Entry, options: Record<string, unknown>, path = '/a', request: Record<string, unknown> = {}) => async (w: Watcher) =>
  built(w, entry, options).request(path, w.wrap(request, 'call'));
/** A walk is one call: its two pages are one step, the second named by the first's `next`. */
const twoPages = (w: Watcher) => {
  let page = 0;
  return ((input: Request) => { void w.fetch(input); return Promise.resolve(Response.json({ next: page++ === 0 ? 'c2' : null })); }) as typeof fetch;
};
const walked = async (pages: AsyncIterable<unknown>) => {
  const read = [];
  for await (const page of pages) read.push(page);
  return read;
};
const twoRead = (result: unknown) => { expect(result).toHaveLength(2); };
const cases: Case[] = [
  { name: 'a client built', run: w => client(keyed, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' }, headers: { 'x-app': 'one' } }, 'options')), quiet: true },
  { name: 'a client built with a value its entry does not declare', run: w => client(keyed, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu', other: 'x' } }, 'options') as never),
    refused: /value_undeclared/u },
  { name: 'a call, with headers, a JSON body and a credential value', run: call(keyed, { values: { region: 'eu' }, headers: { 'x-app': 'one' } }, '/a',
    { method: 'POST', headers: { 'x-call': 'v' }, json: { name: 'n', list: [1, 2] } }) },
  { name: 'a call whose headers are read through a getter', run: call(keyed, { values: { region: 'eu' } }, '/a', { get headers() { return { 'x-call': 'v' }; } }) },
  { name: 'a hook or caller that changes a header and a credential value between two calls: the second sends the new header, the value as the client was built', run: async w => {
    const values = { region: 'eu' };
    const headers = { 'x-app': 'one' };
    const sent: string[][] = [];
    const fetch = (async (input: Request) => { sent.push([input.headers.get('x-auth') ?? '', input.headers.get('x-app') ?? '']); return w.fetch(input); }) as typeof globalThis.fetch;
    const api = built(w, keyed, { fetch, values, headers, beforeRequest: () => { values.region = 'us'; headers['x-app'] = 'two'; } });
    await api.request('/a', {});
    w.phase();
    await api.request('/b', {});
    return sent;
  }, check: result => { expect(result).toEqual([['K eu tok', 'one'], ['K eu tok', 'two']]); } },
  { name: 'an operation, its arguments nested', run: async w => (built(w, keyed, { values: { region: 'eu' } }) as unknown as Api)
    .items.create(w.wrap({ item: { name: 'n', tags: ['a', 'b'] } }, 'args')) },
  { name: 'an operation given an argument its shape refuses', run: async w => (built(w, keyed, { values: { region: 'eu' } }) as unknown as Api)
    .items.create(w.wrap({ item: { name: 1, tags: [] } }, 'args') as never), refused: /param_invalid/u },
  { name: 'a raw paged walk of two pages', run: async w => walked((built(w, keyed, { values: { region: 'eu' }, headers: { 'x-app': 'one' }, fetch: twoPages(w) }) as unknown as Api)
    .paginate('posted', '/list', w.wrap({ method: 'POST', query: { a: '1' }, headers: { 'x-call': 'v' }, json: { filter: { a: [1] } } }, 'call'))), check: twoRead },
  { name: 'a raw paged walk given a credential value its header cannot carry', run: async w => walked((built(w, keyed, { values: { region: 'e\r\nu' }, fetch: twoPages(w) }) as unknown as Api)
    .paginate('cursor', '/list', w.wrap({ query: { a: '1' } }, 'call'))), refused: /header_value_invalid/u },
  { name: 'a raw GET walk whose cursor goes in the body', run: async w => walked((built(w, keyed, { values: { region: 'eu' }, fetch: twoPages(w) }) as unknown as Api)
    .paginate('posted', '/list', w.wrap({ query: { a: '1' } }, 'call'))), refused: /request_failed/u },
  { name: 'a typed paged walk of two pages', run: async w => walked((built(w, keyed, { values: { region: 'eu' }, headers: { 'x-app': 'one' }, fetch: twoPages(w) }) as unknown as Api)
    .items.list(w.wrap({ q: 'x' }, 'args'))), check: twoRead },
  { name: 'a typed paged walk given an argument its shape refuses', run: async w => walked((built(w, keyed, { values: { region: 'eu' }, fetch: twoPages(w) }) as unknown as Api)
    .items.list(w.wrap({ q: 1 }, 'args') as never)), refused: /param_invalid/u },
  { name: 'a call given a credential value its header cannot carry', run: call(keyed, { values: { region: 'e\r\nu' } }), refused: /header_value_invalid/u },
  { name: 'a call whose credential header has a name the transport refuses', run: call(named, {}), refused: /header_value_invalid|request_failed/u },
  { name: 'a call whose own header has a name the transport refuses', run: call(keyed, { values: { region: 'eu' } }, '/a', { headers: { 'bad name': 'v' } }), refused: /request_failed/u },
  { name: 'a call whose JSON body cannot be serialized', run: call(keyed, { values: { region: 'eu' } }, '/a', { method: 'POST', json: { n: 1n } }), refused: /BigInt/u },
  ...(['other', '__proto__', 'templated'] as const).map((base): Case => ({ name: `a client built with an operation on the base ${base}, which is no fixed \`http.bases\` value`,
    run: w => client(basedOn(base), w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' } }, 'options') as never), refused: /base_unknown|base_templated/u })),
  { name: 'a client built with an operation on a named base the URL parser refuses (a port past 65535)', refused: /base_host_refused/u,
    run: w => client({ ...onBase, http: { ...onBase.http, bases: { upload: 'https://upload.keyed.test:99999/v1' } } },
      w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' } }, 'options') as never) },
  ...([['a paged download', { path: '/a', paging: 'cursor', result: 'bytes' }, /bytes_unplaced/u],
    ['a multipart GET', { path: '/a', multipart: true }, /multipart_unplaced/u],
    ["a 'bytes' query parameter", { path: '/a', params: { file: { in: 'query', type: 'bytes' } } }, /param_unplaced/u],
    ['a download on a write', { method: 'POST', kind: 'write', path: '/a', result: 'bytes' }, /bytes_unplaced/u],
    ["a nullable 'bytes' parameter", { method: 'POST', path: '/a', params: { file: { in: 'body', type: 'bytes', nullable: true } } }, /param_unplaced/u],
    ['a paged raw upload', { method: 'POST', path: '/a', paging: 'cursor', params: { file: { in: 'body', type: 'bytes', required: true } } }, /bytes_unplaced/u],
    ['a download beside noContent', { path: '/a', noContent: 'null', result: 'bytes' }, /no_content_unplaced/u],
    ['noContent on a write', { method: 'POST', path: '/a', noContent: 'null', result: {} }, /no_content_unplaced/u],
    ['a link on a JSON result', { path: '/a', link: 'url', result: { url: 'string' } }, /link_unplaced: op/u],
    ['a link with no result', { path: '/a', link: true }, /link_unplaced: op/u],
    ['a link on a write', { method: 'POST', kind: 'write', path: '/a', result: 'bytes', link: 'url' }, /bytes_unplaced: op/u],
    ['a link on a HEAD', { method: 'HEAD', path: '/a', result: 'bytes', link: 'url' }, /head_unplaced: op/u],
    ['a link on GraphQL', { graphql: '{ a }', result: 'bytes', link: 'url' }, /bytes_unplaced: op/u],
    ['a paged link', { path: '/a', paging: 'cursor', result: 'bytes', link: 'url' }, /bytes_unplaced: op/u],
    ['a link beside records', { path: '/a', records: 'files', result: 'bytes', link: 'url' }, /bytes_unplaced: op/u],
    ['a link beside notFound', { path: '/a', notFound: 'null', result: 'bytes', link: 'url' }, /link_unplaced: op/u],
    ['a link beside noContent', { path: '/a', noContent: 'null', result: 'bytes', link: 'url' }, /no_content_unplaced: op/u],
    ['a link through a list index', { path: '/a', result: 'bytes', link: 'files.0.url' }, /link_unplaced: op/u]] as const).map(([what, op, refused]): Case => ({
    name: `a client built with ${what}`, refused,
    run: w => client({ ...keyed, operations: { op } }, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' } }, 'options') as never) })),
  { name: 'a client built with a link on an entry whose answers are XML', refused: /link_unplaced: op/u,
    run: w => client({ ...keyed, http: { ...keyed.http, xml: true }, operations: { op: { path: '/a', result: 'bytes', link: 'url' } } },
      w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' } }, 'options') as never) },
  { name: "an operation on a named base, the app's own baseUrl on another origin: its request and credential go to the named base alone", run: async w => {
    const sent: string[][] = [];
    const fetch = (async (input: Request) => { sent.push([input.url, input.headers.get('x-auth') ?? '']); return w.fetch(input); }) as typeof globalThis.fetch;
    await (built(w, onBase, { fetch, values: { region: 'eu' }, baseUrl: 'https://proxy.app.test' }) as unknown as { files: { get: (args: unknown) => Promise<unknown> } })
      .files.get(w.wrap({ id: 'f1' }, 'args'));
    return sent;
  }, check: result => { expect(result).toEqual([['https://upload.keyed.test/v1/files/f1', 'K eu tok']]); } },
  ...(['a/../b', './x', 'a//b', ''] as const).map((path): Case => ({ name: `a download given the segments value ${JSON.stringify(path)}`,
    run: async w => (built(w, stored, { values: { region: 'eu' } }) as unknown as Downloads).objects.download(w.wrap({ path }, 'args')), refused: /param_invalid: path/u })),
  { name: "R4: a download answered by a 302 to another origin: the hop carries nothing the call set", run: async w => {
    const sent: string[][] = [];
    let hop = 0;
    const fetch = ((input: Request) => { void w.fetch(input); sent.push([input.url, ...[...input.headers].map(([name]) => name).filter(name => name !== 'accept')]);
      return Promise.resolve(hop++ === 0 ? movedTo(SIGNED)() : new Response('bytes')); }) as typeof globalThis.fetch;
    await (built(w, redirected, { fetch, values: { region: 'eu' }, headers: { 'x-app': 'one' } }) as unknown as Downloads).objects.download(w.wrap({ path: 'a/b' }, 'args'));
    return sent;
  }, check: result => { expect(result).toEqual([['https://api.keyed.test/object/a/b', 'x-app', 'x-auth', 'x-region'], [SIGNED]]); } },
  { name: "R4: a download answered by a 302 to another origin whose Location echoes the query credential's name: the hop's URL holds no api_key", run: async w => {
    const sent: string[] = [];
    let hop = 0;
    const fetch = ((input: Request) => { void w.fetch(input); sent.push(input.url);
      return Promise.resolve(hop++ === 0 ? movedTo('https://signed.keyed.test/b.bin?api_key=echo&sig=s')() : new Response('bytes')); }) as typeof globalThis.fetch;
    await (built(w, queriedDownloads, { fetch, values: { region: 'eu' } }) as unknown as Downloads).objects.download(w.wrap({ path: 'a/b' }, 'args'));
    return sent;
  }, check: result => { expect(result).toEqual(['https://api.keyed.test/object/a/b?api_key=tok', SIGNED]); } },
  ...([['a string', 'kit-bytes'], ['a byte array', new Uint8Array([1])], ['a stream', new ReadableStream()]] as const).map(([what, file]): Case => ({
    name: `a multipart upload whose file part is ${what}`, refused: /param_invalid: file/u,
    run: async w => (built(w, uploads, { values: { region: 'eu' } }) as unknown as Uploads).files.create(w.wrap({ name: 'n', file }, 'args')) })),
  { name: 'a multipart upload of a File', run: async w => (built(w, uploads, { values: { region: 'eu' }, headers: { 'content-type': 'text/xml' } }) as unknown as Uploads)
    .files.create(w.wrap({ name: 'n', file: new File(['kit-bytes'], 'f.txt') }, 'args')) },
  { name: 'authorizeUrl', run: w => authorizeUrl(hosted, w.wrap({ clientId: 'c', redirectUri: CB, scopes: ['a'], state: 's', codeChallenge: 'x', values: { sub: 'acme' } }, 'input')), quiet: true },
  { name: 'authorizeUrl given a blank state', run: w => authorizeUrl(hosted, w.wrap({ clientId: 'c', redirectUri: CB, scopes: ['a'], state: ' ', codeChallenge: 'x', values: { sub: 'acme' } }, 'input')), refused: /state_required/u },
  { name: 'authorizeUrl given a value its URLs refuse', run: w => authorizeUrl(hosted, w.wrap({ clientId: 'c', redirectUri: CB, scopes: ['a'], state: 's', codeChallenge: 'x', values: { sub: 'a/b' } }, 'input')), refused: /base_value_invalid/u },
  { name: 'exchangeCode', run: async w => exchangeCode(hosted, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), w.wrap({ code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, values: { sub: 'acme' } }, 'input')) },
  { name: 'exchangeCode without its verifier', run: async w => exchangeCode(hosted, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), w.wrap({ code: 'k', redirectUri: CB, fetch: w.fetch, values: { sub: 'acme' } }, 'input')),
    refused: /code_verifier_required/u, allowed: ['input.codeVerifier'] },
  { name: 'refreshGrant', run: async w => refreshGrant(repeating, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), 'r', w.wrap({ redirectUri: CB, fetch: w.fetch, values: { sub: 'acme' } }, 'input')) },
  { name: 'refreshGrant without the redirect URI its entry repeats', run: async w => refreshGrant(repeating, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), 'r', w.wrap({ fetch: w.fetch, values: { sub: 'acme' } }, 'input') as never),
    refused: /redirect_uri_required/u },
  { name: 'an RFC 7009 revoke', run: async w => revokeGrant(hosted, w.wrap({ accessToken: 'a', refreshToken: 'r', client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' } }, 'input')) },
  { name: 'an RFC 7009 revoke given a value its URL refuses', run: async w => revokeGrant(hosted, w.wrap({ accessToken: 'a', refreshToken: 'r', client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'a/b' } }, 'input')),
    refused: /base_value_invalid/u },
  { name: 'a client revoke', run: async w => revokeGrant(signing, w.wrap({ accessToken: 'a', client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' } }, 'input')) },
  { name: 'a client revoke whose header has a name the transport refuses', run: async w => revokeGrant(badlyHeaded, w.wrap({ accessToken: 'a', client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' } }, 'input')),
    refused: /invalid header name|request_failed/u },
  { name: 'a revoke sent as a request', run: async w => revokeGrant(requesting, w.wrap({ accessToken: 'a', client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' } }, 'input')) },
  { name: 'a revoke sent as a request whose credential needs a missing value', run: async w => revokeGrant(requesting, w.wrap({ accessToken: 'a', client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: {} }, 'input') as never),
    refused: /template_missing/u },
  { name: 'a token request', run: async w => requestToken(minted, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu' } }, 'input')) },
  { name: 'a token request whose header has a name the transport refuses', run: async w => requestToken(mintedHeaded, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu' } }, 'input')),
    refused: /request_failed/u },
  { name: 'tokenSource', run: async w => tokenSource(kept, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu', account: 'acct' } }, 'input'))() },
  { name: 'tokenSource given a kept value as undefined', run: async w => tokenSource(kept, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu', account: undefined } }, 'input') as never)(),
    refused: /template_missing/u },
  { name: 'tokenSource whose header has a name the transport refuses', run: async w => tokenSource(mintedHeaded, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu' } }, 'input'))(),
    refused: /invalid header name|request_failed/u },
  { name: 'startConnect', run: async w => startConnect(hosted, w.wrap({ clientId: 'c', redirectUri: CB, state: 's', values: { sub: 'acme' } }, 'input')), quiet: true },
  { name: 'startConnect whose values are read through a getter', run: async w => startConnect(hosted, w.wrap({ clientId: 'c', redirectUri: CB, state: 's', get values() { return { sub: 'acme' }; } }, 'input')), quiet: true },
  { name: 'startConnect given a blank state', run: async w => startConnect(hosted, w.wrap({ clientId: 'c', redirectUri: CB, state: '', values: { sub: 'acme' } }, 'input')), refused: /state_required/u },
  { name: 'startConnect given a value its URLs refuse', run: async w => startConnect(hosted, w.wrap({ clientId: 'c', redirectUri: CB, state: 's', values: { sub: '..' } }, 'input')), refused: /base_value_invalid/u },
  { name: 'an OAuth finish', run: async w => finishConnect(hosted, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch,
    onRevokeFailed: () => undefined, get values() { return { sub: 'acme' }; } }, 'input')) },
  { name: 'an OAuth finish without its verifier', run: async w => finishConnect(hosted, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB, fetch: w.fetch,
    onRevokeFailed: () => undefined, values: { sub: 'acme' } }, 'input')), refused: /code_verifier_required/u, allowed: ['input.codeVerifier'] },
  { name: 'an OAuth finish given a value its URLs refuse', run: async w => finishConnect(hosted, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch,
    onRevokeFailed: () => undefined, values: { sub: '..' } }, 'input')), refused: /base_value_invalid/u },
  ...['Code', 'client_secret ', 'a=b'].flatMap((name): Case[] => {
    const fixing = defineProvider({ ...hosted, auth: [{ ...oauthAuth, exchangeParams: { [name]: 'x' } }] });
    return [{ name: `exchangeCode on an app's own entry whose \`exchangeParams\` name ${JSON.stringify(name)}`, refused: /exchange_param_refused: hosted/u,
      run: async w => exchangeCode(fixing, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), w.wrap({ code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, values: { sub: 'acme' } }, 'input')) },
    { name: `an OAuth finish on an app's own entry whose \`exchangeParams\` name ${JSON.stringify(name)}`, refused: /exchange_param_refused: hosted/u,
      run: async w => finishConnect(fixing, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch,
        onRevokeFailed: () => undefined, values: { sub: 'acme' } }, 'input')) }];
  }),
  { name: 'a key finish', run: async w => finishConnect(keyed, w.wrap({ secret: { apiKey: 'k' }, fetch: w.fetch, get values() { return { region: 'eu' }; } }, 'input')) },
  { name: 'a key finish whose credential header has a name the transport refuses', run: async w => finishConnect(named, w.wrap({ secret: { apiKey: 'k' }, fetch: w.fetch }, 'input')),
    refused: /header_value_invalid|request_failed/u },
  { name: 'a token finish', run: async w => finishConnect(minted, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu' } }, 'input')) },
  { name: 'authorizeUrl given a blank client id', run: w => authorizeUrl(bare, w.wrap({ clientId: ' ', redirectUri: CB, scopes: ['a'], state: 's', codeChallenge: 'x', values: { sub: 'acme' } }, 'input')), refused: BLANK_ID },
  { name: 'exchangeCode given a blank client id', run: async w => exchangeCode(bare, w.wrap({ clientId: '', clientSecret: 's' }, 'client'), w.wrap({ code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, values: { sub: 'acme' } }, 'input')),
    refused: BLANK_ID },
  { name: 'refreshGrant given a blank client id', run: async w => refreshGrant(bare, w.wrap({ clientId: '', clientSecret: 's' }, 'client'), 'r', w.wrap({ fetch: w.fetch, values: { sub: 'acme' } }, 'input')), refused: BLANK_ID },
  { name: 'an RFC 7009 revoke given a blank client id', run: async w => revokeGrant(bare, w.wrap({ accessToken: 'a', refreshToken: 'r', client: { clientId: '', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' } }, 'input')),
    refused: BLANK_ID },
  { name: 'a client revoke given a blank client id', run: async w => revokeGrant(bareSigning, w.wrap({ accessToken: 'a', client: { clientId: '', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' } }, 'input')),
    refused: BLANK_ID },
  { name: 'a revoke sent as a request given a blank client id', run: async w => revokeGrant(bareRequesting, w.wrap({ accessToken: 'a', client: { clientId: '', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' } }, 'input')),
    refused: BLANK_ID },
  { name: 'startConnect given a blank client id', run: async w => startConnect(bare, w.wrap({ clientId: '', redirectUri: CB, state: 's', values: { sub: 'acme' } }, 'input')), refused: BLANK_ID },
  { name: 'an OAuth finish given a blank client id', run: async w => finishConnect(bare, w.wrap({ client: { clientId: '', clientSecret: 's' }, code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch,
    onRevokeFailed: () => undefined, values: { sub: 'acme' } }, 'input')), refused: BLANK_ID },
  { name: "a call whose optional field's getter answers a value, then blank: read once, the value sent", run: async w => {
    const sent: (string | null)[] = [];
    await built(w, tenancy, { values: fickle(), fetch: orgSent(w, sent) }).request('/a', {});
    return sent;
  }, check: result => { expect(result).toEqual(['org-1']); } },
  { name: "a key finish whose optional field's getter answers a value, then blank: read once, the value sent", run: async w => {
    const sent: (string | null)[] = [];
    await finishConnect(tenancy, w.wrap({ secret: { apiKey: 'k' }, fetch: orgSent(w, sent), values: fickle() }, 'input'));
    return sent;
  }, check: result => { expect(result).toEqual(['org-1']); } },
  { name: 'a call with no values on an entry whose plain fields are all optional: no header for the optional field', run: async w => {
    const sent: (string | null)[] = [];
    await built(w, tenancy, { fetch: orgSent(w, sent) }).request('/a', {});
    return sent;
  }, check: result => { expect(result).toEqual([null]); } },
  { name: 'a key finish with no values on an entry whose plain fields are all optional: no header on identify', run: async w => {
    const sent: (string | null)[] = [];
    await finishConnect(tenancy, w.wrap({ secret: { apiKey: 'k' }, fetch: orgSent(w, sent) }, 'input'));
    return sent;
  }, check: result => { expect(result).toEqual([null]); } },
  { name: 'a refresh and a revoke with no values on an entry whose plain fields are all optional: no header on either', run: async w => {
    const sent: (string | null)[] = [];
    // A token request's fetch is given a URL and its init, not a Request.
    const fetch = (async (input: string, init?: RequestInit) => { sent.push(new Request(input, init).headers.get('x-org-id')); return w.fetch(input); }) as typeof globalThis.fetch;
    await refreshGrant(parented, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), 'r', w.wrap({ fetch }, 'input'));
    w.phase();
    await revokeGrant(parented, w.wrap({ refreshToken: 'r', client: { clientId: 'c', clientSecret: 's' }, fetch }, 'input'));
    return sent;
  }, check: result => { expect(result).toEqual([null, null]); } },
  { name: 'a call given an optional field with an LF', run: call(tenancy, { values: { orgId: 'o\nrg' } }), refused: /header_value_invalid/u },
  { name: 'a call given an optional field that is an object', run: call(tenancy, { values: { orgId: { id: 1 } } }), refused: /template_missing/u },
  { name: 'a key finish given an optional field with an LF', run: async w => finishConnect(tenancy, w.wrap({ secret: { apiKey: 'k' }, fetch: w.fetch, values: { orgId: 'o\nrg' } }, 'input')),
    refused: /header_value_invalid/u },
  { name: 'exchangeCode under raw Basic', run: async w => exchangeCode(raw, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), w.wrap({ code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, values: { sub: 'acme' } }, 'input')) },
  { name: 'exchangeCode under raw Basic given a client id holding `:`', run: async w => exchangeCode(raw, w.wrap(colonClient, 'client'), w.wrap({ code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, values: { sub: 'acme' } }, 'input')),
    refused: COLON_ID },
  { name: 'refreshGrant under raw Basic given a client id holding `:`', run: async w => refreshGrant(raw, w.wrap(colonClient, 'client'), 'r', w.wrap({ fetch: w.fetch, values: { sub: 'acme' } }, 'input')), refused: COLON_ID },
  { name: 'an RFC 7009 revoke under raw Basic given a client id holding `:`', run: async w => revokeGrant(raw, w.wrap({ accessToken: 'a', refreshToken: 'r', client: colonClient, fetch: w.fetch, values: { sub: 'acme' } }, 'input')),
    refused: COLON_ID },
  { name: 'an OAuth finish under raw Basic given a client id holding `:`', run: async w => finishConnect(raw, w.wrap({ client: colonClient, code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch,
    onRevokeFailed: () => undefined, values: { sub: 'acme' } }, 'input')), refused: COLON_ID },
  { name: 'authorizeUrl under raw Basic given a client id holding `:`', run: w => authorizeUrl(raw, w.wrap({ clientId: 'c:x', redirectUri: CB, scopes: ['a'], state: 's', codeChallenge: 'x', values: { sub: 'acme' } }, 'input')),
    refused: COLON_ID },
  { name: 'a client revoke under raw Basic given a client id holding `:`', run: async w => revokeGrant(rawSigning, w.wrap({ accessToken: 'a', client: colonClient, fetch: w.fetch, values: { sub: 'acme' } }, 'input')),
    refused: COLON_ID },
  { name: 'a revoke sent as a request under raw Basic given a client id holding `:`', run: async w => revokeGrant(rawRequesting, w.wrap({ accessToken: 'a', client: colonClient, fetch: w.fetch, values: { sub: 'acme' } }, 'input')),
    refused: COLON_ID },
  { name: 'startConnect under raw Basic given a client id holding `:`', run: async w => startConnect(raw, w.wrap({ clientId: 'c:x', redirectUri: CB, state: 's', values: { sub: 'acme' } }, 'input')), refused: COLON_ID },
  { name: 'exchangeCode under raw Basic given a client id holding a lone surrogate', run: async w => exchangeCode(raw, w.wrap({ clientId: 'c\uD800', clientSecret: 's' }, 'client'),
    w.wrap({ code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, values: { sub: 'acme' } }, 'input')), refused: SURROGATE_ID },
  { name: 'authorizeUrl under raw Basic given a client id holding a lone surrogate', run: w => authorizeUrl(raw, w.wrap({ clientId: 'c\uD800', redirectUri: CB, scopes: ['a'], state: 's',
    codeChallenge: 'x', values: { sub: 'acme' } }, 'input')), refused: SURROGATE_ID },
  { name: 'exchangeCode under raw Basic given an empty secret', run: async w => exchangeCode(raw, w.wrap({ clientId: 'c', clientSecret: '' }, 'client'),
    w.wrap({ code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, values: { sub: 'acme' } }, 'input')), refused: EMPTY_SECRET, allowed: ['input.codeVerifier', 'input.code', 'client.clientSecret'] },
  { name: 'refreshGrant under raw Basic given a secret holding a lone surrogate', run: async w => refreshGrant(raw, w.wrap({ clientId: 'c', clientSecret: 's\uDFFF' }, 'client'), 'r',
    w.wrap({ fetch: w.fetch, values: { sub: 'acme' } }, 'input')), refused: SURROGATE_SECRET, allowed: ['client.clientSecret'] },
  { name: 'an RFC 7009 revoke under raw Basic given an empty secret', run: async w => revokeGrant(raw, w.wrap({ accessToken: 'a', refreshToken: 'r', client: { clientId: 'c', clientSecret: '' },
    fetch: w.fetch, values: { sub: 'acme' } }, 'input')), refused: EMPTY_SECRET, allowed: ['input.refreshToken', 'input.accessToken', 'input.client.clientSecret'] },
  { name: 'a client revoke under raw Basic given a secret holding a lone surrogate', run: async w => revokeGrant(rawSigning, w.wrap({ accessToken: 'a', client: { clientId: 'c', clientSecret: 's\uDFFF' },
    fetch: w.fetch, values: { sub: 'acme' } }, 'input')), refused: SURROGATE_SECRET, allowed: ['input.accessToken', 'input.client.clientSecret'] },
  { name: 'a token finish whose header has a name the transport refuses', run: async w => finishConnect(mintedHeaded, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu' } }, 'input')),
    refused: /invalid header name|request_failed/u },
  { name: "a signed call, with the app's x-amz-date and the call's authorization replaced", run: call(signed, { values: signedValues, headers: { 'x-amz-date': '19700101T000000Z' } }, '/a',
    { headers: { authorization: 'forged' } }) },
  ...['fr-par/x', 'FR-PAR', 'fr par'].map((region): Case => ({ name: `a signed call given the region ${region}`, run: call(signed, { values: { ...signedValues, region } }),
    refused: /header_value_invalid: signed \{region\}/u })),
  ...['a,b', 'a/b', 'a\r\nb'].map((accessKeyId): Case => ({ name: `a signed call given the access key id ${JSON.stringify(accessKeyId)}`,
    run: call(signed, { values: { ...signedValues, accessKeyId } }), refused: /header_value_invalid: signed \{accessKeyId\}/u })),
  ...['X-Amz-Signature', 'x-amz-credential'].map((name): Case => ({ name: `a signed call given the query parameter ${name}`, run: call(signed, { values: signedValues }, '/a', { query: { [name]: 'x' } }),
    refused: /request_failed/u })),
  ...['/a%2Fb', '/a%2fb'].map((path): Case => ({ name: `a signed call to the raw path ${path}, an encoded slash`, run: call(signed, { values: signedValues }, path), refused: /request_failed/u })),
  { name: 'a signed call whose JSON body cannot be serialized, so is never hashed', run: call(signed, { values: signedValues }, '/a', { method: 'POST', json: { n: 1n } }), refused: /BigInt/u },
  ...(['raw', 'multipart'] as const).map((body): Case => ({ name: `a signed upload with a ${body} file body, never hashed`,
    run: async w => (built(w, signedFiles, { values: signedValues }) as unknown as { objects: Record<'raw' | 'multipart', (args: unknown) => Promise<unknown>> })
      .objects[body](w.wrap({ file: new Blob(['kit']) }, 'args')), refused: /request_failed/u })),
  { name: 'a signed call given a bucket holding a dot', run: call(bucketed, { values: { ...signedValues, bucket: 'a.b' } }), refused: /base_value_invalid: signed \{bucket\}/u },
  { name: 'a signed call given a bucket holding a capital', run: call(bucketed, { values: { ...signedValues, bucket: 'MyBucket' } }), refused: /base_value_invalid: signed \{bucket\}/u },
  { name: 'a signed key finish given a bucket holding a capital', run: async w => finishConnect(bucketed, w.wrap({ secret: { secretAccessKey: 's' }, fetch: w.fetch, values: { ...signedValues, bucket: 'MyBucket' } }, 'input')),
    refused: /base_value_invalid: signed \{bucket\}/u },
  { name: 'a signed operation given a path value holding a slash', run: async w => (built(w, pathStyled, { values: { ...signedValues, bucket: 'b' } }) as unknown as ReturnType<typeof client<typeof pathStyled>>)
    .objects.get(w.wrap({ prefix: 'a/b' }, 'args')), refused: /param_invalid: prefix/u },
  { name: 'a signed call given a base path value holding a slash', run: call(pathStyled, { values: { ...signedValues, bucket: 'a/b' } }), refused: /base_value_invalid: signed \{bucket\}/u },
  { name: 'a signed key finish given a region the signature refuses', run: async w => finishConnect(signed, w.wrap({ secret: { secretAccessKey: 's' }, fetch: w.fetch, values: { ...signedValues, region: 'FR-PAR' } }, 'input')),
    refused: /header_value_invalid: signed \{region\}/u },
  { name: 'a signed key finish given a bucket holding a dot', run: async w => finishConnect(bucketed, w.wrap({ secret: { secretAccessKey: 's' }, fetch: w.fetch, values: { ...signedValues, bucket: 'a.b' } }, 'input')),
    refused: /base_value_invalid: signed \{bucket\}/u },
  ...[{ path: '/%zz' }, { path: '/a%2Fb' }, { path: '/', query: { 'x-amz-credential': 'x' } }].map((request): Case => ({ name: `a signed key finish whose identify request ${JSON.stringify(request)} cannot be signed`,
    run: async w => finishConnect(defineProvider({ ...signed, identify: { request } }), w.wrap({ secret: { secretAccessKey: 's' }, fetch: w.fetch, values: signedValues }, 'input')),
    refused: /request_failed/u })),
  ...['@other.kit.test/', 'https://other.kit.test/'].map((path): Case => ({ name: `a signed key finish whose identify path ${path} leaves the base's origin`,
    run: async w => finishConnect(defineProvider({ ...signed, identify: { request: { path } } }), w.wrap({ secret: { secretAccessKey: 's' }, fetch: w.fetch, values: signedValues }, 'input')),
    refused: /url_outside_origin/u })),
  { name: 'a signed key finish', run: async w => finishConnect(signed, w.wrap({ secret: { secretAccessKey: 's' }, fetch: w.fetch, get values() { return signedValues; } }, 'input')) },
  { name: "a client and a call carrying the app's own key", run: call(appKeyed, { values: { region: 'eu' }, appKey: 'app' }) },
  // The app's key is read where a call first needs it, as the token option is: its own refusal is that call's.
  { name: "a client built with no app's own key on an entry that names it, then its first call", run: call(appKeyed, { values: { region: 'eu' } }),
    refused: /template_missing: keyed \{appKey\}/u, allowed: ['options.appKey'] },
  ...APP_KEYS.map(([what, appKey]): Case => ({ name: `a client built with an app's own key that is ${what}, then its first call`, allowed: ['options.appKey'],
    refused: /(template_missing|header_value_invalid): keyed \{appKey\}/u, run: call(appKeyed, { values: { region: 'eu' }, appKey }) })),
  // A refusal of the client or of its first call before the app's key is needed reads neither it nor the token option.
  ...([['a list its page walk does not read', { pages: { kind: 'page', send: { query: 'page' }, list: 'items' } }, { path: '/a', paging: 'pages', records: 'other' }, /records_unpaged: op/u],
    ['a paging shape the entry does not declare', {}, { path: '/a', paging: 'nope' }, /paging_unknown: nope/u],
    ['notFound on a paged read', {}, { path: '/a', paging: 'cursor', notFound: 'null' }, /not_found_paged: op/u],
    ['an own HEAD holding a body', {}, { method: 'HEAD', path: '/a', json: true }, /head_unplaced: op/u]] as const).map(([what, paging, op, refused]): Case => ({
    name: `a client built on an entry naming the app's key, given one, with ${what}`, refused,
    run: w => client({ ...appKeyed, paging: { ...appKeyed.paging, ...paging }, operations: { op } }, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' }, appKey: 'app' }, 'options') as never) })),
  { name: "a client built on an entry naming the app's key, given one, with timeoutMs 0", refused: /^timeout_invalid$/u,
    run: w => client(appKeyed, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' }, appKey: 'app', timeoutMs: 0 }, 'options') as never) },
  { name: "a client built on an entry naming the app's key, given one, with a value its entry does not declare", refused: /value_undeclared: keyed other/u,
    run: w => client(appKeyed, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu', other: 'x' }, appKey: 'app' }, 'options') as never) },
  { name: "a first call on an entry naming the app's key, given one, refused for its values", refused: /header_value_invalid: keyed \{region\}/u,
    run: call(appKeyed, { values: { region: 'e\r\nu' }, appKey: 'app' }) },
  { name: "a first call on a typed host naming the app's key, given one, refused for its host", refused: PORT_REFUSED,
    run: call(defineProvider({ ...typedKey, http: { ...typedKey.http, headers: { 'x-app': '{appKey}' } } }), { values: { host: 'h:0' }, appKey: 'app' }) },
  { name: "a client built on an app's own entry naming the app's key in its base", refused: /app_key_unplaced: keyed/u,
    run: w => client({ ...appKeyed, http: { ...appKeyed.http, baseUrl: 'https://api.keyed.test/{appKey}' } }, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' }, appKey: 'app' }, 'options') as never) },
  ...([['`http.bases`', { http: { ...appKeyed.http, bases: { up: 'https://up.keyed.test/{appKey}' } } }],
    ['a query send', { auth: [{ kind: 'key', send: { query: { key: '{apiKey}', app: '{appKey}' } } }] }],
    ['an operation\'s path', { operations: { 'items.get': { path: '/items/{appKey}' } } }],
    ['a `save` value', { save: { kept: 'company.{appKey}' } }]] as const).map(([where, part]): Case => ({
    name: `a client built on an app's own entry naming the app's key in ${where}`, refused: /app_key_unplaced: keyed/u,
    run: w => client({ ...appKeyed, ...part }, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' }, appKey: 'app' }, 'options') as never) })),
  { name: "a client and a call on an entry that names no app key, given one whose read throws: never read",
    run: async w => {
      const api = client<typeof keyed>(keyed, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' }, get appKey(): string { throw new Error('appKey read'); } }, 'options') as never);
      w.phase();
      return api.request('/a', w.wrap({}, 'call'));
    } },
  { name: "a key finish on an entry that names no app key, given one whose read throws: never read",
    run: async w => finishConnect(keyed, w.wrap({ secret: { apiKey: 'k' }, fetch: w.fetch, values: { region: 'eu' }, get appKey(): string { throw new Error('appKey read'); } }, 'input') as never) },
  { name: "a key finish carrying the app's own key", run: async w => finishConnect(appKeyed, w.wrap({ secret: { apiKey: 'k' }, fetch: w.fetch, values: { region: 'eu' }, appKey: 'app' }, 'input')) },
  { name: "a token finish carrying the app's own key", run: async w => finishConnect(appMinted, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu' }, appKey: 'app' }, 'input')) },
  { name: "tokenSource carrying the app's own key", run: async w => tokenSource(appMinted, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu' }, appKey: 'app' }, 'input'))() },
  { name: "startConnect of an OAuth 2 entry whose calls carry the app's own key: none is asked", run: async w => startConnect(appRequesting, w.wrap({ clientId: 'c', redirectUri: CB, state: 's', values: { sub: 'acme' } }, 'input')), quiet: true },
  { name: "an OAuth finish carrying the app's own key", run: async w => finishConnect(appRequesting, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB, codeVerifier: 'v',
    fetch: w.fetch, onRevokeFailed: () => undefined, values: { sub: 'acme' }, appKey: 'app' }, 'input')) },
  { name: "a revoke sent as a request carrying the app's own key", run: async w => revokeGrant(appRequesting, w.wrap({ accessToken: 'a', client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' }, appKey: 'app' }, 'input')) },
  { name: "a client revoke carrying the app's own key", run: async w => revokeGrant(appSigning, w.wrap({ accessToken: 'a', client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' }, appKey: 'app' }, 'input')) },
  ...APP_KEYS.flatMap(([what, appKey]): Case[] => [
    { name: `a key finish given an app's own key that is ${what}`, allowed: ['input.appKey'], refused: /(template_missing|header_value_invalid): keyed \{appKey\}/u,
      run: async w => finishConnect(appKeyed, w.wrap({ secret: { apiKey: 'k' }, fetch: w.fetch, values: { region: 'eu' }, appKey }, 'input')) },
    { name: `a token finish given an app's own key that is ${what}`, allowed: ['input.appKey'], refused: /(template_missing|header_value_invalid): minted \{appKey\}/u,
      run: async w => finishConnect(appMinted, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu' }, appKey }, 'input')) },
    { name: `tokenSource given an app's own key that is ${what}`, allowed: ['input.appKey'], refused: /(template_missing|header_value_invalid): minted \{appKey\}/u,
      run: async w => tokenSource(appMinted, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu' }, appKey }, 'input'))() },
    { name: `an OAuth finish given an app's own key that is ${what}`, allowed: ['input.appKey'], refused: /(template_missing|header_value_invalid): hosted \{appKey\}/u,
      run: async w => finishConnect(appRequesting, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch,
        onRevokeFailed: () => undefined, values: { sub: 'acme' }, appKey }, 'input')) },
    { name: `a revoke sent as a request given an app's own key that is ${what}`, allowed: ['input.appKey'], refused: /(template_missing|header_value_invalid): hosted \{appKey\}/u,
      run: async w => revokeGrant(appRequesting, w.wrap({ accessToken: 'a', client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' }, appKey }, 'input')) },
    { name: `a client revoke given an app's own key that is ${what}`, allowed: ['input.appKey'], refused: /(template_missing|header_value_invalid): hosted \{appKey\}/u,
      run: async w => revokeGrant(appSigning, w.wrap({ accessToken: 'a', client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { sub: 'acme' }, appKey }, 'input')) },
  ]),
  ...[{ paging: 'c' }, { params: { a: { in: 'body', type: 'string' } } }, { json: true }, { result: { 'set-cookie': 'string' } }, { result: { 'Content-Length': 'integer' } },
    { graphql: 'query { a }' }, { noContent: 'null' }]
    .map((op): Case => ({ name: `a client built with an own HEAD operation holding ${JSON.stringify(op)}`, run: w => client(ownHead(op), w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' } }, 'options') as never),
      refused: /head_unplaced: o\.get/u })),
  { name: "a signed HEAD read, with the app's content-length", run: async w => (built(w, signedHead, { values: signedValues, headers: { 'content-length': '5' } }) as unknown as ReturnType<typeof client<typeof signedHead>>)
    .objects.get(w.wrap({ key: 'a' }, 'args')) },
  { name: 'startConnect of a signed entry whose values are read through a getter', run: async w => (startConnect as (entry: Entry, options: unknown) => Promise<unknown>)(signed, w.wrap({ get values() { return signedValues; } }, 'input')), quiet: true },
  // Refused as the operations are built, before the token option is read.
  ...([['a list its page walk does not read', { pages: { kind: 'page', send: { query: 'page' }, list: 'items' } }, { path: '/a', paging: 'pages', records: 'other' }, /records_unpaged: op/u],
    ['a paging shape the entry does not declare', {}, { path: '/a', paging: 'nope' }, /paging_unknown: nope/u],
    ['notFound on a paged read', {}, { path: '/a', paging: 'cursor', notFound: 'null' }, /not_found_paged: op/u]] as const).map(([what, paging, op, refused]): Case => ({
    name: `a client built with ${what}`, refused,
    run: w => client({ ...keyed, paging: { ...keyed.paging, ...paging }, operations: { op } }, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' } }, 'options') as never) })),
  // Built and called as one step: nothing of the token option is read before the call's refusal.
  { name: 'a client built, then its first call refused for its values', run: async w => (client(regional, w.wrap({ token: w.token, fetch: w.fetch,
    values: { sub: 'a', region: 'e\r\nu' } }, 'options')) as { request: (path: string) => Promise<unknown> }).request('/a'), refused: /header_value_invalid: regional \{region\}/u },
  ...[0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 31, '30000'].map((timeoutMs): Case => ({ name: `a client built with timeoutMs ${typeof timeoutMs === 'string' ? `'${timeoutMs}'` : String(timeoutMs)}`,
    run: w => client(keyed, w.wrap({ token: w.token, fetch: w.fetch, clientId: 'c', values: { region: 'eu' }, timeoutMs }, 'options') as never), refused: /^timeout_invalid$/u })),
  ...['h:443', 'h:0', 'h:65536', 'h:08443', 'h:1:2', ':8443', 'h:25', 'h/..', 'h/%2e%2e', 'h/a?b', 'h/a#b', 'h/a\\b', 'h//a', 'h/a/', 'h/\u00E9'].map((host): Case => ({
    name: `a call on a typed host given ${JSON.stringify(host)}`, run: call(typedKey, { values: { host } }), refused: PORT_REFUSED })),
  { name: 'a call on a typed host with a port and a prefix', run: call(typedKey, { values: { host: 'h.typed.test:8443/kit' } }) },
  ...['h.typed.test:8443', 'h.typed.test/kit'].map((site): Case => ({ name: `a call on a whole host only \`save\` fills given ${JSON.stringify(site)}`,
    run: call(typedSaved, { values: { site } }), refused: PORT_REFUSED })),
  { name: 'a call on a typed host given a blocked address with a port', refused: /request_failed address_blocked/u,
    run: w => built(w, typedKey, { values: { host: '127.0.0.1:8443' } }).request('/a', {})
      .catch((error: unknown) => { throw new Error(`${(error as Error).message} ${String((error as ProviderHttpError).detail)}`); }) },
  { name: 'a call on a hosted name given a port', run: call(regional, { values: { sub: 'a:8443', region: 'eu' } }), refused: /base_value_invalid: regional \{sub\}/u },
  ...['h:0443', 'h/..', 'h/%2e%2e', 'h/a?b', 'h/a#b', 'h/a\\b', 'h//a', 'h/a/', 'h/\u00E9'].map((host): Case => ({ name: `startConnect on a typed host given ${JSON.stringify(host)}`,
    run: async w => startConnect(typedOauth, w.wrap({ clientId: 'c', redirectUri: CB, state: 's', values: { host } }, 'input')), refused: PORT_REFUSED })),
  { name: 'startConnect on a typed host with a port and a prefix', run: async w => startConnect(typedOauth, w.wrap({ clientId: 'c', redirectUri: CB, state: 's', values: { host: 'h.typed.test:8443/kit' } }, 'input')), quiet: true },
  { name: 'an OAuth finish on a typed host given h:65536', run: async w => finishConnect(typedOauth, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB,
    codeVerifier: 'v', fetch: w.fetch, onRevokeFailed: () => undefined, values: { host: 'h:65536' } }, 'input')), refused: PORT_REFUSED },
  { name: 'refreshGrant on a typed host given h:+1', run: async w => refreshGrant(typedOauth, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), 'r',
    w.wrap({ fetch: w.fetch, values: { host: 'h:+1' } }, 'input')), refused: PORT_REFUSED },
  { name: 'an RFC 7009 revoke on a typed host given h:1e3', run: async w => revokeGrant(typedOauth, w.wrap({ accessToken: 'a', refreshToken: 'r',
    client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { host: 'h:1e3' } }, 'input')), refused: PORT_REFUSED },
  { name: 'a token request on a typed host given h:443', run: async w => requestToken(typedToken, w.wrap({ secret: { password: 's' }, fetch: w.fetch, values: { server: 'h:443' } }, 'input')),
    refused: PORT_REFUSED },
  { name: 'a token finish on a typed host given h:443', run: async w => finishConnect(typedToken, w.wrap({ secret: { password: 's' }, fetch: w.fetch, values: { server: 'h:443' } }, 'input')),
    refused: PORT_REFUSED },
  { name: 'authorizeUrl with the chosen field set to another region\'s paired host', run: w => authorizeUrl(pairedOauth, w.wrap({ clientId: 'c', redirectUri: CB,
    scopes: ['a'], state: 's', codeChallenge: 'c', values: { apiHost: 'www.eu.paired.test' } }, 'input')), refused: PAIRED_REFUSED },
  { name: 'startConnect with the chosen field set to another region\'s paired host', run: async w => startConnect(pairedOauth, w.wrap({ clientId: 'c', redirectUri: CB,
    state: 's', values: { apiHost: 'www.eu.paired.test' } }, 'input')), refused: /connect_field_invalid: apiHost/u },
  { name: 'an OAuth finish given a paired host as a value', run: async w => finishConnect(pairedOauth, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k',
    redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, onRevokeFailed: () => undefined, values: { apiHost: 'api.paired.test', webHost: 'evil.test' } }, 'input')),
  refused: /value_undeclared: paired webHost/u },
  { name: 'exchangeCode given a paired host as a value', run: async w => exchangeCode(pairedOauth, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'),
    w.wrap({ code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, values: { apiHost: 'api.paired.test', webHost: 'evil.test' } }, 'input')),
  refused: /value_undeclared: paired webHost/u },
  { name: 'refreshGrant with the chosen field in another case', run: async w => refreshGrant(pairedOauth, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), 'r',
    w.wrap({ fetch: w.fetch, values: { apiHost: 'API.EU.PAIRED.TEST' } }, 'input')), refused: PAIRED_REFUSED },
  { name: 'an RFC 7009 revoke with the chosen field in another case', run: async w => revokeGrant(pairedOauth, w.wrap({ accessToken: 'a', refreshToken: 'r',
    client: { clientId: 'c', clientSecret: 's' }, fetch: w.fetch, values: { apiHost: 'API.EU.PAIRED.TEST' } }, 'input')), refused: PAIRED_REFUSED },
  { name: 'a token request with the chosen field outside its choices', run: async w => requestToken(pairedToken, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch,
    values: { apiHost: 'api.other.test' } }, 'input')), refused: PAIRED_REFUSED },
  { name: 'tokenSource with the chosen field outside its choices', run: async w => tokenSource(pairedToken, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch,
    values: { apiHost: 'www.paired.test' } }, 'input'))(), refused: PAIRED_REFUSED },
  { name: 'a call with a kept choice beside a named host equal to a paired host', run: call(pairedNamed, { values: { apiHost: 'api.paired.test', apiDomain: 'www.eu.paired.test' } }),
    refused: PAIRED_REFUSED },
  { name: "authorizeUrl on an app's entry whose paired record lacks the choice", run: w => authorizeUrl(pairedHoled, w.wrap({ clientId: 'c', redirectUri: CB,
    scopes: ['a'], state: 's', codeChallenge: 'c', values: { apiHost: 'api.eu.paired.test' } }, 'input')), refused: PAIRED_REFUSED },
  { name: "an OAuth finish on an app's entry whose paired host holds a port", run: async w => finishConnect(pairedPorted, w.wrap({ client: { clientId: 'c', clientSecret: 's' },
    code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, onRevokeFailed: () => undefined, values: { apiHost: 'api.paired.test' } }, 'input')),
  refused: /base_value_invalid: paired \{webHost\}/u },
  { name: "refreshGrant on an app's entry with two fields that each choose a host", run: async w => refreshGrant(twoChosen, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), 'r',
    w.wrap({ fetch: w.fetch, values: { apiHost: 'api.paired.test', webHost: 'www.paired.test' } }, 'input')), refused: /host_split: paired/u },
  { name: 'an OAuth finish on a typed site beside a fixed API host', run: async w => finishConnect(siteOauth, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k',
    redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, onRevokeFailed: () => undefined, values: { v: 'acme' } }, 'input')) },
  { name: 'exchangeCode on a typed site given a port', run: async w => exchangeCode(siteOauth, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'),
    w.wrap({ code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch, values: { v: 'acme:8443' } }, 'input')), refused: /base_value_invalid: site \{v\}/u },
  ...([['a fixed token URL beside a typed base', kekaShaped], ['two typed fields', twoTyped]] as const).flatMap(([what, entry]): Case[] => [
    { name: `startConnect with ${what}`, run: async w => startConnect(entry, w.wrap({ clientId: 'c', redirectUri: CB, state: 's', values: { v: 'acme', w: 'org' } }, 'input')),
      refused: /host_split: site/u },
    { name: `an OAuth finish with ${what}`, run: async w => finishConnect(entry, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB,
      codeVerifier: 'v', fetch: w.fetch, onRevokeFailed: () => undefined, values: { v: 'acme', w: 'org' } }, 'input')), refused: /host_split: site/u },
    { name: `refreshGrant with ${what}`, run: async w => refreshGrant(entry, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), 'r',
      w.wrap({ fetch: w.fetch, values: { v: 'acme', w: 'org' } }, 'input')), refused: /host_split: site/u },
    { name: `a client built with ${what}`, run: w => client(entry, w.wrap({ token: w.token, fetch: w.fetch, values: { v: 'acme', w: 'org' } }, 'options')),
      refused: /host_split: site/u }]),
  { name: 'a connect, a refresh at a fixed host and a call on a typed base', refused: /host_split: site/u, run: async w => {
    // Each token names the host that issued it; one sent to another host is the leak.
    const leaks: string[] = [];
    const fetch = ((input: string | Request, init?: RequestInit) => {
      void w.fetch(input);
      const request = new Request(input, init);
      const { host } = new URL(request.url);
      const issuer = /^Bearer \w+@(.+)$/u.exec(request.headers.get('authorization') ?? '')?.[1];
      if (issuer !== undefined && issuer !== host) leaks.push(`${issuer}'s token sent to ${host}`);
      return Promise.resolve(Response.json({ id: 'x', access_token: `a@${host}`, refresh_token: `r@${host}`, token_type: 'bearer' }));
    }) as typeof globalThis.fetch;
    const values = { v: 'acme' };
    await finishConnect(refreshedAtFixed, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB, codeVerifier: 'v', fetch,
      onRevokeFailed: () => undefined, values }, 'input'));
    w.phase();
    const { accessToken } = await refreshGrant(refreshedAtFixed, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), 'r', w.wrap({ fetch, values }, 'input'));
    w.phase();
    await call(refreshedAtFixed, { fetch, values, token: () => Promise.resolve(accessToken) })(w);
    throw new Error(leaks.join('; '));
  } },
  { name: 'a call, a refresh and a connect on a paired region', run: async w => {
    const values = { apiHost: 'api.eu.paired.test' };
    await finishConnect(pairedOauth, w.wrap({ client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: w.fetch,
      onRevokeFailed: () => undefined, values }, 'input'));
    w.phase();
    await refreshGrant(pairedOauth, w.wrap({ clientId: 'c', clientSecret: 's' }, 'client'), 'r', w.wrap({ fetch: w.fetch, values }, 'input'));
    w.phase();
    await call(pairedOauth, { values })(w);
  } },
];

describe('every public entry point takes its caller\'s options apart once, at its top', () => {
  it.each(cases)('$name: each property read once, nothing read after the first secret read, a refusal reading no secret and sending nothing', async ({ run, refused, allowed = [], quiet, check }) => {
    const w = watcher([...OAUTH_SECRETS, ...FORM_SECRETS, ...APP_SECRETS]);
    const outcome = await Promise.resolve().then(() => run(w)).then(result => ({ result }), (error: unknown) => ({ error: (error as Error).message }));
    const { twice, late, secrets, requests } = w.verdict();
    expect({ twice, late }).toEqual({ twice: [], late: [] });
    if (refused === undefined) {
      expect(outcome).toHaveProperty('result');
      expect(requests > 0).toBe(quiet !== true);
      if ('result' in outcome) check?.(outcome.result);
    } else {
      expect('error' in outcome ? outcome.error : 'resolved').toMatch(refused);
      expect({ secrets, requests }).toEqual({ secrets: allowed, requests: 0 });
    }
  });
});

describe("a client's own `timeoutMs`", () => {
  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 31, '30000'])('hostile: %o is timeout_invalid when the client is built, refused with zero client id and token reads and zero requests', timeoutMs => {
    const reads = { clientId: 0, token: 0, requests: 0 };
    const options = { get clientId() { reads.clientId += 1; return 'c'; }, get token() { reads.token += 1; return 'k'; }, values: { region: 'eu' }, timeoutMs,
      fetch: () => { reads.requests += 1; return Promise.resolve(Response.json({})); } };
    expect(() => client(keyed, options as never)).toThrow(new TypeError('timeout_invalid'));
    expect(reads).toEqual({ clientId: 0, token: 0, requests: 0 });
  });

  it('a getter answering 1 then 10⁹ is read once, and the 1 ms it checked is what each attempt waits: one read, one request, unavailable', async () => {
    let reads = 0;
    let requests = 0;
    // An answer that never comes: only the timeout the client uses ends the call.
    const fetch = (input: Request) => { requests += 1; return new Promise<Response>((_resolve, reject) => { input.signal.addEventListener('abort', () => { reject(new Error('aborted')); }); }); };
    const api = client(keyed, { token: 'k', fetch: fetch as typeof globalThis.fetch, values: { region: 'eu' }, get timeoutMs() { reads += 1; return reads === 1 ? 1 : 1e9; } });
    await expect(api.request('/a')).rejects.toMatchObject({ code: 'unavailable' });
    expect({ reads, requests }).toEqual({ reads: 1, requests: 1 });
  });
});

describe('a client and its token source keep the values they were built with', () => {
  /** A `token` sign-in on the person's own server, as Seafile's: the password asks for a token on the host it fills. */
  const served = defineProvider({ id: 'served', name: 'Served', fields: [{ name: 'server', title: 'Server' }, { name: 'username', title: 'Email' },
    { name: 'password', title: 'Password', secret: true }],
  auth: [{ kind: 'token', request: { url: 'https://{server}/auth-token/', json: true, token: 'token', body: { username: '{username}', password: '{password}' } } }],
  http: { baseUrl: 'https://{server}', host: '*' } });
  /** Every request's host and what it carried: the token request the password, a call its token; a call's first attempt
   * after `revoke` is refused, as a server that revoked its tokens answers. */
  const server = () => {
    const seen: string[] = [];
    let issued = 0;
    let revoked = false;
    const fetch = (async (input: string | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const { host, pathname } = new URL(request.url);
      if (pathname === '/auth-token/') {
        seen.push(`${host} password ${String((await request.json() as { password?: unknown }).password)}`);
        issued += 1;
        return Response.json({ token: `tok-${String(issued)}@${host}` });
      }
      const token = request.headers.get('authorization') ?? '';
      seen.push(`${host} ${token}`);
      if (revoked && token.endsWith('tok-1@a.served.test')) return Response.json({}, { status: 401 });
      return Response.json({});
    }) as typeof globalThis.fetch;
    return { seen, fetch, revoke: () => { revoked = true; } };
  };

  it.each(['before', 'after'] as const)('hostile: values the app changes %s the first call send every request, the renewal\'s password included, to the host built with: three token requests at most, all on it, two password reads and one token option read', async when => {
    const world = server();
    const values = { server: 'a.served.test', username: 'me@a.test' };
    const reads = { password: 0, token: 0 };
    const token = tokenSource(served, { secret: { get password() { reads.password += 1; return 'pw'; } }, values, fetch: world.fetch });
    const api = client(served, { get token() { reads.token += 1; return token; }, values, fetch: world.fetch });
    if (when === 'before') values.server = 'b.served.test';
    await api.request('/me');
    values.server = 'b.served.test';
    world.revoke();
    await api.request('/me');
    expect(world.seen.filter(line => !line.startsWith('a.served.test '))).toEqual([]);
    expect({ reads, seen: world.seen }).toEqual({ reads: { password: 2, token: 1 }, seen: ['a.served.test password pw', 'a.served.test Bearer tok-1@a.served.test',
      'a.served.test Bearer tok-1@a.served.test', 'a.served.test password pw', 'a.served.test Bearer tok-2@a.served.test'] });
  });

  it.each(['before', 'after'] as const)('hostile: an OAuth 2 client whose values the app changes %s the first call sends every call, and its credential value, as built: one client id and one token option read, two requests', async when => {
    const sent: string[] = [];
    const fetch = ((input: Request) => { sent.push(`${new URL(input.url).host} ${input.headers.get('authorization') ?? ''}`); return Promise.resolve(Response.json({})); }) as typeof globalThis.fetch;
    const values = { sub: 'one' };
    const reads = { clientId: 0, token: 0 };
    const api = client(requesting, { get token() { reads.token += 1; return 'tok'; }, get clientId() { reads.clientId += 1; return 'c'; }, values, fetch });
    if (when === 'before') values.sub = 'two';
    await api.request('/me');
    values.sub = 'two';
    await api.request('/me');
    expect({ reads, sent }).toEqual({ reads: { clientId: 1, token: 1 }, sent: ['one.hosted.test R one tok', 'one.hosted.test R one tok'] });
  });
});

describe('what a step sends is what it read once, and checked, before a secret', () => {
  const answering = () => fakeFetch([{ url: /./u, respond: () => Response.json({ id: 'x', access_token: 'a', refresh_token: 'r', token_type: 'bearer' }) }]);
  const counting = () => {
    const reads = { token: 0 };
    return { reads, token: () => { reads.token += 1; return Promise.resolve('tok'); } };
  };

  it("exchangeCode reads an app's own entry's `exchangeParams` once, before the client secret, so a second read naming `code` is never sent: one read each and one request", async () => {
    const http = answering();
    const log: string[] = [];
    const auth = { ...oauthAuth, get exchangeParams() { log.push('params'); return log.length === 1 ? { expiring: '1' } : { expiring: '0', code: 'evil', client_secret: 'evil' }; } };
    await exchangeCode({ ...bare, auth: [auth] }, { clientId: 'c', get clientSecret() { log.push('secret'); return 's'; } },
      { code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: http.fetch, values: { sub: 'acme' } });
    const body = new URLSearchParams(http.calls[0]?.body);
    expect([log, http.calls.length, body.get('expiring'), body.getAll('code'), body.getAll('client_secret')]).toEqual([['params', 'secret'], 1, '1', ['k'], ['s']]);
  });

  it('two calls on one client, a header and a credential value changed between them: the second sends the new header and the value as built, one token read and two requests', async () => {
    const http = answering();
    const { reads, token } = counting();
    const values = { region: 'eu' };
    const headers = { 'x-app': 'one' };
    const api = client(keyed, { token, values, headers, fetch: http.fetch });
    await api.request('/a');
    values.region = 'us';
    headers['x-app'] = 'two';
    await api.request('/b');
    expect({ ...reads, requests: http.calls.length, sent: http.calls.map(sent => [sent.headers['x-auth'], sent.headers['x-app'], sent.headers['x-region']]) })
      .toEqual({ token: 1, requests: 2, sent: [['K eu tok', 'one', 'eu'], ['K eu tok', 'two', 'eu']] });
  });

  it('a token option read through a getter is read once, at the first call, never when the client is built: two calls send the token read, one read and two requests', async () => {
    const http = answering();
    let reads = 0;
    const api = client(keyed, { get token() { reads += 1; return reads === 1 ? 'first' : 'second'; }, values: { region: 'eu' }, fetch: http.fetch });
    const built = reads;
    await api.request('/a');
    await api.request('/b');
    expect({ built, reads, sent: http.calls.map(sent => sent.headers['x-auth']) }).toEqual({ built: 0, reads: 1, sent: ['K eu first', 'K eu first'] });
  });

  it("a signed HEAD given the app's content-length 5 sends no body and no content-length, signed over the empty payload's hash: one secret read and one request", async () => {
    const http = fakeFetch([{ url: /./u, respond: () => new Response(null, { headers: { 'content-type': 'text/plain' } }) }]);
    const { reads, token } = counting();
    const api = client(signedHead, { token, values: signedValues, headers: { 'content-length': '5' }, fetch: http.fetch });
    await expect(api.objects.get({ key: 'a' })).resolves.toEqual({ 'content-type': 'text/plain' });
    expect({ ...reads, sent: http.calls.map(sent => [sent.method, sent.bytes.length, sent.headers['x-amz-content-sha256'], sent.headers['content-length']]) })
      .toEqual({ token: 1, sent: [['HEAD', 0, sha256(''), undefined]] });
  });

  it("a signed GET given the app's content-length and transfer-encoding sends neither and signs neither: one secret read and one request", async () => {
    const http = fakeFetch([{ url: /./u, respond: () => new Response('<R/>', { headers: { 'content-type': 'application/xml' } }) }]);
    const { reads, token } = counting();
    const api = client(signed, { token, values: signedValues, headers: { 'content-length': '5', 'transfer-encoding': 'chunked' }, fetch: http.fetch });
    await api.request('/a');
    expect({ ...reads, sent: http.calls.map(sent => [sent.method, sent.headers['content-length'], sent.headers['transfer-encoding'],
      /SignedHeaders=([^,]+)/u.exec(sent.headers.authorization ?? '')?.[1]]) })
      .toEqual({ token: 1, sent: [['GET', undefined, undefined, 'host;x-amz-content-sha256;x-amz-date']] });
  });

  it("a body the engine sends goes out framed by the engine alone: an app's and a call's content-length and transfer-encoding are dropped and never signed, a file's length set: one secret read per client and one request per call", async () => {
    const framing = { 'content-length': '5', 'transfer-encoding': 'chunked' };
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
    const { reads, token } = counting();
    const keyedFiles = defineProvider({ ...keyed, operations: signedFiles.operations });
    const plain = client(keyedFiles, { token, values: { region: 'eu' }, headers: framing, fetch: http.fetch });
    const sigv4 = client(signed, { token, values: signedValues, headers: framing, fetch: http.fetch });
    const bodies = [{ json: { a: 1 } }, { json: null }, { form: { a: 'b' } }, { form: {} }] as const;
    for (const api of [plain, sigv4]) for (const body of bodies) await api.request('/a', { method: 'POST', headers: framing, ...body });
    const files = plain as unknown as { objects: Record<'raw' | 'multipart', (args: object) => Promise<unknown>> };
    await files.objects.raw({ file: new Blob(['kit-bytes']) });
    await files.objects.multipart({ file: new Blob(['kit-bytes']) });
    expect({ ...reads, sent: http.calls.map(sent => [sent.headers['content-length'], sent.headers['transfer-encoding'],
      /SignedHeaders=([^,]+)/u.exec(sent.headers.authorization ?? '')?.[1], sent.bytes.length]) })
      .toEqual({ token: 2, sent: [
        ...[7, 4, 3, 0].map(length => [undefined, undefined, undefined, length]),
        ...[7, 4, 3, 0].map(length => [undefined, undefined, 'content-type;host;x-amz-content-sha256;x-amz-date', length]),
        ['9', undefined, undefined, 9], [String(http.calls.at(-1)?.bytes.length), undefined, undefined, http.calls.at(-1)?.bytes.length]] });
  });

  it("a call's headers read through a getter are read once and sent as read: one token read and one request", async () => {
    const http = answering();
    const { reads, token } = counting();
    let answers = 0;
    const call = { get headers() { answers += 1; return { 'x-call': `v${String(answers)}` }; } };
    await client(keyed, { token, values: { region: 'eu' }, fetch: http.fetch }).request('/a', call);
    expect({ ...reads, requests: http.calls.length, answers, sent: http.calls[0]?.headers['x-call'] }).toEqual({ token: 1, requests: 1, answers: 1, sent: 'v1' });
  });

  it('a start, an OAuth finish and a form finish each read a getter-backed `values` once: zero, two and one requests', async () => {
    const counted = <V>(sub: V) => { const seen = { reads: 0 }; return { seen, get values() { seen.reads += 1; return sub; } }; };
    const start = counted({ sub: 'acme' });
    await startConnect(hosted, { clientId: 'c', redirectUri: CB, state: 's', get values() { return start.values; } });
    const oauth = answering();
    const finish = counted({ sub: 'acme' });
    await finishConnect(hosted, { client: { clientId: 'c', clientSecret: 's' }, code: 'k', redirectUri: CB, codeVerifier: 'v', fetch: oauth.fetch,
      onRevokeFailed: () => undefined, get values() { return finish.values; } });
    const form = answering();
    const key = counted({ region: 'eu' });
    await finishConnect(keyed, { secret: { apiKey: 'k' }, fetch: form.fetch, get values() { return key.values; } });
    expect([start.seen.reads, finish.seen.reads, oauth.calls.length, key.seen.reads, form.calls.length]).toEqual([1, 1, 2, 1, 1]);
  });

  it('a JSON body is serialized once, before the token is read, and a 307 sends those bytes again: one body read, one token read and two requests', async () => {
    let hop = 0;
    const http = fakeFetch([{ url: /./u, respond: () => (hop++ === 0 ? new Response(null, { status: 307, headers: { location: '/b' } }) : Response.json({})) }]);
    const { reads, token } = counting();
    const order: number[] = [];
    let answers = 0;
    const json = { get name() { answers += 1; order.push(reads.token); return `n${String(answers)}`; } };
    await client(keyed, { token, values: { region: 'eu' }, fetch: http.fetch }).request('/a', { method: 'POST', json });
    expect({ ...reads, requests: http.calls.length, answers, readBeforeToken: order, bodies: http.calls.map(sent => sent.body) })
      .toEqual({ token: 1, requests: 2, answers: 1, readBeforeToken: [0], bodies: ['{"name":"n1"}', '{"name":"n1"}'] });
  });

  it('hostile: a JSON body that cannot be serialized is refused with zero token reads and zero requests', async () => {
    const http = answering();
    const { reads, token } = counting();
    await expect(client(keyed, { token, values: { region: 'eu' }, fetch: http.fetch }).request('/a', { method: 'POST', json: { n: 1n } })).rejects.toThrow(TypeError);
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  it('hostile: a GET given a JSON body or a form is request_failed with zero token reads and zero requests', async () => {
    const http = answering();
    const { reads, token } = counting();
    const api = client(keyed, { token, values: { region: 'eu' }, fetch: http.fetch });
    await expect(api.request('/a', { method: 'GET', json: { a: 1 } })).rejects.toThrow(new ProviderHttpError('request_failed', null));
    await expect(api.request('/a', { form: { a: '1' } })).rejects.toThrow(new ProviderHttpError('request_failed', null));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  it('hostile: a credential header whose name the transport refuses is header_value_invalid on a call (zero token reads) and at a key finish (zero secret reads), with zero requests', async () => {
    const http = answering();
    const { reads, token } = counting();
    await expect(client(named, { token, fetch: http.fetch }).request('/a')).rejects.toThrow(new TypeError('header_value_invalid: named bad name'));
    let secret = 0;
    await expect(finishConnect(named, { secret: { get apiKey() { secret += 1; return 'k'; } }, fetch: http.fetch })).rejects.toThrow(new TypeError('header_value_invalid: named bad name'));
    expect({ ...reads, secret, requests: http.calls.length }).toEqual({ token: 0, secret: 0, requests: 0 });
  });

  it('hostile: a token request whose headers hold a name the transport refuses is request_failed with zero secret reads and zero requests', async () => {
    const http = answering();
    let secret = 0;
    await expect(tokenSource(mintedHeaded, { secret: { get clientSecret() { secret += 1; return 's'; } }, values: { region: 'eu' }, fetch: http.fetch })())
      .rejects.toThrow(new ProviderHttpError('request_failed', null));
    expect({ secret, requests: http.calls.length }).toEqual({ secret: 0, requests: 0 });
  });

  it('hostile: a client revoke whose headers hold a name the transport refuses is request_failed with zero client id, client secret and token reads and zero requests', async () => {
    const http = answering();
    const reads = { clientId: 0, secret: 0, token: 0 };
    await expect(revokeGrant(badlyHeaded, { get accessToken() { reads.token += 1; return 'a'; }, fetch: http.fetch, values: { sub: 'acme' },
      client: { get clientId() { reads.clientId += 1; return 'c'; }, get clientSecret() { reads.secret += 1; return 's'; } } })).rejects.toThrow(new ProviderHttpError('request_failed', null));
    expect({ ...reads, requests: http.calls.length }).toEqual({ clientId: 0, secret: 0, token: 0, requests: 0 });
  });

  it('hostile: tokenSource given a kept value as `undefined` checks it as given: template_missing with zero secret reads and zero requests', async () => {
    const http = answering();
    let secret = 0;
    await expect(tokenSource(kept, { secret: { get clientSecret() { secret += 1; return 's'; } }, values: { region: 'eu', account: undefined }, fetch: http.fetch })())
      .rejects.toThrow(new TypeError('template_missing: minted {account}'));
    expect({ secret, requests: http.calls.length }).toEqual({ secret: 0, requests: 0 });
  });

  it('a kept value absent at a token request stands in; given later, it is checked as given: one secret read and one request, then zero and zero', async () => {
    const http = answering();
    let secret = 0;
    const source = (values: Record<string, string>) => tokenSource(kept, { secret: { get clientSecret() { secret += 1; return 's'; } }, values: values as never, fetch: http.fetch })();
    await source({ region: 'eu' });
    await expect(source({ region: 'eu', account: '..' })).rejects.toThrow(new TypeError('base_value_invalid: minted {account}'));
    expect({ secret, requests: http.calls.length }).toEqual({ secret: 1, requests: 1 });
  });

  it("tokenSource given a class instance whose secret, fetch and app key are private fields behind getters requests and renews with them, each read once a request: two requests", async () => {
    const http = answering();
    class Options {
      readonly #secret = 's';
      readonly #key = 'app';
      readonly #fetch = http.fetch;
      readonly reads = { secret: 0, fetch: 0, appKey: 0 };
      readonly values = { region: 'eu' };
      get secret() { this.reads.secret += 1; return { clientSecret: this.#secret }; }
      get fetch() { this.reads.fetch += 1; return this.#fetch; }
      get appKey() { this.reads.appKey += 1; return this.#key; }
    }
    const options = new Options();
    const source = tokenSource(appMinted, options);
    const built = { ...options.reads };
    expect([await source(), await source('a')]).toEqual(['a', 'a']);
    expect({ built, reads: options.reads, sent: http.calls.map(call => [call.headers['x-app'], call.body]) }).toEqual({ built: { secret: 0, fetch: 0, appKey: 0 },
      reads: { secret: 2, fetch: 2, appKey: 2 }, sent: [['app', 'secret=s&region=eu&devKey=app'], ['app', 'secret=s&region=eu&devKey=app']] });
  });

  it('hostile: a call its values refuse is refused again whatever the app then changes: the client keeps the values it was built with, zero token reads and zero requests; a client built with corrected values sends, one and one', async () => {
    const http = answering();
    const { reads, token } = counting();
    const values = { sub: 'first', region: 'e\r\nu' };
    const api = client(regional, { token, values, fetch: http.fetch });
    await expect(api.request('/a')).rejects.toThrow(new TypeError('header_value_invalid: regional {region}'));
    values.sub = 'second';
    values.region = 'eu';
    await expect(api.request('/a')).rejects.toThrow(new TypeError('header_value_invalid: regional {region}'));
    const refused = { ...reads, requests: http.calls.length };
    await client(regional, { token, values, fetch: http.fetch }).request('/a');
    expect({ refused, ...reads, requests: http.calls.length, sent: http.calls.map(sent => sent.url) })
      .toEqual({ refused: { token: 0, requests: 0 }, token: 1, requests: 1, sent: ['https://second.regional.test/a'] });
  });

  it("a paged walk is one call: the app's values and headers read once, before the token, and a change between its pages changes neither page, one token read and two requests", async () => {
    let page = 0;
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({ next: page++ === 0 ? 'c2' : null }) }]);
    const { reads, token } = counting();
    const app = { region: 'eu', header: 'one' };
    const seen: number[] = []; // the token reads made before each read of a value or a header
    const values = { get region() { seen.push(reads.token); return app.region; } };
    const headers = { get 'x-app'() { seen.push(reads.token); return app.header; } };
    for await (const answer of client(keyed, { token, values, headers, fetch: http.fetch }).paginate('cursor', '/list')) {
      expect(answer).toBeTypeOf('object');
      Object.assign(app, { region: 'us', header: 'two' });
    }
    expect({ ...reads, requests: http.calls.length, seen, sent: http.calls.map(sent => [sent.url, sent.headers['x-auth'], sent.headers['x-region'], sent.headers['x-app']]) })
      .toEqual({ token: 1, requests: 2, seen: [0, 0], sent: [['https://api.keyed.test/list', 'K eu tok', 'eu', 'one'], ['https://api.keyed.test/list?cursor=c2', 'K eu tok', 'eu', 'one']] });
  });

  it("a paged walk's JSON body is serialized as a plain call's, as its root: the same bytes, the `toJSON` key the root's, one token read and three requests", async () => {
    let page = 0;
    const http = fakeFetch([{ url: /\/list/u, respond: () => Response.json({ next: page++ === 0 ? 'c2' : null }) }, { url: /./u, respond: () => Response.json({}) }]);
    const { reads, token } = counting();
    const keys: string[] = [];
    const body = () => ({ toJSON(key: string) { keys.push(key); return { key, q: 1 }; } });
    const api = client(keyed, { token, values: { region: 'eu' }, fetch: http.fetch });
    await api.request('/one', { method: 'POST', json: body() });
    for await (const answer of api.paginate('posted', '/list', { method: 'POST', json: body() })) expect(answer).toBeTypeOf('object');
    expect({ ...reads, requests: http.calls.length, keys, bodies: http.calls.map(sent => sent.body) })
      .toEqual({ token: 1, requests: 3, keys: ['', ''], bodies: ['{"key":"","q":1}', '{"key":"","q":1}', '{"key":"","q":1,"cursor":"c2"}'] });
  });

  it('hostile: a GET walk whose cursor goes in the body is request_failed before its first page, and a GET operation paged so is refused when its client is built: zero token reads and zero requests', async () => {
    let page = 0;
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({ next: page++ === 0 ? 'c2' : null }) }]);
    const { reads, token } = counting();
    await expect(walked(client(keyed, { token, values: { region: 'eu' }, fetch: http.fetch }).paginate('posted', '/list', { query: { a: '1' } })))
      .rejects.toThrow(new ProviderHttpError('request_failed', null));
    const declared = defineProvider({ ...keyed, operations: { 'items.posted': { path: '/items', paging: 'posted' } } });
    expect(() => client(declared, { token, values: { region: 'eu' }, fetch: http.fetch })).toThrow(new TypeError('paging_unplaced: items.posted'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  it("hostile: a GraphQL call on an app's own base ending in `//` is base_host_refused: zero token reads and zero requests", async () => {
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
    const { reads, token } = counting();
    const graphql = defineProvider({ id: 'graphed', name: 'Graphed', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.graphed.test/graphql/' },
      operations: { 'products.list': { graphql: 'query { products { id } }' } } });
    await expect(client(graphql, { token, baseUrl: 'https://api.graphed.test/graphql//', fetch: http.fetch }).products.list())
      .rejects.toThrow(new TypeError('base_host_refused: graphed'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  it('hostile: an operation whose `firstPage` parameter is unpaged, or in its path, is param_first_unplaced when its client is built: zero token reads and zero requests', () => {
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
    const { reads, token } = counting();
    for (const operations of [{ 'items.list': { path: '/items', params: { q: { in: 'query', type: 'string', firstPage: true } } } },
      { 'items.list': { path: '/items/{q}', paging: 'cursor', params: { q: { in: 'path', type: 'string', firstPage: true } } } }] as const) {
      expect(() => client(defineProvider({ ...keyed, operations }), { token, values: { region: 'eu' }, fetch: http.fetch }))
        .toThrow(new TypeError('param_first_unplaced: items.list q'));
    }
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  it("a walk sends its JSON body's first serialization, a number no double holds included: on a call, on both pages of a walk with a query cursor and beside a body cursor, one token read and five requests", async () => {
    let page = 0;
    const http = fakeFetch([{ url: /\/list/u, respond: () => Response.json({ next: page++ % 2 === 0 ? 'c2' : null }) }, { url: /./u, respond: () => Response.json({}) }]);
    const { reads, token } = counting();
    const { rawJSON } = JSON as unknown as { rawJSON: (text: string) => unknown };
    const body = () => ({ toJSON: () => ({ n: rawJSON('9007199254740993'), q: 1 }) });
    const api = client(keyed, { token, values: { region: 'eu' }, fetch: http.fetch });
    await api.request('/one', { method: 'POST', json: body() });
    await walked(api.paginate('cursor', '/list', { method: 'POST', json: body() }));
    await walked(api.paginate('posted', '/list', { method: 'POST', json: body() }));
    const big = '{"n":9007199254740993,"q":1}';
    expect({ ...reads, requests: http.calls.length, bodies: http.calls.map(sent => sent.body) })
      .toEqual({ token: 1, requests: 5, bodies: [big, big, big, big, '{"n":9007199254740993,"q":1,"cursor":"c2"}'] });
  });

  it("a walk sends every value of its JSON body as first serialized, a raw string and a raw number included: on a call, on both pages of a walk with a query cursor and beside a body cursor, one token read and five requests", async () => {
    let page = 0;
    const http = fakeFetch([{ url: /\/list/u, respond: () => Response.json({ next: page++ % 2 === 0 ? 'c2' : null }) }, { url: /./u, respond: () => Response.json({}) }]);
    const { reads, token } = counting();
    const { rawJSON } = JSON as unknown as { rawJSON: (text: string) => unknown };
    const body = () => ({ toJSON: () => ({ s: rawJSON('"\\u0061"'), n: rawJSON('9007199254740993'), t: true, f: false, z: null,
      o: { a: { b: 1 } }, l: [1, 'x', [null]], e: 'say "hi" é' }) });
    const api = client(keyed, { token, values: { region: 'eu' }, fetch: http.fetch });
    await api.request('/one', { method: 'POST', json: body() });
    await walked(api.paginate('cursor', '/list', { method: 'POST', json: body() }));
    await walked(api.paginate('posted', '/list', { method: 'POST', json: body() }));
    const sent = '{"s":"\\u0061","n":9007199254740993,"t":true,"f":false,"z":null,"o":{"a":{"b":1}},"l":[1,"x",[null]],"e":"say \\"hi\\" é"';
    expect({ ...reads, requests: http.calls.length, bodies: http.calls.map(call => call.body) })
      .toEqual({ token: 1, requests: 5, bodies: [`${sent}}`, `${sent}}`, `${sent}}`, `${sent}}`, `${sent},"cursor":"c2"}`] });
  });

  it("a JSON body that serializes to nothing goes with no bytes under JSON's type from a call and on both pages of a walk, and a body cursor has no place in it: one token read and three requests", async () => {
    let page = 0;
    const http = fakeFetch([{ url: /\/list/u, respond: () => Response.json({ next: page++ === 0 ? 'c2' : null }) }, { url: /./u, respond: () => Response.json({}) }]);
    const { reads, token } = counting();
    const nothing = () => ({ toJSON: () => undefined });
    const api = client(keyed, { token, values: { region: 'eu' }, fetch: http.fetch });
    await api.request('/one', { method: 'POST', json: nothing() });
    await walked(api.paginate('cursor', '/list', { method: 'POST', json: nothing() }));
    await expect(walked(api.paginate('posted', '/list', { method: 'POST', json: nothing() }))).rejects.toThrow(new ProviderHttpError('request_failed', null));
    expect({ ...reads, requests: http.calls.length, sent: http.calls.map(sent => [sent.headers['content-type'], sent.body]) })
      .toEqual({ token: 1, requests: 3, sent: [['application/json', ''], ['application/json', ''], ['application/json', '']] });
  });

  it("R4: a download's hop to another origin holds no authorization, no credential query, no header the entry, the app or the call set: one token read and two requests", async () => {
    const queried = defineProvider({ ...redirected, auth: [{ kind: 'key', send: { query: { api_key: '{apiKey}' } } }] });
    let hop = 0;
    const http = fakeFetch([{ url: /./u, respond: () => (hop++ === 0 ? movedTo(SIGNED)() : new Response('bytes')) }]);
    const { reads, token } = counting();
    await client(queried, { token, values: { region: 'eu' }, headers: { 'x-app': 'one' }, fetch: http.fetch }).objects.download({ path: 'a/b' });
    expect({ ...reads, sent: http.calls.map(sent => [sent.url, Object.keys(sent.headers).filter(name => name !== 'accept')]) })
      .toEqual({ token: 1, sent: [['https://api.keyed.test/object/a/b?api_key=tok', ['x-app', 'x-region']], [SIGNED, []]] });
  });

  it("R4: a download's hop to another origin drops the query credential's names its Location echoes, and keeps the rest as written: one token read and two requests", async () => {
    let hop = 0;
    const http = fakeFetch([{ url: /./u, respond: () => (hop++ === 0 ? movedTo('https://signed.keyed.test/b.bin?api_key=echo&API_KEY=x&a=1%202&api%5Fkey=y')() : new Response('bytes')) }]);
    const { reads, token } = counting();
    await client(queriedDownloads, { token, values: { region: 'eu' }, fetch: http.fetch }).objects.download({ path: 'a/b' });
    expect({ ...reads, sent: http.calls.map(sent => sent.url) })
      .toEqual({ token: 1, sent: ['https://api.keyed.test/object/a/b?api_key=tok', 'https://signed.keyed.test/b.bin?API_KEY=x&a=1%202'] });
  });

  it.each(['https://signed.keyed.test/b?api_key=s3cr3t-Key', 'https://signed.keyed.test/s3cr3t-Key/b', 'https://signed.keyed.test/b#s3cr3t-Key',
    'https://signed.keyed.test/b?k=%73%33cr3t%2DKey', 'https://signed.keyed.test/%73%33CR3T-key', 'https://s3cr3t-key.keyed.test/b'])(
    "R4, hostile: a download moved to another origin by a Location holding the token (%s) is redirect_refused, nothing sent there: one token read and one request each, a query credential's and a header's", async location => {
      const http = fakeFetch([{ url: /./u, respond: movedTo(location) }]);
      const reads = { token: 0 };
      const token = () => { reads.token += 1; return Promise.resolve('s3cr3t-Key'); };
      for (const entry of [queriedDownloads, redirected]) {
        await expect(client(entry, { token, values: { region: 'eu' }, fetch: http.fetch }).objects.download({ path: 'a' }))
          .rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
      }
      expect({ ...reads, requests: http.calls.length, hosts: http.calls.map(sent => new URL(sent.url).host) })
        .toEqual({ token: 2, requests: 2, hosts: ['api.keyed.test', 'api.keyed.test'] });
    });

  it.each(['https://signed.keyed.test/b?auth=czNjcjN0LUtleTo=', 'https://signed.keyed.test/czNjcjN0LUtleTo/b', 'https://signed.keyed.test/b?h=Basic%20czNjcjN0LUtleTo%3D'])(
    "R4, hostile: a Basic download moved to another origin by a Location holding the Basic value it sent (%s) is redirect_refused, nothing sent there: one token read and one request", async location => {
      const http = fakeFetch([{ url: /./u, respond: movedTo(location) }]);
      const reads = { token: 0 };
      const token = () => { reads.token += 1; return Promise.resolve('s3cr3t-Key'); };
      const basic = defineProvider({ ...redirected, auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }] });
      await expect(client(basic, { token, values: { region: 'eu' }, fetch: http.fetch }).objects.download({ path: 'a' }))
        .rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
      expect({ ...reads, sent: http.calls.map(sent => [new URL(sent.url).host, sent.headers.authorization]) })
        .toEqual({ token: 1, sent: [['api.keyed.test', 'Basic czNjcjN0LUtleTo=']] });
    });

  it.each([['http://signed.keyed.test/b', 302, 'redirect_refused'], ['https://u:p@signed.keyed.test/b', 302, 'redirect_refused'], [SIGNED, 307, 'redirect_refused']] as const)(
    'R5, hostile: a download moved to %s (%i) is refused before the hop is sent: one token read and one request', async (location, status, detail) => {
      const http = fakeFetch([{ url: /./u, respond: movedTo(location, status) }]);
      const { reads, token } = counting();
      const api = client(redirected, { token, values: { region: 'eu' }, fetch: http.fetch });
      await expect(status === 307 ? api.objects.export({ path: 'a' }) : api.objects.download({ path: 'a' })).rejects.toThrow(new ProviderHttpError('request_failed', null, detail));
      expect({ ...reads, requests: http.calls.length }).toEqual({ token: 1, requests: 1 });
    });

  it("R5, hostile: with the app's own fetch, a download moved to https://169.254.169.254/ is address_blocked, never sent: one token read and one request", async () => {
    const http = fakeFetch([{ url: /./u, respond: movedTo('https://169.254.169.254/latest/') }]);
    const { reads, token } = counting();
    await expect(client(redirected, { token, values: { region: 'eu' }, fetch: http.fetch }).objects.download({ path: 'a' }))
      .rejects.toThrow(new ProviderHttpError('request_failed', null, 'address_blocked'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 1, requests: 1 });
  });

  it('R5, hostile: with no fetch of its own, a download moved to https://localhost/, a name resolving to loopback, is address_blocked by the guard\'s lookup, never dialled: one token read and one request', async () => {
    const http = fakeFetch([{ url: /^https:\/\/api\./u, respond: movedTo('https://localhost/latest/') }, { url: /./u, respond: () => new Response('bytes') }]);
    const { reads, token } = counting();
    const saved = globalThis.fetch;
    globalThis.fetch = http.fetch;
    try {
      await expect(client(redirected, { token, values: { region: 'eu' } }).objects.download({ path: 'a' })).rejects.toThrow(new ProviderHttpError('request_failed', null, 'address_blocked'));
    } finally { globalThis.fetch = saved; }
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 1, requests: 1 });
  });

  it.each([401, 404, 429])(
    "R4, hostile: a %i the other host of a download's hop answers is request_failed redirect_host_answered, never the provider's, renewed or sent again: one token read and two requests", async status => {
      const http = fakeFetch([{ url: /^https:\/\/api\./u, respond: movedTo(SIGNED) }, { url: /./u, respond: () => Response.json({}, { status, headers: { 'retry-after': '0' } }) }]);
      const { reads, token } = counting();
      const retrying = defineProvider({ ...redirected, http: { ...redirected.http, retry: { limit: 2 } } });
      await expect(client(retrying, { token, values: { region: 'eu' }, fetch: http.fetch }).objects.download({ path: 'a' }))
        .rejects.toThrow(new ProviderHttpError('request_failed', status, 'redirect_host_answered'));
      expect({ ...reads, sent: http.calls.map(sent => sent.url) }).toEqual({ token: 1, sent: ['https://api.keyed.test/object/a', SIGNED] });
    });

  it.each([['size', 4], ['type', 'text/plain\r\ncontent-disposition: form-data; name="x"']] as const)(
    "hostile: a Blob whose own %s getter says other than its bytes is param_invalid, raw or a file part, with zero token reads and zero requests", async (key, lie) => {
      const http = answering();
      const { reads, token } = counting();
      const lying = () => Object.defineProperty(new Blob(['kit-bytes'], { type: 'text/plain' }), key, { get: () => lie });
      await expect(client(rawly, { token, values: { region: 'eu' }, fetch: http.fetch }).objects.create({ path: 'a', file: lying() }))
        .rejects.toThrow(new TypeError('param_invalid: file'));
      await expect(client(uploads, { token, values: { region: 'eu' }, fetch: http.fetch }).files.create({ name: 'n', file: lying() }))
        .rejects.toThrow(new TypeError('param_invalid: file'));
      expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
    });

  it('R6: once a download has left the origin, a 302 back to the base carries no credential: one token read and three requests', async () => {
    const http = fakeFetch([{ url: 'https://api.keyed.test/back', respond: () => new Response('bytes') }, { url: /signed/u, respond: movedTo('https://api.keyed.test/back') },
      { url: /./u, respond: movedTo(SIGNED) }]);
    const { reads, token } = counting();
    await client(redirected, { token, values: { region: 'eu' }, fetch: http.fetch }).objects.download({ path: 'a' });
    expect({ ...reads, sent: http.calls.map(sent => [sent.url, sent.headers['x-auth'], sent.headers['x-region']]) })
      .toEqual({ token: 1, sent: [['https://api.keyed.test/object/a', 'K eu tok', 'eu'], [SIGNED, undefined, undefined], ['https://api.keyed.test/back', undefined, undefined]] });
  });

  it('a multipart upload reads its file argument once, its getter answering another Blob each time: the first sent, one token read and one request', async () => {
    const http = answering();
    const { reads, token } = counting();
    let answers = 0;
    const args = { name: 'n', get file() { answers += 1; return new Blob([`blob-${String(answers)}`]); } };
    await client(uploads, { token, values: { region: 'eu' }, fetch: http.fetch }).files.create(args);
    expect({ ...reads, answers, requests: http.calls.length, holds: http.calls[0]?.body.includes('blob-1') }).toEqual({ token: 1, answers: 1, requests: 1, holds: true });
  });

  it('a multipart upload of a File named a"b\\r\\n.txt sends it escaped, its body built once and its own type over the entry\'s and the app\'s: one token read and one request', async () => {
    const http = answering();
    const { reads, token } = counting();
    await client(uploads, { token, values: { region: 'eu' }, headers: { 'content-type': 'text/xml' }, fetch: http.fetch })
      .files.create({ name: 'n', file: new File(['kit-bytes'], 'a"b\r\n.txt') });
    const [sent] = http.calls;
    expect({ ...reads, requests: http.calls.length, type: /^multipart\/form-data; boundary=/u.test(sent?.headers['content-type'] ?? ''),
      escaped: sent?.body.includes('filename="a%22b%0D%0A.txt"'), raw: sent?.body.includes('a"b\r\n') }).toEqual({ token: 1, requests: 1, type: true, escaped: true, raw: false });
  });

  it('hostile: a multipart upload whose file part is a string, a byte array or a stream is param_invalid with zero token reads and zero requests', async () => {
    const http = answering();
    const { reads, token } = counting();
    const api = client(uploads, { token, values: { region: 'eu' }, fetch: http.fetch });
    for (const file of ['kit-bytes', new Uint8Array([1]), new ReadableStream()]) await expect(api.files.create({ name: 'n', file: file as never })).rejects.toThrow(new TypeError('param_invalid: file'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  it("an operation's fixed header goes over the app's own: an upload sends x-overwrite: false under an app's x-overwrite: true, one token read and one request", async () => {
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({ id: 'x' }) }]);
    const { reads, token } = counting();
    await client(guarded, { token, values: { region: 'eu' }, headers: { 'x-overwrite': 'true', 'X-Overwrite': 'true' }, fetch: http.fetch })
      .objects.create({ path: 'a.bin', file: new Blob(['kit-bytes']), 'x-overwrite': 'false' });
    expect({ ...reads, sent: http.calls.map(sent => [sent.url, sent.headers['x-overwrite']]) })
      .toEqual({ token: 1, sent: [['https://api.keyed.test/object/a.bin', 'false']] });
  });

  it('a raw upload refused with a 401 is sent again after the renewal with an identical body: two token reads and two requests', async () => {
    let answered = 0;
    const http = fakeFetch([{ url: /./u, respond: () => (answered++ === 0 ? Response.json({}, { status: 401 }) : Response.json({ id: 'x' })) }]);
    const reads = { token: 0 };
    const token = () => { reads.token += 1; return Promise.resolve(`tok${String(reads.token)}`); };
    await client(rawly, { token, values: { region: 'eu' }, fetch: http.fetch }).objects.create({ path: 'a/b', file: new Blob([new Uint8Array([0, 255])]) });
    expect({ ...reads, requests: http.calls.length, same: Buffer.from(http.calls[0]?.bytes ?? []).equals(Buffer.from(http.calls[1]?.bytes ?? [])),
      bytes: [...(http.calls[1]?.bytes ?? [])], keys: http.calls.map(sent => sent.headers['x-auth']) })
      .toEqual({ token: 2, requests: 2, same: true, bytes: [0, 255], keys: ['K eu tok1', 'K eu tok2'] });
  });

  it('startConnect reads and checks the client id before it awaits: one id read and zero requests, the id sent the id read and an id refused when read', async () => {
    const http = answering();
    let reads = 0;
    const start = (id: string) => {
      const options = { client: id, get clientId() { reads += 1; return this.client; }, redirectUri: CB, state: 's', values: { sub: 'acme' }, fetch: http.fetch };
      const pending = startConnect(hosted, options);
      options.client = 'later';
      return pending;
    };
    const { url } = await start('one');
    await expect(start('o\r\nne')).rejects.toThrow(/header_value_invalid/u);
    expect({ reads, requests: http.calls.length, sent: new URL(url).searchParams.get('client_id') }).toEqual({ reads: 2, requests: 0, sent: 'one' });
  });

  it('exchangeCode reads the public client id before the verifier and the client secret last: one read each and one request, and without a verifier zero secret and zero code reads and zero requests', async () => {
    const http = answering();
    const order: string[] = [];
    const exchange = (verifier: string | undefined) => exchangeCode(hosted,
      { get clientId() { order.push('id'); return 'c'; }, get clientSecret() { order.push('secret'); return 's'; } },
      { get code() { order.push('code'); return 'k'; }, get codeVerifier() { order.push('verifier'); return verifier; }, redirectUri: CB, values: { sub: 'acme' }, fetch: http.fetch });
    await exchange('v');
    const valid = [...order.splice(0), http.calls.length];
    await expect(exchange(undefined)).rejects.toThrow(new TypeError('code_verifier_required'));
    expect({ valid, refused: [...order, http.calls.length] }).toEqual({ valid: ['id', 'verifier', 'code', 'secret', 1], refused: ['id', 'verifier', 1] });
  });

  it('hostile: a blank client id is template_missing before a credential is read: an exchange, a refresh, an RFC 7009 revoke and a finish with zero verifier, code, secret and token reads and zero requests', async () => {
    const http = answering();
    const reads = { verifier: 0, code: 0, secret: 0, token: 0 };
    const app = { clientId: '', get clientSecret() { reads.secret += 1; return 's'; } };
    const code = () => ({ get code() { reads.code += 1; return 'k'; }, get codeVerifier() { reads.verifier += 1; return 'v'; }, redirectUri: CB, values: { sub: 'acme' }, fetch: http.fetch });
    await expect(exchangeCode(bare, app, code())).rejects.toThrow(new TypeError('template_missing: hosted {clientId}'));
    await expect(refreshGrant(bare, app, 'r', { values: { sub: 'acme' }, fetch: http.fetch })).rejects.toThrow(new TypeError('template_missing: hosted {clientId}'));
    await expect(revokeGrant(bare, { client: app, get accessToken() { reads.token += 1; return 'a'; }, values: { sub: 'acme' }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('template_missing: hosted {clientId}'));
    await expect(finishConnect(bare, Object.assign(code(), { client: app, onRevokeFailed: () => undefined }))).rejects.toThrow(new TypeError('template_missing: hosted {clientId}'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ verifier: 0, code: 0, secret: 0, token: 0, requests: 0 });
  });

  it('finishConnect reads the public client id, the verifier, the code, and the client secret last, as the exchange does: one read each and two requests', async () => {
    const http = answering();
    const order: string[] = [];
    await finishConnect(hosted, { client: { get clientId() { order.push('id'); return 'c'; }, get clientSecret() { order.push('secret'); return 's'; } },
      get code() { order.push('code'); return 'k'; }, get codeVerifier() { order.push('verifier'); return 'v'; }, redirectUri: CB, values: { sub: 'acme' },
      fetch: http.fetch, onRevokeFailed: () => undefined });
    expect([...order, http.calls.length]).toEqual(['id', 'verifier', 'code', 'secret', 2]);
  });

  it('hostile: an exchange or a finish given a redirect URI that is no string is redirect_uri_required with zero verifier, code and secret reads and zero requests, and a code that is no string is refused before the client secret', async () => {
    const http = answering();
    const reads = { verifier: 0, code: 0, secret: 0 };
    const app = { clientId: 'c', get clientSecret() { reads.secret += 1; return 's'; } };
    const input = (redirectUri: unknown, code: unknown = 'k') => ({ get code() { reads.code += 1; return code; }, get codeVerifier() { reads.verifier += 1; return 'v'; },
      redirectUri, values: { sub: 'acme' }, fetch: http.fetch }) as never;
    await expect(exchangeCode(hosted, app, input(Symbol('cb')))).rejects.toThrow(new TypeError('redirect_uri_required: hosted'));
    await expect(finishConnect(hosted, Object.assign(input({ toString: () => CB }), { client: app, onRevokeFailed: () => undefined })))
      .rejects.toThrow(new TypeError('redirect_uri_required: hosted'));
    const refused = { ...reads, requests: http.calls.length };
    await expect(exchangeCode(hosted, app, input(CB, Symbol('k')))).rejects.toThrow(TypeError);
    expect({ refused, ...reads, requests: http.calls.length }).toEqual({ refused: { verifier: 0, code: 0, secret: 0, requests: 0 }, verifier: 1, code: 1, secret: 0, requests: 0 });
  });

  describe('a signed call', () => {
    // The derived fake checks a signature as a provider does, before its routes: 404 on a path it has no route for means
    // signed right, 403 not.
    const accepted = async (sent: { url: string; headers: Record<string, string> }) => (await respondFrom(fakeProvider(signed, { key: 'tok', values: signedValues }))(
      new Request(sent.url, { headers: sent.headers })))?.status !== 403;
    beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-29T12:00:00Z')); });
    afterEach(() => { vi.useRealTimers(); });

    it('a 503 then a 200: one token read, two requests, two dates, both signatures valid', async () => {
      let sent = 0;
      const http = fakeFetch([{ url: /./u, respond: () => { vi.setSystemTime(Date.now() + 2000); return sent++ === 0 ? new Response('', { status: 503 }) : Response.json({}); } }]);
      const { reads, token } = counting();
      await client(signed, { token, values: signedValues, fetch: http.fetch }).request('/a');
      expect({ ...reads, requests: http.calls.length, dates: http.calls.map(call => call.headers['x-amz-date']), valid: await Promise.all(http.calls.map(accepted)) })
        .toEqual({ token: 1, requests: 2, dates: ['20261129T120000Z', '20261129T120002Z'], valid: [true, true] });
    });

    it('a same-origin 307, then one to another origin: one token read, the first re-signed for its path, the second never sent', async () => {
      const http = fakeFetch([{ url: 'https://s3.signed.test/a', respond: () => new Response(null, { status: 307, headers: { location: '/b?z=1' } }) },
        { url: 'https://s3.signed.test/b', respond: () => new Response(null, { status: 307, headers: { location: 'https://other.signed.test/c' } }) }]);
      const { reads, token } = counting();
      await client(signed, { token, values: signedValues, fetch: http.fetch }).request('/a');
      expect({ ...reads, sent: http.calls.map(call => call.url), valid: await Promise.all(http.calls.map(accepted)),
        resigned: http.calls[0]?.headers.authorization !== http.calls[1]?.headers.authorization })
        .toEqual({ token: 1, sent: ['https://s3.signed.test/a', 'https://s3.signed.test/b?z=1'], valid: [true, true], resigned: true });
    });

    it("a paged walk: the app's values and headers read once, before the token, a change between pages changing neither, one token read and two requests each signed for its own URL", async () => {
      const http = fakeFetch(fakeProvider(signed, { key: 'tok', values: signedValues }));
      const { reads, token } = counting();
      const app = { region: 'fr-par', header: 'one' };
      const seen: number[] = [];
      const values = { accessKeyId: 'AK', get region() { seen.push(reads.token); return app.region; } };
      const headers = { get 'x-amz-meta-app'() { seen.push(reads.token); return app.header; } };
      for await (const item of client(signed, { token, values, headers, fetch: http.fetch }).items.list()) {
        expect(item).toBeTypeOf('object');
        Object.assign(app, { region: 'us-east-1', header: 'two' });
      }
      expect({ ...reads, requests: http.calls.length, seen, sent: http.calls.map(call => [call.url, call.headers['x-amz-meta-app'], call.headers.authorization?.includes('/fr-par/s3/')]),
        resigned: http.calls[0]?.headers.authorization !== http.calls[1]?.headers.authorization })
        .toEqual({ token: 1, requests: 2, seen: [0, 0], resigned: true,
          sent: [['https://s3.signed.test/items', 'one', true], ['https://s3.signed.test/items?cursor=kit-cursor', 'one', true]] });
    });
  });

  it("hostile: under raw Basic a client id holding `:` is refused, and a getter id that answers one after its check sends the id checked: an exchange, a refresh, an RFC 7009 revoke and a finish with zero verifier, code, secret and token reads and zero requests refused, then one id read and one secret read a step, the token requests' Basic the id checked, and five requests", async () => {
    const http = answering();
    const reads = { id: 0, verifier: 0, code: 0, secret: 0, token: 0 };
    let ids: string[] = [];
    const app = { get clientId() { reads.id += 1; return ids.shift() ?? 'c:x'; }, get clientSecret() { reads.secret += 1; return 's'; } };
    const code = () => ({ get code() { reads.code += 1; return 'k'; }, get codeVerifier() { reads.verifier += 1; return 'v'; }, redirectUri: CB, values: { sub: 'acme' }, fetch: http.fetch });
    const revoke = () => ({ client: app, get refreshToken() { reads.token += 1; return 'r'; }, values: { sub: 'acme' }, fetch: http.fetch });
    const steps = [() => exchangeCode(raw, app, code()), () => refreshGrant(raw, app, 'r', { values: { sub: 'acme' }, fetch: http.fetch }),
      () => revokeGrant(raw, revoke()), () => finishConnect(raw, Object.assign(code(), { client: app, onRevokeFailed: () => undefined }))];
    for (const step of steps) await expect(step()).rejects.toThrow(new TypeError('client_id_invalid: hosted'));
    const refused = { ...reads, requests: http.calls.length };
    for (const step of steps) { ids = ['c', 'c:x']; await step(); }
    expect({ refused, ...reads, requests: http.calls.length, sent: [...new Set(http.calls.map(sent => sent.headers.authorization))] })
      .toEqual({ refused: { id: 4, verifier: 0, code: 0, secret: 0, token: 0, requests: 0 }, id: 8, verifier: 2, code: 2, secret: 4, token: 1, requests: 5,
        sent: [`Basic ${Buffer.from('c:s').toString('base64')}`, 'Bearer a'] }); // the finish's identify carries the token
  });

  it('a getter-backed client secret is read once a refresh, and a rotated one is sent by the next: two secret reads and two requests', async () => {
    const http = answering();
    let reads = 0;
    const app = { clientId: 'c', get clientSecret() { reads += 1; return `s${String(reads)}`; } };
    await refreshGrant(repeating, app, 'r', { redirectUri: CB, values: { sub: 'acme' }, fetch: http.fetch });
    await refreshGrant(repeating, app, 'r', { redirectUri: CB, values: { sub: 'acme' }, fetch: http.fetch });
    expect({ reads, requests: http.calls.length, sent: http.calls.map(sent => new URLSearchParams(sent.body).get('client_secret')) })
      .toEqual({ reads: 2, requests: 2, sent: ['s1', 's2'] });
  });
});

describe('verifyWebhook reads its declaration once, before the secret keys the signature, and refuses an undeclarable one before the secret', () => {
  const bodyTime = { kind: 'hmac', header: 'x-signature', timestamp: { path: 'timestamp', unit: 'iso8601', toleranceSeconds: 60 } } as const;
  /** A delivery of a body time signed now, as the app's route hands it over. */
  const delivered = async (webhook: Parameters<typeof fakeDelivery>[0]) => {
    const { secret, request } = fakeDelivery(webhook, { url: 'https://app.test/hook', body: { kit: true } });
    return { secret, request: { method: request.method, url: request.url, headers: request.headers, rawBody: new Uint8Array(await request.arrayBuffer()) } };
  };
  /** The secret as a value whose every read is the watcher's secret read, then `onRead`. */
  const keyOf = (w: Watcher, secret: string, onRead = () => undefined as unknown) =>
    ({ [Symbol.toPrimitive]: () => { void w.token(); onRead(); return secret; } }) as unknown as string;
  /** A copy of `bytes` whose every property lookup is logged (its prototype a Proxy that logs), its own `valueOf` handing
   * over its memory as `Buffer.from` would read it, and `zero` writing zeros into that memory. */
  const watchedBody = (bytes: Uint8Array) => {
    const body = Uint8Array.from(bytes);
    const memory = new Uint8Array(body.buffer);
    const read: string[] = [];
    Object.setPrototypeOf(body, new Proxy(Uint8Array.prototype, { get(target, key, receiver) {
      read.push(String(key));
      return Reflect.get(target, key, receiver) as unknown;
    } }));
    Object.defineProperty(body, 'valueOf', { value: () => { read.push('valueOf'); return memory.buffer; } });
    return { body, read, zero: () => memory.fill(0) };
  };

  it('a body time: each property of the declaration and the request read once, none after the secret keys the signature: true with one secret read and zero requests', async () => {
    const { secret, request } = await delivered(bodyTime);
    const w = watcher([]);
    const verified = verifyWebhook(w.wrap(structuredClone(bodyTime), 'webhook'), w.wrap({ ...request }, 'request'), keyOf(w, secret));
    expect({ verified, ...w.verdict() }).toEqual({ verified: true, twice: [], late: [], secrets: ['token()'], requests: 0 });
  });

  it.each([['a body time', bodyTime, false], ['an unchecked `{timestamp}{body}`', { kind: 'hmac', header: 'x-signature', signed: '{timestamp}{body}',
    timestamp: { header: 'x-t', unchecked: true } }, true]] as const)(
    'the body read once, for %s: its bytes copied at the call with no property of it read, and its memory zeroed once the secret is read changes nothing: true with one secret read and zero requests', async (_name, webhook, unchecked) => {
    const { secret, request } = await delivered(bodyTime);
    if (unchecked) {
      request.headers.set('x-t', '1730000000');
      request.headers.set('x-signature', createHmac('sha256', secret).update('1730000000').update(request.rawBody).digest('hex'));
    }
    const { body: rawBody, read, zero } = watchedBody(request.rawBody);
    const w = watcher([]);
    const verified = verifyWebhook(webhook, { ...request, rawBody }, keyOf(w, secret, zero));
    expect({ verified, read, secrets: w.verdict().secrets, requests: w.verdict().requests })
      .toEqual({ verified: true, read: [], secrets: ['token()'], requests: 0 });
  });

  it('challengeAnswer reads the request once, copies its body at the call with no property of it read, and verifies that copy, its memory zeroed once the secret is read changing nothing: answered with one secret read and zero requests', async () => {
    const webhook = { kind: 'hmac', header: 'x-signature', challenge: { when: { path: 'type', equals: 'url_verification' }, echo: 'challenge' } } as const;
    const { secret, request: sent } = fakeDelivery(webhook, { url: 'https://app.test/hook', body: { type: 'url_verification' }, challenge: true });
    const { body: rawBody, read, zero } = watchedBody(new Uint8Array(await sent.arrayBuffer()));
    const w = watcher([]);
    const answer = challengeAnswer(webhook, w.wrap({ method: sent.method, url: sent.url, headers: sent.headers, rawBody }, 'request'), keyOf(w, secret, zero));
    expect({ answered: await answer?.json(), read, ...w.verdict() })
      .toEqual({ answered: { challenge: 'kit-challenge' }, read: [], twice: [], late: [], secrets: ['token()'], requests: 0 });
  });

  it('an ArrayBuffer body: its bytes copied at the call with no property of it read, verified and echoed from that copy, its memory zeroed once the secret is read changing nothing: true and answered, each with one secret read and zero requests', async () => {
    const challenged = { kind: 'hmac', header: 'x-signature', challenge: { when: { path: 'type', equals: 'url_verification' }, echo: 'challenge' } } as const;
    const { secret, request: sent } = fakeDelivery(challenged, { url: 'https://app.test/hook', body: { type: 'url_verification' }, challenge: true });
    const bytes = new Uint8Array(await sent.arrayBuffer());
    const outcome = (check: (request: { method: string; url: string; headers: Headers; rawBody: Uint8Array }, key: string) => unknown) => {
      const memory = Uint8Array.from(bytes);
      const read: string[] = [];
      Object.setPrototypeOf(memory.buffer, new Proxy(ArrayBuffer.prototype, { get(target, key, receiver) {
        read.push(String(key));
        return Reflect.get(target, key, receiver) as unknown;
      } }));
      const w = watcher([]);
      const result = check({ method: sent.method, url: sent.url, headers: sent.headers, rawBody: memory.buffer as unknown as Uint8Array },
        keyOf(w, secret, () => memory.fill(0)));
      return { result, read, secrets: w.verdict().secrets, requests: w.verdict().requests };
    };
    const answered = outcome((request, key) => challengeAnswer(challenged, request, key));
    expect([outcome((request, key) => verifyWebhook(challenged, request, key)), { ...answered, result: await (answered.result as Response | null)?.json() }]).toEqual([
      { result: true, read: [], secrets: ['token()'], requests: 0 },
      { result: { challenge: 'kit-challenge' }, read: [], secrets: ['token()'], requests: 0 }]);
  });

  it.each([['a plain list of its bytes', (bytes: Uint8Array) => [...bytes]],
    ['a Proxy of a Uint8Array', (bytes: Uint8Array) => new Proxy(Uint8Array.from(bytes), {})],
    ['a Proxy of an ArrayBuffer', (bytes: Uint8Array) => new Proxy(Uint8Array.from(bytes).buffer, {})],
    ['a SharedArrayBuffer', (bytes: Uint8Array) => { const shared = new SharedArrayBuffer(bytes.byteLength); new Uint8Array(shared).set(bytes); return shared; }],
    ['a Uint8Array over a SharedArrayBuffer', (bytes: Uint8Array) => { const view = new Uint8Array(new SharedArrayBuffer(bytes.byteLength)); view.set(bytes); return view; }],
    ['a Uint8Array tracking the length of a growable SharedArrayBuffer', (bytes: Uint8Array) => {
      const view = new Uint8Array(new (SharedArrayBuffer as unknown as new (length: number, options: { maxByteLength: number }) => SharedArrayBuffer)(
        bytes.byteLength, { maxByteLength: 256 }));
      view.set(bytes);
      return view;
    }],
    ['a DataView', (bytes: Uint8Array) => new DataView(Uint8Array.from(bytes).buffer)], ['a Uint16Array', (bytes: Uint8Array) => new Uint16Array(bytes)],
    ['a String object', (bytes: Uint8Array) => new String(Buffer.from(bytes).toString())], ['null', () => null]] as const)(
    'hostile: a body that is %s, no Uint8Array or ArrayBuffer of memory no other thread may change and no string, is false, its handshake null and its delivery id null, before the secret is read: zero secret reads and zero requests', async (_name, as) => {
    const challenged = { kind: 'hmac', header: 'x-signature', deliveryId: { body: ['type'] },
      challenge: { when: { path: 'type', equals: 'url_verification' }, echo: 'challenge' } } as const;
    const { secret, request: sent } = fakeDelivery(challenged, { url: 'https://app.test/hook', body: { type: 'url_verification' }, challenge: true });
    const request = { method: sent.method, url: sent.url, headers: sent.headers, rawBody: as(new Uint8Array(await sent.arrayBuffer())) as unknown as Uint8Array };
    const w = watcher([]);
    const outcome = { verified: verifyWebhook(challenged, request, keyOf(w, secret)), answer: challengeAnswer(challenged, request, keyOf(w, secret)),
      id: deliveryId(challenged, request) };
    expect({ outcome, secrets: w.verdict().secrets, requests: w.verdict().requests })
      .toEqual({ outcome: { verified: false, answer: null, id: null }, secrets: [], requests: 0 });
  });

  it('hostile: an HTTP-date timestamp with a wrong weekday, an impossible date or six minutes old is false before the HMAC is compared: zero secret reads and zero requests', () => {
    const dated = { kind: 'hmac', header: 'x-signature', signed: '{body}{timestamp}', timestamp: { header: 'x-ts', unit: 'httpDate' } } as const;
    const fresh = new Date().toUTCString();
    for (const timestamp of [fresh.replace(/^\w{3}/u, fresh.startsWith('Mon') ? 'Tue' : 'Mon'), fresh.replace(/^\w{3}, \d{2} \w{3}/u, 'Sat, 31 Nov'),
      new Date(Date.now() - 360_000).toUTCString()]) {
      const w = watcher([]);
      const request = { method: 'POST', url: 'https://app.test/hook', headers: new Headers({ 'x-ts': timestamp, 'x-signature': 'a'.repeat(64) }), rawBody: new Uint8Array([123, 125]) };
      expect({ verified: verifyWebhook(dated, request, keyOf(w, 'secret')), ...w.verdict() }, timestamp)
        .toEqual({ verified: false, twice: [], late: [], secrets: [], requests: 0 });
    }
  });

  it('hostile: a declaration whose getters answer `path` and `unit` differently on a second read is decided by the first: true, one read of each, one secret read and zero requests', async () => {
    const { secret, request } = await delivered(bodyTime);
    const reads = { path: 0, unit: 0, secret: 0 };
    const timestamp = { get path() { reads.path += 1; return reads.path === 1 ? 'timestamp' : 'kit'; },
      get unit() { reads.unit += 1; return reads.unit === 1 ? 'iso8601' : 'epochMs'; }, toleranceSeconds: 60 };
    const key = { [Symbol.toPrimitive]: () => { reads.secret += 1; return secret; } } as unknown as string;
    expect(verifyWebhook({ kind: 'hmac', header: 'x-signature', timestamp } as never, request, key)).toBe(true);
    expect(reads).toEqual({ path: 1, unit: 1, secret: 1 });
  });

  it('hostile: a tampered body beside a fresh body time is false from the signature, the body never parsed: one secret read and zero requests', async () => {
    const { secret, request } = await delivered(bodyTime);
    const rawBody = Uint8Array.from(request.rawBody);
    rawBody[2] = (rawBody[2] ?? 0) ^ 1;
    const parse = vi.spyOn(JSON, 'parse');
    let reads = 0;
    const key = { [Symbol.toPrimitive]: () => { reads += 1; return secret; } } as unknown as string;
    const verified = verifyWebhook(bodyTime, { ...request, rawBody }, key);
    const parsed = parse.mock.calls.length;
    parse.mockRestore();
    expect({ verified, parsed, reads }).toEqual({ verified: false, parsed: 0, reads: 1 });
  });

  it.each([['beside `unchecked`', { ...bodyTime, timestamp: { path: 'timestamp', unchecked: true } }],
    ['with `{timestamp}` in `signed`', { ...bodyTime, signed: '{timestamp}{body}' }],
    ['beside a `part`', { ...bodyTime, part: 'v1', timestamp: { ...bodyTime.timestamp, part: 't' } }],
    ['beside a `header`', { ...bodyTime, timestamp: { ...bodyTime.timestamp, header: 'x-t' } }],
    ['as `{body}{timestamp}` beside an `unchecked` header timestamp', { kind: 'hmac', header: 'x-signature', signed: '{body}{timestamp}',
      timestamp: { header: 'x-t', unchecked: true } }],
    ['as `{body}0{timestamp}` beside an `unchecked` header timestamp', { kind: 'hmac', header: 'x-signature', signed: '{body}0{timestamp}',
      timestamp: { header: 'x-t', unchecked: true } }],
    ['as `{timestamp}0{body}` beside an `unchecked` header timestamp', { kind: 'hmac', header: 'x-signature', signed: '{timestamp}0{body}',
      timestamp: { header: 'x-t', unchecked: true } }],
    ['as `{url}{timestamp}.{body}` beside an `unchecked` header timestamp', { kind: 'hmac', header: 'x-signature', signed: '{url}{timestamp}.{body}',
      timestamp: { header: 'x-t', unchecked: true } }],
    ['as `{url}.{timestamp}.{body}` beside an `unchecked` header timestamp', { kind: 'hmac', header: 'x-signature', signed: '{url}.{timestamp}.{body}',
      timestamp: { header: 'x-t', unchecked: true } }],
    ['as `{url}{timestamp}{body}` beside an `unchecked` header timestamp', { kind: 'hmac', header: 'x-signature', signed: '{url}{timestamp}{body}',
      timestamp: { header: 'x-t', unchecked: true } }],
    ['as `{timestamp}{method}{body}` beside an `unchecked` header timestamp', { kind: 'hmac', header: 'x-signature', signed: '{timestamp}{method}{body}',
      timestamp: { header: 'x-t', unchecked: true } }],
    ['as `{body}:{timestamp}:{method}` beside an `unchecked` header timestamp', { kind: 'hmac', header: 'x-signature', signed: '{body}:{timestamp}:{method}',
      timestamp: { header: 'x-t', unchecked: true } }],
    ['as `{timestamp}{body}{url}` beside an `unchecked` header timestamp', { kind: 'hmac', header: 'x-signature', signed: '{timestamp}{body}{url}',
      timestamp: { header: 'x-t', unchecked: true } }],
    ['as `{timestamp}{body}0{method}` beside an `unchecked` header timestamp', { kind: 'hmac', header: 'x-signature', signed: '{timestamp}{body}0{method}',
      timestamp: { header: 'x-t', unchecked: true } }]])(
    "hostile: an app's own timestamp %s is false before the secret is read: zero secret reads and zero requests", async (_name, webhook) => {
    const { secret, request } = await delivered(bodyTime);
    request.headers.set('x-t', '1730000000'); // digits an unchecked timestamp takes: only the order refuses it
    const w = watcher([]);
    const verified = verifyWebhook(webhook as never, request, keyOf(w, secret));
    expect({ verified, secrets: w.verdict().secrets, requests: w.verdict().requests }).toEqual({ verified: false, secrets: [], requests: 0 });
  });

  const seconds = () => String(Math.floor(Date.now() / 1000));
  it.each([['`{url}.{timestamp}.{body}` in seconds', '{url}.{timestamp}.{body}', {}, seconds],
    ['`{url}.{timestamp}.{body}` in milliseconds', '{url}.{timestamp}.{body}', { unit: 'epochMs' }, () => String(Date.now())],
    ['`{url}.{timestamp}.{body}` as ISO 8601', '{url}.{timestamp}.{body}', { unit: 'iso8601' }, () => new Date().toISOString()],
    ['`{url}{timestamp}{body}` in seconds', '{url}{timestamp}{body}', {}, seconds]] as const)(
    "hostile: an app's own checked timestamp %s, a part of the request on each side, is false before the secret is read though fresh: zero secret reads and zero requests", async (_name, signed, unit, at) => {
    const { secret, request } = await delivered(bodyTime);
    request.headers.set('x-t', at());
    const w = watcher([]);
    const verified = verifyWebhook({ kind: 'hmac', header: 'x-signature', signed, timestamp: { header: 'x-t', ...unit } }, request, keyOf(w, secret));
    expect({ verified, secrets: w.verdict().secrets, requests: w.verdict().requests }).toEqual({ verified: false, secrets: [], requests: 0 });
  });

  it("hostile: a checked `{body}{timestamp}` given `0<now>` is false before the secret is read: zero secret reads and zero requests", async () => {
    const { secret, request } = await delivered(bodyTime);
    request.headers.set('x-t', `0${seconds()}`); // a body's trailing zero moved into the timestamp
    const w = watcher([]);
    const verified = verifyWebhook({ kind: 'hmac', header: 'x-signature', signed: '{body}{timestamp}', timestamp: { header: 'x-t' } }, request, keyOf(w, secret));
    expect({ verified, secrets: w.verdict().secrets, requests: w.verdict().requests }).toEqual({ verified: false, secrets: [], requests: 0 });
  });
});

describe('a linked download reads its link from the answer and fetches it bare, the link reaching no result, error or detail', () => {
  const TOKEN = 'S3cr3t-Tok';
  const APP_KEY = 'App-K3y-Value';
  const LINK = 'https://files.cdn.test/f.bin?sig=1';
  /** A value percent-encoded twice, each character an escape of its escape. */
  const twice = (text: string) => text.replace(/./gu, char => `%25${char.charCodeAt(0).toString(16)}`);
  const download = { path: '/media/{id}/download', result: 'bytes', link: 's3_file', params: { id: { in: 'path', type: 'string', required: true } } } as const;
  const linked = defineProvider({ ...keyed, operations: { 'assets.download': download } });
  const keyedApp = defineProvider({ ...keyed, http: { ...keyed.http, headers: { 'x-region': '{region}', 'x-app': '{appKey}' } }, operations: { 'assets.download': download } });
  const whole = defineProvider({ ...keyed, operations: { 'files.download': { ...download, link: true } } });
  type Linked = { assets: { download: (args: unknown, options?: unknown) => Promise<Response> } };
  /** The provider answers `answer` as JSON to the call, and the link's host (any other origin, or the base's own past the
   * call's path) as `away` says: each request kept, and each token read counted. */
  const world = (answer: unknown, away: (request: Request) => Response = () => new Response('the bytes')) => {
    const reads = { token: 0 };
    const http = fakeFetch([{ url: 'https://api.keyed.test/media/a1/download', respond: () => Response.json(answer) }, { url: /./u, respond: away }]);
    return { reads, http, token: () => { reads.token += 1; return Promise.resolve(reads.token === 1 ? TOKEN : 'Renewed-Tok'); } };
  };
  const call = ({ token, http }: ReturnType<typeof world>, entry: Entry = linked, options: Record<string, unknown> = {}) =>
    (client(entry, { token, values: { region: 'eu' }, fetch: http.fetch, headers: { cookie: 's=1' }, ...options }) as unknown as Linked).assets.download({ id: 'a1' }, options.call);
  /** What an error carries anywhere: its message, its own values and its cause. */
  const carried = (error: unknown) => JSON.stringify([String(error), Object.values(error as object), (error as Error).cause ?? null]);
  afterEach(() => { vi.unstubAllGlobals(); });

  it('the link answered is fetched as a bodiless GET carrying no header, the bytes handed over with an empty url: one token read and two requests', async () => {
    const w = world({ s3_file: LINK, disclaimer: 'kit' });
    const answer = await call(w);
    expect({ bytes: await answer.text(), url: answer.url, reads: w.reads.token, sent: w.http.calls.map(sent => [sent.method, sent.url, Object.keys(sent.headers).filter(name => name !== 'accept').sort(), sent.body]) })
      .toEqual({ bytes: 'the bytes', url: '', reads: 1, sent: [['GET', 'https://api.keyed.test/media/a1/download', ['cookie', 'x-auth', 'x-region'], ''], ['GET', LINK, [], '']] });
  });

  it("a link naming the base's own origin is fetched bare too: one token read and two requests, the second with no header", async () => {
    const w = world({ s3_file: 'https://api.keyed.test/files/f.bin?sig=1' });
    await expect((await call(w)).text()).resolves.toBe('the bytes');
    expect([w.reads.token, w.http.calls.map(sent => [sent.url, Object.keys(sent.headers).filter(name => name !== 'accept')])])
      .toEqual([1, [['https://api.keyed.test/media/a1/download', ['cookie', 'x-auth', 'x-region']], ['https://api.keyed.test/files/f.bin?sig=1', []]]]);
  });

  it("hostile: a link written `https:` with no slashes is fetched where it reads alone, never as a path on the base's origin: one token read and two requests, the second bare", async () => {
    const w = world({ s3_file: 'https:files.cdn.test/f.bin?sig=1' });
    await expect((await call(w)).text()).resolves.toBe('the bytes');
    expect([w.reads.token, w.http.calls.map(sent => [sent.url, Object.keys(sent.headers).filter(name => name !== 'accept')])])
      .toEqual([1, [['https://api.keyed.test/media/a1/download', ['cookie', 'x-auth', 'x-region']], [LINK, []]]]);
  });

  it('`link: true` reads the whole answer as the link: one token read and two requests', async () => {
    const w = world(LINK);
    const answer = await (client(whole, { token: w.token, values: { region: 'eu' }, fetch: w.http.fetch }) as unknown as { files: Linked['assets'] }).files.download({ id: 'a1' });
    expect([await answer.text(), w.reads.token, w.http.calls.map(sent => sent.url)]).toEqual(['the bytes', 1, ['https://api.keyed.test/media/a1/download', LINK]]);
  });

  it.each([['absent', {}], ['null', { s3_file: null }], ['a number', { s3_file: 1 }], ['an object', { s3_file: { url: LINK } }], ['empty', { s3_file: '' }],
    ['relative', { s3_file: '/x' }], ['scheme-relative', { s3_file: '//files.cdn.test/x' }], ['a backslash host', { s3_file: '\\\\files.cdn.test\\x' }],
    ['data:', { s3_file: 'data:text/plain,the%20bytes' }], ['javascript:', { s3_file: 'javascript:alert(1)' }], ['file:', { s3_file: 'file:///etc/passwd' }],
    ['ftp:', { s3_file: 'ftp://files.cdn.test/f' }], ['blob: on the base\'s origin', { s3_file: 'blob:https://api.keyed.test/x' }], ['a list holding it', { s3_file: [LINK] }]])(
    'hostile: a link %s is invalid_response link_missing: one token read and one request, the link in no error', async (_what, answer) => {
      const w = world(answer);
      const error = await call(w).catch((caught: unknown) => caught);
      expect(error).toMatchObject({ code: 'invalid_response', detail: 'link_missing' });
      expect([w.reads.token, w.http.calls.length, carried(error).includes('files.cdn.test')]).toEqual([1, 1, false]);
    });

  it.each([['on http', 'http://files.cdn.test/f.bin'], ['with a username and a password', 'https://u:p@files.cdn.test/f.bin'], ['with a username', 'https://u@files.cdn.test/f.bin'],
    ['holding the token in its query', `https://files.cdn.test/f.bin?t=${TOKEN}`], ['holding the token in its path', `https://files.cdn.test/${TOKEN}/f.bin`],
    ['holding the token after its #', `https://files.cdn.test/f.bin#${TOKEN}`], ['holding the token in its host', `https://${TOKEN}.cdn.test/f.bin`],
    ['holding the token lower-cased', `https://files.cdn.test/f.bin?t=${TOKEN.toLowerCase()}`], ['holding the token upper-cased', `https://files.cdn.test/f.bin?t=${TOKEN.toUpperCase()}`],
    ['holding the token encoded twice', `https://files.cdn.test/f.bin?t=${twice(TOKEN)}`],
    ['holding the whole credential header', `https://files.cdn.test/f.bin?t=${encodeURIComponent(`K eu ${TOKEN}`)}`]])(
    'hostile: a link %s is request_failed redirect_refused: one token read and one request, the link in no error', async (_what, link) => {
      const w = world({ s3_file: link });
      const error = await call(w).catch((caught: unknown) => caught);
      expect(error).toMatchObject({ code: 'request_failed', status: null, detail: 'redirect_refused' });
      expect([w.reads.token, w.http.calls.length, carried(error).includes('cdn.test')]).toEqual([1, 1, false]);
    });

  it.each([['raw', APP_KEY], ['lower-cased', APP_KEY.toLowerCase()], ['upper-cased', APP_KEY.toUpperCase()], ['encoded twice', twice(APP_KEY)]])(
    "hostile: a link holding the app's key %s is request_failed redirect_refused: one token read, one app key read and one request", async (_what, form) => {
      const w = world({ s3_file: `https://files.cdn.test/f.bin?k=${form}` });
      let appKeys = 0;
      const error = await (client(keyedApp, { token: w.token, values: { region: 'eu' }, fetch: w.http.fetch, get appKey() { appKeys += 1; return APP_KEY; } }) as unknown as Linked)
        .assets.download({ id: 'a1' }).catch((caught: unknown) => caught);
      expect(error).toMatchObject({ code: 'request_failed', detail: 'redirect_refused' });
      expect([w.reads.token, appKeys, w.http.calls.length]).toEqual([1, 1, 1]);
    });

  it.each(['https://169.254.169.254/latest/meta-data', 'https://[::1]/f.bin', 'https://127.0.0.1/f.bin', 'https://2130706433/f.bin', 'https://[fd00:ec2::254]/f.bin'])(
    "hostile: a link to the blocked address %s is the guard's address_blocked, whatever fetch the app passed: one token read and one request", async link => {
      const w = world({ s3_file: link });
      await expect(call(w)).rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
      expect([w.reads.token, w.http.calls.length]).toEqual([1, 1]);
    });

  it("hostile: with the app's own fetch and its own base on a blocked address, a link on that same origin is the guard's address_blocked, never fetched: one token read and one request", async () => {
    const w = world(null, request => (request.url.endsWith('/download') ? Response.json({ s3_file: 'https://10.0.0.5/files/f.bin' }) : new Response('the bytes')));
    await expect(call(w, linked, { baseUrl: 'https://10.0.0.5' })).rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
    expect([w.reads.token, w.http.calls.map(sent => sent.url)]).toEqual([1, ['https://10.0.0.5/media/a1/download']]);
  });

  it("hostile: a link to a name resolving to a blocked address, with the default fetch, is the guard's address_blocked: one token read, one request and no connection to it", async () => {
    const w = world({ s3_file: 'https://localhost/f.bin' });
    vi.stubGlobal('fetch', w.http.fetch); // the call's own fetch, the global one: the hop away goes through the guard
    await expect((client(linked, { token: w.token, values: { region: 'eu' } }) as unknown as Linked).assets.download({ id: 'a1' }))
      .rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
    expect([w.reads.token, w.http.calls.length]).toEqual([1, 1]);
  });

  it("a link whose host moves it back to the base's origin is followed bare there: one token read, three requests, no credential past the first", async () => {
    const w = world({ s3_file: LINK }, request => (new URL(request.url).origin === 'https://files.cdn.test' ? movedTo('https://api.keyed.test/back.bin')() : new Response('the bytes')));
    await expect((await call(w)).text()).resolves.toBe('the bytes');
    expect([w.reads.token, w.http.calls.map(sent => [sent.url, sent.headers['x-auth'], sent.headers['x-region'], sent.headers.cookie])])
      .toEqual([1, [['https://api.keyed.test/media/a1/download', `K eu ${TOKEN}`, 'eu', 's=1'], [LINK, undefined, undefined, undefined], ['https://api.keyed.test/back.bin', undefined, undefined, undefined]]]);
  });

  it.each([401, 403, 404, 429, 503])('hostile: a %i from the link host is request_failed redirect_host_answered with its status, never renewed or retried: one token read and two requests', async status => {
    const w = world({ s3_file: LINK }, () => Response.json({ error: `gone ${TOKEN}` }, { status, headers: { 'retry-after': '0' } }));
    const error = await call(w).catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: 'request_failed', status, detail: 'redirect_host_answered' });
    expect([w.reads.token, w.http.calls.length, carried(error).includes('gone')]).toEqual([1, 2, false]);
  });

  it("hostile: the caller's abort as the provider answers is unavailable, the link never fetched: one token read and one request", async () => {
    const controller = new AbortController();
    const w = world({ s3_file: LINK });
    const answered = w.http.fetch;
    w.http.fetch = async (...args) => { const answer = await answered(...args); controller.abort(); return answer; };
    await expect(call(w, linked, { call: { signal: controller.signal } })).rejects.toThrow(new ProviderHttpError('unavailable', null));
    expect([w.reads.token, w.http.calls.length]).toEqual([1, 1]);
  });

  it('hostile: an answer one byte past the bound is invalid_response, the link never read or fetched: one token read and one request', async () => {
    const MIB = 1024 * 1024;
    let chunks = 0;
    const big = () => new Response(new ReadableStream<Uint8Array>({ pull(controller) {
      if (chunks === 256) { controller.enqueue(new Uint8Array(1)); controller.close(); return; }
      chunks += 1;
      controller.enqueue(new Uint8Array(MIB).fill(0x20));
    } }, { highWaterMark: 0 }));
    const w = world({});
    const http = fakeFetch([{ url: 'https://api.keyed.test/media/a1/download', respond: big }, { url: /./u, respond: () => new Response('the bytes') }]);
    await expect(call({ ...w, http })).rejects.toMatchObject({ code: 'invalid_response' });
    expect([w.reads.token, http.calls.length]).toEqual([1, 1]);
  });

  /** A link whose host is the token's UTF-8 read one byte a character, which the URL parser refuses; `URL.canParse` run
   * hot first, as a busy server runs it, when it may accept what the parser then refuses with an error naming it. */
  const RAW = Buffer.from(`https://秘密${TOKEN}.cdn.test/f.bin`, 'utf8').toString('latin1');
  const hot = () => {
    for (let n = 0; n < 200_000; n++) { URL.canParse(`https://warm.test/${String(n)}`); URL.canParse(`/${String(n)}`, 'https://warm.test/'); }
  };

  it('hostile: a link the URL parser refuses, read once URL.canParse runs hot, is invalid_response link_missing and no error names it: one token read and one request', async () => {
    hot();
    const w = world({ s3_file: RAW });
    const error = await call(w).catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: 'invalid_response', detail: 'link_missing' });
    expect([w.reads.token, w.http.calls.length, carried(error).includes(TOKEN), Object.hasOwn(error as object, 'input')]).toEqual([1, 1, false, false]);
  });

  it("hostile: a download's Location the URL parser refuses, once URL.canParse runs hot, is the 302 it is and no error names it: one token read and one request", async () => {
    hot();
    const w = world({});
    const http = fakeFetch([{ url: /./u, respond: () => new Response(null, { status: 302, headers: { location: RAW } }) }]);
    const plain = defineProvider({ ...keyed, operations: { 'assets.download': { path: download.path, result: 'bytes', params: download.params } } });
    const error = await call({ ...w, http }, plain).catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: 'request_failed', status: 302 });
    expect([w.reads.token, http.calls.length, carried(error).includes(TOKEN), Object.hasOwn(error as object, 'input')]).toEqual([1, 1, false, false]);
  });

  it("hostile: a redirect to a blob: address on the base's own origin is not followed, a download's refused and a read's handed back: one token read and one request each", async () => {
    const w = world({});
    const http = fakeFetch([{ url: /./u, respond: () => new Response(null, { status: 302, headers: { location: 'blob:https://api.keyed.test/x' } }) }]);
    const plain = defineProvider({ ...keyed, operations: { 'assets.download': { path: download.path, result: 'bytes', params: download.params } } });
    await expect(call({ ...w, http }, plain)).rejects.toMatchObject({ code: 'request_failed', detail: 'redirect_refused' });
    await expect(client(keyed, { token: w.token, values: { region: 'eu' }, fetch: http.fetch }).request('/media/a1/download')).resolves.toMatchObject({ status: 302 });
    expect([w.reads.token, http.calls.length]).toEqual([2, 2]);
  });

  it('hostile: a link answered after five same-origin redirects is past the hops: request_failed redirect_refused, one token read, six requests, the link never fetched', async () => {
    const w = world({});
    let hops = 0;
    const http = fakeFetch([{ url: /api\.keyed\.test/u, respond: () => (hops++ < 5 ? movedTo(`https://api.keyed.test/media/a1/download?hop=${String(hops)}`)() : Response.json({ s3_file: LINK })) },
      { url: /./u, respond: () => new Response('the bytes') }]);
    await expect(call({ ...w, http })).rejects.toMatchObject({ code: 'request_failed', detail: 'redirect_refused' });
    expect([w.reads.token, http.calls.length, http.calls.every(sent => sent.url.startsWith('https://api.keyed.test/'))]).toEqual([1, 6, true]);
  });

  it.each([['`ok: false`', { path: 'ok', equals: false }, { ok: false, error: { code: 'quota' }, s3_file: LINK }],
    ['an `errors` list', { path: 'errors.0' }, { errors: [{ code: 'quota' }], s3_file: LINK }]] as const)(
    "hostile: a 2xx the entry's error rules read as failed (%s) is that failure, its link never read or fetched: one token read and one request", async (_what, failed, answer) => {
      const failing = defineProvider({ ...keyed, errors: { detail: ['error.code', 'errors.0.code'], failed }, operations: { 'assets.download': download } });
      const w = world(answer);
      const error = await call(w, failing).catch((caught: unknown) => caught);
      expect(error).toMatchObject({ status: 200, detail: 'quota' });
      expect([w.reads.token, w.http.calls.length, carried(error).includes('files.cdn.test')]).toEqual([1, 1, false]);
    });

  it("a linked download declared on a POST that reads fetches its link as a bodiless GET, even on the base's own origin: one token read and two requests", async () => {
    const posted = defineProvider({ ...keyed, operations: { 'assets.download': { ...download, method: 'POST', kind: 'read' } } });
    const w = world({ s3_file: 'https://api.keyed.test/files/f.bin?sig=1' });
    await expect((await call(w, posted)).text()).resolves.toBe('the bytes');
    expect([w.reads.token, w.http.calls.map(sent => [sent.method, sent.url]), w.http.calls[1]?.body])
      .toEqual([1, [['POST', 'https://api.keyed.test/media/a1/download'], ['GET', 'https://api.keyed.test/files/f.bin?sig=1']], '']);
  });

  it("an error the provider answers to the call is classified as any call's, its token renewed on a 401: two token reads, two requests, the link never fetched", async () => {
    const w = world({});
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({ code: 'nope' }, { status: 401 }) }]);
    await expect(call({ ...w, http })).rejects.toMatchObject({ code: 'rejected', status: 401 });
    expect([w.reads.token, http.calls.length]).toEqual([2, 2]);
  });
});

describe("what an app's own fetch throws reaches the caller only where the engine made it", () => {
  const TOKEN = 'Tok-S3cr3t-Value';
  const CLIENT_SECRET = 'Cl1ent-S3cr3t-Value';
  const CODE = 'C0de-S3cr3t-Value';
  const REFRESH = 'R3fresh-S3cr3t-Value';
  const ACCESS = 'Acc3ss-S3cr3t-Value';
  const SECRETS = [TOKEN, CLIENT_SECRET, CODE, REFRESH, ACCESS, 'AWS4-HMAC-SHA256'];
  /** What an app's fetch adapter throws, each holding the request it was handed: its URL, its headers and its body. */
  const THROWN: [string, (sent: string) => unknown][] = [
    ['an Error whose message holds the request', sent => new Error(`failed: ${sent}`)],
    ['an Error whose name holds it', sent => Object.assign(new Error('failed'), { name: sent })],
    ['an Error whose cause holds it', sent => new Error('failed', { cause: sent })],
    ['an Error whose own property holds it', sent => Object.assign(new Error('failed'), { request: sent })],
    ['a string', sent => sent],
    ['an object', sent => ({ request: sent })],
    ['an AbortError with no caller abort', sent => new DOMException(sent, 'AbortError')],
    ['a ProviderHttpError whose detail holds it', sent => new ProviderHttpError('request_failed', null, sent)],
    ['a ProviderHttpError subclass', sent => new (class extends ProviderHttpError {})('rejected', 401, sent)],
    ["a made-up address_blocked refusal", () => new ProviderHttpError('request_failed', null, 'address_blocked')],
    ['an object whose code getter throws', sent => ({ get code(): never { throw new Error(sent); } })],
  ];
  /** Each request a path sends, and the app's fetch that throws `thrown` of what it was handed. */
  const throwing = (thrown: (sent: string) => unknown) => {
    const seen = { requests: 0, thrown: [] as unknown[] };
    const fetch = (async (...args: Parameters<typeof globalThis.fetch>) => {
      const request = new Request(...args);
      seen.requests += 1;
      const value = thrown(JSON.stringify([request.url, [...request.headers], await request.text()]));
      seen.thrown.push(value);
      throw value;
    }) as typeof globalThis.fetch;
    return { seen, fetch };
  };
  const client_ = { clientId: 'c', clientSecret: CLIENT_SECRET };
  /** Each path, its credential read through `read`: the token on a call, the code, the client secret where the refresh
   * token is a plain argument or the request mints one, and the token a revoke sends. */
  const PATHS: [string, (fetch: typeof globalThis.fetch, read: (value: string) => string) => Promise<unknown>][] = [
    ['a call on a key entry', (fetch, read) => client(keyed, { get token() { return read(TOKEN); }, values: { region: 'eu' }, fetch }).request('/a', { method: 'POST' })],
    ['a call on a signed entry', (fetch, read) => client(signed, { get token() { return read(TOKEN); }, values: signedValues, fetch }).request('/a', { method: 'POST' })],
    ['exchangeCode', (fetch, read) => exchangeCode(hosted, client_, { get code() { return read(CODE); }, redirectUri: CB, codeVerifier: 'v', fetch, values: { sub: 'acme' } })],
    ['refreshGrant', (fetch, read) => refreshGrant(hosted, { clientId: 'c', get clientSecret() { return read(CLIENT_SECRET); } }, REFRESH, { fetch, values: { sub: 'acme' } })],
    ['a token request', (fetch, read) => requestToken(minted, { secret: { get clientSecret() { return read(CLIENT_SECRET); } }, fetch, values: { region: 'eu' } })],
    ['a client revoke', (fetch, read) => revokeGrant(signing, { get accessToken() { return read(ACCESS); }, client: client_, fetch, values: { sub: 'acme' } })],
    ['an RFC 7009 revoke', (fetch, read) => revokeGrant(hosted, { get refreshToken() { return read(REFRESH); }, client: client_, fetch, values: { sub: 'acme' } })],
  ];
  /** A credential's reads, counted. */
  const counting = () => {
    const reads = { credential: 0 };
    return { reads, read: (value: string) => { reads.credential += 1; return value; } };
  };
  /** Everything an error carries: its message, name, code, status, detail, own and hidden properties and cause, deep. */
  const carried = (error: unknown) => inspect(error, { depth: 8, showHidden: true });

  describe.each(PATHS)('%s', (_path, run) => {
    it.each(THROWN)("hostile: an app's fetch throwing %s is unavailable, holding nothing of it: one credential read, one request", async (_what, thrown) => {
      const { seen, fetch } = throwing(thrown);
      const { reads, read } = counting();
      const error = await run(fetch, read).then(() => 'resolved', (caught: unknown) => caught);
      expect(error).toBeInstanceOf(ProviderHttpError);
      expect({ code: (error as ProviderHttpError).code, status: (error as ProviderHttpError).status, detail: (error as ProviderHttpError).detail,
        message: (error as Error).message, name: (error as Error).name, cause: (error as Error).cause, theirs: seen.thrown.includes(error) })
        .toEqual({ code: 'unavailable', status: null, detail: null, message: 'unavailable', name: 'ProviderHttpError', cause: undefined, theirs: false });
      expect([seen.requests, reads.credential, SECRETS.filter(secret => carried(error).includes(secret))]).toEqual([1, 1, []]);
    });

    it("the address guard's own refusal, which an app's fetch passes on, stays address_blocked: one credential read, one request", async () => {
      let requests = 0;
      const { reads, read } = counting();
      const fetch = (async () => { requests += 1; return guardedFetch('https://127.0.0.1/x'); }) as typeof globalThis.fetch;
      await expect(run(fetch, read)).rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
      expect([reads.credential, requests]).toEqual([1, 1]);
    });
  });

  it("an app's fetch failing as the network does (`fetch failed`) is still retried once on a read, then unavailable with no cause: one token read, two requests", async () => {
    const { seen, fetch } = throwing(sent => new TypeError('fetch failed', { cause: new Error(sent) }));
    const { reads, read } = counting();
    const retrying = defineProvider({ ...keyed, http: { ...keyed.http, retry: { limit: 1, maxWaitMs: 10 } } });
    const error = await client(retrying, { get token() { return read(TOKEN); }, values: { region: 'eu' }, fetch }).request('/a').catch((caught: unknown) => caught);
    expect({ code: (error as ProviderHttpError).code, cause: (error as Error).cause, reads: reads.credential, requests: seen.requests, holds: carried(error).includes(TOKEN) })
      .toEqual({ code: 'unavailable', cause: undefined, reads: 1, requests: 2, holds: false });
  });

  it("the caller's own abort is unavailable, as before, whatever the app's fetch then throws: one token read, one request", async () => {
    const controller = new AbortController();
    const { seen, fetch } = throwing(sent => { controller.abort(new Error(sent)); return controller.signal.reason; });
    const { reads, read } = counting();
    const error = await client(keyed, { get token() { return read(TOKEN); }, values: { region: 'eu' }, fetch }).request('/a', { signal: controller.signal }).catch((caught: unknown) => caught);
    expect({ code: (error as ProviderHttpError).code, cause: (error as Error).cause, reads: reads.credential, requests: seen.requests, holds: carried(error).includes(TOKEN) })
      .toEqual({ code: 'unavailable', cause: undefined, reads: 1, requests: 1, holds: false });
  });

  it("an engine error an app caught takes what its handler writes onto it (a framework's default handler sets the status it answers), with no throw", async () => {
    const fetch = (async () => Promise.resolve({ status: 200 })) as unknown as typeof globalThis.fetch;
    const caught = await Promise.all([client(keyed, { token: TOKEN, values: { region: 'eu' }, fetch }).request('/a'), guardedFetch('https://127.0.0.1/x')]
      .map(async sent => sent.catch((error: unknown) => error as { status: unknown }))) as { status: unknown }[];
    for (const error of caught) error.status = 500;
    expect(caught).toMatchObject([{ code: 'invalid_response', status: 500 }, { code: 'request_failed', detail: 'address_blocked', status: 500 }]);
  });

  it("the engine's own invalid_response, for an answer that is no Response, still passes: one token read, one request", async () => {
    let requests = 0;
    const { reads, read } = counting();
    const fetch = (async () => { requests += 1; return Promise.resolve({ status: 200 }); }) as unknown as typeof globalThis.fetch;
    await expect(client(keyed, { get token() { return read(TOKEN); }, values: { region: 'eu' }, fetch }).request('/a')).rejects.toMatchObject({ code: 'invalid_response', status: null });
    expect([reads.credential, requests]).toEqual([1, 1]);
  });
});

describe('verifyWebhook, a `publicKey` webhook: the key is the secret the app passes, read once; the engine fetches none', () => {
  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = rsa.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const raw = Buffer.from('{"kit":true}');
  const lexwareLike = { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha512' } as const;
  const keyIdLike = { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', keyId: 'x-kid' } as const;
  const jwk = (key: KeyObject, kid: string) => ({ ...key.export({ format: 'jwk' }), kid });
  const set = JSON.stringify({ keys: [jwk(rsa.publicKey, 'k')] });
  const delivery = (kid?: string | string[], key: KeyObject = rsa.privateKey): WebhookRequest => {
    const headers = new Headers({ 'x-sig': sign(kid === undefined ? 'sha512' : 'sha256', raw, key).toString('base64') });
    for (const value of [kid ?? []].flat()) headers.append('x-kid', value);
    return { method: 'POST', url: 'https://app.test/hook', headers, rawBody: raw };
  };
  /** The declaration and the request watched, the secret a value whose every read is a secret read, `verify` and every
   * `fetch` counted (a `fetch` throws). */
  const run = (webhook: object, request: WebhookRequest, secret: string) => {
    const w = watcher([]);
    vi.mocked(verify).mockClear();
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(() => { throw new Error('fetched'); });
    const verified = verifyWebhook(w.wrap(webhook, 'webhook') as never, w.wrap({ ...request }, 'request'),
      { [Symbol.toPrimitive]: () => { void w.token(); return secret; } } as unknown as string);
    const fetched = fetch.mock.calls.length;
    fetch.mockRestore();
    const { twice, late, secrets, requests } = w.verdict();
    return { verified, twice, late, secrets, requests: requests + fetched, verifies: vi.mocked(verify).mock.calls.length };
  };
  const taken = { verified: true, twice: [], late: [], secrets: ['token()'], requests: 0, verifies: 1 };
  const keyRefused = { ...taken, verified: false, verifies: 0 };
  const unread = { ...keyRefused, secrets: [] };

  it('a key, and a key set chosen by the header: each property read once, the secret once, one signature checked and zero requests', () => {
    expect([run(lexwareLike, delivery(), pem), run(keyIdLike, delivery('k'), set)]).toEqual([taken, taken]);
  });

  it('hostile: a private key, a certificate, an EC, Ed25519 or RSA-PSS key, RSA under 2048 bits, text that is no key: false with one secret read (the key), zero verifies and zero requests', () => {
    const spki = (key: KeyObject) => key.export({ type: 'spki', format: 'pem' }).toString();
    const keys = [rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(), pem.replace(/PUBLIC KEY/gu, 'CERTIFICATE'),
      spki(generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey), spki(generateKeyPairSync('ed25519').publicKey),
      spki(generateKeyPairSync('rsa-pss', { modulusLength: 2048 }).publicKey), spki(generateKeyPairSync('rsa', { modulusLength: 1024 }).publicKey), 'no key'];
    expect([run(lexwareLike, delivery(), pem), ...keys.map(key => run(lexwareLike, delivery(), key))]).toEqual([taken, ...keys.map(() => keyRefused)]);
  });

  it('hostile: with `keyId`, the header absent, empty or past 8 KiB: false with zero secret reads, zero verifies and zero requests', () => {
    expect([run(keyIdLike, delivery(), set), run(keyIdLike, delivery(''), set), run(keyIdLike, delivery('k'.repeat(8 * 1024 + 1)), set)])
      .toEqual([unread, unread, unread]);
  });

  it('hostile: with `keyId`, two joined values, a set that is no JSON, two keys of that id, the id on a key that is no RSA: false with one secret read, zero verifies and zero requests', () => {
    const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey;
    const cases: [WebhookRequest, string][] = [[delivery(['k', 'k']), set], [delivery('k'), set.slice(1)],
      [delivery('k'), JSON.stringify({ keys: [jwk(rsa.publicKey, 'k'), jwk(rsa.publicKey, 'k')] })], [delivery('k'), JSON.stringify({ keys: [jwk(ec, 'k')] })]];
    expect([run(keyIdLike, delivery('k'), set), ...cases.map(([request, key]) => run(keyIdLike, request, key))]).toEqual([taken, ...cases.map(() => keyRefused)]);
  });

  it('hostile: a kind the engine does not know, signed with an HMAC keyed by the public key: false with zero secret reads, zero verifies and zero requests', () => {
    const forged: WebhookRequest = { ...delivery(), headers: new Headers({ 'x-sig': createHmac('sha256', pem).update(raw).digest('hex') }) };
    expect(run({ kind: 'publickey', header: 'x-sig' }, forged, pem)).toEqual(unread);
  });

  it('`algorithm` and `keyId` read once: a getter that answers differently on a second read, its first answer decides', () => {
    const shifting = (name: 'algorithm' | 'keyId', first: string, then: string, base: object) => {
      let reads = 0;
      return Object.defineProperty({ ...base }, name, { enumerable: true, get: () => (++reads === 1 ? first : then) });
    };
    expect([run(shifting('algorithm', 'rsa-sha512', 'rsa-sha256', lexwareLike), delivery(), pem),
      run(shifting('algorithm', 'rsa-md5', 'rsa-sha512', lexwareLike), delivery(), pem),
      run(shifting('keyId', 'x-kid', 'x-none', keyIdLike), delivery('k'), set),
      run(shifting('keyId', 'x-none', 'x-kid', keyIdLike), delivery('k'), set)]).toEqual([taken, unread, taken, unread]);
  });
});
