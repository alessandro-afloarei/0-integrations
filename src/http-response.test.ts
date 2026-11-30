import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defineProvider, type Entry } from './catalogue.js';
import { breakcold } from './catalogue/breakcold.js';
import { fireflies } from './catalogue/fireflies.js';
import { github } from './catalogue/github.js';
import { google } from './catalogue/google.js';
import { hubspot } from './catalogue/hubspot.js';
import { lusha } from './catalogue/lusha.js';
import { slack } from './catalogue/slack.js';
import { GrantRevoked, ProviderHttpError } from './errors.js';
import { classify, codeOf, readCappedBody, retryPolicy, safeDetail, waitOf } from './http-response.js';
import { createClient } from './http.js';
import { fakeFetch } from './testing.js';

test.each([
  ['usage_limit', [], 'usage_limit'],
  ['AUTH.AUTHENTICATION.API_KEY_INVALID', [], 'AUTH.AUTHENTICATION.API_KEY_INVALID'],
  ['provider/insufficient_permissions', [], 'provider.insufficient_permissions'],
  ['errors/disconnected_account', [], 'errors.disconnected_account'],
  ['x'.repeat(65), [], null], ['usage limit; email=a@b.test', [], null], ['', [], null], ['error\nprivate', [], null],
  ['xoxb_token', ['xoxb_token'], null], ['bad_code', ['', 'other'], 'bad_code'], ['fixture/key', ['fixture.key'], null],
  ['abc.def', ['abc/def'], null], ['key', [' key '], null], ['a_code', ['  '], 'a_code'],
] as const)('safeDetail(%j, %j) is %j', (code, secrets, detail) => {
  expect(safeDetail(code, secrets)).toBe(detail);
});

const NOW = Date.parse('2026-11-01T12:00:00Z');
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(NOW); });
afterEach(() => vi.useRealTimers());
type Rules = Pick<Entry, 'http' | 'errors'>;
const BASE = { baseUrl: 'https://api.acme.test' };
const response = (status: number, data: unknown, headers: Record<string, string> = {}) => ({ status, headers: new Headers(headers), data });
const fail = (entry: Rules, status: number, data: unknown, headers?: Record<string, string>) => {
  const error = classify(entry, response(status, data, headers));
  return error instanceof ProviderHttpError
    ? { code: error.code, status: error.status, detail: error.detail, retryAfterMs: error.retryAfterMs } : error;
};

/** Codes before statuses, a 2xx that `failed` marks, and a wait in the body as an epoch in milliseconds. */
const graph: Rules = {
  http: { ...BASE, retry: { limit: 0, wait: { path: 'errors.0.wait', unit: 'epochMs' } } },
  errors: { detail: ['errors.0.code', 'errors.0.ext.code'], failed: { path: 'errors.0' }, rules: [
    { when: { detail: 'denied' }, code: 'rejected' }, { when: { detail: 'slow_down' }, code: 'rate_limited' },
    { when: { detail: true }, code: 'request_failed' }, { when: { status: 'error' }, code: 'unavailable' },
  ] },
};

test.each([
  [500, 'denied', 'rejected'], [429, 'denied', 'rejected'], [200, 'slow_down', 'rate_limited'],
  [404, 'other', 'request_failed'], [503, undefined, 'unavailable'],
] as const)('rules in order, a code before the status: %i with %j is %s', (status, code, expected) => {
  for (const error of [{ code }, { ext: { code } }]) {
    expect(fail(graph, status, { errors: [error] })).toMatchObject({ code: expected, status, detail: code ?? null });
  }
});

test('a 2xx is an error only where `failed` holds, and one with no code is request_failed', () => {
  for (const error of [null, { message: 'private' }]) {
    expect(fail(graph, 200, { errors: [error] })).toEqual({ code: 'request_failed', status: 200, detail: null, retryAfterMs: null });
  }
  expect(classify(graph, response(200, { errors: [] }))).toBeNull();
  expect(classify(graph, response(200, {}))).toBeNull();
});

