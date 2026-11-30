import { describe, expect, test } from 'vitest';
import { defineProvider, type Entry } from './catalogue.js';
import { fill, holds, hostSplit, hostValue, placeholders, readPath } from './rules.js';

test('readPath tries the whole rest as one key first, then descends', () => {
  expect(readPath({ '@odata.nextLink': 'x' }, '@odata.nextLink')).toBe('x');
  expect(readPath({ errors: [{ code: 'a' }] }, 'errors.0.code')).toBe('a');
  expect(readPath({ error: 'usage_limit' }, 'error.code')).toBeUndefined();
  expect(readPath({}, '__proto__')).toBeUndefined();
  expect(readPath(null, 'a')).toBeUndefined();
  expect(readPath({ a: {} }, 'a.constructor')).toBeUndefined();
  expect(readPath(JSON.parse('{"__proto__":"own"}'), '__proto__')).toBe('own');
});

test('placeholders lists the names fill replaces, in order', () => {
  expect(placeholders('{apiId}:{apiToken}')).toEqual(['apiId', 'apiToken']);
  expect(placeholders('Portal {tokenAnswer.hub_id} {}{a{b}')).toEqual(['tokenAnswer.hub_id', 'b']);
  expect(placeholders('none')).toEqual([]);
});

test('fill takes strings and numbers and names a missing key', () => {
  expect(fill('Portal {id}', name => (name === 'id' ? 42 : undefined), 'hubspot')).toBe('Portal 42');
  expect(() => fill('{apiId}:{apiToken}', () => undefined, 'aircall')).toThrow('template_missing: aircall {apiId}');
  expect(() => fill('{x}', () => ({}), 'e')).toThrow('template_missing: e {x}');
  expect(() => fill('{x}', () => true, 'e')).toThrow('template_missing: e {x}');
  expect(() => fill('{x}', () => Number.NaN, 'e')).toThrow('template_missing: e {x}');
  expect(fill('{a}|{b}', name => (name === 'a' ? '$&' : '{a}'), 'e')).toBe('$&|{a}');
});

const answer = (status: number, body: unknown, headers: Record<string, string> = {}, code?: string) =>
  ({ status, headers: new Headers(headers), body, code });

test('holds reads every stated part', () => {
  expect(holds({ status: 403, header: 'x-ratelimit-remaining', equals: '0' }, answer(403, {}, { 'x-ratelimit-remaining': '0' }))).toBe(true);
  expect(holds({ status: 403, header: 'retry-after' }, answer(403, {}))).toBe(false);
  expect(holds({ status: 403, path: 'message', contains: 'rate limit' }, answer(403, { message: 'API Rate Limit exceeded' }))).toBe(true);
  expect(holds({ path: 'message', contains: 'x' }, answer(403, { message: 7 }))).toBe(false);
  expect(holds({ status: 'error' }, answer(503, {}))).toBe(true);
  expect(holds({ status: 'error' }, answer(204, {}))).toBe(false);
  expect(holds({ path: 'errors.0' }, answer(200, { errors: [null] }))).toBe(true);
  expect(holds({ path: 'errors.0' }, answer(200, { errors: [] }))).toBe(false);
  expect(holds({ path: 'ok', equals: false }, answer(200, { ok: false }))).toBe(true);
  expect(holds({ detail: true }, answer(500, {}, {}, 'auth_failed'))).toBe(true);
  expect(holds({ detail: 'auth_failed' }, answer(500, {}))).toBe(false);
  expect(holds({ detail: 'auth_failed' }, answer(500, {}, {}, 'auth_failed'))).toBe(true);
  expect(holds({ detail: true }, answer(500, {}))).toBe(false);
  expect(holds({ status: 403 }, answer(401, {}))).toBe(false);
  expect(holds({ path: 'error.errors.0.reason', in: ['quotaExceeded'] }, answer(403, { error: { errors: [{ reason: 'quotaExceeded' }] } }))).toBe(true);
  expect(holds({ path: 'message', startsWith: 'V3 API access' }, answer(403, { message: 'V3 API access is not enabled' }))).toBe(true);
});

describe('a paired host: a chosen field names another whole host its choice fills', () => {
  /** Clover's shape: the authorize URL on the sign-in host, the token and the base on the API host, one choice for both. */
  const regions = { 'api.k.test': 'www.k.test', 'api.eu.k.test': 'www.eu.k.test' };
  const paired = defineProvider({ id: 'paired', name: 'Paired', scopes: { default: [] },
    fields: [{ name: 'apiHost', title: 'Region', choices: ['api.k.test', 'api.eu.k.test'], default: 'api.k.test', hosts: { webHost: regions } }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{webHost}/authorize', tokenUrl: 'https://{apiHost}/token' }],
    http: { baseUrl: 'https://{apiHost}/v3', host: ['api.k.test', 'api.eu.k.test', 'www.k.test', 'www.eu.k.test'] } });

  test("hostValue reads a paired host from the record under the field's value, once that value is exactly one of the choices, never from its own name", () => {
    expect(hostValue(paired, 'webHost', { apiHost: 'api.eu.k.test' })).toBe('www.eu.k.test');
    expect(hostValue(paired, 'apiHost', { apiHost: 'api.eu.k.test' })).toBe('api.eu.k.test');
    expect(hostValue(paired, 'webHost', { webHost: 'evil.test' })).toBeUndefined();
    for (const apiHost of ['API.EU.K.TEST', 'www.eu.k.test', 'evil.test', 'api.k.test.evil.test', 7]) {
      expect(() => hostValue(paired, 'webHost', { apiHost })).toThrow(new TypeError('base_host_refused: paired'));
    }
    const holed = { ...paired, fields: [{ ...paired.fields[0], hosts: { webHost: { 'api.k.test': 'www.k.test' } } }] } as Entry;
    expect(() => hostValue(holed, 'webHost', { apiHost: 'api.eu.k.test' })).toThrow(new TypeError('base_host_refused: paired'));
  });

  test('a paired host is a chosen host: beside the field it pairs with, no split; composed, or two fields choosing hosts, a split', () => {
    expect(hostSplit(paired)).toBe(false);
    expect(hostSplit({ ...paired, http: { ...paired.http, baseUrl: 'https://x.{webHost}/v3' } })).toBe(true);
    const twoFields = { ...paired, fields: [{ ...paired.fields[0], hosts: undefined }, { name: 'webHost', title: 'Sign-in', choices: ['www.k.test', 'www.eu.k.test'] }] } as Entry;
    expect(hostSplit(twoFields)).toBe(true);
    const otherField = { ...paired, fields: [...paired.fields, { name: 'loginHost', title: 'Login', choices: ['login.k.test'] }],
      auth: [{ ...paired.auth[0], tokenUrl: 'https://{loginHost}/token' }] } as Entry;
    expect(hostSplit(otherField)).toBe(true);
  });
});
