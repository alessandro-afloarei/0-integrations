import { describe, expect, test, vi } from 'vitest';
import { defineProvider, type Entry, type Retry } from './catalogue.js';
import type { PaceAsk } from './credentials.js';
import { ProviderHttpError, GrantRevoked, RefreshBusy, SecretUnavailable, type Outcome } from './errors.js';
import { blockedHost, guardedFetch, refusal, refused } from './guard.js';
import { classify, declaredLimit, retryPolicy, safeDetail } from './http-response.js';
import { appKeyOf, callBase, callRequest, createClient, credentialOf, filledBase, filledHeaders, preflight } from './http.js';
import { decodings, normal } from './normal.js';
import { retryAfterMs } from './retry-after.js';
import { fill, holds, isRecord, placeholders, readPath } from './rules.js';
import { canonicalize, canonicalRequest, sha256, signedHeaders } from './sigv4.js';
import { fakeFetch, sequence } from './testing.js';
import { readXml } from './xml.js';

const baseEntry = defineProvider({
  id: 'acme', name: 'Acme',
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.acme.test/v1' },
});
const retrying = (retry: Retry) => defineProvider({ ...baseEntry, http: { baseUrl: 'https://api.acme.test/v1', retry } });
// A pace that keeps what it was asked and gives these answers in turn, then 0.
const recordingPace = (...answers: number[]) => {
  const asked: PaceAsk[] = [];
  return { asked, pace: (ask: PaceAsk) => { asked.push(ask); return Promise.resolve(answers.shift() ?? 0); } };
};

