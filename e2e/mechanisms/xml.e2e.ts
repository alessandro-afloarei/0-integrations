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
