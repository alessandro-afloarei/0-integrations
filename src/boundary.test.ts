import { describe, expect, it } from 'vitest';
import { defineProvider, type Entry } from './catalogue.js';
import { client } from './client.js';
import { finishConnect, startConnect } from './connect.js';
import { ProviderHttpError } from './errors.js';
import { authorizeUrl, exchangeCode, refreshGrant, requestToken, revokeGrant, tokenSource } from './oauth.js';
import { fakeFetch } from './testing.js';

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

/** OAuth 2 entries whose URLs and headers name no `{clientId}`: no template sees a blank id, one of each kind of revoke. */
const bareBase = { ...oauthBase, http: { baseUrl: oauthBase.http.baseUrl, host: oauthBase.http.host } } as const;
const bare = defineProvider({ ...bareBase, auth: [oauthAuth], revoke: { url: 'https://{sub}.hosted.test/revoke', token: ['refresh', 'access'] } });
const bareSigning = defineProvider({ ...bareBase, auth: [oauthAuth],
  revoke: { client: { url: 'https://{sub}.hosted.test/revoke', body: { token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' }, token: 'access' } } });
const bareRequesting = defineProvider({ ...bareBase, auth: [oauthAuth], revoke: { request: { method: 'POST', path: '/revoke' } } });
const BLANK_ID = /template_missing: hosted \{clientId\}/u;

const CB = 'https://app.test/cb';
type Api = ReturnType<typeof client<typeof keyed>>;
/** The client id is public: it is sent in every consent URL. */
const OAUTH_SECRETS = ['options.token', 'client.clientSecret', 'input.client.clientSecret', 'input.code', 'input.codeVerifier', 'input.accessToken', 'input.refreshToken'];
const FORM_SECRETS = ['input.secret', 'input.secret.*'];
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
  { name: 'a hook or caller that changes a header and a credential value between two calls: the second sends the new ones', run: async w => {
    const values = { region: 'eu' };
    const headers = { 'x-app': 'one' };
    const sent: string[][] = [];
    const fetch = (async (input: Request) => { sent.push([input.headers.get('x-auth') ?? '', input.headers.get('x-app') ?? '']); return w.fetch(input); }) as typeof globalThis.fetch;
    const api = built(w, keyed, { fetch, values, headers, beforeRequest: () => { values.region = 'us'; headers['x-app'] = 'two'; } });
    await api.request('/a', {});
    w.phase();
    await api.request('/b', {});
    return sent;
  }, check: result => { expect(result).toEqual([['K eu tok', 'one'], ['K us tok', 'two']]); } },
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
  ...([['a paged download', { path: '/a', paging: 'cursor', result: 'bytes' }, /bytes_unplaced/u],
    ['a multipart GET', { path: '/a', multipart: true }, /multipart_unplaced/u],
    ["a 'bytes' query parameter", { path: '/a', params: { file: { in: 'query', type: 'bytes' } } }, /param_unplaced/u]] as const).map(([what, op, refused]): Case => ({
    name: `a client built with ${what}`, refused,
    run: w => client({ ...keyed, operations: { op } }, w.wrap({ token: w.token, fetch: w.fetch, values: { region: 'eu' } }, 'options') as never) })),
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
  { name: 'a token finish whose header has a name the transport refuses', run: async w => finishConnect(mintedHeaded, w.wrap({ secret: { clientSecret: 's' }, fetch: w.fetch, values: { region: 'eu' } }, 'input')),
    refused: /invalid header name|request_failed/u },
];

describe('every public entry point takes its caller\'s options apart once, at its top', () => {
  it.each(cases)('$name: each property read once, nothing read after the first secret read, a refusal reading no secret and sending nothing', async ({ run, refused, allowed = [], quiet, check }) => {
    const w = watcher([...OAUTH_SECRETS, ...FORM_SECRETS]);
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

describe('what a step sends is what it read once, and checked, before a secret', () => {
  const answering = () => fakeFetch([{ url: /./u, respond: () => Response.json({ id: 'x', access_token: 'a', refresh_token: 'r', token_type: 'bearer' }) }]);
  const counting = () => {
    const reads = { token: 0 };
    return { reads, token: () => { reads.token += 1; return Promise.resolve('tok'); } };
  };

  it('two calls on one client, a header and a credential value changed between them: the second sends the new ones, one token read and two requests', async () => {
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
      .toEqual({ token: 1, requests: 2, sent: [['K eu tok', 'one', 'eu'], ['K us tok', 'two', 'us']] });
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

  it('hostile: a call its headers refuse leaves no base behind: zero token reads and zero requests, then the corrected call goes to the corrected host, one and one', async () => {
    const http = answering();
    const { reads, token } = counting();
    const values = { sub: 'first', region: 'e\r\nu' };
    const api = client(regional, { token, values, fetch: http.fetch });
    await expect(api.request('/a')).rejects.toThrow(new TypeError('header_value_invalid: regional {region}'));
    const refused = { ...reads, requests: http.calls.length };
    values.sub = 'second';
    values.region = 'eu';
    await api.request('/a');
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