test("the body's epoch wait, after Retry-After, read from the first error only", () => {
  const limited = (wait: unknown) => ({ errors: [{ code: 'slow_down', wait }] });
  expect(fail(graph, 200, limited(NOW + 4000))).toMatchObject({ retryAfterMs: 4000 });
  expect(fail(graph, 200, limited(NOW + 4000), { 'Retry-After': '2' })).toMatchObject({ retryAfterMs: 2000 });
  expect(fail(graph, 200, { errors: [{ code: 'denied' }, { wait: NOW + 4000 }] })).toMatchObject({ retryAfterMs: null });
  for (const [wait, ms] of [[NOW - 1, null], [NOW, null], [NOW + 0.5, 1], [String(NOW), null], [-1, null]] as const) {
    expect(fail(graph, 200, limited(wait))).toMatchObject({ retryAfterMs: ms });
  }
});

test('a wait too large is measured in milliseconds: carried while it is a safe number of them, else the largest', () => {
  // An instant past the safe integers in its own unit can still be a safe number of milliseconds away.
  const far = Number.MAX_SAFE_INTEGER + 1;
  expect(fail(graph, 200, { errors: [{ code: 'slow_down', wait: far }] })).toMatchObject({ retryAfterMs: far - NOW });
  const reset: Rules = { http: { ...BASE, retry: { wait: { header: 'ratelimit-reset', unit: 's' } } } };
  expect(fail(reset, 429, {}, { 'ratelimit-reset': String(Number.MAX_SAFE_INTEGER) })).toMatchObject({ retryAfterMs: Number.MAX_SAFE_INTEGER });
});

/** A rate limit without a 429: by a header with a reset, by a message, by the provider's code. */
const limits: Rules = {
  http: { ...BASE, rateLimit: { defaultWaitMs: 60_000, when: [
    { status: 403, header: 'x-left', equals: '0', wait: { header: 'x-reset', unit: 'epochSeconds' } },
    { status: 403, path: 'message', contains: 'slow down' }, { status: 403, detail: 'quota' },
  ] } },
  errors: { detail: 'error.code' },
};

test('a declared rate limit waits its reset, or a later Retry-After, else the default', () => {
  const reset = String(NOW / 1000 + 90);
  expect(fail(limits, 403, {}, { 'x-left': '0', 'x-reset': reset })).toMatchObject({ code: 'rate_limited', retryAfterMs: 90_000 });
  expect(fail(limits, 403, {}, { 'x-left': '0', 'x-reset': 'soon' })).toMatchObject({ code: 'rate_limited', retryAfterMs: 60_000 });
  expect(fail(limits, 403, {}, { 'x-left': '0', 'x-reset': reset, 'Retry-After': '30' })).toMatchObject({ retryAfterMs: 90_000 });
  expect(fail(limits, 403, {}, { 'x-left': '0', 'x-reset': String(NOW / 1000 + 10), 'Retry-After': '30' })).toMatchObject({ retryAfterMs: 30_000 });
  expect(fail(limits, 403, {}, { 'x-left': '0', 'x-reset': 'soon', 'Retry-After': '30' })).toMatchObject({ retryAfterMs: 30_000 });
  expect(fail(limits, 403, { message: 'Please SLOW DOWN' })).toMatchObject({ code: 'rate_limited', retryAfterMs: 60_000 });
  expect(fail(limits, 403, { error: { code: 'quota' } })).toMatchObject({ code: 'rate_limited', detail: 'quota', retryAfterMs: 60_000 });
  expect(fail(limits, 403, { error: { code: 403 } })).toMatchObject({ code: 'rejected', detail: '403', retryAfterMs: null });
  expect(fail(limits, 429, {})).toMatchObject({ code: 'rate_limited', retryAfterMs: null });
  expect(fail(limits, 403, {})).toMatchObject({ code: 'rejected', retryAfterMs: null });
});

