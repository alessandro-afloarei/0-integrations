import { expect, test } from 'vitest';
import { defineProvider, type Entry } from './catalogue.js';
import { client, type CallEvent, type ClientOptions } from './client.js';
import { GrantRevoked, ProviderHttpError } from './errors.js';
import { integrations, type ConnectionCall } from './handler.js';
import { fakeFetch, memoryKeys, memoryStore, sequence } from './testing.js';
import { keySource } from './vault.js';

const crm = defineProvider({ id: 'crm', name: 'CRM', fields: [{ name: 'apiKey', title: 'Key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.crm.test', retry: { limit: 2, maxWaitMs: 5, defaultWaitMs: 1 } }, errors: { detail: 'error', failed: { path: 'ok', equals: false }, revoked: ['app_removed'] },
  identify: { request: { path: '/me' }, id: 'id', name: 'name' },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
  operations: {
    'contacts.get': { path: '/contacts/{id}', notFound: 'null', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string' } },
    'contacts.list': { path: '/contacts', paging: 'cursor', records: 'items', result: { items: [{ id: 'string' }], 'next?': 'string' } },
    'contacts.add': { method: 'POST', path: '/contacts', params: { email: { in: 'body', type: 'string', required: true } }, result: { id: 'string' } },
    'contacts.next': { path: '/next', noContent: 'null', result: { id: 'string' } },
    'contacts.touch': { method: 'POST', path: '/touch' },
    'files.export': { method: 'POST', kind: 'read', path: '/exports', result: 'bytes' },
    'files.get': { path: '/files/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: 'bytes' },
  } });

const lost = () => { throw new TypeError('fetch failed'); };
function opened(answers: (() => Response)[], more: Partial<Pick<ClientOptions, 'token' | 'pace' | 'onCall'>> = {}) {
  const calls: CallEvent[] = [], respond = sequence(...answers);
  const api = client(crm, { token: 'secret-key', fetch: () => Promise.resolve().then(respond), onCall: call => { calls.push(call); }, ...more });
  return { api, calls };
}
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => () => Response.json(body, { status, headers });
const statuses = (calls: readonly CallEvent[]) => calls.map(({ requests }) => requests.map(({ status }) => status));

test('a call is told of once, with every request it took', async () => {
  const before = Date.now(), { api, calls } = opened([json({}, 429), lost, json({ id: 'c1' }, 200, { 'x-request-id': 'req_3' })]);
  await api.contacts.get({ id: 'ana@example.com' });
  expect(calls).toEqual([{ provider: 'crm', operation: 'contacts.get', method: 'GET', kind: 'read', path: '/contacts/{id}', startedAt: expect.any(Number) as number, durationMs: expect.any(Number) as number,
    status: 200, errorCode: null, detail: null, requestId: 'req_3', requests: [429, null, 200].map(status => ({ method: 'GET', host: 'api.crm.test', startedAt: expect.any(Number) as number, durationMs: expect.any(Number) as number, status })) }]);
  const [call] = calls, times = [before, call?.startedAt ?? 0, ...call?.requests.map(({ startedAt }) => startedAt) ?? [], Date.now()];
  expect(times).toEqual([...times].sort((a, b) => a - b));
});

test('it says how the call failed, and a record that is not there is no failure', async () => {
  const { api, calls } = opened([json({ error: 'email_taken' }, 422, { 'x-request-id': 'req_1' }), json({}, 404), json({ ok: false, error: 'locked' }), json({ error: 'app_removed' }, 400), lost]);
  await expect(api.contacts.add({ email: 'ana@example.com' })).rejects.toThrow('request_failed');
  expect(await api.contacts.get({ id: 'c1' })).toBeNull();
  await expect(api.contacts.add({ email: 'ana@example.com' })).rejects.toThrow('request_failed');
  await expect(api.contacts.add({ email: 'ana@example.com' })).rejects.toThrow(GrantRevoked);
  await expect(api.contacts.add({ email: 'ana@example.com' })).rejects.toThrow('unavailable');
  expect(calls.map(({ status, errorCode, detail, requestId }) => [status, errorCode, detail, requestId])).toEqual([[422, 'request_failed', 'email_taken', 'req_1'], [404, null, null, null],
    [200, 'request_failed', 'locked', null], [400, 'grant_revoked', 'app_removed', null], [null, 'unavailable', null, null]]);
});

test('an answer that fails the call for what is in it is a failure, and one that may be empty is none', async () => {
  const text = (body: string) => () => new Response(body), { api, calls } = opened([text('not json'), text(''), text('not json'), text('not json'), text('')]);
  await expect(api.contacts.add({ email: 'a' })).rejects.toThrow('invalid_response');
  await expect(api.contacts.add({ email: 'a' })).rejects.toThrow('invalid_response');
  await expect(api.json('/raw')).rejects.toThrow('invalid_response');
  expect((await api.request('/raw')).status).toBe(200);
  expect(await api.contacts.touch()).toBeNull();
  expect(calls.map(({ errorCode }) => errorCode)).toEqual(['invalid_response', 'invalid_response', 'invalid_response', null, null]);

  const bare = (status: number) => () => new Response(null, { status }), more = opened([bare(404), () => new Response('<html>', { status: 404 }), bare(204), bare(200)]);
  expect([await more.api.contacts.get({ id: 'c1' }), await more.api.contacts.get({ id: 'c1' }), await more.api.contacts.next()]).toEqual([null, null, null]);
  await expect(more.api.contacts.next()).rejects.toThrow('invalid_response');
  expect(more.calls.map(({ errorCode }) => errorCode)).toEqual([null, null, null, 'invalid_response']);
});

test('what an app\'s own token function throws is not passed on, only its code', async () => {
  for (const thrown of [new ProviderHttpError('rejected', 401, 'Bearer private-secret', { requestId: 'private-secret' }), new GrantRevoked('private-secret'), new ProviderHttpError('private-secret' as 'rejected', 401), new Error('private-secret')]) {
    const { api, calls } = opened([], { token: () => Promise.reject(thrown) });
    await expect(api.contacts.add({ email: 'a' })).rejects.toThrow();
    expect(calls.map(({ detail, requestId, requests }) => [detail, requestId, requests])).toEqual([[null, null, []]]);
    expect(JSON.stringify(calls)).not.toContain('private-secret');
  }
});

test('a renewal that failed says nothing of the call itself', async () => {
  const { api, calls } = opened([json({}, 401)], { token: (rejected?: string) => (rejected === undefined ? Promise.resolve('old') : Promise.reject(new ProviderHttpError('unavailable', 503))) });
  await expect(api.contacts.add({ email: 'a' })).rejects.toThrow('unavailable');
  expect(calls.map(({ status, errorCode }) => [status, errorCode])).toEqual([[401, 'unavailable']]);
});

test('it says what the call can do to the account, by the entry or by the method of a raw one', async () => {
  const answer = json({ id: 'c1' }), { api, calls } = opened(Array.from({ length: 6 }, () => answer));
  await api.contacts.get({ id: 'c1' });
  await api.contacts.add({ email: 'a' });
  await api.files.export();
  for (const method of ['GET', 'PUT', 'DELETE'] as const) await api.request('/raw', { method });
  expect(calls.map(({ kind }) => kind)).toEqual(['read', 'write', 'read', 'read', 'write', 'delete']);
});

test('each page of a list is a call, and its bookmark is that of a list nobody watches', async () => {
  const bookmarks = async (watched: boolean) => {
    const answers = [json({ items: [{ id: 'c1' }], next: 'p2' }), json({ items: [{ id: 'c2' }] })], found: unknown[] = [];
    const { api, calls } = opened(answers, watched ? {} : { onCall: undefined });
    for await (const { next } of api.walk('contacts.list')) found.push(next);
    return { found, calls };
  };
  const { found, calls } = await bookmarks(true);
  expect(calls.map(({ operation, path }) => [operation, path])).toEqual([['contacts.list', '/contacts'], ['contacts.list', '/contacts']]);
  expect(found).toEqual([{ page: 'p2', call: expect.any(String) as string }, null]);
  expect((await bookmarks(false)).found).toEqual(found);
});

test('neither what was sent nor what was answered is in it', async () => {
  const { api, calls } = opened([json({ id: 'c1', salary: '90000' }), json({ phone: '555' }), json({}, 302, { location: 'https://files.test/signed?token=abc' }), () => new Response('bytes')]);
  await api.contacts.add({ email: 'ana@example.com' });
  await api.json('/search/ana@example.com', { query: { phone: '555' }, headers: { 'x-note': 'note-to-self' } });
  await (await api.files.get({ id: 'payslip' })).text();
  expect(calls.map(({ operation, path, requests }) => [operation, path, requests.map(({ host }) => host)])).toEqual([['contacts.add', '/contacts', ['api.crm.test']],
    [null, null, ['api.crm.test']], ['files.get', '/files/{id}', ['api.crm.test', 'files.test']]]);
  const redirected = opened([json({}, 302, { location: 'https://files.test/signed' }), () => new Response('bytes')]);
  await redirected.api.files.export();
  expect(redirected.calls.map(({ method, requests }) => [method, requests.map(request => `${request.method} ${request.host}`)])).toEqual([['POST', ['POST api.crm.test', 'GET files.test']]]);
  expect(JSON.stringify(calls)).not.toMatch(/secret-key|ana@|90000|555|note-to-self|signed|abc|payslip/u);
});

test('a call that never left is told of too, with no request', async () => {
  const { api, calls } = opened([], { pace: () => Promise.resolve(90_000) });
  await expect(api.contacts.add({ email: 'a' })).rejects.toThrow('rate_limited');
  await expect(api.contacts.add({ email: 'a' }, { signal: AbortSignal.abort() })).rejects.toThrow('unavailable');
  expect(calls.map(({ errorCode, detail, requests }) => [errorCode, detail, requests])).toEqual([['rate_limited', 'paced', []], ['aborted', null, []]]);
});

test('a renewed token is a second request of the same call', async () => {
  const { api, calls } = opened([json({}, 401), json({ id: 'c1' })], { token: (rejected?: string) => Promise.resolve(rejected === undefined ? 'old' : 'new') });
  await api.contacts.get({ id: 'c1' });
  expect(statuses(calls)).toEqual([[401, 200]]);
});

test('an observer that fails changes nothing for the call', async () => {
  for (const onCall of [() => { throw new Error('boom'); }, () => Promise.reject(new Error('boom'))]) {
    expect(await opened([json({ id: 'c1' })], { onCall }).api.contacts.get({ id: 'c1' })).toEqual({ id: 'c1' });
  }
});

test('an app is told whose connection each call is for, and which ones were to sign in', async () => {
  const oauth = defineProvider({ id: 'mail', name: 'Mail', auth: [{ kind: 'oauth2', authorizeUrl: 'https://mail.test/auth', tokenUrl: 'https://login.mail.test/token' }], scopes: { default: ['read'] },
    revoke: { url: 'https://login.mail.test/revoke', token: ['refresh'] }, http: { baseUrl: 'https://api.mail.test' }, identify: { request: { path: '/me' }, id: 'id', name: 'name' },
    operations: { 'mails.list': { path: '/mails', result: [{ id: 'string' }] } } });
  let lives = 0;
  const { fetch } = fakeFetch([
    { method: 'POST', url: 'https://login.mail.test/token', respond: () => Response.json({ access_token: 'token-a', token_type: 'bearer', refresh_token: 'token-r', expires_in: lives++ * 3600 }) },
    { method: 'POST', url: 'https://login.mail.test/revoke', respond: () => new Response(null, { status: 503 }) },
    { method: 'GET', url: 'https://api.mail.test/me', respond: () => Response.json({ id: 'a1', name: 'Ana' }) },
    { method: 'GET', url: 'https://api.mail.test/mails', respond: () => Response.json([{ id: 'm1' }]) },
    { method: 'GET', url: 'https://api.crm.test/me', respond: () => Response.json({}, { status: 401 }) },
  ]);
  const calls: ConnectionCall[] = [], owner = { tenantId: 't1', ownerId: 'u1' };
  const app = integrations({ entries: [oauth, crm] as readonly Entry[], baseUrl: 'https://app.test/api', store: memoryStore(), keys: memoryKeys(), keySource: keySource({ 1: Buffer.alloc(32, 7).toString('base64') }),
    oauth: { mail: { client: { clientId: 'cid', clientSecret: 'csec' } } }, user: () => Promise.resolve(owner), returnTo: '/', onRevokeFailed: () => undefined, fetch,
    onCall: call => { calls.push(call); } });
  const told = () => calls.splice(0).map(({ provider, purpose, connectionId, method, status, errorCode, requests, tenantId, ownerId }) =>
    [provider, purpose, connectionId, method, requests[0]?.host, status, errorCode, `${tenantId}:${ownerId}`]);

  const start = await app.handler(new Request('https://app.test/api/connect/mail', { method: 'POST', headers: { origin: 'https://app.test' } }));
  const state = new URL(start.headers.get('location') ?? '').searchParams.get('state') ?? '';
  const landed = await app.handler(new Request(`https://app.test/api/callback/mail?code=c&state=${state}`, { headers: { cookie: start.headers.get('set-cookie')?.split(';')[0] ?? '' } }));
  const id = new URL(landed.headers.get('location') ?? '').searchParams.get('connected') ?? '';
  expect(told()).toEqual([['mail', 'sign_in', null, 'POST', 'login.mail.test', 200, null, 't1:u1'], ['mail', 'sign_in', null, 'GET', 'api.mail.test', 200, null, 't1:u1']]);

  // The first token has run out, so it is renewed on the way.
  await (await app.open(oauth, id, owner))?.mails.list();
  expect(told()).toEqual([['mail', 'sign_in', id, 'POST', 'login.mail.test', 200, null, 't1:u1'], ['mail', 'call', id, 'GET', 'api.mail.test', 200, null, 't1:u1']]);

  await app.disconnect(id, owner);
  expect(told()).toEqual([['mail', 'sign_in', id, 'POST', 'login.mail.test', 503, 'unavailable', 't1:u1']]);

  await app.handler(new Request('https://app.test/api/connect/crm', { method: 'POST', headers: { origin: 'https://app.test', 'content-type': 'application/json' }, body: '{"secret":{"apiKey":"secret-key"}}' }));
  expect(told()).toEqual([['crm', 'sign_in', null, 'GET', 'api.crm.test', 401, 'rejected', 't1:u1']]);
});