describe('what became of a call', () => {
  const outcomeOf = async (call: Promise<unknown>) => call.then(() => 'done', (error: unknown) => (error instanceof ProviderHttpError ? error.outcome : error));
  const write = { method: 'POST', json: { a: 1 } } as const, api = (fetch: typeof globalThis.fetch, more: object = {}, entry: Entry = baseEntry) => createClient(entry, { token: 'k', fetch, ...more });

  test.each<[number, Outcome]>([[400, 'refused'], [401, 'refused'], [403, 'refused'], [404, 'refused'], [409, 'refused'], [429, 'refused'], [501, 'refused'],
    [303, 'unknown'], [408, 'unknown'], [500, 'unknown'], [502, 'unknown'], [503, 'unknown'], [504, 'unknown']])('an answer of %d is %s', async (status, outcome) => {
    expect(await outcomeOf(api(() => Promise.resolve(new Response('{}', { status }))).json('/x', write))).toBe(outcome);
  });

  test('an answer that says it failed is a no, unless what it says is that the provider broke', async () => {
    const said = defineProvider({ ...baseEntry, errors: { detail: 'error', failed: { path: 'ok', equals: false }, rules: [{ when: { detail: 'fatal' }, code: 'unavailable' }] } });
    const answering = (error: string) => api(() => Promise.resolve(Response.json({ ok: false, error })), {}, said).json('/x', write);
    expect([await outcomeOf(answering('no_such_channel')), await outcomeOf(answering('fatal'))]).toEqual(['refused', 'unknown']);
    expect(await outcomeOf(api(() => Promise.resolve(new Response('<html>'))).json('/x', write))).toBe('unknown');
    expect(await outcomeOf(api(() => Promise.resolve(Response.error())).json('/x', write))).toBe('unknown');
  });

  const failed = (cause: unknown) => new TypeError('fetch failed', { cause }), at = (syscall: string, code: string) => Object.assign(new Error(code), { syscall, code });
  test.each<[string, unknown, Outcome]>([
    ['no such host', failed(at('getaddrinfo', 'ENOTFOUND')), 'not_sent'], ['a closed port', failed(at('connect', 'ECONNREFUSED')), 'not_sent'],
    ['no connection in time', failed(Object.assign(new Error('x'), { code: 'UND_ERR_CONNECT_TIMEOUT' })), 'not_sent'],
    ['every address refused', failed(Object.assign(new AggregateError([at('connect', 'ECONNREFUSED'), at('connect', 'ETIMEDOUT')]), { code: 'ECONNREFUSED' })), 'not_sent'],
    ['one address lost while reading', failed(new AggregateError([at('connect', 'ECONNREFUSED'), at('read', 'ECONNRESET')])), 'unknown'],
    ['a connection lost', failed(at('read', 'ECONNRESET')), 'unknown'], ['a connection timed out while reading', failed(at('read', 'ETIMEDOUT')), 'unknown'],
    ['no cause', failed(undefined), 'unknown'], ['no addresses', failed(new AggregateError([])), 'unknown'], ['an error of its own', new Error('odd'), 'unknown'], ['no error at all', 'odd', 'unknown'],
    ['an error that causes itself', (() => { const error = failed(undefined); error.cause = error; return error; })(), 'unknown'],
  ])('a fetch that ends with %s', async (_, error, outcome) => {
    expect(await outcomeOf(api(() => Promise.reject(error as Error)).json('/x', write))).toBe(outcome);
  });

  test('what stops a call before it is sent says so', async () => {
    const never = vi.fn<typeof fetch>(), refresh = new ProviderHttpError('unavailable', 503);
    expect(await outcomeOf(api(never).json('/x', { ...write, signal: AbortSignal.abort() }))).toBe('not_sent');
    expect(await outcomeOf(api(never, { pace: () => Promise.resolve(90_000) }).json('/x', write))).toBe('not_sent');
    expect(await outcomeOf(api(never).json('/x', { ...write, headers: { 'bad name': 'x' } }))).toBe('not_sent');
    expect(await outcomeOf(api(guardedFetch, {}, defineProvider({ ...baseEntry, http: { baseUrl: 'https://127.0.0.1' } })).json('/x', write))).toBe('not_sent');
    // The renewal of its token may have been done, and it was not.
    const renewing = api(never, { token: () => Promise.reject(refresh) }).json('/x', write);
    await expect(renewing).rejects.toMatchObject({ code: 'unavailable', status: 503, outcome: 'not_sent', cause: refresh });
    expect(refresh.outcome).toBe('unknown');
    expect(never).not.toHaveBeenCalled();
    const stale = vi.fn<typeof fetch>(() => Promise.resolve(new Response('{}', { status: 401 })));
    expect(await outcomeOf(api(stale, { token: (rejected?: string) => (rejected === undefined ? Promise.resolve('old') : Promise.reject(new ProviderHttpError('unavailable', 503))) }).json('/x', write))).toBe('refused');
    expect(stale).toHaveBeenCalledTimes(1);
  });

  test('once an attempt may have been done, no later one makes it sure', async () => {
    const entry = retrying({ limit: 2, maxWaitMs: 1, defaultWaitMs: 1 }), again = { ...write, idempotent: true };
    const answers = (...each: (number | Error)[]) => api(() => { const next = each.shift(); return next instanceof Error ? Promise.reject(next) : Promise.resolve(new Response('{}', { status: next ?? 200 })); }, {}, entry).json('/x', again);
    const lost = () => failed(at('read', 'ECONNRESET')), closed = () => failed(at('connect', 'ECONNREFUSED'));
    expect(await outcomeOf(answers(500, 422))).toBe('unknown');
    expect(await outcomeOf(answers(lost(), 422))).toBe('unknown');
    expect(await outcomeOf(answers(lost(), closed(), closed()))).toBe('unknown');
    expect(await outcomeOf(answers(500, 429, 422))).toBe('unknown');
    expect(await outcomeOf(answers(429, 422))).toBe('refused');
    expect(await outcomeOf(answers(429, closed(), closed()))).toBe('not_sent');
    expect(await outcomeOf(answers(closed(), closed(), closed()))).toBe('not_sent');
    expect(await outcomeOf(answers(closed(), 422))).toBe('refused');
    expect(await outcomeOf(answers(500, 200))).toBe('done');
  });

  test('nor does a redirect, a renewed token, a wait or an answer read later', async () => {
    const entry = defineProvider({ ...retrying({ limit: 1, maxWaitMs: 1, defaultWaitMs: 1 }), errors: { failed: { path: 'ok', equals: false } } }), again = { ...write, idempotent: true };
    const answers = (each: (() => Response)[], more: object = {}, on: Entry = entry) => { let at = 0; return outcomeOf(api(() => Promise.resolve(each[at++]?.() ?? new Response('{}')), more, on).json('/x', again)); };
    const status = (code: number, headers: Record<string, string> = {}, body = '{}') => () => new Response(body, { status: code, headers });
    const failing = (error: Error) => ({ token: (rejected?: string) => (rejected === undefined ? Promise.resolve('old') : Promise.reject(error)) }), renewing = { token: (rejected?: string) => Promise.resolve(rejected === undefined ? 'old' : 'new') };
    expect(await answers([status(307, { location: '/y' }), status(422)])).toBe('unknown');
    expect(await answers([status(500), status(401)], failing(new ProviderHttpError('rejected', 400)))).toBe('unknown');
    expect(await answers([status(500), status(401), status(422)], renewing)).toBe('unknown');
    expect(await answers([status(401), status(422)], renewing)).toBe('refused');
    expect(await answers([status(500), status(200, {}, '{"ok":false}')])).toBe('unknown');
    expect(await answers([status(200, {}, '{"ok":false}')])).toBe('refused');
    // Whatever the renewal fails with, the app is told, and what kind of failure it was.
    for (const error of [new GrantRevoked('gone'), new RefreshBusy(), new SecretUnavailable()]) {
      const call = (first: number) => { const each = [first, 401]; return api(() => Promise.resolve(new Response('{}', { status: each.shift() ?? 401 })), failing(error), entry).json('/x', again).catch((ended: unknown) => ended); };
      expect(await call(500)).toMatchObject({ name: error.name, outcome: 'unknown', cause: error });
      expect(await call(401)).toMatchObject({ name: error.name, outcome: 'refused' });
      expect(error.outcome).toBe('not_sent');
    }
    const revoking = defineProvider({ ...entry, errors: { detail: 'error', revoked: ['revoked'] } });
    expect(await api(() => Promise.resolve(Response.json({ error: 'revoked' }, { status: 400 })), {}, revoking).json('/x', again).catch((ended: unknown) => ended)).toMatchObject({ name: 'GrantRevoked', outcome: 'refused' });
    const twice = [500, 400];
    expect(await api(() => Promise.resolve(Response.json({ error: 'revoked' }, { status: twice.shift() ?? 400 })), {}, defineProvider({ ...revoking, errors: { detail: 'error', revoked: ['revoked'], rules: [] } })).json('/x', again).catch((ended: unknown) => ended)).toMatchObject({ outcome: 'unknown' });
    // A limit declared on a 503, and a rule that calls a 408 a failure like any other.
    expect(await answers([status(503), status(422)], {}, defineProvider({ ...entry, http: { ...entry.http, rateLimit: { when: [{ status: 503 }] } } }))).toBe('unknown');
    expect(await answers([status(408)], {}, defineProvider({ ...baseEntry, errors: { rules: [{ when: { status: 408 }, code: 'request_failed' }] } }))).toBe('unknown');
    // What stops the next attempt before it leaves: the app's own pace, and the address guard.
    for (const fail of [(error: Error) => Promise.reject(error), (error: Error) => { throw error; }]) {
      const limited = new ProviderHttpError('rate_limited', null);
      let paces = 0;
      expect(await answers([status(500)], { pace: () => (paces++ === 0 ? Promise.resolve(0) : fail(limited)) })).toBe('unknown');
      expect(limited.outcome).toBe('refused');
    }
    let sent = 0;
    const guarded = await api(() => (sent++ === 0 ? Promise.resolve(new Response('{}', { status: 500 })) : Promise.reject(refusal())), {}, entry).json('/x', again).catch((error: unknown) => error);
    expect([refused(guarded), guarded]).toEqual([true, expect.objectContaining({ outcome: 'unknown', detail: 'address_blocked' })]);
    // Another's error is never written on, and is the cause with a cause of its own.
    const inner = new Error('inner'), renewal = Object.assign(new ProviderHttpError('unavailable', 503), { cause: inner });
    await expect(api(() => Promise.resolve(new Response('{}')), { token: () => Promise.reject(renewal) }).json('/x', write)).rejects.toMatchObject({ outcome: 'not_sent', cause: renewal });
    expect([renewal.outcome, renewal.cause]).toEqual(['unknown', inner]);
  });

  test('the error has what the provider calls the request, where that is an id and holds no secret', async () => {
    const idOf = (headers: Record<string, string>) => api(() => Promise.resolve(new Response('{}', { status: 400, headers })), { token: 'sek-ret' }).json('/x').catch((error: unknown) => (error as ProviderHttpError).requestId);
    expect(await Promise.all([idOf({ 'request-id': 'req_a.1' }), idOf({ 'x-hubspot-correlation-id': '0-1:2' }), idOf({ 'x-correlation-id': 'other', 'x-request-id': 'own' }), idOf({}),
      idOf({ 'x-request-id': 'has a space' }), idOf({ 'x-request-id': 'x'.repeat(129) }), idOf({ 'x-request-id': 'for-sek-ret' }), idOf({ 'x-request-id': '' , 'request-id': 'second' })]))
      .toEqual(['req_a.1', '0-1:2', 'own', null, null, null, null, 'second']);
    // Also when its body never came, and never that of another request.
    const cut = (id: string) => () => new Response(new ReadableStream({ start: controller => { controller.error(new Error('cut')); } }), { headers: { 'x-request-id': id } });
    const ending = (each: (() => Response | Error)[], more: object = {}) => api(() => { const next = each.shift()?.() ?? new Response('{}'); return next instanceof Error ? Promise.reject(next) : Promise.resolve(next); }, { token: 'sek-ret', ...more }, retrying({ limit: 1, maxWaitMs: 1 }))
      .json('/x').catch((error: unknown) => (error as ProviderHttpError).requestId);
    expect(await ending([cut('req_cut')])).toBe('req_cut');
    expect(await ending([cut('for-sek-ret')])).toBeNull();
    expect(await ending([() => new Response('{}', { status: 500, headers: { 'x-request-id': 'first' } }), () => failed(at('read', 'ECONNRESET')), () => failed(at('read', 'ECONNRESET'))])).toBeNull();
    // Nor the token of the request before, which a later answer may name.
    let asked = 0;
    const renewed = api(() => Promise.resolve(new Response('{}', { status: asked++ === 0 ? 401 : 400, headers: { 'x-request-id': 'old-tok' } })), { token: (rejected?: string) => Promise.resolve(rejected === undefined ? 'old-tok' : 'new-tok') });
    await expect(renewed.json('/x')).rejects.toMatchObject({ status: 400, requestId: null });
  });
});