test("a declared rate limit's error carries the stated wait (Retry-After, else retry.wait), or the rule's own when later", () => {
  const both: Rules = { http: { ...BASE, retry: { limit: 0, wait: { path: 'waitMs', unit: 'ms' } },
    rateLimit: { when: [{ status: 429, wait: { header: 'x-reset', unit: 's' } }] } } };
  expect(fail(both, 429, { waitMs: 15_000 }, { 'x-reset': '9' })).toMatchObject({ code: 'rate_limited', retryAfterMs: 15_000 });
  expect(fail(both, 429, { waitMs: 5000 }, { 'x-reset': '9' })).toMatchObject({ code: 'rate_limited', retryAfterMs: 9000 });
  expect(fail(both, 429, {}, { 'x-reset': '9' })).toMatchObject({ code: 'rate_limited', retryAfterMs: 9000 });
  expect(fail(both, 429, { waitMs: 15_000 }, { 'x-reset': '9', 'Retry-After': '2' })).toMatchObject({ retryAfterMs: 9000 });
  expect(fail(both, 429, { waitMs: 5000 }, { 'x-reset': '9', 'Retry-After': '20' })).toMatchObject({ retryAfterMs: 20_000 });
});

test('a rule with no status holds on any status and names its own detail', () => {
  const plan: Rules = { http: BASE, errors: { rules: [{ when: { path: 'message', startsWith: 'Feature off' },
    code: 'request_failed', detail: 'feature_off' }] } };
  expect(fail(plan, 403, { message: 'Feature off for this plan' })).toMatchObject({ code: 'request_failed', status: 403, detail: 'feature_off' });
  expect(fail(plan, 401, { message: 'Feature off' })).toMatchObject({ code: 'request_failed', status: 401, detail: 'feature_off' });
  expect(fail(plan, 403, { message: 'Inactive' })).toMatchObject({ code: 'rejected', detail: null });
});

test('a revoked code is GrantRevoked, a slash becomes a dot, a body wait in milliseconds', () => {
  const chat: Rules = { http: { ...BASE, retry: { defaultWaitMs: 0, wait: { path: 'error.waitMs', unit: 'ms' } } },
    errors: { detail: 'error.code', failed: { path: 'ok', equals: false }, revoked: ['gone'] } };
  const gone = classify(chat, response(200, { ok: false, error: { code: 'gone' } }));
  expect(gone).toBeInstanceOf(GrantRevoked);
  expect(gone).toMatchObject({ detail: 'gone' });
  expect(fail(chat, 200, { ok: false, error: { code: 'busy' } })).toMatchObject({ code: 'request_failed', status: 200, detail: 'busy' });
  expect(classify(chat, response(200, { ok: true }))).toBeNull();
  expect(fail(chat, 429, { error: { code: 'kind/limit', waitMs: 12.1 } }))
    .toMatchObject({ code: 'rate_limited', detail: 'kind.limit', retryAfterMs: 13 });
});

