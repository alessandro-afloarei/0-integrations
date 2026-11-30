// An entry whose answers are XML is read strictly, every leaf as text: over a real socket, ListObjectsV2's own pages.
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { ProviderHttpError } from '0-integrations/errors';
import { openWorld, type World } from '../support/world.js';

const base = 'https://s3.xml.test';
const listed = defineProvider({ id: 'listed', name: 'Listed', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: base, xml: true, retry: { limit: 1, maxWaitMs: 20 } }, errors: { detail: 'Error.Code' },
  paging: { token: { kind: 'cursor', next: 'ListBucketResult.NextContinuationToken', send: { query: 'continuation-token' } } },
  operations: { 'objects.list': { path: '/kit', paging: 'token', records: 'ListBucketResult.Contents',
    result: { ListBucketResult: { Contents: [{ Key: 'string', Size: 'string' }], 'NextContinuationToken?': 'string' } } },
    'objects.first': { path: '/kit', result: { ListBucketResult: { Prefix: { 'Name?': 'string' }, Contents: [{ Key: 'string' }] } } } } });
const xml = (text: string, status = 200) => () => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${text}`, { status, headers: { 'content-type': 'application/xml' } });
const page = (contents: string, token?: string) => `<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Name>kit</Name><Prefix/>${contents}${
  token === undefined ? '' : `<NextContinuationToken>${token}</NextContinuationToken>`}<IsTruncated>${String(token !== undefined)}</IsTruncated></ListBucketResult>`;
const object = (key: string, size: number) => `<Contents><Key>${key}</Key><Size>${String(size)}</Size></Contents>`;

let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());

test('a walk reads one record, then three, then none, as lists, and ends on the absent token', async () => {
  const pages = [xml(page(object('a', 1), '1/a=')), xml(page(object('b', 2) + object('c &amp; d', 3) + object('   ', 4), '2')), xml(page(''))];
  world.serve([{ url: `${base}/kit`, respond: () => (pages.shift() ?? xml(page('')))() }]);
  const items: unknown[] = [];
  for await (const item of client(listed, { token: 'k', fetch: world.fetch }).objects.list()) items.push(item);
  expect({ items, tokens: world.seen.map(call => new URL(call.url).searchParams.get('continuation-token')) }).toEqual({
    items: [{ Key: 'a', Size: '1' }, { Key: 'b', Size: '2' }, { Key: 'c & d', Size: '3' }, { Key: '   ', Size: '4' }], tokens: [null, '1/a=', '2'] });
});

test('a result holding one element reads it as a list of one, and an empty element as an empty object', async () => {
  world.serve([{ url: `${base}/kit`, respond: xml(page(object('a', 1))) }]);
  await expect(client(listed, { token: 'k', fetch: world.fetch }).objects.first()).resolves.toEqual({ ListBucketResult: { Prefix: {}, Contents: [{ Key: 'a' }] } });
});

test('a DOCTYPE answer is invalid_response', async () => {
  world.serve([{ url: `${base}/kit`, respond: xml('<!DOCTYPE l [<!ENTITY a "aaaa">]><ListBucketResult>&a;</ListBucketResult>') }]);
  await expect(client(listed, { token: 'k', fetch: world.fetch }).json('/kit')).rejects.toEqual(new ProviderHttpError('invalid_response', 200, null));
});

test('a 503 SlowDown is retried, then unavailable with detail SlowDown', async () => {
  world.serve([{ url: `${base}/kit`, respond: xml('<Error><Code>SlowDown</Code><Message>Please reduce your request rate.</Message></Error>', 503) }]);
  await expect(client(listed, { token: 'k', fetch: world.fetch }).json('/kit')).rejects.toEqual(new ProviderHttpError('unavailable', 503, 'SlowDown'));
  expect(world.seen).toHaveLength(2);
});

// A signed bucket that reads an object's metadata (HeadObject) and its list's sizes and flag as a number and a boolean.
const fields = [{ name: 'region', title: 'Region' }, { name: 'accessKeyId', title: 'Access key' }, { name: 'secretAccessKey', title: 'Secret key', secret: true }] as const;
const sized = defineProvider({ id: 'sized', name: 'Sized', fields, auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: base, xml: true }, errors: { detail: 'Error.Code' },
  operations: { 'objects.list': { path: '/kit', result: { ListBucketResult: { Contents: [{ Key: 'string', 'Size?': 'integer' }], 'IsTruncated?': 'boolean' } } },
    'objects.get': { method: 'HEAD', path: '/kit/{key}', notFound: 'null', params: { key: { in: 'path', type: 'string', required: true } },
      result: { 'content-length': 'integer', 'content-type?': 'string', 'etag?': 'string' } } } });
const signedApi = () => client(sized, { token: 'kit-secret', values: { region: 'fr-par', accessKeyId: 'KITACCESSKEY' }, fetch: world.fetch });
const EMPTY = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

// A stub cannot frame a HEAD: here a socket answers a length with no body, which the request never waits for. The
// platform's fetch opens a new connection after any HEAD, so the next request is checked, not the socket.
test('a signed HEAD answered a length and no body reads its headers at once, and the next request is answered', async () => {
  world.script(() => true, (_request, response) => { response.writeHead(200, { 'content-length': '13', 'content-type': 'text/plain', etag: '"e"' }).end(); },
    (_request, response) => { response.writeHead(200, { 'content-type': 'application/xml' }).end(page(object('a', 13))); });
  const api = signedApi();
  await expect(api.objects.get({ key: 'a.txt' })).resolves.toEqual({ 'content-length': 13, 'content-type': 'text/plain', etag: '"e"' });
  await expect(api.objects.list()).resolves.toEqual({ ListBucketResult: { Contents: [{ Key: 'a', Size: 13 }], IsTruncated: false } });
  expect(world.seen.map(call => [call.method, new URL(call.url).pathname, call.bytes.length, call.headers['x-amz-content-sha256'], call.headers.authorization?.startsWith('AWS4-HMAC-SHA256 ')]))
    .toEqual([['HEAD', '/kit/a.txt', 0, EMPTY, true], ['GET', '/kit', 0, EMPTY, true]]);
});

// A server that writes bytes after a HEAD's headers, against the standard: they are no answer to the next request.
test('a HEAD whose server writes a stray answer after its headers reads its headers, and the next request reads its own answer', async () => {
  world.script(() => true, (_request, response) => {
    response.writeHead(200, { 'content-length': '13' });
    response.flushHeaders();
    response.socket?.write(`HTTP/1.1 200 OK\r\ncontent-type: application/xml\r\ncontent-length: 40\r\n\r\n${page(object('stray', 1))}`);
    response.end();
  }, (_request, response) => { response.writeHead(200, { 'content-type': 'application/xml' }).end(page(object('a', 13))); });
  const api = signedApi();
  await expect(api.objects.get({ key: 'a.txt' })).resolves.toEqual({ 'content-length': 13 });
  await expect(api.objects.list()).resolves.toEqual({ ListBucketResult: { Contents: [{ Key: 'a', Size: 13 }], IsTruncated: false } });
  expect(world.seen.map(call => [call.method, new URL(call.url).pathname])).toEqual([['HEAD', '/kit/a.txt'], ['GET', '/kit']]);
});

// The platform's fetch never hands a HEAD a body; an app's own fetch can. Here it asks the world a GET, whose body the
// socket holds open: on a JSON entry and on a signed XML one, the answer is never read and its body is cancelled, so the
// connection closes.
test("a HEAD whose app's fetch hands over a body held open reads its headers, and the socket closes", async () => {
  const bare = defineProvider({ id: 'bare', name: 'Bare', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
    http: { baseUrl: base }, operations: { 'objects.get': sized.operations['objects.get'] } });
  const asGet: typeof fetch = (input, init) => {
    const request = new Request(input, init);
    return world.fetch(request.url, { method: 'GET', headers: request.headers, redirect: 'manual' });
  };
  for (const api of [client(bare, { token: 'k', fetch: asGet }), client(sized, { token: 'kit-secret', values: { region: 'fr-par', accessKeyId: 'KITACCESSKEY' }, fetch: asGet })]) {
    let closed: () => void = () => undefined;
    const socketClosed = new Promise<void>(resolve => { closed = resolve; });
    world.script(() => true, (request, response) => {
      request.socket.once('close', () => { closed(); });
      response.writeHead(200, { 'content-length': '100000' });
      response.write('0123456789');
    });
    await expect(api.objects.get({ key: 'a.txt' })).resolves.toEqual({ 'content-length': 100000 });
    await expect(socketClosed).resolves.toBeUndefined();
  }
  expect(world.seen.map(call => [call.method, new URL(call.url).pathname])).toEqual([['GET', '/kit/a.txt'], ['GET', '/kit/a.txt']]);
});

test('an XML list whose Size is no canonical integer skips that record and reports it', async () => {
  const listed = defineProvider({ ...sized, paging: { token: { kind: 'cursor', next: 'ListBucketResult.NextContinuationToken', send: { query: 'continuation-token' } } },
    operations: { 'objects.list': { path: '/kit', paging: 'token', records: 'ListBucketResult.Contents',
      result: { ListBucketResult: { Contents: [{ Key: 'string', 'Size?': 'integer' }], 'NextContinuationToken?': 'string' } } } } });
  world.serve([{ url: `${base}/kit`, respond: xml(`<ListBucketResult><Contents><Key>a</Key><Size>13</Size></Contents><Contents><Key>b</Key><Size>01</Size></Contents></ListBucketResult>`) }]);
  const items: unknown[] = [];
  const skipped: unknown[] = [];
  for await (const item of client(listed, { token: 'kit-secret', values: { region: 'fr-par', accessKeyId: 'KITACCESSKEY' }, fetch: world.fetch })
    .objects.list({}, { onSkipped: ids => skipped.push(...ids) })) items.push(item);
  expect({ items, skipped }).toEqual({ items: [{ Key: 'a', Size: 13 }], skipped: [null] });
});
