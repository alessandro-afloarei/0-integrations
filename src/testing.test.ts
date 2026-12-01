import { createPublicKey } from 'node:crypto';
import { describe, expect, test, vi } from 'vitest';
import { identifyAccount } from './account.js';
import { defineProvider, signInWith, type Entry, type Paging, type Webhook } from './catalogue.js';
import { aircall } from './catalogue/aircall.js';
import { aweber } from './catalogue/aweber.js';
import { ayrshare } from './catalogue/ayrshare.js';
import { discord } from './catalogue/discord.js';
import { fellow } from './catalogue/fellow.js';
import { fireflies } from './catalogue/fireflies.js';
import { folk } from './catalogue/folk.js';
import { front } from './catalogue/front.js';
import { github } from './catalogue/github.js';
import { gitlab as gitlabEntry } from './catalogue/gitlab.js';
import { helpscout } from './catalogue/helpscout.js';
import { lemlist } from './catalogue/lemlist.js';
import { linear } from './catalogue/linear.js';
import { metabase } from './catalogue/metabase.js';
import { missive } from './catalogue/missive.js';
import { notion } from './catalogue/notion.js';
import { nylas } from './catalogue/nylas.js';
import { serpapi } from './catalogue/serpapi.js';
import { slack } from './catalogue/slack.js';
import { timely } from './catalogue/timely.js';
import { trello as trelloEntry } from './catalogue/trello.js';
import { zoom } from './catalogue/zoom.js';
import { client } from './client.js';
import { finishConnect, startConnect } from './connect.js';
import type { Keys } from './credentials.js';
import { GrantRevoked, ProviderHttpError } from './errors.js';
import { authorizeUrl, exchangeCode, pkcePair, refreshGrant, requestToken, revokeGrant, tokenSource, type Grant } from './oauth.js';
import { checkConnectionStore, checkKeys, fakeDelivery, fakeFetch, fakeProvider, kitValues, memoryKeys, memoryStore, respondFrom, sequence, type FakeCall } from './testing.js';
import type { Connection, ConnectionStore, Connections, NewConnection, Sealed, TenantKeyStore } from './vault.js';
import { challengeAnswer, deliveryId, eventIds, verifyWebhook } from './webhooks.js';

/** GitLab's personal access token sign-in: these tests send `private-token`. */
const gitlab = signInWith(gitlabEntry, 'key');
const trello = signInWith(trelloEntry, 'key');

