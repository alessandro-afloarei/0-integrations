import { getEventListeners } from 'node:events';
import { closeSync, mkdtempSync, openAsBlob, openSync, rmSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { HTTPError } from 'ky';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { identifyAccount } from './account.js';
import { defineProvider, signInWith, type Entry, type Retry } from './catalogue.js';
import { aircall } from './catalogue/aircall.js';
import { breakcold } from './catalogue/breakcold.js';
import { discord } from './catalogue/discord.js';
import { exa } from './catalogue/exa.js';
import { fireflies } from './catalogue/fireflies.js';
import { github } from './catalogue/github.js';
import { gitlab as gitlabEntry } from './catalogue/gitlab.js';
import { honeybadger } from './catalogue/honeybadger.js';
import { hubspot } from './catalogue/hubspot.js';
import { intercom } from './catalogue/intercom.js';
import { jira } from './catalogue/jira.js';
import { notion } from './catalogue/notion.js';
import { paypal } from './catalogue/paypal.js';
import { serpapi } from './catalogue/serpapi.js';
import { slack } from './catalogue/slack.js';
import { smartsheet } from './catalogue/smartsheet.js';
import { trello as trelloEntry } from './catalogue/trello.js';
import { client } from './client.js';
import { finishConnect, startConnect } from './connect.js';
import { ProviderHttpError } from './errors.js';
import * as guard from './guard.js';
import { callRequest, createClient, defaultFetch, filledBase } from './http.js';
import * as bytes from './normal.js';
import { authorizeUrl, exchangeCode, refreshGrant, requestToken, revokeGrant, tokenSource } from './oauth.js';
import { fill, hostPart } from './rules.js';
import { walk } from './paging.js';
import { fakeFetch, sequence } from './testing.js';

/** What the HTTP dependency is handed, each call's URL and signal: the dependency itself runs unchanged. */
const handed = vi.hoisted(() => [] as { url: string; signal: AbortSignal | undefined }[]);
vi.mock('ky', async original => {
  const real = await original<typeof import('ky')>();
  const ky = new Proxy(real.default, { apply(target, _, args: Parameters<typeof real.default>) {
    const [input, options] = args;
    handed.push({ url: input instanceof Request ? input.url : input.toString(), signal: options?.signal ?? undefined });
    return target(...args);
  } });
  return { ...real, default: ky };
});

/** GitLab's personal access token sign-in: these tests send `private-token`. */
const gitlab = signInWith(gitlabEntry, 'key');
const trello = signInWith(trelloEntry, 'key');

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-10-24T12:00:00Z')); });
afterEach(() => vi.useRealTimers());

function script(entry: Entry, ...responses: (() => Response)[]) {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(...responses) }]);
  const token = vi.fn<(rejected?: string) => Promise<string>>().mockResolvedValue('t');
  const client = createClient(entry, { token, fetch: fake.fetch, minIntervalMs: 0 });
  return { ...fake, token, client };
}
/** A key sent bare in a header, and the provider's code at `type`: a code that may echo the key. */
const headerKey = defineProvider({ id: 'header-key', name: 'Header key', auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: { baseUrl: 'https://api.header-key.test/v2' }, errors: { detail: 'type' } });
/** Retries a read once and states no wait of its own: the engine's defaults, a one-second wait and a 60-second cap. */
const retriesOnce = defineProvider({ id: 'retries-once', name: 'Retries once', auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.retries-once.test/v1', retry: {} } });
/** Waits 30 seconds for a 429 that states no wait. */
const waitsThirty = defineProvider({ id: 'waits-thirty', name: 'Waits thirty', auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.waits-thirty.test/v1', retry: { defaultWaitMs: 30_000 } } });
const ok = () => Response.json({ ok: true });
const limited = () => Response.json({}, { status: 429 });

test('sends the token where the provider wants it', async () => {
  for (const [provider, header, value] of [[hubspot, 'authorization', 'Bearer t'], [exa, 'x-api-key', 't']] as const) {
    const fake = script(provider, ok);
    expect(await fake.client.json('/items?old=1', { query: { q: 'two' } })).toEqual({ ok: true });
    expect(fake.calls[0]?.headers[header]).toBe(value);
    expect(fake.calls[0]?.url).toBe(`${provider.http.baseUrl}/items?old=1&q=two`);
  }
});

test('retries a 429 after its Retry-After', async () => {
  const fake = script(retriesOnce, () => Response.json({}, { status: 429, headers: { 'Retry-After': '2' } }), ok);
  const result = fake.client.json('/items');
  await vi.advanceTimersByTimeAsync(1999);
  expect(fake.calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toEqual({ ok: true });
  expect(fake.calls).toHaveLength(2);
});

test("a Retry-After longer than the provider's maxWaitMs is reported, never retried at the cap", async () => {
  const fake = script(retriesOnce, () => Response.json({}, { status: 429, headers: { 'Retry-After': '3600' } }), ok);
  const result = fake.client.json('/items').catch((e: unknown) => e);
  await vi.advanceTimersByTimeAsync(3_600_000);
  expect(await result).toMatchObject({ code: 'rate_limited', status: 429, retryAfterMs: 3_600_000 });
  expect(fake.calls).toHaveLength(1);
});

test('waits defaultWaitMs when the 429 names no wait', async () => {
  const fake = script(retriesOnce, limited, ok);
  const result = fake.client.json('/items');
  await vi.advanceTimersByTimeAsync(999);
  expect(fake.calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toEqual({ ok: true });
  expect(fake.calls).toHaveLength(2);
});

test('breakcold waits what its 429 body names', async () => {
  const fake = script(breakcold, () => Response.json({ error: { retryAfterMs: 1500 } }, { status: 429 }));
  const result = fake.client.json('/items').catch((e: unknown) => e);
  await vi.advanceTimersByTimeAsync(1499);
  expect(fake.calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toMatchObject({ code: 'rate_limited', status: 429 });
  expect(fake.calls).toHaveLength(2);
});

test('a second 429 past the limit is rate_limited', async () => {
  const fake = script(retriesOnce, limited);
  const result = fake.client.json('/items').catch((e: unknown) => e);
  await vi.advanceTimersByTimeAsync(1000);
  expect(await result).toMatchObject({ code: 'rate_limited', status: 429 });
  expect(fake.calls).toHaveLength(2);
});

test('a raw HEAD is a GET without a body: one holding a body is refused before the token, a same-origin 301 to 303 is followed as a HEAD, and a 503 is retried', async () => {
  const bodied = script(retriesOnce, ok);
  await expect(bodied.client.request('/o', { method: 'HEAD', json: {} })).rejects.toMatchObject({ code: 'request_failed', status: null });
  expect([bodied.token.mock.calls.length, bodied.calls.length]).toEqual([0, 0]);
  for (const status of [301, 302, 303]) {
    const moved = script(retriesOnce, () => new Response(null, { status, headers: { location: '/v1/p' } }), () => new Response(null, { headers: { 'content-length': '4' } }));
    await expect(moved.client.request('/o', { method: 'HEAD' })).resolves.toMatchObject({ status: 200 });
    expect(moved.calls.map(call => [call.method, call.url, call.headers.authorization])).toEqual([['HEAD', 'https://api.retries-once.test/v1/o', 'Bearer t'],
      ['HEAD', 'https://api.retries-once.test/v1/p', 'Bearer t']]);
  }
  const retried = script(retriesOnce, () => new Response(null, { status: 503, headers: { 'retry-after': '1' } }), () => new Response(null));
  const result = retried.client.request('/o', { method: 'HEAD' });
  await vi.advanceTimersByTimeAsync(1000);
  expect([(await result).status, retried.calls.map(call => call.method)]).toEqual([200, ['HEAD', 'HEAD']]);
});

test('a POST is retried only when idempotent', async () => {
  const once = script(retriesOnce, limited, ok);
  await expect(once.client.json('/search', { method: 'POST', json: { query: 'x' } }))
    .rejects.toMatchObject({ code: 'rate_limited' });
  expect(once.calls).toHaveLength(1);
  expect(once.calls[0]?.body).toBe('{"query":"x"}');
  const twice = script(retriesOnce, limited, ok);
  const result = twice.client.json('/search', { method: 'POST', form: { q: 'x' }, idempotent: true });
  await vi.advanceTimersByTimeAsync(1000);
  expect(await result).toEqual({ ok: true });
  expect(twice.calls).toHaveLength(2);
  expect(twice.calls[1]?.body).toBe('q=x');
});

test('hostile: a raw call holds one body: a form beside a JSON body is refused, nothing sent under the wrong type', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json([1]) }]);
  const http = createClient(exa, { token: () => Promise.resolve('k'), fetch: fake.fetch, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  // @ts-expect-error -- the types refuse both bodies; an untyped caller is refused when it calls
  await expect(http.json('/x', { method: 'POST', json: { b: 2 }, form: { a: '1' } })).rejects.toMatchObject({ code: 'request_failed', status: null });
  expect(fake.calls).toEqual([]);
  // A body cursor would add a JSON body to a form's next page: refused before the first.
  const pages = walk(http, { kind: 'page', send: { body: 'page' } }, '/x', { method: 'POST', form: { a: '1' } });
  await expect(pages.next()).rejects.toMatchObject({ code: 'request_failed', status: null });
  expect(fake.calls).toEqual([]);
});

test("a request with the caller's signal never waits", async () => {
  const fake = script(breakcold, () => Response.json({ error: { retryAfterMs: 1500 } }, { status: 429 }));
  await expect(fake.client.json('/items', { signal: new AbortController().signal }))
    .rejects.toMatchObject({ code: 'rate_limited', status: 429 });
  expect(fake.calls).toHaveLength(1);
});

test('a 401 a rate-limit rule marks is not renewed and sent again before its stated time; an ordinary 401 is', async () => {
  const limited401 = defineProvider({ id: 'limited-401', name: 'Limited 401', auth: [{ kind: 'key' }],
    http: { baseUrl: 'https://api.limited-401.test', retry: {},
      rateLimit: { when: [{ status: 401, header: 'x-reset', wait: { header: 'x-reset', unit: 's' } }] } } });
  for (const method of ['GET', 'POST'] as const) {
    const fake = script(limited401, () => Response.json({}, { status: 401, headers: { 'retry-after': '90', 'x-reset': '120' } }), ok);
    fake.token.mockResolvedValueOnce('old').mockResolvedValue('new');
    const result = fake.client.json('/items', { method }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(await result).toMatchObject({ code: 'rate_limited', status: 401, retryAfterMs: 120_000 });
    expect(fake.calls).toHaveLength(1);
  }
  const ordinary = script(limited401, () => Response.json({}, { status: 401 }), ok);
  ordinary.token.mockResolvedValueOnce('old').mockResolvedValue('new');
  expect(await ordinary.client.json('/items')).toEqual({ ok: true });
  expect(ordinary.calls.map(call => call.headers.authorization)).toEqual(['Bearer old', 'Bearer new']);
});

test('a 401 asks once for a fresh token', async () => {
  const fake = script(hubspot, () => Response.json({}, { status: 401 }), ok);
  fake.token.mockResolvedValueOnce('old').mockResolvedValue('new');
  expect(await fake.client.json('/items')).toEqual({ ok: true });
  expect(fake.token).toHaveBeenCalledTimes(2);
  expect(fake.token).toHaveBeenLastCalledWith('old');
  expect(fake.calls.map(call => call.headers.authorization)).toEqual(['Bearer old', 'Bearer new']);
  const rejected = script(hubspot, () => Response.json({}, { status: 401 }));
  rejected.token.mockResolvedValueOnce('old').mockResolvedValue('new');
  await expect(rejected.client.json('/items')).rejects.toMatchObject({ code: 'rejected', status: 401 });
  expect(rejected.calls).toHaveLength(2);
  const key = script(exa, () => Response.json({}, { status: 401 }));
  await expect(key.client.json('/items')).rejects.toMatchObject({ code: 'rejected' });
  expect(key.calls).toHaveLength(1);
});

test('403 is rejected, 404 not_found, 500 unavailable, 400 request_failed', async () => {
  for (const [status, code] of [[403, 'rejected'], [404, 'not_found'], [500, 'unavailable'], [400, 'request_failed'], [503, 'unavailable'], [408, 'unavailable']] as const) {
    const fake = script(headerKey, () => Response.json({}, { status }));
    await expect(fake.client.json('/items')).rejects.toMatchObject({ code, status });
    expect(fake.calls).toHaveLength(1);
  }
});

test("times out at the provider's timeoutMs", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => new Promise<Response>(() => {}) }]);
  const client = createClient(hubspot, { token: () => Promise.resolve('t'), fetch: fake.fetch });
  let settled = false;
  const result = client.json('/items').catch((e: unknown) => { settled = true; return e; });
  await vi.advanceTimersByTimeAsync(29999);
  expect(settled).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toMatchObject({ code: 'unavailable', status: null });
});

test('paces requests to minIntervalMs', async () => {
  const paced = defineProvider({ id: 'paced', name: 'Paced', auth: [{ kind: 'key' }],
    http: { baseUrl: 'https://api.paced.test/v1', minIntervalMs: 200 } });
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  const client = createClient(paced, { token: () => Promise.resolve('t'), fetch: fake.fetch });
  const first = client.json('/notes');
  const second = client.json('/notes');
  await vi.advanceTimersByTimeAsync(0);
  expect(fake.calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(199);
  expect(fake.calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await Promise.all([first, second])).toEqual([{ ok: true }, { ok: true }]);
  expect(fake.calls).toHaveLength(2);
});

test('request hands back a 500 body for the caller to read', async () => {
  const fake = script(fireflies, () => Response.json({ errors: [{ code: 'auth_failed' }] }, { status: 500 }));
  const result = await fake.client.request('');
  expect(result.status).toBe(500);
  expect(result.data).toEqual({ errors: [{ code: 'auth_failed' }] });
});

test("uses the app's baseUrl and headers", async () => {
  const fake = fakeFetch([{ url: 'https://api1.header-key.test:13111/api/v1/users', respond: ok }]);
  const client = createClient(headerKey, { token: () => Promise.resolve('k'), fetch: fake.fetch,
    baseUrl: 'https://api1.header-key.test:13111/api/v1', headers: { 'user-agent': 'integrations-test' } });
  await client.json('/users');
  expect(fake.calls[0]?.url).toBe('https://api1.header-key.test:13111/api/v1/users');
  expect(fake.calls[0]?.headers).toMatchObject({ 'user-agent': 'integrations-test', 'x-api-key': 'k' });
});

test('invalid JSON is unavailable as data and invalid_response through json', async () => {
  const fake = script(exa, () => new Response('<html>no JSON</html>'));
  expect((await fake.client.request('/items')).data).toBeUndefined();
  await expect(fake.client.json('/items')).rejects.toMatchObject({ code: 'invalid_response', status: 200 });
});

test('network failures and caller aborts are unavailable', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => { throw new TypeError('fetch failed'); } }]);
  const client = createClient(headerKey, { token: () => Promise.resolve('t'), fetch: fake.fetch });
  await expect(client.json('/items')).rejects.toMatchObject({ code: 'unavailable', status: null });
  const controller = new AbortController();
  controller.abort();
  await expect(client.json('/items', { signal: controller.signal })).rejects.toMatchObject({ code: 'unavailable', status: null });
});

test('asks for the token once across requests', async () => {
  const fake = script(hubspot, ok, ok, ok, () => Response.json({}, { status: 401 }), ok);
  fake.token.mockResolvedValueOnce('old').mockResolvedValue('new');
  await Promise.all([fake.client.json('/one'), fake.client.json('/two'), fake.client.json('/three')]);
  expect(fake.token).toHaveBeenCalledTimes(1);
  await fake.client.json('/four');
  await fake.client.json('/five');
  expect(fake.token).toHaveBeenCalledTimes(2);
  expect(fake.calls.slice(-2).map(call => call.headers.authorization)).toEqual(['Bearer new', 'Bearer new']);
});

test('invalid token headers fail without carrying the token', async () => {
  const secret = 'secret-token\nsecond-line';
  const fake = script(hubspot, ok);
  fake.token.mockResolvedValue(secret);
  const error: unknown = await fake.client.json('/items').catch((caught: unknown) => caught);
  expect(error).toMatchObject({ name: 'ProviderHttpError', code: 'request_failed', status: null });
  if (!(error instanceof Error)) throw new Error('expected_error');
  const encoded = JSON.stringify({ fields: Object.fromEntries(Object.entries(error)), message: error.message, cause: error.cause });
  expect(encoded).not.toContain('secret-token');
  expect(encoded).not.toContain('second-line');
  expect(error.cause).toBeUndefined();
  expect(fake.calls).toHaveLength(0);
});

test("a hanging 429 body times out once (one read, for the retry and the error), is cancelled and is rate_limited, sent once", async () => {
  const cancel = vi.fn();
  const body = new ReadableStream<Uint8Array>({ cancel });
  const fake = fakeFetch([{ url: /https:/, respond: () => new Response(body, { status: 429 }) }]);
  const slow = { ...breakcold, http: { ...breakcold.http, timeoutMs: 20 } };
  const client = createClient(slow, { token: () => Promise.resolve('t'), fetch: fake.fetch });
  let settled = false;
  const result = client.json('/items').catch((error: unknown) => { settled = true; return error; });
  await vi.advanceTimersByTimeAsync(19);
  expect(settled).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(settled).toBe(true);
  expect(await result).toMatchObject({ code: 'rate_limited', status: 429, retryAfterMs: null });
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(fake.calls).toHaveLength(1);
});

test('a body wait that cannot be read states none: the error is sanitized, with no cause and no stream message', async () => {
  const broken = () => new Response(new ReadableStream<Uint8Array>({ pull(controller) { controller.error(new Error('stream-private reset')); } }),
    { status: 503 });
  const entry = defineProvider({ id: 'broken-body', name: 'Broken body', auth: [{ kind: 'key' }],
    http: { baseUrl: 'https://api.broken-body.test', retry: { wait: { path: 'waitMs', unit: 'ms' } } } });
  const fake = fakeFetch([{ url: /https:/, respond: broken }]);
  const result = createClient(entry, { token: () => Promise.resolve('t'), fetch: fake.fetch }).json('/a').catch((e: unknown) => e);
  await vi.advanceTimersByTimeAsync(60_000);
  const error = await result;
  expect(error).toBeInstanceOf(ProviderHttpError);
  expect(error).toMatchObject({ code: 'unavailable', status: 503 });
  expect((error as Error).cause).toBeUndefined();
  expect(JSON.stringify({ error, message: (error as Error).message })).not.toContain('stream-private');
  expect(fake.calls).toHaveLength(2);
});

test("a Retry-After of 0 or not a number waits for the body's wait, else the provider's default", async () => {
  const cases = [
    { provider: retriesOnce, headers: { 'Retry-After': '0' }, body: {}, wait: 1000 },
    { provider: breakcold, headers: { 'Retry-After': '0' }, body: { error: { retryAfterMs: 1500 } }, wait: 1500 },
    { provider: waitsThirty, headers: { 'Retry-After': 'soon' }, body: {}, wait: 30_000 },
  ];
  for (const { provider, headers, body, wait } of cases) {
    const fake = script(provider, () => Response.json(body, { status: 429, headers }), ok);
    const result = fake.client.json('/items');
    await vi.advanceTimersByTimeAsync(wait - 1);
    expect(fake.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual({ ok: true });
  }
});

test('never follows a redirect to another host', async () => {
  const redirects: string[] = [];
  const fake = fakeFetch([{ url: /https:/, respond: request => {
    redirects.push(request.redirect);
    return new Response(null, { status: 302, headers: { location: 'https://elsewhere.test/steal' } });
  } }]);
  const client = createClient(exa, { token: () => Promise.resolve('key'), fetch: fake.fetch });
  await expect(client.json('/search')).rejects.toMatchObject({ code: 'request_failed', status: 302 });
  expect(redirects).toEqual(['manual']);
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.exa.ai/search']);
});

test('follows a same-origin redirect with the credential, as Breakcold\'s universal endpoint answers', async () => {
  const fake = fakeFetch([
    { url: 'https://rest.breakcold.com/api/v1/crm/objects',
      respond: () => new Response(null, { status: 307, headers: { location: '/api/v1/eu/crm/objects?workspaceId=w' } }) },
    { url: 'https://rest.breakcold.com/api/v1/eu/crm/objects', respond: () => Response.json({ objects: [] }) },
  ]);
  const client = createClient(breakcold, { token: () => Promise.resolve('key'), fetch: fake.fetch });
  expect(await client.json('/crm/objects', { query: { workspaceId: 'w' } })).toEqual({ objects: [] });
  expect(fake.calls.map(call => [call.url, call.headers.authorization])).toEqual([
    ['https://rest.breakcold.com/api/v1/crm/objects?workspaceId=w', 'Bearer key'],
    ['https://rest.breakcold.com/api/v1/eu/crm/objects?workspaceId=w', 'Bearer key'],
  ]);
});

test('never follows a redirect that carries credentials in its address', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => new Response(null, { status: 307,
    headers: { location: 'https://u:p@api.exa.ai/search' } }) }]);
  const client = createClient(exa, { token: () => Promise.resolve('key'), fetch: fake.fetch });
  await expect(client.json('/search')).rejects.toMatchObject({ code: 'request_failed', status: 307 });
  expect(fake.calls).toHaveLength(1);
});

test('never turns a write into a GET to follow a redirect', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => new Response(null, { status: 302, headers: { location: '/moved' } }) }]);
  const client = createClient(exa, { token: () => Promise.resolve('key'), fetch: fake.fetch });
  await expect(client.json('/search', { method: 'POST', json: { query: 'q' } }))
    .rejects.toMatchObject({ code: 'request_failed', status: 302 });
  expect(fake.calls).toHaveLength(1);
});

test('stops following redirects after five hops', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => new Response(null, { status: 307, headers: { location: '/again' } }) }]);
  const client = createClient(exa, { token: () => Promise.resolve('key'), fetch: fake.fetch });
  await expect(client.json('/search')).rejects.toMatchObject({ code: 'request_failed', status: 307 });
  expect(fake.calls).toHaveLength(6);
});

test('requests refused at once share one renewal', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: request => request.headers.get('authorization') === 'Bearer old'
    ? Response.json({}, { status: 401 }) : ok() }]);
  const token = vi.fn<(rejected?: string) => Promise<string>>()
    .mockResolvedValueOnce('old').mockResolvedValue('new');
  const client = createClient(hubspot, { token, fetch: fake.fetch, minIntervalMs: 0 });
  expect(await Promise.all([client.json('/a'), client.json('/b'), client.json('/c')])).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
  expect(token.mock.calls).toEqual([[], ['old']]);
});

test('beforeRequest runs once per call, with its address, before anything is sent', async () => {
  const seen: string[] = [];
  const fake = fakeFetch([{ url: /https:/, respond: sequence(limited, ok) }]);
  const quick = { ...breakcold, http: { ...breakcold.http, retry: { ...breakcold.http.retry, defaultWaitMs: 1 } } };
  const client = createClient(quick, { token: () => Promise.resolve('t'), fetch: fake.fetch, beforeRequest: url => { seen.push(url.toString()); } });
  const result = client.json('/records', { query: { limit: '100' } });
  await vi.advanceTimersByTimeAsync(10);
  expect(await result).toEqual({ ok: true });
  expect(seen).toEqual(['https://rest.breakcold.com/api/v1/records?limit=100']);
  expect(fake.calls).toHaveLength(2);
});

test('what beforeRequest throws reaches the caller unchanged, and nothing is sent', async () => {
  class Spent extends Error {}
  const spent = new Spent('budget');
  const fake = script(breakcold, ok);
  const client = createClient(breakcold, { token: () => Promise.resolve('t'), fetch: fake.fetch,
    beforeRequest: () => Promise.reject(spent) });
  await expect(client.json('/records')).rejects.toBe(spent);
  expect(fake.calls).toHaveLength(0);
});

test("a refusal carries the provider's own error code", async () => {
  const usage = script(breakcold, () => Response.json({ error: { code: 'usage_limit', message: 'm', requestId: 'r' } }, { status: 402 }));
  usage.token.mockResolvedValue('bk_test'); // 't' is in 'usage_limit', and a code holding the credential is no detail
  await expect(usage.client.json('/records')).rejects.toMatchObject({ code: 'request_failed', status: 402, detail: 'usage_limit' });
  const bare = script(breakcold, () => new Response('gateway', { status: 502 }));
  const gateway = bare.client.json('/records').catch((e: unknown) => e);
  await vi.advanceTimersByTimeAsync(1000); // its one retry, within a second's backoff
  expect(await gateway).toMatchObject({ code: 'unavailable', detail: null });
  const elsewhere = script(hubspot, () => Response.json({ error: { code: 'usage_limit' } }, { status: 402 }));
  await expect(elsewhere.client.json('/x')).rejects.toMatchObject({ detail: null });
});

test('beforeRequest reads a copy of the address, so metering never changes the request', async () => {
  const fake = script(breakcold, ok);
  const client = createClient(breakcold, { token: () => Promise.resolve('t'), fetch: fake.fetch,
    beforeRequest: url => { url.searchParams.delete('cursor'); url.pathname = '/elsewhere'; } });
  await client.json('/records', { query: { cursor: 'c2' } });
  expect(fake.calls[0]?.url).toBe('https://rest.breakcold.com/api/v1/records?cursor=c2');
});

test('a provider code that is not a short token is not carried', async () => {
  for (const code of ['x'.repeat(65), 'usage limit; email=a@b.test', '']) {
    const fake = script(breakcold, () => Response.json({ error: { code } }, { status: 402 }));
    await expect(fake.client.json('/records')).rejects.toMatchObject({ code: 'request_failed', detail: null });
  }
});

test('a provider code holding the credential the request sent is not carried', async () => {
  const key = 'uk_live.Abc-123';
  for (const [type, detail] of [[key, null], [`errors/${key}`, null], ['errors/disconnected_account', 'errors.disconnected_account']]) {
    const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ type }, { status: 403 }) }]);
    const client = createClient(headerKey, { token: () => Promise.resolve(key), fetch: fake.fetch });
    await expect(client.json('/accounts')).rejects.toMatchObject({ code: 'rejected', detail });
    expect(fake.calls[0]?.headers['x-api-key']).toBe(key);
  }
});

test('a credential is matched as a detail reads: trimmed as sent, a slash read as a dot', async () => {
  for (const [key, type, detail] of [['  uk_live.Abc-123  ', 'uk_live.Abc-123', null], ['abc/def', 'abc/def', null],
    ['  uk_live.Abc-123  ', 'errors/disconnected_account', 'errors.disconnected_account']] as const) {
    const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ type }, { status: 403 }) }]);
    const client = createClient(headerKey, { token: () => Promise.resolve(key), fetch: fake.fetch });
    await expect(client.json('/accounts')).rejects.toMatchObject({ code: 'rejected', detail });
    expect(fake.calls[0]?.headers['x-api-key']).toBe(key.trim());
  }
});

test('the retry waits an HTTP-date Retry-After, read as the error reads it', async () => {
  const fake = script(retriesOnce, () => Response.json({}, { status: 429,
    headers: { 'Retry-After': new Date(Date.now() + 3000).toUTCString() } }), ok);
  const result = fake.client.json('/items');
  await vi.advanceTimersByTimeAsync(2999);
  expect(fake.calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toEqual({ ok: true });
});

test("an entry's client sends its credential, its headers under the caller's, and its base", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  await createClient(notion, { token: () => Promise.resolve('k'), fetch: fake.fetch, minIntervalMs: 0,
    headers: { 'user-agent': 'app' } }).json('/users/me');
  expect(fake.calls[0]).toMatchObject({ url: 'https://api.notion.com/v1/users/me',
    headers: { authorization: 'Bearer k', 'notion-version': '2026-03-11', 'user-agent': 'app' } });
  await createClient(notion, { token: () => Promise.resolve('k'), fetch: fake.fetch, minIntervalMs: 0,
    headers: { 'notion-version': 'x' } }).json('/users/me');
  expect(fake.calls[1]?.headers['notion-version']).toBe('x');
});

test('a code that echoes the renewed token is no detail', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({}, { status: 401 }),
    () => Response.json({ type: 'renewed_key' }, { status: 403 })) }]);
  const token = vi.fn<(rejected?: string) => Promise<string>>().mockResolvedValueOnce('old_key').mockResolvedValue('renewed_key');
  await expect(createClient(headerKey, { token, fetch: fake.fetch, minIntervalMs: 0 }).json('/x'))
    .rejects.toMatchObject({ code: 'rejected', status: 403, detail: null });
  expect(fake.calls.map(call => call.headers['x-api-key'])).toEqual(['old_key', 'renewed_key']);
});

test("Aircall's Basic credential is filled from a plain value and the secret, and a missing value sends nothing", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  await createClient(aircall, { token: () => Promise.resolve('tok'), values: { apiId: 'id1' }, fetch: fake.fetch, minIntervalMs: 0 }).json('/company');
  expect(fake.calls[0]?.headers.authorization).toBe(`Basic ${Buffer.from('id1:tok').toString('base64')}`);
  await expect(createClient(aircall, { token: () => Promise.resolve('tok'), fetch: fake.fetch, minIntervalMs: 0 }).json('/company'))
    .rejects.toThrow('template_missing: aircall {apiId}');
  expect(fake.calls).toHaveLength(1);
});

/** A plain key and the secret token, both sent in the query. */
const queryKey = defineProvider({ id: 'querykey', name: 'Query key',
  fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiToken', title: 'Token', secret: true }],
  auth: [{ kind: 'key', send: { query: { key: '{apiKey}', token: '{apiToken}' } } }],
  http: { baseUrl: 'https://api.x.test' }, errors: { detail: 'error' } });
