// A request signed with AWS Signature Version 4 goes out as it was signed: over a real socket, a loopback server
// recomputes the signature from the request line, the headers and the body it received.
import { createHash, createHmac } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { finishConnect } from '0-integrations/connect';
import { fakeProvider } from '0-integrations/testing';
import { openWorld, type World } from '../support/world.js';

const fields = [{ name: 'region', title: 'Region' }, { name: 'accessKeyId', title: 'Access key' }, { name: 'secretAccessKey', title: 'Secret key', secret: true }] as const;
const signed = defineProvider({ id: 'signed', name: 'Signed', fields, auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://s3.sig.test', retry: { limit: 1, maxWaitMs: 20 } }, identify: { request: { path: '/' } } });
const values = { region: 'fr-par', accessKeyId: 'KITACCESSKEY' };
const SECRET = 'kit-good-key';

/** The provider's side, from AWS's page and nothing of the library: the request line's path and query as they arrived
 * (pairs sorted), each signed header's value trimmed with inner spaces one, the body's hash, the key derived from the
 * secret through the scope. */
function signedRight(request: IncomingMessage, body: string): boolean {
  const [, day = '', names = '', signature] = /Credential=KITACCESSKEY\/(\d{8})\/fr-par\/s3\/aws4_request, SignedHeaders=([^,]+), Signature=(\w+)$/u
    .exec(String(request.headers.authorization)) ?? [];
  const [path = '', query = ''] = (request.url ?? '').split('?');
  const header = (name: string) => (name === 'host' ? new URL(String(request.headers['x-world-origin'])).host : String(request.headers[name])).trim().replace(/ +/gu, ' ');
  const hash = (data: string) => createHash('sha256').update(data).digest('hex');
  const canonical = [request.method, path, query.split('&').filter(Boolean).sort().join('&'), ...names.split(';').map(name => `${name}:${header(name)}`), '',
    names, hash(body)].join('\n');
  const date = String(request.headers['x-amz-date']);
  const key = [day, 'fr-par', 's3', 'aws4_request'].reduce<string | Buffer>((into, part) => createHmac('sha256', into).update(part).digest(), `AWS4${SECRET}`);
  return request.headers['x-amz-content-sha256'] === hash(body) && date.startsWith(day)
    && createHmac('sha256', key).update(['AWS4-HMAC-SHA256', date, `${day}/fr-par/s3/aws4_request`, hash(canonical)].join('\n')).digest('hex') === signature;
}
/** A raw answer that records the request line and whether it was signed right. */
const checked = (into: [line: string, right: boolean][], status = 200) => (request: IncomingMessage, response: ServerResponse) => {
  into.push([request.url ?? '', signedRight(request, world.seen.at(-1)?.body ?? '')]);
  response.writeHead(status, { 'content-type': 'application/json' }).end('{}');
};

let world: World;
beforeEach(async () => { world = await openWorld(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-29T12:00:00Z')); });
afterEach(async () => { vi.useRealTimers(); await world.close(); });

test("a signed GET whose path and query hold space, ~, *, ', (, + and / goes out in the encoded form it was signed in", async () => {
  const seen: [string, boolean][] = [];
  world.script(() => true, checked(seen));
  await client(signed, { token: SECRET, values, fetch: world.fetch }).json("/b/it's (1)*+~.txt", { query: { prefix: "a b/~c*'(+", 'list-type': '2' } });
  expect(seen).toEqual([['/b/it%27s%20%281%29%2A%2B~.txt?list-type=2&prefix=a%20b%2F~c%2A%27%28%2B', true]]);
});

test('a POST body is hashed and signed as the bytes the socket carried', async () => {
  const seen: [string, boolean][] = [];
  world.script(() => true, checked(seen));
  await client(signed, { token: SECRET, values, fetch: world.fetch }).json('/a', { method: 'POST', json: { name: 'é' } });
  expect(seen).toEqual([['/a', true]]);
});

test('a 503 then a 200 arrive with two different x-amz-dates, each signed for its own', async () => {
  const seen: [string, boolean][] = [];
  const dates: string[] = [];
  world.script(() => true, (request, response) => { dates.push(String(request.headers['x-amz-date'])); vi.setSystemTime(Date.now() + 2000); checked(seen, 503)(request, response); },
    (request, response) => { dates.push(String(request.headers['x-amz-date'])); checked(seen)(request, response); });
  await client(signed, { token: SECRET, values, fetch: world.fetch }).json('/');
  expect({ dates, signed: seen.map(([, right]) => right) }).toEqual({ dates: ['20261129T120000Z', '20261129T120002Z'], signed: [true, true] });
});

test('a 307 to another origin is answered, and no second request is sent', async () => {
  world.script(() => true, (_request, response) => { response.writeHead(307, { location: 'https://other.sig.test/x' }).end(); });
  await expect(client(signed, { token: SECRET, values, fetch: world.fetch }).request('/a')).resolves.toMatchObject({ status: 307 });
  expect(world.seen.map(call => call.url)).toEqual(['https://s3.sig.test/a']);
});

/** An object key as AWS's page encodes one in the canonical URI: every byte but `A–Z a–z 0–9 - . _ ~` as `%XX`, each `/`
 * kept. */
const keyPath = (key: string) => key.split('/').map(segment => [...Buffer.from(segment, 'utf8')]
  .map(byte => (/[\w.~-]/u.test(String.fromCharCode(byte)) ? String.fromCharCode(byte) : `%${byte.toString(16).toUpperCase().padStart(2, '0')}`)).join('')).join('/');
const keyed = defineProvider({ ...signed, operations: { 'objects.get': { path: '/b/{key}', params: { key: { in: 'path', type: 'string', required: true, segments: true } } } } });

test("an object key's segments arrive as the page encodes a key, each `/` kept, and are signed so", async () => {
  const seen: [string, boolean][] = [];
  world.script(() => true, checked(seen));
  const key = "photos/Jan/it's (1)*!+~é.jpg";
  await client(keyed, { token: SECRET, values, fetch: world.fetch }).objects.get({ key });
  expect(seen).toEqual([[`/b/${keyPath(key)}`, true]]);
});

const ported = defineProvider({ ...signed, http: { ...signed.http, baseUrl: 'https://s3.sig.test:8443' } });

test("a non-default port is signed in host: the provider's side recomputes it from the URL as restored, never the loopback's own", async () => {
  const seen: [string, boolean][] = [];
  world.script(() => true, checked(seen));
  await client(ported, { token: SECRET, values, fetch: world.fetch }).json('/');
  expect([seen, world.seen.map(call => call.url)]).toEqual([[['/', true]], ['https://s3.sig.test:8443/']]);
});

test("the derived fake signs over the URL as restored, a non-default port in host, never the loopback's own", async () => {
  world.serve(fakeProvider(ported, { key: SECRET, values }));
  await expect(finishConnect(ported, { secret: { secretAccessKey: SECRET }, values, fetch: world.fetch })).resolves.toMatchObject({ account: null });
  await expect(finishConnect(ported, { secret: { secretAccessKey: 'kit-bad-key' }, values, fetch: world.fetch })).rejects.toMatchObject({ code: 'rejected' });
  expect(world.seen.map(call => call.url)).toEqual(['https://s3.sig.test:8443/', 'https://s3.sig.test:8443/']);
});