describe('fakeProvider', () => {
  const unauthorized = { status: 401, body: { error: 'unauthorized' } };
  const answer = async (response: Response) => ({ status: response.status, body: await response.json() });

  test("SerpApi's fake answers its account to the key in the query, and 401 to another", async () => {
    const { fetch } = fakeFetch(fakeProvider(serpapi, { key: 'k' }));
    expect(await answer(await fetch('https://serpapi.com/account?api_key=k')))
      .toEqual({ status: 200, body: { account_id: 'kit-account', account_email: 'kit-name' } });
    expect(await answer(await fetch('https://serpapi.com/account?api_key=x'))).toEqual(unauthorized);
  });

  test('a GraphQL entry whose base ends in `/` is answered at the base as written, a typed host with a port and a prefix included', async () => {
    const entry = defineProvider({ id: 'slashed', name: 'Slashed', auth: [{ kind: 'key' }], fields: [{ name: 'host', title: 'Host' }],
      http: { baseUrl: 'https://{host}/graphql/', host: '*' }, identify: { request: { graphql: 'query { app { id } }' }, id: 'data.app.id' },
      operations: { 'products.list': { graphql: 'query { products { id } }', result: { data: { products: [{ id: 'string' }] } } } } });
    for (const host of ['shop.example.com', 'shop.example.com:8443/x']) {
      const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k', values: { host } }));
      expect((await client(entry, { token: 'k', values: { host }, fetch }).products.list()).data.products).toHaveLength(1);
      await expect(fetch(`https://${host}/graphql`, { method: 'POST', headers: { authorization: 'Bearer k', 'content-type': 'application/json' },
        body: JSON.stringify({ query: 'query { products { id } }', variables: {} }) })).rejects.toThrow(/no route/u);
    }
  });

  test('a named base whose path ends in `/` is answered at the base as written for every call with no path: a GraphQL and a REST operation, identify, a revoke', async () => {
    const entry = defineProvider({ id: 'slashed', name: 'Slashed', auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.slashed.test/v1', bases: { admin: 'https://admin.slashed.test/v1/' } },
      identify: { request: { base: 'admin' }, id: 'id' }, revoke: { request: { method: 'DELETE', base: 'admin' } },
      operations: { 'products.list': { graphql: 'query { products { id } }', base: 'admin' }, 'items.put': { method: 'PUT', path: '', base: 'admin' } } });
    const { fetch, calls } = fakeFetch(fakeProvider(entry, { key: 'k' }));
    const api = client(entry, { token: 'k', fetch });
    const answered = [];
    for (const call of [() => identifyAccount(entry, { fetch, token: 'k' }), api.products.list, api.items.put, () => revokeGrant(entry, { accessToken: 'k', fetch })]) {
      answered.push(await call().then(() => 'answered', (error: unknown) => String(error)));
    }
    expect(answered).toEqual(['answered', 'answered', 'answered', 'answered']);
    expect(calls.map(call => `${call.method} ${call.url}`)).toEqual(['GET', 'POST', 'PUT', 'DELETE'].map(method => `${method} https://admin.slashed.test/v1/`));
  });

  test('a first-page parameter beside the next value is 400, as its provider refuses it: a walk that sends it again fails, the operation\'s walks to its end', async () => {
    const entry = defineProvider({ id: 'firsts', name: 'Firsts', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.firsts.test' },
      paging: { list: { kind: 'cursor', next: 'next', send: { query: 'page' } }, posted: { kind: 'cursor', next: 'next', send: { body: 'cursor' } } },
      operations: { 'items.list': { path: '/items', paging: 'list', params: { filters: { in: 'query', type: 'string', firstPage: true } } },
        'items.search': { method: 'POST', kind: 'read', path: '/search', paging: 'posted', params: { filter: { in: 'body', type: 'string', firstPage: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k' }));
    const get = async (query: string) => (await fetch(`https://api.firsts.test/items?${query}`, { headers: { authorization: 'Bearer k' } })).status;
    const post = async (body: object) => (await fetch('https://api.firsts.test/search', { method: 'POST',
      headers: { authorization: 'Bearer k', 'content-type': 'application/json' }, body: JSON.stringify(body) })).status;
    expect([await get('filters=x'), await get('page=kit-cursor'), await get('filters=x&page=kit-cursor'),
      await post({ filter: 'x' }), await post({ cursor: 'kit-cursor' }), await post({ filter: 'x', cursor: 'kit-cursor' })]).toEqual([200, 200, 400, 200, 200, 400]);
    const api = client(entry, { token: 'k', fetch });
    const pages = async (walk: AsyncIterable<unknown>) => { let count = 0; for await (const page of walk) if (page !== undefined) count += 1; return count; };
    expect([await pages(api.items.list({ filters: 'x' })), await pages(api.items.search({ filter: 'x' }))]).toEqual([2, 2]);
    await expect(pages(api.paginate('list', '/items', { query: { filters: 'x' } }))).rejects.toMatchObject({ code: 'request_failed' });
  });

  test('a first-page name is read as the exact key it is: a dotted one is never found in a nested object a later page keeps', async () => {
    const entry = defineProvider({ id: 'dotted', name: 'Dotted', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.dotted.test' },
      paging: { posted: { kind: 'cursor', next: 'next', send: { body: 'cursor' } } },
      operations: { 'items.search': { method: 'POST', kind: 'read', path: '/search', paging: 'posted', params: { 'filter.type': { in: 'body', type: 'string', firstPage: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k' }));
    const post = async (body: object) => (await fetch('https://api.dotted.test/search', { method: 'POST',
      headers: { authorization: 'Bearer k', 'content-type': 'application/json' }, body: JSON.stringify(body) })).status;
    expect([await post({ filter: { type: 'x' }, cursor: 'kit-cursor' }), await post({ 'filter.type': 'x', cursor: 'kit-cursor' })]).toEqual([200, 400]);
  });

  test('a request declared `json` is answered only with a JSON object body, whatever its type names, else 400 (a form, none, a list, `null`): identify, an operation, one sharing identify\'s path, a revoke', async () => {
    const entry = defineProvider({ id: 'bodied', name: 'Bodied', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.bodied.test' },
      identify: { request: { method: 'POST', path: '/me', json: true }, id: 'id' }, revoke: { request: { method: 'POST', path: '/logout', json: true } },
      operations: { 'items.get': { method: 'POST', kind: 'read', path: '/items/{id}', json: true, params: { id: { in: 'path', type: 'string', required: true } } },
        'me.read': { method: 'POST', kind: 'read', path: '/me', params: { q: { in: 'body', type: 'string' } } } } });
    const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k' }));
    const post = (path: string, body?: string, type = 'application/json') => fetch(`https://api.bodied.test${path}`, { method: 'POST',
      headers: { authorization: 'Bearer k', 'content-type': type }, ...(body === undefined ? {} : { body }) });
    for (const path of ['/me', '/items/a', '/logout']) {
      expect([path, (await post(path, '{}')).status, (await post(path, '{}', 'application/vnd.api+json')).status, (await post(path)).status,
        (await post(path, '[]')).status, (await post(path, 'null')).status, (await post(path, 'a=b', 'application/x-www-form-urlencoded')).status,
        (await post(path, '{}', 'text/plain')).status]).toEqual([path, 200, 200, 400, 400, 400, 400, 200]);
    }
  });

  test("identify's `json` holds only on a call carrying identify's query: a form operation on its method and path at another query is answered", async () => {
    const entry = defineProvider({ id: 'moded', name: 'Moded', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.moded.test' },
      identify: { request: { method: 'POST', path: '/x', query: { mode: 'identify' }, json: true }, id: 'id' },
      operations: { 'items.search': { method: 'POST', kind: 'read', path: '/x', params: { mode: { in: 'query', type: 'search', required: true },
        q: { in: 'form', type: 'string', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k' }));
    const post = (mode: string, body: string, type: string) => fetch(`https://api.moded.test/x?mode=${mode}`, { method: 'POST',
      headers: { authorization: 'Bearer k', 'content-type': type }, body });
    expect([(await post('identify', '{}', 'application/json')).status, (await post('identify', 'q=a', 'application/x-www-form-urlencoded')).status,
      (await post('search', 'q=a', 'application/x-www-form-urlencoded')).status]).toEqual([200, 400, 200]);
  });

  test("identify's `json` with no query of its own never holds on a call carrying one: a form operation on its method and path at a query is answered", async () => {
    const entry = defineProvider({ id: 'bare', name: 'Bare', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.bare.test' },
      identify: { request: { method: 'POST', path: '/x', json: true }, id: 'id' },
      operations: { 'items.search': { method: 'POST', kind: 'read', path: '/x', params: { mode: { in: 'query', type: 'search', required: true },
        q: { in: 'form', type: 'string', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k', operations: { 'items.search': call => call.body } }));
    const post = (query: string, body: string, type: string) => fetch(`https://api.bare.test/x${query}`, { method: 'POST',
      headers: { authorization: 'Bearer k', 'content-type': type }, body });
    expect(await answer(await post('?mode=search', 'q=a', 'application/x-www-form-urlencoded'))).toMatchObject({ status: 200, body: { q: 'a' } });
    expect(await answer(await post('', '{}', 'application/json'))).toMatchObject({ status: 200, body: { id: 'kit-account' } });
    expect((await post('', 'q=a', 'application/x-www-form-urlencoded')).status).toBe(400);
  });

  // Identify's path holds its whole query, a value's `?` included (`b?c`, never `b`), and each pair of a repeated name
  // (`mode=a&mode=b`, never `mode=b` alone): a form operation on that path setting `mode=b` is not identify's call.
  test.each([['a `?` in a value', '/x?mode=b?c'], ['a repeated parameter', '/x?mode=a&mode=b']])(
    "identify's `json` holds only on identify's complete query: a form operation on its path, identify's path holding %s, is answered", async (_, path) => {
      const entry = defineProvider({ id: 'pathed', name: 'Pathed', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
        http: { baseUrl: 'https://api.pathed.test' }, identify: { request: { method: 'POST', path, json: true }, id: 'id' },
        operations: { 'items.search': { method: 'POST', kind: 'read', path, params: { mode: { in: 'query', type: 'b', required: true },
          q: { in: 'form', type: 'string', required: true } } } } });
      const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k', operations: { 'items.search': call => call.body } }));
      await expect(client(entry, { token: 'k', fetch }).items.search({ mode: 'b', q: 'z' })).resolves.toMatchObject({ q: 'z' });
      await expect(finishConnect(entry, { secret: { apiKey: 'k' }, fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
      expect((await fetch(`https://api.pathed.test${path}`, { method: 'POST',
        headers: { authorization: 'Bearer k', 'content-type': 'application/x-www-form-urlencoded' }, body: 'q=z' })).status).toBe(400);
    });

  test("Trello's fake checks its `OAuth …` header, the app's key and the person's token", async () => {
    const { fetch } = fakeFetch(fakeProvider(trello, { key: 'k', values: { apiKey: 'a' } }));
    const sent = (apiKey: string, token: string) => fetch('https://api.trello.com/1/members/me',
      { headers: { authorization: `OAuth oauth_consumer_key="${apiKey}", oauth_token="${token}"` } });
    expect((await sent('a', 'k')).status).toBe(200);
    expect(await answer(await sent('b', 'k'))).toEqual(unauthorized);
    await expect(finishConnect(trello, { secret: { apiToken: 'k' }, values: { apiKey: 'a' }, fetch }))
      .resolves.toMatchObject({ account: { id: 'kit-account', name: 'kit-name' } });
    await expect(finishConnect(trello, { secret: { apiToken: 'x' }, values: { apiKey: 'a' }, fetch })).rejects.toMatchObject({ code: 'rejected' });
  });

  test("Aircall's fake checks Basic from the API ID and the token", async () => {
    const { fetch } = fakeFetch(fakeProvider(aircall, { key: 'k', values: { apiId: 'a' } }));
    const sent = (pair: string) => fetch('https://api.aircall.io/v1/company',
      { headers: { authorization: `Basic ${Buffer.from(pair).toString('base64')}` } });
    expect(await answer(await sent('a:k'))).toEqual({ status: 200, body: { company: { name: 'kit-name' } } });
    expect(await answer(await sent('a:x'))).toEqual(unauthorized);
    await expect(finishConnect(aircall, { secret: { apiToken: 'k' }, values: { apiId: 'a' }, fetch }))
      .resolves.toMatchObject({ account: { id: 'a', name: 'kit-name' } });
  });

  test("Discord's fake checks `Bot <token>`", async () => {
    const { fetch } = fakeFetch(fakeProvider(discord, { key: 'k' }));
    const sent = (value: string) => fetch('https://discord.com/api/v10/users/@me', { headers: { authorization: value } });
    expect((await sent('Bot k')).status).toBe(200);
    expect(await answer(await sent('Bearer k'))).toEqual(unauthorized);
  });

  test("GitLab's fake checks `private-token` under the base filled from its values", async () => {
    expect(kitValues(gitlab)).toEqual({ host: 'gitlab.com' });
    const { fetch } = fakeFetch(fakeProvider(gitlab, { key: 'k', values: kitValues(gitlab) }));
    expect(await answer(await fetch('https://gitlab.com/api/v4/user', { headers: { 'private-token': 'k' } })))
      .toEqual({ status: 200, body: { id: 'kit-account', username: 'kit-name' } });
    expect(await answer(await fetch('https://gitlab.com/api/v4/user', { headers: { 'private-token': 'x' } }))).toEqual(unauthorized);
    await expect(client(gitlab, { token: 'k', values: { host: 'gitlab.com' }, fetch }).json('/user')).resolves.toMatchObject({ id: 'kit-account' });
  });

  test('a bad value fails in the fake as it fails in the engine', () => {
    expect(() => fakeProvider(gitlab, { key: 'k', values: { host: '127.0.0.1' } }))
      .toThrow(expect.objectContaining({ code: 'request_failed', detail: 'address_blocked' }));
    expect(() => fakeProvider(gitlab, { key: 'k', values: { host: 'a/..' } })).toThrow('base_value_invalid: gitlab {host}');
    expect(() => fakeProvider(gitlab, { key: 'k' })).toThrow('template_missing: gitlab {host}');
  });

  test("a fake's token answer names the host its values give, where identify, the calls and the refresh then go", async () => {
    const named = defineProvider({ id: 'named', name: 'Named', scopes: { default: [] }, save: { host: 'tokenAnswer.host' },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.named.test/authorize', tokenUrl: 'https://login.named.test/token',
        refreshUrl: 'https://{host}/token' }], http: { baseUrl: 'https://{host}/api', host: '*.named.test' }, identify: { request: { path: '/me' }, id: 'id' } });
    expect(kitValues(named)).toEqual({ host: 'kit.named.test' });
    const http = fakeFetch(fakeProvider(named, { key: 'k', values: { host: 'eu.named.test' } }));
    const oauthClient = { clientId: 'kit-client', clientSecret: 'kit-secret' };
    const codeVerifier = await consent(named, http.fetch);
    const { values } = await finishConnect(named, { client: oauthClient, code: 'kit-code', redirectUri, codeVerifier,
      fetch: http.fetch, onRevokeFailed: () => undefined });
    expect(values).toEqual({ host: 'eu.named.test' });
    await refreshGrant(named, oauthClient, 'kit-refresh', { values, fetch: http.fetch });
    await client(named, { token: 'k', values, fetch: http.fetch }).json('/me');
    expect(http.calls.slice(1).map(call => call.url)).toEqual(['https://login.named.test/token', 'https://eu.named.test/api/me', 'https://eu.named.test/token',
      'https://eu.named.test/api/me']);
    expect(() => fakeProvider(named, { key: 'k' })).toThrow('template_missing: named {host}');
  });

  test("a value the token answer names, placed in the base's path: the kit fills it, the fake's token answer names it at each path read, and the calls go there", async () => {
    const pathed = defineProvider({ id: 'storepath', name: 'Store path', scopes: { default: [] },
      save: { storeId: ['tokenAnswer.user_id', 'tokenAnswer.store_id'] }, identify: { id: ['tokenAnswer.user_id', 'tokenAnswer.store_id'] },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.storepath.test/authorize', tokenUrl: 'https://login.storepath.test/token' }],
      http: { baseUrl: 'https://api.storepath.test/{storeId}' }, operations: { 'items.list': { path: '/items', result: [{ id: 'integer' }] } } });
    expect(kitValues(pathed)).toEqual({ storeId: 'kit-storeId' });
    const http = fakeFetch(fakeProvider(pathed, { key: 'k', values: kitValues(pathed) }));
    const tokenAnswers: unknown[] = [];
    const fetch: typeof http.fetch = async (input, init) => { const response = await http.fetch(input, init);
      if (http.calls.at(-1)?.url === 'https://login.storepath.test/token') tokenAnswers.push(await response.clone().json());
      return response; };
    const codeVerifier = await consent(pathed, http.fetch);
    const connected = await finishConnect(pathed, { client: { clientId: 'kit-client', clientSecret: 'kit-secret' }, code: 'kit-code', redirectUri,
      codeVerifier, fetch, onRevokeFailed: () => undefined });
    expect(tokenAnswers).toMatchObject([{ user_id: 'kit-storeId', store_id: 'kit-storeId' }]);
    expect(connected).toMatchObject({ values: { storeId: 'kit-storeId' }, account: { id: 'kit-storeId' } });
    await expect(client(pathed, { token: 'k', values: connected.values, fetch: http.fetch }).items.list()).resolves.toEqual([{ id: 1 }]);
    expect(http.calls.at(-1)?.url).toBe('https://api.storepath.test/kit-storeId/items');
  });

  test('`account` replaces the default answer of identify', async () => {
    const { fetch } = fakeFetch(fakeProvider(serpapi, { key: 'k', account: { account_id: 'acct_1', account_email: 'a@example.test' } }));
    await expect(finishConnect(serpapi, { secret: { apiKey: 'k' }, fetch }))
      .resolves.toMatchObject({ account: { id: 'acct_1', name: 'a@example.test' } });
  });

  test("an operation's function receives its decoded path parameters, query and body", async () => {
    const calls: FakeCall[] = [];
    const fake = fakeFetch(fakeProvider(notion, { key: 'k', operations: { 'pages.markdown': call => {
      calls.push(call);
      return { markdown: '# Plan', truncated: false };
    } } }));
    const api = client(notion, { token: 'k', fetch: fake.fetch });
    await expect(api.pages.markdown({ pageId: 'p 1' })).resolves.toEqual({ markdown: '# Plan', truncated: false });
    expect(fake.calls[0]?.url).toBe('https://api.notion.com/v1/pages/p%201/markdown?markdown_version=v2');
    expect(calls).toEqual([{ url: 'https://api.notion.com/v1/pages/p%201/markdown?markdown_version=v2', path: { pageId: 'p 1' }, query: { markdown_version: 'v2' }, body: undefined,
      headers: { authorization: 'Bearer k', 'content-type': 'application/json', 'notion-version': '2026-03-11' }, bytes: new Uint8Array() }]);
    await expect(client(notion, { token: 'x', fetch: fake.fetch }).pages.markdown({ pageId: 'p' })).rejects.toMatchObject({ code: 'rejected' });
  });

  test('an operation that returns undefined is a 404: `notFound: null` answers null', async () => {
    const { fetch } = fakeFetch(fakeProvider(aircall, { key: 'k', values: { apiId: 'a' }, operations: { 'calls.transcript': () => undefined } }));
    await expect(client(aircall, { token: 'k', values: { apiId: 'a' }, fetch }).calls.transcript({ callId: 7 })).resolves.toBeNull();
    const notion404 = fakeFetch(fakeProvider(notion, { key: 'k', operations: { 'pages.markdown': () => undefined } }));
    await expect(client(notion, { token: 'k', fetch: notion404.fetch }).pages.markdown({ pageId: 'p' })).rejects.toMatchObject({ code: 'not_found' });
  });

  test('a returned Response is answered as it is', async () => {
    const { fetch } = fakeFetch(fakeProvider(notion, { key: 'k', operations: {
      'pages.markdown': () => Response.json({ object: 'error', code: 'validation_error' }, { status: 400 }) } }));
    await expect(client(notion, { token: 'k', fetch }).pages.markdown({ pageId: 'p' }))
      .rejects.toMatchObject({ code: 'request_failed', status: 400 });
  });

  test("a GraphQL operation routes by its query, and its function sees the posted body", async () => {
    const calls: FakeCall[] = [];
    const user = { user_id: 'u1', email: 'kit@example.test', name: 'Kit' };
    const { fetch } = fakeFetch(fakeProvider(fireflies, { key: 'k', operations: { user: call => { calls.push(call); return { data: { user } }; } } }));
    await expect(client(fireflies, { token: 'k', fetch }).user()).resolves.toEqual({ data: { user } });
    expect(calls).toEqual([{ url: 'https://api.fireflies.ai/graphql', path: {}, query: {}, body: { query: fireflies.operations.user.graphql, variables: {} },
      headers: { authorization: 'Bearer k', 'content-type': 'application/json' },
      bytes: new TextEncoder().encode(JSON.stringify({ query: fireflies.operations.user.graphql, variables: {} })) }]);
    await expect(fetch('https://api.fireflies.ai/graphql', { method: 'POST', headers: { authorization: 'Bearer k' },
      body: JSON.stringify({ query: 'query Other { other }' }) }))
      .rejects.toThrow('fakeProvider: no answer for this GraphQL query at POST https://api.fireflies.ai/graphql');
  });

  test('a request no route matches is fakeFetch\'s own "no route" error, which a client, as for anything an app\'s fetch throws, answers unavailable', async () => {
    const { fetch } = fakeFetch(fakeProvider(notion, { key: 'k' }));
    await expect(fetch('https://api.notion.com/v1/nope')).rejects.toThrow('fakeFetch: no route for GET https://api.notion.com/v1/nope');
    await expect(client(notion, { token: 'k', fetch }).json('/nope')).rejects.toThrow(new ProviderHttpError('unavailable', null));
  });

  test("Zoom's fake answers the token request to the right Basic, and invalid_client to another", async () => {
    const values = { accountId: 'acc', clientId: 'c' };
    const { fetch } = fakeFetch(fakeProvider(zoom, { key: 'k', values }));
    const sent = (secret: string) => fetch('https://zoom.us/oauth/token', { method: 'POST',
      headers: { authorization: `Basic ${Buffer.from(`c:${secret}`).toString('base64')}` },
      body: new URLSearchParams({ grant_type: 'account_credentials', account_id: 'acc' }) });
    expect(await answer(await sent('k'))).toEqual({ status: 200, body: { access_token: 'kit-token', expires_in: 3600 } });
    expect(await answer(await sent('x'))).toEqual({ status: 400, body: { error: 'invalid_client' } });
    const before = Date.now();
    const { token, expiresAt } = await requestToken(zoom, { secret: { clientSecret: 'k' }, values, fetch });
    expect(token).toBe('kit-token');
    expect(expiresAt).toBeGreaterThanOrEqual(before + 3_600_000);
    await expect(requestToken(zoom, { secret: { clientSecret: 'x' }, values, fetch })).rejects.toMatchObject({ code: 'rejected', detail: 'invalid_client' });
  });

  test("Metabase's fake answers a session to the right JSON body, and its calls require that session", async () => {
    expect(kitValues(metabase)).toEqual({ host: 'kit-host', username: 'kit-username' });
    const values = { host: 'kit-host', username: 'u' };
    const withCalls = defineProvider({ ...metabase, operations: { 'user.current': { path: '/user/current' } } });
    const { fetch } = fakeFetch(fakeProvider(withCalls, { key: 'pw', values, operations: { 'user.current': () => ({ email: 'u' }) } }));
    const session = (password: string) => fetch('https://kit-host/api/session', { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'u', password }) });
    expect(await answer(await session('pw'))).toEqual({ status: 200, body: { id: 'kit-token', expires_in: 3600 } });
    expect(await answer(await session('nope'))).toEqual({ status: 400, body: { error: 'invalid_client' } });
    const current = (value: string) => fetch('https://kit-host/api/user/current', { headers: { 'x-metabase-session': value } });
    expect((await current('kit-token')).status).toBe(200);
    expect(await answer(await current('pw'))).toEqual(unauthorized);
    const api = client(withCalls, { token: tokenSource(withCalls, { secret: { password: 'pw' }, values, fetch }), values, fetch });
    await expect(api.user.current()).resolves.toEqual({ email: 'u' });
    await expect(finishConnect(metabase, { secret: { password: 'nope' }, values, fetch })).rejects.toMatchObject({ code: 'rejected' });
  });

  test('operations are keyed by the entry\'s own operation ids', () => {
    // @ts-expect-error: Notion declares no `nope`.
    expect(fakeProvider(notion, { key: 'k', operations: { nope: () => null } })).toBeInstanceOf(Array);
    // @ts-expect-error: Metabase declares no operations at all.
    expect(fakeProvider(metabase, { key: 'k', values: kitValues(metabase), operations: { nope: () => null } })).toBeInstanceOf(Array);
  });

  const items = defineProvider({ id: 'items', name: 'Items', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.items.test' },
    identify: { request: { path: '/users/me' }, id: 'id' },
    operations: {
      'items.get': { path: '/items/{id}', params: { id: { in: 'path', type: 'string', required: true } } },
      'items.recent': { path: '/items/recent' },
      'users.get': { path: '/users/{userId}', params: { userId: { in: 'path', type: 'string', required: true } } },
      'menu.get': { path: '/café/{id}', params: { id: { in: 'path', type: 'string', required: true } } },
    } });

  test('a literal last segment beats a placeholder, whatever the order declared', async () => {
    const { fetch } = fakeFetch(fakeProvider(items, { key: 'k', operations: {
      'items.get': call => ({ got: call.path }), 'items.recent': () => ({ recent: true }), 'users.get': call => ({ user: call.path }) } }));
    const api = client(items, { token: 'k', fetch });
    await expect(api.items.recent()).resolves.toEqual({ recent: true });
    await expect(api.items.get({ id: '7' })).resolves.toEqual({ got: { id: '7' } });
    await expect(finishConnect(items, { secret: { apiKey: 'k' }, fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
    await expect(api.users.get({ userId: 'u1' })).resolves.toEqual({ user: { userId: 'u1' } });
  });

  const nested = defineProvider({ id: 'nested', name: 'Nested', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.nested.test' },
    operations: {
      'byX.get': { path: '/a/{x}/c', params: { x: { in: 'path', type: 'string', required: true } } },
      'byY.get': { path: '/a/b/{y}', params: { y: { in: 'path', type: 'string', required: true } } },
      'files.get': { path: '/files/{name}.{ext}', params: { name: { in: 'path', type: 'string', required: true },
        ext: { in: 'path', type: 'string', required: true } } },
    } });

  test('the route whose first differing segment is literal wins, whatever the order declared', async () => {
    const { fetch } = fakeFetch(fakeProvider(nested, { key: 'k', operations: { 'byX.get': call => ({ x: call.path }), 'byY.get': call => ({ y: call.path }) } }));
    const api = client(nested, { token: 'k', fetch });
    await expect(api.byY.get({ y: 'c' })).resolves.toEqual({ y: { y: 'c' } });
    await expect(api.byX.get({ x: 'z' })).resolves.toEqual({ x: { x: 'z' } });
  });

  test.each(['https://api.root.test', 'https://api.root.test/v1'])('an identify path of exactly `/` matches on the base %s', async baseUrl => {
    const root = defineProvider({ id: 'root', name: 'Root', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl }, identify: { request: { path: '/' }, id: 'id' } });
    const { fetch } = fakeFetch(fakeProvider(root, { key: 'k' }));
    await expect(finishConnect(root, { secret: { apiKey: 'k' }, fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
  });

  test("an operation on a named base is answered under that base with the entry's credential, and the same path on the base is the other operation's", async () => {
    const based = defineProvider({ id: 'based', name: 'Based', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
      auth: [{ kind: 'key', send: { header: 'x-key' } }], http: { baseUrl: 'https://api.based.test/apps/a1', bases: { api: 'https://api.based.test' } },
      operations: { 'messages.list': { base: 'api', path: '/items', result: { on: 'string' } }, 'items.list': { path: '/items', result: { here: 'string' } } } });
    const { fetch, calls } = fakeFetch(fakeProvider(based, { key: 'k' }));
    await expect(client(based, { token: 'k', fetch }).messages.list()).resolves.toEqual({ on: 'kit-1' });
    await expect(client(based, { token: 'k', fetch }).items.list()).resolves.toEqual({ here: 'kit-1' });
    await expect(client(based, { token: 'bad', fetch }).messages.list()).rejects.toMatchObject({ code: 'rejected' });
    expect(calls.map(call => call.url)).toEqual(['https://api.based.test/items', 'https://api.based.test/apps/a1/items', 'https://api.based.test/items']);
  });

  test.each([['at a path', 'media_links.original.download_url'], ['as the whole answer', true]] as const)(
    'a linked download is answered by a JSON 200 naming the second origin %s, whose bytes reach the caller from a request with no credential', async (_where, link) => {
      const linked = defineProvider({ id: 'linked', name: 'Linked', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
        http: { baseUrl: 'https://api.linked.test/v1' },
        operations: { 'files.download': { path: '/files/{id}', result: 'bytes', link, params: { id: { in: 'path', type: 'string', required: true } } } } });
      const { fetch, calls } = fakeFetch(fakeProvider(linked, { key: 'kit-key' }));
      await expect((await client(linked, { token: 'kit-key', fetch }).files.download({ id: 'f1' })).text()).resolves.toBe('kit-bytes');
      expect(calls.map(call => [call.url, call.headers.authorization])).toEqual([['https://api.linked.test/v1/files/f1', 'Bearer kit-key'],
        ['https://download.kit.test/v1/files/f1?kit-download=0', undefined]]);
    });

  test.each([['at a path it never issued', '/files/f2', {}, 404, 'not_found'], ['carrying a cookie', '/files/f1', { cookie: 's=1' }, 400, 'credential_sent'],
    ['carrying an authorization header', '/files/f1', { authorization: 'Bearer other' }, 400, 'credential_sent']] as const)(
    "the second origin answers a download's hop %s with an error, never the bytes", async (_what, path, headers, status, error) => {
      const linked = defineProvider({ id: 'linked', name: 'Linked', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
        http: { baseUrl: 'https://api.linked.test/v1' },
        operations: { 'files.download': { path: '/files/{id}', result: 'bytes', link: true, params: { id: { in: 'path', type: 'string', required: true } } } } });
      const { fetch } = fakeFetch(fakeProvider(linked, { key: 'kit-key' }));
      const issued = String(await (await fetch('https://api.linked.test/v1/files/f1', { headers: { 'x-api-key': 'kit-key' } })).json());
      const answer = await fetch(issued.replace('/files/f1', path), { headers });
      expect([issued, answer.status, await answer.json()]).toEqual(['https://download.kit.test/v1/files/f1?kit-download=0', status, { error }]);
    });

  test("a linked download's dotted `link` is answered as the nested objects it names, so a path that is wrong for that shape is `link_missing`", async () => {
    const linkedAt = (link: string) => defineProvider({ id: 'linked', name: 'Linked', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.linked.test/v1' },
      operations: { 'files.download': { path: '/files/{id}', result: 'bytes', link, params: { id: { in: 'path', type: 'string', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(linkedAt('data.media_links.original.download_url'), { key: 'kit-key' }));
    const first = await fetch('https://api.linked.test/v1/files/f1', { headers: { authorization: 'Bearer kit-key' } });
    await expect(first.json()).resolves.toEqual({ data: { media_links: { original: { download_url: 'https://download.kit.test/v1/files/f1?kit-download=0' } } } });
    for (const wrong of ['media_links.original.download_url', 'data.media_links.download_url', 'data.media_links.original']) {
      await expect(client(linkedAt(wrong), { token: 'kit-key', fetch }).files.download({ id: 'f1' })).rejects.toMatchObject({ code: 'invalid_response', detail: 'link_missing' });
    }
  });

  test("a download is answered by a 302 to a second origin, which answers `kit-bytes` (before an upload), its type and length, to a request with no credential; a segments value is read whole and decoded", async () => {
    const stored = defineProvider({ id: 'stored', name: 'Stored', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.stored.test/v1' },
      operations: { 'objects.download': { path: '/object/{bucket}/{path}', result: 'bytes', params: { bucket: { in: 'path', type: 'string', required: true },
        path: { in: 'path', type: 'string', required: true, segments: true } } } } });
    const seen: unknown[] = [];
    const { fetch, calls } = fakeFetch(fakeProvider(stored, { key: 'kit-key' }));
    const answer = await client(stored, { token: 'kit-key', fetch }).objects.download({ bucket: 'b', path: 'a b/c%/d.txt' });
    expect([answer.status, answer.headers.get('content-type'), answer.headers.get('content-length'), await answer.text()])
      .toEqual([200, 'application/octet-stream', '9', 'kit-bytes']);
    expect(calls.map(call => [call.url, call.headers.authorization])).toEqual([['https://api.stored.test/v1/object/b/a%20b/c%25/d.txt', 'Bearer kit-key'],
      ['https://download.kit.test/v1/object/b/a%20b/c%25/d.txt?kit-download=0', undefined]]);
    const sent = await fetch('https://download.kit.test/v1/object/b/x', { headers: { authorization: 'Bearer kit-key' } });
    expect([sent.status, await sent.json()]).toEqual([400, { error: 'credential_sent' }]);
    // A segments value's `/` goes as itself: one sent encoded matches no route.
    await expect(fetch('https://api.stored.test/v1/object/b/a%2Fb', { headers: { authorization: 'Bearer kit-key' } })).rejects.toThrow('no route');
    const own = fakeFetch(fakeProvider(stored, { key: 'kit-key', operations: { 'objects.download': call => { seen.push(call.path); return new Response('own'); } } }));
    await expect((await client(stored, { token: 'kit-key', fetch: own.fetch }).objects.download({ bucket: 'b', path: 'a b/c%/d.txt' })).text()).resolves.toBe('own');
    expect(seen).toEqual([{ bucket: 'b', path: 'a b/c%/d.txt' }]);
  });

  test('a multipart operation is answered only with every required part, a file part a File of any size, text parts strings, in declared order, else 400', async () => {
    const parted = defineProvider({ id: 'parted', name: 'Parted', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.parted.test' },
      operations: { 'files.create': { method: 'POST', path: '/files', multipart: true, result: { id: 'string' },
        params: { fileName: { in: 'form', type: 'string', required: true }, file: { in: 'form', type: 'bytes', required: true }, overwrite: { in: 'form', type: false, required: true },
          note: { in: 'form', type: 'string' } } } } });
    const seen: unknown[] = [];
    const { fetch } = fakeFetch(fakeProvider(parted, { key: 'kit-key' }));
    const api = client(parted, { token: 'kit-key', fetch });
    await expect(api.files.create({ fileName: 'n', file: new File(['kit-bytes'], 'f.txt'), overwrite: false, note: 'x' })).resolves.toEqual({ id: 'kit-1' });
    await expect(api.files.create({ fileName: 'n', file: new File([], 'f.txt'), overwrite: false })).resolves.toEqual({ id: 'kit-1' });
    await expect(api.files.create({ fileName: 'n', file: new Blob([]), overwrite: false })).resolves.toEqual({ id: 'kit-1' });
    const send = (parts: [string, string | Blob][]) => {
      const form = new FormData();
      for (const [name, value] of parts) form.append(name, value);
      return fetch('https://api.parted.test/files', { method: 'POST', body: form, headers: { authorization: 'Bearer kit-key' } });
    };
    const file = new File(['kit-bytes'], 'f.txt');
    expect((await send([['file', file], ['fileName', 'n'], ['overwrite', 'false']])).status).toBe(400);
    expect((await send([['fileName', 'n'], ['overwrite', 'false']])).status).toBe(400);
    expect((await send([['fileName', 'n'], ['file', 'kit-bytes'], ['overwrite', 'false']])).status).toBe(400);
    expect((await send([['fileName', 'n'], ['file', file], ['overwrite', 'false']])).status).toBe(200);
    // A fixed part changed, or a file part where a required text part should be: no operation fits.
    expect((await send([['fileName', 'n'], ['file', file], ['overwrite', 'true']])).status).toBe(400);
    expect((await send([['fileName', file], ['file', file], ['overwrite', 'false']])).status).toBe(400);
    const own = fakeFetch(fakeProvider(parted, { key: 'kit-key', operations: { 'files.create': call => { seen.push(call.body); return { id: 'own' }; } } }));
    await client(parted, { token: 'kit-key', fetch: own.fetch }).files.create({ fileName: 'n', file: new File(['kit-bytes'], 'f.txt'), overwrite: false });
    const [body] = seen as Record<string, unknown>[];
    expect([Object.keys(body ?? {}), body?.fileName, body?.file instanceof File, body?.overwrite]).toEqual([['fileName', 'file', 'overwrite'], 'n', true, 'false']);
  });

  test("a raw upload is answered with its body, of any size; the download of its object answers those bytes; an app's function gets its bytes", async () => {
    const rawly = defineProvider({ id: 'rawly', name: 'Rawly', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.rawly.test' },
      operations: { 'objects.create': { method: 'POST', kind: 'write', path: '/object/{path}', result: { Key: 'string' },
        params: { path: { in: 'path', type: 'string', required: true, segments: true }, file: { in: 'body', type: 'bytes', required: true } } },
      'objects.download': { path: '/object/authenticated/{path}', result: 'bytes', params: { path: { in: 'path', type: 'string', required: true, segments: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(rawly, { key: 'kit-key' }));
    const api = client(rawly, { token: 'kit-key', fetch });
    await expect(api.objects.create({ path: 'a/b.bin', file: new Blob([new Uint8Array([0, 255])], { type: 'application/pdf' }) })).resolves.toEqual({ Key: 'kit-1' });
    expect([...new Uint8Array(await (await api.objects.download({ path: 'a/b.bin' })).arrayBuffer())]).toEqual([0, 255]);
    await expect(api.objects.create({ path: 'a/empty', file: new Blob([]) })).resolves.toEqual({ Key: 'kit-1' });
    const empty = await api.objects.download({ path: 'a/empty' });
    expect([empty.headers.get('content-length'), (await empty.arrayBuffer()).byteLength]).toEqual(['0', 0]);
    await expect((await api.objects.download({ path: 'other' })).text()).resolves.toBe('kit-bytes');
    const seen: number[][] = [];
    const own = fakeFetch(fakeProvider(rawly, { key: 'kit-key', operations: { 'objects.create': call => { seen.push([...call.bytes]); return { Key: 'own' }; } } }));
    await client(rawly, { token: 'kit-key', fetch: own.fetch }).objects.create({ path: 'a', file: new Blob([new Uint8Array([0, 255])]) });
    expect(seen).toEqual([[0, 255]]);
  });

  const queried = defineProvider({ id: 'queried', name: 'Queried', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
    http: { baseUrl: 'https://api.queried.test' },
    operations: { 'objects.create': { method: 'POST', kind: 'write', path: '/upload/b/{bucket}/o', result: { name: 'string' },
      params: { bucket: { in: 'path', type: 'string', required: true }, uploadType: { in: 'query', type: 'media', required: true }, ifGenerationMatch: { in: 'query', type: '0', required: true },
        name: { in: 'query', type: 'string', required: true }, file: { in: 'body', type: 'bytes', required: true } } },
    'objects.download': { path: '/b/{bucket}/o/{object}', result: 'bytes',
      params: { bucket: { in: 'path', type: 'string', required: true }, object: { in: 'path', type: 'string', required: true }, alt: { in: 'query', type: 'media', required: true } } } } });

  test("an upload named by a query value is what a download naming that object by its path reads, a `/` in the name decoded on both sides; a fixed query value names nothing", async () => {
    const { fetch } = fakeFetch(fakeProvider(queried, { key: 'kit-key' }));
    const api = client(queried, { token: 'kit-key', fetch });
    await api.objects.create({ bucket: 'b1', uploadType: 'media', ifGenerationMatch: '0', name: 'reports/q3.bin', file: new Blob([new Uint8Array([0, 255])]) });
    expect([...new Uint8Array(await (await api.objects.download({ bucket: 'b1', object: 'reports/q3.bin', alt: 'media' })).arrayBuffer())]).toEqual([0, 255]);
    await expect((await api.objects.download({ bucket: 'b2', object: 'reports/q3.bin', alt: 'media' })).text()).resolves.toBe('kit-bytes');
  });

  const answered = defineProvider({ id: 'answered', name: 'Answered', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
    http: { baseUrl: 'https://api.answered.test' },
    operations: { 'files.create': { method: 'POST', kind: 'write', path: '/files', result: { id: 'string' },
      params: { uploadType: { in: 'query', type: 'media', required: true }, file: { in: 'body', type: 'bytes', required: true } } },
    'files.download': { path: '/files/{fileId}', result: 'bytes', params: { fileId: { in: 'path', type: 'string', required: true }, alt: { in: 'query', type: 'media', required: true } } } } });

  test('an upload its answer names is what a download of the id the fake answered reads', async () => {
    const { fetch } = fakeFetch(fakeProvider(answered, { key: 'kit-key' }));
    const api = client(answered, { token: 'kit-key', fetch });
    const { id } = await api.files.create({ uploadType: 'media', file: new Blob(['first']) });
    await expect((await api.files.download({ fileId: id, alt: 'media' })).text()).resolves.toBe('first');
  });

  test('a second upload that names no object replaces the first, and an object an upload named keeps its own bytes', async () => {
    const both = defineProvider({ ...answered, operations: { ...answered.operations, ...queried.operations } });
    const { fetch } = fakeFetch(fakeProvider(both, { key: 'kit-key' }));
    const api = client(both, { token: 'kit-key', fetch });
    await api.objects.create({ bucket: 'b1', uploadType: 'media', ifGenerationMatch: '0', name: 'named', file: new Blob(['named']) });
    await api.files.create({ uploadType: 'media', file: new Blob(['first']) });
    const { id } = await api.files.create({ uploadType: 'media', file: new Blob(['second']) });
    expect(await Promise.all([api.files.download({ fileId: id, alt: 'media' }), api.objects.download({ bucket: 'b1', object: 'named', alt: 'media' })]
      .map(async download => (await download).text()))).toEqual(['second', 'named']);
  });

  test("identify on a download's route, carrying none of the download's required query arguments, is answered identify's account; the download still answers its bytes", async () => {
    const shared = defineProvider({ id: 'shared', name: 'Shared', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.shared.test' }, identify: { request: { path: '/files' }, id: 'id' },
      operations: { 'files.download': { path: '/files', result: 'bytes', params: { id: { in: 'query', type: 'string', required: true } } } } });
    const { fetch, calls } = fakeFetch(fakeProvider(shared, { key: 'kit-key' }));
    await expect(finishConnect(shared, { secret: { apiKey: 'kit-key' }, fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
    await expect((await client(shared, { token: 'kit-key', fetch }).files.download({ id: 'f1' })).text()).resolves.toBe('kit-bytes');
    expect(calls.map(call => call.url)).toEqual(['https://api.shared.test/files', 'https://api.shared.test/files?id=f1', 'https://download.kit.test/files?kit-download=0']);
  });

  test('a fixed multipart text holding a newline is compared as it is sent, its line breaks CRLF: answered, and another text still 400', async () => {
    const fixed = defineProvider({ id: 'fixed', name: 'Fixed', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.fixed.test' },
      operations: { 'notes.create': { method: 'POST', kind: 'write', path: '/notes', multipart: true, result: { id: 'string' },
        params: { header: { in: 'form', type: 'line one\nline two', required: true }, body: { in: 'form', type: 'string', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(fixed, { key: 'kit-key' }));
    await expect(client(fixed, { token: 'kit-key', fetch }).notes.create({ header: 'line one\nline two', body: 'b' })).resolves.toEqual({ id: 'kit-1' });
    const form = new FormData();
    form.append('header', 'line one\r\nline three');
    form.append('body', 'b');
    expect((await fetch('https://api.fixed.test/notes', { method: 'POST', body: form, headers: { authorization: 'Bearer kit-key' } })).status).toBe(400);
  });

  test('an optional raw file left out is answered, and nothing is kept for its object: the download answers kit-bytes', async () => {
    const optional = defineProvider({ id: 'optional', name: 'Optional', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.optional.test' },
      operations: { 'objects.create': { method: 'POST', kind: 'write', path: '/object/{path}', result: { Key: 'string' },
        params: { path: { in: 'path', type: 'string', required: true }, file: { in: 'body', type: 'bytes' } } },
      'objects.download': { path: '/object/{path}', result: 'bytes', params: { path: { in: 'path', type: 'string', required: true } } } } });
    const { fetch, calls } = fakeFetch(fakeProvider(optional, { key: 'kit-key' }));
    const api = client(optional, { token: 'kit-key', fetch });
    await expect(api.objects.create({ path: 'a' })).resolves.toEqual({ Key: 'kit-1' });
    await expect((await api.objects.download({ path: 'a' })).text()).resolves.toBe('kit-bytes');
    expect([calls[0]?.bytes.length, calls[0]?.headers['content-type']]).toEqual([0, undefined]);
  });

  test("an optional raw file left out uploads nothing even under an app's own content-type: the bytes kept before stay; a zero-byte Blob is a zero-byte upload", async () => {
    const optional = defineProvider({ id: 'optional', name: 'Optional', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.optional.test' },
      operations: { 'objects.create': { method: 'POST', kind: 'write', path: '/object/{path}', result: { Key: 'string' },
        params: { path: { in: 'path', type: 'string', required: true }, file: { in: 'body', type: 'bytes' } } },
      'objects.download': { path: '/object/{path}', result: 'bytes', params: { path: { in: 'path', type: 'string', required: true } } } } });
    const { fetch, calls } = fakeFetch(fakeProvider(optional, { key: 'kit-key' }));
    const api = client(optional, { token: 'kit-key', fetch, headers: { 'content-type': 'application/octet-stream' } });
    const bytes = async (path: string) => [...new Uint8Array(await (await api.objects.download({ path })).arrayBuffer())];
    await api.objects.create({ path: 'a', file: new Blob([new Uint8Array([1, 2, 3])]) });
    await api.objects.create({ path: 'a' });
    expect([await bytes('a'), calls[1]?.headers['content-type'], calls[1]?.bytes.length]).toEqual([[1, 2, 3], 'application/octet-stream', 0]);
    await api.objects.create({ path: 'a', file: new Blob([]) });
    expect(await bytes('a')).toEqual([]);
  });

  test('`/items` and `/items/` are two paths, as the engine sends them', async () => {
    const slashed = defineProvider({ id: 'slashed', name: 'Slashed', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
      auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.slashed.test' },
      operations: { 'items.bare': { path: '/items' }, 'items.slashed': { path: '/items/' } } });
    const { fetch } = fakeFetch(fakeProvider(slashed, { key: 'k', operations: { 'items.bare': () => ({ bare: true }) } }));
    const api = client(slashed, { token: 'k', fetch });
    await expect(api.items.bare()).resolves.toEqual({ bare: true });
    await expect(api.items.slashed()).resolves.toEqual({});
  });

  test('a token URL that ends in `/` is answered as the engine sends it', async () => {
    const slashed = defineProvider({ id: 'slashed', name: 'Slashed', docs: 'https://slashed.test/docs',
      fields: [{ name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true }],
      auth: [{ kind: 'token', request: { url: 'https://api.slashed.test/oauth/token/', body: { grant_type: 'client_credentials' },
        basic: ['{clientId}', '{clientSecret}'] } }], http: { baseUrl: 'https://api.slashed.test' } });
    const { fetch } = fakeFetch(fakeProvider(slashed, { key: 'k', values: { clientId: 'c' } }));
    await expect(requestToken(slashed, { secret: { clientSecret: 'k' }, values: { clientId: 'c' }, fetch })).resolves.toMatchObject({ token: 'kit-token' });
  });

  test('an identify path that ends in `/` matches the request the engine sends for it, and only that', async () => {
    const slashed = defineProvider({ id: 'slashed', name: 'Slashed', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
      auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.slashed.test' }, identify: { request: { path: '/me/' }, id: 'id' } });
    const { fetch } = fakeFetch(fakeProvider(slashed, { key: 'k' }));
    await expect(finishConnect(slashed, { secret: { apiKey: 'k' }, fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
    await expect(fetch('https://api.slashed.test/me', { headers: { authorization: 'Bearer k' } })).rejects.toThrow('no route for GET');
  });

  test('an id template that reads several answer paths is filled at each of them; a list of paths at its first', async () => {
    const templated = defineProvider({ id: 'templated', name: 'Templated', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
      auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.templated.test' },
      identify: { request: { path: '/me' }, id: '{org.id}/{user.id}', name: ['user.display', 'user.login'] } });
    const { fetch } = fakeFetch(fakeProvider(templated, { key: 'k' }));
    await expect(finishConnect(templated, { secret: { apiKey: 'k' }, fetch }))
      .resolves.toMatchObject({ account: { id: 'kit-account/kit-account', name: 'kit-name' } });
  });

  test('a literal `.` between placeholders is kept', async () => {
    const { fetch } = fakeFetch(fakeProvider(nested, { key: 'k', operations: { 'files.get': call => call.path } }));
    await expect(client(nested, { token: 'k', fetch }).files.get({ name: 'report', ext: 'pdf' })).resolves.toEqual({ name: 'report', ext: 'pdf' });
  });

  test('a literal path segment that is not ASCII matches its percent-encoded request', async () => {
    const { fetch } = fakeFetch(fakeProvider(items, { key: 'k', operations: { 'menu.get': call => call.path } }));
    await expect(client(items, { token: 'k', fetch }).menu.get({ id: 'crème' })).resolves.toEqual({ id: 'crème' });
  });

  test("folk's list and search share a route: the search answers a call carrying its required filter", async () => {
    const person = (id: string) => ({ id, fullName: 'A', firstName: 'A', lastName: 'B', emails: [], companies: [] });
    const { fetch } = fakeFetch(fakeProvider(folk, { key: 'k', operations: {
      'people.list': () => ({ data: { items: [person('listed')] } }), 'people.search': () => ({ data: { items: [person('found')] } }) } }));
    const api = client(folk, { token: 'k', fetch });
    const ids = async (people: AsyncIterable<{ id: string }>) => { const seen = []; for await (const { id } of people) seen.push(id); return seen; };
    expect(await ids(api.people.list())).toEqual(['listed']);
    expect(await ids(api.people.search({ 'filter[emails][eq]': 'a@example.test' }))).toEqual(['found']);
  });

  test("a form operation's function receives its form body, and two on one route choose by a required form parameter", async () => {
    const formed = defineProvider({ id: 'formed', name: 'Formed', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.formed.test' },
      operations: { 'notes.create': { method: 'POST', path: '/notes', params: { text: { in: 'form', type: 'string', required: true },
        pinned: { in: 'form', type: 'boolean' } } },
      'notes.update': { method: 'POST', path: '/notes', params: { id: { in: 'form', type: 'integer', required: true } } } } });
    const calls: FakeCall[] = [];
    const { fetch } = fakeFetch(fakeProvider(formed, { key: 'k', operations: {
      'notes.create': call => { calls.push(call); return { by: 'create' }; }, 'notes.update': () => ({ by: 'update' }) } }));
    const api = client(formed, { token: 'k', fetch });
    await expect(api.notes.create({ text: 'a & b', pinned: true })).resolves.toEqual({ by: 'create' });
    await expect(api.notes.update({ id: 7 })).resolves.toEqual({ by: 'update' });
    expect(calls).toEqual([{ url: 'https://api.formed.test/notes', path: {}, query: {}, body: { text: 'a & b', pinned: 'true' },
      headers: { authorization: 'Bearer k', 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' }, bytes: new TextEncoder().encode('text=a+%26+b&pinned=true') }]);
  });

  test("lemlist's create and update share a route: the update answers a body carrying its required contactId", async () => {
    const { fetch } = fakeFetch(fakeProvider(lemlist, { key: 'k', operations: {
      'contacts.create': () => ({ data: { _id: 'created' } }), 'contacts.update': () => ({ data: { _id: 'updated' } }) } }));
    const api = client(lemlist, { token: 'k', fetch });
    await expect(api.contacts.create({ email: 'a@example.test' })).resolves.toEqual({ data: { _id: 'created' } });
    await expect(api.contacts.update({ contactId: 'c1' })).resolves.toEqual({ data: { _id: 'updated' } });
  });

  test("Missive's draft and send share a route: a call whose `drafts.send` is `true` is the send, any other the draft", async () => {
    const { fetch } = fakeFetch(fakeProvider(missive, { key: 'k', operations: {
      'drafts.create': () => ({ by: 'draft' }), 'messages.create': () => ({ by: 'send' }) } }));
    const api = client(missive, { token: 'k', fetch });
    await expect(api.drafts.create({ drafts: { subject: 'Hi' } })).resolves.toEqual({ by: 'draft' });
    await expect(api.messages.create({ drafts: { send: true, subject: 'Hi' } })).resolves.toEqual({ by: 'send' });
    const sent = (drafts: unknown) => fetch('https://public.missiveapp.com/v1/drafts', { method: 'POST', headers: { authorization: 'Bearer k', 'content-type': 'application/json' },
      body: JSON.stringify({ drafts }) }).then(answer);
    for (const drafts of [{ send: false }, { send: 'true' }, {}]) await expect(sent(drafts)).resolves.toEqual({ status: 200, body: { by: 'draft' } });
  });

  test('of two operations on one route, the one whose literals all hold answers, in every list element, the most literals first', async () => {
    const authored = defineProvider({ id: 'authored', name: 'Authored', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.authored.test' },
      operations: { 'threads.create': { method: 'POST', path: '/threads', params: { messages: { in: 'body', type: ['unknown'], required: true } } },
        'replies.create': { method: 'POST', path: '/threads', params: { messages: { in: 'body', required: true, type: [{ actor: 'agent', 'draft?': true }] } } } } });
    const { fetch } = fakeFetch(fakeProvider(authored, { key: 'k', operations: {
      'threads.create': () => ({ by: 'thread' }), 'replies.create': () => ({ by: 'reply' }) } }));
    const sent = (messages: unknown) => fetch('https://api.authored.test/threads', { method: 'POST', headers: { authorization: 'Bearer k', 'content-type': 'application/json' },
      body: JSON.stringify({ messages }) }).then(answer).then(({ body }) => (body as { by: string }).by);
    expect(await Promise.all([[{ actor: 'agent' }, { actor: 'agent', draft: true }], [{ actor: 'agent' }, { actor: 'user' }],
      [{ actor: 'agent', draft: false }], [{ actor: 'agent ' }], ['agent']].map(sent))).toEqual(['reply', 'thread', 'thread', 'thread', 'thread']);
  });

  test("hostile: a request that breaks every candidate's literals, or lacks a required parameter, is 400 invalid_request: Timely's time entry without its join mode", async () => {
    const { fetch } = fakeFetch(fakeProvider(timely, { key: 'k', values: { accountId: '1' } }));
    const sent = (event: unknown) => fetch('https://api.timelyapp.com/1.1/1/hours', { method: 'POST', headers: { authorization: 'Bearer k', 'content-type': 'application/json' },
      body: JSON.stringify({ event }) }).then(response => response.status);
    const event = { project_id: 1, day: '2026-11-29', hours: 1 };
    expect(await Promise.all([{ ...event, project_join_mode: 'log_once' }, event, { ...event, project_join_mode: 'join' }].map(sent))).toEqual([200, 400, 400]);
    expect(await fetch('https://api.timelyapp.com/1.1/1/hours', { method: 'POST', headers: { authorization: 'Bearer k' } }).then(answer))
      .toEqual({ status: 400, body: { error: 'invalid_request' } });
  });

  test("a null is no literal's value: Help Scout's thread with `draft: null` is the create's, not the draft's", async () => {
    const { fetch } = fakeFetch(fakeProvider(helpscout, { key: 'k', operations: {
      'conversations.create': () => ({ by: 'create' }), 'drafts.create': () => ({ by: 'draft' }) } }));
    const sent = (draft: unknown) => fetch('https://api.helpscout.net/v2/conversations', { method: 'POST', headers: { authorization: 'Bearer k', 'content-type': 'application/json' },
      body: JSON.stringify({ subject: 'Hi', type: 'email', mailboxId: 1, status: 'active', customer: { id: 1 },
        threads: [{ type: 'reply', text: 'Hi', customer: { id: 1 }, draft }] }) }).then(answer);
    await expect(sent(null)).resolves.toEqual({ status: 200, body: { by: 'create' } });
    await expect(sent(true)).resolves.toEqual({ status: 200, body: { by: 'draft' } });
    // A null for the required list of threads gives neither operation its threads: refused, as the provider refuses it.
    await expect(fetch('https://api.helpscout.net/v2/conversations', { method: 'POST', headers: { authorization: 'Bearer k', 'content-type': 'application/json' },
      body: JSON.stringify({ subject: 'Hi', type: 'email', mailboxId: 1, status: 'active', customer: { id: 1 }, threads: null }) }).then(answer))
      .resolves.toEqual({ status: 400, body: { error: 'invalid_request' } });
  });

  test('hostile: a null for a required string, or for a required list of strings, is no parameter carried: 400 invalid_request', async () => {
    const named = defineProvider({ id: 'named', name: 'Named', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.named.test' }, operations: {
      'notes.create': { method: 'POST', path: '/notes', params: { name: { in: 'body', type: 'string', required: true },
        ids: { in: 'body', type: ['string'], required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(named, { key: 'k', operations: { 'notes.create': () => ({}) } }));
    const sent = (body: unknown) => fetch('https://api.named.test/notes', { method: 'POST', headers: { authorization: 'Bearer k', 'content-type': 'application/json' },
      body: JSON.stringify(body) }).then(response => response.status);
    expect(await Promise.all([{ name: 'a', ids: ['b'] }, { name: null, ids: ['b'] }, { name: 'a', ids: null }].map(sent))).toEqual([200, 400, 400]);
  });

  test("hostile: on identify's route and query, an operation's request that breaks a body literal is 400 invalid_request; identify's own is answered, whatever its headers", async () => {
    const shared = defineProvider({ id: 'shared', name: 'Shared', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.shared.test' },
      identify: { request: { method: 'POST', path: '/me' }, id: 'id' }, operations: {
        'me.search': { method: 'POST', path: '/me', params: { mode: { in: 'body', type: 'search', required: true } } },
        'me.fast': { method: 'POST', path: '/me', params: { 'x-mode': { in: 'header', type: 'fast', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(shared, { key: 'k' }));
    const sent = (init: { body?: unknown; mode?: string }) => fetch('https://api.shared.test/me', { method: 'POST',
      headers: { authorization: 'Bearer k', ...(init.mode === undefined ? {} : { 'x-mode': init.mode }),
        ...(init.body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }) }).then(response => response.status);
    // A bodiless request with a header no operation holds is identify's own request, so it is answered.
    expect(await Promise.all([{}, { body: { mode: 'search' } }, { mode: 'fast' }, { body: { mode: 'other' } }, { mode: 'slow' }].map(sent)))
      .toEqual([200, 200, 200, 400, 200]);
  });

  test("an entry header named as an operation's fixed header on identify's route: identify's own request is answered, and so is the operation's", async () => {
    const headed = defineProvider({ id: 'headed', name: 'Headed', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.headed.test', headers: { 'x-mode': 'entry' } },
      identify: { request: { method: 'POST', path: '/me' }, id: 'id' }, operations: {
        'me.fast': { method: 'POST', path: '/me', params: { 'x-mode': { in: 'header', type: 'op', required: true } } } } });
    const { fetch, calls } = fakeFetch(fakeProvider(headed, { key: 'k', operations: { 'me.fast': () => ({ by: 'op' }) } }));
    await expect(finishConnect(headed, { secret: { apiKey: 'k' }, fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
    await expect(client(headed, { token: 'k', fetch }).me.fast({ 'x-mode': 'op' })).resolves.toMatchObject({ by: 'op' });
    expect(calls.map(call => call.headers['x-mode'])).toEqual(['entry', 'op']);
  });

  test("hostile: on identify's route and query, an operation's request that breaks a form literal is 400 invalid_request; identify's own is answered", async () => {
    const shared = defineProvider({ id: 'shared', name: 'Shared', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.shared.test' },
      identify: { request: { method: 'POST', path: '/me' }, id: 'id' }, operations: {
        'me.search': { method: 'POST', path: '/me', params: { mode: { in: 'form', type: 'search', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(shared, { key: 'k' }));
    const sent = (form?: string) => fetch('https://api.shared.test/me', { method: 'POST', headers: { authorization: 'Bearer k',
      ...(form === undefined ? {} : { 'content-type': 'application/x-www-form-urlencoded' }) }, ...(form === undefined ? {} : { body: form }) })
      .then(response => response.status);
    expect(await Promise.all([undefined, 'mode=search', 'mode=other'].map(sent))).toEqual([200, 200, 400]);
  });

  test("hostile: on identify's route and query, an operation's body without a required parameter is 400 invalid_request; identify's own is answered", async () => {
    const shared = defineProvider({ id: 'shared', name: 'Shared', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.shared.test' },
      identify: { request: { method: 'POST', path: '/me' }, id: 'id' }, operations: {
        'me.add': { method: 'POST', path: '/me', params: { name: { in: 'body', type: 'string', required: true }, tag: { in: 'body', type: 'string' } } } } });
    const { fetch } = fakeFetch(fakeProvider(shared, { key: 'k' }));
    const sent = (body?: unknown) => fetch('https://api.shared.test/me', { method: 'POST', headers: { authorization: 'Bearer k', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) }).then(response => response.status);
    expect(await Promise.all([undefined, { name: 'a', tag: 'x' }, { tag: 'x' }].map(sent))).toEqual([200, 200, 400]);
  });

  test("hostile: on identify's route and query, a body identify does not send is an operation's: a form or JSON body with only an undeclared field, its required one missing, is 400 invalid_request", async () => {
    const shared = (json?: true) => defineProvider({ id: 'shared', name: 'Shared', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.shared.test' },
      identify: { request: { method: 'POST', path: '/me', ...(json ? { json } : {}) }, id: 'id' }, operations: {
        'me.add': { method: 'POST', path: '/me', params: { name: { in: 'form', type: 'string', required: true } } } } });
    const sent = (entry: Entry, body: string | undefined, type?: string) => fakeFetch(fakeProvider(entry, { key: 'k' })).fetch('https://api.shared.test/me', {
      method: 'POST', headers: { authorization: 'Bearer k', ...(type === undefined ? {} : { 'content-type': type }) }, ...(body === undefined ? {} : { body }) })
      .then(response => response.status);
    const form = 'application/x-www-form-urlencoded';
    expect(await Promise.all([sent(shared(), undefined), sent(shared(), 'name=a', form), sent(shared(), 'other=a', form),
      sent(shared(), '{"other":"a"}', 'application/json'), sent(shared(true), '{}', 'application/json'),
      sent(shared(true), '{"other":"a"}', 'application/json')])).toEqual([200, 200, 400, 400, 200, 400]);
  });

  test('hostile: a required body or form parameter sent in the other encoding is not carried: 400 invalid_request', async () => {
    const encoded = defineProvider({ id: 'encoded', name: 'Encoded', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.encoded.test' }, operations: {
      'notes.create': { method: 'POST', path: '/notes', params: { name: { in: 'body', type: 'string', required: true } } },
      'tags.create': { method: 'POST', path: '/tags', params: { name: { in: 'form', type: 'string', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(encoded, { key: 'k' }));
    const sent = (path: string, body: string, type: string) => fetch(`https://api.encoded.test${path}`, { method: 'POST',
      headers: { authorization: 'Bearer k', 'content-type': type }, body }).then(response => response.status);
    const [json, form] = ['application/json', 'application/x-www-form-urlencoded'];
    expect(await Promise.all([sent('/notes', '{"name":"a"}', json), sent('/notes', 'name=a', form),
      sent('/tags', 'name=a', form), sent('/tags', '{"name":"a"}', json)])).toEqual([200, 400, 200, 400]);
  });

  test("hostile: a GraphQL operation's variables are held to its required parameters and literals (400 invalid_request); identify's own request is answered", async () => {
    const graph = defineProvider({ id: 'graph', name: 'Graph', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.graph.test/graphql' },
      identify: { request: { graphql: 'query Me { me { id } }' }, id: 'me.id' }, operations: {
        'issues.create': { graphql: 'mutation Add', params: { title: { in: 'variables', type: 'string', required: true }, mode: { in: 'variables', type: 'fast' } } },
        'me.get': { graphql: 'query Me { me { id } }', params: { scope: { in: 'variables', type: 'string', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(graph, { key: 'k' }));
    const sent = (query: string, variables: unknown) => fetch('https://api.graph.test/graphql', { method: 'POST',
      headers: { authorization: 'Bearer k', 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }) }).then(response => response.status);
    expect(await Promise.all([sent('mutation Add', { title: 'a' }), sent('mutation Add', { title: 'a', mode: 'fast' }), sent('mutation Add', {}),
      sent('mutation Add', { title: 'a', mode: 'slow' }), sent('query Me { me { id } }', {}), sent('query Me { me { id } }', { other: 'a' }),
      sent('query Me { me { id } }', { scope: 'a' })])).toEqual([200, 200, 400, 400, 200, 400, 200]);
  });

  // The fake reads a body by what it is, never by the label the engine sends it under: an entry's own `content-type`
  // is a template a value fills, and an app's client may set another.
  test.each([['no body', {}], ['`json`', { json: true as const }]])(
    "an entry whose `content-type` is a template is answered for the engine's requests: identify with %s on a route it shares, and an operation's JSON body", async (_, extra) => {
      const typed = defineProvider({ id: 'typed', name: 'Typed', fields: [{ name: 'encoding', title: 'Encoding' }, { name: 'apiKey', title: 'API key', secret: true }],
        auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.typed.test', headers: { 'content-type': 'application/{encoding}' } },
        identify: { request: { method: 'POST', path: '/me', ...extra }, id: 'id' }, operations: {
          'me.add': { method: 'POST', kind: 'write', path: '/me', params: { name: { in: 'body', type: 'string', required: true } } } } });
      const values = { encoding: 'kit-encoding' };
      const { fetch, calls } = fakeFetch(fakeProvider(typed, { key: 'k', values, operations: { 'me.add': call => ({ added: call.body }) } }));
      await expect(finishConnect(typed, { secret: { apiKey: 'k' }, values, fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
      await expect(client(typed, { token: 'k', values, fetch }).me.add({ name: 'a' })).resolves.toMatchObject({ added: { name: 'a' } });
      expect(calls.map(call => call.headers['content-type'])).toEqual(['application/kit-encoding', 'application/kit-encoding']);
    });

  test("an entry whose `content-type` is a template is answered for the engine's GraphQL requests: identify, and an operation's variables", async () => {
    const query = 'query Me { me { id } }';
    const typed = defineProvider({ id: 'typed', name: 'Typed', fields: [{ name: 'encoding', title: 'Encoding' }, { name: 'apiKey', title: 'API key', secret: true }],
      auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.typed.test/graphql', headers: { 'content-type': 'application/{encoding}' } },
      identify: { request: { graphql: query }, id: 'me.id' }, operations: {
        'me.get': { graphql: query, params: { scope: { in: 'variables', type: 'string', required: true } } } } });
    const values = { encoding: 'kit-encoding' };
    const { fetch } = fakeFetch(fakeProvider(typed, { key: 'k', values, operations: { 'me.get': call => ({ asked: call.body }) } }));
    await expect(finishConnect(typed, { secret: { apiKey: 'k' }, values, fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
    await expect(client(typed, { token: 'k', values, fetch }).me.get({ scope: 'a' })).resolves.toMatchObject({ asked: { variables: { scope: 'a' } } });
  });

  // A templated `content-type` is a label the engine (a form's own type) or the app may set: never compared. Every other
  // templated header still is.
  const tenanted = defineProvider({ id: 'tenanted', name: 'Tenanted', fields: [{ name: 'encoding', title: 'Encoding' }, { name: 'tenant', title: 'Tenant' },
    { name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.tenanted.test', bases: { graph: 'https://api.tenanted.test/graphql' }, headers: { 'content-type': 'application/{encoding}', 'x-tenant': '{tenant}' } },
  operations: {
    'tags.create': { method: 'POST', kind: 'write', path: '/tags', params: { name: { in: 'form', type: 'string', required: true } } },
    'notes.create': { method: 'POST', kind: 'write', path: '/notes', params: { name: { in: 'body', type: 'string', required: true } } },
    'me.get': { graphql: 'query Me { me { id } }', base: 'graph', params: { scope: { in: 'variables', type: 'string', required: true } } } } });
  const tenantedValues = { encoding: 'kit-encoding', tenant: 'kit-tenant' };

  type Tenanted = ReturnType<typeof client<typeof tenanted>>;
  const ownType = { 'content-type': 'application/vnd.api+json' };
  test.each([
    ['a form body', {}, (c: Tenanted) => c.tags.create({ name: 'a' }), { body: { name: 'a' } }],
    ["a client's own type on a JSON body", ownType, (c: Tenanted) => c.notes.create({ name: 'a' }), { body: { name: 'a' } }],
    ["a client's own type on a GraphQL query", ownType, (c: Tenanted) => c.me.get({ scope: 'a' }), { body: { variables: { scope: 'a' } } }],
  ])('an entry whose `content-type` is a template is answered for %s', async (_, headers, call, answer) => {
    const echo = (sent: FakeCall) => ({ body: sent.body });
    const { fetch } = fakeFetch(fakeProvider(tenanted, { key: 'k', values: tenantedValues, operations: { 'tags.create': echo, 'notes.create': echo, 'me.get': echo } }));
    await expect(call(client(tenanted, { token: 'k', values: tenantedValues, headers, fetch }))).resolves.toMatchObject(answer);
  });

  test('hostile: on an entry whose `content-type` is a template, another templated header with the wrong value is 401 on every route', async () => {
    const { fetch, calls } = fakeFetch(fakeProvider(tenanted, { key: 'k', values: tenantedValues }));
    const wrong = client(tenanted, { token: 'k', values: { ...tenantedValues, tenant: 'other' }, fetch });
    await expect(wrong.tags.create({ name: 'a' })).rejects.toMatchObject({ code: 'rejected' });
    await expect(wrong.notes.create({ name: 'a' })).rejects.toMatchObject({ code: 'rejected' });
    await expect(wrong.me.get({ scope: 'a' })).rejects.toMatchObject({ code: 'rejected' });
    expect(calls.map(call => call.headers['x-tenant'])).toEqual(['other', 'other', 'other']);
  });

  test("a client that sends its JSON under another `content-type` is answered: an operation's body, on an entry that declares none", async () => {
    const plain = defineProvider({ id: 'plain', name: 'Plain', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.plain.test' }, operations: {
      'notes.create': { method: 'POST', kind: 'write', path: '/notes', params: { name: { in: 'body', type: 'string', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(plain, { key: 'k', operations: { 'notes.create': call => ({ created: call.body }) } }));
    await expect(client(plain, { token: 'k', headers: { 'content-type': 'application/vnd.api+json' }, fetch }).notes.create({ name: 'a' }))
      .resolves.toEqual({ created: { name: 'a' } });
  });

  test("hostile: a GraphQL operation sharing identify's query at another base than identify's is held to its variables: 400 invalid_request; identify's own at its base is answered", async () => {
    const query = 'query Me { me { id } }';
    const graph = defineProvider({ id: 'graph', name: 'Graph', auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.graph.test/graphql', bases: { account: 'https://api.graph.test/account' } },
      identify: { request: { graphql: query, base: 'account' }, id: 'me.id' }, operations: {
        'me.get': { graphql: query, params: { scope: { in: 'variables', type: 'string', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(graph, { key: 'k' }));
    const sent = (path: string, variables: unknown) => fetch(`https://api.graph.test${path}`, { method: 'POST',
      headers: { authorization: 'Bearer k', 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }) }).then(response => response.status);
    expect(await Promise.all([sent('/account', {}), sent('/graphql', {}), sent('/graphql', { scope: 'a' })])).toEqual([200, 400, 200]);
  });

  test("hostile: on identify's route and query, a request that carries bytes identify does not send is an operation's: one that does not parse is 400 invalid_request, whatever its type names", async () => {
    const shared = (json?: true) => defineProvider({ id: 'shared', name: 'Shared', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.shared.test' },
      identify: { request: { method: 'POST', path: '/me', ...(json ? { json } : {}) }, id: 'id' }, operations: {
        'me.add': { method: 'POST', path: '/me', params: { name: { in: 'body', type: 'string', required: true } } } } });
    const sent = (entry: Entry, body: string | undefined, type?: string) => fakeFetch(fakeProvider(entry, { key: 'k' })).fetch('https://api.shared.test/me', {
      method: 'POST', headers: { authorization: 'Bearer k', ...(type === undefined ? {} : { 'content-type': type }) }, ...(body === undefined ? {} : { body }) })
      .then(response => response.status);
    const json = 'application/json';
    expect(await Promise.all([sent(shared(), undefined), sent(shared(), '{"name":', json), sent(shared(), undefined, json),
      sent(shared(true), '{}', json), sent(shared(true), '{', json), sent(shared(), '{"name":"a"}', json)])).toEqual([200, 400, 200, 200, 400, 200]);
    // Decided on the bytes: a byte order mark, which a UTF-8 text read drops, is a byte identify does not send.
    expect(await Promise.all([sent(shared(true), '\uFEFF{}', json), sent(shared(), '\uFEFF')])).toEqual([400, 400]);
  });

  test("a multipart operation's object part is read as its JSON text, as the engine sends it: its required keys and literals held, else 400", async () => {
    const tagged = defineProvider({ id: 'tagged', name: 'Tagged', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.tagged.test' },
      operations: { 'notes.create': { method: 'POST', kind: 'write', path: '/notes', multipart: true, result: { id: 'string' },
        params: { meta: { in: 'form', type: { kind: 'note', id: 'string' }, required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(tagged, { key: 'k' }));
    await expect(client(tagged, { token: 'k', fetch }).notes.create({ meta: { kind: 'note', id: 'a' } })).resolves.toEqual({ id: 'kit-1' });
    const send = (meta: string) => {
      const form = new FormData();
      form.append('meta', meta);
      return fetch('https://api.tagged.test/notes', { method: 'POST', body: form, headers: { authorization: 'Bearer k' } }).then(response => response.status);
    };
    expect(await Promise.all([send('{"kind":"note","id":"a"}'), send('{"kind":"task","id":"a"}'), send('{"kind":"note"}'), send('{')])).toEqual([200, 400, 400, 400]);
  });

  test("a body parameter is carried in a body that parses as JSON and a form parameter in a form, whatever the type's label: an entry's or an app's own type is answered", async () => {
    const encoded = (type?: string) => defineProvider({ id: 'encoded', name: 'Encoded', auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.encoded.test', ...(type === undefined ? {} : { headers: { 'content-type': type } }) }, operations: {
        'notes.create': { method: 'POST', path: '/notes', params: { name: { in: 'body', type: 'string', required: true } } },
        'tags.create': { method: 'POST', path: '/tags', params: { name: { in: 'form', type: 'string', required: true } } } } });
    const sent = (entry: Entry, path: string, body: string, type: string) => fakeFetch(fakeProvider(entry, { key: 'k' })).fetch(`https://api.encoded.test${path}`, {
      method: 'POST', headers: { authorization: 'Bearer k', 'content-type': type }, body }).then(response => response.status);
    const [note, tag, api] = ['{"name":"a"}', 'name=a', encoded('application/vnd.api+json')];
    expect(await Promise.all([sent(encoded(), '/notes', note, 'text/plain'), sent(encoded(), '/notes', note, 'Application/JSON; charset=utf-8'),
      sent(encoded(), '/notes', note, 'application/vnd.api+json'), sent(api, '/notes', note, 'application/vnd.api+json'), sent(api, '/notes', note, 'application/json'),
      sent(encoded(), '/tags', tag, 'application/x-www-form-urlencoded-other'), sent(encoded(), '/tags', tag, 'application/x-www-form-urlencoded;charset=UTF-8'),
      sent(encoded(), '/tags', tag, 'APPLICATION/X-WWW-FORM-URLENCODED')])).toEqual([200, 200, 200, 200, 200, 200, 200, 200]);
  });

  test('a null for a parameter the entry declares nullable is carried, with no literal counted', async () => {
    const nullable = defineProvider({ id: 'nullable', name: 'Nullable', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.nullable.test' }, operations: {
      'notes.create': { method: 'POST', path: '/notes', params: { kind: { in: 'body', type: 'string', required: true } } },
      'drafts.create': { method: 'POST', path: '/notes', params: { kind: { in: 'body', type: 'draft', required: true },
        labels: { in: 'body', type: [{ by: 'agent' }], required: true, nullable: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(nullable, { key: 'k', operations: { 'notes.create': () => ({ by: 'note' }), 'drafts.create': () => ({ by: 'draft' }) } }));
    await expect(client(nullable, { token: 'k', fetch }).drafts.create({ kind: 'draft', labels: null })).resolves.toEqual({ by: 'draft' });
  });

  test('a null for an optional list holds none of its literals, and breaks nothing', async () => {
    const labelled = defineProvider({ id: 'labelled', name: 'Labelled', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.labelled.test' }, operations: {
      'notes.create': { method: 'POST', path: '/notes', params: { kind: { in: 'body', type: 'string', required: true } } },
      'drafts.create': { method: 'POST', path: '/notes', params: { kind: { in: 'body', type: 'draft', required: true },
        labels: { in: 'body', type: [{ by: 'agent' }] } } } } });
    const { fetch } = fakeFetch(fakeProvider(labelled, { key: 'k', operations: { 'notes.create': () => ({ by: 'note' }), 'drafts.create': () => ({ by: 'draft' }) } }));
    await expect(fetch('https://api.labelled.test/notes', { method: 'POST', headers: { authorization: 'Bearer k', 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'draft', labels: null }) }).then(answer)).resolves.toEqual({ status: 200, body: { by: 'draft' } });
  });

  test('a path literal chooses its operation on a shared route, as its text', async () => {
    const pathed = defineProvider({ id: 'pathed', name: 'Pathed', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.pathed.test' }, operations: {
      'x.get': { path: '/x/{mode}', params: { mode: { in: 'path', type: 'string', required: true } } },
      'x.on': { path: '/x/{mode}', params: { mode: { in: 'path', type: true, required: true } } },
      'x.archived': { path: '/x/{mode}', params: { mode: { in: 'path', type: 'archived', required: true } } } } });
    const { fetch } = fakeFetch(fakeProvider(pathed, { key: 'k', operations: { 'x.get': () => ({ by: 'get' }), 'x.on': () => ({ by: 'on' }),
      'x.archived': () => ({ by: 'archived' }) } }));
    const api = client(pathed, { token: 'k', fetch });
    await expect(api.x.on({ mode: true })).resolves.toEqual({ by: 'on' });
    await expect(api.x.archived({ mode: 'archived' })).resolves.toEqual({ by: 'archived' });
    await expect(api.x.get({ mode: 'open' })).resolves.toEqual({ by: 'get' });
  });

  test('a literal that arrives as text holds as its text: a boolean in a query, a header or a form, and a string in a query', async () => {
    const shared = defineProvider({ id: 'shared', name: 'Shared', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.shared.test' }, operations: {
      'items.list': { path: '/items' }, 'items.inbox': { path: '/items', params: { inbox: { in: 'query', type: true, required: true } } },
      'items.mine': { path: '/items', params: { 'x-mine': { in: 'header', type: true, required: true } } },
      'items.old': { path: '/items', params: { version: { in: 'query', type: 'v2', required: true } } },
      'notes.create': { method: 'POST', path: '/notes', params: { text: { in: 'form', type: 'string', required: true } } },
      'notes.pin': { method: 'POST', path: '/notes', params: { text: { in: 'form', type: 'string', required: true }, pinned: { in: 'form', type: true, required: true } } } } });
    const by = (name: string) => () => ({ by: name });
    const { fetch } = fakeFetch(fakeProvider(shared, { key: 'k', operations: { 'items.list': by('list'), 'items.inbox': by('inbox'),
      'items.mine': by('mine'), 'items.old': by('old'), 'notes.create': by('create'), 'notes.pin': by('pin') } }));
    const api = client(shared, { token: 'k', fetch });
    await expect(api.items.inbox({ inbox: true })).resolves.toEqual({ by: 'inbox' });
    await expect(api.items.mine({ 'x-mine': true })).resolves.toEqual({ by: 'mine' });
    await expect(api.items.old({ version: 'v2' })).resolves.toEqual({ by: 'old' });
    await expect(api.notes.pin({ text: 'a', pinned: true })).resolves.toEqual({ by: 'pin' });
    await expect(api.notes.create({ text: 'a' })).resolves.toEqual({ by: 'create' });
    const sent = (query: string) => fetch(`https://api.shared.test/items${query}`, { headers: { authorization: 'Bearer k' } }).then(answer);
    for (const query of ['?inbox=false', '?inbox=1', '?version=v1']) await expect(sent(query)).resolves.toEqual({ status: 200, body: { by: 'list' } });
  });

  test('a function receives the headers; of two operations on one route, the one whose required header the call carries answers', async () => {
    const versioned = defineProvider({ id: 'versioned', name: 'Versioned', auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.versioned.test', headers: { 'x-version': '1' } }, operations: {
        'items.list': { path: '/items', params: { 'x-version': { in: 'header', type: 'string' } } },
        'items.mine': { path: '/items', params: { from: { in: 'header', type: 'string', required: true } } } } });
    const calls: FakeCall[] = [];
    const by = (name: string) => (call: FakeCall) => { calls.push(call); return { by: name }; };
    const { fetch } = fakeFetch(fakeProvider(versioned, { key: 'k', operations: { 'items.list': by('list'), 'items.mine': by('mine') } }));
    const api = client(versioned, { token: 'k', fetch });
    await expect(api.items.list({ 'x-version': '2' })).resolves.toEqual({ by: 'list' });
    await expect(api.items.mine({ from: 'ana@versioned.test' })).resolves.toEqual({ by: 'mine' });
    expect(calls.map(call => [call.headers['x-version'], call.headers.from, call.headers.authorization])).toEqual([
      ['2', undefined, 'Bearer k'], ['1', 'ana@versioned.test', 'Bearer k']]);
  });

  /** Basic client authentication, a JSON token body and no PKCE: the three shapes that differ from the defaults. */
  const basicJson = defineProvider({ id: 'basicjson', name: 'Basic JSON', http: { baseUrl: 'https://api.basicjson.test' },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://basicjson.test/authorize', tokenUrl: 'https://basicjson.test/token',
      refreshUrl: 'https://basicjson.test/refresh', clientAuth: 'basic', json: true, pkce: false, scopeSeparator: ',' }],
    scopes: { default: ['read', 'write'], requireGranted: true }, revoke: { url: 'https://basicjson.test/revoke', token: ['refresh'] },
    identify: { request: { path: '/me' }, id: 'id', name: 'tokenAnswer.workspace.name' } });
  const kitClient = { clientId: 'kit-client', clientSecret: 'kit-secret' };
  const redirectUri = 'https://app.test/callback';
  /** The consent the fake must see before it grants a code: its authorize URL visited for the client; the verifier. */
  const consent = async (entry: Entry, fetch: typeof globalThis.fetch, clientId = 'kit-client') => {
    const { verifier, challenge } = await pkcePair();
    await fetch(authorizeUrl(entry, { clientId, redirectUri, state: 's', scopes: entry.scopes?.default ?? [], codeChallenge: challenge, values: kitValues(entry) }).href,
      { redirect: 'manual' });
    return verifier;
  };

  test('an OAuth 2 entry with Basic client authentication, a JSON body and no PKCE connects on its fake', async () => {
    const { fetch, calls } = fakeFetch(fakeProvider(basicJson, { key: 'k' }));
    const start = await startConnect(basicJson, { clientId: 'kit-client', redirectUri, state: 's' });
    await consent(basicJson, fetch);
    await expect(finishConnect(basicJson, { client: kitClient, code: 'kit-code', redirectUri, fetch, onRevokeFailed: () => undefined }))
      .resolves.toMatchObject({ secret: { accessToken: 'k', refreshToken: 'kit-refresh' }, account: { id: 'kit-account', name: 'kit-workspace.name' } });
    expect(start.codeVerifier).toBeUndefined();
    expect(calls[1]).toMatchObject({ url: 'https://basicjson.test/token', body: JSON.stringify({ code: 'kit-code', redirect_uri: redirectUri, grant_type: 'authorization_code' }) });
    await consent(basicJson, fetch);
    await expect(exchangeCode(basicJson, kitClient, { code: 'kit-code-2', redirectUri, fetch })).resolves.toMatchObject({ extras: { scope: 'read,write' } });
    await expect(exchangeCode(basicJson, kitClient, { code: 'other', redirectUri, fetch })).rejects.toEqual(new ProviderHttpError('rejected', 400, 'invalid_grant'));
    await expect(refreshGrant(basicJson, kitClient, 'kit-refresh', { fetch })).resolves.toMatchObject({ accessToken: 'k' });
    await expect(refreshGrant(basicJson, kitClient, 'old', { fetch })).rejects.toBeInstanceOf(GrantRevoked);
    await expect(revokeGrant(basicJson, { refreshToken: 'kit-refresh', client: kitClient, fetch })).resolves.toBeUndefined();
  });

  test("a client-signed revoke is answered only with the content type and the entry's headers the engine sends (GitHub's)", async () => {
    const { fetch } = fakeFetch(fakeProvider(github, { key: 'k' }));
    const kitClient = { clientId: 'kit-client', clientSecret: 'kit-secret' };
    await expect(revokeGrant(github, { accessToken: 'k', client: kitClient, fetch })).resolves.toBeUndefined();
    /** The engine's request with one header set to `value`, or left out without one. */
    const sent = (name: string, value?: string) => {
      const headers = new Headers({ authorization: `Basic ${btoa('kit-client:kit-secret')}`, 'content-type': 'application/json', ...github.http.headers });
      if (value === undefined) headers.delete(name);
      else headers.set(name, value);
      return fetch('https://api.github.com/applications/kit-client/token', { method: 'DELETE', headers, body: JSON.stringify({ access_token: 'k' }) });
    };
    expect((await sent('content-type', 'application/json')).status).toBe(204);
    for (const [name, value] of [['content-type', 'text/plain'], ['x-github-api-version'], ['user-agent', 'other']] as const) {
      expect(await answer(await sent(name, value))).toEqual({ status: 401, body: { error: 'invalid_client' } });
    }
  });

  test('a wrong client is refused 401 invalid_client, at the token, refresh and revoke URLs alike', async () => {
    const { fetch } = fakeFetch(fakeProvider(basicJson, { key: 'k' }));
    const wrong = { clientId: 'kit-client', clientSecret: 'other' };
    const refused = { code: 'request_failed', status: 401, detail: 'invalid_client' };
    // The exchange's refusal is `rejected`: no grant existed.
    await expect(exchangeCode(basicJson, wrong, { code: 'kit-code', redirectUri, fetch })).rejects.toMatchObject({ ...refused, code: 'rejected' });
    await expect(refreshGrant(basicJson, wrong, 'kit-refresh', { fetch })).rejects.toMatchObject(refused);
    await expect(revokeGrant(basicJson, { refreshToken: 'kit-refresh', client: wrong, fetch })).rejects.toMatchObject(refused);
    // The client in the body, where the entry declares Basic, is no client either.
    const body = JSON.stringify({ grant_type: 'authorization_code', code: 'kit-code', redirect_uri: redirectUri, client_id: 'kit-client', client_secret: 'kit-secret' });
    expect((await fetch('https://basicjson.test/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body })).status).toBe(401);
  });

  test.each([['basic', 'https://basicjson.test/revoke'], [undefined, 'https://basicjson.test/revoke'], ['basic', 'https://basicjson.test/token'],
    [undefined, 'https://basicjson.test/token'], ['basicRaw', 'https://basicjson.test/revoke'], ['basicRaw', 'https://basicjson.test/token']] as const)(
    'clientAuth %j, a revoke at %s: each request is answered only with the client authentication declared', async (clientAuth, revokeUrl) => {
    const split = defineProvider({ ...basicJson, auth: [{ kind: 'oauth2', authorizeUrl: 'https://basicjson.test/authorize',
      tokenUrl: 'https://basicjson.test/token', ...clientAuth && { clientAuth }, pkce: false }], revoke: { url: revokeUrl, token: ['refresh'] } });
    const { fetch } = fakeFetch(fakeProvider(split, { key: 'k' }));
    // The kit's `-` changes under form encoding: the raw pair and the encoded one are two headers, each refused for the other.
    const [raw, encoded] = [`Basic ${btoa('kit-client:kit-secret')}`, `Basic ${btoa('kit%2Dclient:kit%2Dsecret')}`];
    const basic = clientAuth === 'basicRaw' ? raw : encoded;
    if (clientAuth !== undefined) {
      await consent(split, fetch);
      const other = await fetch('https://basicjson.test/token', { method: 'POST', headers: { authorization: clientAuth === 'basicRaw' ? encoded : raw },
        body: new URLSearchParams({ grant_type: 'authorization_code', code: 'kit-code', redirect_uri: redirectUri, client_id: 'kit-client' }) });
      expect(await answer(other)).toEqual({ status: 401, body: { error: 'invalid_client' } });
    }
    const pair = { client_id: 'kit-client', client_secret: 'kit-secret' };
    const requests = { exchange: [{ grant_type: 'authorization_code', code: 'kit-code', redirect_uri: redirectUri }, 'https://basicjson.test/token'],
      refresh: [{ grant_type: 'refresh_token', refresh_token: 'kit-refresh' }, 'https://basicjson.test/token'], revoke: [{ token: 'kit-refresh' }, revokeUrl] } as const;
    await consent(split, fetch);
    for (const [params, url] of Object.values(requests)) {
      const sent = (byBasic: boolean, inBody: boolean) => fetch(url, { method: 'POST', ...byBasic && { headers: { authorization: basic } },
        body: new URLSearchParams({ ...params, ...inBody ? pair : { client_id: 'kit-client' } }) });
      const declared = clientAuth !== undefined;
      expect((await sent(declared, !declared)).status).toBe(200);
      // The other method, and both together, are no client.
      for (const [byBasic, inBody] of [[!declared, declared], [true, true]] as const) {
        expect(await answer(await sent(byBasic, inBody))).toEqual({ status: 401, body: { error: 'invalid_client' } });
      }
    }
    await consent(split, fetch);
    await expect(exchangeCode(split, kitClient, { code: 'kit-code-2', redirectUri, fetch })).resolves.toMatchObject({ grant: { accessToken: 'k' } });
    await expect(refreshGrant(split, kitClient, 'kit-refresh', { fetch })).resolves.toMatchObject({ accessToken: 'k' });
    await expect(revokeGrant(split, { refreshToken: 'kit-refresh', client: kitClient, fetch })).resolves.toBeUndefined();
  });

  test.each([['clé', 'sécret'], ['日本', '秘密']])("under raw Basic a client %s with secret %s is read as the engine sends it, UTF-8: the exchange is granted", async (clientId, clientSecret) => {
    const rawly = defineProvider({ ...basicJson, auth: [{ kind: 'oauth2', authorizeUrl: 'https://basicjson.test/authorize',
      tokenUrl: 'https://basicjson.test/token', clientAuth: 'basicRaw', pkce: false }] });
    const client = { clientId, clientSecret };
    const { fetch } = fakeFetch(fakeProvider(rawly, { key: 'k', client }));
    await consent(rawly, fetch, clientId);
    await expect(exchangeCode(rawly, client, { code: 'kit-code', redirectUri, fetch })).resolves.toMatchObject({ grant: { accessToken: 'k' } });
  });

  test("clientAuth 'none': each request is answered with the client's id alone, and refused with a secret or Basic", async () => {
    const open = defineProvider({ ...basicJson, auth: [{ kind: 'oauth2', authorizeUrl: 'https://basicjson.test/authorize',
      tokenUrl: 'https://basicjson.test/token', clientAuth: 'none' }], revoke: { url: 'https://basicjson.test/revoke', token: ['refresh'] } });
    const { fetch } = fakeFetch(fakeProvider(open, { key: 'k', client: { clientId: 'app' } }));
    const verifier = await consent(open, fetch, 'app');
    const requests = { exchange: [{ grant_type: 'authorization_code', code: 'kit-code', redirect_uri: redirectUri, code_verifier: verifier }, 'https://basicjson.test/token'],
      refresh: [{ grant_type: 'refresh_token', refresh_token: 'kit-refresh' }, 'https://basicjson.test/token'],
      revoke: [{ token: 'kit-refresh' }, 'https://basicjson.test/revoke'] } as const;
    for (const [params, url] of Object.values(requests)) {
      const sent = (extra: Record<string, string>, headers: Record<string, string> = {}) =>
        fetch(url, { method: 'POST', headers, body: new URLSearchParams({ ...params, client_id: 'app', ...extra }) });
      expect((await sent({})).status).toBe(200);
      for (const refused of [await sent({ client_secret: 'secret' }), await sent({}, { authorization: `Basic ${btoa('app:secret')}` })]) {
        expect(await answer(refused)).toEqual({ status: 401, body: { error: 'invalid_client' } });
      }
    }
    await expect(exchangeCode(open, { clientId: 'app' }, { code: 'kit-code-2', redirectUri, codeVerifier: await consent(open, fetch, 'app'), fetch })).resolves.toMatchObject({ grant: { accessToken: 'k' } });
    await expect(refreshGrant(open, { clientId: 'app' }, 'kit-refresh', { fetch })).resolves.toMatchObject({ accessToken: 'k' });
    await expect(revokeGrant(open, { refreshToken: 'kit-refresh', client: { clientId: 'app' }, fetch })).resolves.toBeUndefined();
    await expect(exchangeCode(open, { clientId: 'other' }, { code: 'kit-code', redirectUri, codeVerifier: 'v', fetch })).rejects.toMatchObject({ status: 401 });
  });

  test('a PKCE entry is answered only with a code verifier, its client in the form body, and a given code and client', async () => {
    const pkce = defineProvider({ ...basicJson, auth: [{ kind: 'oauth2', authorizeUrl: 'https://basicjson.test/authorize', tokenUrl: 'https://basicjson.test/token' }] });
    const client = { clientId: 'app', clientSecret: 'secret' };
    const { fetch } = fakeFetch(fakeProvider(pkce, { key: 'k', client, code: 'c1' }));
    const form = (parts: Record<string, string>) => fetch('https://basicjson.test/token', { method: 'POST',
      body: new URLSearchParams({ grant_type: 'authorization_code', code: 'c1', redirect_uri: redirectUri, client_id: 'app', client_secret: 'secret', ...parts }) });
    expect(await answer(await form({}))).toEqual({ status: 400, body: { error: 'invalid_grant' } });
    const verifier = await consent(pkce, fetch, 'app');
    for (const blank of ['', '  ']) expect(await answer(await form({ code_verifier: blank }))).toEqual({ status: 400, body: { error: 'invalid_grant' } });
    expect((await form({ code_verifier: verifier })).status).toBe(200);
    await expect(exchangeCode(pkce, client, { code: 'c1-2', redirectUri, codeVerifier: await consent(pkce, fetch, 'app'), fetch })).resolves.toMatchObject({ grant: { accessToken: 'k' } });
    await expect(exchangeCode(pkce, kitClient, { code: 'c1', redirectUri, codeVerifier: 'v', fetch })).rejects.toMatchObject({ status: 401 });
  });

  test("a token or refresh request in another encoding than the entry's is 400 invalid_request", async () => {
    const basic = `Basic ${btoa('kit%2Dclient:kit%2Dsecret')}`;
    const code = { grant_type: 'authorization_code', code: 'kit-code', redirect_uri: redirectUri };
    const refresh = { grant_type: 'refresh_token', refresh_token: 'kit-refresh' };
    const form = defineProvider({ ...basicJson, auth: [{ kind: 'oauth2', authorizeUrl: 'https://basicjson.test/authorize',
      tokenUrl: 'https://basicjson.test/token', refreshUrl: 'https://basicjson.test/refresh', clientAuth: 'basic', pkce: false }] });
    for (const [entry, right, wrong] of [[basicJson, 'application/json', 'application/x-www-form-urlencoded'],
      [form, 'application/x-www-form-urlencoded;charset=UTF-8', 'application/json']] as const) {
      const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k' }));
      await consent(entry, fetch);
      for (const [url, grant] of [['https://basicjson.test/token', code], ['https://basicjson.test/refresh', refresh]] as const) {
        const body = entry === basicJson ? JSON.stringify(grant) : new URLSearchParams(grant).toString();
        const sent = (type?: string) => fetch(url, { method: 'POST', headers: { authorization: basic, ...type ? { 'content-type': type } : {} }, body });
        expect((await sent(right)).status).toBe(200);
        for (const type of [wrong, 'text/plain', undefined]) expect(await answer(await sent(type))).toEqual({ status: 400, body: { error: 'invalid_request' } });
      }
    }
    // Checked before the body is read: a JSON grant to a form entry that authenticates in the body finds no client there.
    const post = defineProvider({ ...basicJson, auth: [{ kind: 'oauth2', authorizeUrl: 'https://basicjson.test/authorize', tokenUrl: 'https://basicjson.test/token', pkce: false }] });
    const { fetch } = fakeFetch(fakeProvider(post, { key: 'k' }));
    const json = JSON.stringify({ ...code, client_id: 'kit-client', client_secret: 'kit-secret' });
    expect(await answer(await fetch('https://basicjson.test/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: json })))
      .toEqual({ status: 400, body: { error: 'invalid_request' } });
  });

  test('a revoke with no token is 400 invalid_request', async () => {
    const { fetch } = fakeFetch(fakeProvider(basicJson, { key: 'k' }));
    const revoke = (body: Record<string, string>) => fetch('https://basicjson.test/revoke', { method: 'POST',
      headers: { authorization: `Basic ${btoa('kit%2Dclient:kit%2Dsecret')}` }, body: JSON.stringify(body) });
    expect(await answer(await revoke({ token_type_hint: 'refresh_token' }))).toEqual({ status: 400, body: { error: 'invalid_request' } });
    expect((await revoke({ token: 'kit-refresh' })).status).toBe(200);
  });

  test('an entry whose revoke URL is its token URL still connects, refreshes and revokes there', async () => {
    const shared = defineProvider({ ...basicJson, revoke: { url: 'https://basicjson.test/token', token: ['refresh'] } });
    const { fetch } = fakeFetch(fakeProvider(shared, { key: 'k' }));
    await consent(shared, fetch);
    await expect(finishConnect(shared, { client: kitClient, code: 'kit-code', redirectUri, fetch, onRevokeFailed: () => undefined }))
      .resolves.toMatchObject({ secret: { accessToken: 'k' } });
    await expect(refreshGrant(shared, kitClient, 'kit-refresh', { fetch })).resolves.toMatchObject({ accessToken: 'k' });
    await expect(revokeGrant(shared, { refreshToken: 'kit-refresh', client: kitClient, fetch })).resolves.toBeUndefined();
  });

  test('with Basic client authentication, a client secret in the body as well is refused', async () => {
    const { fetch } = fakeFetch(fakeProvider(basicJson, { key: 'k' }));
    const sent = (body: Record<string, string>) => fetch('https://basicjson.test/token', { method: 'POST',
      headers: { authorization: `Basic ${btoa('kit%2Dclient:kit%2Dsecret')}`, 'content-type': 'application/json' },
      body: JSON.stringify({ grant_type: 'authorization_code', code: 'kit-code', redirect_uri: redirectUri, ...body }) });
    await consent(basicJson, fetch);
    expect((await sent({})).status).toBe(200);
    expect(await answer(await sent({ client_id: 'kit-client', client_secret: 'kit-secret' }))).toEqual({ status: 401, body: { error: 'invalid_client' } });
  });

  const twoOnOne = defineProvider({ id: 'twoonone', name: 'Two on one', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.twoonone.test' },
    operations: { 'items.byA': { path: '/items', params: { a: { in: 'query', type: 'string', required: true } } },
      'items.byB': { path: '/items', params: { b: { in: 'query', type: 'string', required: true } } } } });
  test('of two operations on one route, each carried: a tie, and the first declared answers; none carried: 400 invalid_request', async () => {
    const { fetch } = fakeFetch(fakeProvider(twoOnOne, { key: 'k', operations: { 'items.byA': () => ({ by: 'a' }), 'items.byB': () => ({ by: 'b' }) } }));
    const sent = (query: string) => fetch(`https://api.twoonone.test/items${query}`, { headers: { authorization: 'Bearer k' } }).then(answer);
    expect(await Promise.all(['?a=1&b=2', '?b=2', '?c=3'].map(sent))).toEqual([{ status: 200, body: { by: 'a' } }, { status: 200, body: { by: 'b' } },
      { status: 400, body: { error: 'invalid_request' } }]);
  });

  test("Slack's token answer holds the value given for the `save` key that reads it, and its kit values elsewhere", async () => {
    const { fetch } = fakeFetch(fakeProvider(slack, { key: 'k', values: { domain: 'slack.com', botUserId: 'U1' } }));
    await consent(slack, fetch);
    await expect(finishConnect(slack, { client: kitClient, code: 'kit-code', redirectUri, fetch, onRevokeFailed: () => undefined }))
      .resolves.toMatchObject({ values: { botUserId: 'U1' }, account: { id: 'kit-team.id', name: 'kit-team.name' } });
  });

  test("Slack's revoke, a request, is answered to the connection's token and refused to another", async () => {
    const { fetch } = fakeFetch(fakeProvider(slack, { key: 'k', values: { domain: 'slack.com' } }));
    await expect(revokeGrant(slack, { accessToken: 'k', fetch, values: { domain: 'slack.com' } })).resolves.toBeUndefined();
    await expect(revokeGrant(slack, { accessToken: 'x', fetch, values: { domain: 'slack.com' } })).rejects.toMatchObject({ code: 'rejected' });
  });

  test("a `tokenAnswer.*` kit value never replaces the token or `expires_in`", async () => {
    const reads = defineProvider({ ...zoom, identify: { id: 'tokenAnswer.expires_in' } });
    const values = { accountId: 'acc', clientId: 'c' };
    const { fetch } = fakeFetch(fakeProvider(reads, { key: 'k', values }));
    await expect(requestToken(reads, { secret: { clientSecret: 'k' }, values, fetch }))
      .resolves.toMatchObject({ token: 'kit-token', extras: { expires_in: 3600 } });
  });
});

test('respondFrom matches a route whose url is a predicate', async () => {
  const respond = respondFrom([{ method: 'GET', url: url => url.host === 'a.test' && url.pathname.startsWith('/items/'),
    respond: () => new Response('item') }]);
  expect(await (await respond(new Request('https://a.test/items/7?full=1')))?.text()).toBe('item');
  expect(await respond(new Request('https://a.test/other'))).toBeNull();
});

test('respondFrom is null for a request no route matches', async () => {
  const respond = respondFrom([{ url: 'https://a.test/x', respond: () => new Response('a') }]);
  expect(await respond(new Request('https://b.test/x'))).toBeNull();
});

test('answers the first matching route and records the call', async () => {
  const fake = fakeFetch([
    { method: 'POST', url: 'https://api.test/items', respond: () => new Response('first') },
    { url: /api\.test/, respond: () => new Response('second') },
  ]);
  const response = await fake.fetch('https://api.test/items?q=one', {
    method: 'POST', headers: { 'X-Api-Key': 'k' }, body: 'body',
  });
  expect(await response.text()).toBe('first');
  expect(fake.calls).toEqual([{
    method: 'POST', url: 'https://api.test/items?q=one',
    headers: { 'content-type': 'text/plain;charset=UTF-8', 'x-api-key': 'k' }, body: 'body', bytes: new TextEncoder().encode('body'),
  }]);
  expect(await (await fake.fetch(new Request('https://api.test/other?q=two'))).text()).toBe('second');
});

test('an unknown route throws and names it', async () => {
  await expect(fakeFetch([]).fetch('https://api.test/missing'))
    .rejects.toThrow('fakeFetch: no route for GET https://api.test/missing');
});

test('sequence repeats its last response', async () => {
  const next = sequence(() => new Response('a'), () => new Response('b'));
  expect(await next().text()).toBe('a');
  expect(await next().text()).toBe('b');
  expect(await next().text()).toBe('b');
});

test('memoryKeys keeps a key until its time, each taken once', async () => {
  vi.useFakeTimers();
  try {
    const keys = memoryKeys();
    expect(await keys.add('k', 'first', 10)).toBe(true);
    expect(await keys.add('k', 'second', 10)).toBe(false);
    expect(await keys.take('k', 'second')).toBeNull();
    expect(await keys.take('k')).toBe('first');
    expect(await keys.take('k')).toBeNull();
    expect(await keys.add('k', '', 10)).toBe(true);
    expect(await keys.take('k', '')).toBe('');
    expect(await keys.add('k', 'old', 10)).toBe(true);
    vi.advanceTimersByTime(9999);
    expect(await keys.add('k', 'new', 10)).toBe(false);
    vi.advanceTimersByTime(1);
    expect(await keys.take('k')).toBeNull();
    expect(await keys.add('k', 'new', 10)).toBe(true);
    expect(await keys.take('k')).toBe('new');
  } finally {
    vi.useRealTimers();
  }
});

test('memoryKeys refuses a ttl that is not a whole number of seconds, 1 or more, before keeping anything', async () => {
  const keys = memoryKeys();
  const ttls = [0, -1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, 1e300, '30' as unknown as number];
  expect(await Promise.all(ttls.map(ttl => keys.add('k', 'v', ttl).then(() => 'kept', (error: unknown) => error instanceof TypeError && error.message))))
    .toEqual(ttls.map(() => 'ttl_invalid'));
  expect(await keys.add('k', 'v', 1)).toBe(true);
});

test('checkKeys passes on memoryKeys', async () => {
  await expect(checkKeys(memoryKeys())).resolves.toBeUndefined();
});

test('checkKeys passes twice at once on one store, each under its own keys', async () => {
  const keys = memoryKeys();
  await expect(Promise.all([checkKeys(keys), checkKeys(keys)])).resolves.toEqual([undefined, undefined]);
});

test('checkKeys passes on a correct store whose every call takes 350 ms', async () => {
  const base = memoryKeys();
  const slow = <T>(call: () => Promise<T>) => new Promise(resolve => { setTimeout(resolve, 350); }).then(call);
  await expect(checkKeys({
    add: (key, value, ttl) => slow(() => base.add(key, value, ttl)),
    take: (key, value) => slow(() => base.take(key, value)),
  })).resolves.toBeUndefined();
}, 60_000);

describe('checkKeys catches a store that breaks the contract', () => {
  const flawed = (change: (base: Keys) => Partial<Keys>): Keys => {
    const base = memoryKeys();
    return { add: base.add.bind(base), take: base.take.bind(base), ...change(base) };
  };
  /** Keys over a Map with one flaw a backend could have. */
  const mapKeys = (flaw: { ttlMs?: true; extends?: true; emptyFree?: true; slowAdd?: true; slowTake?: 'always' | 'withValue';
    cutValues?: true; cutKeys?: true; fold?: true }): Keys => {
    const kept = new Map<string, { value: string; until: number }>();
    const name = (key: string) => (flaw.fold ? key.toLowerCase() : flaw.cutKeys ? key.slice(0, 191) : key);
    const until = (ttl: number) => Date.now() + (flaw.ttlMs ? ttl : ttl * 1000);
    const tick = () => new Promise(resolve => { setTimeout(resolve, 0); });
    return {
      async add(key, value, ttl) {
        const row = kept.get(name(key));
        if (flaw.slowAdd) await tick();
        if (row && row.until > Date.now() && (row.value !== '' || !flaw.emptyFree)) {
          if (flaw.extends) row.until = until(ttl);
          return false;
        }
        kept.set(name(key), { value: flaw.cutValues ? value.slice(0, 255) : value, until: until(ttl) });
        return true;
      },
      async take(key, value) {
        const row = kept.get(name(key));
        if (flaw.slowTake === 'always' || (flaw.slowTake === 'withValue' && value !== undefined)) await tick();
        if (!row || row.until <= Date.now() || (value !== undefined && row.value !== value)) return null;
        kept.delete(name(key));
        return row.value;
      },
    };
  };
  const cases: [string, Keys, string][] = [
    ['keeps an add over a live key', flawed(base => ({ add: async (key, value, ttl) => { await base.take(key); return base.add(key, value, ttl); } })),
      'an add over a live key was kept'],
    ['takes without removing', flawed(base => ({ take: async (key, value) => {
      const found = await base.take(key, value);
      if (found !== null) await base.add(key, found, 60);
      return found;
    } })), 'a key was taken twice'],
    ['takes whatever the value', flawed(base => ({ take: key => base.take(key) })), 'a take with another value got the key'],
    ['reads an empty value as none', flawed(base => ({ take: async (key, value) => await base.take(key, value) || null })),
      'did not round trip'],
    ['reads an empty given value as none', flawed(base => ({ take: (key, value) => base.take(key, value || undefined) })),
      'a take of the empty value got another value'],
    ['takes in two steps, a read then a delete', mapKeys({ slowTake: 'always' }), 'takes at once got the value more than once'],
    ['takes a given value in two steps', mapKeys({ slowTake: 'withValue' }), 'takes of the kept value at once got it more than once'],
    ['adds in two steps, a read then a write', mapKeys({ slowAdd: true }), 'adds at once kept a key more or fewer than once'],
    ['reads the ttl as milliseconds', mapKeys({ ttlMs: true }), 'a key of 60 seconds was gone after one'],
    ['extends a live key\'s life on a refused add', mapKeys({ extends: true }), 'an add over an expired key was refused'],
    ['reads a live empty value as absent on add', mapKeys({ emptyFree: true }), 'an add over the live key empty was kept'],
    ['cuts values to 255 characters', mapKeys({ cutValues: true }), 'its 8 KiB value did not round trip'],
    ['cuts keys to 191 characters', mapKeys({ cutKeys: true }), 'were one'],
    ['folds keys to lower case', mapKeys({ fold: true }), 'were one'],
    ['never expires a key', flawed(base => ({ add: (key, value, ttl) => base.add(key, value, ttl * 1000) })),
      'an expired key was taken'],
  ];
  for (const [name, keys, message] of cases) {
    test(name, async () => {
      await expect(checkKeys(keys)).rejects.toThrow(new RegExp(`^checkKeys: .*${message}`, 'u'));
    });
  }
});

test('checkConnectionStore passes on memoryStore, twice at once, and leaves no connection behind', async () => {
  const store = memoryStore();
  const insert = vi.spyOn(store.connections, 'insert');
  await expect(Promise.all([checkConnectionStore(store), checkConnectionStore(store)])).resolves.toEqual([undefined, undefined]);
  for (const [row] of insert.mock.calls) expect(await store.connections.get(row.id)).toBeNull();
});

test('regular expression routes match repeated requests with stateful flags', async () => {
  const route = /https:/g;
  const fake = fakeFetch([{ url: route, respond: () => new Response('ok') }]);
  expect(await (await fake.fetch('https://api.test/items')).text()).toBe('ok');
  expect(await (await fake.fetch('https://api.test/items')).text()).toBe('ok');
  expect(route.lastIndex).toBe(0);
});

test('checkConnectionStore passes on a store that normalizes base64 through bytes', async () => {
  const base = memoryStore();
  function normalized(sealed: Sealed): Sealed {
    const iv = Buffer.from(sealed.iv, 'base64');
    const tag = Buffer.from(sealed.authTag, 'base64');
    if (iv.length !== 12 || tag.length !== 16) throw new Error('invalid_test_envelope');
    return { ...sealed, ciphertext: Buffer.from(sealed.ciphertext, 'base64').toString('base64'),
      iv: iv.toString('base64'), authTag: tag.toString('base64') };
  }
  await expect(checkConnectionStore({
    connections: { ...bound(base.connections), insert: row => base.connections.insert({ ...row, sealed: normalized(row.sealed) }),
      replace: (id, sealed, expected) => base.connections.replace(id, normalized(sealed), expected) },
    tenantKeys: { ...bound(base.tenantKeys), insert: (id, wrapped) => base.tenantKeys.insert(id, normalized(wrapped)),
      replace: (id, wrapped, expected) => base.tenantKeys.replace(id, normalized(wrapped), expected) },
  })).resolves.toBeUndefined();
});

test('checkConnectionStore passes a store whose versions grow by uneven steps', async () => {
  // Each version shown as its square (1, 4, 9 …): it always grows, by a different amount each time.
  const base = memoryStore();
  const { connections } = base;
  const root = (shown: number) => (Number.isInteger(Math.sqrt(shown)) ? Math.sqrt(shown) : -1);
  await expect(checkConnectionStore({ tenantKeys: base.tenantKeys, connections: { ...bound(connections),
    insert: async row => { const kept = await connections.insert(row); return { ...kept, version: kept.version ** 2 }; },
    read: async id => { const row = await connections.read(id); return row && { ...row, version: row.version ** 2 }; },
    replace: (id, sealed, expected) => connections.replace(id, sealed, root(expected)) } })).resolves.toBeUndefined();
});

/** An object's methods bound to it, to spread into a store with one flaw. */
function bound<T extends object>(target: T): T {
  return Object.fromEntries(Object.entries(target).map(([name, method]) => [name, (method as (...args: unknown[]) => unknown).bind(target)])) as T;
}

describe('checkConnectionStore catches a store that breaks the contract', () => {
  /** A memory store with one flaw; `ids` are the connections the store was asked to insert, in order. */
  const flawed = (change: (base: ConnectionStore, ids: string[]) => Partial<Connections>, keys?: (base: TenantKeyStore) => Partial<TenantKeyStore>): ConnectionStore => {
    const base = memoryStore();
    const ids: string[] = [];
    const insert = (row: NewConnection) => { ids.push(row.id); return base.connections.insert(row); };
    return { connections: { ...bound(base.connections), insert, ...change({ ...base, connections: { ...bound(base.connections), insert } }, ids) },
      tenantKeys: { ...bound(base.tenantKeys), ...keys?.(base.tenantKeys) } };
  };
  /** Every row the store was asked to insert, as `get` answers it. */
  const all = async (base: ConnectionStore, ids: string[]) => (await Promise.all(ids.map(id => base.connections.get(id))))
    .filter((row): row is Connection => row !== null);
  const cases: [string, ConnectionStore, string][] = [
    ['adds a row for a kept account', flawed(({ connections }) => ({ insert: row => connections.insert({ ...row, accountKey: null }) })),
      'an insert of a kept account added a row'],
    ['matches a row with no account key', flawed(({ connections }) => ({ insert: row => connections.insert({ ...row, accountKey: row.accountKey ?? 'none' }) })),
      'an insert with no account key matched a kept connection'],
    ['matches an account by its key alone', flawed(({ connections }) => {
      const kept = new Map<string, string>();
      return { async insert(row) {
        const found = row.accountKey === null ? undefined : kept.get(row.accountKey);
        if (found !== undefined) return { id: found, version: (await connections.read(found))?.version ?? 0 };
        if (row.accountKey !== null) kept.set(row.accountKey, row.id);
        return connections.insert({ ...row, accountKey: null });
      } };
    }), 'an insert matched another'],
    ['replaces a kept account\'s secret on insert', flawed(({ connections }) => ({ async insert(row) {
      const kept = await connections.insert(row);
      if (kept.id !== row.id) await connections.replace(kept.id, row.sealed, kept.version);
      return kept;
    } })), 'an insert of a kept account changed its secret'],
    ['answers the sealed secret on get', flawed(({ connections }) => ({ async get(id) {
      const row = await connections.get(id);
      return row && { ...row, sealed: (await connections.read(id))?.sealed } as Connection;
    } })), 'get answered the sealed secret, the version or the account key'],
    ['answers the version on list', flawed(({ connections }) => ({ async list(tenantId, ownerId) {
      return Promise.all((await connections.list(tenantId, ownerId)).map(async row => ({ ...row, version: (await connections.read(row.id))?.version })));
    } })), 'list answered the sealed secret, the version or the account key'],
    ['lists another owner\'s connections', flawed((base, ids) => ({ list: async tenantId => (await all(base, ids)).filter(row => row.tenantId === tenantId) })),
      'list answered another owner\'s or tenant\'s connection'],
    ['lists another tenant\'s connections', flawed((base, ids) => ({ list: async (_, ownerId) => (await all(base, ids)).filter(row => row.ownerId === ownerId) })),
      'list answered another owner\'s or tenant\'s connection'],
    ['lists newest first', flawed(({ connections }) => ({ list: async (tenantId, ownerId) => [...await connections.list(tenantId, ownerId)].reverse() })),
      'list did not answer oldest first'],
    ['removes another owner\'s connection', flawed(({ connections }) => ({ async remove(id) {
      const row = await connections.get(id);
      return row !== null && connections.remove(id, row.tenantId, row.ownerId);
    } })), 'a remove by another tenant or owner deleted connection '],
    ['accepts a replace at an old version', flawed(({ connections }) => ({ async replace(id, sealed) {
      const row = await connections.read(id);
      return row !== null && connections.replace(id, sealed, row.version);
    } })), 'a replace at an old version was accepted'],
    ['keeps the version on a replace', flawed(({ connections }) => ({ async read(id) {
      const row = await connections.read(id);
      return row && { ...row, version: 1 };
    } })), 'a replace did not move the version'],
    ['drops the format', flawed(({ connections }) => ({ async read(id) {
      const row = await connections.read(id);
      return row && { ...row, sealed: { ...row.sealed, format: 1 as const } };
    } })), 'the secret round trip changed a field'],
    ['answers the stored row, not a copy', flawed(({ connections }) => {
      const rows = new Map<string, Awaited<ReturnType<Connections['read']>>>();
      return { read: async id => (rows.has(id) ? rows.get(id) ?? null : rows.set(id, await connections.read(id)).get(id) ?? null) };
    }), 'a read answered the stored row, not a copy'],
    ['inserts in two steps, a read then a write', flawed(({ connections }) => {
      const kept = new Map<string, string>();
      return { async insert(row) {
        const key = JSON.stringify([row.tenantId, row.ownerId, row.provider, row.accountKey]);
        const found = kept.get(key);
        await new Promise(resolve => { setTimeout(resolve, 0); });
        if (found !== undefined && row.accountKey !== null) return { id: found, version: (await connections.read(found))?.version ?? 0 };
        kept.set(key, row.id);
        return connections.insert({ ...row, accountKey: null });
      } };
    }), 'inserts at once of one account answered more than one connection'],
    ['answers a refused replace as a success', flawed(() => ({ replace: () => Promise.resolve(false) })), 'a replace at the current version was refused'],
    // A case-insensitive collation (MySQL's and SQL Server's default, Postgres citext): `Bob` and `bob` would share a row.
    ['matches a kept account\'s tenant and owner ignoring case', flawed(({ connections }) => {
      const kept = new Map<string, string>();
      return { async insert(row) {
        const key = JSON.stringify([row.tenantId.toLowerCase(), row.ownerId.toLowerCase(), row.provider, row.accountKey]);
        const found = row.accountKey === null ? undefined : kept.get(key);
        if (found !== undefined) return { id: found, version: (await connections.read(found))?.version ?? 0 };
        if (row.accountKey !== null) kept.set(key, row.id);
        return connections.insert({ ...row, accountKey: null });
      } };
    }), 'an insert matched another'],
    ['lists ignoring the case of the tenant and owner', flawed((base, ids) => ({ list: async (tenantId, ownerId) => (await all(base, ids))
      .filter(row => row.tenantId.toLowerCase() === tenantId.toLowerCase() && row.ownerId.toLowerCase() === ownerId.toLowerCase()) })),
      'list answered another owner\'s or tenant\'s connection'],
    ['removes ignoring the case of the tenant and owner', flawed(({ connections }) => ({ async remove(id, tenantId, ownerId) {
      const row = await connections.get(id);
      return row !== null && row.tenantId.toLowerCase() === tenantId.toLowerCase() && row.ownerId.toLowerCase() === ownerId.toLowerCase()
        && connections.remove(id, row.tenantId, row.ownerId);
    } })), 'a remove by another tenant or owner deleted connection '],
    ['answers version 1 for a kept account', flawed(({ connections }) => ({ async insert(row) {
      const kept = await connections.insert(row);
      return kept.id === row.id ? kept : { id: kept.id, version: 1 };
    } })), 'an insert of a kept account answered another version than its row\'s'],
    ['keeps every kind as key', flawed(({ connections }) => ({ insert: row => connections.insert({ ...row, kind: 'key' }) })),
      'a kind or a null account did not round trip'],
    ['answers a null account as an object', flawed(({ connections }) => ({ insert: row => connections.insert({ ...row, account: row.account ?? { id: '', name: '' } }) })),
      'a kind or a null account did not round trip'],
    ['lists live references', flawed(({ connections }) => {
      const rows = new Map<string, Connection>();
      return { list: async (tenantId, ownerId) => (await connections.list(tenantId, ownerId)).map(row => rows.get(row.id) ?? rows.set(row.id, row).get(row.id) ?? row) };
    }), 'a list answered the stored rows, not copies'],
    ['reads the very secret it was given', flawed(({ connections }) => {
      const given = new Map<string, Sealed>();
      return { insert: async row => { const kept = await connections.insert(row); if (kept.id === row.id) given.set(row.id, row.sealed); return kept; },
        read: async id => { const row = await connections.read(id); return row && { ...row, sealed: given.get(id) ?? row.sealed }; } };
    }), 'a read answered the stored row, not a copy'],
    ['lists the very rows it was given', flawed(({ connections }) => {
      const given = new Map<string, Connection>();
      return { insert: async row => { const kept = await connections.insert(row); if (kept.id === row.id) given.set(row.id, row); return kept; },
        list: async (tenantId, ownerId) => (await connections.list(tenantId, ownerId)).map(row => given.get(row.id) ?? row)
          .map(({ id, tenantId: tenant, ownerId: owner, provider, kind, account, values }) => ({ id, tenantId: tenant, ownerId: owner, provider, kind, account, values })) };
    }), 'a list answered the stored rows, not copies'],
    ['replaces in two steps, a read then a write', flawed(({ connections }) => ({ async replace(id, sealed, expected) {
      if ((await connections.read(id))?.version !== expected) return false;
      await new Promise(resolve => { setTimeout(resolve, 0); });
      return connections.replace(id, sealed, (await connections.read(id))?.version ?? 0);
    } })), 'two replaces at one version both won'],
    ['shows a version that stops moving past 2', flawed(({ connections }) => ({
      read: async id => { const row = await connections.read(id); return row && { ...row, version: Math.min(row.version, 2) }; } })),
    'two replaces at one version both won, or the version or the secret is not the winner\'s'],
    ['lets two tenant-key inserts both win', flawed(() => ({}), () => ({ insert: (_id, wrapped) => Promise.resolve({ wrapped, version: 1 }) })),
      'two inserts returned different keys'],
    ['corrupts the winning tenant key', flawed(() => ({}), base => ({ insert: (id, wrapped) => base.insert(id, { ...wrapped, format: 1 }) })),
      'the winning tenant key did not match an inserted candidate'],
    ['accepts a tenant-key replace at an old version', flawed(() => ({}), base => ({ async replace(id, wrapped) {
      const current = await base.read(id);
      return current !== null && base.replace(id, wrapped, current.version);
    } })), 'a tenant-key replace at an old version was accepted'],
  ];
  for (const [name, store, message] of cases) {
    test(name, async () => {
      await expect(checkConnectionStore(store)).rejects.toThrow(new RegExp(`^checkConnectionStore: ${message}`, 'u'));
    });
  }
});

describe('the answers a fake derives', () => {
  /** A paged operation of `a` called by its kind, as an untyped caller would. */
  const untypedWalk = (api: unknown, kind: string) => ((api as { a: Record<string, () => AsyncIterable<unknown>> }).a[kind] ?? (() => { throw new Error(kind); }))();
  const item = [{ id: 'string', 'n?': 'integer' }] as const;
  const pages = defineProvider({ id: 'pages', name: 'Pages', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.pages.test/v1' },
    paging: {
      cursor: { kind: 'cursor', next: 'meta.next', more: 'meta.more', send: { query: 'cursor' } },
      page: { kind: 'page', send: { query: 'page' }, list: 'items', total: { pages: 'meta.pages' } },
      offset: { kind: 'offset', send: { body: 'offset' }, list: 'items' },
      counted: { kind: 'offset', send: { query: 'offset' }, list: 'members', total: { entries: 'total' } },
      start: { kind: 'offset', send: { body: 'start' }, list: 'items', first: 1 },
      numbered: { kind: 'page', send: { query: 'page' }, list: 'items', first: 1 },
      last: { kind: 'last', next: 'n', send: { query: 'after' }, list: 'items' },
      link: { kind: 'linkHeader' },
      next: { kind: 'nextUrl', next: 'links.next' },
      flagged: { kind: 'nextUrl', next: 'next', more: 'has_more' },
    },
    operations: {
      'a.cursor': { path: '/cursor', paging: 'cursor', records: 'items', result: { items: item } },
      'a.page': { path: '/page', paging: 'page', records: 'items', result: { items: item } },
      'a.offset': { method: 'POST', kind: 'read', path: '/offset', paging: 'offset', records: 'items',
        params: { q: { in: 'body', type: 'string' } }, result: { items: item } },
      'a.counted': { path: '/counted', paging: 'counted', records: 'members', result: { 'members?': item, 'total?': 'integer' } },
      'a.start': { method: 'POST', kind: 'read', path: '/start', paging: 'start', records: 'items', params: { q: { in: 'body', type: 'string' } }, result: { items: item } },
      'a.numbered': { path: '/numbered', paging: 'numbered', records: 'items', result: { items: item } },
      'a.last': { path: '/last', paging: 'last', records: 'items', result: { items: item } },
      'a.link': { path: '/link', paging: 'link', result: item },
      'a.next': { path: '/next', paging: 'next', records: 'data', result: { data: item } },
      'a.flagged': { path: '/flagged', paging: 'flagged', records: 'data', result: { data: item } },
      'a.one': { path: '/one', result: { name: 'string', count: 'integer', ok: 'boolean', kind: 'fixed', tags: ['string'], 'note?': 'string' } },
      'a.none': { method: 'DELETE', path: '/none' },
    } });

  test.each([['cursor', 2], ['page', 2], ['offset', 3], ['counted', 2], ['start', 3], ['numbered', 3], ['last', 3], ['link', 2], ['next', 2], ['flagged', 2]] as const)(
    'a %s operation answers two pages, then ends', async (kind, requests) => {
      const fake = fakeFetch(fakeProvider(pages, { key: 'k' }));
      const walked = [];
      for await (const record of client(pages, { token: 'k', fetch: fake.fetch }).a[kind]({}, { onSkipped: ids => { throw new Error(`skipped ${String(ids)}`); } })) walked.push(record);
      expect(walked).toHaveLength(2);
      expect(new Set(walked.map(record => JSON.stringify(record))).size).toBe(2);
      expect(fake.calls).toHaveLength(requests);
    });

  test.each([['cursor', 3], ['page', 2], ['offset', 3], ['counted', 2], ['start', 3], ['numbered', 3], ['last', 3], ['link', 3], ['next', 3], ['flagged', 3]] as const)(
    'a %s operation with `noContent` answers two pages, then an empty 204, or ends at the total its shape reads', async (kind, requests) => {
      const quiet = { ...pages, operations: Object.fromEntries(Object.entries(pages.operations).map(([id, op]) => [id, 'paging' in op ? { ...op, noContent: 'null' } : op])) } as Entry;
      const { fetch } = fakeFetch(fakeProvider(quiet, { key: 'k' }));
      const statuses: number[] = [];
      const counted: typeof fetch = async (input, init) => { const response = await fetch(input, init); statuses.push(response.status); return response; };
      const walked = [];
      for await (const record of untypedWalk(client(quiet, { token: 'k', fetch: counted }), kind)) walked.push(record);
      expect([walked.length, new Set(walked.map(record => JSON.stringify(record))).size]).toEqual([2, 2]);
      expect(statuses).toEqual([...Array<number>(requests - 1).fill(200), requests === 3 ? 204 : 200]);
    });

  test.each(['cursor', 'link', 'next', 'flagged'] as const)(
    'a %s operation whose records list is `key?` answers two pages, then a third with neither the list nor a next value', async kind => {
      const records = kind === 'cursor' || kind === 'link' ? 'items' : 'data';
      const sparse = { ...pages, operations: { [`a.${kind}`]: { path: `/${kind}`, paging: kind, records, result: { [`${records}?`]: item } } } } as Entry;
      const { fetch } = fakeFetch(fakeProvider(sparse, { key: 'k' }));
      const bodies: unknown[] = [];
      const links: (string | null)[] = [];
      const kept: typeof fetch = async (input, init) => {
        const response = await fetch(input, init);
        bodies.push(await response.clone().json());
        links.push(response.headers.get('link'));
        return response;
      };
      const walked = [];
      for await (const record of untypedWalk(client(sparse, { token: 'k', fetch: kept }), kind)) walked.push(record);
      expect([walked.length, new Set(walked.map(record => JSON.stringify(record))).size, bodies.length]).toEqual([2, 2, 3]);
      expect(Object.hasOwn(bodies[2] as object, records)).toBe(false);
      // The last page's own paging keys: no next value, the flag false where the shape has one, no link.
      const last = bodies[2] as { meta?: { next?: string; more?: boolean }; links?: { next?: string | null }; next?: string | null; has_more?: boolean };
      expect({ next: last.meta?.next ?? last.links?.next ?? last.next ?? null, more: last.meta?.more ?? last.has_more ?? null, link: links[2] })
        .toEqual({ next: kind === 'cursor' ? '' : null, more: kind === 'cursor' || kind === 'flagged' ? false : null, link: null });
    });

  test('a HEAD operation answers each result key\'s sample as a header and no body, and 404 with no body for a missing object', async () => {
    const heads = defineProvider({ ...pages, operations: { 'a.head': { method: 'HEAD', path: '/o/{key}', notFound: 'null', params: { key: { in: 'path', type: 'string', required: true } },
      result: { 'content-length': 'integer', 'content-type?': 'string', 'x-flag?': 'boolean' } } } });
    const { fetch, calls } = fakeFetch(fakeProvider(heads, { key: 'k' }));
    const answered = await fetch('https://api.pages.test/v1/o/a', { method: 'HEAD', headers: { authorization: 'Bearer k' } });
    expect([answered.status, Object.fromEntries(answered.headers), await answered.text()])
      .toEqual([200, { 'content-length': '1', 'content-type': 'kit-1', 'x-flag': 'true' }, '']);
    await expect(client(heads, { token: 'k', fetch }).a.head({ key: 'a' })).resolves.toEqual({ 'content-length': 1, 'content-type': 'kit-1', 'x-flag': true });
    const missing = fakeFetch(fakeProvider(heads, { key: 'k', operations: { 'a.head': () => undefined } }));
    const gone = await missing.fetch('https://api.pages.test/v1/o/a', { method: 'HEAD', headers: { authorization: 'Bearer k' } });
    expect([gone.status, await gone.text()]).toEqual([404, '']);
    await expect(client(heads, { token: 'k', fetch: missing.fetch }).a.head({ key: 'a' })).resolves.toBeNull();
    const refused = await fetch('https://api.pages.test/v1/o/a', { method: 'HEAD' });
    expect([refused.status, await refused.text(), calls.map(call => call.method)]).toEqual([401, '', ['HEAD', 'HEAD', 'HEAD']]);
  });

  test("an XML entry's HEAD answered by an app's own Response keeps its headers and converts no body, an empty one included", async () => {
    const heads = defineProvider({ id: 'xheads', name: 'XHeads', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.xheads.test', xml: true },
      operations: { 'objects.get': { method: 'HEAD', path: '/o', result: { 'content-type?': 'string', 'x-meta?': 'string' } } } });
    const own = () => new Response(null, { headers: { 'content-type': 'application/json', 'x-meta': 'm' } });
    const { fetch } = fakeFetch(fakeProvider(heads, { key: 'k', operations: { 'objects.get': own } }));
    const answered = await fetch('https://api.xheads.test/o', { method: 'HEAD', headers: { authorization: 'Bearer k' } });
    expect([answered.status, answered.headers.get('content-type'), answered.headers.get('x-meta'), await answered.text()]).toEqual([200, 'application/json', 'm', '']);
    await expect(client(heads, { token: 'k', fetch }).objects.get()).resolves.toEqual({ 'content-type': 'application/json', 'x-meta': 'm' });
  });

  test('a `nextUrl` shape with `more` answers page two with the flag false and its link still there', async () => {
    const { fetch } = fakeFetch(fakeProvider(pages, { key: 'k' }));
    const read = async (url: string) => (await fetch(url, { headers: { authorization: 'Bearer k' } })).json() as Promise<{ has_more: boolean; next: string }>;
    const first = await read('https://api.pages.test/v1/flagged');
    expect([first.has_more, (await read(first.next)).has_more, (await read(first.next)).next]).toEqual([true, false, first.next]);
  });

  test('a paged shape whose first or total holds undefined is answered as one without the key', async () => {
    // What an app compiled without exactOptionalPropertyTypes, or written in JavaScript, may declare.
    const unset = { kind: 'offset', send: { query: 'offset' }, list: 'items', first: undefined, total: undefined } as unknown as { kind: 'offset'; send: { query: string }; list: string };
    const loose = defineProvider({ id: 'loose', name: 'Loose', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.loose.test' },
      paging: { items: unset }, operations: { 'items.list': { path: '/items', paging: 'items', records: 'items', result: { items: [{ id: 'string' }] } } } });
    const fake = fakeFetch(fakeProvider(loose, { key: 'k' }));
    const walked = [];
    for await (const record of client(loose, { token: 'k', fetch: fake.fetch }).items.list()) walked.push(record);
    expect([walked.length, fake.calls.map(call => new URL(call.url).search)]).toEqual([2, ['', '?offset=1', '?offset=2']]);
  });

  test('a stray total on a cursor or last-record shape is answered as one without the key', async () => {
    // What a spread config, or JavaScript, may declare: a count the walk never reads must not overwrite the records.
    for (const shape of [{ kind: 'cursor', next: 'next', send: { query: 'c' }, total: { entries: 'items' } },
      { kind: 'last', next: 'id', send: { query: 'after' }, list: 'items', total: { entries: 'items' } }]) {
      const stray = defineProvider({ id: 'stray', name: 'Stray', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.stray.test' },
        paging: { items: shape as unknown as Paging },
        operations: { 'items.list': { path: '/items', paging: 'items', records: 'items', result: { items: [{ id: 'string' }], 'next?': 'string' } } } });
      const walked = [];
      for await (const record of client(stray, { token: 'k', fetch: fakeFetch(fakeProvider(stray, { key: 'k' })).fetch }).items.list()) walked.push(record);
      expect(walked).toHaveLength(2);
    }
  });

  test('a records path through a later list element is answered at that element', async () => {
    const later = defineProvider({ id: 'later', name: 'Later', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.later.test' },
      paging: { boards: { kind: 'cursor', next: 'boards.1.cursor', send: { query: 'cursor' } } },
      operations: { 'items.list': { path: '/items', paging: 'boards', records: 'boards.1.items',
        result: { boards: [{ items: [{ id: 'string' }], 'cursor?': 'string' }] } } } });
    const fake = fakeFetch(fakeProvider(later, { key: 'k' }));
    const walked = [];
    for await (const record of client(later, { token: 'k', fetch: fake.fetch }).items.list()) walked.push(record);
    expect([walked, fake.calls.length]).toEqual([[{ id: 'kit-1' }, { id: 'kit-2' }], 2]);
  });

  test('an operation that is not paged answers its result, each type name a kit value; one with no result `{}`', async () => {
    const api = client(pages, { token: 'k', fetch: fakeFetch(fakeProvider(pages, { key: 'k' })).fetch });
    await expect(api.a.one()).resolves.toEqual({ name: 'kit-1', count: 1, ok: true, kind: 'fixed', tags: ['kit-1'], note: 'kit-1' });
    await expect(api.a.none()).resolves.toEqual({});
  });

  test("an app's own answer wins over the derived one, and its call holds the request's URL", async () => {
    const calls: FakeCall[] = [];
    const { fetch } = fakeFetch(fakeProvider(pages, { key: 'k', operations: { 'a.one': call => { calls.push(call);
      return { name: 'own', count: 7, ok: false, kind: 'fixed', tags: [] }; } } }));
    await expect(client(pages, { token: 'k', fetch }).a.one()).resolves.toMatchObject({ name: 'own', count: 7 });
    expect(calls[0]?.url).toBe('https://api.pages.test/v1/one');
  });

  test("AWeber's fake is made without its saved account id, and its calls go under the one it answers", async () => {
    const { fetch } = fakeFetch(fakeProvider(aweber, { key: 'k' }));
    await fetch((await startConnect(aweber, { clientId: 'kit-client', redirectUri: 'https://app.example.test/callback', state: 's' })).url);
    const { values } = await finishConnect(aweber, { client: { clientId: 'kit-client', clientSecret: 'kit-secret' }, code: 'kit-code',
      redirectUri: 'https://app.example.test/callback', fetch, onRevokeFailed: () => undefined });
    const lists = [];
    for await (const list of client(aweber, { token: 'k', values, fetch }).lists.list()) lists.push(list);
    expect(lists).toHaveLength(2);
  });

  test("Ayrshare signs in beside its `accounts.list`, which shares identify's request", async () => {
    const { fetch } = fakeFetch(fakeProvider(ayrshare, { key: 'k' }));
    await expect(finishConnect(ayrshare, { secret: { apiKey: 'k' }, fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
    await expect(client(ayrshare, { token: 'k', fetch }).accounts.list()).resolves.toEqual({ activeSocialAccounts: ['kit-1'],
      displayNames: [{ platform: 'kit-1', id: 'kit-1', displayName: 'kit-1', username: 'kit-1', profileUrl: 'kit-1', created: 'kit-1' }] });
  });

  const shared = defineProvider({ id: 'shared', name: 'Shared', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.shared.test' }, identify: { request: { path: '/me' }, id: 'id', name: 'name' },
    operations: { 'me.get': { path: '/me', result: { id: 'string', name: 'string' } } } });

  test("an explicit `account` holds on identify's request when an operation shares it", async () => {
    const { fetch } = fakeFetch(fakeProvider(shared, { key: 'k', account: { id: 'acct', name: 'Alice' } }));
    await expect(finishConnect(shared, { secret: { apiKey: 'k' }, fetch })).resolves.toMatchObject({ account: { id: 'acct', name: 'Alice' } });
    await expect(client(shared, { token: 'k', fetch }).me.get()).resolves.toEqual({ id: 'acct', name: 'Alice' });
  });

  test("without an `account`, an operation on identify's request answers its derived defaults to both", async () => {
    const { fetch } = fakeFetch(fakeProvider(shared, { key: 'k' }));
    await expect(finishConnect(shared, { secret: { apiKey: 'k' }, fetch })).resolves.toMatchObject({ account: { id: 'kit-1', name: 'kit-1' } });
    await expect(client(shared, { token: 'k', fetch }).me.get()).resolves.toEqual({ id: 'kit-1', name: 'kit-1' });
  });

  test("the app's answer on identify's request wins over the derived one, and `account` wins at its own keys", async () => {
    const { fetch } = fakeFetch(fakeProvider(shared, { key: 'k', account: { id: 'acct', name: 'Alice' }, operations: { 'me.get': () => ({ id: 'own', plan: 'pro' }) } }));
    await expect(finishConnect(shared, { secret: { apiKey: 'k' }, fetch })).resolves.toMatchObject({ account: { id: 'acct', name: 'Alice' } });
    await expect(client(shared, { token: 'k', fetch }).json('/me')).resolves.toEqual({ id: 'acct', name: 'Alice', plan: 'pro' });
  });

  test('`expiresIn` sets the token answers\' `expires_in`', async () => {
    const values = { accountId: 'acc', clientId: 'c' };
    const { fetch } = fakeFetch(fakeProvider(zoom, { key: 'k', values, expiresIn: 30 }));
    const { expiresAt } = await requestToken(zoom, { secret: { clientSecret: 'k' }, values, fetch });
    expect(Number(expiresAt) - Date.now()).toBeLessThanOrEqual(30_000);
    const oauth = fakeFetch(fakeProvider(linear, { key: 'k', expiresIn: 30 }));
    const start = await startConnect(linear, { clientId: 'kit-client', redirectUri: 'https://app.example.test/callback', state: 's' });
    await oauth.fetch(start.url, { redirect: 'manual' });
    const { grant } = await exchangeCode(linear, { clientId: 'kit-client', clientSecret: 'kit-secret' },
      { code: 'kit-code', redirectUri: 'https://app.example.test/callback', codeVerifier: start.codeVerifier, fetch: oauth.fetch });
    expect(Date.parse(grant.expiresAt ?? '') - Date.now()).toBeLessThanOrEqual(30_000);
  });
});

describe('a declaration naming an object key', () => {
  test('a delivery id path through `__proto__` is written as an own key, never onto the prototype', async () => {
    const webhook = { kind: 'hmac', header: 'x-sig', deliveryId: { body: ['__proto__.polluted'] } } as const;
    const { request } = fakeDelivery(webhook, { url: 'https://app.example.test/hook' });
    expect([({} as Record<string, unknown>).polluted, await request.text()]).toEqual([undefined, '{"__proto__":{"polluted":"kit-delivery"}}']);
  });

  test('an operation named like an object method is derived, never answered by the method', async () => {
    const odd = defineProvider({ id: 'odd', name: 'Odd', fields: [{ name: 'apiKey', title: 'Key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.odd.test' }, operations: { toString: { path: '/x', result: { a: 'string' } } } });
    const { fetch } = fakeFetch(fakeProvider(odd, { key: 'k' }));
    expect(await (await fetch('https://api.odd.test/x', { headers: { authorization: 'Bearer k' } })).json()).toEqual({ a: 'kit-1' });
  });
});

describe("the fake's authorize step", () => {
  const client = { clientId: 'kit-client', clientSecret: 'kit-secret' };
  const redirectUri = 'https://app.example.test/callback';
  /** The browser's visit: the authorize URL, then the code and state the fake sends back. */
  const authorize = async (fetch: typeof globalThis.fetch, url: string) => {
    const response = await fetch(url, { redirect: 'manual' });
    const back = new URL(response.headers.get('location') ?? 'https://none.test');
    return { status: response.status, to: `${back.origin}${back.pathname}`, code: back.searchParams.get('code'), state: back.searchParams.get('state') };
  };
  const connect = async (codeVerifier: string | undefined, uri = redirectUri) => {
    const { fetch } = fakeFetch(fakeProvider(linear, { key: 'k' }));
    const start = await startConnect(linear, { clientId: 'kit-client', redirectUri, state: 'kit-state' });
    expect(await authorize(fetch, start.url)).toEqual({ status: 302, to: redirectUri, code: 'kit-code', state: 'kit-state' });
    return { fetch, start, finish: () => finishConnect(linear, { client, code: 'kit-code', redirectUri: uri,
      codeVerifier: codeVerifier ?? start.codeVerifier, fetch, onRevokeFailed: () => undefined }) };
  };
  const refused = new ProviderHttpError('rejected', 400, 'invalid_grant');

  test('the authorize URL answers the redirect URI with the code and state, and the code is granted once', async () => {
    const { finish } = await connect(undefined);
    await expect(finish()).resolves.toMatchObject({ secret: { accessToken: 'k' } });
    await expect(finish()).rejects.toEqual(refused);
  });

  test('a verifier that is not the challenge\'s, or another redirect URI, is refused', async () => {
    await expect((await connect('kit-other-verifier-kit-other-verifier-kit-other')).finish()).rejects.toEqual(refused);
    await expect((await connect(undefined, 'https://app.example.test/other')).finish()).rejects.toEqual(refused);
  });

  test("each grant's refresh token is bound to its own callback, on an entry whose refresh repeats it: two grants, four refreshes, two refused", async () => {
    const repeating = defineProvider({ id: 'repeating', name: 'Repeating', scopes: { default: [] },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.repeating.test/authorize', tokenUrl: 'https://id.repeating.test/token', repeat: ['redirect_uri'] }],
      http: { baseUrl: 'https://api.repeating.test' }, identify: { request: { path: '/me' }, id: 'id' } });
    const http = fakeFetch(fakeProvider(repeating, { key: 'k' }));
    const grants: [refreshToken: string, redirectUri: string][] = [];
    for (const callback of ['https://one.example.test/callback', 'https://two.example.test/callback']) {
      const begun = await startConnect(repeating, { clientId: 'kit-client', redirectUri: callback, state: 's' });
      const { code } = await authorize(http.fetch, begun.url);
      const { secret } = await finishConnect(repeating, { client, code: code ?? '', codeVerifier: begun.codeVerifier, redirectUri: callback, fetch: http.fetch, onRevokeFailed: () => undefined });
      grants.push([secret.refreshToken ?? '', callback]);
    }
    const refreshed = (refreshToken: string, redirectUri: string) => refreshGrant(repeating, client, refreshToken, { redirectUri, fetch: http.fetch })
      .then(() => 'refreshed', (error: unknown) => (error instanceof GrantRevoked ? 'revoked' : String(error)));
    const [[first, one], [second, two]] = grants as [[string, string], [string, string]];
    expect(await Promise.all([refreshed(first, one), refreshed(second, two), refreshed(first, two), refreshed(second, one)]))
      .toEqual(['refreshed', 'refreshed', 'revoked', 'revoked']);
  });

  test("a revoke the client signs is accepted for each refresh token the fake issued: two grants, two revokes, both done", async () => {
    const signing = defineProvider({ id: 'signing', name: 'Signing', scopes: { default: [] },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.signing.test/authorize', tokenUrl: 'https://id.signing.test/token' }],
      revoke: { client: { url: 'https://id.signing.test/revoke', token: 'refresh', body: { token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' } } },
      http: { baseUrl: 'https://api.signing.test' }, identify: { request: { path: '/me' }, id: 'id' } });
    const http = fakeFetch(fakeProvider(signing, { key: 'k' }));
    const grants: Grant[] = [];
    for (const state of ['a', 'b']) {
      const begun = await startConnect(signing, { clientId: 'kit-client', redirectUri, state });
      const { code } = await authorize(http.fetch, begun.url);
      grants.push((await finishConnect(signing, { client, code: code ?? '', codeVerifier: begun.codeVerifier, redirectUri, fetch: http.fetch, onRevokeFailed: () => undefined })).secret);
    }
    const revoked = (grant: Grant) => revokeGrant(signing, { ...grant, client, fetch: http.fetch }).then(() => 'done', (error: unknown) => String(error));
    expect([grants.map(grant => grant.refreshToken), await Promise.all(grants.map(revoked))]).toEqual([['kit-refresh', 'kit-refresh-2'], ['done', 'done']]);
  });

  test('each authorization issues its own code, granted once to its own verifier', async () => {
    const { fetch } = fakeFetch(fakeProvider(linear, { key: 'k' }));
    const first = await startConnect(linear, { clientId: 'kit-client', redirectUri, state: 'kit-a' });
    const second = await startConnect(linear, { clientId: 'kit-client', redirectUri, state: 'kit-b' });
    const codes = [(await authorize(fetch, first.url)).code ?? '', (await authorize(fetch, second.url)).code ?? ''];
    expect(codes).toEqual(['kit-code', 'kit-code-2']);
    const finish = (code: string, codeVerifier: string | undefined) => finishConnect(linear, { client, code, redirectUri, codeVerifier, fetch, onRevokeFailed: () => undefined });
    await expect(finish(codes[0] ?? '', second.codeVerifier)).rejects.toEqual(refused);
    await expect(finish(codes[1] ?? '', second.codeVerifier)).resolves.toMatchObject({ secret: { accessToken: 'k' } });
    await expect(finish(codes[0] ?? '', first.codeVerifier)).resolves.toMatchObject({ secret: { accessToken: 'k' } });
    await expect(finish(codes[1] ?? '', second.codeVerifier)).rejects.toEqual(refused);
  });

  test('a spent code stays spent after another authorization', async () => {
    const { fetch, start, finish } = await connect(undefined);
    await expect(finish()).resolves.toMatchObject({ secret: { accessToken: 'k' } });
    expect((await authorize(fetch, start.url)).code).toBe('kit-code-2');
    await expect(finish()).rejects.toEqual(refused);
  });

  test('a refresh grant that names a code leaves that code pending: only its own exchange spends it', async () => {
    const { fetch, finish } = await connect(undefined);
    const body = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: 'kit-refresh', code: 'kit-code', client_id: 'kit-client', client_secret: 'kit-secret' });
    expect((await fetch('https://api.linear.app/oauth/token', { method: 'POST', body })).status).toBe(200);
    await expect(finish()).resolves.toMatchObject({ secret: { accessToken: 'k' } });
  });

  test('a code with no authorize before it is refused', async () => {
    const { fetch } = fakeFetch(fakeProvider(linear, { key: 'k' }));
    await expect(exchangeCode(linear, client, { code: 'kit-code', redirectUri, codeVerifier: 'kit-verifier', fetch })).rejects.toEqual(refused);
  });

  test('an authorize request for another client, with no redirect URI or one that is no URL, with no S256 challenge, or for other scopes than the entry asks, is 400 invalid_request', async () => {
    const { fetch } = fakeFetch(fakeProvider(linear, { key: 'k' }));
    const { url } = await startConnect(linear, { clientId: 'kit-client', redirectUri, state: 'kit-state' });
    const changed = (name: string, value?: string) => { const next = new URL(url);
      if (value === undefined) next.searchParams.delete(name); else next.searchParams.set(name, value); return next.href; };
    for (const sent of [changed('client_id', 'other'), changed('redirect_uri'), changed('redirect_uri', 'not a url'), changed('code_challenge'),
      changed('code_challenge_method', 'plain'), changed('scope'), changed('scope', 'read')]) {
      const response = await fetch(sent, { redirect: 'manual' });
      expect([response.status, await response.json()]).toEqual([400, { error: 'invalid_request' }]);
    }
  });

  test('Slack and AWeber, with PKCE off, still connect', async () => {
    for (const entry of [slack, aweber]) {
      const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k', values: kitValues(entry) }));
      const start = await startConnect(entry, { clientId: 'kit-client', redirectUri, state: 'kit-state' });
      const { code } = await authorize(fetch, start.url);
      await expect(finishConnect(entry, { client, code: code ?? '', redirectUri, fetch, onRevokeFailed: () => undefined }))
        .resolves.toMatchObject({ secret: { accessToken: 'k' } });
    }
  });
});

describe('fakeDelivery', () => {
  const url = 'https://app.example.test/webhooks/kit';
  /** What an app's route hands the engine: the request's own bytes, one changed when `tamper` says so. */
  const received = async (request: Request, tamper = false) => {
    const rawBody = new Uint8Array(await request.clone().arrayBuffer());
    if (tamper) rawBody[1] = (rawBody[1] ?? 0) ^ 1;
    return { method: request.method, url: request.url, headers: request.headers, rawBody };
  };
  const ts = { header: 'x-ts' } as const;
  const webhooks: [string, Webhook][] = [
    ['hmac', { kind: 'hmac', header: 'x-sig' }],
    ['hmac, a prefix', { kind: 'hmac', header: 'x-sig', prefix: 'sha256=' }],
    ['hmac, base64', { kind: 'hmac', header: 'x-sig', encoding: 'base64' }],
    ['hmac, SHA-1', { kind: 'hmac', header: 'x-sig', hash: 'sha1' }],
    ['hmac, a base64 secret', { kind: 'hmac', header: 'x-sig', secret: 'base64' }],
    ['hmac, a hex secret', { kind: 'hmac', header: 'x-sig', secret: 'hex', signed: '{timestamp}{body}', timestamp: ts }],
    ['hmac, a part', { kind: 'hmac', header: 'x-sig', part: 'v1' }],
    ['hmac, a part and its timestamp', { kind: 'hmac', header: 'x-sig', part: 'v1', signed: '{timestamp}.{body}', timestamp: { part: 't' } }],
    ['hmac, pieces split on `;`', { kind: 'hmac', header: 'x-sig', part: 'h1', between: ';', signed: '{timestamp}:{body}', timestamp: { part: 'ts' } }],
    ['hmac, a bare list split on a space', { kind: 'hmac', header: 'x-sig', between: ' ', prefix: 'sha256=' }],
    ['hmac, a timestamp in seconds', { kind: 'hmac', header: 'x-sig', signed: 'v0:{timestamp}:{body}', prefix: 'v0=', timestamp: ts }],
    ['hmac, a timestamp in milliseconds', { kind: 'hmac', header: 'x-sig', signed: '{timestamp}:{body}', timestamp: { ...ts, unit: 'epochMs' } }],
    ['hmac, an ISO 8601 timestamp', { kind: 'hmac', header: 'x-sig', signed: '{timestamp}{body}', timestamp: { ...ts, unit: 'iso8601' } }],
    ['hmac, the method and URL signed', { kind: 'hmac', header: 'x-sig', signed: '{method}{url}{body}' }],
    ['ed25519', { kind: 'ed25519', header: 'x-sig', signed: '{timestamp}{body}', timestamp: ts }],
    ['standard', { kind: 'standard' }],
    ['standard, deduped on svix-id', { kind: 'standard', deliveryId: { header: 'svix-id' } }],
    ['token', { kind: 'token', header: 'x-token' }],
    ['basic', { kind: 'basic', deliveryId: { header: 'x-delivery' } }],
    ['hmac, an ISO 8601 time in the body', { kind: 'hmac', header: 'x-sig', timestamp: { path: 'meta.sent', unit: 'iso8601', toleranceSeconds: 60 } }],
    ['hmac, a time in milliseconds in the body', { kind: 'hmac', header: 'x-sig', timestamp: { path: 'webhookTimestamp', unit: 'epochMs' } }],
    ['ed25519, a time in seconds in the body', { kind: 'ed25519', header: 'x-sig', timestamp: { path: 'sent' } }],
    ['publicKey, RSA-SHA512 of the body', { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha512' }],
    ['publicKey, a key set and an ISO 8601 timestamp', { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', signed: '{timestamp}.{body}',
      timestamp: { ...ts, unit: 'iso8601' }, keyId: 'x-key-id' }],
    ['hmac, an HTTP-date header after the body', { kind: 'hmac', header: 'x-sig', signed: '{body}{timestamp}', timestamp: { header: 'x-ts', unit: 'httpDate' } }],
    ['publicKey, an HTTP-date timestamp', { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', signed: '{timestamp}.{body}',
      timestamp: { header: 'x-ts', unit: 'httpDate' } }],
  ];

  test('a body timestamp is written at its path in its unit, over what the body holds there, before the body is signed', async () => {
    const at = Date.UTC(2026, 10, 29, 9, 30, 15, 250);
    const bodies = await Promise.all(([[{ path: 'meta.sent', unit: 'iso8601' }, '2026-11-29T09:30:15.250Z'], [{ path: 'webhookTimestamp', unit: 'epochMs' }, at],
      [{ path: 'sent' }, Math.floor(at / 1000)]] as const).map(async ([timestamp, value]) => {
      const { request } = fakeDelivery({ kind: 'hmac', header: 'x-sig', timestamp }, { url, at, body: { sent: 'old', meta: { sent: 'old' }, kit: true } });
      return [JSON.parse(await request.text()) as unknown, value];
    }));
    expect(bodies.map(([body]) => body)).toEqual([{ sent: 'old', meta: { sent: '2026-11-29T09:30:15.250Z' }, kit: true },
      { sent: 'old', meta: { sent: 'old' }, kit: true, webhookTimestamp: at }, { sent: Math.floor(at / 1000), meta: { sent: 'old' }, kit: true }]);
  });

  test.each(webhooks)('%s: accepted, refused tampered or past the tolerance', async (_name, webhook) => {
    const { secret, request } = fakeDelivery(webhook, { url, body: { event: 'é' } });
    expect(verifyWebhook(webhook, await received(request), secret)).toBe(true);
    // A body that is not signed (a token, Basic) is refused only for another secret.
    const signsBody = webhook.kind !== 'token' && webhook.kind !== 'basic';
    expect(verifyWebhook(webhook, await received(request, signsBody), signsBody ? secret : `${secret}x`)).toBe(false);
    if (webhook.kind === 'standard' || 'timestamp' in webhook) {
      const old = fakeDelivery(webhook, { url, at: Date.now() - 400_000 });
      expect(verifyWebhook(webhook, await received(old.request), old.secret)).toBe(false);
    }
  });

  test("publicKey: the kit's RSA key, the same on every call, as SPKI PEM, or with `keyId` in a key set under `kit-key` beside a decoy of another type", async () => {
    const one = fakeDelivery({ kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha512' }, { url });
    const again = fakeDelivery({ kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256' }, { url });
    const key = createPublicKey(one.secret);
    expect([one.secret === again.secret, /^-----BEGIN PUBLIC KEY-----\n/u.test(one.secret), key.asymmetricKeyType, key.asymmetricKeyDetails?.modulusLength])
      .toEqual([true, true, 'rsa', 2048]);
    const webhook = { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', keyId: 'x-key-id' } as const;
    const { secret, request } = fakeDelivery(webhook, { url });
    const { keys } = JSON.parse(secret) as { keys: { kid: string; kty: string; n?: string }[] };
    expect([request.headers.get('x-key-id'), keys.map(({ kid, kty }) => [kid, kty]), keys.find(({ kid }) => kid === 'kit-key')?.n])
      .toEqual(['kit-key', [['kit-decoy', 'OKP'], ['kit-key', 'RSA']], key.export({ format: 'jwk' }).n]);
    // Under any other id, the delivery verifies nothing.
    request.headers.set('x-key-id', 'kit-decoy');
    expect(verifyWebhook(webhook, await received(request), secret)).toBe(false);
  });

  test('an unchecked timestamp, in a header or a part: what fakeDelivery signs verifies now and a year old, tampered refused', async () => {
    for (const webhook of [{ kind: 'hmac', header: 'x-sig', signed: '{timestamp}{body}', timestamp: { header: 'x-ts', unchecked: true } },
      { kind: 'hmac', header: 'x-sig', part: 'v1', signed: '{timestamp}.{body}', timestamp: { part: 't', unchecked: true } }] as const) {
      for (const at of [Date.now(), Date.now() - 365 * 24 * 3600 * 1000]) {
        const { secret, request } = fakeDelivery(webhook, { url, at });
        expect(verifyWebhook(webhook, await received(request), secret)).toBe(true);
        expect(verifyWebhook(webhook, await received(request, true), secret)).toBe(false);
      }
    }
  });

  test('with `between`, the pieces are joined by it and a wrong signature comes first: the right one alone verifies', async () => {
    for (const webhook of [{ kind: 'hmac', header: 'x-sig', part: 'h1', between: ';', signed: '{timestamp}:{body}', timestamp: { part: 'ts' } },
      { kind: 'hmac', header: 'x-sig', between: ',' }] as const) {
      const { secret, request } = fakeDelivery(webhook, { url });
      const pieces = (request.headers.get('x-sig') ?? '').split(webhook.between);
      expect(pieces).toHaveLength(webhook.between === ';' ? 3 : 2);
      const alone = async (piece: string) => {
        const headers = new Headers(request.headers);
        headers.set('x-sig', [...pieces.filter(one => one.startsWith('ts=')), piece].join(webhook.between));
        return verifyWebhook(webhook, { ...await received(request), headers }, secret);
      };
      expect(await Promise.all(pieces.filter(one => !one.startsWith('ts=')).map(alone))).toEqual([false, true]);
    }
  });

  test('a delivery id is `kit-delivery`, at each body path or in the header the webhook names', async () => {
    for (const webhook of [{ kind: 'hmac', header: 'x-sig', deliveryId: { body: ['data.id', 'event'] } }, { kind: 'basic', deliveryId: { header: 'x-delivery' } },
      { kind: 'standard', deliveryId: { header: 'webhook-id' } }] as const) {
      const { request } = fakeDelivery(webhook, { url, body: { data: { other: 1 } } });
      expect(deliveryId(webhook, await received(request))).toBe(webhook.deliveryId.header === undefined ? 'kit-delivery:kit-delivery' : 'kit-delivery');
    }
  });

  // A header echo whose handshake is told apart by another header's value, as an entry may declare one.
  const headerKind: Webhook = { kind: 'token', header: 'x-token', challenge: { when: { header: 'x-kind', equals: 'check' }, echo: { header: 'x-check' }, text: true } };
  test.each([['slack', slack.webhook], ['discord', discord.webhook], ['fellow', fellow.webhook], ['front', front.webhook], ['nylas', nylas.webhook],
    ['a header condition', headerKind]] as const)(
    "%s's challenge is answered", async (_id, webhook) => {
      const { secret, request } = fakeDelivery(webhook, { url, challenge: true });
      const answer = challengeAnswer(webhook, await received(request), secret);
      expect(answer?.status).toBe(200);
      expect(await answer?.text()).toMatch(/kit-challenge|"type":1/u);
    });

  // A value among `in` that the field's other comparisons also hold; a condition on the header that supplies the echo.
  test.each([
    [{ kind: 'token', header: 'x-token', challenge: { when: { path: 'type', in: ['sync', 'check-ping'], startsWith: 'check' }, echo: 'challenge' } }, '{"challenge":"kit-challenge"}'],
    [{ kind: 'token', header: 'x-token', challenge: { when: { header: 'x-check', equals: 'ping' }, echo: { header: 'x-check' }, text: true } }, 'ping'],
    // On the header that supplies the echo, the value among `in` the engine can echo, whichever comes first.
    [{ kind: 'token', header: 'x-token', challenge: { when: { header: 'x-check', in: ['kit challenge', 'kit-challenge'], startsWith: 'kit' }, echo: { header: 'x-check' }, text: true } }, 'kit-challenge'],
    [{ kind: 'token', header: 'x-token', challenge: { when: { header: 'x-check', in: ['kit-challenge', 'kit challenge'], startsWith: 'kit' }, echo: { header: 'x-check' }, text: true } }, 'kit-challenge'],
  ] as const satisfies readonly (readonly [Webhook, string])[])('a challenge whose `when` is %j is answered', async (webhook, expected) => {
    const { secret, request } = fakeDelivery(webhook, { url, challenge: true });
    expect(await challengeAnswer(webhook, await received(request), secret)?.text()).toBe(expected);
  });
});

test("the derived fake checks a templated header as the engine fills it: a plain one everywhere, a saved one on operations alone", async () => {
  const entry = defineProvider({ id: 'tenanted', name: 'Tenanted', fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiSecret', title: 'Secret', secret: true }],
    auth: [{ kind: 'key', send: { header: 'api-secret' } }], save: { tenantId: 'tenant' }, identify: { request: { path: '/me' } },
    http: { baseUrl: 'https://api.tenanted.test', headers: { 'api-key': '{apiKey}', 'x-tenant': '{tenantId}' } },
    operations: { 'items.list': { docs: 'https://tenanted.test/docs', path: '/items' } } });
  const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k', values: { apiKey: 'plain' } }));
  const call = (path: string, headers: Record<string, string>) => fetch(`https://api.tenanted.test${path}`, { headers: { 'api-secret': 'k', ...headers } }).then(answer => answer.status);
  expect(await Promise.all([call('/me', { 'api-key': 'plain' }), call('/me', { 'api-key': 'plain', 'x-tenant': 'kit-tenantId' }), call('/me', { 'api-key': 'other' }),
    call('/items', { 'api-key': 'plain', 'x-tenant': 'kit-tenantId' }), call('/items', { 'api-key': 'plain' }), call('/items', { 'api-key': 'plain', 'x-tenant': 'evil' })]))
    .toEqual([200, 200, 401, 200, 401, 401]);
});

test("the derived fake compares a templated header as `Headers` sends it: a plain value's outer spaces trimmed", async () => {
  const entry = defineProvider({ id: 'spaced', name: 'Spaced', fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiSecret', title: 'Secret', secret: true }],
    auth: [{ kind: 'key', send: { header: 'api-secret' } }], identify: { request: { path: '/me' } },
    http: { baseUrl: 'https://api.spaced.test', headers: { 'api-key': '{apiKey}' } } });
  const values = { apiKey: ' local ' };
  const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k', values }));
  const { account } = await finishConnect(entry, { secret: { apiSecret: 'k' }, values, fetch });
  expect(account).toBeNull();
  expect(await fetch('https://api.spaced.test/me', { headers: { 'api-secret': 'k', 'api-key': 'other' } }).then(answer => answer.status)).toBe(401);
});

test("the derived fake checks a token sign-in's token request for its plain templated header, and refuses a saved one there", async () => {
  const entry = defineProvider({ id: 'tokened', name: 'Tokened', fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiSecret', title: 'Secret', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://api.tokened.test/token', body: { secret: '{apiSecret}' } } }], save: { tenantId: 'tenant' },
    identify: { request: { path: '/me' } }, http: { baseUrl: 'https://api.tokened.test', headers: { 'api-key': '{apiKey}', 'x-tenant': '{tenantId}' } } });
  const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k', values: { apiKey: 'plain' } }));
  expect(await tokenSource(entry, { secret: { apiSecret: 'k' }, values: { apiKey: 'plain' }, fetch })()).toBe('kit-token');
  const post = (headers: Record<string, string>) => fetch('https://api.tokened.test/token', { method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', ...headers }, body: new URLSearchParams({ secret: 'k' }) }).then(answer => answer.status);
  expect(await Promise.all([post({ 'api-key': 'plain' }), post({}), post({ 'api-key': 'other' }), post({ 'api-key': 'plain', 'x-tenant': 'kit-tenantId' })]))
    .toEqual([200, 400, 400, 400]);
});

test("the derived fake refuses a saved header on the token request when the token answer itself makes that value", async () => {
  const entry = defineProvider({ id: 'tokened', name: 'Tokened', fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiSecret', title: 'Secret', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://api.tokened.test/token', body: { secret: '{apiSecret}' } } }], save: { tenantId: 'tokenAnswer.tenant' },
    identify: { request: { path: '/me' } }, http: { baseUrl: 'https://api.tokened.test', headers: { 'api-key': '{apiKey}', 'x-tenant': '{tenantId}' } } });
  const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k', values: { apiKey: 'plain' } }));
  const post = (headers: Record<string, string>) => fetch('https://api.tokened.test/token', { method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', ...headers }, body: new URLSearchParams({ secret: 'k' }) }).then(answer => answer.status);
  expect(await Promise.all([post({ 'api-key': 'plain' }), post({}), post({ 'api-key': 'other' }), post({ 'api-key': 'plain', 'x-tenant': 'kit-tenant' })]))
    .toEqual([200, 400, 400, 400]);
});

test('the derived fake checks a saved header on a GraphQL operation, never on identify\'s query', async () => {
  const me = 'query Me { me { id tenant } }';
  const entry = defineProvider({ id: 'tenanted', name: 'Tenanted', auth: [{ kind: 'key' }], save: { tenantId: 'data.me.tenant' },
    identify: { request: { graphql: me }, id: 'data.me.id' }, http: { baseUrl: 'https://api.tenanted.test/graphql', headers: { 'x-tenant': '{tenantId}' } },
    operations: { items: { docs: 'https://tenanted.test/docs', graphql: 'query Items { items { id } }' } } });
  const { fetch } = fakeFetch(fakeProvider(entry, { key: 'k' }));
  const call = (query: string, headers: Record<string, string>) => fetch('https://api.tenanted.test/graphql',
    { method: 'POST', headers: { authorization: 'Bearer k', 'content-type': 'application/json', ...headers }, body: JSON.stringify({ query }) }).then(answer => answer.status);
  expect(await Promise.all([call(me, {}), call(entry.operations.items.graphql, { 'x-tenant': 'kit-tenantId' }), call(entry.operations.items.graphql, {}),
    call(entry.operations.items.graphql, { 'x-tenant': 'evil' })])).toEqual([200, 200, 401, 401]);
});

test('fakeDelivery with `challenge` on an `each` webhook makes the handshake, never a list of events', async () => {
  for (const each of [true, 'events'] as const) {
    const webhook = { kind: 'hmac', header: 'x-sig', deliveryId: { each, body: ['id'] },
      challenge: { when: { path: 'type', equals: 'url_verification' }, echo: 'challenge' } } as const;
    const { request } = fakeDelivery(webhook, { url: 'https://app.example.test/webhooks', challenge: true });
    expect(JSON.parse(await request.text())).toEqual({ type: 'url_verification', challenge: 'kit-challenge' });
  }
});

test('fakeDelivery writes a list of two events where `deliveryId.each` says, each with its own id, signed as declared', async () => {
  for (const webhook of [{ kind: 'hmac', header: 'x-sig', deliveryId: { each: 'events', body: ['id'] } },
    { kind: 'hmac', header: 'x-sig', prefix: 'sha256=', deliveryId: { each: true, body: ['event.id'] } }] as const) {
    const { secret, request } = fakeDelivery(webhook, { url: 'https://app.example.test/webhooks', body: { kit: true } });
    const delivery = { method: 'POST', url: request.url, headers: request.headers, rawBody: new Uint8Array(await request.arrayBuffer()) };
    expect([verifyWebhook(webhook, delivery, secret), eventIds(webhook, delivery)]).toEqual([true, ['kit-delivery-1', 'kit-delivery-2']]);
  }
});

test('a value the callback carries comes back on the authorize redirect, and identify answers only on the base it fills', async () => {
  const realm = defineProvider({ id: 'realm', name: 'Realm', auth: [{ kind: 'oauth2', authorizeUrl: 'https://realm.test/authorize',
    tokenUrl: 'https://realm.test/token' }], scopes: { default: [] }, save: { realmId: 'callback.realmId' },
    http: { baseUrl: 'https://api.realm.test/v3/company/{realmId}' }, identify: { request: { path: '/query' }, id: 'callback.realmId', name: 'name' } });
  expect(kitValues(realm)).toEqual({ realmId: 'kit-realmId' });
  const { fetch } = fakeFetch(fakeProvider(realm, { key: 'k' }));
  const redirectUri = 'https://app.test/cb';
  const start = await startConnect(realm, { clientId: 'kit-client', redirectUri, state: 's' });
  const back = new URL((await fetch(start.url, { redirect: 'manual' })).headers.get('location') ?? '');
  expect(back.searchParams.get('realmId')).toBe('kit-realmId');
  await expect(finishConnect(realm, { client: { clientId: 'kit-client', clientSecret: 'kit-secret' }, code: back.searchParams.get('code') ?? '', redirectUri,
    codeVerifier: start.codeVerifier, callback: back.searchParams, fetch, onRevokeFailed: () => undefined }))
    .resolves.toMatchObject({ values: { realmId: 'kit-realmId' }, account: { id: 'kit-realmId', name: 'kit-name' } });
  const asked = (realmId: string) => fetch(`https://api.realm.test/v3/company/${realmId}/query`, { headers: { authorization: 'Bearer k' } });
  expect([(await asked('kit-realmId')).status, (await asked('other')).status]).toEqual([200, 403]);
});

describe("the fake and the app's own key (`{appKey}`)", () => {
  const keyed = defineProvider({ id: 'appkeyed', name: 'App keyed', fields: [{ name: 'grantToken', title: 'Grant token', secret: true }],
    auth: [{ kind: 'key', send: { header: 'x-grant' } }], http: { baseUrl: 'https://api.appkeyed.test', headers: { 'x-app-secret': '{appKey}' } },
    identify: { request: { path: '/self' }, id: 'id' }, operations: { 'items.list': { path: '/items', result: { id: 'string' } } } });
  const minted = defineProvider({ id: 'appminted', name: 'App minted', fields: [{ name: 'syncToken', title: 'Sync token', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://api.appminted.test/login', json: true, body: { password: '{syncToken}', devKey: '{appKey}' }, token: 'sessionId' },
      send: { header: 'sessionid' } }], http: { baseUrl: 'https://api.appminted.test' }, identify: { request: { path: '/me' }, id: 'id' } });

  test('it fills `{appKey}` with kit-app-key: identify, a call and a token request with it are answered, each without it refused', async () => {
    const { fetch } = fakeFetch(fakeProvider(keyed, { key: 'k' }));
    await expect(finishConnect(keyed, { secret: { grantToken: 'k' }, appKey: 'kit-app-key', fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
    await expect(client(keyed, { token: 'k', appKey: 'kit-app-key', fetch }).items.list()).resolves.toEqual({ id: 'kit-1' });
    await expect(finishConnect(keyed, { secret: { grantToken: 'k' }, appKey: 'other', fetch })).rejects.toMatchObject({ code: 'rejected', status: 401 });
    await expect(client(keyed, { token: 'k', appKey: 'other', fetch }).items.list()).rejects.toMatchObject({ code: 'rejected', status: 401 });
    const token = fakeFetch(fakeProvider(minted, { key: 'k' }));
    await expect(finishConnect(minted, { secret: { syncToken: 'k' }, appKey: 'kit-app-key', fetch: token.fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
    await expect(finishConnect(minted, { secret: { syncToken: 'k' }, appKey: 'other', fetch: token.fetch })).rejects.toMatchObject({ code: 'rejected' });
  });
});

describe("an OAuth 2 sign-in's `help`", () => {
  test('reaches the entry as declared, and no request: a connect, a refresh and a call on the fake send none of it', async () => {
    const help = 'Only an account\'s Managers and Owners can authorize it.';
    const helped = defineProvider({ id: 'helped', name: 'Helped', scopes: { default: [] },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.helped.test/authorize', tokenUrl: 'https://auth.helped.test/token', help }],
      http: { baseUrl: 'https://api.helped.test' }, identify: { request: { path: '/me' }, id: 'id' }, operations: { 'items.get': { path: '/items', result: { id: 'string' } } } });
    expect((JSON.parse(JSON.stringify(helped)) as Entry).auth[0]).toMatchObject({ help });
    const { fetch, calls } = fakeFetch(fakeProvider(helped, { key: 'k' }));
    const start = await startConnect(helped, { clientId: 'kit-client', redirectUri: 'https://app.test/cb', state: 's' });
    const back = new URL((await fetch(start.url, { redirect: 'manual' })).headers.get('location') ?? '');
    const app = { clientId: 'kit-client', clientSecret: 'kit-secret' };
    await finishConnect(helped, { client: app, code: back.searchParams.get('code') ?? '', redirectUri: 'https://app.test/cb', codeVerifier: start.codeVerifier, fetch,
      onRevokeFailed: () => undefined });
    await refreshGrant(helped, app, 'kit-refresh', { fetch });
    await client(helped, { token: 'k', fetch }).items.get();
    expect([calls.length, JSON.stringify(calls).includes('Managers'), start.url.includes('Managers')]).toEqual([5, false, false]);
  });
});

describe("the fake's code route and an entry's `exchangeParams`", () => {
  test('an exchange carrying each declared value is granted; one lacking or changing it is 400 invalid_request', async () => {
    const expiring = defineProvider({ id: 'expiring', name: 'Expiring', scopes: { default: [] },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.expiring.test/authorize', tokenUrl: 'https://auth.expiring.test/token', exchangeParams: { expiring: '1' } }],
      http: { baseUrl: 'https://api.expiring.test' } });
    const app = { clientId: 'kit-client', clientSecret: 'kit-secret' };
    const grant = async (entry: Entry) => {
      const { fetch } = fakeFetch(fakeProvider(expiring, { key: 'k' }));
      const start = await startConnect(entry, { clientId: 'kit-client', redirectUri: 'https://app.test/cb', state: 's' });
      if (start.kind !== 'redirect') throw new Error('an OAuth 2 sign-in starts with a redirect');
      const back = new URL((await fetch(start.url, { redirect: 'manual' })).headers.get('location') ?? '');
      return exchangeCode(entry, app, { code: back.searchParams.get('code') ?? '', redirectUri: 'https://app.test/cb', codeVerifier: start.codeVerifier, fetch })
        .then(() => 'granted', (error: unknown) => (error instanceof ProviderHttpError ? [error.status, error.detail] : String(error)));
    };
    expect(await grant(expiring)).toBe('granted');
    for (const exchangeParams of [{}, { expiring: '0' }]) {
      expect(await grant({ ...expiring, auth: [{ ...expiring.auth[0], exchangeParams }] })).toEqual([400, 'invalid_request']);
    }
  });
});