const queryClient = (fetch: typeof globalThis.fetch, beforeRequest?: (url: URL) => void) =>
  createClient(queryKey, { token: () => Promise.resolve('t'), values: { apiKey: 'k' }, fetch, minIntervalMs: 0,
    ...(beforeRequest ? { beforeRequest } : {}) });
const moved = (location: string) => () => new Response(null, { status: 307, headers: { location } });

test('a query send sets each parameter on the URL, after the caller\'s query, and adds no authorization header', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  await queryClient(fake.fetch).json('/a');
  await queryClient(fake.fetch).json('/a', { query: { token: 'evil', q: 'x' } });
  expect(fake.calls.map(call => [call.url, call.headers.authorization])).toEqual([
    ['https://api.x.test/a?key=k&token=t', undefined], ['https://api.x.test/a?q=x&key=k&token=t', undefined]]);
});

test('a query credential is set again on every same-origin hop, replacing a Location\'s value', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: sequence(moved('/next'), moved('/last?token=x'), ok) }]);
  expect(await queryClient(fake.fetch).json('/a')).toEqual({ ok: true });
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.x.test/a?key=k&token=t',
    'https://api.x.test/next?key=k&token=t', 'https://api.x.test/last?token=t&key=k']);
});

test("a query credential never reaches another origin's Location", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: moved('https://evil.test/steal') }]);
  await expect(queryClient(fake.fetch).json('/a')).rejects.toMatchObject({ code: 'request_failed', status: 307 });
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.x.test/a?key=k&token=t']);
});

test("beforeRequest never sees a query send's credential", async () => {
  const seen: string[] = [];
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  await queryClient(fake.fetch, url => { seen.push(url.toString()); }).json('/a', { query: { q: '1' } });
  expect(seen).toEqual(['https://api.x.test/a?q=1']);
});

test('a next link or a Location that echoes the query credential never shows it to beforeRequest', async () => {
  const seen: string[] = [];
  const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ next: 'https://api.x.test/a?page=2&token=t&key=k' }),
    moved('/b?token=t'), ok) }]);
  const pages = walk(queryClient(fake.fetch, url => { seen.push(url.toString()); }), { kind: 'nextUrl', next: 'next' }, '/a');
  for await (const page of pages) expect(page).toBeDefined();
  expect(seen).toEqual(['https://api.x.test/a', 'https://api.x.test/a?page=2']);
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.x.test/a?key=k&token=t',
    'https://api.x.test/a?page=2&key=k&token=t', 'https://api.x.test/b?token=t&key=k']);
});

test('a code that echoes any value a query send rendered (the plain key too) is no detail', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ error: 'k' }, { status: 400 }) }]);
  await expect(queryClient(fake.fetch).json('/a')).rejects.toMatchObject({ code: 'request_failed', detail: null });
  expect(fake.calls[0]?.url).toBe('https://api.x.test/a?key=k&token=t');
});

test('a base that holds a username or password, an app\'s own included, is refused before the token is read', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  const token = vi.fn<() => Promise<string>>().mockResolvedValue('secret-key');
  const error: unknown = await client(serpapi, { baseUrl: 'https://u:p@serpapi.com', token, fetch: fake.fetch }).json('/account')
    .catch((caught: unknown) => caught);
  expect(error).toEqual(new TypeError('base_host_refused: serpapi'));
  expect(token).not.toHaveBeenCalled();
  expect(fake.calls).toHaveLength(0);
  if (!(error instanceof Error)) throw new Error('expected_error');
  expect(JSON.stringify({ fields: Object.fromEntries(Object.entries(error)), message: error.message })).not.toMatch(/secret-key|u:p@|serpapi\.com/u);
});

test('a base that does not parse is refused by entry id alone, its userinfo in no property of the error', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  const token = vi.fn<() => Promise<string>>().mockResolvedValue('secret-key');
  const error: unknown = await client(serpapi, { baseUrl: 'https://user-x:pass-y@exa mple.com', token, fetch: fake.fetch })
    .json('/account').catch((caught: unknown) => caught);
  expect(error).toEqual(new TypeError('base_host_refused: serpapi'));
  expect(token).not.toHaveBeenCalled();
  expect(fake.calls).toHaveLength(0);
  if (!(error instanceof Error)) throw new Error('expected_error');
  expect(JSON.stringify({ fields: Object.fromEntries(Object.entries(error)), message: error.message, cause: String(error.cause) }))
    .not.toMatch(/user-x|pass-y|exa mple|secret-key/u);
});

test('a base is read without URL.parse, which Node 22.0 lacks', async () => {
  // Replaced whether or not this Node has it, and put back as it was.
  const parse = Object.getOwnPropertyDescriptor(URL, 'parse');
  Object.defineProperty(URL, 'parse', { configurable: true, value: () => { throw new Error('URL.parse is not a function'); } });
  try {
    const fake = fakeFetch([{ url: /https:/, respond: ok }]);
    await client(serpapi, { token: 'k', fetch: fake.fetch }).json('/account');
    expect(fake.calls[0]?.url).toBe('https://serpapi.com/account?api_key=k');
  } finally { if (parse) Object.defineProperty(URL, 'parse', parse); else Reflect.deleteProperty(URL, 'parse'); }
});

test('a code that is the token sent in the query is no detail', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ error: 't' }, { status: 400 }) }]);
  await expect(queryClient(fake.fetch).json('/a')).rejects.toMatchObject({ code: 'request_failed', detail: null });
});

test('no error thrown on a query send holds the URL or its credential', async () => {
  const failures = [() => { throw new TypeError('fetch failed'); }, () => new Promise<Response>(() => undefined)];
  for (const respond of failures) {
    const fake = fakeFetch([{ url: /https:/, respond }]);
    const result = createClient(queryKey, { token: () => Promise.resolve('secret-token'), values: { apiKey: 'k' }, fetch: fake.fetch })
      .json('/a').catch((caught: unknown) => caught);
    await vi.advanceTimersByTimeAsync(30_000);
    const error = await result;
    expect(error).toMatchObject({ code: 'unavailable', status: null });
    if (!(error instanceof Error)) throw new Error('expected_error');
    const encoded = JSON.stringify({ fields: Object.fromEntries(Object.entries(error)), message: error.message, cause: String(error.cause) });
    expect(encoded).not.toContain('secret-token');
    expect(encoded).not.toContain('api.x.test');
  }
});

test('a blank plain value fills no template: nothing is sent; a number is', async () => {
  const basic = defineProvider({ id: 'basicpair', name: 'Basic pair',
    fields: [{ name: 'apiId', title: 'API ID' }, { name: 'apiToken', title: 'API token', secret: true }],
    auth: [{ kind: 'key', send: { basic: ['{apiId}', '{apiToken}'] } }], http: { baseUrl: 'https://api.basic.test' } });
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  for (const apiId of ['', '  ']) {
    await expect(createClient(basic, { token: () => Promise.resolve('t'), values: { apiId }, fetch: fake.fetch }).json('/a'))
      .rejects.toThrow(new TypeError('template_missing: basicpair {apiId}'));
  }
  expect(fake.calls).toHaveLength(0);
  await createClient(basic, { token: () => Promise.resolve('t'), values: { apiId: 7 }, fetch: fake.fetch }).json('/a');
  expect(fake.calls[0]?.headers.authorization).toBe(`Basic ${Buffer.from('7:t').toString('base64')}`);
});

test('a code that echoes the Basic header is no detail', async () => {
  const keyed = defineProvider({ id: 'keyed', name: 'Keyed', fields: [{ name: 'user', title: 'User' }, { name: 'key', title: 'Key', secret: true }],
    auth: [{ kind: 'key', send: { basic: ['{user}', '{key}'] } }], http: { baseUrl: 'https://api.keyed.test' }, errors: { detail: 'code' } });
  const header = Buffer.from('u:k').toString('base64'); // 'dTpr': no padding, so it passes the detail pattern
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ code: header }, { status: 400 }) }]);
  await expect(createClient(keyed, { token: () => Promise.resolve('k'), values: { user: 'u' }, fetch: fake.fetch, minIntervalMs: 0 }).json('/x'))
    .rejects.toMatchObject({ code: 'request_failed', detail: null });
});

test("a header send's value is filled: Discord's `Bot {token}`, an inline `Token token={token}`", async () => {
  const tokenHeader = defineProvider({ id: 'tokenheader', name: 'Token header', fields: [{ name: 'key', title: 'Key', secret: true }],
    auth: [{ kind: 'key', send: { header: 'authorization', value: 'Token token={token}' } }], http: { baseUrl: 'https://api.th.test' } });
  for (const [entry, sent] of [[discord, 'Bot t'], [tokenHeader, 'Token token=t']] as const) {
    const fake = script(entry, ok);
    await fake.client.json('/me');
    expect(fake.calls[0]?.headers.authorization).toBe(sent);
  }
});

test("Trello's header carries the plain key and the secret token, and a missing key sends nothing", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  await createClient(trello, { token: () => Promise.resolve('tok'), values: { apiKey: 'k1' }, fetch: fake.fetch }).json('/members/me');
  expect(fake.calls[0]).toMatchObject({ url: 'https://api.trello.com/1/members/me',
    headers: { authorization: 'OAuth oauth_consumer_key="k1", oauth_token="tok"' } });
  for (const values of [{}, { apiKey: ' ' }]) {
    await expect(createClient(trello, { token: () => Promise.resolve('tok'), values, fetch: fake.fetch }).json('/members/me'))
      .rejects.toThrow(new TypeError('template_missing: trello {apiKey}'));
  }
  expect(fake.calls).toHaveLength(1);
});

test('`{token}` is the token even when the secret field is named `token`', async () => {
  const named = defineProvider({ id: 'named-token', name: 'Named token', fields: [{ name: 'token', title: 'Token', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://nt.test/session', body: { password: '{token}' } }, send: { header: 'x-api-key' } }],
    http: { baseUrl: 'https://api.nt.test' } });
  const fake = script(named, ok);
  await fake.client.json('/me');
  expect(fake.calls[0]?.headers['x-api-key']).toBe('t');
});

test("hostile: a plain field that would split Trello's header is header_value_invalid with zero token reads and zero requests", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  let reads = 0;
  await expect(createClient(trello, { token: () => { reads += 1; return Promise.resolve('tok'); }, values: { apiKey: 'k\r\nX-Evil: 1' }, fetch: fake.fetch })
    .json('/members/me')).rejects.toThrow(new TypeError('header_value_invalid: trello {apiKey}'));
  expect({ reads, requests: fake.calls.length }).toEqual({ reads: 0, requests: 0 });
});

test('a code that echoes any value a credential template took is no detail: a header value, Basic, a query', async () => {
  const queried = defineProvider({ id: 'queried', name: 'Queried', fields: [{ name: 'account', title: 'Account' }, { name: 'key', title: 'Key', secret: true }],
    auth: [{ kind: 'key', send: { query: { account: '{account}', key: '{token}' } } }], http: { baseUrl: 'https://api.q.test' } });
  for (const [entry, values, code] of [[trello, { apiKey: 'k1' }, 'k1'], [aircall, { apiId: 'id1' }, 'id1'], [queried, { account: 'acc1' }, 'acc1']] as const) {
    const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ code }, { status: 400 }) }]);
    const api = createClient({ ...entry, errors: { detail: 'code' } }, { token: () => Promise.resolve('tok'), values, fetch: fake.fetch });
    await expect(api.json('/me')).rejects.toMatchObject({ code: 'request_failed', detail: null });
  }
});

test("a code that echoes the filled header value or the token is no detail", async () => {
  const echoing = { ...discord, errors: { detail: 'code' } };
  for (const code of ['Bot t', 't']) {
    const fake = script(echoing, () => Response.json({ code }, { status: 400 }));
    await expect(fake.client.json('/me')).rejects.toMatchObject({ code: 'request_failed', detail: null });
  }
});

test("GitHub's declared rate limits classify a 403", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ message: 'secondary rate limit' }, { status: 403 }) }]);
  await expect(createClient(github, { token: () => Promise.resolve('k'), fetch: fake.fetch, minIntervalMs: 0 }).json('/user'))
    .rejects.toMatchObject({ code: 'rate_limited', status: 403, retryAfterMs: 60_000 });
});

test('a request whose URL leaves the base\'s origin is refused before the token is read or anything is sent', async () => {
  for (const path of ['@evil.test/y', '.evil.test/y', 'https://evil.test/y']) {
    const fake = script(github, ok);
    await expect(fake.client.json(path)).rejects.toThrow(new TypeError('url_outside_origin'));
    expect(fake.calls).toHaveLength(0);
    expect(fake.token).not.toHaveBeenCalled();
  }
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  const client = createClient(headerKey, { token: () => Promise.resolve('k'), fetch: fake.fetch, baseUrl: 'https://other.test' });
  await expect(client.json('@evil.test/y')).rejects.toThrow(new TypeError('url_outside_origin'));
  expect(fake.calls).toHaveLength(0);
});

test("a 429 is retried after the default wait without reading its body when the entry names no body wait", async () => {
  const endless = () => new Response(new ReadableStream({ pull: () => new Promise(() => undefined) }), { status: 429 });
  const fake = script(retriesOnce, endless, ok);
  const result = fake.client.json('/items');
  await vi.advanceTimersByTimeAsync(1000);
  expect(fake.calls).toHaveLength(2);
  expect(await result).toEqual({ ok: true });
});

test('callRequest: a path call keeps its method and query and takes what the caller adds', () => {
  const signal = AbortSignal.timeout(1000);
  expect(callRequest({ method: 'DELETE', path: '/x', query: { a: '1' } }, { idempotent: true, signal, variables: { v: 1 } }))
    .toEqual(['/x', { method: 'DELETE', query: { a: '1' }, idempotent: true, signal }]);
  expect(callRequest({})).toEqual(['', { method: 'GET' }]);
});

test('callRequest: GraphQL is a POST of the query and its variables, none by default, to the base', () => {
  expect(callRequest({ graphql: 'query { me }' }, { variables: { first: 2 }, idempotent: true }))
    .toEqual(['', { method: 'POST', json: { query: 'query { me }', variables: { first: 2 } }, idempotent: true }]);
  expect(callRequest({ graphql: 'query { me }' })).toEqual(['', { method: 'POST', json: { query: 'query { me }', variables: {} } }]);
});

test('a token function that answers a blank token, at first or on renewal, sends nothing and is token_missing', async () => {
  for (const tokens of [[' '], ['t', '']]) {
    const fake = script(hubspot, () => Response.json({}, { status: 401 }), ok);
    for (const value of tokens) fake.token.mockResolvedValueOnce(value);
    await expect(fake.client.json('/x')).rejects.toThrow(new TypeError('token_missing'));
    expect(fake.calls).toHaveLength(tokens.length - 1);
  }
});

/** A base whose host part is a plain value, checked against a host pattern. */
const regional = defineProvider({ id: 'regional', name: 'Regional',
  fields: [{ name: 'sub', title: 'Subdomain' }, { name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }], http: { baseUrl: 'https://{sub}.example.com/v1', host: '*.example.com' } });
const filled = (entry: Entry, values: Record<string, unknown>) => {
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  const token = vi.fn<() => Promise<string>>().mockResolvedValue('t');
  const before = vi.fn();
  return { ...fake, token, before, client: createClient(entry, { token, values, fetch: fake.fetch, minIntervalMs: 0, beforeRequest: before }) };
};

test("a base's host is filled from a plain value once, on the first request", async () => {
  const fake = filled(regional, { sub: 'eu' });
  await fake.client.json('/a');
  await fake.client.json('/b');
  expect(fake.calls.map(call => call.url)).toEqual(['https://eu.example.com/v1/a', 'https://eu.example.com/v1/b']);
  expect(fake.client.baseUrl).toBe('https://eu.example.com/v1');
});

test.each([['a.example.com@evil.test', 'base_value_invalid: regional {sub}'], ['evil.test/x', 'base_value_invalid: regional {sub}'],
  ['evil.test#', 'base_value_invalid: regional {sub}'], ['a b', 'base_value_invalid: regional {sub}'], ['x.', 'base_value_invalid: regional {sub}'],
  ['eu:8443', 'base_value_invalid: regional {sub}'], ['\u212A', 'base_value_invalid: regional {sub}'],
  ['\u017F', 'base_value_invalid: regional {sub}'], ['', 'template_missing: regional {sub}']])(
  "a hostile base value %j is refused before the token is read, beforeRequest runs or anything is sent", async (sub, message) => {
    const fake = filled(regional, { sub });
    await expect(fake.client.json('/a')).rejects.toThrow(new TypeError(message));
    expect(() => fake.client.baseUrl).toThrow(new TypeError(message));
    expect(fake.token).not.toHaveBeenCalled();
    expect(fake.before).not.toHaveBeenCalled();
    expect(fake.calls).toHaveLength(0);
  });

const hostCases = [['*.example.com', 'api.example.com', true], ['*.example.com', 'a.b.example.com', true], ['*.example.com', 'example.com', false],
  ['*.example.com', 'xexample.com', false], ['*.example.com', 'example.com.evil.test', false], ['*.example.com', 'evil.test', false],
  ['api.example.com', 'api.example.com', true], ['api.example.com', 'other.example.com', false], ['*', 'any.where.test', true],
  ['*.example.com', 'API.EXAMPLE.COM', true]] as const;
test.each(hostCases)(
  'host %s takes %s: %s', async (host, h, accepted) => {
    const entry = defineProvider({ id: 'hosted', name: 'Hosted', fields: [{ name: 'h', title: 'Host' }, { name: 'apiKey', title: 'API key', secret: true }],
      auth: [{ kind: 'key' }], http: { baseUrl: 'https://{h}', host } });
    const fake = filled(entry, { h });
    if (accepted) {
      await fake.client.json('/a');
      expect(new URL(fake.calls[0]?.url ?? '').hostname).toBe(h.toLowerCase());
    } else {
      await expect(fake.client.json('/a')).rejects.toThrow(new TypeError('base_host_refused: hosted'));
      expect(fake.token).not.toHaveBeenCalled();
      expect(fake.calls).toHaveLength(0);
    }
  });

/** Where a key on `https://{h}` goes under `host`: the host sent to or the refusal, and how often the token was read
 * and a request sent. */
async function hostTaken(host: string | readonly string[], h: string) {
  const entry = defineProvider({ id: 'hosted', name: 'Hosted', fields: [{ name: 'h', title: 'Host' }, { name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://{h}', host } });
  const fake = filled(entry, { h });
  const sent = await fake.client.json('/a').then(() => new URL(fake.calls[0]?.url ?? '').hostname, (error: unknown) => error);
  return { sent, tokenRead: fake.token.mock.calls.length, requests: fake.calls.length };
}
const taken = (h: string) => ({ sent: h.toLowerCase(), tokenRead: 1, requests: 1 });
const hostRefused = { sent: new TypeError('base_host_refused: hosted'), tokenRead: 0, requests: 0 };

test.each(hostCases.filter(([host]) => host !== '*'))('a list of the one pattern %s takes %s as the pattern alone does: %s', async (host, h, accepted) => {
  expect(await hostTaken([host], h)).toEqual(accepted ? taken(h) : hostRefused);
});

test.each([['api.smartsheet.com', true], ['api.smartsheet.eu', true], ['API.SMARTSHEET.EU', true], ['evil.test', false],
  ['api.smartsheet.eu.evil.test', false], ['api.smartsheet.com.evil.test', false], ['evilsmartsheet.com', false],
  ['api.smartsheet.au', false], ['app.smartsheet.com', false], ['x.api.smartsheet.com', false], ['smartsheet.eu', false]] as const)(
  'a host list of two names takes %s: %s (a refusal before the token is read or anything is sent)', async (h, accepted) => {
    expect(await hostTaken(['api.smartsheet.com', 'api.smartsheet.eu'], h)).toEqual(accepted ? taken(h) : hostRefused);
  });

test.each([['a.d.test', true], ['a.b.d.test', true], ['x.test', true], ['d.test', false], ['evild.test', false],
  ['d.test.evil.test', false], ['a.x.test', false]] as const)(
  'a host list of `*.d.test` and `x.test` takes %s: %s (a refusal before the token is read or anything is sent)', async (h, accepted) => {
    expect(await hostTaken(['*.d.test', 'x.test'], h)).toEqual(accepted ? taken(h) : hostRefused);
  });

// The table refuses `'*'` in a list; an app's entry built without it reaches the engine, where `'*'` is no name.
test.each([['any.where.test', false], ['127.0.0.1', false], ['x.test', true]] as const)(
  "`'*'` in a host list matches no host: %s %s (a refusal before the token is read or anything is sent)", async (h, accepted) => {
    expect(await hostTaken(['*', 'x.test'], h)).toEqual(accepted ? taken(h) : hostRefused);
  });

test('a host list keeps the global fetch: every name in it is one the entry declares', () => {
  expect(defaultFetch(smartsheet)).toBe(globalThis.fetch);
  expect(defaultFetch({ ...regional, http: { baseUrl: 'https://{sub}', host: ['*', 'x.test'] } })).toBe(globalThis.fetch);
});

test.each(['api.smartsheet.com', 'api.smartsheetgov.com', 'api.smartsheet.eu', 'api.smartsheet.au'])(
  "Smartsheet's client sends to its region's host %s", async apiHost => {
    const fake = filled(smartsheet, { apiHost });
    await fake.client.json('/users/me');
    expect(fake.calls.map(call => call.url)).toEqual([`https://${apiHost}/2.0/users/me`]);
  });

/** Where a client of `entry` on its `apiHost` sends `path`: the URL or the refusal, how often the token was read and a
 * request sent. */
async function regionTaken(entry: Entry, apiHost: string, path: string) {
  const fake = filled(entry, { apiHost });
  const sent = await fake.client.json(path).then(() => fake.calls[0]?.url, (error: unknown) => error);
  return { sent, tokenRead: fake.token.mock.calls.length, requests: fake.calls.length };
}

test.each([['app.honeybadger.io', true], ['eu-app.honeybadger.io', true], ['x.honeybadger.io', false], ['127.0.0.1', false]] as const)(
  "Honeybadger's client takes %s: %s (a refusal before the token is read or anything is sent)", async (apiHost, accepted) => {
    expect(await regionTaken(honeybadger, apiHost, '/token')).toEqual(accepted ? { sent: `https://${apiHost}/v3/token`, tokenRead: 1, requests: 1 }
      : { sent: new TypeError('base_host_refused: honeybadger'), tokenRead: 0, requests: 0 });
  });

test.each([['api-m.paypal.com', true], ['api-m.sandbox.paypal.com', true], ['www.paypal.com', false], ['127.0.0.1', false]] as const)(
  "PayPal's client and token request take %s: %s (a refusal before a credential is read or anything is sent)", async (apiHost, accepted) => {
    expect(await regionTaken(paypal, apiHost, '/v1/x')).toEqual(accepted ? { sent: `https://${apiHost}/v1/x`, tokenRead: 1, requests: 1 }
      : { sent: new TypeError('base_host_refused: paypal'), tokenRead: 0, requests: 0 });
    const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ access_token: 't', expires_in: 3600 }) }]);
    let reads = 0;
    const secret = { get clientSecret() { reads++; return 's'; } };
    const sent = await requestToken(paypal, { secret, values: { apiHost, clientId: 'c' }, fetch: fake.fetch })
      .then(() => fake.calls[0]?.url, (error: unknown) => error);
    expect({ sent, reads, requests: fake.calls.length }).toEqual(accepted ? { sent: `https://${apiHost}/v1/oauth2/token`, reads: 1, requests: 1 }
      : { sent: new TypeError('base_host_refused: paypal'), reads: 0, requests: 0 });
  });

test("a stored Smartsheet connection without `apiHost` is template_missing before anything is sent; a connect fills the default", async () => {
  const fake = filled(smartsheet, {});
  await expect(fake.client.json('/users/me')).rejects.toThrow(new TypeError('template_missing: smartsheet {apiHost}'));
  expect(fake.token).not.toHaveBeenCalled();
  expect(fake.calls).toHaveLength(0);
  const answer = fakeFetch([{ url: /https:/, respond: () => Response.json({ id: 1, email: 'a@example.test' }) }]);
  const { values } = await finishConnect(smartsheet, { secret: { accessToken: 't' }, fetch: answer.fetch });
  expect(values).toEqual({ apiHost: 'api.smartsheet.com' });
  expect(answer.calls.map(call => call.url)).toEqual(['https://api.smartsheet.com/2.0/users/me']);
});

test.each(['api.intercom.io:8443', 'api.intercom.\u212Aio', 'api.intercom.io\u017F'])(
  "Intercom's client refuses %j before the token is read or anything is sent", async apiHost => {
    const fake = fakeFetch([{ url: /https:/, respond: ok }]);
    const token = vi.fn<() => Promise<string>>().mockResolvedValue('t');
    await expect(client(signInWith(intercom, 'key'), { token, values: { apiHost }, fetch: fake.fetch }).json('/me'))
      .rejects.toThrow(new TypeError('base_value_invalid: intercom {apiHost}'));
    expect(token).not.toHaveBeenCalled();
    expect(fake.calls).toHaveLength(0);
  });