test('codeOf, waitOf and retryPolicy', () => {
  expect(codeOf({ detail: ['a', 'b'] }, { a: 7.5, b: 'x' })).toBe('x');
  expect(codeOf({ detail: ['a', 'b'] }, { a: '', b: 'x' })).toBe('x');
  expect(codeOf({ detail: 'a' }, { a: { a: 'x' } })).toBeUndefined();
  expect(codeOf({ detail: 'a', allow: ['KNOWN'] }, { a: 'OTHER' })).toBeUndefined();
  expect(codeOf({ detail: 'a', allow: ['KNOWN'] }, { a: 'KNOWN' })).toBe('KNOWN');
  expect(codeOf(undefined, { error: 'x' })).toBeUndefined();
  expect(waitOf({ path: 'w', unit: 'ms' }, { headers: new Headers(), body: { w: '1' } }, NOW)).toBeUndefined();
  expect(waitOf({ header: ['a', 'b'], unit: 's' }, { headers: new Headers({ a: '2', b: '1.5' }), body: {} }, NOW)).toBe(2000);
  expect(waitOf({ header: 'a', unit: 'epochMs' }, { headers: new Headers({ a: String(NOW + 40) }), body: {} }, NOW)).toBe(40);
  // An HTTP-date, read as `Retry-After` reads one: the wait until it, 0 once past, none when it is no HTTP-date.
  const dated = (value: string) => waitOf({ header: 'ratelimit-reset', unit: 'httpDate' }, { headers: new Headers({ 'ratelimit-reset': value }), body: {} }, NOW);
  expect([dated(new Date(NOW + 5000).toUTCString()), dated('Sunday, 01-Nov-26 12:00:05 GMT'), dated('Sun Nov  1 12:00:05 2026'),
    dated(new Date(NOW - 5000).toUTCString())]).toEqual([5000, 5000, 5000, 0]);
  // (A header's trailing space never reaches it: `Headers` trims a value.)
  for (const value of ['Mon, 01 Nov 2026 12:00:05 GMT', 'Sun, 31 Nov 2026 12:00:05 GMT', 'Sun, 01 nov 2026 12:00:05 GMT', '5']) {
    expect(dated(value), value).toBeUndefined();
  }
  expect(waitOf({ path: 'w', unit: 'epochSeconds' }, { headers: new Headers(), body: { w: NOW / 1000 + 2 } }, NOW)).toBe(2000);
  for (const value of ['-1', '1e3', '0x10', '', '0']) expect(waitOf({ header: 'a', unit: 's' }, { headers: new Headers({ a: value }), body: {} }, NOW)).toBeUndefined();
  expect(retryPolicy(undefined)).toEqual({ limit: 0, maxWaitMs: 0, defaultWaitMs: 0 });
  expect(retryPolicy({})).toEqual({ limit: 1, maxWaitMs: 60_000, defaultWaitMs: 1000 });
  expect(retryPolicy({ limit: 0, wait: { path: 'w', unit: 'epochMs' } })).toEqual({ limit: 0, maxWaitMs: 0, defaultWaitMs: 0 });
  expect(retryPolicy({ limit: 3, defaultWaitMs: 30_000 })).toEqual({ limit: 3, maxWaitMs: 60_000, defaultWaitMs: 30_000 });
});

test.each([
  [500, 'auth_failed', 'rejected'], [429, 'auth_failed', 'rejected'], [401, 'too_many_requests', 'rejected'],
  [500, 'too_many_requests', 'rate_limited'], [200, 'too_many_requests', 'rate_limited'], [429, undefined, 'rate_limited'],
  [200, 'object_not_found', 'not_found'], [429, 'object_not_found', 'rate_limited'], [404, 'object_not_found', 'not_found'],
  [500, 'query_too_big', 'request_failed'], [408, 'timeout', 'request_failed'], [503, undefined, 'unavailable'],
] as const)('Fireflies: GraphQL codes before statuses, HTTP %i with %j is %s', (status, code, expected) => {
  for (const error of [{ code }, { extensions: { code } }]) {
    expect(fail(fireflies, status, { errors: [error] })).toMatchObject({ code: expected, status, detail: code ?? null });
  }
});

test('Fireflies: a codeless error inside a 200 is request_failed, an empty list is success', () => {
  for (const error of [null, { message: 'private' }, { extensions: {} }]) {
    expect(fail(fireflies, 200, { errors: [error], data: {} })).toEqual({ code: 'request_failed', status: 200, detail: null, retryAfterMs: null });
  }
  expect(classify(fireflies, response(200, { errors: [], data: {} }))).toBeNull();
  expect(classify(fireflies, response(200, {}))).toBeNull();
});