describe('sending again', () => {
  const answers = (...each: (number | Error | Response)[]) => {
    const bodies: string[] = [];
    return { bodies, fetch: async (input: string | URL | Request) => {
      bodies.push(await (input as Request).text());
      const next = each.shift() ?? 200;
      if (next instanceof Error) throw next;
      return next instanceof Response ? next : new Response('{"ok":true}', { status: next });
    } };
  };
  const waiting = { maxWaitMs: 1, defaultWaitMs: 1 }, entry = retrying({ limit: 2, ...waiting }), write = { method: 'POST', json: { a: 1 } } as const;
  const ends = async (each: (number | Error | Response)[], call: object = write, { on = entry, retry }: { on?: Entry; retry?: { limit?: number; maxWaitMs?: number } } = {}) => {
    const { bodies, fetch } = answers(...each);
    const end = await createClient(on, { token: 'k', fetch, retry }).json('/x', call).then(() => 'done', (error: unknown) => (error instanceof ProviderHttpError ? error.status : error));
    return [end, bodies.length];
  };

  test('a write goes again when the provider says it was too much, whole, and never when it may have been done', async () => {
    const { bodies, fetch } = answers(429, 429, 200);
    await createClient(entry, { token: 'k', fetch }).json('/x', write);
    expect(bodies).toEqual(['{"a":1}', '{"a":1}', '{"a":1}']);
    expect(await ends([429, 429, 429])).toEqual([429, 3]);
    const lost = new TypeError('fetch failed');
    for (const [answer, end] of [[500, 500], [503, 503], [408, 408], [lost, null], [400, 400]] as const) expect([answer, await ends([answer])]).toEqual([answer, [end, 1]]);
    expect(await ends([429, 500])).toEqual([500, 2]);
    // A limit the entry declares on another status: a 403 was refused, and no 5xx says so.
    const limited = (status: number) => defineProvider({ ...entry, http: { ...entry.http, rateLimit: { when: [{ status }] } } });
    expect([await ends([403], write, { on: limited(403) }), await ends([503], write, { on: limited(503) }), await ends([501], write, { on: limited(501) })]).toEqual([['done', 2], [503, 1], [501, 1]]);
    // Not by an entry that declares no retry, nor for a wait longer than it takes.
    expect([await ends([429], write, { on: baseEntry }), await ends([new Response('{}', { status: 429, headers: { 'retry-after': '60' } })])]).toEqual([[429, 1], [429, 1]]);
  });

  test('a write that a redirect sent on is not sent again: what answered first may have done it', async () => {
    const moved = () => new Response(null, { status: 307, headers: { location: '/v1/y' } });
    expect([await ends([moved(), 429]), await ends([429, moved(), 200]), await ends([moved(), 429], {})]).toEqual([[429, 2], ['done', 3], ['done', 3]]);
  });

  test('an upload, and a call that says it must not be repeated, are sent once', async () => {
    expect([await ends([429], { method: 'POST', file: new Blob(['x']) }), await ends([429], { ...write, idempotent: false })]).toEqual([[429, 1], [429, 1]]);
  });

  test('how often and how long is the caller\'s to say, for one call or for the client', async () => {
    expect([await ends([500, 500, 500], {}), await ends([500, 500, 500], { retry: { limit: 1 } }), await ends([500], { retry: { limit: 0 } }), await ends([500, 500, 500, 500], { retry: { limit: 4 } })]).toEqual([[500, 3], [500, 2], [500, 1], ['done', 5]]);
    expect([await ends([500], {}, { retry: { limit: 0 } }), await ends([500], { retry: { limit: 1 } }, { retry: { limit: 0 } })]).toEqual([[500, 1], ['done', 2]]);
    const stated = () => new Response('{}', { status: 429, headers: { 'retry-after': '0.05' } });
    expect([await ends([stated()], {}), await ends([stated()], { retry: { maxWaitMs: 100 } }), await ends([stated()], {}, { retry: { maxWaitMs: 100 } })]).toEqual([[429, 1], ['done', 2], ['done', 2]]);
    // An entry that declares none is sent again only for a limit of the caller's own.
    expect([await ends([500], { retry: { maxWaitMs: 1 } }, { on: baseEntry }), await ends([500], { retry: { limit: 1, maxWaitMs: 1 } }, { on: baseEntry })]).toEqual([[500, 1], ['done', 2]]);
  });

  test.each([{ limit: -1 }, { limit: 11 }, { limit: 1.5 }, { maxWaitMs: -1 }, { maxWaitMs: 86_400_001 }, { maxWaitMs: NaN }])('a limit of %j is refused before anything is sent', async retry => {
    expect(await ends([], { retry })).toEqual([new TypeError('retry_invalid'), 0]);
    expect(() => createClient(entry, { token: 'k', fetch: () => Promise.reject(new Error('sent')), retry })).toThrow(new TypeError('retry_invalid'));
  });
});