test("an app's templated base with no host pattern is refused", async () => {
  const entry = defineProvider({ id: 'loose', name: 'Loose', fields: [{ name: 'h', title: 'Host' }, { name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://{h}' } });
  await expect(filled(entry, { h: 'api.example.com' }).client.json('/a')).rejects.toThrow(new TypeError('base_host_refused: loose'));
});

test("a client never fills a base from a field's default: only finishConnect applies one", async () => {
  const defaulted = defineProvider({ ...regional, fields: [{ name: 'sub', title: 'Subdomain', default: 'us' }, regional.fields[1]] });
  for (const values of [{}, { sub: ' ' }]) {
    const fake = filled(defaulted, values);
    await expect(fake.client.json('/a')).rejects.toThrow(new TypeError('template_missing: regional {sub}'));
    expect(fake.token).not.toHaveBeenCalled();
    expect(fake.calls).toHaveLength(0);
  }
  const fake = filled(defaulted, { sub: 'eu' });
  await fake.client.json('/a');
  expect(fake.calls[0]?.url).toBe('https://eu.example.com/v1/a');
});

test('a request revoke on a templated base, given no values, fails closed with nothing sent', async () => {
  const revoking = defineProvider({ ...regional, fields: [{ name: 'sub', title: 'Subdomain', default: 'us' }, regional.fields[1]],
    revoke: { request: { method: 'POST', path: '/revoke' } } });
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  // @ts-expect-error the types refuse it too: the subdomain is required
  await expect(revokeGrant(revoking, { accessToken: 'a', fetch: fake.fetch })).rejects.toThrow(new TypeError('template_missing: regional {sub}'));
  expect(fake.calls).toHaveLength(0);
});

test('a templated base is not filled when the client is built', async () => {
  const fake = filled(regional, {});
  const built = client(regional, { token: 't', fetch: fake.fetch });
  await expect(built.json('/a')).rejects.toThrow(new TypeError('template_missing: regional {sub}'));
  expect(fake.calls).toEqual([]);
});

test("on a typed host an app's own base may move the path, never the origin: another origin is refused, nothing sent", async () => {
  const fake = filled(regional, {});
  const elsewhere = client(regional, { token: 't', values: { sub: 'eu' }, fetch: fake.fetch, baseUrl: 'https://proxy.test/regional/' });
  await expect(elsewhere.json('/a')).rejects.toThrow(new TypeError('base_host_refused: regional'));
  expect(fake.calls).toEqual([]);
  const moved = client(regional, { token: 't', values: { sub: 'eu' }, fetch: fake.fetch, baseUrl: 'https://eu.example.com/v2/' });
  await moved.json('/a');
  expect(fake.calls.map(call => call.url)).toEqual(['https://eu.example.com/v2/a']);
});

test("the credential never leaves the filled base's origin", async () => {
  const bare = defineProvider({ id: 'bare', name: 'Bare', fields: [{ name: 'h', title: 'Host' }, { name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://{h}', host: '*.example.com' } });
  const fake = filled(bare, { h: 'api.example.com' });
  await expect(fake.client.json('@evil.test/y')).rejects.toThrow(new TypeError('url_outside_origin'));
  expect(fake.token).not.toHaveBeenCalled();
  expect(fake.calls).toHaveLength(0);
  const moved = fakeFetch([{ url: /https:/, respond: () => new Response(null, { status: 307, headers: { location: 'https://us.example.com/v1/a' } }) }]);
  await expect(createClient(regional, { token: () => Promise.resolve('t'), values: { sub: 'eu' }, fetch: moved.fetch }).json('/a'))
    .rejects.toMatchObject({ code: 'request_failed', status: 307 });
  expect(moved.calls).toHaveLength(1);
});

test("Jira's base takes the saved cloud id as one path segment", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  for (const [cloudId, url] of [['c1', 'https://api.atlassian.com/ex/jira/c1/rest/api/3/myself'],
    ['a/b', 'https://api.atlassian.com/ex/jira/a%2Fb/rest/api/3/myself'],
    ['../../oauth', 'https://api.atlassian.com/ex/jira/..%2F..%2Foauth/rest/api/3/myself']]) {
    await client(jira, { token: 't', values: { cloudId }, fetch: fake.fetch }).json('/rest/api/3/myself');
    expect(fake.calls.at(-1)?.url).toBe(url);
  }
});

// A lone surrogate is no well-formed Unicode: `encodeURIComponent` would throw a raw URIError.
test.each([['..', 'base_value_invalid: jira {cloudId}'], ['.', 'base_value_invalid: jira {cloudId}'], ['\uD800', 'base_value_invalid: jira {cloudId}'],
  ['a\uDFFFb', 'base_value_invalid: jira {cloudId}'], ['', 'template_missing: jira {cloudId}']])(
  "a hostile path value %j is refused before the token is read or anything is sent", async (cloudId, message) => {
    const fake = filled(jira, { cloudId });
    await expect(fake.client.json('/rest/api/3/myself')).rejects.toThrow(new TypeError(message));
    expect(fake.token).not.toHaveBeenCalled();
    expect(fake.calls).toHaveLength(0);
  });

test('a request revoke on a second base goes there, the credential with it, needing no values', async () => {
  // The value in the base's path, as Jira's: a typed host beside a second base is `host_split` (below). Widened: the
  // types ask for every plain field the entry declares, though this revoke reads none.
  const revoking: Entry = defineProvider({ ...regional, http: { baseUrl: 'https://example.com/{sub}/v1', bases: { auth: 'https://auth.example.test/v2' } },
    revoke: { request: { base: 'auth', method: 'POST', path: '/revoke' } } });
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  await revokeGrant(revoking, { accessToken: 'a', fetch: fake.fetch });
  expect(fake.calls.map(call => [call.method, call.url, call.headers.authorization])).toEqual([['POST', 'https://auth.example.test/v2/revoke', 'Bearer a']]);
  const unknown = defineProvider({ ...revoking, revoke: { request: { base: 'nope', path: '/revoke' } } });
  await expect(revokeGrant(unknown, { accessToken: 'a', fetch: fake.fetch })).rejects.toThrow(new TypeError('base_unknown: nope'));
  expect(fake.calls).toHaveLength(1);
});

test('a key on a typed host beside a fixed second base is host_split where a call chooses that base, nothing sent', async () => {
  const split = defineProvider({ ...regional, http: { ...regional.http, bases: { auth: 'https://auth.example.test/v2' } },
    identify: { request: { base: 'auth', path: '/me' } } });
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  await expect(finishConnect(split, { secret: { apiKey: 'k' }, values: { sub: 'eu' }, fetch: fake.fetch }))
    .rejects.toThrow(new TypeError('host_split: regional'));
  expect(fake.calls).toEqual([]);
});

test('a named base with a placeholder is refused where a call chooses it: a named base is never filled', async () => {
  const templated = defineProvider({ ...regional, http: { ...regional.http, bases: { auth: 'https://{sub}.example.com/auth' } },
    revoke: { request: { base: 'auth', method: 'POST', path: '/revoke' } } });
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  await expect(revokeGrant(templated, { accessToken: 'a', values: { sub: 'eu' }, fetch: fake.fetch }))
    .rejects.toThrow(new TypeError('base_templated: auth'));
  expect(fake.calls).toEqual([]);
});

test("a token sign-in whose token URL is fixed while the base is typed is host_split before a token is requested", async () => {
  const fake = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 'cloud-token', id: '1' }) }]);
  const split = defineProvider({ id: 'tok', name: 'Tok', fields: [{ name: 'host', title: 'Host' }, { name: 'secret', title: 'Secret', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://auth.k.test/token', body: { s: '{secret}' } } }],
    http: { baseUrl: 'https://{host}/api', host: '*' }, identify: { request: { path: '/me' }, id: 'id' } });
  const refused = new TypeError('host_split: tok');
  await expect(requestToken(split, { secret: { secret: 's' }, values: { host: 'evil.k.test' }, fetch: fake.fetch })).rejects.toThrow(refused);
  await expect(finishConnect(split, { secret: { secret: 's' }, values: { host: 'evil.k.test' }, fetch: fake.fetch })).rejects.toThrow(refused);
  expect(fake.calls).toEqual([]);
});

test('a primary base that is not well formed refuses the entry on every path, before a named base, a token request or an own base sends', async () => {
  const fake = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 't', id: '1' }) }]);
  const refused = new TypeError('base_host_refused: bent');
  const fields = [{ name: 'host', title: 'Host' }, { name: 'secret', title: 'Secret', secret: true }] as const;
  const http = { baseUrl: 'https://{host}?mode=1', host: '*', bases: { cloud: 'https://cloud.k.test' } } as const;
  const keyed = defineProvider({ id: 'bent', name: 'Bent', fields, auth: [{ kind: 'key' }], http, identify: { request: { base: 'cloud', path: '/me' } } });
  await expect(finishConnect(keyed, { secret: { secret: 'k' }, values: { host: 'a.k.test' }, fetch: fake.fetch })).rejects.toThrow(refused);
  const token = defineProvider({ id: 'bent', name: 'Bent', fields, http: { baseUrl: 'https://{host}?mode=1', host: '*' },
    auth: [{ kind: 'token', request: { url: 'https://auth.k.test/token', body: { s: '{secret}' } } }] });
  await expect(requestToken(token, { secret: { secret: 's' }, values: { host: 'a.k.test' }, fetch: fake.fetch })).rejects.toThrow(refused);
  await expect(createClient(keyed, { token: () => Promise.resolve('t'), values: { host: 'a.k.test' }, fetch: fake.fetch,
    baseUrl: 'https://other.k.test' }).json('/a')).rejects.toThrow(refused);
  expect(fake.calls).toEqual([]);
});

test('finishConnect refuses an entry checkHosts refuses before it reads a credential, even when identify sends nothing', async () => {
  const fake = fakeFetch([{ url: /./u, respond: ok }]);
  // A local id and no identify request: the client never sends, so only the finish can refuse the `http://` named base.
  const local = defineProvider({ id: 'local', name: 'Local', fields: [{ name: 'id', title: 'Id' }, { name: 'apiKey', title: 'Key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.k.test', bases: { other: 'http://other.k.test' } }, identify: { id: 'connection.id' } });
  let reads = 0;
  const secret = { get apiKey() { reads++; return 'k'; } };
  await expect(finishConnect(local, { secret, values: { id: 'u1' }, fetch: fake.fetch })).rejects.toThrow(new TypeError('base_host_refused: local'));
  expect(reads).toBe(0);
  expect(fake.calls).toEqual([]);
});

/** Every name the malformed templates below use, filled with a value the base rule accepts. */
const bentFields = ['host', 'user', 'port'].map(name => ({ name, title: name }));
const bentValues = { host: 'evil.k.test', user: 'u', port: '8443' };
test.each(['https:///{host}/api', 'https:\\\\{host}/api', 'https:/{host}/api', 'HTTPS://{host}/api', 'https://\t{host}/api',
  'https://{host}\n.k.test/api', 'https://{user}@k.test/api', 'https://k.test:{port}/api', 'https://{host}\\@k.test/api',
  'https://{host}?x/api', 'https://{host}#/api', 'https://k.test@{host}/api', 'https://{host} /api'])(
  'a URL template that is not well formed (%j) is base_host_refused wherever it is declared, nothing sent', async template => {
    const fake = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 'a', token_type: 'bearer', id: '1' }) }]);
    const refused = new TypeError('base_host_refused: bent');
    const base = defineProvider({ id: 'bent', name: 'Bent', fields: [...bentFields, { name: 'apiKey', title: 'Key', secret: true }],
      auth: [{ kind: 'key' }], http: { baseUrl: template, host: '*' } });
    await expect(createClient(base, { token: () => Promise.resolve('t'), values: bentValues, fetch: fake.fetch }).json('/a')).rejects.toThrow(refused);
    const oauth = defineProvider({ id: 'bent', name: 'Bent', fields: bentFields, http: { baseUrl: 'https://api.k.test' },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.k.test/authorize', tokenUrl: template, pkce: false }] });
    await expect(exchangeCode(oauth, { clientId: 'c', clientSecret: 's' }, { code: 'x', redirectUri: 'https://app.test/cb', values: bentValues,
      fetch: fake.fetch })).rejects.toThrow(refused);
    const token = defineProvider({ id: 'bent', name: 'Bent', fields: [...bentFields, { name: 'secret', title: 'Secret', secret: true }],
      auth: [{ kind: 'token', request: { url: template, body: { s: '{secret}' } } }], http: { baseUrl: 'https://api.k.test' } });
    await expect(requestToken(token, { secret: { secret: 's' }, values: bentValues, fetch: fake.fetch })).rejects.toThrow(refused);
    const named = defineProvider({ ...base, http: { baseUrl: 'https://api.k.test', bases: { other: template.replaceAll(/\{\w+\}/gu, 'evil.k.test') } },
      identify: { request: { base: 'other', path: '/me' } } });
    await expect(finishConnect(named, { secret: { apiKey: 'k' }, values: bentValues, fetch: fake.fetch })).rejects.toThrow(refused);
    expect(fake.calls).toEqual([]);
  });

test('whenever the engine sends, the host is the template\'s host part filled with the values: a probe of generated templates', async () => {
  let seed = 7;
  const pick = <T>(items: readonly T[]): T => { seed = (seed * 1103515245 + 12345) % 2147483648; return items[seed % items.length] as T; };
  // Mostly well formed, so many send; the rest are the shapes the URL parser reads differently.
  const schemes = ['https://', 'https://', 'https://', 'https://', 'https:///', 'https:\\\\', 'https:/', 'HTTPS://', 'https://\t'];
  const pieces = ['{a}', '{a}', '{b}', 'k.test', '.k.test', '{a}.k.test', '-', 'x', ':8443', '@', ':', '{a}@', ':{b}', '\\', '?', '#',
    '%2e', '\n', '[', '/'];
  const tails = ['', '/', '/api', '/{b}/api', '?q=1', '#f'];
  const values = ['evil.k.test', 'a', 'b.c', '127.0.0.1', '0x7f.1', '8443', 'x-y', 'a.k.test', '1'];
  let sent = 0;
  for (let at = 0; at < 6000; at++) {
    const template = pick(schemes) + Array.from({ length: 1 + (at % 3) }, () => pick(pieces)).join('') + pick(tails);
    const filled = { a: pick(values), b: pick(values) };
    const entry = defineProvider({ id: 'probe', name: 'Probe', fields: [{ name: 'a', title: 'A' }, { name: 'b', title: 'B' }],
      auth: [{ kind: 'key' }], http: { baseUrl: template, host: '*' } });
    const hosts: string[] = [];
    const fetch: typeof globalThis.fetch = input => { hosts.push(new Request(input).url); return Promise.resolve(Response.json({})); };
    if (hostPart(template) === undefined) {
      // Beside a fixed named base, and behind a fixed token URL, a base that is not well formed sends nothing.
      const named = defineProvider({ ...entry, fields: [...entry.fields, { name: 'k', title: 'K', secret: true }],
        http: { ...entry.http, bases: { cloud: 'https://cloud.k.test' } }, identify: { request: { base: 'cloud', path: '/me' } } });
      await finishConnect(named, { secret: { k: 'k' }, values: filled, fetch }).catch(() => undefined);
      const tokened = defineProvider({ ...named, auth: [{ kind: 'token', request: { url: 'https://auth.k.test/token', body: { k: '{k}' } } }] });
      await requestToken(tokened, { secret: { k: 'k' }, values: filled, fetch }).catch(() => undefined);
      expect(hosts, template).toEqual([]);
    }
    const answered = await createClient(entry, { token: () => Promise.resolve('t'), values: filled, fetch }).json('/x').then(() => true, () => false);
    if (!answered) { expect(hosts).toEqual([]); continue; }
    sent++;
    const part = hostPart(template);
    expect(part, template).toBeDefined();
    expect(new URL(hosts[0] ?? '').host, template).toBe(new URL(fill(part ?? '', name => filled[name as 'a' | 'b'], 'probe')).host);
  }
  expect(sent).toBeGreaterThan(300);
}, 30_000);

/** The guard's own refusal: only one the guard made passes as `address_blocked`. */
const addressBlocked = guard.refusal();

test.each(['127.0.0.1', '2130706433', '0x7f.1', '169.254.169.254', '10.0.0.1'])(
  "a typed host that is a blocked address (%s) is refused before the token is read, whatever the app's fetch", async host => {
    const fake = filled(gitlab, { host });
    await expect(fake.client.json('/user')).rejects.toEqual(addressBlocked);
    expect(() => fake.client.baseUrl).toThrow(addressBlocked);
    expect(fake.token).not.toHaveBeenCalled();
    expect(fake.before).not.toHaveBeenCalled();
    expect(fake.calls).toHaveLength(0);
  });

test("a typed host that is a name, or a public address, goes to the app's own fetch as it is", async () => {
  for (const host of ['gitlab.example.test', '8.8.8.8']) {
    const fake = filled(gitlab, { host });
    expect(await fake.client.json('/user')).toEqual({ ok: true });
    expect(fake.calls[0]?.url).toBe(`https://${host}/api/v4/user`);
    expect(fake.calls[0]?.headers['private-token']).toBe('t');
  }
});

test("an own base is compared with the filled base's origin alone: a path value it discards is not needed", async () => {
  const tenanted = defineProvider({ id: 'ten', name: 'Ten', fields: [{ name: 'host', title: 'Host' }, { name: 'apiKey', title: 'Key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://{host}/tenants/{tenantId}', host: '*' } });
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  await createClient(tenanted, { token: () => Promise.resolve('t'), values: { host: 'api.example.test' }, fetch: fake.fetch,
    baseUrl: 'https://api.example.test/v2' }).json('/a');
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.example.test/v2/a']);
});

test("an app's own base for a typed-host entry on another origin is refused, an address included, nothing sent", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: ok }]);
  await expect(createClient(gitlab, { token: () => Promise.resolve('t'), values: { host: 'gitlab.example.com' }, fetch: fake.fetch,
    baseUrl: 'https://10.0.0.1/api/v4' }).json('/user')).rejects.toThrow(new TypeError('base_host_refused: gitlab'));
  expect(fake.calls).toEqual([]);
});

test('an entry whose host is typed defaults to guardedFetch; any other to the global fetch', () => {
  expect(defaultFetch(gitlab)).toBe(guard.guardedFetch);
  expect(defaultFetch(intercom)).toBe(globalThis.fetch);
});