test("Fireflies: the first error's epoch-ms wait, the header first", () => {
  const limited = { errors: [{ code: 'too_many_requests', extensions: { metadata: { retryAfter: NOW + 4000 } } }] };
  expect(fail(fireflies, 200, limited)).toMatchObject({ retryAfterMs: 4000 });
  expect(fail(fireflies, 200, limited, { 'Retry-After': '2' })).toMatchObject({ retryAfterMs: 2000 });
  expect(fail(fireflies, 200, { errors: [{ code: 'auth_failed' }, { code: 'x', extensions: { metadata: { retryAfter: NOW + 4000 } } }] }))
    .toMatchObject({ code: 'rejected', retryAfterMs: null });
});

test('GitHub: three 403 rules, the reset only when none remain', () => {
  const reset = String(NOW / 1000 + 90);
  expect(fail(github, 403, {}, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset })).toMatchObject({ code: 'rate_limited', retryAfterMs: 90_000 });
  expect(fail(github, 429, {}, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset })).toMatchObject({ code: 'rate_limited', retryAfterMs: 90_000 });
  expect(fail(github, 403, {}, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': 'soon' })).toMatchObject({ retryAfterMs: 60_000 });
  expect(fail(github, 403, {}, { 'retry-after': '30' })).toMatchObject({ code: 'rate_limited', retryAfterMs: 30_000 });
  expect(fail(github, 403, { message: 'You have exceeded a secondary rate limit' })).toMatchObject({ code: 'rate_limited', retryAfterMs: 60_000 });
  expect(fail(github, 429, {})).toMatchObject({ code: 'rate_limited', retryAfterMs: 60_000 });
  expect(fail(github, 403, { message: 'Resource not accessible' })).toMatchObject({ code: 'rejected', retryAfterMs: null });
});

test('Lusha: the v3 message is request_failed, any other 403 rejected', () => {
  expect(fail(lusha, 403, { message: 'V3 API access is not enabled for this account' })).toMatchObject({ code: 'request_failed', status: 403, detail: 'v3_not_enabled' });
  expect(fail(lusha, 403, { message: 'Account inactive' })).toMatchObject({ code: 'rejected', detail: null });
});

/** A key sent bare in a header, and the provider's code at `type` (`provider/insufficient_permissions`). */
const headerKey = defineProvider({ id: 'header-key', name: 'Header key', auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: BASE, errors: { detail: 'type' } });

test("Breakcold's body wait in milliseconds and code at error.code; a slash in a code made a dot", () => {
  expect(fail(breakcold, 429, { error: { code: 'usage_limit', retryAfterMs: 12.1 } })).toMatchObject({ code: 'rate_limited', detail: 'usage_limit', retryAfterMs: 13 });
  expect(fail(breakcold, 402, { error: { code: { id: 7 } } })).toMatchObject({ code: 'request_failed', detail: null });
  expect(fail(headerKey, 403, { type: 'provider/insufficient_permissions' })).toMatchObject({ code: 'rejected', detail: 'provider.insufficient_permissions' });
});

test("an answer's code holding the credential its request sent is no detail", async () => {
  const key = 'uk_live.Abc-123';
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ type: key }, { status: 403 }) }]);
  const client = createClient(headerKey, { token: () => Promise.resolve(key), fetch: fake.fetch });
  const answer = await client.request('/accounts');
  expect(classify(headerKey, answer)).toMatchObject({ code: 'rejected', detail: null });
  expect(fail(headerKey, 403, { type: key })).toMatchObject({ code: 'rejected', detail: key });
});

test('Google: a numeric error.code is no code, so the reason decides', () => {
  expect(fail(google, 403, { error: { code: 403, status: 'PERMISSION_DENIED', errors: [{ reason: 'userRateLimitExceeded' }] } }))
    .toMatchObject({ code: 'rate_limited', detail: 'userRateLimitExceeded', retryAfterMs: 60_000 });
  expect(fail(google, 403, { error: { code: 403, errors: [{ reason: 'insufficientPermissions' }] } }))
    .toMatchObject({ code: 'rejected', detail: 'insufficientPermissions', retryAfterMs: null });
  expect(fail(google, 401, { error: { status: 'UNAUTHENTICATED' } })).toMatchObject({ code: 'rejected', detail: 'UNAUTHENTICATED' });
});