describe('errors, rules, xml, normal & retry-after', () => {
  test('error classes keep codes, status, and messages', () => {
    expect(new ProviderHttpError('rate_limited', 429, 'slow_down', { retryAfterMs: 5000 })).toMatchObject({
      code: 'rate_limited', status: 429, detail: 'slow_down', retryAfterMs: 5000,
    });
    expect([new GrantRevoked(), new SecretUnavailable(), new RefreshBusy()].every(e => e instanceof Error)).toBe(true);
    expect(safeDetail('rate_limit_exceeded')).toBe('rate_limit_exceeded');
    expect(safeDetail('too many requests for user@example.com')).toBeNull();
  });

  test('rules: readPath blocks prototype keys, fill substitutes templates, holds evaluates conditions', () => {
    expect(readPath({ a: { b: 42 }, 'a.b': 99 }, 'a.b')).toBe(99);
    expect(readPath({ a: [{ id: 'x' }] }, 'a.0.id')).toBe('x');
    expect(readPath({}, '__proto__.polluted')).toBeUndefined();
    expect(readPath({}, 'constructor.prototype')).toBeUndefined();
    expect(isRecord({ a: 1 })).toBe(true);
    expect(isRecord([])).toBe(false);
    expect(placeholders('https://{sub}.test/{id}')).toEqual(['sub', 'id']);
    expect(fill('Bearer {token}', k => (k === 'token' ? 'abc' : undefined), 'acme')).toBe('Bearer abc');
    expect(() => fill('{missing}', () => undefined, 'acme')).toThrow('template_missing');
    expect(holds({ status: 429, header: 'x-rem', equals: '0' }, { status: 429, headers: new Headers({ 'x-rem': '0' }), body: null })).toBe(true);
    expect(holds({ path: 'err.code', contains: 'limit' }, { status: 400, headers: new Headers(), body: { err: { code: 'rate_limit' } } })).toBe(true);
  });

  test('xml parses nested elements, entities, and repeated siblings; refuses DOCTYPE', () => {
    expect(readXml('<Root><Item>a &amp; b</Item><Item>c</Item><Empty/></Root>')).toEqual({
      Root: { Item: ['a & b', 'c'], Empty: '' },
    });
    expect(readXml('<!DOCTYPE x><a/>')).toBeUndefined();
    expect(readXml('<unclosed>')).toBeUndefined();
  });

  test('retryAfterMs parses delta-seconds, HTTP-date, and declared waits', () => {
    const now = Date.UTC(2026, 0, 1, 0, 0, 0);
    expect(retryAfterMs(new Headers({ 'retry-after': '3' }), now)).toBe(3000);
    expect(retryAfterMs(new Headers({ 'retry-after': new Date(now + 5000).toUTCString() }), now)).toBe(5000);
    expect(retryAfterMs(new Headers({ 'retry-after': '-5' }), now)).toBeNull();
    expect(retryAfterMs(new Headers(), now, 2500)).toBe(2500);
    expect(retryPolicy({ limit: 3, maxWaitMs: 5000 })).toMatchObject({ limit: 3, maxWaitMs: 5000 });
  });

  test('normal & decodings uncover multi-encoded and case-folded secrets', () => {
    const secret = 'Tok_Secret_1234';
    const doubleEncoded = encodeURIComponent(encodeURIComponent(secret));
    expect(decodings(Buffer.from(doubleEncoded)).some(b => b.toString('latin1').includes(secret))).toBe(true);
    expect(normal(`https://evil.test/?x=${doubleEncoded.toLowerCase()}`).some(b => normal(secret).some(s => b.includes(s)))).toBe(true);
  });
});

describe('guard & sigv4', () => {
  test.each([
    ['127.0.0.1', true], ['10.0.0.1', true], ['169.254.169.254', true],
    ['172.16.0.1', true], ['192.168.1.1', true], ['100.64.0.1', true], ['[::1]', true],
    ['[::ffff:127.0.0.1]', true], ['[fe80::1]', true], ['[fc00::1]', true], ['api.example.com', false],
  ])('blockedHost(%s) === %s', (host, blocked) => {
    expect(blockedHost(host)).toBe(blocked);
  });

  test('guardedFetch refuses private hosts, non-https schemes, and invalid content-length', async () => {
    await expect(guardedFetch('http://127.0.0.1/x')).rejects.toThrow();
    await expect(guardedFetch('https://169.254.169.254/latest')).rejects.toSatisfy(refused);
    let canceled = false;
    const stream = new ReadableStream({ cancel() { canceled = true; } });
    await expect(guardedFetch('https://api.example.com/upload', { method: 'POST', headers: { 'content-length': 'abc' }, body: stream, duplex: 'half' })).rejects.toThrow('body_length_mismatch');
    expect(canceled).toBe(true);
    expect(refused(refusal())).toBe(true);
  });

  test('sigv4 canonicalizes and signs requests deterministically', () => {
    const url = new URL('https://bucket.s3.us-east-1.amazonaws.com/a%20b/c?z=2&a=1');
    canonicalize(url);
    const headers = new Headers({ 'x-amz-content-sha256': sha256('') });
    const [date, auth] = signedHeaders({ accessKey: 'AKIAEXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', region: 'us-east-1', service: 's3' },
      'GET', url, headers, new Date('2026-01-02T03:04:05Z'));
    expect(date).toEqual(['x-amz-date', '20260102T030405Z']);
    expect(auth[1]).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE\/20260102\/us-east-1\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/u);
    expect(canonicalRequest('GET', url, new Headers({ 'x-amz-date': date[1], 'x-amz-content-sha256': sha256('') }), ['host', 'x-amz-content-sha256', 'x-amz-date'])).toContain('a=1&z=2');
  });
});