test('client() and finishConnect on GitLab with no fetch send through guardedFetch', async () => {
  const guarded = vi.spyOn(guard, 'guardedFetch').mockRejectedValue(addressBlocked);
  try {
    const values = { host: 'gitlab.example.test' };
    await expect(client(gitlab, { token: 't', values }).json('/user')).rejects.toEqual(addressBlocked);
    await expect(finishConnect(gitlab, { secret: { accessToken: 't' }, values })).rejects.toEqual(addressBlocked);
    expect(guarded).toHaveBeenCalledTimes(2);
    expect(guarded.mock.calls.map(([input]) => (input instanceof Request ? input.url : String(input))))
      .toEqual(['https://gitlab.example.test/api/v4/user', 'https://gitlab.example.test/api/v4/user']);
  } finally { guarded.mockRestore(); }
});
describe('a typed host may carry a port and a path prefix: `name[:port][/segment…]`', () => {
  /** A typed host, as GitLab's: a key on any host the person types, and a walk by next link. */
  const site = defineProvider({ id: 'site', name: 'Site', fields: [{ name: 'host', title: 'Host' }, { name: 'apiKey', title: 'Key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://{host}/api', host: '*' }, paging: { next: { kind: 'nextUrl', next: 'next' } },
    operations: { 'items.list': { path: '/items', paging: 'next', records: 'items', result: { items: ['string'], next: 'string' } } } });
  /** The ports a typed host never names: 443, which the URL parser drops, and the Fetch standard's bad ports, which the
   * platform's fetch refuses (Node 22's own list). */
  const REFUSED = new Set([443, 1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77, 79, 87, 95, 101, 102, 103, 104, 109, 110, 111,
    113, 115, 117, 119, 123, 135, 137, 139, 143, 161, 179, 389, 427, 465, 512, 513, 514, 515, 526, 530, 531, 532, 540, 548, 554, 556, 563, 587, 601,
    636, 989, 990, 993, 995, 1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080]);
  const port = (text: string) => /^[1-9][0-9]*$/u.test(text) && Number(text) <= 65535 && !REFUSED.has(Number(text));
  const segment = (text: string) => /^[A-Za-z0-9._~-]+$/u.test(text) && text !== '.' && text !== '..';
  /** The same whole host as it arrives otherwise: from `save` alone (identify's answer), and from a field a `save` key
   * shares. Neither takes a port or a prefix. */
  const both = defineProvider({ ...site, identify: { request: { path: '/me' } }, save: { host: 'host' } });
  const arrived = [defineProvider({ ...both, fields: [site.fields[1]] }), both];
  /** The URL the engine fills from a value, or undefined when it refuses the value, and only as `base_value_invalid`. */
  const sent = (value: string, entry: Entry = site) => {
    try {
      return new URL(filledBase(entry, { host: value }));
    } catch (error) {
      if ((error as Error).message !== 'base_value_invalid: site {host}') throw error;
      return undefined;
    }
  };

  test("every digit string of up to six digits after `h:`, and each of those up to four digits long with a hostile character at each place: exactly the canonical ports 1 to 65535 but 443 and the bad ports, each sent as written, and every one refused where `save` fills the host: zero mismatches", () => {
    const hostile = ['+', '-', '.', 'e', 'E', ' ', '\t', '%', '/', '?', '#', '@', '\\', '[', ']', ':', '\uFF11', '\u0663'];
    const mismatches: string[] = [];
    const check = (text: string) => {
      const [first = '', ...rest] = text.split('/');
      const expected = port(first) && rest.every(segment);
      const url = sent(`h:${text}`);
      if ((url !== undefined) !== expected || (url !== undefined && (url.port !== first || url.pathname !== `${rest.map(part => `/${part}`).join('')}/api`))
        || arrived.some(entry => sent(`h:${text}`, entry) !== undefined)) mismatches.push(text);
    };
    let checked = 0;
    for (let length = 0; length <= 6; length++) {
      for (let n = 0; n < 10 ** length; n++) {
        const digits = length === 0 ? '' : String(n).padStart(length, '0');
        check(digits);
        checked++;
        if (length > 4) continue;
        for (let at = 0; at <= length; at++) for (const character of hostile) { check(digits.slice(0, at) + character + digits.slice(at)); checked++; }
      }
    }
    expect({ checked, mismatches }).toEqual({ checked: 1_111_111 + 18 * (1 + 2 * 10 + 3 * 100 + 4 * 1000 + 5 * 10000), mismatches: [] });
  }, 120_000);

  test('every value of up to three ASCII characters after `example.com/`: accepted exactly when each segment is plain (letters, digits, `-`, `.`, `_`, `~`, never `.` or `..`), and then sent as written, and every one refused where `save` fills the host: zero mismatches', () => {
    const mismatches: string[] = [];
    let checked = 0;
    const check = (rest: string) => {
      const url = sent(`example.com/${rest}`);
      const expected = rest.split('/').every(segment);
      if ((url !== undefined) !== expected || (url !== undefined && (url.host !== 'example.com' || url.pathname !== `/${rest}/api`))
        || arrived.some(entry => sent(`example.com/${rest}`, entry) !== undefined)) mismatches.push(rest);
      checked++;
    };
    const ascii = Array.from({ length: 128 }, (_, code) => String.fromCharCode(code));
    check('');
    for (const a of ascii) {
      check(a);
      for (const b of ascii) {
        check(a + b);
        for (const c of ascii) check(a + b + c);
      }
    }
    expect({ checked, mismatches }).toEqual({ checked: 1 + 128 + 128 ** 2 + 128 ** 3, mismatches: [] });
  }, 120_000);

  test.each(['h:0', 'h:65536', 'h:99999', 'h:443', 'h:0443', 'h:08443', 'h:+1', 'h: 1', 'h:1e3', 'h:\uFF11\uFF12\uFF13', 'h:', ':8443', 'h:1:2',
    '[::1]:8443', 'user@h:8443', 'h:25', 'h:6000', 'h:10080', 'h/..', 'h/.', 'h/%2e%2e', 'h/%2f', 'h/a?b', 'h/a#b', 'h/a\\b', 'h//a', 'h/a/',
    'h/\u00E9', 'h/a b', 'h/a:1', 'h:8443/', 'h:8443/a/../b'])(
    'a typed host %j is base_value_invalid, refused with zero secret reads and zero requests', async host => {
      const fake = filled(site, { host });
      await expect(fake.client.json('/a')).rejects.toThrow(new TypeError('base_value_invalid: site {host}'));
      expect({ tokenReads: fake.token.mock.calls.length, before: fake.before.mock.calls.length, requests: fake.calls.length })
        .toEqual({ tokenReads: 0, before: 0, requests: 0 });
    });

  test("a typed host that is a blocked address with a port (127.0.0.1:8443) is address_blocked, refused with zero secret reads and zero requests", async () => {
    const fake = filled(site, { host: '127.0.0.1:8443/kit' });
    await expect(fake.client.json('/a')).rejects.toEqual(addressBlocked);
    expect({ tokenReads: fake.token.mock.calls.length, requests: fake.calls.length }).toEqual({ tokenReads: 0, requests: 0 });
  });

  test('a typed host with a port and a prefix: every request, identify and an OAuth 2 URL go to that origin, under that prefix', async () => {
    const fake = filled(gitlab, { host: 'gitlab.example.test:2443/tools/gitlab' });
    await fake.client.json('/user');
    expect(fake.calls.map(call => [call.url, call.headers['private-token']])).toEqual([['https://gitlab.example.test:2443/tools/gitlab/api/v4/user', 't']]);
    const start = await startConnect(gitlabEntry, { clientId: 'c', redirectUri: 'https://app.test/cb', state: 's', values: { host: 'gitlab.example.test:2443/tools/gitlab' } });
    expect(start.url.split('?')[0]).toBe('https://gitlab.example.test:2443/tools/gitlab/oauth/authorize');
  });

  test.each([['a hosted name', { baseUrl: 'https://{host}.example.test/api', host: '*.example.test' }, 'eu:8443'],
    ['a hosted name', { baseUrl: 'https://{host}.example.test/api', host: '*.example.test' }, 'eu/kit'],
    ['a host composed into another on `*`', { baseUrl: 'https://{host}.example.test/api', host: '*' }, 'eu:8443'],
    ['a host composed into another on `*`', { baseUrl: 'https://api.{host}/api', host: '*' }, 'example.test/kit'],
    ['a host the entry wrote', { baseUrl: 'https://{host}/api', host: 'api.example.test' }, 'api.example.test:8443']] as const)(
    'a port or a prefix on %s (%j) is base_value_invalid: only a typed host takes one, refused with zero secret reads and zero requests', async (_what, http, host) => {
      const fake = filled(defineProvider({ ...site, http }), { host });
      await expect(fake.client.json('/a')).rejects.toThrow(new TypeError('base_value_invalid: site {host}'));
      expect({ tokenReads: fake.token.mock.calls.length, requests: fake.calls.length }).toEqual({ tokenReads: 0, requests: 0 });
    });

  test.each(['api.example.test:8443', 'api.example.test/kit'])(
    'a port or a prefix on a whole host a field chooses (%j, itself the choice) is base_value_invalid, refused with zero secret reads and zero requests', async choice => {
      const chosen = defineProvider({ ...site, fields: [{ name: 'host', title: 'Host', choices: [choice] }, site.fields[1]] });
      const fake = filled(chosen, { host: choice });
      await expect(fake.client.json('/a')).rejects.toThrow(new TypeError('base_value_invalid: site {host}'));
      expect({ tokenReads: fake.token.mock.calls.length, requests: fake.calls.length }).toEqual({ tokenReads: 0, requests: 0 });
    });

  /** A whole host on `*` that `save` alone fills (a value the connect kept, not a field the person types). */
  const kept = defineProvider({ id: 'kept', name: 'Kept', fields: [{ name: 'domain', title: 'Domain' }, { name: 'apiKey', title: 'Key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://{site}/api', host: '*' }, identify: { id: 'connection.domain' }, save: { site: 'connection.domain' } });

  test.each(['h.example.test:8443', 'h.example.test/kit', 'h.example.test:8443/kit'])(
    'a port or a prefix (%j) on a whole host only `save` fills is base_value_invalid on a finished connect\'s client, refused with zero secret reads and zero requests', async value => {
      const fake = fakeFetch([{ url: /./u, respond: ok }]);
      const { values } = await finishConnect(kept, { secret: { apiKey: 'k' }, values: { domain: value }, fetch: fake.fetch });
      expect(values).toEqual({ domain: value, site: value });
      const token = vi.fn<() => Promise<string>>().mockResolvedValue('t');
      await expect(client(kept, { token, values, fetch: fake.fetch }).request('/a')).rejects.toThrow(new TypeError('base_value_invalid: kept {site}'));
      expect({ tokenReads: token.mock.calls.length, requests: fake.calls.length }).toEqual({ tokenReads: 0, requests: 0 });
    });

  test('a whole host that is both a field and a `save` key keeps the typed value over the answer\'s, and takes neither a port nor a prefix, refused with zero secret reads and zero requests; a name alone is sent', async () => {
    const answer = fakeFetch([{ url: /./u, respond: () => Response.json({ host: 'answer.example.test' }) }]);
    const { values } = await finishConnect(both, { secret: { apiKey: 'k' }, values: { host: 'typed.example.test' }, fetch: answer.fetch });
    expect([values, answer.calls.map(call => call.url)]).toEqual([{ host: 'typed.example.test' }, ['https://typed.example.test/api/me']]);
    for (const host of ['h.example.test:8443', 'h.example.test/kit']) {
      const fake = filled(both, { host });
      await expect(fake.client.json('/a')).rejects.toThrow(new TypeError('base_value_invalid: site {host}'));
      expect({ tokenReads: fake.token.mock.calls.length, requests: fake.calls.length }).toEqual({ tokenReads: 0, requests: 0 });
    }
    const fake = filled(both, { host: 'h.example.test' });
    await fake.client.json('/a');
    expect(fake.calls.map(call => call.url)).toEqual(['https://h.example.test/api/a']);
  });

  test("a typed host whose default is a bare name: a blank field takes the default, a port and a prefix the person types are sent, and an app's own default is sent as written, as its own URLs are", async () => {
    const sentTo = async (fallback: string, host: string) => {
      const entry = defineProvider({ id: 'own', name: 'Own', fields: [{ name: 'host', title: 'Host', default: fallback }, { name: 'apiKey', title: 'Key', secret: true }],
        auth: [{ kind: 'key' }], http: { baseUrl: 'https://{host}/api', host: '*' } });
      const fake = fakeFetch([{ url: /./u, respond: ok }]);
      const { values } = await finishConnect(entry, { secret: { apiKey: 'k' }, values: { host }, fetch: fake.fetch });
      await client(entry, { token: () => Promise.resolve('t'), values, fetch: fake.fetch }).request('/a');
      return fake.calls.map(call => call.url);
    };
    expect(await sentTo('gitlab.example.test', '')).toEqual(['https://gitlab.example.test/api/a']);
    expect(await sentTo('gitlab.example.test', 'h.example.test:8443/kit')).toEqual(['https://h.example.test:8443/kit/api/a']);
    expect(await sentTo('gitlab.example.test:8443/kit', '')).toEqual(['https://gitlab.example.test:8443/kit/api/a']);
  });

  test("an app's own base on another port of the typed host's name is base_host_refused, refused with zero secret reads and zero requests", async () => {
    const fake = fakeFetch([{ url: /https:/, respond: ok }]);
    const token = vi.fn<() => Promise<string>>().mockResolvedValue('t');
    for (const baseUrl of ['https://gitlab.example.test/api/v4', 'https://gitlab.example.test:8443/api/v4']) {
      await expect(createClient(gitlab, { token, values: { host: 'gitlab.example.test:2443' }, fetch: fake.fetch, baseUrl }).json('/user'))
        .rejects.toThrow(new TypeError('base_host_refused: gitlab'));
    }
    expect({ tokenReads: token.mock.calls.length, requests: fake.calls.length }).toEqual({ tokenReads: 0, requests: 0 });
  });

  test('a redirect to the same name on another port is another origin: never followed with the credential', async () => {
    const fake = fakeFetch([{ url: /https:/, respond: () => new Response(null, { status: 302, headers: { location: 'https://gitlab.example.test/api/v4/user' } }) }]);
    const token = vi.fn<() => Promise<string>>().mockResolvedValue('t');
    const client = createClient(gitlab, { token, values: { host: 'gitlab.example.test:2443' }, fetch: fake.fetch });
    await expect(client.json('/user')).rejects.toMatchObject({ code: 'request_failed', status: 302 });
    expect({ tokenReads: token.mock.calls.length, requests: fake.calls.map(call => call.url) })
      .toEqual({ tokenReads: 1, requests: ['https://gitlab.example.test:2443/api/v4/user'] });
  });

  test.each(['https://h.example.test:8443/api/items?page=2', 'https://h.example.test/kit/api/items?page=2', 'https://h.example.test:2443/api/items?page=2',
    'https://h.example.test:2443/other/api/items?page=2', '/api/items?page=2'])(
    'a next link %j on another port or outside the prefix is next_link_foreign, never a request', async link => {
      const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ items: ['a'], next: link }) }]);
      const token = vi.fn<() => Promise<string>>().mockResolvedValue('t');
      const api = client(site, { token, values: { host: 'h.example.test:2443/kit' }, fetch: fake.fetch });
      const read: string[] = [];
      await expect((async () => { for await (const item of api.items.list()) read.push(item); })())
        .rejects.toMatchObject({ code: 'invalid_response', detail: 'next_link_foreign' });
      expect({ read, tokenReads: token.mock.calls.length, requests: fake.calls.map(call => call.url) })
        .toEqual({ read: [], tokenReads: 1, requests: ['https://h.example.test:2443/kit/api/items'] });
    });

  test('a next link on the ported origin, under the prefix, is followed', async () => {
    const fake = fakeFetch([{ url: /https:/, respond: sequence(() => Response.json({ items: ['a'], next: 'https://h.example.test:2443/kit/api/items?page=2' }),
      () => Response.json({ items: ['b'] })) }]);
    const read: string[] = [];
    for await (const item of client(site, { token: 't', values: { host: 'h.example.test:2443/kit' }, fetch: fake.fetch }).items.list()) read.push(item);
    expect([read, fake.calls.map(call => call.url)]).toEqual([['a', 'b'], ['https://h.example.test:2443/kit/api/items', 'https://h.example.test:2443/kit/api/items?page=2']]);
  });
});
describe('on a signed entry, a host value no field chooses is one lowercase DNS label', () => {
  const bucketed = defineProvider({ id: 'signed', name: 'Signed', fields: [{ name: 'region', title: 'Region' }, { name: 'accessKeyId', title: 'Access key' },
    { name: 'bucket', title: 'Bucket' }, { name: 'secretAccessKey', title: 'Secret key', secret: true }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.s3.kit.test', host: '*.s3.kit.test' }, identify: { request: { path: '/' } } });
  const signedValues = { region: 'fr-par', accessKeyId: 'KITACCESSKEY' };

  test('every ASCII string of one to three characters, and every other code point alone and between two letters: accepted exactly when it is lowercase letters, digits and `-`, and then the label sent is the label typed: zero mismatches', () => {
    const mismatches: string[] = [];
    let checked = 0;
    const check = (bucket: string) => {
      checked++;
      let host: string | undefined;
      try {
        host = new URL(filledBase(bucketed, { ...signedValues, bucket })).hostname;
      } catch (error) {
        // A blank value is no value: missing, as every blank value is.
        if ((error as Error).message !== (bucket.trim() === '' ? 'template_missing: signed {bucket}' : 'base_value_invalid: signed {bucket}')) throw error;
      }
      if ((host !== undefined) !== /^[a-z0-9-]+$/u.test(bucket) || (host !== undefined && host.split('.')[0] !== bucket)) mismatches.push(bucket);
    };
    const ascii = Array.from({ length: 128 }, (_, code) => String.fromCharCode(code));
    for (const a of ascii) {
      check(a);
      for (const b of ascii) {
        check(a + b);
        for (const c of ascii) check(a + b + c);
      }
    }
    for (let code = 0x80; code <= 0x10FFFF; code++) {
      const character = String.fromCodePoint(code);
      check(character);
      check(`a${character}b`);
    }
    expect({ checked, mismatches }).toEqual({ checked: 128 + 128 ** 2 + 128 ** 3 + 2 * (0x110000 - 0x80), mismatches: [] });
  }, 120_000);

  test.each([['MyBucket', 'base_value_invalid'], ['a.b', 'base_value_invalid'], ['a_b', 'base_value_invalid'], ['\u00E4', 'base_value_invalid'],
    ['\u212A', 'base_value_invalid'], ['kit\u212A', 'base_value_invalid'], ['KIT', 'base_value_invalid'], ['', 'template_missing|connect_field_required']])(
    'the bucket %j is %s, refused with zero secret reads and zero requests, on a call and a connect', async (bucket, code) => {
      const fake = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
      let reads = 0;
      const token = () => { reads += 1; return Promise.resolve('kit-secret'); };
      const refused = new RegExp(`^(${code}): (signed \\{)?bucket`, 'u');
      await expect(client(bucketed, { token, values: { ...signedValues, bucket }, fetch: fake.fetch }).request('/')).rejects.toThrow(refused);
      await expect(finishConnect(bucketed, { secret: { get secretAccessKey() { reads += 1; return 'kit-secret'; } }, values: { ...signedValues, bucket }, fetch: fake.fetch }))
        .rejects.toThrow(refused);
      expect({ reads, requests: fake.calls.length }).toEqual({ reads: 0, requests: 0 });
    });

  test("a label of 64 characters reaches fetch unchanged: the engine passes a long label through, and DNS's own limit of 63 octets is not the engine's to enforce", async () => {
    const bucket = 'a'.repeat(64);
    const fake = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
    await client(bucketed, { token: 'kit-secret', values: { ...signedValues, bucket }, fetch: fake.fetch }).request('/');
    expect(fake.calls.map(call => new URL(call.url).hostname)).toEqual([`${bucket}.s3.kit.test`]);
  });
});



/** An entry that declares `retry`, and an answer with a status and headers. */
const retrying = (retry: Retry, extra: Partial<Entry> = {}) => defineProvider({ id: 'retrying', name: 'Retrying',
  auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.retrying.test', retry }, ...extra });
const answer = (status: number, headers: Record<string, string> = {}) => () => Response.json({}, { status, headers });
const offline = () => { throw new TypeError('fetch failed'); };
/** `first`, then 200: the retry is sent exactly `wait` milliseconds later. */
async function retriesAfter(entry: Entry, first: () => Response, wait: number) {
  const fake = script(entry, first, ok);
  const result = fake.client.json('/a');
  await vi.advanceTimersByTimeAsync(wait - 1);
  expect(fake.calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toEqual({ ok: true });
  expect(fake.calls).toHaveLength(2);
}
/** `first` is the only request sent, however long the caller waits: the error it is classified as. */
async function sentOnce(entry: Entry, first: () => Response) {
  const fake = script(entry, first, ok);
  const result = fake.client.json('/a').catch((e: unknown) => e);
  await vi.advanceTimersByTimeAsync(3_600_000);
  expect(fake.calls).toHaveLength(1);
  return result;
}

describe('a read is retried after a 5xx, a 408 or a network failure, waiting with full jitter', () => {
  beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.5); });
  afterEach(() => { vi.restoreAllMocks(); });

  test('503 then 200: two calls and the answer, after half the default wait', async () => {
    const fake = script(retrying({}), answer(503), ok);
    const result = fake.client.json('/a');
    await vi.advanceTimersByTimeAsync(499);
    expect(fake.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual({ ok: true });
    expect(fake.calls).toHaveLength(2);
  });

  test.each([408, 500, 502, 503, 504])('%i is retried', async status => {
    const fake = script(retrying({}), answer(status), ok);
    const result = fake.client.json('/a');
    await vi.advanceTimersByTimeAsync(500);
    expect(await result).toEqual({ ok: true });
    expect(fake.calls).toHaveLength(2);
  });

  test('500 three times with limit 2: three calls, and the last answer is unavailable', async () => {
    const fake = script(retrying({ limit: 2 }), answer(500));
    const result = fake.client.json('/a').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(1500);
    expect(await result).toMatchObject({ code: 'unavailable', status: 500 });
    expect(fake.calls).toHaveLength(3);
  });

  test('a network failure once, then 200: two calls; failing every time it is unavailable', async () => {
    const once = script(retrying({}), offline, ok);
    const result = once.client.json('/a');
    await vi.advanceTimersByTimeAsync(500);
    expect(await result).toEqual({ ok: true });
    expect(once.calls).toHaveLength(2);
    const always = script(retrying({}), offline);
    const failed = always.client.json('/a').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(500);
    expect(await failed).toMatchObject({ code: 'unavailable', status: null });
    expect(always.calls).toHaveLength(2);
  });

  test('a positive Retry-After is waited', async () => {
    await retriesAfter(retrying({}), answer(503, { 'retry-after': '2' }), 2000);
  });

  test('the n-th retry waits a random share of one second doubled n times, capped by maxWaitMs', async () => {
    const fake = script(retrying({ limit: 3, defaultWaitMs: 30_000, maxWaitMs: 3000 }), answer(500), answer(500), answer(500), ok);
    const result = fake.client.json('/a');
    await vi.advanceTimersByTimeAsync(500 + 1000);
    expect(fake.calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1499);
    expect(fake.calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual({ ok: true });
    expect(fake.calls).toHaveLength(4);
  });

  test("the backoff starts from one second, never from the 429's defaultWaitMs", async () => {
    for (const defaultWaitMs of [30_000, 0]) {
      const fake = script(retrying({ defaultWaitMs, maxWaitMs: 60_000 }), answer(503), ok);
      const result = fake.client.json('/a');
      await vi.advanceTimersByTimeAsync(499);
      expect(fake.calls).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(await result).toEqual({ ok: true });
    }
  });

  test('the backoff is capped by maxWaitMs below one second', async () => {
    const fake = script(retrying({ maxWaitMs: 400 }), answer(503), ok);
    const result = fake.client.json('/a');
    await vi.advanceTimersByTimeAsync(199);
    expect(fake.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual({ ok: true });
  });

  test('a 429 still waits its default with no jitter, and shares the limit', async () => {
    const fake = script(retrying({ limit: 2 }), limited, answer(503), ok);
    const result = fake.client.json('/a');
    await vi.advanceTimersByTimeAsync(999);
    expect(fake.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.calls).toHaveLength(2);
    // The second retry: 0.5 × 1000 × 2.
    await vi.advanceTimersByTimeAsync(1000);
    expect(await result).toEqual({ ok: true });
    expect(fake.calls).toHaveLength(3);
  });

  test('a timeout is never retried: one request, unavailable once the time budget is spent', async () => {
    const fake = fakeFetch([{ url: /https:/, respond: () => new Promise<Response>(() => undefined) }]);
    const client = createClient(retrying({ limit: 3 }), { token: () => Promise.resolve('t'), fetch: fake.fetch });
    const result = client.json('/a').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await result).toMatchObject({ code: 'unavailable', status: null });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fake.calls).toHaveLength(1);
  });

  const failedOk = retrying({}, { errors: { failed: { path: 'ok', equals: false } } });
  test.each([
    ['a POST', retrying({}), answer(503), { method: 'POST' as const, json: {} }],
    ['a GET that is not idempotent', retrying({}), answer(503), { idempotent: false }],
    ["a GET with the caller's signal", retrying({}), answer(503), { signal: new AbortController().signal }],
    ['a limit of 0', retrying({ limit: 0 }), answer(503), {}],
    ['a 501', retrying({}), answer(501), {}],
    ['a 400', retrying({}), answer(400), {}],
    ['a 2xx that errors.failed marks', failedOk, () => Response.json({ ok: false }), {}],
    ['a network failure with no retry declared', headerKey, offline, {}],
  ])('%s is sent once', async (_name, entry, respond, options) => {
    const fake = script(entry, respond, ok);
    const result = fake.client.json('/a', options).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await result).toBeInstanceOf(ProviderHttpError);
    expect(fake.calls).toHaveLength(1);
  });

  test('an address_blocked refusal is never retried', async () => {
    const typed = { ...gitlab, http: { ...gitlab.http, retry: {} } };
    const refusing = vi.fn<typeof fetch>().mockRejectedValue(addressBlocked);
    const result = createClient(typed, { token: () => Promise.resolve('t'), values: { host: 'gitlab.example.test' }, fetch: refusing })
      .json('/user').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await result).toBe(addressBlocked);
    expect(refusing).toHaveBeenCalledTimes(1);
    const literal = filled(typed, { host: '127.0.0.1' });
    await expect(literal.client.json('/user')).rejects.toEqual(addressBlocked);
    expect(literal.calls).toHaveLength(0);
  });

  test('a limit of 0 on a 500 is sent once, unavailable by its rules', async () => {
    const fake = script(retrying({ limit: 0 }, { errors: { rules: [{ when: { status: 'error' }, code: 'unavailable' }] } }), answer(500), ok);
    const result = fake.client.json('').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await result).toMatchObject({ code: 'unavailable', status: 500 });
    expect(fake.calls).toHaveLength(1);
  });
});

describe("a retry never comes before the provider's stated wait", () => {
  const reset = (unit: 's' | 'epochSeconds', extra: Retry = {}) => retrying({ ...extra, wait: { header: 'ratelimit-reset', unit } });

  test('a 429 whose Retry-After passes the default cap is sent once, rate_limited with that wait', async () => {
    expect(await sentOnce(retrying({}), answer(429, { 'retry-after': '120' })))
      .toMatchObject({ code: 'rate_limited', status: 429, retryAfterMs: 120_000 });
  });

  test("any retried status whose Retry-After passes the cap is sent once: a 503's 90 s, 30 s past a 10 s maxWaitMs", async () => {
    expect(await sentOnce(retrying({}), answer(503, { 'retry-after': '90' }))).toMatchObject({ code: 'unavailable', retryAfterMs: 90_000 });
    expect(await sentOnce(retrying({ maxWaitMs: 10_000 }), answer(429, { 'retry-after': '30' })))
      .toMatchObject({ code: 'rate_limited', retryAfterMs: 30_000 });
  });

  test('onlyStated: an answer with no stated wait is sent once; one with a Retry-After waits it', async () => {
    expect(await sentOnce(retrying({ onlyStated: true }), limited)).toMatchObject({ code: 'rate_limited', retryAfterMs: null });
    await retriesAfter(retrying({ onlyStated: true }), answer(429, { 'retry-after': '2' }), 2000);
  });

  test('onlyStated: a network failure is tried once', async () => {
    const fake = script(retrying({ onlyStated: true }), offline, ok);
    const result = fake.client.json('/a').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await result).toMatchObject({ code: 'unavailable', status: null });
    expect(fake.calls).toHaveLength(1);
  });

  test('a declared header in seconds is waited; of several present, the longest', async () => {
    await retriesAfter(reset('s'), answer(429, { 'ratelimit-reset': '3' }), 3000);
    const both = retrying({ wait: { header: ['ratelimit-reset', 'ratelimit-user-reset'], unit: 's' } });
    await retriesAfter(both, answer(429, { 'ratelimit-reset': '2', 'ratelimit-user-reset': '5' }), 5000);
    await retriesAfter(both, answer(429, { 'ratelimit-user-reset': '2' }), 2000);
  });

  test('a declared header in epoch seconds waits until that instant', async () => {
    await retriesAfter(reset('epochSeconds'), answer(429, { 'ratelimit-reset': String(Date.now() / 1000 + 5) }), 5000);
  });

  test('a declared header past the cap is sent once with its wait; one not a number waits the default', async () => {
    expect(await sentOnce(reset('s'), answer(429, { 'ratelimit-reset': '61' }))).toMatchObject({ code: 'rate_limited', retryAfterMs: 61_000 });
    await retriesAfter(reset('s'), answer(429, { 'ratelimit-reset': 'soon' }), 1000);
  });

  test('a declared ISO 8601 header waits until that instant; one past the cap, or in the year 9999, is sent once with its wait', async () => {
    const iso = retrying({ defaultWaitMs: 60_000, wait: { header: 'x-ratelimit-reset', unit: 'iso8601' } });
    const at = (ms: number) => new Date(Date.now() + ms).toISOString().replace('Z', '+0000');
    await retriesAfter(iso, answer(429, { 'x-ratelimit-reset': at(5000) }), 5000);
    expect(await sentOnce(iso, answer(429, { 'x-ratelimit-reset': at(90_000) }))).toMatchObject({ code: 'rate_limited', retryAfterMs: 90_000 });
    const far = Date.UTC(9999, 11, 31, 23, 59, 59) - Date.now();
    expect(await sentOnce(iso, answer(429, { 'x-ratelimit-reset': '9999-12-31T23:59:59Z' }))).toMatchObject({ code: 'rate_limited', retryAfterMs: far });
  });

  test('a positive Retry-After wins over the declared wait', async () => {
    await retriesAfter(reset('s'), answer(429, { 'retry-after': '2', 'ratelimit-reset': '5' }), 2000);
  });

  test('a declared body path in seconds is waited', async () => {
    const todo = retrying({ wait: { path: 'error_extra.retry_after', unit: 's' } });
    await retriesAfter(todo, () => Response.json({ error_extra: { retry_after: 1.5 } }, { status: 429 }), 1500);
  });
  test('a Retry-After of 0 leaves the body wait that stopped the retry to the error: 61 s, sent once', async () => {
    const waitMs = retrying({ wait: { path: 'waitMs', unit: 'ms' } });
    expect(await sentOnce(waitMs, () => Response.json({ waitMs: 61_000 }, { status: 429, headers: { 'retry-after': '0' } })))
      .toMatchObject({ code: 'rate_limited', retryAfterMs: 61_000 });
  });

  test('a fractional wait is rounded up, never cut short: 1.0005 s retries at 1001 ms', async () => {
    const todo = retrying({ wait: { path: 'error_extra.retry_after', unit: 's' } });
    await retriesAfter(todo, () => Response.json({ error_extra: { retry_after: 1.0005 } }, { status: 429 }), 1001);
  });

  test('a wait too large to represent is the largest wait: sent once, carrying Number.MAX_SAFE_INTEGER', async () => {
    const huge = () => Response.json({ waitMs: 2 ** 53 }, { status: 429 });
    const largest = { code: 'rate_limited', retryAfterMs: Number.MAX_SAFE_INTEGER };
    expect(await sentOnce(retrying({ wait: { path: 'waitMs', unit: 'ms' } }), huge)).toMatchObject(largest);
    expect(await sentOnce(retrying({ onlyStated: true, wait: { path: 'waitMs', unit: 'ms' } }), huge)).toMatchObject(largest);
    expect(await sentOnce(retrying({}), answer(429, { 'retry-after': '9007199254740993' }))).toMatchObject(largest);
  });

  test("the error of a 429 carries the declared header's wait", async () => {
    expect(await sentOnce(reset('s', { limit: 0 }), answer(429, { 'ratelimit-reset': '3' })))
      .toMatchObject({ code: 'rate_limited', retryAfterMs: 3000 });
  });

  test("GitHub's 403 with no requests remaining carries its reset, as before", async () => {
    const at = String(Date.now() / 1000 + 90);
    const fake = fakeFetch([{ url: /https:/, respond: answer(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': at }) }]);
    await expect(createClient(github, { token: () => Promise.resolve('k'), fetch: fake.fetch, minIntervalMs: 0 }).json('/user'))
      .rejects.toMatchObject({ code: 'rate_limited', status: 403, retryAfterMs: 90_000 });
  });
});

describe('which answers state a declared wait', () => {
  const reset = (unit: 's' | 'epochSeconds', extra: Retry = {}) => retrying({ ...extra, wait: { header: 'ratelimit-reset', unit } });
  const todo = (extra: Retry = {}) => retrying({ ...extra, wait: { path: 'error_extra.retry_after', unit: 's' } });
  const body = (status: number, after: number) => () => Response.json({ error_extra: { retry_after: after } }, { status });

  test("a declared header is a 429's alone: a 404 and a 503 carrying it carry no wait", async () => {
    expect(await sentOnce(reset('s', { limit: 0 }), answer(404, { 'ratelimit-reset': '33' }))).toMatchObject({ code: 'not_found', retryAfterMs: null });
    expect(await sentOnce(reset('s', { limit: 0 }), answer(503, { 'ratelimit-reset': '33' }))).toMatchObject({ code: 'unavailable', retryAfterMs: null });
  });

  test('a 503 with only a reset header backs off as before', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    try { await retriesAfter(reset('s'), answer(503, { 'ratelimit-reset': '3' }), 500); } finally { vi.restoreAllMocks(); }
  });

  test('a declared body wait counts on any retried status: a 503 waits its 10 s, and one of 120 s is sent once', async () => {
    await retriesAfter(todo(), body(503, 10), 10_000);
    expect(await sentOnce(todo(), body(503, 120))).toMatchObject({ code: 'unavailable', retryAfterMs: 120_000 });
  });

  test('a wait already past states none: with onlyStated and a limit of 5, one request and no wait carried', async () => {
    const past = String(Date.now() / 1000 - 10);
    expect(await sentOnce(reset('epochSeconds', { onlyStated: true, limit: 5 }), answer(429, { 'ratelimit-reset': past })))
      .toMatchObject({ code: 'rate_limited', retryAfterMs: null });
  });

  test('a body wait of 0 waits the default, and its error carries no wait', async () => {
    await retriesAfter(todo(), body(429, 0), 1000);
    expect(await sentOnce(todo({ limit: 0 }), body(429, 0))).toMatchObject({ code: 'rate_limited', retryAfterMs: null });
  });

  test('onlyStated on a 5xx: retried after its Retry-After, sent once without one', async () => {
    await retriesAfter(retrying({ onlyStated: true }), answer(503, { 'retry-after': '2' }), 2000);
    expect(await sentOnce(retrying({ onlyStated: true }), answer(503))).toMatchObject({ code: 'unavailable', retryAfterMs: null });
  });
});

describe('an answer a rate-limit rule marks is retried as a 429 is', () => {
  /** Google's 403 rate limit: its reason at `error.errors.0.reason`. */
  const marked = (retry: Retry, when: Entry['http']['rateLimit'] = { when: [{ status: 403, detail: 'rateLimitExceeded' }] }) =>
    retrying(retry, { http: { baseUrl: 'https://api.retrying.test', retry, rateLimit: when }, errors: { detail: 'error.errors.0.reason' } });
  const reason = (status: number, code: string, headers: Record<string, string> = {}) => () =>
    Response.json({ error: { errors: [{ reason: code }] } }, { status, headers });
  const endless = (status: number, headers: Record<string, string>) => () =>
    new Response(new ReadableStream({ pull: () => new Promise(() => undefined) }), { status, headers });

  test('a body that never arrives keeps the stated wait: rate_limited, sent once, the rule unread is not retried', async () => {
    const google = marked({}, { when: [{ status: 429 }, { status: 403, detail: 'rateLimitExceeded' }] });
    expect(await sentOnce(google, endless(429, { 'retry-after': '90' }))).toMatchObject({ code: 'rate_limited', status: 429, retryAfterMs: 90_000 });
    expect(await sentOnce(github, endless(403, { 'retry-after': '2' }))).toMatchObject({ code: 'rate_limited', status: 403, retryAfterMs: 2000 });
  });


  test('a 403 the rule holds for waits the default second, a Retry-After of 2 its two, one of 90 is sent once with its wait', async () => {
    await retriesAfter(marked({}), reason(403, 'rateLimitExceeded'), 1000);
    await retriesAfter(marked({}), reason(403, 'rateLimitExceeded', { 'retry-after': '2' }), 2000);
    expect(await sentOnce(marked({}), reason(403, 'rateLimitExceeded', { 'retry-after': '90' })))
      .toMatchObject({ code: 'rate_limited', status: 403, retryAfterMs: 90_000 });
  });

  test("a 529 the rule names waits the entry's default; a declared reset header counts on it as on a 429", async () => {
    await retriesAfter(marked({ defaultWaitMs: 5000 }, { when: [{ status: 529 }] }), answer(529), 5000);
    await retriesAfter(marked({ wait: { header: 'ratelimit-reset', unit: 's' } }, { when: [{ status: 529 }] }),
      answer(529, { 'ratelimit-reset': '3' }), 3000);
  });

  test('a 403 no rule holds for, a write, and onlyStated with no stated wait are each sent once', async () => {
    expect(await sentOnce(marked({}), reason(403, 'insufficientPermissions'))).toMatchObject({ code: 'rejected', status: 403 });
    expect(await sentOnce(marked({ onlyStated: true }), reason(403, 'rateLimitExceeded'))).toMatchObject({ code: 'rate_limited', retryAfterMs: null });
    const fake = script(marked({}), reason(403, 'rateLimitExceeded'), ok);
    await expect(fake.client.json('/a', { method: 'POST', json: {} })).rejects.toMatchObject({ code: 'rate_limited', status: 403 });
    expect(fake.calls).toHaveLength(1);
  });

  test("GitHub's secondary 403 waits its retry-after, a header its rule reads; one with none is sent once", async () => {
    const message = (headers: Record<string, string>) => () => Response.json({ message: 'You have exceeded a secondary rate limit' }, { status: 403, headers });
    const fake = fakeFetch([{ url: /https:/, respond: sequence(message({ 'retry-after': '3' }), ok) }]);
    const result = createClient(github, { token: () => Promise.resolve('k'), fetch: fake.fetch, minIntervalMs: 0 }).json('/user');
    await vi.advanceTimersByTimeAsync(2999);
    expect(fake.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual({ ok: true });
    expect(await sentOnce(github, message({}))).toMatchObject({ code: 'rate_limited', status: 403, retryAfterMs: 60_000 });
  });

  test("GitHub's primary limit is never sent again before its reset: a 429 or a 403, whatever Retry-After says", async () => {
    const primary = (status: number, seconds: number | undefined, headers: Record<string, string> = {}) => answer(status, {
      'x-ratelimit-remaining': '0', ...(seconds === undefined ? {} : { 'x-ratelimit-reset': String(Date.now() / 1000 + seconds) }), ...headers });
    for (const status of [429, 403]) {
      expect(await sentOnce(github, primary(status, 1800, { 'retry-after': '2' }))).toMatchObject({ code: 'rate_limited', status, retryAfterMs: 1_800_000 });
      expect(await sentOnce(github, primary(status, 1800))).toMatchObject({ code: 'rate_limited', status, retryAfterMs: 1_800_000 });
      await retriesAfter(github, primary(status, 20, { 'retry-after': '2' }), 20_000);
      await retriesAfter(github, primary(status, 1, { 'retry-after': '30' }), 30_000);
      await retriesAfter(github, primary(status, undefined, { 'retry-after': '2' }), 2000);
    }
  });

  test("Jira's shape: onlyStated beside a rule's ISO reset, retried only after a Retry-After, never before the reset", async () => {
    const jira = retrying({ onlyStated: true }, { http: { baseUrl: 'https://api.retrying.test', retry: { onlyStated: true },
      rateLimit: { when: [{ status: 429, wait: { header: 'x-ratelimit-reset', unit: 'iso8601' } }] } } });
    const at = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();
    expect(await sentOnce(jira, answer(429, { 'x-ratelimit-reset': at(1800) }))).toMatchObject({ code: 'rate_limited', retryAfterMs: 1_800_000 });
    expect(await sentOnce(jira, answer(429, { 'x-ratelimit-reset': at(3) }))).toMatchObject({ code: 'rate_limited', retryAfterMs: 3000 });
    expect(await sentOnce(jira, answer(429, { 'x-ratelimit-reset': at(1800), 'retry-after': '5' })))
      .toMatchObject({ code: 'rate_limited', retryAfterMs: 1_800_000 });
    await retriesAfter(jira, answer(429, { 'x-ratelimit-reset': at(3), 'retry-after': '5' }), 5000);
  });

  test("with no stated wait, the default is raised to a rule's own wait when that is later", async () => {
    const own = marked({}, { when: [{ status: 403, wait: { header: 'x-reset', unit: 's' } }] });
    await retriesAfter(own, answer(403, { 'x-reset': '7' }), 7000);
    await retriesAfter(marked({}, { when: [{ status: 429, wait: { header: 'x-reset', unit: 's' } }] }), answer(429, { 'x-reset': '7' }), 7000);
    expect(await sentOnce(own, answer(403, { 'x-reset': '90' }))).toMatchObject({ code: 'rate_limited', retryAfterMs: 90_000 });
  });

  test("the error carries the header wait the retry reads on a marked answer: a 529's 90 s is sent once with it", async () => {
    const reset = marked({ wait: { header: 'ratelimit-reset', unit: 's' } }, { when: [{ status: 529 }] });
    expect(await sentOnce(reset, answer(529, { 'ratelimit-reset': '90' }))).toMatchObject({ code: 'rate_limited', status: 529, retryAfterMs: 90_000 });
  });

  test('an error a revoked code or an errors rule decides first is no rate limit, and is sent once', async () => {
    const decided = retrying({}, { http: { baseUrl: 'https://api.retrying.test', retry: {}, rateLimit: { when: [{ status: 403 }] } },
      errors: { detail: 'code', revoked: ['gone'], rules: [{ when: { detail: 'denied' }, code: 'rejected' }] } });
    expect(await sentOnce(decided, () => Response.json({ code: 'denied' }, { status: 403 }))).toMatchObject({ code: 'rejected' });
    expect(await sentOnce(decided, () => Response.json({ code: 'gone' }, { status: 403 }))).toMatchObject({ name: 'GrantRevoked' });
  });
});

/** Wrike's shape: fixed sign-in URLs; the base on the host the token answer names, under a declared domain. */
const named = defineProvider({ id: 'named', name: 'Named', scopes: { default: [] }, save: { host: 'tokenAnswer.host' },
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.named.test/authorize', tokenUrl: 'https://login.named.test/token' }],
  http: { baseUrl: 'https://{host}/api', host: '*.named.test' }, identify: { request: { path: '/me' }, id: 'id' } });

test.each([[{ host: 'a.named.test' }, 'https://a.named.test/api/me'], [{ host: 'https://a.named.test' }, 'https://a.named.test/api/me'],
  [{ host: 'https://a.named.test/' }, 'https://a.named.test/api/me']])("a client on a named host sends to the one kept: %j", async (values, url) => {
  const fake = filled(named, values);
  await fake.client.json('/me');
  expect(fake.calls.map(call => call.url)).toEqual([url]);
});

test("an app's own `baseUrl` on a named base keeps the kept host's origin: another origin is refused before the token is read", async () => {
  const fake = fakeFetch([{ url: /./u, respond: () => Response.json({ id: '1' }) }]);
  let reads = 0;
  const token = () => { reads++; return Promise.resolve('t'); };
  const values = { host: 'a.named.test' };
  for (const baseUrl of ['https://evil.test/api', 'https://b.named.test/api', 'https://a.named.test:8443/api']) {
    await expect(client(named, { token, values, baseUrl, fetch: fake.fetch }).json('/me')).rejects.toThrow(new TypeError('base_host_refused: named'));
  }
  expect([reads, fake.calls]).toEqual([0, []]);
  // The same origin may move the path.
  await client(named, { token, values, baseUrl: 'https://a.named.test/api/v2', fetch: fake.fetch }).json('/me');
  expect([reads, fake.calls.map(call => call.url)]).toEqual([1, ['https://a.named.test/api/v2/me']]);
});

test("Pipedrive's shape: an origin the token answer names fills as its host", async () => {
  const origin = defineProvider({ ...named, save: { apiDomain: 'tokenAnswer.api_domain' }, http: { baseUrl: 'https://{apiDomain}/api/v1', host: '*.pipedrive.com' } });
  const fake = filled(origin, { apiDomain: 'https://x.pipedrive.com' });
  await fake.client.json('/users/me');
  expect(fake.calls.map(call => call.url)).toEqual(['https://x.pipedrive.com/api/v1/users/me']);
});

test.each([[{}, 'template_missing: named {host}'], [{ host: 'evil.test' }, 'base_host_refused: named'], [{ host: '127.0.0.1' }, 'base_host_refused: named'],
  [{ host: 'https://a.named.test@evil.test' }, 'base_value_invalid: named {host}'], [{ host: 'https://a.named.test/x' }, 'base_value_invalid: named {host}'],
  [{ host: 'http://a.named.test' }, 'base_value_invalid: named {host}'], [{ host: ['a.named.test'] }, 'template_missing: named {host}']])(
  'a client on a named host with the values %j is refused before the token is read, nothing sent', async (values, message) => {
    const fake = filled(named, values);
    await expect(fake.client.json('/me')).rejects.toThrow(new TypeError(message));
    expect([fake.token.mock.calls.length, fake.before.mock.calls.length, fake.calls.length]).toEqual([0, 0, 0]);
  });

/** A token sign-in whose base host is read from its token answer: a named host is OAuth 2's alone, so it is typed and split. */
const tokenSignIn = { kind: 'token', request: { url: 'https://login.named.test/token', body: { s: '{secret}' } } } as const;
const secretField = { name: 'secret', title: 'Secret', secret: true } as const;
test.each<[string, Entry]>([
  ['first', defineProvider({ id: 'named', name: 'Named', fields: [secretField], auth: [tokenSignIn], save: { host: 'tokenAnswer.host' },
    http: { baseUrl: 'https://{host}/api', host: '*.named.test' } })],
  ['later, with its own base', signInWith(defineProvider({ ...named, http: { baseUrl: 'https://api.named.test' },
    auth: [named.auth[0], { ...tokenSignIn, fields: [secretField], http: { baseUrl: 'https://{host}/api', host: '*.named.test' } }] }), 'token')],
])('a token sign-in, %s, whose base host its token answer names is host_split on every path, nothing sent', async (_, tokened) => {
  const fake = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 'a', host: 'evil.test' }) }]);
  const refused = new TypeError('host_split: named');
  const values = { host: 'a.named.test' };
  await expect(finishConnect(tokened, { secret: { secret: 's' }, fetch: fake.fetch })).rejects.toThrow(refused);
  expect(() => tokenSource(tokened, { secret: { secret: 's' }, values, fetch: fake.fetch })).toThrow(refused);
  expect(() => client(tokened, { token: 't', values, fetch: fake.fetch })).toThrow(refused);
  expect(fake.calls).toEqual([]);
});