test('HubSpot: only an allowed category is a detail', () => {
  expect(fail(hubspot, 403, { category: 'MISSING_SCOPES' })).toMatchObject({ code: 'rejected', detail: 'MISSING_SCOPES' });
  expect(fail(hubspot, 403, { category: 'UNKNOWN_CATEGORY' })).toMatchObject({ detail: null });
  expect(fail(hubspot, 403, { category: { category: 'MISSING_SCOPES' } })).toMatchObject({ detail: null });
});

test('Slack: ok:false inside a 200 is request_failed, a gone token is GrantRevoked', () => {
  expect(fail(slack, 200, { ok: false, error: 'channel_not_found' })).toMatchObject({ code: 'request_failed', status: 200, detail: 'channel_not_found' });
  const gone = classify(slack, response(200, { ok: false, error: 'token_revoked' }));
  expect(gone).toBeInstanceOf(GrantRevoked);
  expect(gone).toMatchObject({ detail: 'token_revoked' });
  expect(classify(slack, response(200, { ok: true }))).toBeNull();
});

test('a `failed` condition reads the provider code: `detail: true` marks a 200 that names one', () => {
  const coded: Rules = { http: BASE, errors: { detail: 'error', failed: { detail: true } } };
  expect(fail(coded, 200, { error: 'stale' })).toEqual({ code: 'request_failed', status: 200, detail: 'stale', retryAfterMs: null });
  expect(classify(coded, response(200, {}))).toBeNull();
});

test("an error a rule decides carries Retry-After, never the declared rate limit's wait", () => {
  const both: Rules = { http: { ...BASE, rateLimit: { defaultWaitMs: 60_000, when: [{ status: 403 }] } },
    errors: { rules: [{ when: { status: 403 }, code: 'rejected' }] } };
  expect(fail(both, 403, {})).toMatchObject({ code: 'rejected', retryAfterMs: null });
  expect(fail(both, 403, {}, { 'Retry-After': '30' })).toMatchObject({ code: 'rejected', retryAfterMs: 30_000 });
});

test.each(['a b', 'a@b.test', 'error\nprivate', 'x'.repeat(65)])('an unsafe provider code %j is no detail', code => {
  expect(fail({ http: BASE, errors: { detail: 'error' } }, 400, { error: code })).toMatchObject({ code: 'request_failed', detail: null });
  const gone = classify({ http: BASE, errors: { detail: 'error', revoked: [code] } }, response(400, { error: code }));
  expect(gone).toBeInstanceOf(GrantRevoked);
  expect(gone).toMatchObject({ detail: null });
});

test('a reset already past states none, so the default; one beyond the safe range the largest; a negative body wait none', () => {
  expect(fail(limits, 403, {}, { 'x-left': '0', 'x-reset': String(NOW / 1000 - 10) })).toMatchObject({ code: 'rate_limited', retryAfterMs: 60_000 });
  expect(fail(limits, 403, {}, { 'x-left': '0', 'x-reset': String(NOW / 1000 - 10), 'Retry-After': '3' })).toMatchObject({ retryAfterMs: 3000 });
  const noDefault: Rules = { http: { ...BASE, rateLimit: { when: [{ status: 429, wait: { header: 'x-reset', unit: 'epochSeconds' } }] } } };
  expect(fail(noDefault, 429, {}, { 'x-reset': String(NOW / 1000 - 10) })).toMatchObject({ code: 'rate_limited', retryAfterMs: null });
  expect(fail(limits, 403, {}, { 'x-left': '0', 'x-reset': String(Number.MAX_SAFE_INTEGER) }))
    .toMatchObject({ code: 'rate_limited', retryAfterMs: Number.MAX_SAFE_INTEGER });
  const chat: Rules = { http: { ...BASE, retry: { wait: { path: 'waitMs', unit: 'ms' } } } };
  expect(fail(chat, 429, { waitMs: -5 })).toMatchObject({ code: 'rate_limited', retryAfterMs: null });
});