describe('http client: credentials, base URLs, retries, redirects, downloads & security', () => {
  test('credentials: bearer, custom header, basic, query, sigv4, appKey and preflight validation', () => {
    expect(credentialOf(baseEntry, 'k1', {}).header).toEqual(['authorization', 'Bearer k1']);
    const headerEntry = defineProvider({ ...baseEntry, auth: [{ kind: 'key', send: { header: 'x-api-key', value: 'Key {token}' } }] });
    expect(credentialOf(headerEntry, 'k1', {}).header).toEqual(['x-api-key', 'Key k1']);
    const basicEntry = defineProvider({ ...baseEntry, auth: [{ kind: 'key', send: { basic: ['{token}', ''] } }] });
    expect(credentialOf(basicEntry, 'k1', {}).header).toEqual(['authorization', `Basic ${Buffer.from('k1:').toString('base64')}`]);
    const queryEntry = defineProvider({ ...baseEntry, auth: [{ kind: 'key', send: { query: { key: '{token}' } } }] });
    expect(credentialOf(queryEntry, 'k1', {}).query).toEqual([['key', 'k1']]);
    const appEntry = defineProvider({ ...baseEntry, http: { baseUrl: 'https://api.acme.test', headers: { 'x-app': '{appKey}' } } });
    expect(appKeyOf(appEntry, { appKey: 'app-1' })).toBe('app-1');
    expect(() => appKeyOf(appEntry, { appKey: 'bad\r\n' })).toThrow('header_value_invalid');
    expect(preflight(appEntry, {}, undefined, 'app-1').get('x-app')).toBe('app-1');
    expect(filledHeaders(appEntry, {}, false, undefined, 'app-1').get('x-app')).toBe('app-1');
  });

  test('filledBase enforces host allowlist, choices, path traversal, and port bans', () => {
    const regional = defineProvider({
      ...baseEntry,
      fields: [{ name: 'region', title: 'Region', choices: ['us', 'eu'] }, { name: 'apiKey', title: 'Key', secret: true }],
      http: { baseUrl: 'https://{region}.acme.test/{org}', host: '*.acme.test', bases: { files: 'https://files.acme.test' } },
    });
    expect(filledBase(regional, { region: 'eu', org: 'o1' })).toBe('https://eu.acme.test/o1');
    expect(callBase(regional, { base: 'files' })).toEqual({ baseUrl: 'https://files.acme.test' });
    expect(() => callBase(regional, { base: 'missing' })).toThrow('base_unknown');
    expect(() => filledBase(regional, { region: 'evil', org: 'o1' })).toThrow('base_host_refused');
    expect(() => filledBase(regional, { region: 'us', org: '..' })).toThrow('base_value_invalid');
    const selfHosted = defineProvider({
      ...baseEntry,
      fields: [{ name: 'site', title: 'Site' }, { name: 'apiKey', title: 'Key', secret: true }],
      http: { baseUrl: 'https://{site}', host: '*' },
    });
    expect(filledBase(selfHosted, { site: 'app.example.com:8443/sub' })).toBe('https://app.example.com:8443/sub');
    expect(() => filledBase(selfHosted, { site: 'app.example.com:22' })).toThrow('base_value_invalid');
    expect(() => filledBase(selfHosted, { site: '127.0.0.1' })).toThrow();
    expect(callRequest({ graphql: 'query { me }' }, { variables: { n: 1 } })[1]).toMatchObject({ method: 'POST', json: { query: 'query { me }', variables: { n: 1 } } });
  });

  test('retries 429/500/network errors on reads, respects retry.unless and 401 singleflight renewal', async () => {
    let refreshes = 0;
    const { fetch, calls } = fakeFetch([
      { method: 'GET', url: 'https://api.acme.test/v1/items', respond: sequence(
        () => new Response(null, { status: 429, headers: { 'retry-after': '0' } }),
        () => new Response(null, { status: 503 }),
        () => Response.json({ ok: true }),
      ) },
      { method: 'GET', url: 'https://api.acme.test/v1/auth', respond: req =>
        (req.headers.get('authorization') === 'Bearer fresh' ? Response.json({ ok: true }) : new Response(null, { status: 401 })) },
      { method: 'POST', url: 'https://api.acme.test/v1/items', respond: () => new Response(null, { status: 500 }) },
    ]);
    const retryEntry = defineProvider({ ...baseEntry, http: { baseUrl: 'https://api.acme.test/v1', retry: { limit: 2, maxWaitMs: 50 } } });
    const http = createClient(retryEntry, {
      token: rejected => { if (rejected) refreshes += 1; return Promise.resolve(rejected ? 'fresh' : 'stale'); },
      fetch,
    });
    await expect(http.json('/items')).resolves.toEqual({ ok: true });
    expect(calls.length).toBe(3);
    await expect(http.json('/items', { method: 'POST', json: { a: 1 } })).rejects.toMatchObject({ code: 'unavailable', status: 500 });
    expect(calls.length).toBe(4);
    const [a, b] = await Promise.all([http.json('/auth'), http.json('/auth')]);
    expect([a, b, refreshes]).toEqual([{ ok: true }, { ok: true }, 1]);
  });

  test.each<[string, () => Promise<Response>]>([
    ['a 503', () => Promise.resolve(new Response(null, { status: 503 }))],
    ['a rate limit', () => Promise.resolve(new Response(null, { status: 429, headers: { 'retry-after': '0.01' } }))],
    ['a network error', () => Promise.reject(new TypeError('fetch failed'))],
  ])('a call with a signal is retried after %s like one without', async (_, fail) => {
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(Response.json({ ok: true }))).mockImplementationOnce(fail);
    const http = createClient(retrying({ maxWaitMs: 50 }), { token: 'k', fetch });
    await expect(http.json('/items', { signal: new AbortController().signal })).resolves.toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('an abort during the wait before a retry ends the call at once, and nothing more is sent', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(new Response(null, { status: 429, headers: { 'retry-after': '30' } })));
    const started = Date.now();
    await expect(createClient(retrying({}), { token: 'k', fetch }).json('/items', { signal: AbortSignal.timeout(50) })).rejects.toMatchObject({ code: 'unavailable' });
    expect(Date.now() - started).toBeLessThan(5000);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('a same-value renewal can be retried on a later 401 and old requests use the latest credential', async () => {
    const renewals: string[] = [];
    let resume: () => void = () => { throw new Error('missing delayed request'); };
    const later = new Promise<Response>(resolve => { resume = () => { resolve(new Response(null, { status: 401 })); }; });
    const http = createClient(baseEntry, {
      token: rejected => {
        if (rejected) renewals.push(rejected);
        return Promise.resolve(renewals.length < 2 ? 'initial' : 'fresh');
      },
      fetch: (url, init) => {
        const request = new Request(url, init);
        if (request.headers.get('authorization') === 'Bearer fresh') return Promise.resolve(Response.json(true));
        if (request.url.endsWith('/slow')) return later;
        return Promise.resolve(new Response(null, { status: 401 }));
      },
    });
    const slow = http.request('/slow');
    const first = await http.request('/one');
    const second = await http.request('/two');
    resume();
    expect([first.status, second.status, (await slow).status, renewals]).toEqual([401, 200, 200, ['initial', 'initial']]);
  });

  test('downloads follow cross-origin redirects bare and refuse leaked credentials', async () => {
    const fileEntry = defineProvider({ ...baseEntry, http: { baseUrl: 'https://api.acme.test/v1', headers: { 'x-ver': '1' } } });
    const foreignCalls: Request[] = [];
    const { fetch } = fakeFetch([
      { method: 'GET', url: 'https://api.acme.test/v1/file', respond: () => new Response(null, { status: 302, headers: { location: 'https://cdn.example.com/blob' } }) },
      { method: 'GET', url: 'https://api.acme.test/v1/leak', respond: () => new Response(null, { status: 302, headers: { location: 'https://cdn.example.com/blob?t=secret-tok' } }) },
      { method: 'GET', url: 'https://api.acme.test/v1/linked', respond: () => Response.json({ url: 'https://cdn.example.com/blob' }) },
    ]);
    const foreignFetch: typeof globalThis.fetch = (input, init) => {
      const req = new Request(input, init);
      foreignCalls.push(req);
      return Promise.resolve(new Response('hello-bytes', { status: 200 }));
    };
    const http = createClient(fileEntry, { token: 'secret-tok', fetch, foreignFetch });
    const dl = await http.download('/file');
    expect(await (dl.data as Response).text()).toBe('hello-bytes');
    expect(foreignCalls[0]?.headers.get('authorization')).toBeNull();
    expect(foreignCalls[0]?.headers.get('x-ver')).toBeNull();
    const linked = await http.download('/linked', undefined, 'url');
    expect(await (linked.data as Response).text()).toBe('hello-bytes');
    await expect(http.download('/leak')).rejects.toMatchObject({ code: 'request_failed', detail: 'redirect_refused' });
  });

  test('timeout, hostile non-Response, and custom rate-limit classification', async () => {
    const limited = defineProvider({
      ...baseEntry,
      http: { baseUrl: 'https://api.acme.test/v1', rateLimit: { when: [{ status: 403, header: 'x-remaining', equals: '0' }] } },
    });
    expect(declaredLimit(classify(limited, { status: 403, headers: new Headers({ 'x-remaining': '0' }), data: {} }))).toBeDefined();
    const slow = createClient(baseEntry, {
      token: 'k', timeoutMs: 25,
      fetch: (_i, init) => new Promise((_, reject) => { init?.signal?.addEventListener('abort', () => { reject(new Error('aborted')); }); }),
    });
    await expect(slow.json('/slow')).rejects.toMatchObject({ code: 'unavailable' });
    const hostile = createClient(baseEntry, { token: 'k', fetch: () => Promise.resolve({} as unknown as Response) });
    await expect(hostile.json('/bad')).rejects.toMatchObject({ code: 'invalid_response' });
  });

  test('regression: abort during pacing, adapter TypeError no-retry, mutable headers & download statusText', async () => {
    let called = 0;
    const paced = createClient(baseEntry, {
      token: 'k', minIntervalMs: 200,
      fetch: () => { called += 1; return Promise.resolve(Response.json({ ok: true })); },
    });
    await paced.json('/first');
    const ac = new AbortController();
    const second = paced.json('/second', { signal: ac.signal });
    setTimeout(() => { ac.abort(); }, 10);
    await expect(second).rejects.toMatchObject({ code: 'unavailable' });
    expect(called).toBe(1);

    const retryEntry = defineProvider({ ...baseEntry, http: { baseUrl: 'https://api.acme.test/v1', retry: { limit: 1, maxWaitMs: 10 } } });
    for (const msg of ['adapter bug', 'Load failed', 'cancelled']) {
      let adapterCalls = 0;
      const adapter = createClient(retryEntry, { token: 'k', fetch: () => { adapterCalls += 1; return Promise.reject(new TypeError(msg)); } });
      await expect(adapter.json('/x')).rejects.toMatchObject({ code: 'unavailable' });
      expect(adapterCalls).toBe(1);
    }
    let netCalls = 0;
    const net = createClient(retryEntry, { token: 'k', fetch: () => { netCalls += 1; return netCalls === 1 ? Promise.reject(new TypeError('fetch failed')) : Promise.resolve(Response.json({ ok: true })); } });
    await expect(net.json('/x')).resolves.toEqual({ ok: true });
    expect(netCalls).toBe(2);

    const partial = createClient(baseEntry, {
      token: 'k',
      fetch: () => Promise.resolve(new Response('chunk', { status: 206, statusText: 'Partial Content', headers: { 'x-a': '1' } })),
    });
    const dl = await partial.download('/range');
    expect((dl.data as Response).statusText).toBe('Partial Content');
    dl.headers.set('x-mutated', 'yes');
    expect(dl.headers.get('x-mutated')).toBe('yes');
  });

  test('a client with a pace waits for it before each send and does not use its local clock', async () => {
    const { asked, pace } = recordingPace(0, 120);
    const sent: number[] = [];
    const http = createClient(baseEntry, { token: 'k', minIntervalMs: 5000, pace,
      fetch: () => { sent.push(Date.now()); return Promise.resolve(Response.json({})); } });
    await http.json('/a');
    await http.json('/b');
    expect(asked).toEqual([{ maxWaitMs: 60_000 }, { maxWaitMs: 60_000 }]);
    expect((sent[1] ?? 0) - (sent[0] ?? 0)).toBeGreaterThanOrEqual(110);
    expect((sent[1] ?? 0) - (sent[0] ?? 0)).toBeLessThan(1000);
  });

  test('a rate limit that is retried pushes the shared pace by the stated wait', async () => {
    const { asked, pace } = recordingPace();
    const respond = sequence(() => new Response(null, { status: 429, headers: { 'retry-after': '1' } }), () => Response.json({ ok: true }));
    const http = createClient(retrying({ limit: 1 }), { token: 'k', pace,
      fetch: () => Promise.resolve(respond()) });
    vi.useFakeTimers();
    try {
      const call = http.json('/a');
      await vi.advanceTimersByTimeAsync(1000);
      await expect(call).resolves.toEqual({ ok: true });
    } finally {
      vi.useRealTimers();
    }
    expect(asked).toEqual([{ maxWaitMs: 60_000 }, { holdMs: 1000 }, { maxWaitMs: 60_000 }]);
  });

  test('a rate limit that is not retried pushes the shared pace too', async () => {
    const { asked, pace } = recordingPace();
    const respond = sequence(() => new Response(null, { status: 429, headers: { 'retry-after': '2' } }), () => new Response(null, { status: 429 }));
    const http = createClient(retrying({ limit: 1, defaultWaitMs: 30 }), { token: 'k', pace,
      fetch: () => Promise.resolve(respond()) });
    const call = http.json('/a', { method: 'POST', json: {}, retry: { limit: 0 } });
    await expect(call).rejects.toMatchObject({ code: 'rate_limited' });
    expect(asked.at(-1)).toEqual({ holdMs: 2000 });
    expect(asked).toHaveLength(2);
    await expect(http.json('/a', { method: 'POST', json: {}, retry: { limit: 0 } })).rejects.toMatchObject({ code: 'rate_limited', retryAfterMs: null });
    expect(asked.at(-1)).toEqual({ holdMs: 30 });
  });

  test('a rate limit carried in a 200 answer holds the pace, and a plain 200 asks for no hold', async () => {
    const body = { errors: [{ code: 'RATE' }] };
    const asks = async (errors?: Entry['errors']) => {
      const { asked, pace } = recordingPace();
      const failing = defineProvider({ ...retrying({ limit: 1, defaultWaitMs: 30 }), ...errors && { errors } });
      const http = createClient(failing, { token: 'k', pace, fetch: () => Promise.resolve(Response.json(body)) });
      const outcome = await http.json('/a', { method: 'POST', json: {} }).then(() => 'answered', (error: unknown) => (error as ProviderHttpError).code);
      return [outcome, asked];
    };
    expect(await asks()).toEqual(['answered', [{ maxWaitMs: 60_000 }]]);
    expect(await asks({ detail: 'errors.0.code', failed: { path: 'errors.0' }, rules: [{ when: { detail: 'RATE' }, code: 'rate_limited' }] }))
      .toEqual(['rate_limited', [{ maxWaitMs: 60_000 }, { holdMs: 30 }]]);
  });

  test('a hold is never longer than a client may wait, so a provider cannot park the other callers for a day', async () => {
    const held = async (retry?: { limit: number; maxWaitMs?: number }, seconds = 86_400) => {
      const { asked, pace } = recordingPace();
      const http = createClient(retry ? retrying(retry) : baseEntry, { token: 'k', pace,
        fetch: () => Promise.resolve(new Response(null, { status: 429, headers: { 'retry-after': String(seconds) } })) });
      await expect(http.json('/a', { method: 'POST', json: {}, retry: { limit: 0 } })).rejects.toMatchObject({ code: 'rate_limited', retryAfterMs: seconds * 1000 });
      return asked;
    };
    expect([await held(), await held({ limit: 1 }), await held({ limit: 1, maxWaitMs: 5000 })])
      .toEqual([[{ maxWaitMs: 60_000 }, { holdMs: 60_000 }], [{ maxWaitMs: 60_000 }, { holdMs: 60_000 }], [{ maxWaitMs: 5000 }, { holdMs: 5000 }]]);
    expect([await held({ limit: 0, maxWaitMs: 5000 }), await held({ limit: 1, maxWaitMs: 200_000_000 }), await held({ limit: 1, maxWaitMs: 1000.5 }),
      await held({ limit: 1, maxWaitMs: 0 })]).toEqual([[{ maxWaitMs: 5000 }, { holdMs: 5000 }], [{ maxWaitMs: 86_400_000 }, { holdMs: 86_400_000 }],
      [{ maxWaitMs: 1001 }, { holdMs: 1001 }], [{ maxWaitMs: 60_000 }]]);
    // Only a stated wait over a day can show the day's ceiling.
    expect(await held({ limit: 1, maxWaitMs: 200_000_000 }, 172_800)).toEqual([{ maxWaitMs: 86_400_000 }, { holdMs: 86_400_000 }]);
  });

  test.each([
    ['a longer wait of the client is accepted and held', { maxWaitMs: 2000 }, {}, { maxWaitMs: 2000 }, { holdMs: 2000 }],
    ['a shorter one is the longest it waits for its turn, and lets nobody send sooner', { maxWaitMs: 5 }, {}, { maxWaitMs: 5 }, { holdMs: 1000 }],
    ['a call has its own', { maxWaitMs: 5 }, { maxWaitMs: 0 }, { maxWaitMs: 1 }, { holdMs: 1000 }],
    ['a longer wait of one call is accepted and held', { maxWaitMs: 5 }, { maxWaitMs: 2000 }, { maxWaitMs: 2000 }, { holdMs: 2000 }],
    ['a client that never sends again waits for its turn as any other', { limit: 0 }, {}, { maxWaitMs: 1000 }, { holdMs: 1000 }],
  ])('the shared pace under a retry of the app: %s', async (_name, retry, own, accepted, held) => {
    for (const [header, hold] of [['3', held], [undefined, { holdMs: 30 }]] as const) {
      const { asked, pace } = recordingPace();
      const http = createClient(retrying({ limit: 1, maxWaitMs: 1000, defaultWaitMs: 30 }), { token: 'k', pace, retry,
        fetch: () => Promise.resolve(new Response(null, { status: 429, headers: header === undefined ? {} : { 'retry-after': header } })) });
      await expect(http.json('/a', { retry: { limit: 0, ...own } })).rejects.toMatchObject({ code: 'rate_limited' });
      expect(asked).toEqual([accepted, hold]);
    }
  });

  test('retries that only the app turned on hold the shared pace too', async () => {
    const { asked, pace } = recordingPace();
    const respond = sequence(() => new Response(null, { status: 429 }), () => Response.json({ ok: true }));
    const http = createClient(baseEntry, { token: 'k', pace, retry: { limit: 1, maxWaitMs: 10 }, fetch: () => Promise.resolve(respond()) });
    await expect(http.json('/a')).resolves.toEqual({ ok: true });
    expect(asked).toEqual([{ maxWaitMs: 10 }, { holdMs: 1000 }, { maxWaitMs: 10 }]);
  });

  test('a rate limit that states no wait holds the shared pace for the default wait', async () => {
    const { asked, pace } = recordingPace();
    const http = createClient(retrying({ limit: 1, defaultWaitMs: 30 }), { token: 'k', pace,
      fetch: () => Promise.resolve(new Response(null, { status: 429, headers: { 'retry-after': '0' } })) });
    await expect(http.json('/a', { method: 'POST', json: {}, retry: { limit: 0 } })).rejects.toMatchObject({ code: 'rate_limited' });
    expect(asked.at(-1)).toEqual({ holdMs: 30 });
  });

  test('a retried rate limit that states no wait holds the shared pace for the default the entry declares for its limits', async () => {
    const { asked, pace } = recordingPace();
    const limitEntry = defineProvider({ ...baseEntry, http: { baseUrl: 'https://api.acme.test/v1', retry: { limit: 1 }, rateLimit: { defaultWaitMs: 5000, when: [{ status: 429 }] } } });
    const respond = sequence(() => new Response(null, { status: 429 }), () => Response.json({ ok: true }));
    const http = createClient(limitEntry, { token: 'k', pace,
      fetch: () => Promise.resolve(respond()) });
    vi.useFakeTimers();
    try {
      const call = http.json('/a');
      await vi.advanceTimersByTimeAsync(1000);
      await expect(call).resolves.toEqual({ ok: true });
    } finally {
      vi.useRealTimers();
    }
    expect(asked).toEqual([{ maxWaitMs: 60_000 }, { holdMs: 5000 }, { maxWaitMs: 60_000 }]);
  });

  test('a rate limit that is retried and then answered with another holds the shared pace once per answer', async () => {
    const { asked, pace } = recordingPace();
    const http = createClient(retrying({ limit: 1, defaultWaitMs: 5 }), { token: 'k', pace,
      fetch: () => Promise.resolve(new Response(null, { status: 429 })) });
    await expect(http.json('/a')).rejects.toMatchObject({ code: 'rate_limited' });
    expect(asked).toEqual([{ maxWaitMs: 60_000 }, { holdMs: 5 }, { maxWaitMs: 60_000 }, { holdMs: 5 }]);
  });

  test('a pace that fails fails the call, and nothing is sent', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const http = createClient(baseEntry, { token: 'k', pace: () => Promise.reject(new Error('store down')), fetch });
    await expect(http.json('/a')).rejects.toThrow('store down');
    expect(fetch).not.toHaveBeenCalled();
  });

  test('an aborted call stops waiting on the pace and does not send', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const http = createClient(baseEntry, { token: 'k', pace: () => Promise.resolve(5000), fetch });
    const ac = new AbortController();
    const call = http.json('/a', { signal: ac.signal });
    setTimeout(() => { ac.abort(); }, 20);
    await expect(call).rejects.toMatchObject({ code: 'unavailable' });
    expect(fetch).not.toHaveBeenCalled();
  });

  test('a wait longer than the client accepts fails at once as a rate limit, and nothing is sent', async () => {
    const { asked, pace } = recordingPace(60_001);
    const fetch = vi.fn<typeof globalThis.fetch>();
    const http = createClient(baseEntry, { token: 'k', pace, fetch });
    await expect(http.json('/a')).rejects.toMatchObject({ code: 'rate_limited', status: null, detail: 'paced', retryAfterMs: 60_001 });
    expect(asked).toEqual([{ maxWaitMs: 60_000 }]);
    expect(fetch).not.toHaveBeenCalled();
  });

  test.each([[5000, 5000], [0, 60_000]])('an entry whose retry.maxWaitMs is %d accepts a wait of %d on the pace', async (declared, accepted) => {
    const { asked, pace } = recordingPace(accepted + 1);
    const http = createClient(retrying({ limit: 1, maxWaitMs: declared }), { token: 'k', pace, fetch: vi.fn<typeof globalThis.fetch>() });
    await expect(http.json('/a')).rejects.toMatchObject({ detail: 'paced', retryAfterMs: accepted + 1 });
    expect(asked).toEqual([{ maxWaitMs: accepted }]);
  });

  test('an aborted call does not wait for a store that never answers', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const http = createClient(baseEntry, { token: 'k', pace: () => new Promise(() => undefined), fetch });
    const ac = new AbortController();
    const call = http.json('/a', { signal: ac.signal });
    setTimeout(() => { ac.abort(); }, 20);
    await expect(call).rejects.toMatchObject({ code: 'unavailable' });
    expect(fetch).not.toHaveBeenCalled();
  });

  test('a call aborted inside the store call itself does not wait for its answer', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const ac = new AbortController();
    const http = createClient(baseEntry, { token: 'k', pace: () => { ac.abort(); return new Promise(() => undefined); }, fetch });
    await expect(http.json('/a', { signal: ac.signal })).rejects.toMatchObject({ code: 'unavailable' });
    expect(fetch).not.toHaveBeenCalled();
  });

  test('a call aborted while the store takes its hold still reports the rate limit', async () => {
    const ac = new AbortController();
    const http = createClient(baseEntry, { token: 'k', fetch: () => Promise.resolve(new Response(null, { status: 429, headers: { 'retry-after': '7' } })),
      pace: ask => { if ('maxWaitMs' in ask) return Promise.resolve(0); setTimeout(() => { ac.abort(); }, 20); return new Promise(() => undefined); } });
    await expect(http.json('/a', { signal: ac.signal })).rejects.toMatchObject({ code: 'rate_limited', retryAfterMs: 7000 });
  });

  test('a store that rejects after the call was aborted leaves no unhandled rejection', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      let fail: (error: Error) => void = () => undefined;
      const http = createClient(baseEntry, { token: 'k', pace: () => new Promise((_, reject) => { fail = reject; }), fetch: vi.fn<typeof globalThis.fetch>() });
      const ac = new AbortController();
      const call = http.json('/a', { signal: ac.signal });
      setTimeout(() => { ac.abort(); }, 20);
      await expect(call).rejects.toMatchObject({ code: 'unavailable' });
      fail(new Error('store down'));
      await new Promise(resolve => { setImmediate(resolve); });
      expect(unhandled).not.toHaveBeenCalled();
    } finally { process.off('unhandledRejection', unhandled); }
  });

  test('a hold that fails after a rate limit that is not retried still reports the rate limit, without the credential', async () => {
    const storeError = new Error('store down');
    const http = createClient(defineProvider({ ...baseEntry, errors: { detail: 'error' } }), { token: 'secret-token',
      pace: ask => ('holdMs' in ask ? Promise.reject(storeError) : Promise.resolve(0)),
      fetch: () => Promise.resolve(Response.json({ error: 'secret-token' }, { status: 429, headers: { 'retry-after': '7' } })) });
    await expect(http.json('/a', { method: 'POST', json: {} })).rejects.toMatchObject({ code: 'rate_limited', retryAfterMs: 7000, detail: null, cause: storeError });
  });

  test('a hold that fails before a retry fails the call with the store\'s own error', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(new Response(null, { status: 429, headers: { 'retry-after': '1' } })));
    const http = createClient(retrying({ limit: 1 }), { token: 'k',
      pace: ask => ('holdMs' in ask ? Promise.reject(new Error('store down')) : Promise.resolve(0)), fetch });
    await expect(http.json('/a')).rejects.toThrow('store down');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