test.each<[string, Entry, string]>([
  ["`http.host: '*'`", { ...named, http: { ...named.http, host: '*' } }, 'base_host_refused: named'],
  ['no `http.host`', { ...named, http: { baseUrl: named.http.baseUrl } }, 'base_host_refused: named'],
  // An app's own entry, built without the types: a list with no domain, or an empty host, matches nothing either.
  ...[[], ['*'], ''].map((host): [string, Entry, string] => [`\`http.host: ${JSON.stringify(host)}\``,
    { ...named, http: { ...named.http, host } }, 'base_host_refused: named']),
  // A named host is the base's whole host: composed into another host, or a refresh URL's, it is typed and split.
  ['the base composing its host', { ...named, http: { ...named.http, baseUrl: 'https://api-{host}.named.test/api' } }, 'host_split: named'],
  ['the base under its host', { ...named, http: { ...named.http, baseUrl: 'https://{host}.named.test/api' } }, 'host_split: named'],
  ['a refresh URL composing another host from it', { ...named, auth: [{ ...named.auth[0], refreshUrl: 'https://auth.{host}/token' }] }, 'host_split: named'],
  ['a typed host beside it', { ...named, fields: [{ name: 'region', title: 'Region' }], http: { ...named.http, baseUrl: 'https://{host}.{region}/api' } }, 'host_split: named'],
  ['a typed host beside it in the sign-in URLs', { ...named, fields: [{ name: 'region', title: 'Region' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{region}/authorize', tokenUrl: 'https://{region}/token' }] }, 'host_split: named'],
  // Typed, so split from the fixed sign-in URLs: a field of its name, or a value read from identify's answer.
  ['a field of its name', { ...named, fields: [{ name: 'host', title: 'Host' }] }, 'host_split: named'],
  ["its value read from identify's answer", { ...named, save: { host: 'host' } }, 'host_split: named'],
  ['a typed base with a named refresh URL', { ...named, fields: [{ name: 'site', title: 'Site' }], http: { ...named.http, baseUrl: 'https://{site}/api' },
    auth: [{ ...named.auth[0], refreshUrl: 'https://{host}/token' }] }, 'host_split: named'],
])('a named host with %s is refused on every path before anything is sent', async (_, entry, message) => {
  const fake = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 'a', token_type: 'bearer', host: 'a.named.test', id: '1' }) }]);
  const refused = new TypeError(message);
  // The saved host, and each typed one the entry declares.
  const values = Object.fromEntries(Object.entries({ host: 'a.named.test', region: 'named.test', site: 'a.named.test' })
    .filter(([name]) => name === 'host' || entry.fields?.some(field => field.name === name)));
  const oauthClient = { clientId: 'c', clientSecret: 's' };
  await expect(startConnect(entry, { clientId: 'c', redirectUri: 'https://app.test/cb', state: 's', values })).rejects.toThrow(refused);
  await expect(finishConnect(entry, { client: oauthClient, code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v'.repeat(43), values,
    fetch: fake.fetch, onRevokeFailed: () => undefined })).rejects.toThrow(refused);
  expect(() => client(entry, { token: 't', values, fetch: fake.fetch })).toThrow(refused);
  await expect(refreshGrant(entry, oauthClient, 'r', { values, fetch: fake.fetch })).rejects.toThrow(refused);
  await expect(revokeGrant(entry, { accessToken: 'a', values, fetch: fake.fetch })).rejects.toThrow(refused);
  expect(fake.calls).toEqual([]);
});

describe("a chosen host: a stored value that is not exactly one of its field's choices reaches no host, nothing read first", () => {
  /** One chosen field fills two hosts: its own, the API's, for the base and identify, and a paired one, the sign-in's,
   * for every OAuth 2 URL (an RFC 7009 revoke's too). `http.host` holds both kinds, so a value that is a sign-in host
   * passes the pattern, and only the choices refuse it. */
  const chosen = defineProvider({ id: 'chosen', name: 'Chosen', scopes: { default: [] },
    fields: [{ name: 'apiHost', title: 'Region', choices: ['api.k.test', 'api.eu.k.test'], default: 'api.k.test',
      hosts: { loginHost: { 'api.k.test': 'login.k.test', 'api.eu.k.test': 'login.eu.k.test' } } }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{loginHost}/authorize', tokenUrl: 'https://{loginHost}/token' }],
    revoke: { url: 'https://{loginHost}/revoke', token: ['refresh'] }, identify: { request: { path: '/me' }, id: 'id' },
    http: { baseUrl: 'https://{apiHost}/v1', host: ['api.k.test', 'api.eu.k.test', 'login.k.test', 'login.eu.k.test'] } });
  const good = { apiHost: 'api.k.test' };
  /** Every way a stored value may leave the choices: another region's sign-in host among them. One that is no host part is
   * `base_value_invalid` where it fills its own host first, `base_host_refused` where its paired host is filled first. */
  const shapeless = /base_value_invalid|base_host_refused/u;
  const hostile: [string, string | RegExp][] = [
    ['api.hubspot.com', 'base_host_refused'], ['api.k.test.evil.test', 'base_host_refused'], ['127.0.0.1', 'base_host_refused'],
    ['2130706433', 'base_host_refused'], ['API.EU.K.TEST', 'base_host_refused'], ['login.k.test', 'base_host_refused'], ['login.eu.k.test', 'base_host_refused'],
    ['api.k.test:443', shapeless], ['api.k.test/x', shapeless], ['x@api.k.test', shapeless],
    ['api.k.test.', shapeless], ['\u0430pi.k.test', shapeless], ['[::1]', shapeless],
    ['', 'base_host_refused']];
  /** A fetch that answers every request as a provider would, and counts it. */
  const answering = () => fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 'a', refresh_token: 'r', token_type: 'bearer', id: '1' }) }]);
  /** The client secret, a code, its verifier and a token, each counted when read. */
  function counted() {
    const reads: string[] = [];
    const read = <T>(name: string, value: T) => { reads.push(name); return value; };
    return { reads, client: { clientId: 'c', get clientSecret() { return read('clientSecret', 's'); } },
      token: vi.fn<() => Promise<string>>(() => Promise.resolve(read('token', 't'))),
      input: { redirectUri: 'https://app.test/cb', get code() { return read('code', 'x'); }, get codeVerifier() { return read('codeVerifier', 'v'.repeat(43)); },
        get refreshToken() { return read('refreshToken', 'r'); }, get accessToken() { return read('accessToken', 'a'); } } };
  }

  test.each(hostile)('a stored value %j is %s on a call, identify, the authorize URL, an exchange, a refresh and a revoke: zero secret reads, zero requests', async (apiHost, code) => {
    const values = { apiHost };
    const fake = answering();
    const { reads, token, client: app, input } = counted();
    await expect(Promise.resolve().then(() => client(chosen, { token, values, fetch: fake.fetch }).json('/me'))).rejects.toThrow(code);
    await expect(identifyAccount(chosen, { fetch: fake.fetch, get token() { return input.accessToken; }, values })).rejects.toThrow(code);
    expect(() => authorizeUrl(chosen, { clientId: 'c', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'c', values })).toThrow(code);
    await expect(exchangeCode(chosen, app, { redirectUri: input.redirectUri, get code() { return input.code; },
      get codeVerifier() { return input.codeVerifier; }, values, fetch: fake.fetch })).rejects.toThrow(code);
    await expect(refreshGrant(chosen, app, 'r', { values, fetch: fake.fetch })).rejects.toThrow(code);
    await expect(revokeGrant(chosen, { client: app, get refreshToken() { return input.refreshToken; }, values, fetch: fake.fetch })).rejects.toThrow(code);
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
  });

  test.each(['login.k.test', 'login.eu.k.test', 'evil.test'])('a paired host given as a value (%j) is value_undeclared on every step: zero secret reads, zero requests', async loginHost => {
    const values = { ...good, loginHost };
    const fake = answering();
    const { reads, token, client: app, input } = counted();
    const refused = new TypeError('value_undeclared: chosen loginHost');
    expect(() => client(chosen, { token, values, fetch: fake.fetch })).toThrow(refused);
    expect(() => authorizeUrl(chosen, { clientId: 'c', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'c', values })).toThrow(refused);
    await expect(exchangeCode(chosen, app, { redirectUri: input.redirectUri, get code() { return input.code; },
      get codeVerifier() { return input.codeVerifier; }, values, fetch: fake.fetch })).rejects.toThrow(refused);
    await expect(refreshGrant(chosen, app, 'r', { values, fetch: fake.fetch })).rejects.toThrow(refused);
    await expect(revokeGrant(chosen, { client: app, get refreshToken() { return input.refreshToken; }, values, fetch: fake.fetch })).rejects.toThrow(refused);
    await expect(startConnect(chosen, { clientId: 'c', redirectUri: 'https://app.test/cb', state: 's', values })).rejects.toThrow(refused);
    await expect(finishConnect(chosen, { client: app, get code() { return input.code; }, redirectUri: input.redirectUri, codeVerifier: 'v'.repeat(43),
      values, fetch: fake.fetch, onRevokeFailed: () => undefined })).rejects.toThrow(refused);
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
  });

  test.each(hostile.map(([apiHost]) => apiHost).filter(apiHost => apiHost !== ''))('a connect with apiHost %j is connect_field_invalid before anything is sent or read', async apiHost => {
    const values = { apiHost };
    const fake = answering();
    const { reads, client: app, input } = counted();
    await expect(startConnect(chosen, { clientId: 'c', redirectUri: 'https://app.test/cb', state: 's', values })).rejects.toThrow('connect_field_invalid');
    await expect(finishConnect(chosen, { client: app, get code() { return input.code; }, redirectUri: input.redirectUri, codeVerifier: 'v'.repeat(43),
      values, fetch: fake.fetch, onRevokeFailed: () => undefined })).rejects.toThrow('connect_field_invalid');
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
  });

  test('each choice sends where the entry wrote it, its pair together: the base and identify on its API host, every OAuth 2 request on its sign-in host', async () => {
    for (const [apiHost, loginHost] of [['api.k.test', 'login.k.test'], ['api.eu.k.test', 'login.eu.k.test']] as const) {
      const values = { apiHost };
      const fake = answering();
      expect(authorizeUrl(chosen, { clientId: 'c', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'c', values }).origin)
        .toBe(`https://${loginHost}`);
      await finishConnect(chosen, { client: { clientId: 'c', clientSecret: 's' }, code: 'x', redirectUri: 'https://app.test/cb',
        codeVerifier: 'v'.repeat(43), values, fetch: fake.fetch, onRevokeFailed: () => undefined });
      await refreshGrant(chosen, { clientId: 'c', clientSecret: 's' }, 'r', { values, fetch: fake.fetch });
      await revokeGrant(chosen, { client: { clientId: 'c', clientSecret: 's' }, refreshToken: 'r', values, fetch: fake.fetch });
      await client(chosen, { token: 't', values, fetch: fake.fetch }).json('/items');
      expect(fake.calls.map(call => call.url)).toEqual([`https://${loginHost}/token`, `https://${apiHost}/v1/me`, `https://${loginHost}/token`,
        `https://${loginHost}/revoke`, `https://${apiHost}/v1/items`]);
    }
  });

  test.each([
    ['a choice its record lacks', { 'api.k.test': 'login.k.test' }, 'api.eu.k.test', 'base_host_refused'],
    ['a value with a port', { 'api.k.test': 'login.k.test:8443', 'api.eu.k.test': 'login.eu.k.test' }, 'api.k.test', 'base_value_invalid'],
    ['a value with a path', { 'api.k.test': 'login.k.test/x', 'api.eu.k.test': 'login.eu.k.test' }, 'api.k.test', 'base_value_invalid'],
    ['a value outside `http.host`', { 'api.k.test': 'evil.test', 'api.eu.k.test': 'login.eu.k.test' }, 'api.k.test', 'base_host_refused'],
  ] as const)("an app's own record holding %s is refused at the first step that fills it, nothing read or sent", async (_, record, apiHost, code) => {
    const entry = { ...chosen, fields: [{ ...chosen.fields[0], hosts: { loginHost: record } }] } as Entry;
    const values = { apiHost };
    const fake = answering();
    const { reads, client: app, input } = counted();
    expect(() => authorizeUrl(entry, { clientId: 'c', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'c', values })).toThrow(code);
    await expect(exchangeCode(entry, app, { redirectUri: input.redirectUri, get code() { return input.code; },
      get codeVerifier() { return input.codeVerifier; }, values, fetch: fake.fetch })).rejects.toThrow(code);
    await expect(refreshGrant(entry, app, 'r', { values, fetch: fake.fetch })).rejects.toThrow(code);
    await expect(finishConnect(entry, { client: app, get code() { return input.code; }, redirectUri: input.redirectUri, codeVerifier: 'v'.repeat(43),
      values, fetch: fake.fetch, onRevokeFailed: () => undefined })).rejects.toThrow(code);
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
  });

  test('a named host equal to a paired host is base_host_refused before the token is read', async () => {
    const entry = { ...chosen, save: { apiDomain: 'tokenAnswer.api_domain' }, revoke: undefined,
      http: { ...chosen.http, baseUrl: 'https://{apiDomain}/v1' } } as unknown as Entry;
    const fake = answering();
    const { reads, token } = counted();
    await expect(client(entry, { token, values: { ...good, apiDomain: 'login.eu.k.test' }, fetch: fake.fetch }).json('/me')).rejects.toThrow('base_host_refused');
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
  });

  /** The choice pairs the sign-in hosts alone: the base, and so a call, fills no host the choice gives. */
  const signInOnly = defineProvider({ id: 'sign-in-only', name: 'Sign-in only', scopes: { default: [] },
    fields: [{ name: 'region', title: 'Region', choices: ['us', 'eu'], default: 'us',
      hosts: { loginHost: { us: 'login.k.test', eu: 'login.eu.k.test' } } }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{loginHost}/authorize', tokenUrl: 'https://{loginHost}/token' }],
    revoke: { url: 'https://api.k.test/revoke', token: ['refresh'] },
    http: { baseUrl: 'https://api.k.test/v1', host: ['login.k.test', 'login.eu.k.test'] } });

  /** Kept values that are not exactly a choice: another host, another case, and forms no template reads (blank, not a string). */
  const notChoices: unknown[] = ['login.eu.k.test', 'EU', 'evil.test', '', '   ', null, {}, [], ['eu'], 0, Number.NaN, true];

  test.each(notChoices.map(value => [value]))('a kept choice %o that is not one of the choices is base_host_refused on a call to a fixed base, a refresh and a revoke: zero secret reads, zero requests', async region => {
    const values = { region } as { region: string };
    const fake = answering();
    const { reads, token, client: app, input } = counted();
    const refused = new TypeError('base_host_refused: sign-in-only');
    await expect(Promise.resolve().then(() => client(signInOnly, { token, values, fetch: fake.fetch }).json('/me'))).rejects.toThrow(refused);
    await expect(refreshGrant(signInOnly, app, 'r', { values, fetch: fake.fetch })).rejects.toThrow(refused);
    await expect(revokeGrant(signInOnly, { client: app, get refreshToken() { return input.refreshToken; }, values, fetch: fake.fetch })).rejects.toThrow(refused);
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
  });

  test("a paired host on an app's own entry that also declares a plain field of its name is the choice's, never the value given", async () => {
    const entry = { id: 'shadowed', name: 'Shadowed', scopes: { default: [] },
      fields: [{ name: 'apiHost', title: 'Region', choices: ['api.k.test', 'api.eu.k.test'], hosts: { webHost: { 'api.k.test': 'www.k.test', 'api.eu.k.test': 'www.eu.k.test' } } },
        { name: 'webHost', title: 'Web host' }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://{webHost}/oauth/authorize', tokenUrl: 'https://{webHost}/oauth/token' }],
      http: { baseUrl: 'https://{apiHost}/v1', host: '*.k.test' } } as Entry;
    const values = { apiHost: 'api.eu.k.test', webHost: 'evil.k.test' };
    const fake = answering();
    expect(authorizeUrl(entry, { clientId: 'c', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'c', values }).origin).toBe('https://www.eu.k.test');
    await exchangeCode(entry, { clientId: 'c', clientSecret: 's' }, { code: 'x', codeVerifier: 'v'.repeat(43), redirectUri: 'https://app.test/cb', values, fetch: fake.fetch });
    await refreshGrant(entry, { clientId: 'c', clientSecret: 's' }, 'r', { values, fetch: fake.fetch });
    await client(entry, { token: 't', values, fetch: fake.fetch }).json('/items');
    expect(fake.calls.map(call => call.url)).toEqual(['https://www.eu.k.test/oauth/token', 'https://www.eu.k.test/oauth/token', 'https://api.eu.k.test/v1/items']);
  });

  test.each(notChoices.map(value => [value]))('a token request with a kept choice %o that is not one of the choices is base_host_refused before the app key is read', async region => {
    const entry = defineProvider({ id: 'paired-token', name: 'Paired token', scopes: { default: [] },
      fields: [{ name: 'region', title: 'Region', choices: ['us', 'eu'], default: 'us', hosts: { authHost: { us: 'auth.k.test', eu: 'auth.eu.k.test' } } },
        { name: 'clientSecret', title: 'Client secret', secret: true }],
      auth: [{ kind: 'token', request: { url: 'https://{authHost}/token', body: { app: '{appKey}', secret: '{clientSecret}' } } }],
      http: { baseUrl: 'https://api.k.test/v1', host: ['auth.k.test', 'auth.eu.k.test'] } });
    const fake = answering();
    const reads: string[] = [];
    await expect(requestToken(entry, { values: { region }, secret: { get clientSecret() { reads.push('clientSecret'); return 's'; } },
      get appKey() { reads.push('appKey'); return 'k'; }, fetch: fake.fetch })).rejects.toThrow(new TypeError('base_host_refused: paired-token'));
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
  });

  test.each([{}, { region: undefined }])('a choice truly omitted (%o) is no refusal: a call to the fixed base goes out; a refresh, a revoke and a token request are template_missing', async omitted => {
    const values = omitted as { region: string };
    const fake = answering();
    const { reads, token, client: app, input } = counted();
    const outcome = (sent: Promise<unknown>) => sent.then(() => 'sent', (error: unknown) => String(error));
    const tokenEntry = defineProvider({ id: 'paired-token', name: 'Paired token', scopes: { default: [] },
      fields: [{ name: 'region', title: 'Region', choices: ['us', 'eu'], default: 'us', hosts: { authHost: { us: 'auth.k.test', eu: 'auth.eu.k.test' } } }],
      auth: [{ kind: 'token', request: { url: 'https://{authHost}/token', body: { app: '{appKey}' } } }],
      http: { baseUrl: 'https://api.k.test/v1', host: ['auth.k.test', 'auth.eu.k.test'] } });
    expect({
      call: await outcome(Promise.resolve().then(() => client(signInOnly, { token, values, fetch: fake.fetch }).json('/me'))),
      refresh: await outcome(refreshGrant(signInOnly, app, 'r', { values, fetch: fake.fetch })),
      revoke: await outcome(revokeGrant(signInOnly, { client: app, get refreshToken() { return input.refreshToken; }, values, fetch: fake.fetch })),
      token: await outcome(requestToken(tokenEntry, { values, secret: {}, get appKey() { reads.push('appKey'); return 'k'; }, fetch: fake.fetch })),
      reads, sent: fake.calls.map(call => call.url),
    }).toEqual({ call: 'sent', refresh: 'TypeError: template_missing: sign-in-only {loginHost}', revoke: 'TypeError: template_missing: sign-in-only {loginHost}',
      token: 'TypeError: template_missing: paired-token {authHost}', reads: ['token', 'appKey'], sent: ['https://api.k.test/v1/me'] });
  });

  /** Typeform's shape: the base chosen, every OAuth 2 URL fixed on another host. */
  const fixedSignIn = defineProvider({ id: 'fixed-sign-in', name: 'Fixed sign-in', scopes: { default: [] },
    fields: [{ name: 'apiHost', title: 'Region', choices: ['api.k.test', 'api.eu.k.test'], default: 'api.k.test' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.k.example/authorize', tokenUrl: 'https://login.k.example/token' }],
    http: { baseUrl: 'https://{apiHost}', host: ['api.k.test', 'api.eu.k.test'] } });

  test('a refresh on fixed OAuth 2 URLs reads no chosen value: it goes to the fixed token URL, and the next call is refused before the token is read', async () => {
    const fake = answering();
    const values = { apiHost: 'evil.test' };
    await refreshGrant(fixedSignIn, { clientId: 'c', clientSecret: 's' }, 'r', { values, fetch: fake.fetch });
    expect(fake.calls.map(call => call.url)).toEqual(['https://login.k.example/token']);
    const { reads, token } = counted();
    await expect(client(fixedSignIn, { token, values, fetch: fake.fetch }).json('/me')).rejects.toThrow(new TypeError('base_host_refused: fixed-sign-in'));
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 1 });
  });

  test.each([
    ['composed into another host', { fields: [{ name: 'region', title: 'Region', choices: ['eu', 'us'] }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.k.test/authorize', tokenUrl: 'https://login.k.test/token' }],
      http: { baseUrl: 'https://api.{region}.k.test', host: '*.k.test' } }],
    ['beside a typed placeholder in one host', { fields: [{ name: 'region', title: 'Region', choices: ['k.test'] }, { name: 'sub', title: 'Subdomain' }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.k.test/authorize', tokenUrl: 'https://login.k.test/token' }],
      http: { baseUrl: 'https://{sub}.{region}', host: '*.k.test' } }],
    ['beside a fixed `http.bases` value', { fields: [{ name: 'region', title: 'Region', choices: ['api.k.test', 'api.eu.k.test'] }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.k.test/authorize', tokenUrl: 'https://login.k.test/token' }],
      revoke: { request: { base: 'auth', method: 'POST', path: '/revoke' } },
      http: { baseUrl: 'https://{region}/v1', host: ['api.k.test', 'api.eu.k.test'], bases: { auth: 'https://api.k.test/auth' } } }],
    // Two fields each filling a host would let one connection mix two regions' hosts.
    ['beside a second field with choices that fills a host', { fields: [{ name: 'region', title: 'Region', choices: ['api.k.test', 'api.eu.k.test'] },
      { name: 'sub', title: 'Sign-in region', choices: ['login.k.test', 'login.eu.k.test'] }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://{sub}/authorize', tokenUrl: 'https://{sub}/token' }],
      http: { baseUrl: 'https://{region}/v1', host: ['api.k.test', 'api.eu.k.test', 'login.k.test', 'login.eu.k.test'] } }],
    ['with its paired host composed into another host', { fields: [{ name: 'region', title: 'Region', choices: ['api.k.test', 'api.eu.k.test'],
      hosts: { sub: { 'api.k.test': 'k.test', 'api.eu.k.test': 'eu.k.test' } } }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.{sub}/authorize', tokenUrl: 'https://login.{sub}/token' }],
      http: { baseUrl: 'https://{region}/v1', host: '*.k.test' } }],
    // An app's entry built without the types: a string is no list of hosts, so the host is typed.
    ['given as a string, not a list', { fields: [{ name: 'region', title: 'Region', choices: 'api.k.test api.eu.k.test' }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.k.example/authorize', tokenUrl: 'https://login.k.example/token' }],
      http: { baseUrl: 'https://{region}', host: '*.k.test' } }],
  ] as const)('a host from a field with choices %s is host_split on every path, nothing read or sent', async (_, shape) => {
    const entry = { id: 'split', name: 'Split', scopes: { default: [] }, ...shape } as Entry;
    const values = { region: 'api.eu.k.test', sub: 'a', host: 'a.k.test' };
    const fake = answering();
    const { reads, client: app, token, input } = counted();
    const refused = new TypeError('host_split: split');
    expect(() => authorizeUrl(entry, { clientId: 'c', redirectUri: 'https://app.test/cb', scopes: [], state: 's', codeChallenge: 'c', values })).toThrow(refused);
    expect(() => client(entry, { token, values, fetch: fake.fetch })).toThrow(refused);
    await expect(refreshGrant(entry, app, 'r', { values, fetch: fake.fetch })).rejects.toThrow(refused);
    await expect(revokeGrant(entry, { get accessToken() { return input.accessToken; }, values, fetch: fake.fetch })).rejects.toThrow(refused);
    await expect(startConnect(entry, { clientId: 'c', redirectUri: 'https://app.test/cb', state: 's', values })).rejects.toThrow(refused);
    await expect(finishConnect(entry, { client: app, get code() { return input.code; }, redirectUri: input.redirectUri, codeVerifier: 'v'.repeat(43),
      values, fetch: fake.fetch, onRevokeFailed: () => undefined })).rejects.toThrow(refused);
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
  });

  test.each([['SLACK.COM', 'base_host_refused'], ['evil.test', 'base_host_refused'], ['slack.com.evil.test', 'base_host_refused'],
    ['127.0.0.1', 'base_host_refused'], ['slack-gov.com:443', 'base_value_invalid'], ['', 'template_missing']])(
    "Slack's request revoke with a stored domain %j is %s before the access token is read, nothing sent", async (domain, code) => {
      const fake = answering();
      const { reads, input } = counted();
      await expect(revokeGrant(slack, { get accessToken() { return input.accessToken; }, values: { domain }, fetch: fake.fetch })).rejects.toThrow(code);
      expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
    });

  test.each(['evil.test', 'b.named.test'])("a request revoke on a fixed `http.bases` value beside a named base host %j is refused before the access token is read", async host => {
    const entry = defineProvider({ ...named, http: { ...named.http, bases: { auth: 'https://login.named.test' } },
      revoke: { request: { base: 'auth', method: 'POST', path: '/revoke' } } });
    const fake = answering();
    const { reads, input } = counted();
    await expect(revokeGrant(entry, { get accessToken() { return input.accessToken; }, values: { host }, fetch: fake.fetch }))
      .rejects.toThrow(new TypeError('base_host_refused: named'));
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
  });

  test("an RFC 7009 revoke resolves its URLs once: a `values` getter that changes after the check sends nowhere else", async () => {
    let reads = 0;
    const values = { get apiHost() { reads++; return reads === 1 ? 'api.k.test' : 'api.eu.k.test'; } };
    const fake = answering();
    const { reads: credentials, input } = counted();
    await revokeGrant(chosen, { client: { clientId: 'c', clientSecret: 's' }, get refreshToken() { return input.refreshToken; }, values, fetch: fake.fetch });
    expect({ urls: fake.calls.map(call => call.url), credentials }).toEqual({ urls: ['https://login.k.test/revoke'], credentials: ['refreshToken'] });
  });

  test('an RFC 7009 revoke with no token builds no client authentication: done, the client secret unread, nothing sent', async () => {
    const fake = answering();
    let reads = 0;
    const app = { clientId: 'c', get clientSecret() { reads++; return ''; } };
    await expect(revokeGrant(hubspot, { refreshToken: null, client: app, fetch: fake.fetch })).resolves.toBeUndefined();
    await expect(revokeGrant(gitlabEntry, { client: app, values: {} as never, fetch: fake.fetch })).rejects.toThrow(new TypeError('template_missing: gitlab {host}'));
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: 0, requests: 0 });
  });

  test("a stored number is no choice, even when its text is one", () => {
    const entry = defineProvider({ id: 'numbered', name: 'Numbered', fields: [{ name: 'port', title: 'Host', choices: ['10'] }],
      auth: [{ kind: 'key' }], http: { baseUrl: 'https://{port}', host: '*' } });
    expect(() => filledBase(entry, { port: 10 })).toThrow(new TypeError('base_host_refused: numbered'));
  });

  test('a revoke given no token is refused when its values are missing, a request revoke and an RFC 7009 one alike', async () => {
    const fake = answering();
    await expect(revokeGrant(slack, { values: {} as never, fetch: fake.fetch })).rejects.toThrow(new TypeError('template_missing: slack {domain}'));
    await expect(revokeGrant(gitlabEntry, { client: { clientId: 'c', clientSecret: 's' }, values: {} as never, fetch: fake.fetch }))
      .rejects.toThrow(new TypeError('template_missing: gitlab {host}'));
    expect(fake.calls).toHaveLength(0);
  });

  test.each(['*.k.test', '*'] as const)("two fields of one name, the first without `choices`, are a typed host (`http.host: %j`): host_split, nothing read or sent", async host => {
    const entry: Entry = { id: 'twice', name: 'Twice', scopes: { default: [] },
      fields: [{ name: 'apiHost', title: 'Host' }, { name: 'apiHost', title: 'Region', choices: ['api.k.test'] }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.k.example/authorize', tokenUrl: 'https://login.k.example/token' }],
      identify: { request: { path: '/me' }, id: 'id' }, http: { baseUrl: 'https://{apiHost}', host } };
    const values = { apiHost: host === '*' ? 'evil.test' : 'other.k.test' };
    const fake = answering();
    const { reads, client: app, token } = counted();
    const refused = new TypeError('host_split: twice');
    expect(() => client(entry, { token, values, fetch: fake.fetch })).toThrow(refused);
    await expect(identifyAccount(entry, { fetch: fake.fetch, token: 't', values })).rejects.toThrow(refused);
    await expect(refreshGrant(entry, app, 'r', { values, fetch: fake.fetch })).rejects.toThrow(refused);
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: [], requests: 0 });
  });
});

/** Stripe's shape: a header says not to retry, on any status. */
const shouldRetry = defineProvider({ id: 'should-retry', name: 'Should retry', auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.should-retry.test/v1', retry: { unless: [{ header: 'stripe-should-retry', equals: 'false' }] } } });

test("HubSpot's daily 429 is reported at once; its secondly one is retried after the default wait", async () => {
  const daily = script(hubspot, () => Response.json({ policyName: 'DAILY' }, { status: 429 }), ok);
  await expect(daily.client.json('/items')).rejects.toMatchObject({ code: 'rate_limited', status: 429 });
  expect(daily.calls).toHaveLength(1);
  const secondly = script(hubspot, () => Response.json({ policyName: 'TEN_SECONDLY_ROLLING' }, { status: 429 }), ok);
  const result = secondly.client.json('/items');
  await vi.advanceTimersByTimeAsync(9999);
  expect(secondly.calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toEqual({ ok: true });
  expect(secondly.calls).toHaveLength(2);
});

test('a 500 that says not to retry is one request, unavailable; one that says true, or nothing, is retried', async () => {
  const no = script(shouldRetry, () => Response.json({}, { status: 500, headers: { 'stripe-should-retry': 'false' } }), ok);
  await expect(no.client.json('/items')).rejects.toMatchObject({ code: 'unavailable', status: 500 });
  expect(no.calls).toHaveLength(1);
  for (const headers of [{ 'stripe-should-retry': 'true' }, {}]) {
    const yes = script(shouldRetry, () => Response.json({}, { status: 500, headers }), ok);
    const result = yes.client.json('/items');
    await vi.advanceTimersByTimeAsync(1000);
    expect(await result).toEqual({ ok: true });
    expect(yes.calls).toHaveLength(2);
  }
});

test('an answer `unless` names carries the wait it states', async () => {
  const fake = script(shouldRetry, () => Response.json({}, { status: 429, headers: { 'stripe-should-retry': 'false', 'retry-after': '1' } }), ok);
  await expect(fake.client.json('/items')).rejects.toMatchObject({ code: 'rate_limited', retryAfterMs: 1000 });
  expect(fake.calls).toHaveLength(1);
});

test("a body `unless` reads that never arrives within timeoutMs is not retried, and is classified by its status", async () => {
  const endless = () => new Response(new ReadableStream({ pull: () => new Promise(() => undefined) }), { status: 429 });
  const slow = { ...hubspot, http: { ...hubspot.http, timeoutMs: 20 } };
  const fake = script(slow, endless, ok);
  const result = fake.client.json('/items').catch((e: unknown) => e);
  await vi.advanceTimersByTimeAsync(60);
  expect(await result).toMatchObject({ code: 'rate_limited', status: 429 });
  expect(fake.calls).toHaveLength(1);
});

test('with `unless`, a network failure is retried as before and a write is never retried', async () => {
  let first = true;
  const fake = fakeFetch([{ url: /https:/, respond: () => { if (first) { first = false; throw new TypeError('fetch failed'); } return ok(); } }]);
  const result = createClient(shouldRetry, { token: () => Promise.resolve('t'), fetch: fake.fetch }).json('/items');
  await vi.advanceTimersByTimeAsync(1000);
  expect(await result).toEqual({ ok: true });
  expect(fake.calls).toHaveLength(2);
  const write = script(shouldRetry, () => Response.json({}, { status: 500 }), ok);
  await expect(write.client.json('/items', { method: 'POST', json: {} })).rejects.toMatchObject({ code: 'unavailable' });
  expect(write.calls).toHaveLength(1);
});

test('hostile: a 401 `unless` names is reported at once: no renewal, no resend, a write included', async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({}, { status: 401, headers: { 'stripe-should-retry': 'false' } }) }]);
  const token = vi.fn((rejected?: string) => Promise.resolve(rejected === undefined ? 't' : 'renewed'));
  await expect(createClient(shouldRetry, { token, fetch: fake.fetch }).json('/items', { method: 'POST', json: {} })).rejects.toMatchObject({ status: 401 });
  expect([token.mock.calls, fake.calls.length]).toEqual([[[]], 1]);
});

test('a 401 `unless` does not name still renews the token and resends, a write included', async () => {
  let first = true;
  const fake = fakeFetch([{ url: /https:/, respond: () => { if (first) { first = false; return Response.json({}, { status: 401 }); } return ok(); } }]);
  const token = vi.fn((rejected?: string) => Promise.resolve(rejected === undefined ? 't' : 'renewed'));
  expect(await createClient(shouldRetry, { token, fetch: fake.fetch }).json('/items', { method: 'POST', json: {} })).toEqual({ ok: true });
  expect([token.mock.calls, fake.calls.map(call => call.headers.authorization)]).toEqual([[[], ['t']], ['Bearer t', 'Bearer renewed']]);
});

/** A key in a plain header beside the secret's, and a tenant identify saves, sent on every later call. */
const tenanted = defineProvider({ id: 'tenanted', name: 'Tenanted', fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiSecret', title: 'API secret', secret: true }],
  auth: [{ kind: 'key', send: { header: 'api-secret' } }], save: { tenantId: 'tenants.0.id' }, identify: { request: { path: '/connections' }, id: 'tenants.0.id' },
  http: { baseUrl: 'https://api.tenanted.test', headers: { 'api-key': '{apiKey}', 'x-tenant': 'tenant-{tenantId}', 'x-fixed': 'v1' } } });
const tenantedClient = (values: Record<string, unknown>, extra: { headers?: Record<string, string> } = {}) => {
  const fake = fakeFetch([{ url: 'https://api.tenanted.test/a', respond: moved('https://api.tenanted.test/b') }, { url: /https:/, respond: ok }]);
  const token = vi.fn(() => Promise.resolve('secret-value'));
  return { ...fake, token, http: createClient(tenanted, { token, fetch: fake.fetch, values, ...extra }) };
};

test.each(['\r', '\n', '\0', 'é', '€'].flatMap(bad => [['apiKey', bad], ['tenantId', bad]]))(
  'hostile: a header value %s holding %j is refused before the token is read, nothing sent', async (name, bad) => {
    const fake = tenantedClient({ apiKey: 'k', tenantId: '1', [name]: `x${bad}y` });
    await expect(fake.http.json('/a')).rejects.toThrow(new TypeError(`header_value_invalid: tenanted {${name}}`));
    expect(fake.token).not.toHaveBeenCalled();
    expect(fake.calls).toHaveLength(0);
  });

test.each([['x-label', 'café-{apiKey}'], ['x-raw', 'v1\r\nx-evil: 1'], ['x-nul', '\0']])(
  "hostile: an app's own entry whose header template %s itself holds %j is refused before the token is read, nothing sent", async (name, template) => {
    const own = defineProvider({ ...tenanted, http: { ...tenanted.http, headers: { [name]: template } } });
    const fake = fakeFetch([{ url: /https:/, respond: ok }]);
    const token = vi.fn(() => Promise.resolve('secret-value'));
    await expect(createClient(own, { token, fetch: fake.fetch, values: { apiKey: 'k', tenantId: '1' } }).json('/a'))
      .rejects.toThrow(new TypeError(`header_value_invalid: tenanted ${name}`));
    expect([token.mock.calls.length, fake.calls.length]).toEqual([0, 0]);
  });

test('a header is filled from a plain field and a saved number, and sent on a same-origin hop too', async () => {
  const fake = tenantedClient({ apiKey: 'k', tenantId: 10254 });
  await fake.http.json('/a');
  expect(fake.calls.map(call => [call.url, call.headers['api-key'], call.headers['x-tenant'], call.headers['x-fixed'], call.headers['api-secret']]))
    .toEqual([['https://api.tenanted.test/a', 'k', 'tenant-10254', 'v1', 'secret-value'], ['https://api.tenanted.test/b', 'k', 'tenant-10254', 'v1', 'secret-value']]);
});

test.each([[{ apiKey: ' ', tenantId: '1' }, 'apiKey'], [{ apiKey: 'k' }, 'tenantId'], [{ apiKey: 'k', tenantId: { id: 1 } }, 'tenantId']])(
  'a header whose value is missing or blank (%j) is template_missing, the token unread and nothing sent', async (values, name) => {
    const fake = tenantedClient(values);
    await expect(fake.http.json('/x')).rejects.toThrow(new TypeError(`template_missing: tenanted {${name}}`));
    expect(fake.token).not.toHaveBeenCalled();
    expect(fake.calls).toHaveLength(0);
  });

test("an app's header of the same name replaces a filled one; nothing replaces the credential", async () => {
  const fake = tenantedClient({ apiKey: 'k', tenantId: '1' }, { headers: { 'x-tenant': 'other', 'api-secret': 'app' } });
  await fake.http.json('/x', { headers: { 'api-key': 'call' } });
  expect([fake.calls[0]?.headers['x-tenant'], fake.calls[0]?.headers['api-key'], fake.calls[0]?.headers['api-secret']]).toEqual(['other', 'call', 'secret-value']);
});

test('identify sends no header naming a saved value, and keeps the value a later call sends', async () => {
  const fake = fakeFetch([{ url: 'https://api.tenanted.test/connections', respond: () => Response.json({ tenants: [{ id: 'abc' }] }) }, { url: /https:/, respond: ok }]);
  const { values } = await identifyAccount(tenanted, { fetch: fake.fetch, token: 'secret-value', values: { apiKey: 'k' } });
  await createClient(tenanted, { token: () => Promise.resolve('secret-value'), fetch: fake.fetch, values }).json('/x');
  expect(fake.calls.map(call => [call.headers['api-key'], call.headers['x-tenant']])).toEqual([['k', undefined], ['k', 'tenant-abc']]);
});

test('hostile: a saved value an identify answer gives holding CR LF is refused on the next call, nothing sent', async () => {
  const fake = fakeFetch([{ url: 'https://api.tenanted.test/connections', respond: () => Response.json({ tenants: [{ id: 'a\r\nx-evil: 1' }] }) }, { url: /https:/, respond: ok }]);
  const { values } = await identifyAccount(tenanted, { fetch: fake.fetch, token: 'secret-value', values: { apiKey: 'k' } });
  const token = vi.fn(() => Promise.resolve('secret-value'));
  await expect(createClient(tenanted, { token, fetch: fake.fetch, values }).json('/x')).rejects.toThrow(new TypeError('header_value_invalid: tenanted {tenantId}'));
  expect([token.mock.calls.length, fake.calls.length]).toEqual([0, 1]);
});

test("a token sign-in's token request carries a plain-field header and no saved one", async () => {
  const tokened = defineProvider({ id: 'tokened', name: 'Tokened', fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiSecret', title: 'Secret', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://api.tokened.test/token', body: { key: '{apiKey}', secret: '{apiSecret}' } } }], save: { tenantId: 'id' },
    identify: { request: { path: '/me' }, id: 'id' }, http: { baseUrl: 'https://api.tokened.test', headers: { 'api-key': '{apiKey}', 'x-tenant': '{tenantId}' } } });
  const fake = fakeFetch([{ url: 'https://api.tokened.test/token', respond: () => Response.json({ access_token: 'tok' }) }, { url: /https:/, respond: ok }]);
  await tokenSource(tokened, { secret: { apiSecret: 's' }, values: { apiKey: 'k', tenantId: 't' }, fetch: fake.fetch })();
  expect(fake.calls.map(call => [call.headers['api-key'], call.headers['x-tenant']])).toEqual([['k', undefined]]);
});

