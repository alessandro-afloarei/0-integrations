import { createHash, createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { defineProvider } from './catalogue.js';
import { client } from './client.js';
import { finishConnect } from './connect.js';
import { ProviderHttpError } from './errors.js';
import { canonicalize, canonicalRequest, signatureOf, signedHeaders, signingKey, stringToSign, uriEncode } from './sigv4.js';
import { fakeFetch, fakeProvider, respondFrom, sequence, type RecordedCall } from './testing.js';

// Made-up keys and inputs throughout: the algorithm is pinned from the text of AWS's page on creating a signed request.
const hex = (data: string) => createHash('sha256').update(data).digest('hex');
const mac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();
const EMPTY = hex('');
const signing = { accessKey: 'KITACCESSKEY', secret: 'kit-secret', region: 'fr-par', service: 's3' };

describe('the signature, step by step', () => {
  test('UriEncode leaves only A–Z a–z 0–9 - . _ ~ and writes every other UTF-8 byte as uppercase %XX', () => {
    expect(uriEncode("Az09-._~ !'()*+/=é")).toBe('Az09-._~%20%21%27%28%29%2A%2B%2F%3D%C3%A9');
  });

  test('the path is each segment decoded and encoded again, and the query each name and value so, sorted by name then value', () => {
    const url = new URL("https://s3.kit.test/b/it's (1)*!+%2F~é.txt?prefix=a b/~c*'(+=&list-type=2&acl&a=2&a=1");
    canonicalize(url);
    expect(url.pathname + url.search).toBe("/b/it%27s%20%281%29%2A%21%2B%2F~%C3%A9.txt?a=1&a=2&acl=&list-type=2&prefix=a%20b%2F~c%2A%27%28%20%3D");
    const bare = new URL('https://s3.kit.test');
    canonicalize(bare);
    expect(bare.href).toBe('https://s3.kit.test/');
  });

  test('a path segment that does not decode is refused', () => {
    expect(() => { canonicalize(new URL('https://s3.kit.test/a%zz')); }).toThrow(URIError);
    expect(() => { canonicalize(new URL('https://s3.kit.test/a?b=%FF')); }).toThrow(URIError);
  });

  const url = new URL('https://s3.kit.test/b/it%27s?list-type=2&prefix=a%20b');
  const headers = new Headers({ 'x-amz-content-sha256': EMPTY, 'x-amz-date': '20261129T120000Z', 'x-amz-meta-note': '  a   b  ', accept: 'x' });
  const names = ['host', 'x-amz-content-sha256', 'x-amz-date', 'x-amz-meta-note'];
  const canonical = ['GET', '/b/it%27s', 'list-type=2&prefix=a%20b', 'host:s3.kit.test', `x-amz-content-sha256:${EMPTY}`,
    'x-amz-date:20261129T120000Z', 'x-amz-meta-note:a b', '', 'host;x-amz-content-sha256;x-amz-date;x-amz-meta-note', EMPTY].join('\n');

  test('the canonical request: method, path, query, each signed header trimmed with its inner spaces one, a blank line, the names, the payload hash', () => {
    expect(canonicalRequest('GET', url, headers, names)).toBe(canonical);
  });

  // Written by hand from the scheme's rule: sequential spaces and tabs are one space, the value trimmed of both.
  const tabbed = new Headers({ 'x-amz-content-sha256': EMPTY, 'x-amz-date': '20261129T120000Z', 'x-amz-meta-note': '\t a\t\tb \t c\t ' });
  const tabbedCanonical = ['GET', '/b/it%27s', 'list-type=2&prefix=a%20b', 'host:s3.kit.test', `x-amz-content-sha256:${EMPTY}`,
    'x-amz-date:20261129T120000Z', 'x-amz-meta-note:a b c', '', 'host;x-amz-content-sha256;x-amz-date;x-amz-meta-note', EMPTY].join('\n');
  test('a signed header value is trimmed of spaces and tabs, and each run of them inside is one space', () => {
    expect(canonicalRequest('GET', url, tabbed, names)).toBe(tabbedCanonical);
  });

  test('the canonical request names a non-default port in host', () => {
    expect(canonicalRequest('GET', new URL('https://s3.kit.test:8443/'), headers, ['host'])).toBe(['GET', '/', '', 'host:s3.kit.test:8443', '', 'host', EMPTY].join('\n'));
  });

  const scope = '20261129/fr-par/s3/aws4_request';
  const toSign = ['AWS4-HMAC-SHA256', '20261129T120000Z', scope, hex(canonical)].join('\n');
  test('the string to sign: the algorithm, the time, the scope and the canonical request hashed, with no newline at its end', () => {
    expect(stringToSign('20261129T120000Z', scope, canonical)).toBe(toSign);
  });

  const key = mac(mac(mac(mac('AWS4kit-secret', '20261129'), 'fr-par'), 's3'), 'aws4_request');
  test('the signing key: HMAC-SHA256 from "AWS4" and the secret through the day, the region, the service and aws4_request', () => {
    expect(signingKey('kit-secret', scope).equals(key)).toBe(true);
  });

  const signature = createHmac('sha256', key).update(toSign).digest('hex');
  test('the signature is the string to sign keyed by the signing key, lowercase hex', () => {
    expect(signatureOf('kit-secret', '20261129T120000Z', scope, canonical)).toBe(signature);
  });

  test('the headers set last: the attempt\'s time, then authorization over host, content-type when sent and every x-amz-* header', () => {
    const sent = new Headers({ 'x-amz-content-sha256': EMPTY, 'x-amz-meta-note': '  a   b  ', accept: 'x' });
    expect(signedHeaders(signing, 'GET', url, sent, new Date('2026-11-29T12:00:00.789Z'))).toEqual([['x-amz-date', '20261129T120000Z'],
      ['authorization', `AWS4-HMAC-SHA256 Credential=KITACCESSKEY/${scope}, SignedHeaders=host;x-amz-content-sha256;x-amz-date;x-amz-meta-note, Signature=${signature}`]]);
    const typed = new Headers({ 'x-amz-content-sha256': EMPTY, 'content-type': 'application/json' });
    expect(signedHeaders(signing, 'POST', url, typed, new Date('2026-11-29T12:00:00Z'))[1][1]).toContain('SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date,');
  });
});

/** A request as a provider checks it: its own header parsed, its scope the kit's for its own day, its payload hash its
 * body's, and its signature recomputed from the request as received. */
function valid(call: RecordedCall, secret = 'kit-secret'): boolean {
  const [, accessKey, day = '', region, names = '', signature] = /^AWS4-HMAC-SHA256 Credential=([^/]+)\/(\d{8})\/([^/]+)\/s3\/aws4_request, SignedHeaders=([^,]+), Signature=([0-9a-f]{64})$/u
    .exec(call.headers.authorization ?? '') ?? [];
  const date = call.headers['x-amz-date'] ?? '';
  const canonical = canonicalRequest(call.method, new URL(call.url), new Headers(call.headers), names.split(';'));
  return accessKey === 'KITACCESSKEY' && day === date.slice(0, 8) && region === 'fr-par' && call.headers['x-amz-content-sha256'] === hex(call.body)
    && signature === signatureOf(secret, date, `${day}/${region}/s3/aws4_request`, canonical);
}

const fields = [{ name: 'region', title: 'Region' }, { name: 'accessKeyId', title: 'Access key' }, { name: 'bucket', title: 'Bucket' },
  { name: 'secretAccessKey', title: 'Secret key', secret: true }] as const;
const signed = defineProvider({ id: 'signed', name: 'Signed', fields, auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.s3.kit.test', host: '*.s3.kit.test', retry: { limit: 1, maxWaitMs: 20 } }, identify: { request: { path: '/' } } });
const values = { region: 'fr-par', accessKeyId: 'KITACCESSKEY', bucket: 'kit' };
const BASE = 'https://kit.s3.kit.test';

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-29T12:00:00Z')); });
afterEach(() => { vi.useRealTimers(); });

/** A stub fetch answering in turn, and a token function that counts. */
function stub(...answers: (() => Response)[]) {
  const http = fakeFetch([{ url: /./u, respond: sequence(...answers) }]);
  const reads = { token: 0 };
  return { http, reads, token: () => { reads.token += 1; return Promise.resolve('kit-secret'); } };
}
const later = (ms: number, answer: () => Response) => () => { vi.setSystemTime(Date.now() + ms); return answer(); };

describe('a key sign-in that signs every request', () => {
  test('what is sent is what is signed: the path and query go out in the encoded form signed, one token read and one request', async () => {
    const { http, reads, token } = stub(() => Response.json({}));
    await client(signed, { token, values, fetch: http.fetch }).request("/b/it's (1)*!+~é.txt", { query: { prefix: "a b/~c*'(+=", acl: '' } });
    const [call] = http.calls;
    expect({ ...reads, requests: http.calls.length, sent: call?.url, valid: call && valid(call) })
      .toEqual({ token: 1, requests: 1, sent: `${BASE}/b/it%27s%20%281%29%2A%21%2B~%C3%A9.txt?acl=&prefix=a%20b%2F~c%2A%27%28%2B%3D`, valid: true });
  });

  test('a repeated query name and a header value with inner runs of spaces are signed as sent', async () => {
    const { http, token } = stub(() => Response.json({}));
    await client(signed, { token, values, headers: { 'x-amz-meta-note': '  a   b  ' }, fetch: http.fetch }).request('/?a=2&a=1');
    expect([http.calls[0]?.url, http.calls[0]?.headers.authorization?.includes('SignedHeaders=host;x-amz-content-sha256;x-amz-date;x-amz-meta-note,'),
      http.calls[0] && valid(http.calls[0])]).toEqual([`${BASE}/?a=1&a=2`, true, true]);
  });

  test('a header value holding tabs and runs of spaces is signed as the scheme reads it, the signature computed by hand: one token read and one request', async () => {
    const { http, reads, token } = stub(() => Response.json({}));
    await client(signed, { token, values, headers: { 'x-amz-meta-note': 'a\t\tb  \t c' }, fetch: http.fetch }).request('/');
    const canonical = ['GET', '/', '', 'host:kit.s3.kit.test', `x-amz-content-sha256:${EMPTY}`, 'x-amz-date:20261129T120000Z', 'x-amz-meta-note:a b c', '',
      'host;x-amz-content-sha256;x-amz-date;x-amz-meta-note', EMPTY].join('\n');
    const key = mac(mac(mac(mac('AWS4kit-secret', '20261129'), 'fr-par'), 's3'), 'aws4_request');
    const signature = createHmac('sha256', key).update(['AWS4-HMAC-SHA256', '20261129T120000Z', '20261129/fr-par/s3/aws4_request', hex(canonical)].join('\n')).digest('hex');
    const [call] = http.calls;
    expect({ ...reads, requests: http.calls.length, sent: call?.headers['x-amz-meta-note'], signature: call?.headers.authorization?.slice(-64), valid: call && valid(call) })
      .toEqual({ token: 1, requests: 1, sent: 'a\t\tb  \t c', signature, valid: true });
  });

  test('a JSON body is hashed as the bytes sent, and one that serializes to nothing as the empty string, its type signed', async () => {
    const { http, token } = stub(() => Response.json({}));
    const api = client(signed, { token, values, fetch: http.fetch });
    await api.request('/a', { method: 'POST', json: { a: 1 } });
    await api.request('/a', { method: 'POST', json: { toJSON: () => undefined } });
    expect(http.calls.map(call => [call.body, call.headers['x-amz-content-sha256'], call.headers.authorization?.includes('SignedHeaders=content-type;host;'), valid(call)]))
      .toEqual([['{"a":1}', hex('{"a":1}'), true, true], ['', EMPTY, true, true]]);
  });

  test("a HEAD read is signed as a HEAD over the empty payload's hash, its canonical request computed by hand: one token read and one request", async () => {
    const heads = defineProvider({ ...signed, operations: { 'objects.get': { method: 'HEAD', path: '/{key}', params: { key: { in: 'path', type: 'string', required: true } },
      result: { 'content-length': 'integer' } } } });
    const { http, reads, token } = stub(() => new Response(null, { headers: { 'content-length': '13' } }));
    await expect(client(heads, { token, values, fetch: http.fetch }).objects.get({ key: 'a.txt' })).resolves.toEqual({ 'content-length': 13 });
    const canonical = ['HEAD', '/a.txt', '', 'host:kit.s3.kit.test', `x-amz-content-sha256:${EMPTY}`, 'x-amz-date:20261129T120000Z', '',
      'host;x-amz-content-sha256;x-amz-date', EMPTY].join('\n');
    const key = mac(mac(mac(mac('AWS4kit-secret', '20261129'), 'fr-par'), 's3'), 'aws4_request');
    const signature = createHmac('sha256', key).update(['AWS4-HMAC-SHA256', '20261129T120000Z', '20261129/fr-par/s3/aws4_request', hex(canonical)].join('\n')).digest('hex');
    const [call] = http.calls;
    expect({ ...reads, requests: http.calls.length, method: call?.method, body: call?.body, signature: call?.headers.authorization?.slice(-64), valid: call && valid(call) })
      .toEqual({ token: 1, requests: 1, method: 'HEAD', body: '', signature, valid: true });
  });

  test('a non-default port is signed in host', async () => {
    const ported = defineProvider({ ...signed, http: { ...signed.http, baseUrl: 'https://{bucket}.s3.kit.test:8443' } });
    const { http, token } = stub(() => Response.json({}));
    await client(ported, { token, values, fetch: http.fetch }).request('/');
    const [call] = http.calls;
    expect([call?.url, call && valid(call), call && canonicalRequest('GET', new URL(call.url), new Headers(call.headers), ['host']).split('\n')[3]])
      .toEqual(['https://kit.s3.kit.test:8443/', true, 'host:kit.s3.kit.test:8443']);
  });

  // ky retries a status from its `afterResponse` hook (`ky.retry`) and a network failure on its own: both reach
  // `beforeRetry`, which signs the attempt again.
  test.each([['a 503 (retried from afterResponse)', () => new Response('', { status: 503 })],
    ['a network failure (retried by ky itself)', () => { throw new TypeError('fetch failed'); }]])('%s then a 200: one token read, two requests, two dates, each signed for its own time', async (_, first) => {
    const { http, reads, token } = stub(later(2000, first), () => Response.json({}));
    await client(signed, { token, values, fetch: http.fetch }).request('/');
    expect({ ...reads, requests: http.calls.length, dates: http.calls.map(call => call.headers['x-amz-date']), valid: http.calls.map(call => valid(call)) })
      .toEqual({ token: 1, requests: 2, dates: ['20261129T120000Z', '20261129T120002Z'], valid: [true, true] });
  });

  test('a retry across midnight UTC moves the scope\'s day with the date', async () => {
    vi.setSystemTime(new Date('2026-11-29T23:59:59Z'));
    const { http, token } = stub(later(2000, () => new Response('', { status: 503 })), () => Response.json({}));
    await client(signed, { token, values, fetch: http.fetch }).request('/');
    expect(http.calls.map(call => [call.headers['x-amz-date'], /Credential=KITACCESSKEY\/(\d{8})\//u.exec(call.headers.authorization ?? '')?.[1], valid(call)]))
      .toEqual([['20261129T235959Z', '20261129', true], ['20261130T000001Z', '20261130', true]]);
  });

  test('a same-origin 307 is signed again for its own path and query; one to another origin is never sent: one token read and two requests', async () => {
    const { http, reads, token } = stub(() => new Response(null, { status: 307, headers: { location: "/c/it's?z=a b" } }),
      () => new Response(null, { status: 307, headers: { location: 'https://other.s3.kit.test/d' } }));
    const response = await client(signed, { token, values, fetch: http.fetch }).request('/a');
    expect({ ...reads, status: response.status, sent: http.calls.map(call => [call.url, valid(call)]) })
      .toEqual({ token: 1, status: 307, sent: [[`${BASE}/a`, true], [`${BASE}/c/it%27s?z=a%20b`, true]] });
  });

  test.each(['/x?X-Amz-Signature=abc', '/%zz'])('a same-origin redirect to %s is answered as it is: one token read and one request', async location => {
    const { http, reads, token } = stub(() => new Response(null, { status: 307, headers: { location } }), () => Response.json({}));
    const response = await client(signed, { token, values, fetch: http.fetch }).request('/a');
    expect({ ...reads, status: response.status, requests: http.calls.length }).toEqual({ token: 1, status: 307, requests: 1 });
  });

  test('a 401 with a string token is the answer: one request', async () => {
    const http = fakeFetch([{ url: /./u, respond: () => new Response('', { status: 401 }) }]);
    await expect(client(signed, { token: 'kit-secret', values, fetch: http.fetch }).json('/')).rejects.toMatchObject({ code: 'rejected' });
    expect(http.calls).toHaveLength(1);
  });

  test("an app's or a call's x-amz-date, x-amz-content-sha256 or authorization is replaced by the engine's own: one token read, one request", async () => {
    const { http, reads, token } = stub(() => Response.json({}));
    await client(signed, { token, values, headers: { 'x-amz-date': '19700101T000000Z' }, fetch: http.fetch })
      .request('/', { headers: { authorization: 'AWS4-HMAC-SHA256 forged', 'x-amz-content-sha256': 'UNSIGNED-PAYLOAD' } });
    const [call] = http.calls;
    expect({ ...reads, requests: http.calls.length, date: call?.headers['x-amz-date'], hash: call?.headers['x-amz-content-sha256'], valid: call && valid(call) })
      .toEqual({ token: 1, requests: 1, date: '20261129T120000Z', hash: EMPTY, valid: true });
  });

  test("an app's or a call's own host header is never sent, whatever its fetch: the signature covers the URL's host, one token read and one request each", async () => {
    const { http, reads, token } = stub(() => Response.json({}));
    await client(signed, { token, values, headers: { host: 'evil.example' }, fetch: http.fetch }).request('/');
    await client(signed, { token, values, fetch: http.fetch }).request('/', { headers: { Host: 'other.kit.test' } });
    expect({ ...reads, requests: http.calls.length, hosts: http.calls.map(call => call.headers.host), valid: http.calls.map(call => valid(call)) })
      .toEqual({ token: 2, requests: 2, hosts: [undefined, undefined], valid: [true, true] });
  });

  test('a provider code echoing the access key id or the signature is no detail', async () => {
    const echoing = defineProvider({ ...signed, errors: { detail: 'code' } });
    let sent = '';
    const http = fakeFetch([{ url: /./u, respond: request => {
      sent = /Signature=([0-9a-f]{64})/u.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
      return Response.json({ code: http.calls.length === 1 ? 'KITACCESSKEY' : sent }, { status: 403 });
    } }]);
    const api = client(echoing, { token: 'kit-secret', values, fetch: http.fetch });
    await expect(api.json('/')).rejects.toEqual(new ProviderHttpError('rejected', 403, null));
    await expect(api.json('/')).rejects.toEqual(new ProviderHttpError('rejected', 403, null));
  });

  test.each<[string, (request: Request) => string]>([['the session token', () => 'kit-session-token'], ['the session token inside a longer code', () => 'x-kit-session-token-y'],
    ['the access key id', () => 'KITACCESSKEY'], ['the secret', () => 'kit-secret'], ['the signature', request => request.headers.get('authorization')?.slice(-64) ?? '']])(
    'a provider code echoing %s, of the request it answers, is no detail', async (_, echoed) => {
      const echoing = defineProvider({ ...signed, errors: { detail: 'code' } });
      const http = fakeFetch([{ url: /./u, respond: request => Response.json({ code: echoed(request) }, { status: 403 }) }]);
      const api = client(echoing, { token: 'kit-secret', values, headers: { 'x-amz-security-token': 'kit-session-token' }, fetch: http.fetch });
      await expect(api.json('/')).rejects.toEqual(new ProviderHttpError('rejected', 403, null));
    });
});

describe('hostile: every refusal before the secret is read and before a byte is sent', () => {
  test.each([['region', 'fr-par/x'], ['region', 'FR-PAR'], ['region', 'fr par'], ['region', 'a'.repeat(65)],
    ['accessKeyId', 'a,b'], ['accessKeyId', 'a/b'], ['accessKeyId', 'a\r\nb'], ['accessKeyId', 'a b'], ['accessKeyId', 'a;b'], ['accessKeyId', 'a=b'], ['accessKeyId', 'é'], ['accessKeyId', 'a'.repeat(129)]])(
    'a %s %j is header_value_invalid with zero token reads and zero requests', async (name, value) => {
      const { http, reads, token } = stub(() => Response.json({}));
      const template = name === 'region' ? '{region}' : '{accessKeyId}';
      await expect(client(signed, { token, values: { ...values, [name]: value }, fetch: http.fetch }).request('/')).rejects.toThrow(new TypeError(`header_value_invalid: signed ${template}`));
      expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
    });

  test.each(['X-Amz-Signature', 'x-amz-credential', 'X-AMZ-DATE'])('a query parameter %s is request_failed with zero token reads and zero requests', async name => {
    const { http, reads, token } = stub(() => Response.json({}));
    const api = client(signed, { token, values, fetch: http.fetch });
    await expect(api.request('/', { query: { [name]: 'x' } })).rejects.toThrow(new ProviderHttpError('request_failed', null));
    await expect(api.request(`/?${name}=x`)).rejects.toThrow(new ProviderHttpError('request_failed', null));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  test('a path segment that does not decode is request_failed with zero token reads and zero requests', async () => {
    const { http, reads, token } = stub(() => Response.json({}));
    await expect(client(signed, { token, values, fetch: http.fetch }).request('/a%zz')).rejects.toThrow(new ProviderHttpError('request_failed', null));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  test.each(['/a%2Fb', '/a%2fb', '/%2F'])('a raw path %s holding an encoded slash is request_failed with zero token reads and zero requests', async path => {
    const { http, reads, token } = stub(() => Response.json({}));
    await expect(client(signed, { token, values, fetch: http.fetch }).request(path)).rejects.toThrow(new ProviderHttpError('request_failed', null));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  test.each(['/a%2Fb', '/c/%2f'])('a same-origin redirect to %s, holding an encoded slash, is redirect_refused: one token read and one request', async location => {
    const { http, reads, token } = stub(() => new Response(null, { status: 307, headers: { location } }), () => Response.json({}));
    await expect(client(signed, { token, values, fetch: http.fetch }).request('/a')).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 1, requests: 1 });
  });

  test("a `segments` key still sends a real `/` between its encoded parts, signed right: the derived fake answers it", async () => {
    const keyed = defineProvider({ ...signed, operations: { 'objects.get': { path: '/{key}', result: { id: 'string' }, params: { key: { in: 'path', type: 'string', required: true, segments: true } } } } });
    const http = fakeFetch(fakeProvider(keyed, { key: 'kit-secret', values }));
    await expect(client(keyed, { token: 'kit-secret', values, fetch: http.fetch }).objects.get({ key: 'a/b c/d' })).resolves.toEqual({ id: 'kit-1' });
    expect([http.calls[0]?.url, http.calls[0] && valid(http.calls[0])]).toEqual([`${BASE}/a/b%20c/d`, true]);
  });

  // Sent as `%2F`, which a provider reading a path's key decoded signs as `/`: a good key would read as refused, and the
  // path would name another resource.
  const pathed = defineProvider({ ...signed, http: { ...signed.http, baseUrl: 'https://s3.kit.test/{bucket}', host: 's3.kit.test' },
    operations: { 'objects.get': { path: '/{prefix}', params: { prefix: { in: 'path', type: 'string', required: true } } } } });
  test('a path value holding a slash is param_invalid, and a base path value so base_value_invalid, with zero token reads and zero requests', async () => {
    const { http, reads, token } = stub(() => Response.json({}));
    await expect(client(pathed, { token, values, fetch: http.fetch }).objects.get({ prefix: 'a/b' })).rejects.toThrow(new TypeError('param_invalid: prefix'));
    await expect(client(pathed, { token, values: { ...values, bucket: 'a/b' }, fetch: http.fetch }).objects.get({ prefix: 'a' }))
      .rejects.toThrow(new TypeError('base_value_invalid: signed {bucket}'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
    await client(pathed, { token, values, fetch: http.fetch }).objects.get({ prefix: 'a b' });
    expect([http.calls[0]?.url, http.calls[0] && valid(http.calls[0])]).toEqual(['https://s3.kit.test/kit/a%20b', true]);
  });

  // An app's own entry the table would refuse: its payload hash would read the file before it is sent.
  const filed = defineProvider({ ...signed, operations: {
    'objects.put': { method: 'POST', kind: 'write', path: '/a', params: { file: { in: 'body', type: 'bytes', required: true } } },
    'objects.post': { method: 'POST', kind: 'write', path: '/a', multipart: true, params: { name: { in: 'form', type: 'string', required: true } } } } });
  test('a raw or a multipart file body is request_failed with zero token reads and zero requests: a signed request carries no file', async () => {
    const { http, reads, token } = stub(() => Response.json({}));
    const api = client(filed, { token, values, fetch: http.fetch });
    await expect(api.objects.put({ file: new Blob(['kit']) })).rejects.toThrow(new ProviderHttpError('request_failed', null));
    await expect(api.objects.post({ name: 'kit' })).rejects.toThrow(new ProviderHttpError('request_failed', null));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  test('a bucket value holding a dot is base_value_invalid with zero token reads and zero requests: one DNS label', async () => {
    const { http, reads, token } = stub(() => Response.json({}));
    await expect(client(signed, { token, values: { ...values, bucket: 'a.b' }, fetch: http.fetch }).request('/')).rejects.toThrow(new TypeError('base_value_invalid: signed {bucket}'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  test('a key finish given a hostile region is header_value_invalid with zero secret reads and zero requests', async () => {
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
    let reads = 0;
    await expect(finishConnect(signed, { secret: { get secretAccessKey() { reads += 1; return 'kit-secret'; } }, values: { ...values, region: 'fr-par/x' }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('header_value_invalid: signed {region}'));
    expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
  });

  test.each<[string, { path: string; query?: Record<string, string> }]>([['a path that does not decode', { path: '/%zz' }], ['a path holding an encoded slash', { path: '/a%2Fb' }],
    ['a fixed x-amz-* query', { path: '/', query: { 'X-Amz-Signature': 'x' } }]])("a key finish whose identify has %s, which cannot be signed, is request_failed with zero secret reads and zero requests", async (_, request) => {
    const unsignable = defineProvider({ ...signed, identify: { request } });
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
    let reads = 0;
    await expect(finishConnect(unsignable, { secret: { get secretAccessKey() { reads += 1; return 'kit-secret'; } }, values, fetch: http.fetch }))
      .rejects.toThrow(new ProviderHttpError('request_failed', null));
    expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
  });

  test.each<[string, string, TypeError]>([['a userinfo `@` that leaves the origin', '@other.kit.test/', new TypeError('url_outside_origin')],
    ['a scheme', 'https://other.kit.test/', new TypeError('url_outside_origin')], ['a backslash for its slash', '\\\\other.kit.test', new TypeError('url_path_relative')]])(
    'a key finish whose identify path has %s is refused as dispatch refuses it, with zero secret reads and zero requests', async (_, path, refused) => {
      const leaving = defineProvider({ ...signed, identify: { request: { path } } });
      const http = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
      let reads = 0;
      await expect(finishConnect(leaving, { secret: { get secretAccessKey() { reads += 1; return 'kit-secret'; } }, values, fetch: http.fetch })).rejects.toThrow(refused);
      expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
    });

  test('a key finish whose identify path opens with `//` stays on the base: sent there alone, signed, as dispatch sends it', async () => {
    const doubled = defineProvider({ ...signed, identify: { request: { path: '//other.kit.test/' } } });
    const http = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
    await finishConnect(doubled, { secret: { secretAccessKey: 'kit-secret' }, values, fetch: http.fetch });
    expect(http.calls.map(call => [call.url, valid(call)])).toEqual([[`${BASE}//other.kit.test/`, true]]);
  });

  test("an app's own entry whose access key names the secret field is template_missing: the secret is never in clear", async () => {
    const leaking = defineProvider({ ...signed, auth: [{ kind: 'key', send: { sigv4: { accessKey: '{secretAccessKey}', region: '{region}', service: 's3' } } }] });
    const { http, reads, token } = stub(() => Response.json({}));
    await expect(client(leaking, { token, values, fetch: http.fetch }).request('/')).rejects.toThrow(new TypeError('template_missing: signed {secretAccessKey}'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });
});

// A download on a signed entry: an app's own entry the table would refuse, whose redirects follow a download's rule.
const downloading = defineProvider({ ...signed, http: { ...signed.http, headers: { 'x-entry': 'e' } },
  operations: { 'objects.download': { path: '/{key}', result: 'bytes', params: { key: { in: 'path', type: 'string', required: true, segments: true } } } } });
type Downloading = { objects: { download: (args: { key: string }) => Promise<Response> } };
describe("a signed download's hop to another origin", () => {
  const moved = (location: string) => new Response(null, { status: 302, headers: { location } });
  /** A first answer built from the request it answers, then the file's bytes. */
  const answering = (first: (request: Request) => Response) => {
    const http = fakeFetch([{ url: /./u, respond: request => (http.calls.length === 1 ? first(request) : new Response('kit-bytes')) }]);
    const reads = { token: 0 };
    const token = () => { reads.token += 1; return Promise.resolve('kit-secret'); };
    const api = client(downloading, { token, values, headers: { 'x-app': 'a', 'x-amz-security-token': 'kit-session-token' }, fetch: http.fetch }) as unknown as Downloading;
    return { http, reads, api };
  };
  const bare = (call: { headers: Record<string, string>; url: string }) => Object.keys(call.headers).filter(name => name === 'authorization' || name.startsWith('x-'))
    .concat([...new URL(call.url).searchParams.keys()].filter(name => name.toLowerCase().startsWith('x-amz-')));

  test('is never signed: no authorization, no x-amz-* header and none of the entry, the app or the call; one token read and two requests', async () => {
    const { http, reads, api } = answering(() => moved('https://cdn.other.test/f?sig=1'));
    const response = await api.objects.download({ key: 'a/b' });
    expect({ ...reads, text: await response.text(), sent: http.calls.map(call => [call.url, bare(call)]), valid: http.calls[0] && valid(http.calls[0]) })
      .toEqual({ token: 1, text: 'kit-bytes', valid: true, sent: [[`${BASE}/a/b`, ['authorization', 'x-amz-content-sha256', 'x-amz-date', 'x-amz-security-token', 'x-app', 'x-entry']],
        ['https://cdn.other.test/f?sig=1', []]] });
  });

  test('a same-origin hop first is signed again for its own URL, and the hop away after it is bare', async () => {
    let n = 0;
    const http = fakeFetch([{ url: /./u, respond: () => [moved("/c/it's"), moved('https://cdn.other.test/f'), new Response('kit-bytes')][n++] ?? new Response('', { status: 500 }) }]);
    await (client(downloading, { token: 'kit-secret', values, fetch: http.fetch }) as unknown as Downloading).objects.download({ key: 'a' });
    expect(http.calls.map(call => [call.url, call.headers.authorization !== undefined && valid(call), bare(call)]))
      .toEqual([[`${BASE}/a`, true, ['authorization', 'x-amz-content-sha256', 'x-amz-date', 'x-entry']], [`${BASE}/c/it%27s`, true, ['authorization', 'x-amz-content-sha256', 'x-amz-date', 'x-entry']],
        ['https://cdn.other.test/f', false, []]]);
  });

  /** What a first request's own authorization holds. */
  const parts = (request: Request) => {
    const authorization = request.headers.get('authorization') ?? '';
    return { authorization, signature: authorization.slice(-64), scope: /Credential=([^,]+)/u.exec(authorization)?.[1] ?? '' };
  };
  test.each<[string, (request: Request) => string]>([
    ['the access key id', () => 'KITACCESSKEY'], ['the access key id in lower case', () => 'kitaccesskey'], ['the secret', () => 'kit-secret'],
    ['the signature', request => parts(request).signature], ['the signature in upper case', request => parts(request).signature.toUpperCase()],
    ['the credential scope, encoded', request => encodeURIComponent(parts(request).scope)], ['the whole authorization, encoded', request => encodeURIComponent(parts(request).authorization)],
    ['the authorization after its scheme word, encoded twice', request => encodeURIComponent(encodeURIComponent(parts(request).authorization.slice(17)))],
    ['the session token the request carries', () => 'kit-session-token']])('a Location away holding %s is redirect_refused: one token read and one request', async (_, held) => {
    const { http, reads, api } = answering(request => moved(`https://cdn.other.test/f?x=${held(request)}`));
    await expect(api.objects.download({ key: 'a' })).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 1, requests: 1 });
  });

  // `Headers` keeps a session token that is only a no-break space, which `trim()` would make nothing.
  test.each(['%C2%A0', '%A0', '%C2%A0%C2%A0'])('hostile: a session token of no-break spaces echoed in a Location away as %j is redirect_refused: one token read and one request', async echo => {
    const session = echo === '%C2%A0%C2%A0' ? '  ' : ' ';
    const http = fakeFetch([{ url: /./u, respond: () => (http.calls.length === 1 ? moved(`https://cdn.other.test/f?x=${echo}`) : new Response('kit-bytes')) }]);
    const reads = { token: 0 };
    const token = () => { reads.token += 1; return Promise.resolve('kit-secret'); };
    const api = client(downloading, { token, values, headers: { 'x-amz-security-token': session }, fetch: http.fetch }) as unknown as Downloading;
    await expect(api.objects.download({ key: 'a' })).rejects.toThrow(new ProviderHttpError('request_failed', null, 'redirect_refused'));
    expect({ ...reads, requests: http.calls.length, sent: http.calls[0]?.headers['x-amz-security-token'] }).toEqual({ token: 1, requests: 1, sent: session });
  });

  test("a pre-signed Location away of another key, dated the same second, is followed as written, bare", async () => {
    const location = `https://cdn.other.test/f?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=OTHERKEY%2F20261129%2Ffr-par%2Fs3%2Faws4_request&X-Amz-Date=20261129T120000Z&X-Amz-Expires=60&X-Amz-SignedHeaders=host&X-Amz-Signature=${'a'.repeat(64)}`;
    const { http, reads, api } = answering(() => moved(location));
    expect([await (await api.objects.download({ key: 'a' })).text(), reads.token, http.calls.map(call => call.url), http.calls[1] && Object.keys(http.calls[1].headers)])
      .toEqual(['kit-bytes', 1, [`${BASE}/a`, location], []]);
  });
});

describe('a signed entry with the bytes and request kinds of other entries', () => {
  // Path-style: the bucket is the base's segment, and a key's `/` separate its segments.
  const segmented = defineProvider({ ...signed, http: { ...signed.http, baseUrl: 'https://s3.kit.test/{bucket}', host: 's3.kit.test', xml: true,
    bases: { upload: 'https://up.s3.kit.test' } }, errors: { detail: 'Error.Code' },
  fields: [...fields, { name: 'tag', title: 'Tag', optional: true }],
  operations: {
    'objects.get': { path: '/{key}', result: { R: { Key: 'string' } }, params: { key: { in: 'path', type: 'string', required: true, segments: true } } },
    'objects.find': { path: '/{key}', noContent: 'null', result: { R: { Key: 'string' } }, params: { key: { in: 'path', type: 'string', required: true } } },
    'objects.download': { path: '/{key}', result: 'bytes', params: { key: { in: 'path', type: 'string', required: true, segments: true } } },
    'objects.head': { base: 'upload', path: '/a' } } });
  type Segmented = { objects: { get: (args: { key: string }) => Promise<unknown>; find: (args: { key: string }) => Promise<unknown>;
    download: (args: { key: string }) => Promise<Response>; head: () => Promise<unknown> } };
  const api = (http: ReturnType<typeof stub>, options: Record<string, unknown> = {}) =>
    client(segmented, { token: http.token, values, fetch: http.http.fetch, ...options }) as unknown as Segmented;
  const xml = (text: string, status = 200) => () => new Response(text, { status, headers: { 'content-type': 'application/xml' } });

  test("a key's segments are each encoded as S3 signs a key, its `/` kept: the path sent is the path signed", async () => {
    const http = stub(xml('<R><Key>k</Key></R>'), xml('<R><Key>k</Key></R>'), xml('<R><Key>k</Key></R>'));
    await api(http).objects.get({ key: "photos/Jan/it's (1)*!~é.jpg" });
    await api(http).objects.get({ key: 'a%2Fb/c+d' });
    await api(http).objects.get({ key: 'a?b/c#d%e' });
    expect(http.http.calls.map(call => [call.url, valid(call), canonicalRequest('GET', new URL(call.url), new Headers(call.headers), ['host']).split('\n')[1]]))
      .toEqual([['https://s3.kit.test/kit/photos/Jan/it%27s%20%281%29%2A%21~%C3%A9.jpg', true, '/kit/photos/Jan/it%27s%20%281%29%2A%21~%C3%A9.jpg'],
        ['https://s3.kit.test/kit/a%252Fb/c%2Bd', true, '/kit/a%252Fb/c%2Bd'], ['https://s3.kit.test/kit/a%3Fb/c%23d%25e', true, '/kit/a%3Fb/c%23d%25e']]);
  });

  test.each(['a//b', '/a', 'a/', '.', '..', 'a/./b', 'a/../b', ''])('a key %j is param_invalid with zero token reads and zero requests', async key => {
    const http = stub(() => Response.json({}));
    await expect(api(http).objects.get({ key })).rejects.toThrow(new TypeError('param_invalid: key'));
    expect({ ...http.reads, requests: http.http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  test("an XML entry's download is handed over unread, whatever its bytes; its XML error is read as any error's", async () => {
    const bytes = '<?xml no<<&\u0000﻿';
    const http = stub(() => new Response(bytes), xml('<Error><Code>NoSuchKey</Code></Error>', 404));
    expect(await (await api(http).objects.download({ key: 'a/b' })).text()).toBe(bytes);
    await expect(api(http).objects.download({ key: 'a/b' })).rejects.toEqual(new ProviderHttpError('not_found', 404, 'NoSuchKey'));
  });

  test("an empty 204 on an XML read with noContent answers null, and an empty 200 stays invalid_response", async () => {
    const http = stub(() => new Response(null, { status: 204 }), () => new Response('', { status: 200 }));
    await expect(api(http).objects.find({ key: 'a' })).resolves.toBeNull();
    await expect(api(http).objects.find({ key: 'a' })).rejects.toEqual(new ProviderHttpError('invalid_response', 200, null));
  });

  test("an optional field's header left out is neither sent nor signed; given, it is both", async () => {
    const tagged = defineProvider({ ...segmented, http: { ...segmented.http, headers: { 'x-amz-meta-tag': '{tag}' } } });
    const http = stub(() => Response.json({}), () => Response.json({}));
    await client(tagged, { token: http.token, values, fetch: http.http.fetch }).request('/');
    await client(tagged, { token: http.token, values: { ...values, tag: 't' }, fetch: http.http.fetch }).request('/');
    expect(http.http.calls.map(call => [call.headers['x-amz-meta-tag'], /SignedHeaders=([^,]+)/u.exec(call.headers.authorization ?? '')?.[1], valid(call)]))
      .toEqual([[undefined, 'host;x-amz-content-sha256;x-amz-date', true], ['t', 'host;x-amz-content-sha256;x-amz-date;x-amz-meta-tag', true]]);
  });

  test("an operation on a named base is signed for that base's host, whatever the app's baseUrl, with no host header of the app's or the call's", async () => {
    const http = stub(() => new Response(null));
    await api(http, { baseUrl: 'https://s3.kit.test/kit/v2', headers: { host: 'evil.example' } }).objects.head();
    const [call] = http.http.calls;
    expect([call?.url, call?.headers.host, call && valid(call), call && canonicalRequest('GET', new URL(call.url), new Headers(call.headers), ['host']).split('\n')[3]])
      .toEqual(['https://up.s3.kit.test/a', undefined, true, 'host:up.s3.kit.test']);
  });
});

describe("the derived fake checks the signature from the request as it received it", () => {
  const routes = () => fakeProvider(signed, { key: 'kit-secret', values });
  test('a sign-in signed as declared is answered; one with another secret is 403 SignatureDoesNotMatch', async () => {
    const http = fakeFetch(routes());
    await expect(finishConnect(signed, { secret: { secretAccessKey: 'kit-secret' }, values, fetch: http.fetch })).resolves.toMatchObject({ account: null });
    await expect(finishConnect(signed, { secret: { secretAccessKey: 'kit-other' }, values, fetch: http.fetch })).rejects.toMatchObject({ code: 'rejected', status: 403 });
  });

  test.each([['no authorization', undefined], ['a Bearer token', 'Bearer x'], ['no SignedHeaders', `AWS4-HMAC-SHA256 Credential=KITACCESSKEY/20261129/fr-par/s3/aws4_request, Signature=${'0'.repeat(64)}`]])(
    'a request with %s is 403 SignatureDoesNotMatch, never a thrown error', async (_, authorization) => {
      const headers = new Headers({ 'x-amz-content-sha256': EMPTY, 'x-amz-date': '20261129T120000Z', ...authorization === undefined ? {} : { authorization } });
      const answer = await respondFrom(routes())(new Request(`${BASE}/`, { headers }));
      expect([answer?.status, await answer?.text()]).toEqual([403, '<Error><Code>SignatureDoesNotMatch</Code></Error>']);
    });

  test.each([['a path byte', (request: Request) => new Request(request.url.replace(/\/$/u, '/x'), request)],
    ['a signed header', (request: Request) => { const headers = new Headers(request.headers); headers.set('x-amz-date', '20261129T120001Z'); return new Request(request, { headers }); }],
    ['a date six minutes old', (request: Request) => { vi.setSystemTime(Date.now() + 360_000); return request; }]])('a request with %s changed after signing is 403', async (_, change) => {
    const answer = fakeFetch(routes());
    const tampered: typeof fetch = (input, init) => answer.fetch(change(new Request(input, init)));
    await expect(client(signed, { token: 'kit-secret', values, fetch: tampered }).request('/')).resolves.toMatchObject({ status: 403 });
  });

  test('a signed header whose name holds `_`, a token character, is answered as the engine signed it', async () => {
    const http = fakeFetch(routes());
    const response = await client(signed, { token: 'kit-secret', values, headers: { 'x-amz-meta-my_key': 'v' }, fetch: http.fetch }).request('/');
    expect([response.status, http.calls[0]?.headers.authorization?.includes('SignedHeaders=host;x-amz-content-sha256;x-amz-date;x-amz-meta-my_key,')]).toEqual([200, true]);
  });

  test('a request whose host header was changed after signing is 403, as a server that signs the host it received refuses it', async () => {
    const url = new URL(`${BASE}/`);
    const headers = new Headers({ 'x-amz-content-sha256': EMPTY });
    for (const [name, value] of signedHeaders(signing, 'GET', url, headers, new Date())) headers.set(name, value);
    const status = async (host?: string) => {
      const sent = new Headers(headers);
      if (host !== undefined) sent.set('host', host);
      return (await respondFrom(routes())(new Request(url, { headers: sent })))?.status;
    };
    expect([await status(), await status(url.host), await status('other.s3.kit.test')]).toEqual([200, 200, 403]);
  });

  test("a path signed as the URL parser writes it (`it's`) is read as the provider reads it (`it%27s`): refused, and the canonical one answered", async () => {
    const status = async (path: string) => {
      const url = new URL(`${BASE}${path}`);
      const headers = new Headers({ 'x-amz-content-sha256': EMPTY });
      for (const [name, value] of signedHeaders(signing, 'GET', url, headers, new Date())) headers.set(name, value);
      return (await respondFrom(routes())(new Request(url, { headers })))?.status;
    };
    expect([await status("/it's"), await status('/it%27s')]).toEqual([403, 404]);
  });

  test("a signed download is answered by a 302 to the second origin, which serves the bytes bare and refuses a hop that carries a signature", async () => {
    const http = fakeFetch(fakeProvider(downloading, { key: 'kit-secret', values }));
    const response = await (client(downloading, { token: 'kit-secret', values, fetch: http.fetch }) as unknown as Downloading).objects.download({ key: 'a/b' });
    const [home, away] = http.calls;
    const signedAway = new Request(away?.url ?? '', { headers: { authorization: home?.headers.authorization ?? '', 'x-amz-date': home?.headers['x-amz-date'] ?? '' } });
    expect([await response.text(), new URL(away?.url ?? '').origin === new URL(BASE).origin, (await respondFrom(fakeProvider(downloading, { key: 'kit-secret', values }))(signedAway))?.status])
      .toEqual(['kit-bytes', false, 400]);
  });

  test('a path holding an encoded slash is refused as a provider reading the key decoded refuses it: 403', async () => {
    const url = new URL(`${BASE}/a%2Fb`);
    const headers = new Headers({ 'x-amz-content-sha256': EMPTY });
    for (const [name, value] of signedHeaders(signing, 'GET', url, headers, new Date())) headers.set(name, value);
    expect((await respondFrom(routes())(new Request(url, { headers })))?.status).toBe(403);
  });
});