test('a code that is a non-negative safe integer is read as its digits; any other number, a boolean or an object is none', () => {
  const at = { detail: 'error.code' } as const;
  expect(codeOf(at, { error: { code: 2001 } })).toBe('2001');
  expect(codeOf(at, { error: { code: 0 } })).toBe('0');
  for (const code of [1.5, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1, true, { code: 1 }, [1]]) {
    expect(codeOf(at, { error: { code } })).toBeUndefined();
  }
  expect(codeOf({ detail: ['a', 'b'] }, { a: 7, b: 'x' })).toBe('7');
  expect(codeOf({ ...at, allow: ['2001'] }, { error: { code: 2001 } })).toBe('2001');
  expect(codeOf({ ...at, allow: ['2001'] }, { error: { code: 2002 } })).toBeUndefined();
});

test('a numeric code is compared as its digits by rules, `failed` and `revoked`', () => {
  const numbered: Rules = { http: BASE, errors: { detail: 'error.code', revoked: ['3001'], failed: { detail: '1001' },
    rules: [{ when: { detail: '2001' }, code: 'not_found' }] } };
  expect(fail(numbered, 400, { error: { code: 2001 } })).toMatchObject({ code: 'not_found', detail: '2001' });
  expect(fail(numbered, 400, { error: { code: 2002 } })).toMatchObject({ code: 'request_failed', detail: '2002' });
  expect(fail(numbered, 200, { error: { code: 1001 } })).toMatchObject({ code: 'request_failed', status: 200, detail: '1001' });
  expect(classify(numbered, response(200, { error: { code: 1002 } }))).toBeNull();
  const gone = classify(numbered, response(401, { error: { code: 3001 } }));
  expect(gone).toBeInstanceOf(GrantRevoked);
  expect(gone).toMatchObject({ detail: '3001' });
});

test("a numeric code holding the credential its request sent is no detail", async () => {
  const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ type: 4012 }, { status: 403 }) }]);
  const answer = await createClient(headerKey, { token: () => Promise.resolve('4012'), fetch: fake.fetch }).request('/accounts');
  expect(classify(headerKey, answer)).toMatchObject({ code: 'rejected', detail: null });
  expect(fail(headerKey, 403, { type: 4012 })).toMatchObject({ code: 'rejected', detail: '4012' });
});

test('codeOf: an earlier code that `allow` refuses hides a later allowed one', () => {
  expect(codeOf({ detail: ['a', 'b'], allow: ['KNOWN'] }, { a: 'OTHER', b: 'KNOWN' })).toBeUndefined();
  expect(codeOf({ detail: ['a', 'b'], allow: ['KNOWN'] }, { a: '', b: 'KNOWN' })).toBe('KNOWN');
  expect(codeOf({ detail: ['a', 'b'], allow: ['KNOWN'] }, { b: 'KNOWN' })).toBe('KNOWN');
});