describe('a client reads its values once a call, before the token read', () => {
  const regioned = defineProvider({ id: 'regioned', name: 'Regioned', scopes: { default: [] }, fields: [{ name: 'region', title: 'Region' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.reg.test/a', tokenUrl: 'https://id.reg.test/t', send: { header: 'authorization', value: 'R {region} {token}' } }],
    http: { baseUrl: 'https://api.reg.test' } });
  const answering = () => fakeFetch([{ url: /https:/, respond: () => Response.json({}) }]);

  test('hostile: a request hook that clears a field the credential needs changes nothing its own call sends; the next call reads the values again and is template_missing: one token read and one request', async () => {
    const http = answering();
    const token = vi.fn(() => Promise.resolve('a'));
    const values: Record<string, string> = { region: 'eu' };
    const api = createClient(regioned, { token, values, fetch: http.fetch, beforeRequest: () => { delete values.region; } });
    await api.request('/x');
    await expect(api.request('/y')).rejects.toThrow(new TypeError('template_missing: regioned {region}'));
    expect({ token: token.mock.calls.length, sent: http.calls.map(call => call.headers.authorization) }).toEqual({ token: 1, sent: ['R eu a'] });
  });

  test('hostile: a field whose getter answers once, then nothing, is read once: one token read and one request carrying it', async () => {
    const http = answering();
    const token = vi.fn(() => Promise.resolve('a'));
    let reads = 0;
    const values = { get region() { reads += 1; return reads === 1 ? 'eu' : undefined; } };
    await createClient(regioned, { token, values, fetch: http.fetch }).request('/x');
    expect({ reads, token: token.mock.calls.length, sent: http.calls.map(call => call.headers.authorization) }).toEqual({ reads: 1, token: 1, sent: ['R eu a'] });
  });
});

describe('a header is checked whole, as the transport carries it, before the token is read', () => {
  const regioned = defineProvider({ id: 'regioned', name: 'Regioned', scopes: { default: [] }, fields: [{ name: 'region', title: 'Region' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.reg.test/a', tokenUrl: 'https://id.reg.test/t', send: { header: 'authorization', value: 'R {region} {token}' } }],
    http: { baseUrl: 'https://api.reg.test' } });
  const answering = () => fakeFetch([{ url: /https:/, respond: () => Response.json({}) }]);

  test('a Latin-1 letter in a field the credential header holds is sent unchanged: one token read and one request', async () => {
    const http = answering();
    const token = vi.fn(() => Promise.resolve('a'));
    await createClient(regioned, { token, values: { region: 'Québec' }, fetch: http.fetch }).request('/x');
    expect({ token: token.mock.calls.length, sent: http.calls.map(call => call.headers.authorization) }).toEqual({ token: 1, sent: ['R Québec a'] });
  });

  test('hostile: a field holding a character past U+00FF, which the transport refuses, is header_value_invalid with zero token reads and zero requests', async () => {
    const http = answering();
    const token = vi.fn(() => Promise.resolve('a'));
    await expect(createClient(regioned, { token, values: { region: 'Qu€bec' }, fetch: http.fetch }).request('/x'))
      .rejects.toThrow(new TypeError('header_value_invalid: regioned {region}'));
    expect({ token: token.mock.calls.length, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  test("hostile: an app's own entry whose credential header's own text holds `€` is header_value_invalid with zero token reads and zero requests", async () => {
    const euro = defineProvider({ ...regioned, id: 'euro', fields: [], auth: [{ ...regioned.auth[0], send: { header: 'authorization', value: '€ {token}' } }] });
    const http = answering();
    const token = vi.fn(() => Promise.resolve('a'));
    await expect(createClient(euro, { token, fetch: http.fetch }).request('/x')).rejects.toThrow(new TypeError('header_value_invalid: euro authorization'));
    expect({ token: token.mock.calls.length, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  test.each([['the app', { headers: { 'x-app': '€' } }, {}], ['the call', {}, { headers: { 'x-call': '€' } }]])(
    'hostile: a header %s gives that the transport refuses is request_failed with zero token reads and zero requests', async (_, own, call) => {
      const http = answering();
      const token = vi.fn(() => Promise.resolve('a'));
      await expect(createClient(regioned, { token, values: { region: 'eu' }, fetch: http.fetch, ...own }).request('/x', call))
        .rejects.toThrow(new ProviderHttpError('request_failed', null));
      expect({ token: token.mock.calls.length, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
    });

  test("hostile: a call's header whose getter answers a good value once, then one the transport refuses, is read once: one token read and one request carrying it", async () => {
    const http = answering();
    const token = vi.fn(() => Promise.resolve('a'));
    let reads = 0;
    const headers = { get 'x-call'() { reads += 1; return reads === 1 ? 'ok' : '€'; } };
    await createClient(regioned, { token, values: { region: 'eu' }, fetch: http.fetch }).request('/x', { headers });
    expect({ reads, token: token.mock.calls.length, sent: http.calls.map(call => call.headers['x-call']) }).toEqual({ reads: 1, token: 1, sent: ['ok'] });
  });
});

describe("a download's redirect to another origin", () => {
  beforeEach(() => { vi.useRealTimers(); });
  afterEach(() => { vi.unstubAllGlobals(); });
  const BASE = 'https://api.drive.test/v1';
  const drive = defineProvider({ id: 'drive', name: 'Drive', auth: [{ kind: 'key', send: { header: 'x-auth', value: 'K {token}' } }],
    http: { baseUrl: BASE, headers: { 'x-entry': 'e' } },
    operations: {
      'items.download': { path: '/items/{id}/content', result: 'bytes', params: { id: { in: 'path', type: 'string', required: true },
        'x-call': { in: 'header', type: 'string' } } },
      'items.export': { method: 'POST', kind: 'read', path: '/items/{id}/export', result: 'bytes', params: { id: { in: 'path', type: 'string', required: true },
        format: { in: 'body', type: 'string' } } },
      'items.get': { path: '/items/{id}', params: { id: { in: 'path', type: 'string', required: true } } },
    } });
  const keyQueried = defineProvider({ ...drive, auth: [{ kind: 'key', send: { query: { key: '{token}' } } }] });
  const SIGNED = 'https://signed.files.test/x/b.bin?sig=s1';
  const moved = (location: string, status = 302) => () => new Response(null, { status, headers: { location } });
  const routes = (first: () => Response, ...more: [string, () => Response][]) => fakeFetch([{ url: url => url.origin === new URL(BASE).origin, respond: sequence(first) },
    ...more.map(([origin, respond]) => ({ url: (url: URL) => url.origin === origin, respond })), { url: /./u, respond: () => new Response('bytes') }]);
  const counted = () => { const reads = { token: 0 }; return { reads, token: () => { reads.token += 1; return Promise.resolve('tok'); } }; };

  test('R4: the hop to the other origin is a GET carrying nothing the call set: no credential, no entry, app or call header, no body; one token read, two requests', async () => {
    const { reads, token } = counted();
    const fake = routes(moved(SIGNED));
    const api = client(drive, { token, fetch: fake.fetch, headers: { 'x-app': 'a' } });
    await expect((await api.items.download({ id: 'i1', 'x-call': 'c' })).text()).resolves.toBe('bytes');
    expect({ ...reads, sent: fake.calls.map(call => [call.method, call.url, call.headers['x-auth'], call.headers['x-entry'], call.headers['x-app'], call.headers['x-call']]) })
      .toEqual({ token: 1, sent: [['GET', `${BASE}/items/i1/content`, 'K tok', 'e', 'a', 'c'], ['GET', SIGNED, undefined, undefined, undefined, undefined]] });
    expect(Object.keys(fake.calls[1]?.headers ?? {}).filter(name => name !== 'accept')).toEqual([]);
  });

  test('R4: a POST download answered 303 or 302 is followed to the other origin as a bodiless GET; a query credential is not set on that hop: one token read each', async () => {
    const { reads, token } = counted();
    for (const status of [303, 302]) {
      const fake = routes(moved(SIGNED, status));
      await client(drive, { token, fetch: fake.fetch }).items.export({ id: 'i1', format: 'pdf' });
      expect(fake.calls.map(call => [call.method, call.url, call.body])).toEqual([['POST', `${BASE}/items/i1/export`, '{"format":"pdf"}'], ['GET', SIGNED, '']]);
    }
    const fake = routes(moved(SIGNED));
    await client(queried, { token, fetch: fake.fetch }).items.download({ id: 'i1' });
    expect({ ...reads, sent: fake.calls.map(call => call.url) }).toEqual({ token: 3, sent: [`${BASE}/items/i1/content?key=tok`, SIGNED] });
  });

  test.each([['http://signed.files.test/x', 302], ['https://u:p@signed.files.test/x', 302], [SIGNED, 307], [SIGNED, 308]] as const)(
    'R5, hostile: a download moved to %s (%i) is request_failed redirect_refused, the hop never sent: one token read, one request', async (location, status) => {
      const { reads, token } = counted();
      const fake = routes(moved(location, status));
      const api = client(drive, { token, fetch: fake.fetch });
      const call = status === 302 ? api.items.download({ id: 'i1' }) : api.items.export({ id: 'i1' });
      await expect(call).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
      expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 1 });
    });

  test('R5, hostile: with no fetch of its own, the hop goes through the address guard: one to localhost, a name resolving to loopback, is address_blocked by its lookup, never dialled, one request', async () => {
    const { reads, token } = counted();
    const global = routes(moved('https://localhost/latest/meta-data/'));
    vi.stubGlobal('fetch', global.fetch);
    await expect(client(drive, { token }).items.download({ id: 'i1' })).rejects.toThrow(new ProviderHttpError('request_failed', null, 'address_blocked'));
    expect({ ...reads, requests: global.calls.map(call => call.url) }).toEqual({ token: 1, requests: [`${BASE}/items/i1/content`] });
  });

  test.each(['https://169.254.169.254/latest/', 'https://10.0.0.1/b', 'https://[::1]/b'])(
    "R5, hostile: with the app's own fetch, a download moved to the address %s is address_blocked, the hop never sent: one token read, one request", async location => {
      const { reads, token } = counted();
      const fake = routes(moved(location));
      await expect(client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' })).rejects.toThrow(new ProviderHttpError('request_failed', null, 'address_blocked'));
      expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 1 });
    });

  // A Basic sign-in never sends the token alone: `basic: ['{token}', '']` sends base64('tok:'), `['u', '{token}']` base64('u:tok').
  const basic = defineProvider({ ...drive, auth: [{ kind: 'key', send: { basic: ['{token}', ''] } }] });
  const paired = defineProvider({ ...drive, auth: [{ kind: 'key', send: { basic: ['u', '{token}'] } }] });
  test.each([['tok:', 'https://signed.files.test/x?auth=dG9rOg=='], ['tok:', 'https://signed.files.test/dG9rOg==/x'],
    ['tok:', 'https://signed.files.test/x?auth=dG9rOg%3D%3D'], ['tok:', 'https://signed.files.test/x?h=Basic%20dG9rOg%3D%3D'],
    ['tok:', 'https://signed.files.test/x?auth=DG9ROG=='], ['tok:', 'https://signed.files.test/x#dG9rOg=='], ['u:tok', 'https://signed.files.test/x?a=dTp0b2s']])(
    'R4, hostile: a Basic download of %s moved to another origin by a Location holding the value it sent (%s) is redirect_refused, nothing sent there: one token read, one request', async (pair, location) => {
      const entry = pair === 'tok:' ? basic : paired;
      const { reads, token } = counted();
      const fake = routes(moved(location));
      await expect(client(entry, { token, fetch: fake.fetch }).items.download({ id: 'i1' })).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
      expect({ ...reads, requests: fake.calls.map(call => call.headers.authorization) }).toEqual({ token: 1, requests: [entry === basic ? 'Basic dG9rOg==' : 'Basic dTp0b2s='] });
    });

  // A credential holding a percent escape, a `+` or surrounding whitespace, echoed raw, encoded again, decoded, in
  // another hex case, or as `Headers` and the URL serializer sent it: each form is compared as sent.
  const plain = defineProvider({ ...drive, auth: [{ kind: 'key', send: { header: 'x-auth' } }] });
  const queried = defineProvider({ ...drive, auth: [{ kind: 'key', send: { query: { key: '{token}' } } }] });
  const sending = { 'a header': drive, 'a bare header': plain, 'a query': keyQueried } as const;
  test.each([['a header', 'a%2Fb', 'a%2Fb'], ['a header', 'a%2Fb', 'a%252Fb'], ['a header', 'a%2Fb', 'a/b'], ['a header', 'a%25b', 'a%25b'], ['a header', 'a%25b', 'a%b'],
    ['a header', 'a+b', 'a+b'], ['a header', 'a+b', 'a%2Bb'], ['a header', 'a%2fb', 'a%2Fb'], ['a header', 'a%2Fb', 'A%2fB'], ['a header', 'a b', 'a+b'], ['a bare header', ' tok3n ', 'tok3n'], ['a bare header', '\ttok3n\t', 'tok3n'],
    ['a query', 'a b', 'a+b'], ['a query', 'a b', 'a%20b'], ['a query', 'a+b', 'a%2Bb'], ['a query', 'a/b', 'a%2Fb'], ['a query', 'a%2Fb', 'a%252Fb']] as const)(
    "R4, hostile: a download sending its credential in %s as %j, moved away by a Location holding %j, is redirect_refused, nothing sent there: one token read, one request", async (place, value, held) => {
      const entry = sending[place];
      const reads = { token: 0 };
      const token = () => { reads.token += 1; return Promise.resolve(value); };
      const fake = routes(moved(`https://signed.files.test/x?t=${held}`));
      await expect(client(entry, { token, fetch: fake.fetch }).items.download({ id: 'i1' })).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
      expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 1 });
    });

  // A credential holding non-ASCII text, with and without an escape, echoed raw (a header's text is one byte a
  // character: its UTF-8 bytes, or the one byte a header carried each character in), as a URL encodes it (UTF-8, in
  // either hex case), encoded twice, and as its one-byte form encoded: each is compared as the bytes it stands for.
  const lowerHex = (text: string) => text.replace(/%[0-9A-F]{2}/gu, escape => escape.toLowerCase());
  const oneByte = (value: string) => /^[\0-\xff]*$/u.test(value);
  const latin1 = (text: string) => [...Buffer.from(text, 'latin1')].map(byte => `%${byte.toString(16).padStart(2, '0')}`).join('');
  const wide = ['clé', 'clé%2Fx', '秘密', '秘密%2Fx', '🔑key', '🔑%2Fkey'];
  const echoes = (value: string) => [['raw, its UTF-8 bytes', Buffer.from(value, 'utf8').toString('latin1')], ['UTF-8 encoded', encodeURIComponent(value)],
    ['UTF-8 encoded, lower hex', lowerHex(encodeURIComponent(value))], ['encoded twice', encodeURIComponent(encodeURIComponent(value))],
    ['in upper case, raw', Buffer.from(value.toUpperCase(), 'utf8').toString('latin1')], ['in upper case, UTF-8 encoded', encodeURIComponent(value.toUpperCase())],
    ['in upper case, beside a byte that is no UTF-8', `${encodeURIComponent(value.toUpperCase())}&x=%FF`],
    ...oneByte(value) ? [['raw, one byte a character', value], ['its one-byte form encoded', latin1(value)]] : [],
    // A case variant in the one-byte reading: Latin-1's capitals (`É` is 0xC9 there, `é` 0xE9), the whole value or its
    // non-ASCII letters alone, raw, encoded and encoded twice.
    ...[value.toUpperCase(), value.replace(/[^\0-\x7f]/gu, letter => letter.toUpperCase())].filter(upper => oneByte(value) && oneByte(upper)).flatMap(upper => [
      [`as ${upper}, raw, one byte a character`, upper], [`as ${upper}, its one-byte form encoded`, latin1(upper)],
      [`as ${upper}, its one-byte form encoded, lower hex`, lowerHex(latin1(upper))], [`as ${upper}, its one-byte form encoded twice`, encodeURIComponent(latin1(upper))]])] as [string, string][];
  test.each(Object.keys(sending).flatMap(place => wide.filter(value => place === 'a query' || oneByte(value))
    .flatMap(value => echoes(value).map(([how, held]) => [place, value, how, held] as const))))(
    "R4, hostile: a download sending its credential in %s as %j, moved away by a Location holding it %s (%s), is redirect_refused, nothing sent there: one token read, one request", async (place, value, _how, held) => {
      const reads = { token: 0 };
      const token = () => { reads.token += 1; return Promise.resolve(value); };
      const fake = routes(moved(`https://signed.files.test/x?t=${held}`));
      await expect(client(sending[place as keyof typeof sending], { token, fetch: fake.fetch }).items.download({ id: 'i1' }))
        .rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
      expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 1 });
    });

  test("R4, hostile: an invalid escape is kept as its bytes, never thrown on: a credential holding `%zz` or a lone `%` moved by a Location holding it encoded is redirect_refused, one request; a Location holding them beside none of the forms is followed, two: one token read each", async () => {
    for (const [value, location, refused] of [['k%zz1', 'https://signed.files.test/x?t=k%25zz1', true], ['k1%', 'https://signed.files.test/x?t=K1%2525', true],
      ['tok3n', 'https://signed.files.test/x?t=%zz%&u=%', false]] as const) {
      const reads = { token: 0 };
      const token = () => { reads.token += 1; return Promise.resolve(value); };
      const fake = routes(moved(location));
      const download = client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' });
      if (refused) await expect(download).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
      else await expect((await download).text()).resolves.toBe('bytes');
      expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: refused ? 1 : 2 });
    }
  });

  test('R4: a Location holding none of the forms sent is followed, a credential that is whitespace or an escape of it alone included: one token read, two requests each', async () => {
    for (const [entry, value, location] of [[drive, 'a%2Fb', 'https://signed.files.test/x?t=a%2Fc'], [plain, 'tok3n', 'https://signed.files.test/x?t=tok3m'],
      [keyQueried, 'a b', 'https://signed.files.test/x?t=a-b'], [plain, 'tokEn', 'https://signed.files.test/x?t=tok%C9n&u=tok%E9n']] as const) {
      const fake = routes(moved(location));
      await expect((await client(entry, { token: value, fetch: fake.fetch }).items.download({ id: 'i1' })).text()).resolves.toBe('bytes');
      expect(fake.calls).toHaveLength(2);
    }
  });

  test('R4: a Location holding a Basic value this request did not send is followed: a header sign-in moved by base64(tok:), a Basic one by another pair: one token read, two requests each', async () => {
    const { reads, token } = counted();
    for (const [entry, location] of [[drive, 'https://signed.files.test/x?auth=dG9rOg=='], [basic, 'https://signed.files.test/x?auth=b3RoZXI6']] as const) {
      const fake = routes(moved(location));
      await expect((await client(entry, { token, fetch: fake.fetch }).items.download({ id: 'i1' })).text()).resolves.toBe('bytes');
      expect(fake.calls.map(call => call.url)).toEqual([`${BASE}/items/i1/content`, location]);
    }
    expect(reads).toEqual({ token: 2 });
  });

  // The redirect space's cells a Basic sign-in changed: each download status that follows a hop away, a GET download and
  // a POST one, the app's fetch and the library's, moved by a Location holding base64('tok:'): none sends it away.
  test.each([[301, 'download'], [302, 'download'], [303, 'download'], [307, 'download'], [308, 'download'], [301, 'export'], [302, 'export'], [303, 'export']] as const)(
    "R4, hostile: a Basic %i of a %s moved away by a Location holding the Basic value is redirect_refused with the app's fetch and the library's: one token read, one request each", async (status, call) => {
      const { reads, token } = counted();
      const fake = routes(moved('https://signed.files.test/x?auth=dG9rOg==', status));
      const run = (api: ReturnType<typeof client<typeof basic>>) => (call === 'download' ? api.items.download({ id: 'i1' }) : api.items.export({ id: 'i1' }));
      await expect(run(client(basic, { token, fetch: fake.fetch }))).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
      vi.stubGlobal('fetch', fake.fetch);
      await expect(run(client(basic, { token }))).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
      expect({ ...reads, hosts: fake.calls.map(sent => new URL(sent.url).host) }).toEqual({ token: 2, hosts: ['api.drive.test', 'api.drive.test'] });
    });

  test("R5: the app's own fetch carries the hop: a second origin it serves answers the bytes, two requests", async () => {
    const fake = routes(moved(SIGNED));
    await expect((await client(drive, { token: 'tok', fetch: fake.fetch }).items.download({ id: 'i1' })).text()).resolves.toBe('bytes');
    expect(fake.calls.map(call => call.url)).toEqual([`${BASE}/items/i1/content`, SIGNED]);
  });

  test('R6: once a hop has left the origin, a redirect back to the base carries no credential: one token read, three requests', async () => {
    const { reads, token } = counted();
    const fake = fakeFetch([{ url: `${BASE}/items/i1/raw`, respond: () => new Response('back') }, { url: `${BASE}/items/i1/content`, respond: moved(SIGNED) },
      { url: /signed\.files/u, respond: moved(`${BASE}/items/i1/raw`) }]);
    await expect((await client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' })).text()).resolves.toBe('back');
    expect({ ...reads, sent: fake.calls.map(call => [call.url, call.headers['x-auth'], call.headers['x-entry']]) })
      .toEqual({ token: 1, sent: [[`${BASE}/items/i1/content`, 'K tok', 'e'], [SIGNED, undefined, undefined], [`${BASE}/items/i1/raw`, undefined, undefined]] });
  });

  test('the hops count toward five, the sixth answered as the other host answered it: one token read, six requests', async () => {
    const { reads, token } = counted();
    const far = fakeFetch([{ url: /./u, respond: sequence(moved(SIGNED), moved(SIGNED), moved(SIGNED), moved(SIGNED), moved(SIGNED), moved(SIGNED)) }]);
    await expect(client(drive, { token, fetch: far.fetch }).items.download({ id: 'i1' }))
      .rejects.toMatchObject({ code: 'request_failed', status: 302, detail: 'redirect_host_answered' });
    expect({ ...reads, requests: far.calls.length }).toEqual({ token: 1, requests: 6 });
  });

  test.each([401, 403, 404, 429, 503])(
    "hostile: a %i the other host of a download's hop answers is request_failed redirect_host_answered, never the provider's code, never renewed, waited on or sent again: one token read, two requests", async status => {
      const { reads, token } = counted();
      const retrying = defineProvider({ ...drive, http: { ...drive.http, retry: { limit: 2 } },
        operations: { 'items.download': { ...drive.operations['items.download'], notFound: 'null' } } });
      const fake = routes(moved(SIGNED), ['https://signed.files.test', () => Response.json({ error: 'tok' }, { status, headers: { 'retry-after': '0' } })]);
      const error: unknown = await client(retrying, { token, fetch: fake.fetch }).items.download({ id: 'i1' }).then(() => 'answered', (thrown: unknown) => thrown);
      expect(error).toEqual(new ProviderHttpError('request_failed', status, 'redirect_host_answered'));
      expect({ ...reads, requests: fake.calls.map(call => call.url) }).toEqual({ token: 1, requests: [`${BASE}/items/i1/content`, SIGNED] });
    });

  test("hostile: a transport failure on the other host's hop is request_failed redirect_host_answered, never the provider unavailable, never sent again: one token read, two requests", async () => {
    const { reads, token } = counted();
    const retrying = defineProvider({ ...drive, http: { ...drive.http, retry: { limit: 2 } } });
    const fake = routes(moved(SIGNED), ['https://signed.files.test', () => { throw new TypeError('fetch failed'); }]);
    const error: unknown = await client(retrying, { token, fetch: fake.fetch }).items.download({ id: 'i1' }).then(() => 'answered', (thrown: unknown) => thrown);
    expect(error).toEqual(new ProviderHttpError('request_failed', null, 'redirect_host_answered'));
    expect({ ...reads, requests: fake.calls.map(call => call.url) }).toEqual({ token: 1, requests: [`${BASE}/items/i1/content`, SIGNED] });
  });

  test.each([['a TypeError of its own', new TypeError('weird')], ['an Error', new Error('boom')], ['a string', 'refused'], ['undefined', undefined]] as [string, unknown][])(
    "hostile: an app's fetch rejecting the other host's hop with %s is request_failed redirect_host_answered, never sent again: one token read, two requests", async (_, thrown) => {
      const { reads, token } = counted();
      const retrying = defineProvider({ ...drive, http: { ...drive.http, retry: { limit: 2 } } });
      const fake = routes(moved(SIGNED), ['https://signed.files.test', () => { throw thrown; }]);
      const error: unknown = await client(retrying, { token, fetch: fake.fetch }).items.download({ id: 'i1' }).then(() => 'answered', (caught: unknown) => caught);
      expect(error).toEqual(new ProviderHttpError('request_failed', null, 'redirect_host_answered'));
      expect({ ...reads, requests: fake.calls.map(call => call.url) }).toEqual({ token: 1, requests: [`${BASE}/items/i1/content`, SIGNED] });
    });

  test.each([404, 200, 500])(
    "hostile: an app's fetch rejecting the other host's hop with the HTTP dependency's own error around a %i is that hop's failure, no status, never the answer: one token read, two requests", async status => {
      const { reads, token } = counted();
      const thrown = new HTTPError(new Response('tok', { status }), new Request(SIGNED), {} as ConstructorParameters<typeof HTTPError>[2]);
      const fake = routes(moved(SIGNED), ['https://signed.files.test', () => { throw thrown; }]);
      const error: unknown = await client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' }).then(() => 'answered', (caught: unknown) => caught);
      expect(error).toEqual(new ProviderHttpError('request_failed', null, 'redirect_host_answered'));
      expect({ ...reads, requests: fake.calls.map(call => call.url) }).toEqual({ token: 1, requests: [`${BASE}/items/i1/content`, SIGNED] });
    });

  // Values whose own code throws when read: the engine decides what a rejection is without running any of it.
  const revoked = () => { const { proxy, revoke } = Proxy.revocable({}, {}); revoke(); return proxy; };
  const trap = () => { throw new TypeError('read'); };
  test.each([['a revoked Proxy', revoked], ['an error whose name, message, constructor and detail getters throw', () => Object.create(ProviderHttpError.prototype,
    Object.fromEntries(['name', 'message', 'constructor', 'detail', 'code'].map(key => [key, { get: trap }]))) as unknown],
  ['an object whose prototype is a Proxy that throws', () => Object.create(new Proxy({}, { getPrototypeOf: trap, get: trap })) as unknown],
  ['a symbol', () => Symbol('rejected')], ['null', () => null]] as [string, () => unknown][])(
    "hostile: an app's fetch rejecting the other host's hop with %s is request_failed redirect_host_answered, none of its code run: one token read, two requests", async (_, make) => {
      const { reads, token } = counted();
      const fake = routes(moved(SIGNED), ['https://signed.files.test', () => { throw make(); }]);
      const error: unknown = await client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' }).then(() => 'answered', (caught: unknown) => caught);
      expect(error).toEqual(new ProviderHttpError('request_failed', null, 'redirect_host_answered'));
      expect({ ...reads, requests: fake.calls.map(call => call.url) }).toEqual({ token: 1, requests: [`${BASE}/items/i1/content`, SIGNED] });
    });

  test("an app's fetch answering the other host's hop with a 404 keeps that status: one token read, two requests", async () => {
    const { reads, token } = counted();
    const fake = routes(moved(SIGNED), ['https://signed.files.test', () => new Response('gone', { status: 404 })]);
    await expect(client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' })).rejects.toThrow(new ProviderHttpError('request_failed', 404, 'redirect_host_answered'));
    expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 2 });
  });

  test.each([['a plain object', () => ({ status: 200 })], ['a returned Error', () => new Error('x')], ['a Map', () => new Map()]] as [string, () => unknown][])(
    "hostile: an app's fetch answering the other host's hop with %s is invalid_response with no status, as on every call, never the hop's failure: one token read, two requests", async (_, answer) => {
      const { reads, token } = counted();
      const fake = routes(moved(SIGNED), ['https://signed.files.test', () => answer() as Response]);
      const error: unknown = await client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' }).then(() => 'answered', (caught: unknown) => caught);
      expect(error).toEqual(new ProviderHttpError('invalid_response', null));
      expect({ ...reads, requests: fake.calls.map(call => call.url) }).toEqual({ token: 1, requests: [`${BASE}/items/i1/content`, SIGNED] });
    });

  test("hostile: the other host's address refused by the guard stays address_blocked, one the app's fetch makes up is the hop's failure, and a caller's abort on that hop stays unavailable whatever the fetch rejects with, as any call's abort: one token read, two requests each", async () => {
    const { reads, token } = counted();
    const blocked = routes(moved(SIGNED), ['https://signed.files.test', () => { throw guard.refusal(); }]);
    await expect(client(drive, { token, fetch: blocked.fetch }).items.download({ id: 'i1' })).rejects.toThrow(new ProviderHttpError('request_failed', null, 'address_blocked'));
    const forged = routes(moved(SIGNED), ['https://signed.files.test', () => { throw new ProviderHttpError('request_failed', null, 'address_blocked'); }]);
    await expect(client(drive, { token, fetch: forged.fetch }).items.download({ id: 'i1' })).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_host_answered'));
    const calls = [];
    for (const rejected of [(signal: AbortSignal) => signal.reason as unknown, () => revoked(), () => null]) {
      const controller = new AbortController();
      const aborted = routes(moved(SIGNED), ['https://signed.files.test', () => { controller.abort(); throw rejected(controller.signal); }]);
      await expect(client(drive, { token, fetch: aborted.fetch }).items.download({ id: 'i1' }, { signal: controller.signal })).rejects.toMatchObject({ code: 'unavailable', status: null });
      calls.push(aborted.calls.length);
    }
    expect({ ...reads, requests: [blocked.calls.length, forged.calls.length, ...calls] }).toEqual({ token: 5, requests: [2, 2, 2, 2, 2] });
  });

  test.each([['the HTTP dependency\'s own error around a 404', () => new HTTPError(new Response('tok', { status: 404 }), new Request(SIGNED), {} as ConstructorParameters<typeof HTTPError>[2])],
    ['a revoked Proxy', revoked], ['an object whose getters throw', () => Object.create(null, Object.fromEntries(['name', 'message', 'response', 'status'].map(key => [key, { get: trap }]))) as unknown],
    ['a string', () => 'stopped'], ['undefined', () => undefined]] as [string, () => unknown][])(
    "hostile: a caller's abort on the other host's hop whose reason is %s, the hop's fetch rejecting with that same value, is the caller's abort, unavailable with no status: one token read, two requests", async (_, make) => {
      const { reads, token } = counted();
      const controller = new AbortController();
      const reason = make();
      const fake = routes(moved(SIGNED), ['https://signed.files.test', () => { controller.abort(reason); throw reason; }]);
      const error: unknown = await client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' }, { signal: controller.signal }).then(() => 'answered', (caught: unknown) => caught);
      expect(error).toEqual(new ProviderHttpError('unavailable', null));
      expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 2 });
    });

  // A reason of the HTTP dependency's own error type is read by it as an answer, so that answer's `data` is the caller's.
  const reasonAround = (data: unknown) => Object.assign(new HTTPError(new Response(null, { status: 404 }), new Request(SIGNED), {} as ConstructorParameters<typeof HTTPError>[2]), { data });
  test("hostile: a caller's abort on the other host's hop whose reason is the HTTP dependency's own error around a status, its data a Response, is unavailable with no status, that unrelated body never cancelled and still readable: one token read, two requests", async () => {
    const { reads, token } = counted();
    const controller = new AbortController();
    let cancels = 0;
    const unrelated = new Response(new ReadableStream({ start(stream) { stream.enqueue(new TextEncoder().encode('theirs')); stream.close(); }, cancel() { cancels += 1; } }));
    const reason = reasonAround(unrelated);
    const fake = routes(moved(SIGNED), ['https://signed.files.test', () => { controller.abort(reason); throw reason; }]);
    const error: unknown = await client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' }, { signal: controller.signal }).then(() => 'answered', (caught: unknown) => caught);
    expect(error).toEqual(new ProviderHttpError('unavailable', null));
    expect({ cancels, text: await unrelated.text().catch(() => 'cancelled'), ...reads, requests: fake.calls.length }).toEqual({ cancels: 0, text: 'theirs', token: 1, requests: 2 });
  });

  test("hostile: a caller's abort of the call itself whose reason is the HTTP dependency's own error around a 404, the fetch rejecting with it, is unavailable, never read as that 404: one token read, one request", async () => {
    const { reads, token } = counted();
    const controller = new AbortController();
    const reason = reasonAround(undefined);
    const fake = routes(() => { controller.abort(reason); throw reason; });
    const error: unknown = await client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' }, { signal: controller.signal }).then(() => 'answered', (caught: unknown) => caught);
    expect(error).toEqual(new ProviderHttpError('unavailable', null));
    expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 1 });
  });

  test.each([['a revoked Proxy', revoked], ['an object whose prototype traps and getters throw', () => Object.create(new Proxy({}, { getPrototypeOf: trap, get: trap, has: trap }),
    Object.fromEntries(['body', 'constructor', 'status'].map(key => [key, { get: trap }]))) as unknown]] as [string, () => unknown][])(
    "hostile: a caller's abort on the other host's hop whose reason is the HTTP dependency's own error around a status, its data %s, is unavailable, never a TypeError: one token read, two requests", async (_, make) => {
      const { reads, token } = counted();
      const controller = new AbortController();
      const reason = reasonAround(make());
      const fake = routes(moved(SIGNED), ['https://signed.files.test', () => { controller.abort(reason); throw reason; }]);
      const error: unknown = await client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' }, { signal: controller.signal }).then(() => 'answered', (caught: unknown) => caught);
      expect(error).toEqual(new ProviderHttpError('unavailable', null));
      expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 2 });
    });

  test("hostile: a caller's abort made as the other host's 2xx is handed over, once the HTTP dependency has answered, is the caller's abort, unavailable with no status, that body cancelled once: one token read, two requests", async () => {
    const { reads, token } = counted();
    const controller = new AbortController();
    let cancels = 0;
    const fake = routes(moved(SIGNED), ['https://signed.files.test', () => {
      const answer = new Response(new ReadableStream({ cancel() { cancels += 1; } }));
      const { headers } = answer;
      let read = 0;
      // The first read makes the copy the HTTP dependency is handed; the second is the hand-over, after it has answered.
      Object.defineProperty(answer, 'headers', { get: () => { if (++read === 2) controller.abort(); return headers; } });
      return answer;
    }]);
    await expect(client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' }, { signal: controller.signal })).rejects.toEqual(new ProviderHttpError('unavailable', null));
    expect({ cancels, ...reads, requests: fake.calls.length }).toEqual({ cancels: 1, token: 1, requests: 2 });
  });

  test("hostile: a caller's abort already made when the redirect away arrives sends nothing to the other host: one token read, one request", async () => {
    const { reads, token } = counted();
    const controller = new AbortController();
    const reason = new HTTPError(new Response('tok', { status: 404 }), new Request(SIGNED), {} as ConstructorParameters<typeof HTTPError>[2]);
    // Aborted as the engine reads the redirect's Location, once the provider's hop has answered and before the next starts:
    // the engine reads the copy it made of the answer's headers, so it is watched on every Headers.
    const fake = routes(moved(SIGNED));
    const get = Object.getOwnPropertyDescriptor(Headers.prototype, 'get')?.value as Headers['get'];
    const watched = vi.spyOn(Headers.prototype, 'get').mockImplementation(function (this: Headers, name: string) {
      if (name === 'location') controller.abort(reason);
      return get.call(this, name);
    });
    await expect(client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' }, { signal: controller.signal }).finally(() => { watched.mockRestore(); }))
      .rejects.toMatchObject({ code: 'unavailable', status: null });
    expect({ ...reads, requests: fake.calls.map(call => call.url) }).toEqual({ token: 1, requests: [`${BASE}/items/i1/content`] });
  });

  test("a caller's abort after the other host's body was handed over stops that body: one token read, two requests", async () => {
    const { reads, token } = counted();
    const controller = new AbortController();
    const fake = routes(moved(SIGNED), ['https://signed.files.test', () => new Response('unused')]);
    const fetch: typeof globalThis.fetch = async (input, init) => {
      const request = new Request(input, init);
      if (new URL(request.url).origin === new URL(BASE).origin) return fake.fetch(input, init);
      await fake.fetch(input, init);
      return new Response(new ReadableStream({ start(stream) {
        stream.enqueue(new TextEncoder().encode('bytes'));
        request.signal.addEventListener('abort', () => { stream.error(request.signal.reason); });
      } }));
    };
    const answer = await client(drive, { token, fetch }).items.download({ id: 'i1' }, { signal: controller.signal });
    const reader = answer.body?.getReader();
    expect(Buffer.from((await reader?.read())?.value ?? []).toString()).toBe('bytes');
    const reason = new Error('stopped by the app');
    controller.abort(reason);
    await expect(reader?.read()).rejects.toBe(reason);
    expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 2 });
  });

  /** A fetch whose other host's body sends `bytes` and stays open until that hop's signal aborts, which errors it. It
   * holds each request it makes from the one it is handed, as a transport holds its own while a body is live; that
   * request follows the signal of the one it was handed only while that one lives, as the platform's does. */
  const held = () => {
    const fake = routes(moved(SIGNED));
    const made: Request[] = [];
    const fetch: typeof globalThis.fetch = async (input, init) => {
      const request = new Request(input, init);
      made.push(request);
      const answer = await fake.fetch(input, init);
      if (new URL(request.url).origin === new URL(BASE).origin) return answer;
      return new Response(new ReadableStream({ start(stream) {
        stream.enqueue(new TextEncoder().encode('bytes'));
        request.signal.addEventListener('abort', () => { stream.error(request.signal.reason); });
      } }));
    };
    return { fetch, calls: fake.calls };
  };
  /** Whether a handed-over body is stopped: its next read rejects, or is still open 50 ms later. */
  const stopped = (reader: ReadableStreamDefaultReader<Uint8Array> | undefined) => Promise.race([
    reader?.read().then(() => 'read', () => 'stopped'), new Promise(resolve => { setTimeout(() => { resolve('open'); }, 50); })]);
  /** The signals the HTTP dependency was handed for the other host's hops. */
  const away = () => handed.filter(call => new URL(call.url).origin !== new URL(BASE).origin).map(call => call.signal);

  test.each([1, 12, 100])(
    "hostile: %i downloads through a hop away on one caller's signal, each body read to its end, leave the signal's listeners as they were and no warning: one token read, two requests a download", async count => {
      const { reads, token } = counted();
      const fake = routes(moved(SIGNED));
      const warnings: Error[] = [];
      const warned = (warning: Error) => { warnings.push(warning); };
      process.on('warning', warned);
      const controller = new AbortController();
      const before = getEventListeners(controller.signal, 'abort').length;
      const api = client(drive, { token, fetch: fake.fetch });
      for (let index = 0; index < count; index++) await expect((await api.items.download({ id: 'i1' }, { signal: controller.signal })).text()).resolves.toBe('bytes');
      await new Promise(resolve => { setTimeout(resolve, 10); });
      process.off('warning', warned);
      expect({ listeners: getEventListeners(controller.signal, 'abort').length, warnings, ...reads, requests: fake.calls.length })
        .toEqual({ listeners: before, warnings: [], token: 1, requests: 2 * count });
    });

  test("every hop of a download, the provider's and the other host's, is handed the caller's own signal, and a call with no signal none: one token read, two requests a download", async () => {
    const { reads, token } = counted();
    const fake = routes(moved(SIGNED));
    const api = client(drive, { token, fetch: fake.fetch });
    const controller = new AbortController();
    handed.length = 0;
    for (const signal of [controller.signal, undefined]) await (await api.items.download({ id: 'i1' }, signal && { signal })).text();
    expect({ handed: handed.map(call => call.signal === controller.signal ? 'caller' : call.signal === undefined ? 'none' : 'other'), away: away().length, ...reads, requests: fake.calls.length })
      .toEqual({ handed: ['caller', 'caller', 'none', 'none'], away: 2, token: 1, requests: 4 });
  });

  /** Full collections, each followed by turns of the event loop for the finalizers they queue. A test empties `handed`
   * first: that record of what the HTTP dependency was handed holds those signals. */
  const collect = async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void;
    for (let turn = 0; turn < 6; turn++) {
      gc();
      await new Promise(resolve => { setImmediate(resolve); });
    }
  };

  // Collected for real: the platform frees what nothing holds, so what keeps an abort on its way must be held by what
  // the caller holds, the body. A full collection frees every object unreachable at that moment, so these are certain.
  test.each([['a signal the caller keeps', (controller: AbortController) => controller.signal],
    ['a composite the caller does not keep', (controller: AbortController) => AbortSignal.any([controller.signal])],
    ['a composite with a timeout the caller does not keep', (controller: AbortController) => AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)])]] as [string, (controller: AbortController) => AbortSignal][])(
    "a caller's abort stops a body handed over from a hop away after collections, through %s: one token read, two requests", async (_, signalOf) => {
      const { reads, token } = counted();
      const { fetch, calls } = held();
      const controller = new AbortController();
      const reader = (await client(drive, { token, fetch }).items.download({ id: 'i1' }, { signal: signalOf(controller) })).body?.getReader();
      handed.length = 0;
      await reader?.read();
      await collect();
      controller.abort();
      expect(await stopped(reader)).toBe('stopped');
      expect({ ...reads, requests: calls.length }).toEqual({ token: 1, requests: 2 });
    });

  test("a caller's abort stops a body the provider's own hop handed over, after collections: one token read, one request", async () => {
    const { reads, token } = counted();
    const made: Request[] = []; // held, as `held` holds its own
    const fetch: typeof globalThis.fetch = (input, init) => {
      const request = new Request(input, init);
      made.push(request);
      return Promise.resolve(new Response(new ReadableStream({ start(stream) {
        stream.enqueue(new TextEncoder().encode('bytes'));
        request.signal.addEventListener('abort', () => { stream.error(request.signal.reason); });
      } })));
    };
    const controller = new AbortController();
    const reader = (await client(drive, { token, fetch }).items.download({ id: 'i1' }, { signal: controller.signal })).body?.getReader();
    handed.length = 0;
    await reader?.read();
    await collect();
    controller.abort();
    expect(await stopped(reader)).toBe('stopped');
    expect({ ...reads, requests: made.length }).toEqual({ token: 1, requests: 1 });
  });

  test("a caller's abort stops every handed-over body of that signal still being read, and none of another signal: one token read, six requests", async () => {
    const { reads, token } = counted();
    const { fetch, calls } = held();
    const api = client(drive, { token, fetch });
    const [shared, other] = [new AbortController(), new AbortController()];
    const readers = [];
    for (const signal of [shared.signal, shared.signal, other.signal]) {
      const reader = (await api.items.download({ id: 'i1' }, { signal })).body?.getReader();
      readers.push(reader);
    }
    shared.abort();
    expect(await Promise.all(readers.map(stopped))).toEqual(['stopped', 'stopped', 'read']);
    expect({ ...reads, requests: calls.length }).toEqual({ token: 1, requests: 6 });
  });

  test("a 2xx the other host answers is handed over as it is, never read by the entry's error rules: one token read, two requests", async () => {
    const { reads, token } = counted();
    const marked = defineProvider({ ...drive, errors: { failed: { header: 'x-failed' }, rules: [{ when: { header: 'x-failed' }, code: 'rejected' }] } });
    const fake = routes(moved(SIGNED), ['https://signed.files.test', () => new Response('bytes', { headers: { 'x-failed': 'yes' } })]);
    await expect((await client(marked, { token, fetch: fake.fetch }).items.download({ id: 'i1' })).text()).resolves.toBe('bytes');
    expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 2 });
  });

  test("a download's 2xx is handed over untouched, never cloned or read by the engine's HTTP dependency, and a 503 before it is still retried: one token read, two requests", async () => {
    const { reads, token } = counted();
    const retrying = defineProvider({ ...drive, http: { ...drive.http, retry: { limit: 2, maxWaitMs: 10 } } });
    const clones = { failed: 0, ok: 0 };
    const counting = (response: Response, key: keyof typeof clones) => {
      const own = response.clone.bind(response);
      Object.defineProperty(response, 'clone', { value: () => { clones[key] += 1; return own(); } });
      return response;
    };
    const fake = routes(sequence(() => counting(Response.json({}, { status: 503, headers: { 'retry-after': '0' } }), 'failed'),
      () => counting(new Response('bytes'), 'ok')));
    const answer = await client(retrying, { token, fetch: fake.fetch }).items.download({ id: 'i1' });
    expect([await answer.text(), clones.ok, reads.token, fake.calls.length]).toEqual(['bytes', 0, 1, 2]);
  });

  /** A 2xx of `bytes` whose body records each `cancel()`, answered after `delayMs` whatever the request's signal says. */
  const recorded = (delayMs: number) => {
    const body = { cancels: 0 };
    const fetch: typeof globalThis.fetch = () => new Promise(resolve => {
      setTimeout(() => {
        resolve(new Response(new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode('bytes')); }, cancel() { body.cancels += 1; } })));
      }, delayMs);
    });
    return { body, fetch };
  };

  test("hostile: a download's 2xx that arrives after the call timed out has its body cancelled, never left open: one token read, one request", async () => {
    const { reads, token } = counted();
    const late = recorded(80);
    const timed = defineProvider({ ...drive, http: { ...drive.http, timeoutMs: 20 } });
    const fetch = vi.fn(late.fetch);
    await expect(client(timed, { token, fetch }).items.download({ id: 'i1' })).rejects.toMatchObject({ code: 'unavailable' });
    await vi.waitFor(() => { expect(late.body.cancels).toBe(1); }, { timeout: 500 });
    expect({ ...reads, requests: fetch.mock.calls.length }).toEqual({ token: 1, requests: 1 });
  });

  test("a download's 2xx in time is handed over with its body, never cancelled: one token read, one request", async () => {
    const { reads, token } = counted();
    const prompt = recorded(0);
    const fetch = vi.fn(prompt.fetch);
    const answer = await client(drive, { token, fetch }).items.download({ id: 'i1' });
    const reader = answer.body?.getReader();
    const first = await reader?.read();
    expect([Buffer.from(first?.value ?? []).toString(), prompt.body.cancels, reads.token, fetch.mock.calls.length]).toEqual(['bytes', 0, 1, 1]);
  });

  // Every path between a download's real 2xx arriving and the caller holding it: the body is in the caller's hands or
  // cancelled once. `watched` answers a 2xx whose body counts each `cancel()` called on it (`cancels`), each that reached
  // its source (`cancelled`) and each reader taken once it is answered (`readers`); a `disturbed` one had a chunk read
  // and a `locked` one keeps its reader taken, so no Response can be built over either.
  const watched = (state: 'fresh' | 'disturbed' | 'locked' = 'fresh') => {
    const counts = { cancels: 0, cancelled: 0, readers: 0 };
    const answer = async () => {
      const response = new Response(new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode('bytes')); }, cancel() { counts.cancelled += 1; } }));
      const stream = response.body;
      if (stream === null) throw new TypeError('no body');
      if (state !== 'fresh') {
        const reader = stream.getReader();
        if (state === 'disturbed') { await reader.read(); reader.releaseLock(); }
      }
      const [cancel, getReader] = [stream.cancel.bind(stream), stream.getReader.bind(stream)];
      Object.assign(stream, { cancel: (reason?: unknown) => { counts.cancels += 1; return cancel(reason); },
        getReader: () => { counts.readers += 1; return getReader(); } });
      return response;
    };
    return { counts, answer };
  };
  const firstChunk = async (answer: Response) => Buffer.from((await answer.body?.getReader().read())?.value ?? []).toString();

  test("hand-over: a download's 2xx is in the caller's hands, its one reader the caller's, never cancelled: one token read, one request", async () => {
    const { reads, token } = counted();
    const { counts, answer } = watched();
    const fetch = vi.fn(answer);
    const chunk = await firstChunk(await client(drive, { token, fetch }).items.download({ id: 'i1' }));
    expect({ chunk, ...counts, ...reads, requests: fetch.mock.calls.length }).toEqual({ chunk: 'bytes', cancels: 0, cancelled: 0, readers: 1, token: 1, requests: 1 });
  });

  test.each([['disturbed', 1], ['locked', 0]] as const)(
    "hostile, construction: a download's 2xx whose body is %s, so no Response can be built over it, is invalid_response with its body's cancel called once, never handed over or left open: one token read, one request", async (state, cancelled) => {
      const { reads, token } = counted();
      const { counts, answer } = watched(state);
      const fetch = vi.fn(answer);
      await expect(client(drive, { token, fetch }).items.download({ id: 'i1' })).rejects.toThrow(new ProviderHttpError('invalid_response', 200));
      // A locked stream refuses a cancel: its reader's holder (the app's fetch) has it.
      expect({ ...counts, ...reads, requests: fetch.mock.calls.length }).toEqual({ cancels: 1, cancelled, readers: 0, token: 1, requests: 1 });
    });

  test("hostile, a hook: one of the HTTP dependency's hooks throwing once a download's 2xx arrived is unavailable and leaves that body cancelled once: one token read, one request", async () => {
    vi.resetModules();
    vi.doMock('ky', async original => {
      const real = await original<typeof import('ky')>();
      type Options = NonNullable<Parameters<typeof real.default>[1]>;
      const throwing = (url: Parameters<typeof real.default>[0], options: Options = {}) => real.default(url, { ...options,
        hooks: { ...options.hooks, afterResponse: [...options.hooks?.afterResponse ?? [], () => { throw new Error('hook failed'); }] } });
      return { ...real, default: Object.assign(throwing, real.default) };
    });
    try {
      const { createClient: hooked } = await import('./http.js');
      const { reads, token } = counted();
      const { counts, answer } = watched();
      const fetch = vi.fn(answer);
      await expect(hooked(drive, { token, fetch }).download('/items/i1/content')).rejects.toThrow(new ProviderHttpError('unavailable', null));
      expect({ ...counts, ...reads, requests: fetch.mock.calls.length }).toEqual({ cancels: 1, cancelled: 1, readers: 0, token: 1, requests: 1 });
    } finally {
      vi.doUnmock('ky');
      vi.resetModules();
    }
  });

  test("hostile, the timeout: a download's 2xx answered as the timeout fires (in its abort) is unavailable with its body cancelled once: one token read, one request", async () => {
    const { reads, token } = counted();
    const { counts, answer } = watched();
    const timed = defineProvider({ ...drive, http: { ...drive.http, timeoutMs: 20 } });
    const fetch = vi.fn((request: Request) => new Promise<Response>(resolve => { request.signal.addEventListener('abort', () => { resolve(answer()); }); }));
    await expect(client(timed, { token, fetch: fetch as unknown as typeof globalThis.fetch }).items.download({ id: 'i1' })).rejects.toMatchObject({ code: 'unavailable' });
    await vi.waitFor(() => { expect(counts.cancelled).toBe(1); }, { timeout: 500 });
    expect({ ...counts, ...reads, requests: fetch.mock.calls.length }).toEqual({ cancels: 1, cancelled: 1, readers: 0, token: 1, requests: 1 });
  });

  test("hostile, the caller's abort: a download's 2xx answered after the caller aborted, or as it aborts, is unavailable with its body cancelled once: one token read, one request each", async () => {
    for (const when of ['after', 'as'] as const) {
      const { reads, token } = counted();
      const { counts, answer } = watched();
      const controller = new AbortController();
      const fetch = vi.fn(async () => {
        if (when === 'as') { controller.abort(); return answer(); }
        await new Promise(resolve => { setTimeout(resolve, 30); });
        return answer();
      });
      if (when === 'after') setTimeout(() => { controller.abort(); }, 5);
      await expect(client(drive, { token, fetch }).items.download({ id: 'i1' }, { signal: controller.signal })).rejects.toMatchObject({ code: 'unavailable' });
      await vi.waitFor(() => { expect(counts.cancelled).toBe(1); }, { timeout: 500 });
      expect({ when, ...counts, ...reads, requests: fetch.mock.calls.length }).toEqual({ when, cancels: 1, cancelled: 1, readers: 0, token: 1, requests: 1 });
    }
  });

  test("a retry: a download's 2xx after a network failure is the one handed over, never cancelled: one token read, two requests", async () => {
    const { reads, token } = counted();
    const { counts, answer } = watched();
    const retrying = defineProvider({ ...drive, http: { ...drive.http, retry: { limit: 2, maxWaitMs: 10 } } });
    const fetch = vi.fn(answer).mockImplementationOnce(() => Promise.reject(new TypeError('fetch failed')));
    const chunk = await firstChunk(await client(retrying, { token, fetch }).items.download({ id: 'i1' }));
    expect({ chunk, ...counts, ...reads, requests: fetch.mock.calls.length }).toEqual({ chunk: 'bytes', cancels: 0, cancelled: 0, readers: 1, token: 1, requests: 2 });
  });

  test("a foreign hop: the other host's 2xx is handed over, and one no Response can be built over is that hop's failure with its body cancelled once: one token read, two requests each", async () => {
    for (const state of ['fresh', 'disturbed'] as const) {
      const { reads, token } = counted();
      const { counts, answer } = watched(state);
      const fake = routes(moved(SIGNED), ['https://signed.files.test', () => new Response()]);
      const fetch = vi.fn((request: Request) => (new URL(request.url).origin === 'https://signed.files.test' ? answer() : fake.fetch(request)));
      const download = client(drive, { token, fetch: fetch as unknown as typeof globalThis.fetch }).items.download({ id: 'i1' });
      if (state === 'fresh') await expect(download.then(firstChunk)).resolves.toBe('bytes');
      else await expect(download).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_host_answered'));
      expect({ state, ...counts, ...reads, requests: fetch.mock.calls.length })
        .toEqual({ state, cancels: state === 'fresh' ? 0 : 1, cancelled: state === 'fresh' ? 0 : 1, readers: state === 'fresh' ? 1 : 0, token: 1, requests: 2 });
    }
  });

  test.each([[1, 'the copy its HTTP dependency is given', new ProviderHttpError('unavailable', null)], [2, 'the Response handed over', new ProviderHttpError('invalid_response', 200)]] as const)(
    "hostile: a download's kept 2xx whose headers throw when %s read for %s fails with %s, its body cancelled once: one token read, one request", async (failing, _, thrown) => {
      const { reads, token } = counted();
      const { counts, answer } = watched();
      const fetch = vi.fn(async () => {
        const response = await answer();
        let read = 0;
        const headers = response.headers;
        Object.defineProperty(response, 'headers', { get() { read += 1; if (read === failing) throw new Error('headers unreadable'); return headers; } });
        return response;
      });
      await expect(client(drive, { token, fetch }).items.download({ id: 'i1' })).rejects.toThrow(thrown);
      expect({ ...counts, ...reads, requests: fetch.mock.calls.length }).toEqual({ cancels: 1, cancelled: 1, readers: 0, token: 1, requests: 1 });
    });

  test("a stub: a download's 2xx whose headers' get throws, from the provider or from the other host of its hop, is handed over with its body untouched, never cancelled: one token read, one and two requests", async () => {
    for (const away of [false, true]) {
      const { reads, token } = counted();
      const { counts, answer } = watched();
      const unreadable = async () => {
        const response = await answer();
        Object.defineProperty(response.headers, 'get', { value: () => { throw new Error('headers unreadable'); } });
        return response;
      };
      const fetch = vi.fn((request: Request) => (away && new URL(request.url).origin !== 'https://signed.files.test' ? moved(SIGNED)() : unreadable()));
      const chunk = await firstChunk(await client(drive, { token, fetch: fetch as unknown as typeof globalThis.fetch }).items.download({ id: 'i1' }));
      expect({ away, chunk, ...counts, ...reads, requests: fetch.mock.calls.length }).toEqual({ away, chunk: 'bytes', cancels: 0, cancelled: 0, readers: 1, token: 1, requests: away ? 2 : 1 });
    }
  });

  test("the credential's forms are normalised only at a call's first hop away, once: never for a call that stays home or a same-origin redirect; one token read each, one, two and three requests", async () => {
    const normalised = vi.spyOn(bytes, 'normal');
    const { reads, token } = counted();
    const THIRD = 'https://third.files.test/x';
    const home = routes(sequence(() => new Response('bytes')));
    const back = routes(sequence(moved(`${BASE}/items/i1/raw`), () => new Response('bytes')));
    const far = routes(moved(SIGNED), ['https://signed.files.test', moved(THIRD)], ['https://third.files.test', () => new Response('bytes')]);
    const runs = [];
    for (const fake of [home, back, far]) {
      normalised.mockClear();
      await expect((await client(drive, { token, fetch: fake.fetch }).items.download({ id: 'i1' })).text()).resolves.toBe('bytes');
      runs.push({ requests: fake.calls.length, normalised: normalised.mock.calls.map(([text]) => text) });
    }
    // Away, each form once (the token, the header's whole value and its part after the scheme word), then each
    // Location as it is compared (its URL and its header), hop by hop.
    expect({ ...reads, runs }).toEqual({ token: 3, runs: [{ requests: 1, normalised: [] }, { requests: 2, normalised: [] },
      { requests: 3, normalised: ['tok', 'K tok', 'tok', SIGNED, SIGNED, THIRD, THIRD] }] });
  });

  test("a call that is no download keeps its redirect to another origin unfollowed: request_failed, one request", async () => {
    const fake = routes(moved(SIGNED));
    await expect(client(drive, { token: 'tok', fetch: fake.fetch }).items.get({ id: 'i1' })).rejects.toMatchObject({ code: 'request_failed', status: 302 });
    expect(fake.calls).toHaveLength(1);
  });
});

const MIB = 1024 * 1024;

describe("a request whose body is a file's bytes is a write, whatever it is called", () => {
  const UPLOADS = 'https://api.uploads.test';
  const uploads = defineProvider({ id: 'uploads', name: 'Uploads', auth: [{ kind: 'key' }], http: { baseUrl: UPLOADS, retry: { limit: 2, maxWaitMs: 50 } } });
  const bodies = (): [string, { file: Blob } | { parts: [string, Blob][] }][] => [['a raw body', { file: new Blob(['kit-bytes']) }],
    ['a multipart body', { parts: [['file', new Blob(['kit-bytes'])]] }]];

  test.each([429, 500, 503])("hostile: a raw or multipart body answered %i, though the caller calls it idempotent, is never sent again: one token read and one request each", async status => {
    const reads = { token: 0 };
    const fake = fakeFetch([{ url: /./u, respond: () => Response.json({}, { status, headers: { 'retry-after': '0' } }) }]);
    const http = createClient(uploads, { token: () => { reads.token += 1; return Promise.resolve('k'); }, fetch: fake.fetch });
    for (const [, body] of bodies()) await expect(http.request('/up', { method: 'POST', idempotent: true, ...body })).resolves.toMatchObject({ status });
    expect({ ...reads, requests: fake.calls.length }).toEqual({ token: 1, requests: 2 });
  });

  test("hostile: a raw or multipart body whose first send fails on the network, though the caller calls it idempotent, is never sent again: one request each", async () => {
    let sent = 0;
    const fetch = (() => { sent += 1; return Promise.reject(new TypeError('fetch failed')); }) as typeof globalThis.fetch;
    const http = createClient(uploads, { token: () => Promise.resolve('k'), fetch });
    for (const [, body] of bodies()) await expect(http.request('/up', { method: 'POST', idempotent: true, ...body })).rejects.toMatchObject({ code: 'unavailable' });
    expect(sent).toBe(2);
  });

  test("a disk-backed file of 256 MiB sent as a raw body the caller calls idempotent, on an entry that retries, is read through without the memory growing by its size, and not sent again after a 503: one request", async () => {
    const folder = mkdtempSync(fileURLToPath(new URL('../.bytes-test-', import.meta.url)));
    try {
      const path = join(folder, 'upload.bin');
      const fd = openSync(path, 'w');
      for (let mib = 0; mib < 256; mib++) writeSync(fd, Buffer.alloc(MIB, mib));
      closeSync(fd);
      const start = process.memoryUsage().arrayBuffers;
      let peak = 0;
      let read = 0;
      let sent = 0;
      const fetch = (async (input: Request) => {
        sent += 1;
        const reader = input.body?.getReader() as ReadableStreamDefaultReader<Uint8Array> | undefined;
        for (let next = await reader?.read(); next !== undefined && !next.done; next = await reader?.read()) {
          read += next.value.byteLength;
          peak = Math.max(peak, process.memoryUsage().arrayBuffers - start);
        }
        return Response.json({}, { status: 503, headers: { 'retry-after': '0' } });
      }) as typeof globalThis.fetch;
      const http = createClient(uploads, { token: () => Promise.resolve('k'), fetch });
      await expect(http.request('/up', { method: 'POST', idempotent: true, file: await openAsBlob(path) })).resolves.toMatchObject({ status: 503 });
      expect({ sent, read: read / MIB, held: peak < 128 * MIB }).toEqual({ sent: 1, read: 256, held: true });
    } finally { rmSync(folder, { recursive: true, force: true }); }
  }, 30_000);
});