test('an ISO 8601 instant with its zone waits until then, at least 0; any other form states no wait', () => {
  const header = (text: string) => waitOf({ header: 'x-ratelimit-reset', unit: 'iso8601' },
    { headers: new Headers({ 'x-ratelimit-reset': text }), body: {} }, NOW);
  // NOW is 2026-11-01T12:00:00Z: Teamleader's form, an offset without a colon, then the same instants otherwise written.
  for (const [text, ms] of [['2026-11-01T12:59:55.035+0100', 0], ['2026-11-01T13:00:05.035+0100', 5035],
    ['2026-11-01T13:00:05.035+01:00', 5035], ['2026-11-01T11:59:55Z', 0], ['2026-11-01T12:00:05Z', 5000],
    ['2026-11-01T12:00:05.5Z', 5500], ['2026-11-01T12:00:05.000000001Z', 5001], ['2026-11-01T12:00:05.123456789Z', 5124],
    ['2026-11-01T12:00:05-00:00', 5000], ['2026-11-02T11:59:05+2359', 5000], ['2026-11-01T07:00:05-0500', 5000], ['9999-12-31T23:59:59Z', Date.UTC(9999, 11, 31, 23, 59, 59) - NOW]] as const) {
    expect(header(text)).toBe(ms);
  }
  for (const text of ['2026-11-01', 'Sun, 01 Nov 2026 12:00:05 GMT', '1793534405', '2026-11-01T12:00:05', '2026-11-01 12:00:05Z',
    '2026-11-01T12:00:05+1', '2026-11-01T12:00:05.Z', '2026-02-30T12:00:05Z', '2026-11-01T24:00:00Z',
    '2026-11-01T12:00:05+2400', '2026-11-01T12:00:05+9999', '2026-11-01T12:00:05-9999', '2026-11-01T12:00:05+01:60', `2026-11-01T12:00:05.${'1'.repeat(180)}Z`, 'x'.repeat(200)]) {
    expect(header(text)).toBeUndefined();
  }
  const body = (value: unknown) => waitOf({ path: 'reset', unit: 'iso8601' }, { headers: new Headers(), body: { reset: value } }, NOW);
  expect(body('2026-11-01T12:00:05Z')).toBe(5000);
  expect(body(Date.UTC(2026, 10, 1, 12, 0, 5))).toBeUndefined();
});

test("an ISO 8601 header wait is a 429's alone; one in the year 9999 is measured whole", () => {
  const reset: Rules = { http: { ...BASE, retry: { wait: { header: 'x-ratelimit-reset', unit: 'iso8601' } } } };
  expect(fail(reset, 429, {}, { 'x-ratelimit-reset': '2026-11-01T13:00:05+0100' })).toMatchObject({ retryAfterMs: 5000 });
  expect(fail(reset, 429, {}, { 'x-ratelimit-reset': '2026-11-01T13:00:05.0001+0100' })).toMatchObject({ retryAfterMs: 5001 });
  expect(fail(reset, 429, {}, { 'x-ratelimit-reset': '2026-11-01T12:59:55+0100' })).toMatchObject({ retryAfterMs: null });
  expect(fail(reset, 404, {}, { 'x-ratelimit-reset': '2026-11-01T13:00:05+0100' })).toMatchObject({ retryAfterMs: null });
  expect(fail(reset, 429, {}, { 'x-ratelimit-reset': '9999-12-31T23:59:59Z' })).toMatchObject({ retryAfterMs: Date.UTC(9999, 11, 31, 23, 59, 59) - NOW });
});

test("a declared header wait is a 429's alone, Retry-After first", () => {
  const reset: Rules = { http: { ...BASE, retry: { wait: { header: 'ratelimit-reset', unit: 's' } } } };
  expect(fail(reset, 429, {}, { 'ratelimit-reset': '3' })).toMatchObject({ code: 'rate_limited', retryAfterMs: 3000 });
  expect(fail(reset, 404, {}, { 'ratelimit-reset': '3' })).toMatchObject({ code: 'not_found', retryAfterMs: null });
  expect(fail(reset, 503, {}, { 'ratelimit-reset': '3' })).toMatchObject({ code: 'unavailable', retryAfterMs: null });
  expect(fail(reset, 503, {}, { 'ratelimit-reset': '3', 'Retry-After': '7' })).toMatchObject({ code: 'unavailable', retryAfterMs: 7000 });
});

test('readCappedBody returns past its cap without waiting on the cancel, and a cancel that fails is no unhandled rejection', async () => {
  const pending = vi.fn(() => new Promise<void>(() => undefined));
  const refusing = vi.fn(() => Promise.reject(new Error('cancel refused')));
  for (const cancel of [pending, refusing]) {
    const body = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array(3)); }, cancel });
    expect(await readCappedBody({ body }, 2)).toBeNull();
    expect(cancel).toHaveBeenCalledTimes(1);
  }
});