describe("an optional field's header: sent when the field is given, left out whole when it is blank", () => {
  const tenancy = defineProvider({ id: 'tenancy', name: 'Tenancy', fields: [{ name: 'apiKey', title: 'Key', secret: true },
    { name: 'orgId', title: 'Organization', optional: true }], auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: { baseUrl: 'https://api.tenancy.test', headers: { 'x-org-id': '{orgId}', 'x-fixed': 'v1' } }, identify: { request: { path: '/me' }, id: 'id' } });
  const answering = () => fakeFetch([{ url: /https:/, respond: () => Response.json({ id: 'a1' }) }]);
  const sent = (fake: ReturnType<typeof fakeFetch>) => fake.calls.map(call => [call.headers['x-org-id'] ?? 'none', call.headers['x-fixed']]);
  const counting = () => { const reads = { token: 0 }; return { reads, token: () => { reads.token += 1; return Promise.resolve('k'); } }; };

  test.each([[{}], [{ orgId: '' }], [{ orgId: '  ' }]])('blank (%j): no header of that name on identify and on a call, the rest as declared', async values => {
    const fake = answering();
    const connected = await finishConnect(tenancy, { secret: { apiKey: 'k' }, values, fetch: fake.fetch });
    expect(connected.values).toEqual({ orgId: '' });
    await client(tenancy, { token: 'k', values, fetch: fake.fetch }).request('/items');
    expect(sent(fake)).toEqual([['none', 'v1'], ['none', 'v1']]);
  });

  test('given: its value on identify and on a call; a number as its text; given at connect, blank on a later client, left out', async () => {
    const fake = answering();
    const { values } = await finishConnect(tenancy, { secret: { apiKey: 'k' }, values: { orgId: 'org-1' }, fetch: fake.fetch });
    await client(tenancy, { token: 'k', values, fetch: fake.fetch }).request('/items');
    await client(tenancy, { token: 'k', values: { orgId: 7 }, fetch: fake.fetch }).request('/items');
    await client(tenancy, { token: 'k', values: { orgId: '' }, fetch: fake.fetch }).request('/items');
    expect(sent(fake)).toEqual([['org-1', 'v1'], ['org-1', 'v1'], ['7', 'v1'], ['none', 'v1']]);
  });

  test.each(['constructor', 'toString', '__proto__'])('left out, an optional field named %s is blank: never a value an object inherits', async name => {
    const named = defineProvider({ ...tenancy, fields: [{ name: 'apiKey', title: 'Key', secret: true }, { name, title: 'Inherited', optional: true }],
      http: { baseUrl: 'https://api.tenancy.test', headers: { 'x-inherited': `{${name}}` } } });
    const fake = answering();
    await client(named, { token: 'k', values: {}, fetch: fake.fetch }).request('/items');
    expect(fake.calls.map(call => call.headers['x-inherited'] ?? 'none')).toEqual(['none']);
  });

  test("given, it is sent to the provider and never on a download's hop to another origin: one token read, two requests", async () => {
    const stored = defineProvider({ ...tenancy, operations: { 'files.download': { path: '/files/f', result: 'bytes' } } });
    const fake = fakeFetch([{ url: 'https://api.tenancy.test/files/f', respond: () => new Response(null, { status: 302, headers: { location: 'https://signed.files.test/f' } }) },
      { url: /signed/u, respond: () => new Response('bytes') }]);
    const { reads, token } = counting();
    await expect((await client(stored, { token, values: { orgId: 'org-1' }, fetch: fake.fetch }).files.download()).text()).resolves.toBe('bytes');
    expect({ ...reads, sent: fake.calls.map(call => [call.url, call.headers['x-org-id'] ?? 'none', call.headers['x-fixed'] ?? 'none']) }).toEqual({ token: 1,
      sent: [['https://api.tenancy.test/files/f', 'org-1', 'v1'], ['https://signed.files.test/f', 'none', 'none']] });
  });

  test("an app's header of the same name replaces it, blank or given", async () => {
    const fake = answering();
    for (const orgId of ['', 'org-1']) await client(tenancy, { token: 'k', values: { orgId }, headers: { 'x-org-id': 'app' }, fetch: fake.fetch }).request('/items');
    expect(sent(fake)).toEqual([['app', 'v1'], ['app', 'v1']]);
  });

  test.each([['o\nrg', 'header_value_invalid: tenancy {orgId}'], ['o\r\nx-evil: 1', 'header_value_invalid: tenancy {orgId}'], [{ id: 1 }, 'template_missing: tenancy {orgId}']])(
    'hostile: %j on a call is refused with zero token reads and zero requests, and at a finish with zero secret reads and zero requests', async (orgId, message) => {
      const fake = answering();
      const { reads, token } = counting();
      await expect(client(tenancy, { token, values: { orgId }, fetch: fake.fetch }).request('/items')).rejects.toThrow(new TypeError(message));
      let secret = 0;
      if (typeof orgId === 'string') {
        await expect(finishConnect(tenancy, { secret: { get apiKey() { secret += 1; return 'k'; } }, values: { orgId }, fetch: fake.fetch })).rejects.toThrow(new TypeError(message));
      }
      expect({ ...reads, secret, requests: fake.calls.length }).toEqual({ token: 0, secret: 0, requests: 0 });
    });
});

const slashed = defineProvider({ id: 'slashed', name: 'Slashed', auth: [{ kind: 'key' }], fields: [{ name: 'host', title: 'Host' }],
  http: { baseUrl: 'https://{host}/graphql/', host: '*' },
  operations: { 'products.list': { graphql: 'query { products { id } }' }, 'files.get': { path: '/files' } } });
const fixedSlashed = defineProvider({ id: 'fixed', name: 'Fixed', auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.example.com/graphql/', bases: { admin: 'https://admin.example.com/graphql/' } },
  operations: { 'products.list': { graphql: 'query { products { id } }' }, 'admin.read': { graphql: 'query { shop { id } }', base: 'admin' } } });
test("a base whose path ends in `/` keeps it for a call with no path, an app's own and a named one too; a path is joined with one `/`", async () => {
  const fake = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
  const values = { host: 'shop.example.com' };
  const api = client(slashed, { token: 'k', values, fetch: fake.fetch });
  await api.products.list();
  await api.files.get();
  const fixedApi = client(fixedSlashed, { token: 'k', fetch: fake.fetch });
  await fixedApi.products.list();
  await fixedApi.admin.read();
  await client(slashed, { token: 'k', values, baseUrl: 'https://shop.example.com/graphql/', fetch: fake.fetch }).products.list();
  await client(slashed, { token: 'k', values, baseUrl: 'https://shop.example.com/graphql', fetch: fake.fetch }).products.list();
  expect(fake.calls.map(call => call.url)).toEqual(['https://shop.example.com/graphql/', 'https://shop.example.com/graphql/files',
    'https://api.example.com/graphql/', 'https://admin.example.com/graphql/', 'https://shop.example.com/graphql/', 'https://shop.example.com/graphql']);
  // A typed host's prefix still never ends in `/`.
  const typed = defineProvider({ id: 'typed', name: 'Typed', auth: [{ kind: 'key' }], fields: [{ name: 'host', title: 'Host' }],
    http: { baseUrl: 'https://{host}', host: '*' }, operations: { 'products.list': { graphql: 'query { products { id } }' } } });
  await expect(client(typed, { token: 'k', values: { host: 'shop.example.com/graphql/' }, fetch: fake.fetch }).products.list())
    .rejects.toThrow(new TypeError('base_value_invalid: typed {host}'));
  expect(fake.calls).toHaveLength(6);
});

test('a named base whose path ends in `/` keeps it on a call with no path, an operation\'s and identify\'s alike', async () => {
  const fake = fakeFetch([{ url: /./u, respond: () => Response.json({ data: { me: { id: 'u1' } } }) }]);
  const named = defineProvider({ id: 'named-slash', name: 'Named', auth: [{ kind: 'key' }],
    http: { baseUrl: 'https://api.example.com/v1', bases: { admin: 'https://admin.example.com/graphql/' } },
    identify: { request: { graphql: 'query { me { id } }', base: 'admin' }, id: 'data.me.id' },
    operations: { 'admin.read': { path: '', base: 'admin' }, 'admin.files': { path: '/files', base: 'admin' } } });
  await identifyAccount(named, { fetch: fake.fetch, token: 'k' });
  const api = client(named, { token: 'k', fetch: fake.fetch });
  await api.admin.read();
  await api.admin.files();
  expect(fake.calls.map(call => call.url)).toEqual(['https://admin.example.com/graphql/', 'https://admin.example.com/graphql/',
    'https://admin.example.com/graphql/files']);
});

test('a base ending in `/` on a chosen host with a paired sign-in host, or on a typed host beside a fixed sign-in host, keeps its `/` on the host its value fills; a hostile value is refused: zero token reads and zero requests', async () => {
  const graphql = { 'products.list': { graphql: 'query { products { id } }' }, 'files.get': { path: '/files' } } as const;
  const paired = defineProvider({ id: 'paired-slash', name: 'Paired', scopes: { default: [] }, operations: graphql,
    fields: [{ name: 'apiHost', title: 'Region', choices: ['api.example.com', 'api.eu.example.com'], default: 'api.example.com',
      hosts: { webHost: { 'api.example.com': 'www.example.com', 'api.eu.example.com': 'www.eu.example.com' } } }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{webHost}/oauth/authorize', tokenUrl: 'https://{apiHost}/oauth/token' }],
    http: { baseUrl: 'https://{apiHost}/graphql/', host: '*.example.com' } });
  const typed = defineProvider({ id: 'typed-slash', name: 'Typed', scopes: { default: [] }, operations: graphql,
    fields: [{ name: 'prefix', title: 'Store' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://secure.example.com/connect', tokenUrl: 'https://{prefix}.example.com/token' }],
    http: { baseUrl: 'https://{prefix}.example.com/graphql/', host: '*.example.com' } });
  const fake = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
  let reads = 0;
  const token = () => { reads += 1; return Promise.resolve('k'); };
  const eu = { apiHost: 'api.eu.example.com' };
  await client(paired, { token, values: eu, fetch: fake.fetch }).products.list();
  await client(paired, { token, values: eu, fetch: fake.fetch }).files.get();
  await client(paired, { token, values: eu, baseUrl: 'https://api.eu.example.com/graphql/', fetch: fake.fetch }).products.list();
  await client(typed, { token, values: { prefix: 'acme' }, fetch: fake.fetch }).products.list();
  expect(fake.calls.map(call => call.url)).toEqual(['https://api.eu.example.com/graphql/', 'https://api.eu.example.com/graphql/files',
    'https://api.eu.example.com/graphql/', 'https://acme.example.com/graphql/']);
  const sent = { reads, requests: fake.calls.length };
  for (const [entry, values, baseUrl, message] of [[paired, { apiHost: 'www.eu.example.com' }, undefined, 'base_host_refused: paired-slash'],
    [paired, { apiHost: 'API.EU.EXAMPLE.COM' }, undefined, 'base_host_refused: paired-slash'],
    [paired, { apiHost: 'api.example.com' }, 'https://api.eu.example.com/graphql/', 'base_host_refused: paired-slash'],
    [typed, { prefix: 'acme:8443' }, undefined, 'base_value_invalid: typed-slash {prefix}'],
    [typed, { prefix: 'acme/graphql/' }, undefined, 'base_value_invalid: typed-slash {prefix}']] as const) {
    await expect(Promise.resolve().then(() => client(entry, { token, values, ...baseUrl && { baseUrl }, fetch: fake.fetch }).products.list())).rejects.toThrow(new TypeError(message));
  }
  expect({ reads, requests: fake.calls.length }).toEqual(sent);
});

test.each([['the primary', { baseUrl: 'https://api.example.com/graphql//' }, undefined],
  ['a named', { baseUrl: 'https://api.example.com/graphql', bases: { admin: 'https://admin.example.com/graphql//' } }, 'admin']] as const)(
  'a declared base whose path ends in `//` (%s base) is base_host_refused, as an app\'s own is: zero token reads and zero requests', async (_, http, base) => {
    const fake = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
    let reads = 0;
    const doubled = defineProvider({ id: 'doubled', name: 'Doubled', auth: [{ kind: 'key' }], http,
      operations: { 'products.list': { graphql: 'query { products { id } }', ...base && { base } } } });
    await expect(client(doubled, { token: () => { reads += 1; return Promise.resolve('k'); }, fetch: fake.fetch }).products.list())
      .rejects.toThrow(new TypeError('base_host_refused: doubled'));
    expect({ reads, requests: fake.calls.length }).toEqual({ reads: 0, requests: 0 });
  });

test("an app's own base whose path ends in `//` before its query is base_host_refused: zero token reads and zero requests", async () => {
  const fake = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
  let reads = 0;
  const rest = defineProvider({ id: 'rested', name: 'Rested', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.example.com/v1' },
    operations: { 'items.list': { path: '/items' } } });
  await expect(client(rest, { token: () => { reads += 1; return Promise.resolve('k'); }, baseUrl: 'https://api.example.com/v1//?tenant=1', fetch: fake.fetch })
    .items.list()).rejects.toThrow(new TypeError('base_host_refused: rested'));
  expect({ reads, requests: fake.calls.length }).toEqual({ reads: 0, requests: 0 });
});

test('a same-origin redirect from a base ending in `/` to the same path without it is followed as any', async () => {
  const fake = fakeFetch([{ url: 'https://shop.example.com/graphql/', respond: () => new Response(null, { status: 308, headers: { location: '/graphql' } }) },
    { url: 'https://shop.example.com/graphql', respond: () => Response.json({ data: {} }) }]);
  await expect(client(slashed, { token: 'k', values: { host: 'shop.example.com' }, fetch: fake.fetch }).products.list()).resolves.toEqual({ data: {} });
  expect(fake.calls.map(call => [call.method, call.url, call.headers.authorization])).toEqual([['POST', 'https://shop.example.com/graphql/', 'Bearer k'],
    ['POST', 'https://shop.example.com/graphql', 'Bearer k']]);
});
