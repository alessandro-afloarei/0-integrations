// What the sweep cannot show about the handler and the reference app over real sockets: their guards, each connect bound
// to one browser and one person, each connection to its owner, a failed delivery sent again, a token entry's one token,
// three refreshes at once, and the bridge. No answer of any case, and no value it keeps, holds a secret.
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer, request as send, type ServerResponse } from 'node:http';
import { connect, type AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defineProvider, signInWith, withScopes, type Entry } from '0-integrations/catalogue';
import { cronofy } from '0-integrations/catalogue/cronofy';
import { deputy } from '0-integrations/catalogue/deputy';
import { encharge } from '0-integrations/catalogue/encharge';
import { gitlab } from '0-integrations/catalogue/gitlab';
import { googledrive } from '0-integrations/catalogue/googledrive';
import { helpscout } from '0-integrations/catalogue/helpscout';
import { hubspot } from '0-integrations/catalogue/hubspot';
import { linear } from '0-integrations/catalogue/linear';
import { microsoft } from '0-integrations/catalogue/microsoft';
import { netlify } from '0-integrations/catalogue/netlify';
import { notion } from '0-integrations/catalogue/notion';
import { saleor } from '0-integrations/catalogue/saleor';
import { shipbob } from '0-integrations/catalogue/shipbob';
import { shopify } from '0-integrations/catalogue/shopify';
import { slack } from '0-integrations/catalogue/slack';
import { stripe } from '0-integrations/catalogue/stripe';
import { typeform } from '0-integrations/catalogue/typeform';
import { wix } from '0-integrations/catalogue/wix';
import { zoom } from '0-integrations/catalogue/zoom';
import { zoominfo } from '0-integrations/catalogue/zoominfo';
import { GrantRevoked, ProviderHttpError } from '0-integrations/errors';
import { integrations, type Owner } from '0-integrations/handler';
import { graphMailbox } from '0-integrations/microsoft';
import { ConnectionList } from '0-integrations/react';
import { connectKey, disconnect, listConnections, listProviders, readLanding, wordsFor } from '0-integrations/screen';
import { slackClient } from '0-integrations/slack';
import { fakeSlack } from '0-integrations/slack/fake';
import type { Checkpoint } from '0-integrations/sync';
import { fakeDelivery, fakeProvider, kitValues } from '0-integrations/testing';
import { keySource } from '0-integrations/vault';
import { bridge } from '../examples/reference-app/app.js';
import { callBack, connectOAuth, GOOD_KEY, keyConnect, KIT_USER, listedRow, nearExpiry, openApp, outcome, postStart, sampleArgs, secretOf, sentFor, type App } from './support/derive.js';
import { loopbackFetch, openWorld, type World } from './support/world.js';

let world: World;
const apps: App[] = [];
beforeEach(async () => { world = await openWorld(); });
afterEach(async () => {
  try {
    // The kit's keys, tokens and client secret, and every code and verifier the world was sent: in no answer and no value
    // the app kept in its keys store (a connect in flight among them), in any form.
    const sent = world.seen.flatMap(call => [...new URLSearchParams(call.body), ...new URL(call.url).searchParams])
      .filter(([name]) => name === 'code' || name === 'code_verifier').map(([, value]) => value);
    const answers = apps.flatMap(app => [...app.answers, ...app.added.map(([key, value]) => `${key} ${value}`), JSON.stringify(app.events)]).join('\n');
    for (const secret of [GOOD_KEY, 'kit-key-a', 'kit-key-b', 'kit-token', 'kit-refresh', 'kit-secret', ...sent]) {
      for (const form of [secret, Buffer.from(secret).toString('base64'), Buffer.from(secret).toString('hex')]) expect(answers).not.toContain(form);
    }
  } finally { await Promise.all([world.close(), ...apps.splice(0).map(app => app.close())]); }
});
// Every app here keeps its keys on the run's Redis when it has one: the handler's own flow (a connect, a replayed callback,
// a delivery seen once, refreshes under the lock) on the Redis adapter, its store on Postgres or memory as the sweep's.
const open = async (...[entries, options]: Parameters<typeof openApp> extends [World, ...infer R] ? R : never) => {
  const app = await openApp(world, entries, { ...options, keysOnRedis: true });
  apps.push(app);
  return app;
};
const asked = (part: string) => world.seen.filter(call => call.url.includes(part) || call.body.includes(part)).length;
/** Another person of the app's person's tenant, as the suite's session header names them. */
const other = (app: App): Owner => ({ tenantId: app.owner.tenantId, ownerId: 'kit-other' });
const as = ({ tenantId, ownerId }: Owner) => ({ [KIT_USER]: `${tenantId}:${ownerId}` });
const landing = (answer: Response) => answer.headers.get('location');
const linearKey = signInWith(linear, 'key');

const hooked = defineProvider({ id: 'hooked', name: 'Hooked', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.hooked.test' }, webhook: { kind: 'hmac', header: 'x-sig', deliveryId: { header: 'x-id' } } });
const HOOKED_SECRET = fakeDelivery(hooked.webhook, { url: 'https://kit.test' }).secret;
const stored = defineProvider({ id: 'stored', name: 'Stored', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.stored.test/v1' }, identify: { request: { path: '/bucket' } },
  operations: {
    'objects.create': { method: 'POST', kind: 'write', path: '/object/{bucket}/{path}', result: { Key: 'string' },
      params: { bucket: { in: 'path', type: 'string', required: true }, path: { in: 'path', type: 'string', required: true, segments: true },
        file: { in: 'body', type: 'bytes', required: true } } },
    'objects.download': { path: '/object/authenticated/{bucket}/{path}', result: 'bytes',
      params: { bucket: { in: 'path', type: 'string', required: true }, path: { in: 'path', type: 'string', required: true, segments: true } } },
  } });
const connectStored = async (app: App, owner = app.owner) =>
  (await outcome(await app.send('POST', '/integrations/connect/stored', { secret: { apiKey: GOOD_KEY } }, as(owner)))).connection ?? '';

test('a start, a key connect and a delete from any other origin are 403, before the session is read or anything sent, kept or removed', async () => {
  world.serve([...fakeProvider(linear, { key: GOOD_KEY }), ...fakeProvider(stored, { key: GOOD_KEY })]);
  const app = await open([linear, stored]);
  const connection = await connectStored(app);
  const counts = async () => [world.seen.length, app.added.length, app.origins.length, (await app.store.connections.list(app.owner.tenantId, app.owner.ownerId)).length];
  const before = await counts();
  const { port } = new URL(app.url);
  for (const origin of [null, 'null', 'https://evil.test', `https://127.0.0.1:${port}`, 'http://127.0.0.1:1', `http://localhost:${port}`, `${app.url}, ${app.url}`]) {
    for (const [method, path, body] of [['POST', '/integrations/connect/linear'], ['POST', '/integrations/connect/stored', { secret: { apiKey: GOOD_KEY } }],
      ['DELETE', `/integrations/connections/${connection}`]] as const) {
      const answer = await app.send(method, path, body, { origin });
      expect([origin, path, answer.status, await answer.json()]).toEqual([origin, path, 403, { error: 'origin_refused' }]);
    }
  }
  expect(await counts()).toEqual(before);
});

test("a state is one browser's and used once: another browser's cookie spends it unexchanged, and a replay exchanges nothing", async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY }));
  const app = await open([linear]);
  const begin = async () => {
    const start = await app.send('POST', '/integrations/connect/linear');
    const back = new URL((await world.fetch(start.headers.get('location') ?? '', { redirect: 'manual' })).headers.get('location') ?? '');
    return { back, cookie: start.headers.get('set-cookie')?.split(';')[0] ?? '' };
  };
  const [a, b] = [await begin(), await begin()];
  const land = async (url: URL, cookie: string) => landing(await callBack(app, linear, url, cookie));
  // B's state with A's cookie: a mismatch, and B's state is spent, so B's own callback is one too.
  expect([await land(b.back, a.cookie), await land(b.back, b.cookie), asked('grant_type=authorization_code')]).toEqual([`${app.url}/done?error=state_mismatch&provider=linear`,
    `${app.url}/done?error=state_mismatch&provider=linear`, 0]);
  expect([await land(a.back, a.cookie), await land(a.back, a.cookie), asked('grant_type=authorization_code')]).toEqual([
    expect.stringMatching(new RegExp(`^${app.url}/done\\?connected=[\\w-]+&provider=linear$`, 'u')), `${app.url}/done?error=state_mismatch&provider=linear`, 1]);
});

test("a form-post callback (ShipBob): the start's cookie crosses sites, the posted form connects, and without the cookie it is a mismatch, nothing sent", async () => {
  world.serve(fakeProvider(shipbob, { key: GOOD_KEY, values: kitValues(shipbob) }));
  const app = await open([shipbob]);
  const post = async (withCookie: boolean) => {
    const start = await app.send('POST', '/integrations/connect/shipbob');
    expect(start.headers.get('set-cookie')).toMatch(/^integrations-connect=[\w-]{43}; Secure; HttpOnly; Path=\/; SameSite=None$/u);
    const back = new URL((await world.fetch(start.headers.get('location') ?? '', { redirect: 'manual' })).headers.get('location') ?? '');
    const before = world.seen.length;
    const answer = await app.fetch(back.origin + back.pathname, { method: 'POST', body: back.search.slice(1), headers: {
      'content-type': 'application/x-www-form-urlencoded', ...withCookie && { cookie: start.headers.get('set-cookie')?.split(';')[0] ?? '' } } });
    return [landing(answer), world.seen.length - before];
  };
  expect(await post(false)).toEqual([`${app.url}/done?error=state_mismatch&provider=shipbob`, 0]);
  expect(await post(true)).toEqual([expect.stringMatching(new RegExp(`^${app.url}/done\\?connected=`, 'u')), expect.any(Number)]);
});

test("a callback is the starter's: another person's session is user_mismatch, nothing sent; with no session, it is saved for the starter alone", async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY }));
  const app = await open([linear]);
  const callback = async (session: Record<string, string>) => {
    const start = await app.send('POST', '/integrations/connect/linear');
    const back = (await world.fetch(start.headers.get('location') ?? '', { redirect: 'manual' })).headers.get('location') ?? '';
    const before = world.seen.length;
    const answer = await app.fetch(back, { headers: { cookie: start.headers.get('set-cookie')?.split(';')[0] ?? '', ...session } });
    return [landing(answer), world.seen.length - before];
  };
  expect(await callback(as(other(app)))).toEqual([`${app.url}/done?error=user_mismatch&provider=linear`, 0]);
  const [landed] = await callback({});
  const id = new URL(landed as string, app.url).searchParams.get('connected');
  const listed = async (owner: Owner) => (await (await app.send('GET', '/integrations/connections', undefined, as(owner))).json() as { id: string }[]).map(row => row.id);
  expect([await listed(app.owner), await listed(other(app))]).toEqual([[id], []]);
});

test("another person's delete is 404, sending no revoke and keeping the connection, and their open is null; the owner's delete revokes and removes it", async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY }));
  const app = await open([linear]);
  const { connection = '' } = await outcome((await connectOAuth(app, world, linear)).done);
  const before = world.seen.length;
  const theirs = await app.send('DELETE', `/integrations/connections/${connection}`, undefined, as(other(app)));
  expect([theirs.status, await theirs.json(), world.seen.length - before, await app.jobs.open(linear, connection, other(app)), await app.jobs.disconnect(connection, other(app))])
    .toEqual([404, { error: 'connection_unknown' }, 0, null, false]);
  expect((await app.store.connections.get(connection))?.ownerId).toBe(app.owner.ownerId);
  const mine = await app.send('DELETE', `/integrations/connections/${connection}`);
  expect([mine.status, asked('/oauth/revoke'), await app.store.connections.get(connection)]).toEqual([204, 1, null]);
});

test('a Stripe balance check and two customer pages work across the 0.17.0 checkpoint upgrade', async () => {
  const app = await open([stripe]);
  world.serve([
    { method: 'GET', url: 'https://api.stripe.com/v1/balance', respond: request => request.headers.get('authorization') === `Bearer ${GOOD_KEY}`
      ? Response.json({ object: 'balance', livemode: false }) : new Response(null, { status: 401 }) },
    { method: 'GET', url: 'https://api.stripe.com/v1/customers', respond: request => {
      const after = new URL(request.url).searchParams.get('starting_after');
      return Response.json({ data: [{ id: after ? 'cus_2' : 'cus_1' }], has_more: !after });
    } },
  ]);
  const { connection: id } = await keyConnect(app, stripe, { secretKey: GOOD_KEY });
  if (!id) throw new Error('Stripe sign-in failed');
  const customers = async (from: Checkpoint | null) => {
    const api = await app.jobs.open(stripe, id, app.owner);
    if (!api) throw new Error('missing connection');
    const page = await api.walk('customers.list', { limit: 1 }, { from }).next();
    if (page.done) throw new Error('missing page');
    return page.value;
  };
  const first = await customers(null);
  // Captured with the released client using limit=1, with cus_1 at the end of the page.
  const old = { page: 'cus_1', seen: 'a7c782fafc45874d', first: 'a7c782fafc45874d', call: '96fe3e5dbc29ead3' };
  const last = await customers(old);
  expect(last).toEqual(await customers(first.next));
  expect([...first.records, ...last.records].map(c => c.id)).toEqual(['cus_1', 'cus_2']);
  expect([last.done, last.next, asked('starting_after=cus_1')]).toEqual([true, null, 2]);
  expect([await app.jobs.disconnect(id, app.owner), await app.store.connections.get(id)]).toEqual([true, null]);
});

test('a Drive download keeps the file bytes when a reused client refreshes a short grant', async () => {
  const app = await open([googledrive]);
  const bytes = Buffer.from([0, 255, 42, 13, 10]);
  const digest = (data: Uint8Array) => createHash('md5').update(data).digest('hex');
  const account = { user: { permissionId: 'owner', emailAddress: 'person@example.test' } };
  world.serve([{ method: 'GET', url: 'https://www.googleapis.com/drive/v3/files/file-one', respond: request =>
    new URL(request.url).searchParams.get('alt') === 'media' ? new Response(bytes) : Response.json({ id: 'file-one', md5Checksum: digest(bytes) }) },
  ...fakeProvider(googledrive, { key: GOOD_KEY, expiresIn: 30, account })]);
  const { connection = '' } = await outcome((await connectOAuth(app, world, googledrive)).done);
  const api = await app.jobs.open(googledrive, connection, app.owner);
  if (!api) throw new Error('Drive sign-in failed');
  const file = await api.files.get({ fileId: 'file-one', fields: 'id,name,mimeType,size,createdTime,modifiedTime,md5Checksum,parents' });
  const read = async () => digest(new Uint8Array(await (await api.files.download({ fileId: file.id, alt: 'media' })).arrayBuffer()));
  expect([await read(), asked('grant_type=refresh_token')]).toEqual([file.md5Checksum, 0]);
  expect([await nearExpiry(read), asked('grant_type=refresh_token')]).toEqual([file.md5Checksum, 1]);
  expect([await app.jobs.disconnect(connection, app.owner), await app.store.connections.get(connection)]).toEqual([true, null]);
});

test('a seeded Help Scout import resumes using its saved time and replaces just the changed customer', async () => {
  const app = await open([helpscout]);
  const seed = '2025-01-01T00:00:00Z', later = '2025-01-02T00:00:00Z';
  const account = { id: 7, email: 'person@example.test' };
  world.serve([{ method: 'GET', url: 'https://api.helpscout.net/v3/customers', respond: request => {
    const first = new URL(request.url).searchParams.get('modifiedSince') === seed;
    const customers = first ? [{ id: 1, updatedAt: seed }, { id: 2, updatedAt: seed }] : [{ id: 2, updatedAt: later }];
    return Response.json({ _embedded: { customers } }, { headers: { date: 'Wed, 01 Jan 2025 12:00:00 GMT' } });
  } }, ...fakeProvider(helpscout, { key: GOOD_KEY, account })]);
  const { connection = '' } = await outcome((await connectOAuth(app, world, helpscout)).done);
  const saved = new Map<number, string | undefined>();
  const run = async (from: Checkpoint | null) => {
    const api = await app.jobs.open(helpscout, connection, app.owner);
    if (!api) throw new Error('Help Scout sign-in failed');
    const page = await api.walk('customers.list', from ? {} : { modifiedSince: seed }, { from }).next();
    if (page.done || !page.value.done || !page.value.next) throw new Error('missing checkpoint');
    for (const customer of page.value.records) saved.set(customer.id, customer.updatedAt);
    return JSON.parse(JSON.stringify(page.value.next)) as Checkpoint;
  };
  const checkpoint = await run(null);
  expect([...saved]).toEqual([[1, seed], [2, seed]]);
  await run(checkpoint);
  expect([...saved]).toEqual([[1, seed], [2, later]]);
  expect(world.seen.filter(call => call.url.includes('/v3/customers')).map(call => new URL(call.url).searchParams.get('modifiedSince')))
    .toEqual([seed, checkpoint.since]);
  expect([await app.jobs.disconnect(connection, app.owner), await app.store.connections.get(connection)]).toEqual([true, null]);
});

test('a saved Slack connection lists five pages, reports truncation, delivers one event and disconnects', async () => {
  const { request, secret } = fakeDelivery(slack.webhook, { url: 'https://kit.test/wh', body: { type: 'event_callback' } });
  const app = await open([slack], { webhookSecrets: { slack: secret } });
  const channels = Array.from({ length: 1001 }, (_, i) => ({ id: `C${String(i)}`, name: `team-${String(i)}`, isPrivate: false }));
  world.serve(fakeSlack({ redirectUri: `${app.base}/callback/slack`, team: { id: 'T1', name: 'Team' }, botUserId: 'U1', channels }));
  const { connection = '' } = await outcome((await connectOAuth(app, world, slack)).done);
  const api = await app.jobs.open(slack, connection, app.owner);
  if (!api) throw new Error('Slack sign-in failed');
  const { items, skipped, channelsCut } = await slackClient(api).channels();
  expect([new Set(items.map(item => item.id)), skipped, channelsCut]).toEqual([new Set(channels.slice(0, 1000).map(item => item.id)), [], true]);
  const calls = world.seen.filter(call => call.url.startsWith('https://slack.com/api/conversations.list?'));
  expect(calls.map(call => new URL(call.url).searchParams.get('cursor'))).toEqual([null, '200', '400', '600', '800']);
  const body = await request.text();
  const sendEvent = async () => (await app.fetch(`${app.base}/webhooks/slack`, { method: 'POST', headers: request.headers, body })).status;
  expect([await sendEvent(), await sendEvent(), app.deliveries.map(d => d.events)]).toEqual([200, 200, [[{ id: 'kit-delivery', duplicate: false }]]]);
  expect([await app.jobs.disconnect(connection, app.owner), asked('/auth.revoke'), await app.store.connections.get(connection)]).toEqual([true, 1, null]);
});

test('a Graph mailbox reuses the saved OAuth grant for identity and calendar reads', async () => {
  const account = { id: 'm1', mail: 'user@example.test' };
  world.serve([...fakeProvider(microsoft, { key: GOOD_KEY, account }),
    { method: 'GET', url: 'https://graph.microsoft.com/v1.0/me/calendar', respond: () => Response.json({ id: 'primary', name: 'Work' }) }]);
  const app = await open([microsoft]);
  const { connection = '' } = await outcome((await connectOAuth(app, world, microsoft)).done);
  const api = await app.jobs.open(microsoft, connection, app.owner);
  if (!api) throw new Error('Microsoft sign-in failed');
  const reader = graphMailbox(api);
  expect(await reader.identify()).toEqual({ email: account.mail });
  expect(await reader.primaryCalendar()).toMatchObject({ id: 'primary', name: 'Work' });
  expect(world.seen.at(-1)?.headers.authorization).toBe(`Bearer ${GOOD_KEY}`);
});

test("an app whose onDelivery throws: a bare 500 and the app's own error logged; the provider's retry is delivered, and the next is a duplicate", async () => {
  const down = new Error('kit app down');
  const app = await open([hooked], { webhookSecrets: { hooked: HOOKED_SECRET },
    onDelivery: () => (app.deliveries.length === 1 ? Promise.reject(down) : Promise.resolve()) });
  const { request } = fakeDelivery(hooked.webhook, { url: `${app.url}/integrations/webhooks/hooked`, body: { kit: true } });
  const body = await request.text();
  const answers = [];
  for (let time = 0; time < 3; time += 1) {
    const answer = await app.fetch(request.url, { method: 'POST', headers: request.headers, body });
    answers.push([answer.status, await answer.text()]);
  }
  expect([answers, app.deliveries.length, app.errors]).toEqual([[[500, ''], [200, ''], [200, '']], 2, [down]]);
  expect(app.errors[0]).toBe(down);
});

test('a retried Zoom deauthorization after reconnect only retries the failing callback', async () => {
  const account = { id: 'zoom-retry' };
  world.serve([{ method: 'GET', url: 'https://api.zoom.us/v2/users/me/meetings',
    respond: () => Response.json({ meetings: [{ id: 42, topic: 'Standup' }], next_page_token: '' }) },
  ...fakeProvider(zoom, { key: GOOD_KEY, account })]);
  const { request, secret } = fakeDelivery(zoom.webhook, { url: 'https://kit.test/wh',
    body: { event: 'app_deauthorized', payload: { user_id: account.id } } });
  const body = await request.text();
  const app = await open([zoom], { webhookSecrets: { zoom: secret },
    onDelivery: () => (app.deliveries.length === 1 ? Promise.reject(new Error('retry')) : Promise.resolve()) });
  const sendNotice = async () => (await app.fetch(`${app.base}/webhooks/zoom`, { method: 'POST', headers: request.headers, body })).status;
  const connect = async () => {
    const { connection } = await outcome((await connectOAuth(app, world, zoom)).done);
    if (!connection) throw new Error('Zoom sign-in failed');
    expect(await app.store.connections.get(connection)).toMatchObject({ account });
    const api = await app.jobs.open(zoom, connection, app.owner);
    expect(await api?.meetings.list({ userId: 'me' }).next()).toMatchObject({ value: { id: 42, topic: 'Standup' } });
    return connection;
  };
  const first = await connect();
  expect([await sendNotice(), await app.store.connections.get(first)]).toEqual([500, null]);
  const next = await connect();
  expect(next).not.toBe(first);
  expect([await sendNotice(), await sendNotice(), app.deliveries.length]).toEqual([200, 200, 2]);
  expect(await app.store.connections.get(next)).toMatchObject({ status: 'active' });
  expect(app.events.filter(event => event.type === 'connection.disconnected').map(event => event.connectionId)).toEqual([first]);
  expect([await app.jobs.disconnect(next, app.owner), await app.store.connections.get(next)]).toEqual([true, null]);
});

test('a delivery is verified before its id is kept: a tampered one is neither handed to the app nor marks the id', async () => {
  const app = await open([hooked], { webhookSecrets: { hooked: ['rotated-next-secret', HOOKED_SECRET] } });
  const { request } = fakeDelivery(hooked.webhook, { url: `${app.url}/integrations/webhooks/hooked`, body: { kit: true } });
  const body = await request.text();
  const post = async (sent: string) => (await app.fetch(request.url, { method: 'POST', headers: request.headers, body: sent })).status;
  const tampered = body.replace('true', 'false');
  expect([await post(tampered), await post(body), await post(body), await post(tampered), app.deliveries.length]).toEqual([401, 200, 200, 401, 1]);
  expect(app.events.filter(event => event.type === 'webhook.rejected')).toHaveLength(2);
  expect(app.events.filter(event => event.type === 'webhook.delivered')).toHaveLength(2);
});

test('an unknown id, a prototype key, or an entry whose webhook has no secret is 404 on every route, sending and keeping nothing', async () => {
  const app = await open([hooked, stored]);
  const errorOf = async (answer: Promise<Response>) => { const got = await answer; return [got.status, (await got.json() as { error: string }).error]; };
  for (const id of ['kit-unknown', '__proto__', 'constructor']) {
    expect([id, await errorOf(app.send('POST', `/integrations/connect/${id}`, { secret: {} })), await errorOf(app.send('GET', `/integrations/callback/${id}?state=kit&code=kit`)),
      await errorOf(app.send('POST', `/integrations/webhooks/${id}`, {})), await errorOf(app.send('DELETE', `/integrations/connections/${id}`)),
      await errorOf(app.send('POST', `/calls/${id}/${id}/objects.create`, {}))]).toEqual([id, [404, 'provider_unknown'], [404, 'provider_unknown'],
      [404, 'webhook_unknown'], [404, 'connection_unknown'], [404, 'operation_unknown']]);
  }
  expect(await errorOf(app.send('POST', '/integrations/webhooks/hooked', {}))).toEqual([404, 'webhook_unknown']);
  expect([world.seen.length, app.added.length, app.deliveries.length]).toEqual([0, 0, 0]);
});

test('the providers are the configured entries, with no value of the config, for a person alone; the connections, that person\'s, with no value', async () => {
  world.serve(fakeProvider(stored, { key: GOOD_KEY }));
  const app = await open([linear, stored]);
  const providers = await app.send('GET', '/integrations/providers');
  const text = await providers.text();
  expect([providers.status, JSON.parse(text), text.includes('kit-client')]).toEqual([200, [
    { id: 'linear', name: linear.name, categories: linear.categories, kind: 'oauth2', fields: [] },
    { id: 'stored', name: 'Stored', categories: [], kind: 'key', fields: stored.fields }], false]);
  expect((await app.send('GET', '/integrations/providers', undefined, { [KIT_USER]: null })).status).toBe(401);
  const [mine, theirs] = [await connectStored(app), await connectStored(app, other(app))];
  const listed: unknown = await (await app.send('GET', '/integrations/connections')).json();
  expect([listed, mine === theirs]).toEqual([[{ id: mine, provider: 'stored', kind: 'key', account: null, status: 'active', lastError: null, lastRefreshedAt: null }], false]);
  expect((await app.send('GET', '/integrations/connections', undefined, { [KIT_USER]: null })).status).toBe(401);
});

test('the connect screen names the field a refusal is about, and answers every other failure, a delete of no connection among them, as a code with words, never a throw', async () => {
  const app = await open([stored, typeform]);
  // A key left blank: refused before anything is sent, the field named.
  const blank = await connectKey(app.base, await listedRow(app, stored), { apiKey: ' ' }, app.page);
  // A choice the person could not have picked, at an OAuth 2 start: the landing names it, and the page's URL is the app's again.
  const landed = readLanding(new URL((await postStart(app, typeform, new URLSearchParams({ apiHost: 'api.typeform.eu' }))).headers.get('location') ?? ''));
  expect([blank, wordsFor('error' in blank ? blank.error : ''), landed]).toEqual([{ error: 'connect_field_required', field: 'apiKey' }, 'Fill in this field.',
    { error: 'connect_field_invalid', provider: 'typeform', field: 'apiHost', url: `${app.url}/done` }]);
  // No session, a page on another origin, a connection that is no one's, and no server at all.
  const anonymous: typeof globalThis.fetch = (input, init) => app.fetch(input, init);
  const elsewhere: typeof globalThis.fetch = (input, init) => app.fetch(input, { ...init,
    headers: [...new Headers(init?.headers), ['origin', 'https://evil.test'], [KIT_USER, `${app.owner.tenantId}:${app.owner.ownerId}`]] });
  const failures = [await listProviders(app.base, anonymous), await listConnections(app.base, anonymous),
    await connectKey(app.base, await listedRow(app, stored), { apiKey: GOOD_KEY }, elsewhere), await disconnect(app.base, 'kit-none', app.page),
    await listProviders('http://127.0.0.1:1/integrations', loopbackFetch)];
  expect(failures.map(failure => ('error' in failure ? [failure.error, wordsFor(failure.error)] : failure))).toEqual([
    ['unauthenticated', 'Your session ended. Sign in again.'], ['unauthenticated', 'Your session ended. Sign in again.'],
    ['origin_refused', 'This request came from another site and was refused.'], ['connection_unknown', 'This connection is already gone.'], ['network_failed', 'Couldn’t reach the server. Try again in a moment.']]);
  expect([world.seen.length, app.added.length, await rowsOf(app)]).toEqual([0, 0, 0]);
});

test('a second connect of the same account keeps its connection and replaces its secret', async () => {
  world.serve(fakeProvider(linearKey, { key: GOOD_KEY }));
  const app = await open([linearKey]);
  const connect = async () => (await outcome(await app.send('POST', '/integrations/connect/linear', { secret: { apiKey: GOOD_KEY } }))).connection;
  const [first, second] = [await connect(), await connect()];
  expect([first === second, (await app.store.connections.list(app.owner.tenantId, app.owner.ownerId)).length, (await app.store.connections.read(first ?? ''))?.version])
    .toEqual([true, 1, 2]);
});

test('the same account id on two GitLab hosts is two connections, and neither host is ever sent the other\'s key', async () => {
  const key = signInWith(gitlab, 'key');
  const hosts = { 'kit-key-a': 'kit-a.test', 'kit-key-b': 'kit-b.test' };
  world.serve(Object.entries(hosts).flatMap(([secret, host]) => fakeProvider(key, { key: secret, values: { host } })));
  const app = await open([key]);
  const ids = [];
  for (const [secret, host] of Object.entries(hosts)) {
    const done = await app.send('POST', '/integrations/connect/gitlab', { secret: secretOf(key, secret), values: { host } });
    const { connection = '', account } = await outcome(done);
    ids.push([connection, account]);
  }
  expect([ids[0]?.[0] === ids[1]?.[0], ids[0]?.[1]]).toEqual([false, ids[1]?.[1]]);
  // Each connection read afterwards, as the app's own code reads it: on its own host, with its own key.
  for (const [connection] of ids) await (await app.jobs.open(key, String(connection), app.owner))?.json('/user');
  expect(new Set(world.seen.map(call => new URL(call.url).hostname))).toEqual(new Set(Object.values(hosts)));
  for (const [secret, host] of Object.entries(hosts)) {
    const other = Object.keys(hosts).find(each => each !== secret) ?? '';
    expect(world.seen.filter(call => new URL(call.url).hostname === host).every(call => !JSON.stringify(call).includes(other))).toBe(true);
  }
});

test('a disconnect reports a concurrent reconnect as a conflict and leaves the new grant listed', async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY }));
  const app = await open([linear]);
  const connect = async () => (await outcome((await connectOAuth(app, world, linear)).done)).connection;
  const id = await connect();
  if (!id) throw new Error('Linear sign-in failed');
  const revoking = new Promise<ServerResponse>(resolve => {
    world.script(call => call.url.endsWith('/oauth/revoke'), (_request, response) => { resolve(response); });
  });
  const removing = app.send('DELETE', `/integrations/connections/${id}`);
  const response = await revoking;
  try { expect(await connect()).toBe(id); } finally { response.writeHead(200).end('{}'); }
  const result = await removing;
  expect([result.status, await result.json(), (await app.store.connections.read(id))?.version]).toEqual([409, { error: 'connection_changed' }, 2]);
  expect(app.events.some(event => event.type === 'connection.disconnected')).toBe(false);
});

test("a revoke the provider fails is reported to onRevokeFailed, and the connection is still deleted", async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY }));
  const app = await open([linear]);
  const { connection = '' } = await outcome((await connectOAuth(app, world, linear)).done);
  world.script(call => call.url.endsWith('/oauth/revoke'), (_request, response) => { response.writeHead(500).end(); });
  const gone = await app.send('DELETE', `/integrations/connections/${connection}`);
  expect([gone.status, await app.store.connections.get(connection), app.revokeFailures.length, app.revokeFailures[0] instanceof ProviderHttpError]).toEqual([204, null, 1, true]);
});

test('ZoomInfo, a token entry opened once: its calls, each a walk of two pages, share the one token it asked', async () => {
  const values = kitValues(zoominfo);
  world.serve(fakeProvider(zoominfo, { key: GOOD_KEY, values }));
  const app = await open([zoominfo]);
  const { connection = '' } = await outcome(await app.send('POST', '/integrations/connect/zoominfo', { secret: secretOf(zoominfo, GOOD_KEY), values }));
  const api = await app.jobs.open(zoominfo, connection, app.owner);
  /** A search, a read, walked to its end: the records it found. */
  const search = async () => {
    const records = [];
    for await (const record of api?.companies.search({ data: { type: 'CompanySearch', attributes: {} } }) ?? []) records.push(record);
    return records.length;
  };
  const before = asked('/oauth/v1/token');
  expect([await search(), await search(), asked('/oauth/v1/token') - before, asked('/companies/search')]).toEqual([2, 2, 1, 4]);
});

test('three calls at once on an expiring grant, each opening the connection, refresh it once, under the lock', async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY, expiresIn: 30 }));
  const app = await open([linear]);
  const { connection = '' } = await outcome((await connectOAuth(app, world, linear)).done);
  const before = world.seen.length;
  // A call that is one request (no paging), so two requests at the world are the two other calls.
  const get = linear.operations['issues.get'];
  const sent = sentFor(get);
  // The first refresh is held until the two other calls, finding the lock taken, have called on the grant still held;
  // it then answers a fresh grant, so no call refreshes again. The wait ends at
  // 2 s, failing the held call, or once the response closes (a failed test's sockets), so no timer outlives the test.
  world.script(call => call.body.includes('grant_type=refresh_token'), (_request, response) => void (async () => {
    const until = Date.now() + 2000;
    const waiting = () => world.seen.slice(before).filter(sent).length < 2;
    while (!response.closed && Date.now() < until && waiting()) await new Promise(resolve => { setTimeout(resolve, 5); });
    if (waiting()) { response.destroy(); return; }
    response.writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ access_token: GOOD_KEY, token_type: 'bearer', refresh_token: 'kit-refresh', expires_in: 3600 }));
  })());
  const calls = await nearExpiry(() => Promise.all([1, 2, 3].map(() => app.send('POST', `/calls/linear/${connection}/issues.get`, sampleArgs(get)))));
  expect([calls.map(call => call.status), asked('grant_type=refresh_token')]).toEqual([[200, 200, 200], 1]);
});

test('an OAuth 2 connect goes to the host its client was registered on, never one the browser names', async () => {
  const oauth = signInWith(gitlab, 'oauth2');
  world.serve(fakeProvider(oauth, { key: GOOD_KEY, values: kitValues(oauth) }));
  const app = await open([oauth]);
  const { done } = await connectOAuth(app, world, oauth, '?host=attacker.kit.test&returnTo=//evil.test');
  expect(landing(done)).toMatch(new RegExp(`^${app.url}/done\\?connected=[\\w-]+&provider=gitlab$`, 'u'));
  // In the start's body the host is no field a person gives: refused, nothing kept.
  const kept = app.added.length;
  expect(landing(await postStart(app, oauth, new URLSearchParams({ host: 'attacker.kit.test' })))).toBe(`${app.url}/done?error=value_undeclared&provider=gitlab`);
  expect([app.added.length, world.seen.filter(call => new URL(call.url).hostname === 'attacker.kit.test')]).toEqual([kept, []]);
});

const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const rowsOf = async (app: App) => (await app.store.connections.list(app.owner.tenantId, app.owner.ownerId)).length;

test('Shopify through a form post: the shop the person typed is the authorize host, and every request goes to it alone', async () => {
  world.serve(fakeProvider(shopify, { key: GOOD_KEY, values: { shop: 'kit-shop' } }));
  const app = await open([shopify]);
  const { start, done } = await connectOAuth(app, world, shopify);
  const { connection = '' } = await outcome(done);
  expect([new URL(start.headers.get('location') ?? '').host, (await app.store.connections.get(connection))?.values, [...new Set(world.seen.map(call => new URL(call.url).hostname))]])
    .toEqual(['kit-shop.myshopify.com', { shop: 'kit-shop' }, ['kit-shop.myshopify.com']]);
});

test('a start refuses what a person may not send: a shop with a path, a redirect_uri, a secret field, a choice not listed; each lands, nothing sent or kept', async () => {
  const app = await open([shopify, typeform]);
  const cases = [[shopify, 'shop=evil.test%2Fx', 'base_value_invalid'], [shopify, 'shop=kit-shop&redirect_uri=https%3A%2F%2Fevil.test%2Fcb', 'value_undeclared'],
    [typeform, 'accessToken=kit-token', 'value_undeclared'], [typeform, 'apiHost=api.typeform.eu', 'connect_field_invalid', '&field=apiHost']] as const;
  for (const [entry, form, code, named = ''] of cases) {
    const answer = await postStart(app, entry, new URLSearchParams(form));
    expect([landing(answer), answer.headers.get('set-cookie')]).toEqual([`${app.url}/done?error=${code}&provider=${entry.id}${named}`, null]);
  }
  expect([world.seen.length, app.added.length, await rowsOf(app)]).toEqual([0, 0, 0]);
});

test('Cronofy pinned to its German data centre: a posted data centre is refused, and the consent is the German one', async () => {
  world.serve(fakeProvider(cronofy, { key: GOOD_KEY, values: { apiHost: 'api-de.cronofy.com' } }));
  const app = await open([cronofy], { values: { apiHost: 'api-de.cronofy.com' } });
  expect(landing(await postStart(app, cronofy, new URLSearchParams({ apiHost: 'api.cronofy.com' })))).toBe(`${app.url}/done?error=value_undeclared&provider=cronofy`);
  expect([world.seen.length, app.added.length]).toEqual([0, 0]);
  const { start, done } = await connectOAuth(app, world, cronofy);
  expect([new URL(start.headers.get('location') ?? '').host, (await outcome(done)).connection === undefined]).toEqual(['app-de.cronofy.com', false]);
});

test('a start body past 2 KiB is 413, answered before the rest of it is sent, nothing kept', async () => {
  const app = await open([shopify]);
  const large = await postStart(app, shopify, new URLSearchParams({ shop: 'a'.repeat(10 * 1024) }));
  expect([large.status, await large.json(), app.added.length]).toEqual([413, { error: 'body_too_large' }, 0]);
  // A body that never ends: the answer comes once 2 KiB is past.
  const outgoing = send(`${app.url}/integrations/connect/shopify`, { method: 'POST', headers: { origin: app.url, [KIT_USER]: `${app.owner.tenantId}:${app.owner.ownerId}`,
    ...FORM } }).on('error', () => undefined);
  outgoing.write(`shop=${'a'.repeat(4096)}`);
  const [answer] = await once(outgoing, 'response') as [{ statusCode?: number; resume: () => void }];
  answer.resume();
  outgoing.destroy();
  expect([answer.statusCode, app.added.length, world.seen.length]).toEqual([413, 0, 0]);
});

/** A POST from the app's own page for the kit's person, written by hand: `fetch` cannot send a header twice. */
async function rawPost(app: App, path: string, lines: string[], body: string) {
  const socket = connect(Number(new URL(app.url).port), '127.0.0.1').setEncoding('utf8');
  socket.write([`POST ${path} HTTP/1.1`, 'host: 127.0.0.1', `origin: ${app.url}`, `${KIT_USER}: ${app.owner.tenantId}:${app.owner.ownerId}`, ...lines,
    `content-length: ${String(Buffer.byteLength(body))}`, 'connection: close', '', body].join('\r\n'));
  let answer = '';
  for await (const chunk of socket) answer += chunk as string;
  return [Number(answer.split(' ')[1]), /^set-cookie:/imu.test(answer)] as const;
}

test('through the bridge, a start whose Content-Type comes twice is 415, no cookie or pending start; with the form type once it starts', async () => {
  const app = await open([shopify]);
  const form = 'content-type: application/x-www-form-urlencoded; charset=utf-8';
  expect([await rawPost(app, '/integrations/connect/shopify', [form, 'content-type: application/json'], 'shop=kit-shop'), app.added.length]).toEqual([[415, false], 0]);
  expect([await rawPost(app, '/integrations/connect/shopify', [form], 'shop=kit-shop'), app.added.length, world.seen.length]).toEqual([[303, true], 1, 0]);
});

test('through the bridge, a key connect whose Content-Type comes twice is 415, nothing sent or saved; with JSON once it connects', async () => {
  world.serve(fakeProvider(stored, { key: GOOD_KEY }));
  const app = await open([stored]);
  const json = 'content-type: application/json; charset=utf-8';
  const body = JSON.stringify({ secret: { apiKey: GOOD_KEY } });
  expect([await rawPost(app, '/integrations/connect/stored', [json, 'content-type: text/plain'], body), world.seen.length, await rowsOf(app)]).toEqual([[415, false], 0, 0]);
  expect([await rawPost(app, '/integrations/connect/stored', [json], body), await rowsOf(app)]).toEqual([[201, false], 1]);
});

test('a form from another origin is 403 before the session is read, and a start posting JSON 415 form_required after it, nothing kept', async () => {
  const app = await open([shopify]);
  const foreign = await app.send('POST', '/integrations/connect/shopify', 'shop=kit-shop', { ...FORM, origin: 'https://evil.test' });
  expect([foreign.status, await foreign.json(), app.origins.length]).toEqual([403, { error: 'origin_refused' }, 0]);
  const json = await app.send('POST', '/integrations/connect/shopify', { shop: 'kit-shop' });
  expect([json.status, await json.json(), app.origins.length, app.added.length, world.seen.length]).toEqual([415, { error: 'form_required' }, 1, 0, 0]);
});

test('the callback finishes on the shop sealed at the start, whatever shop its request carries', async () => {
  world.serve([...fakeProvider(shopify, { key: GOOD_KEY, values: { shop: 'kit-shop' } }), ...fakeProvider(shopify, { key: GOOD_KEY, values: { shop: 'kit-other' } })]);
  const app = await open([shopify]);
  const start = await postStart(app, shopify, new URLSearchParams({ shop: 'kit-shop' }));
  const back = new URL((await world.fetch(start.headers.get('location') ?? '', { redirect: 'manual' })).headers.get('location') ?? '');
  back.searchParams.set('shop', 'kit-other');
  const { connection = '' } = await outcome(await callBack(app, shopify, back, start.headers.get('set-cookie')?.split(';')[0] ?? ''));
  expect([(await app.store.connections.get(connection))?.values, [...new Set(world.seen.map(call => new URL(call.url).hostname))]])
    .toEqual([{ shop: 'kit-shop' }, ['kit-shop.myshopify.com']]);
});

test('GitLab with no host pinned starts on gitlab.com; a host the person posts is refused, nothing sent to it', async () => {
  const oauth = signInWith(gitlab, 'oauth2');
  const app = await open([oauth], { values: {} });
  const own = await postStart(app, oauth, new URLSearchParams());
  const posted = await postStart(app, oauth, new URLSearchParams({ host: 'attacker.kit.test' }));
  expect([new URL(own.headers.get('location') ?? '').host, landing(posted), app.added.length, world.seen.length])
    .toEqual(['gitlab.com', `${app.url}/done?error=value_undeclared&provider=gitlab`, 1, 0]);
});

test('the providers list names the fields a person gives: none for Linear, the shop for Shopify, none for GitLab, whose host the app pins; and each consent line as declared, none where none is', async () => {
  const entries: readonly Entry[] = [linear, shopify, signInWith(gitlab, 'oauth2')];
  const app = await open(entries);
  const text = await (await app.send('GET', '/integrations/providers')).text();
  const listed = JSON.parse(text) as { fields: { name: string }[]; help?: unknown }[];
  expect([listed.map(({ fields }) => fields.map(({ name }) => name)), listed.map(each => [Object.hasOwn(each, 'help'), each.help]), text.includes('gitlab.com'), text.includes('kit-client')])
    .toEqual([[[], ['shop'], []], entries.map(({ auth: [auth] }) => [auth.help !== undefined, auth.help]), false, false]);
});

test("a disconnect revokes with the entry's own app key: the revoke carries it, and the connection is deleted", async () => {
  // An OAuth 2 entry whose every request, its revoke sent as a request among them, carries the app's own key.
  const keyed = defineProvider({ id: 'appkeyed', name: 'App keyed', scopes: { default: [] }, auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.appkeyed.kit.test/authorize',
    tokenUrl: 'https://auth.appkeyed.kit.test/token' }], revoke: { request: { method: 'POST', path: '/revoke' } },
    http: { baseUrl: 'https://api.appkeyed.kit.test', headers: { 'x-app-key': '{appKey}' } }, identify: { request: { path: '/me' }, id: 'id' } });
  world.serve(fakeProvider(keyed, { key: GOOD_KEY }));
  const app = await open([keyed]);
  const { connection = '' } = await outcome((await connectOAuth(app, world, keyed)).done);
  const before = world.seen.length;
  const gone = await app.send('DELETE', `/integrations/connections/${connection}`);
  const revoke = world.seen.slice(before).filter(call => call.url.endsWith('/revoke'));
  const again = await app.send('DELETE', `/integrations/connections/${connection}`);
  expect([gone.status, revoke.map(call => call.headers['x-app-key']), again.status]).toEqual([204, ['kit-app-key'], 404]);
});

test('the call route reaches declared operations only, for the connection\'s owner, and every JSON route caps its body', async () => {
  world.serve(fakeProvider(linearKey, { key: GOOD_KEY }));
  const app = await open([linearKey]);
  const { connection = '' } = await outcome(await app.send('POST', '/integrations/connect/linear', { secret: { apiKey: GOOD_KEY } }));
  const before = world.seen.length;
  for (const raw of ['json', 'request', 'paginate', 'constructor']) {
    const answer = await app.send('POST', `/calls/linear/${connection}/${raw}`, '/anything');
    expect([answer.status, await answer.json()]).toEqual([404, { error: 'operation_unknown' }]);
  }
  const get = linear.operations['issues.get'];
  const theirs = await app.send('POST', `/calls/linear/${connection}/issues.get`, sampleArgs(get), as(other(app)));
  const nobody = await app.send('POST', `/calls/linear/${connection}/issues.get`, sampleArgs(get), { [KIT_USER]: null });
  expect([theirs.status, await theirs.json(), nobody.status, world.seen.length]).toEqual([404, { error: 'connection_unknown' }, 401, before]);
  const pad = 'x'.repeat(1024 * 1024);
  const answers = [await app.send('POST', '/integrations/connect/linear', { secret: { apiKey: GOOD_KEY }, pad }),
    await app.send('POST', `/calls/linear/${connection}/issues.get`, { ...sampleArgs(get), pad }),
    await app.send('POST', '/integrations/connect/linear', '{not json'), await app.send('POST', `/calls/linear/${connection}/issues.get`, '{not json')];
  expect(await Promise.all(answers.map(async answer => [answer.status, await answer.json()]))).toEqual([[413, { error: 'body_too_large' }],
    [413, { error: 'body_too_large' }], [400, { error: 'invalid_json' }], [400, { error: 'invalid_json' }]]);
});

test("the call route answers the operation's own refusals alone: the store failing, whatever its error's text, is the app's 500", async () => {
  world.serve(fakeProvider(linearKey, { key: GOOD_KEY }));
  const app = await open([linearKey]);
  const { connection = '' } = await outcome(await app.send('POST', '/integrations/connect/linear', { secret: { apiKey: GOOD_KEY } }));
  const get = linear.operations['issues.get'];
  const before = world.seen.length;
  // A store's own error shaped like one of the library's codes: answered, its text would reach the browser.
  const down = new TypeError('store_down: row 7');
  vi.spyOn(app.store.connections, 'read').mockRejectedValueOnce(down);
  const failed = await app.send('POST', `/calls/linear/${connection}/issues.get`, sampleArgs(get));
  expect([failed.status, await failed.text(), app.errors.length, world.seen.length]).toEqual([500, '', 1, before]);
  expect(app.errors[0]).toBe(down);
  expect((await app.send('POST', `/calls/linear/${connection}/issues.get`, sampleArgs(get))).status).toBe(200);
});

test("a store failing during an OAuth 2 refresh inside the call is the app's 500, whatever its error's word; a person's bad argument is a clean 400", async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY, expiresIn: 30 }));
  const app = await open([linear]);
  const { connection = '' } = await outcome((await connectOAuth(app, world, linear)).done);
  const get = linear.operations['issues.get'];
  const before = world.seen.length;
  const bad = await app.send('POST', `/calls/linear/${connection}/issues.get`, { id: 7 });
  expect([bad.status, await bad.json(), world.seen.length]).toEqual([400, { error: 'param_invalid' }, before]);
  // A TypeError whose whole message is one lowercase word, as a credential may be: never answered.
  const down = new TypeError('lowercasecredential123');
  vi.spyOn(app.store.connections, 'replace').mockRejectedValue(down);
  const failed = await nearExpiry(() => app.send('POST', `/calls/linear/${connection}/issues.get`, sampleArgs(get)));
  expect([failed.status, await failed.text(), app.errors, asked('grant_type=refresh_token')]).toEqual([500, '', [down], 1]);
});

test("the call route acts with a person's connection only from the app's own page: any other origin is 403, before the session is read or anything sent", async () => {
  world.serve(fakeProvider(linearKey, { key: GOOD_KEY }));
  const app = await open([linearKey]);
  const { connection = '' } = await outcome(await app.send('POST', '/integrations/connect/linear', { secret: { apiKey: GOOD_KEY } }));
  const get = linear.operations['issues.get'];
  const before = [world.seen.length, app.origins.length];
  const { port } = new URL(app.url);
  for (const origin of [null, 'null', 'https://evil.test', `https://127.0.0.1:${port}`, `http://localhost:${port}`, `${app.url}, ${app.url}`]) {
    const answer = await app.send('POST', `/calls/linear/${connection}/issues.get`, sampleArgs(get), { origin });
    expect([origin, answer.status, await answer.json()]).toEqual([origin, 403, { error: 'origin_refused' }]);
  }
  expect([world.seen.length, app.origins.length]).toEqual(before);
  expect((await app.send('POST', `/calls/linear/${connection}/issues.get`, sampleArgs(get))).status).toBe(200);
});

test("the call route's bytes path: a 'bytes' argument goes as its base64 text and reaches the provider as those bytes; a download comes back as its bytes", async () => {
  world.serve(fakeProvider(stored, { key: GOOD_KEY }));
  const app = await open([stored]);
  const connection = await connectStored(app);
  const bytes = Buffer.from([0, 255, 128, 10, 13, 0xc3]);
  const uploaded = await app.send('POST', `/calls/stored/${connection}/objects.create`, { bucket: 'b', path: 'a/b.bin', file: bytes.toString('base64') });
  expect([uploaded.status, await uploaded.json()]).toEqual([200, { Key: 'kit-1' }]);
  const upload = world.seen.find(call => call.method === 'POST');
  expect([upload?.url, upload?.headers['content-type'], [...upload?.bytes ?? []]]).toEqual(['https://api.stored.test/v1/object/b/a/b.bin', 'application/octet-stream', [...bytes]]);
  const downloaded = await app.send('POST', `/calls/stored/${connection}/objects.download`, { bucket: 'b', path: 'a/b.bin' });
  expect([downloaded.status, downloaded.headers.get('content-type'), [...new Uint8Array(await downloaded.arrayBuffer())]]).toEqual([200, 'application/octet-stream', [...bytes]]);
  expect(world.seen.map(call => new URL(call.url).origin).slice(-2)).toEqual(['https://api.stored.test', 'https://download.kit.test']);
});

test('a download forwards its length only while it counts the bytes forwarded: never beside a body fetch decoded', async () => {
  world.serve(fakeProvider(stored, { key: GOOD_KEY }));
  const app = await open([stored]);
  const connection = await connectStored(app);
  const file = Buffer.from('kit file, '.repeat(2400));
  const packed = gzipSync(file);
  const answer = (headers: Record<string, string>, body: Buffer) => (_request: unknown, response: ServerResponse) => {
    response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': String(body.length), ...headers }).end(body);
  };
  world.script(call => call.url.startsWith('https://download.kit.test/'), answer({}, file), answer({ 'content-encoding': 'gzip' }, packed));
  const download = async () => {
    const got = await app.send('POST', `/calls/stored/${connection}/objects.download`, { bucket: 'b', path: 'a/b.bin' });
    return [got.status, got.headers.get('content-length'), Buffer.from(await got.arrayBuffer()).equals(file)];
  };
  expect(await download()).toEqual([200, String(file.length), true]);
  // Fetch decodes the gzip body but keeps the provider's length, which counts the compressed bytes.
  expect(await download()).toEqual([200, null, true]);
});

test("the bridge builds each request's URL from the app's own origin, whatever the Host header says", async () => {
  const app = await open([stored]);
  const status = await new Promise<number>((resolve, reject) => {
    send(`${app.url}/integrations/providers`, { headers: { host: 'evil.test', [KIT_USER]: `${app.owner.tenantId}:${app.owner.ownerId}` } },
      response => { response.resume(); resolve(response.statusCode ?? 0); }).on('error', reject).end();
  });
  expect([status, app.origins]).toEqual([200, [app.url]]);
});

test("a client that goes away mid-body: the handler's read of it fails, nothing is handed to the app, and the error is the app's to log", async () => {
  const app = await open([hooked], { webhookSecrets: { hooked: HOOKED_SECRET } });
  const outgoing = send(`${app.url}/integrations/webhooks/hooked`, { method: 'POST', headers: { 'x-sig': 'x', 'content-length': '100000' } }).on('error', () => undefined);
  await new Promise(resolve => { outgoing.write(Buffer.alloc(1000, 0x61), resolve); });
  // Gone once the app holds the first part; the wait for the error to reach the log ends at 10 s.
  for (const until = Date.now() + 10_000; app.errors.length === 0 && Date.now() < until;) {
    if (!outgoing.destroyed) outgoing.destroy();
    await new Promise(resolve => { setTimeout(resolve, 10); });
  }
  expect([app.errors.length, app.deliveries.length]).toEqual([1, 0]);
});

test('the bridge refuses a target that would read as another authority: 400, nothing forwarded', async () => {
  const forwarded: string[] = [];
  const server = createServer(bridge('http://127.0.0.1', request => { forwarded.push(request.url); return Promise.resolve(new Response('kit')); }, () => undefined))
    .listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const statusOf = async (path: string) => {
      const outgoing = send({ host: '127.0.0.1', port: (server.address() as AddressInfo).port, path }).end();
      const [answer] = await once(outgoing, 'response') as [{ statusCode?: number; resume: () => void }];
      answer.resume();
      return answer.statusCode;
    };
    expect([await statusOf('//evil.test/integrations/providers'), await statusOf('/\\evil.test/integrations/providers'), forwarded]).toEqual([400, 400, []]);
    expect([await statusOf('/integrations/providers'), forwarded]).toEqual([200, ['http://127.0.0.1/integrations/providers']]);
  } finally { server.closeAllConnections(); server.close(); }
});

test('the bridge sends every header of an answer back, each Set-Cookie on its own line', async () => {
  const server = createServer(bridge('http://127.0.0.1', () => Promise.resolve(new Response('kit', { headers: [['set-cookie', 'a=1'], ['set-cookie', 'b=2']] })),
    () => undefined)).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const answer = await loopbackFetch(`http://127.0.0.1:${String((server.address() as AddressInfo).port)}/`);
    expect([answer.headers.getSetCookie(), await answer.text()]).toEqual([['a=1', 'b=2'], 'kit']);
  } finally { server.closeAllConnections(); server.close(); }
});

test('a revoked OAuth 2 grant marks the connection needs_reauth, emits lifecycle events, and reconnect heals it', async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY, expiresIn: 30 }));
  const app = await open([linear]);
  const { connection = '' } = await outcome((await connectOAuth(app, world, linear)).done);
  world.script(call => call.body.includes('grant_type=refresh_token'), (_request, response) => {
    response.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'invalid_grant' }));
  });
  const get = linear.operations['issues.get'];
  const api = await app.jobs.open(linear, connection, app.owner);
  if (!api) throw new Error('missing Linear connection');
  await expect(nearExpiry(() => api.issues.get(sampleArgs(get) as { id: string }))).rejects.toThrow(GrantRevoked);
  const degraded = await (await app.send('GET', '/integrations/connections')).json() as { id: string; status: string; lastError: string | null }[];
  expect(degraded).toEqual([expect.objectContaining({ id: connection, status: 'needs_reauth', lastError: 'grant_revoked' })]);
  const { connection: reconnected = '' } = await outcome((await connectOAuth(app, world, linear)).done);
  const healed = await (await app.send('GET', '/integrations/connections')).json() as { id: string; status: string; lastError: string | null; lastRefreshedAt: string | null }[];
  expect([reconnected, healed[0]?.status, healed[0]?.lastError, typeof healed[0]?.lastRefreshedAt]).toEqual([connection, 'active', null, 'string']);
  expect(app.events.map(event => event.type)).toEqual(expect.arrayContaining(['connection.connected', 'token.refresh_failed', 'connection.needs_reauth']));
}, 15_000);

test('targeted reconnect via ConnectionList heals Deputy (account-less) and Shopify (fielded) in place, and revokes mismatched Linear grants', async () => {
  const deputyValues = { endpoint: 'kit.au.deputy.com' };
  world.serve([
    ...fakeProvider(deputy, { key: GOOD_KEY, values: deputyValues }),
    ...fakeProvider(deputy, { key: GOOD_KEY, values: { endpoint: 'other.au.deputy.com' } }),
    ...fakeProvider(shopify, { key: GOOD_KEY, values: { shop: 'kit-shop' } }),
    ...fakeProvider(linear, { key: GOOD_KEY }),
  ]);
  const app = await open([deputy, shopify, linear]);
  const reconnectAction = async (providerId: string) => {
    const [providers, connections] = await Promise.all([listProviders(app.base, app.page), listConnections(app.base, app.page)]);
    if ('error' in providers || 'error' in connections) throw new Error('list failed');
    const html = renderToStaticMarkup(createElement(ConnectionList, {
      state: { status: 'ready', base: '/integrations', words: {}, providers, connections, disconnect: id => disconnect(app.base, id, app.page) },
    }));
    expect(html).toContain('data-health="needs_reauth"');
    const form = /<form\b[^>]*data-slot="reconnect"[^>]*>/gu;
    const actions = [...html.matchAll(form)].map(([tag]) => /action="([^"]+)"/u.exec(tag)?.[1] ?? '');
    const matched = actions.find(action => action.startsWith(`/integrations/connect/${providerId}?reconnect=`));
    expect(matched).toBeDefined();
    return matched ?? '';
  };
  const playReconnect = async (entry: Entry, action: string) => {
    const start = await app.send('POST', action, '', { 'content-type': 'application/x-www-form-urlencoded' });
    expect(start.status).toBe(303);
    const back = new URL((await world.fetch(start.headers.get('location') ?? '', { redirect: 'manual' })).headers.get('location') ?? '');
    return callBack(app, entry, back, start.headers.get('set-cookie')?.split(';')[0] ?? '');
  };

  // Deputy (account === null, derived host): mismatched endpoint is rejected; matching endpoint heals in place without duplicating
  const { connection: deputyId = '' } = await outcome((await connectOAuth(app, world, deputy)).done);
  expect(await app.jobs.markNeedsReauth(deputyId, app.owner, 'grant_revoked')).toBe(true);
  const deputyAction = await reconnectAction('deputy');
  world.script(call => call.url.endsWith('/my/oauth/access_token'), (_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ access_token: GOOD_KEY, token_type: 'bearer', refresh_token: 'other-refresh', expires_in: 3600, scope: 'longlife_refresh_token', endpoint: 'other.au.deputy.com' }));
  });
  expect(landing(await playReconnect(deputy, deputyAction))).toBe(`${app.url}/done?error=account_mismatch&provider=deputy`);
  expect((await app.store.connections.get(deputyId))?.status).toBe('needs_reauth');
  expect(landing(await playReconnect(deputy, deputyAction))).toBe(`${app.url}/done?connected=${deputyId}&provider=deputy`);
  expect([(await app.store.connections.list(app.owner.tenantId, app.owner.ownerId)).filter(c => c.provider === 'deputy').length,
    (await app.store.connections.get(deputyId))?.status]).toEqual([1, 'active']);

  // Shopify (fielded OAuth2): empty-body reconnect reuses stored `shop` and heals in place
  const { connection: shopifyId = '' } = await outcome((await connectOAuth(app, world, shopify)).done);
  expect(await app.jobs.markNeedsReauth(shopifyId, app.owner, 'grant_revoked')).toBe(true);
  const shopifyAction = await reconnectAction('shopify');
  expect(landing(await playReconnect(shopify, shopifyAction))).toBe(`${app.url}/done?connected=${shopifyId}&provider=shopify`);
  expect((await app.store.connections.get(shopifyId))?.status).toBe('active');

  // Linear (account-identified + revoke): mismatched account returns account_mismatch and revokes the unused grant
  const { connection: linearId = '' } = await outcome((await connectOAuth(app, world, linear)).done);
  expect(await app.jobs.markNeedsReauth(linearId, app.owner, 'grant_revoked')).toBe(true);
  const linearAction = await reconnectAction('linear');
  const revokesBefore = asked('/oauth/revoke');
  world.script(call => call.url.endsWith('/graphql') && call.body.includes('viewer'), (_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ data: { viewer: { id: 'kit-other-account', name: 'Other' } } }));
  });
  expect(landing(await playReconnect(linear, linearAction))).toBe(`${app.url}/done?error=account_mismatch&provider=linear`);
  expect([asked('/oauth/revoke') - revokesBefore, (await app.store.connections.get(linearId))?.status]).toEqual([1, 'needs_reauth']);
});

test('a rejected token-kind exchange marks needs_reauth, and markNeedsReauth enforces ownership and CAS version', async () => {
  const values = kitValues(zoominfo);
  world.serve(fakeProvider(zoominfo, { key: GOOD_KEY, values }));
  const app = await open([zoominfo]);
  const { connection = '' } = await outcome(await app.send('POST', '/integrations/connect/zoominfo', { secret: secretOf(zoominfo, GOOD_KEY), values }));
  world.script(call => call.url.endsWith('/oauth/v1/token'), (_req, res) => {
    res.writeHead(401, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'invalid_client' }));
  });
  const api = await app.jobs.open(zoominfo, connection, app.owner);
  await expect(api?.companies.search({ data: { type: 'CompanySearch', attributes: {} } }).next()).rejects.toThrow(ProviderHttpError);
  expect(await app.store.connections.get(connection)).toMatchObject({ status: 'needs_reauth', lastError: 'rejected' });

  // Stale expectedVersion and another owner are refused; current version succeeds
  const currentVersion = (await app.store.connections.read(connection))?.version ?? 0;
  expect(await app.jobs.markNeedsReauth(connection, other(app), 'reauth_required')).toBe(false);
  expect(await app.jobs.markNeedsReauth(connection, app.owner, 'reauth_required', { expectedVersion: currentVersion + 99 })).toBe(false);
  expect(await app.jobs.markNeedsReauth(connection, app.owner, 'reauth_required', { expectedVersion: currentVersion })).toBe(true);
  expect((await app.store.connections.get(connection))?.lastError).toBe('reauth_required');
});

test('KEK rotation (rewrapTenantKey + rewrapAllTenantKeys) works end-to-end', async () => {
  world.serve(fakeProvider(stored, { key: GOOD_KEY }));
  const k1 = randomBytes(32), k2 = randomBytes(32);
  const app = await openApp(world, [stored], { keySource: keySource({ 1: k1 }), keysOnRedis: false });
  apps.push(app);
  const secondTenant: Owner = { tenantId: `${app.owner.tenantId}-2`, ownerId: 'kit-owner-2' };
  const [c1, c2] = [await connectStored(app, app.owner), await connectStored(app, secondTenant)];

  // Rotate both tenants from KEK v1 to v2 through a scoped tenantKeys.list (safe on CI's shared Postgres DB)
  const scopedStore = { ...app.store, tenantKeys: { ...app.store.tenantKeys, list: () => Promise.resolve([app.owner.tenantId, secondTenant.tenantId]) } };
  const makeJobs = (ks: ReturnType<typeof keySource>) => integrations({
    entries: [stored], baseUrl: app.base, store: scopedStore, keys: app.keys, keySource: ks,
    user: () => Promise.resolve(app.owner), returnTo: '/done', onRevokeFailed: () => undefined, fetch: world.fetch,
  });
  const rotator = makeJobs(keySource({ 1: k1, 2: k2 }));
  expect(await rotator.rewrapAllTenantKeys()).toEqual({ rotated: 2, skipped: 0, conflicts: 0 });
  expect(await rotator.rewrapAllTenantKeys()).toEqual({ rotated: 0, skipped: 2, conflicts: 0 });
  expect(await rotator.rewrapTenantKey(app.owner.tenantId)).toBe(false);

  // Drop KEK v1 completely: both connections still decrypt and call the provider under KEK v2 alone
  const v2Only = makeJobs(keySource({ 2: k2 }));
  expect(await (await v2Only.open(stored, c1, app.owner))?.json('/bucket')).toEqual({});
  expect(await (await v2Only.open(stored, c2, secondTenant))?.json('/bucket')).toEqual({});
});

test('engine mechanisms end-to-end: OAuth 2 headers (Notion), named scope sets (HubSpot), JWT webhooks (Netlify/Saleor/Wix), and JSON array body (Encharge)', async () => {
  const hubspotTickets = withScopes(hubspot, ['tickets']);
  const netlifyDel = fakeDelivery(netlify.webhook, { url: 'https://kit.test/wh', body: { id: 'n-1' } });
  const saleorDel = fakeDelivery(saleor.webhook, { url: 'https://kit.test/wh', body: { id: 's-1' } });
  const wixDel = fakeDelivery(wix.webhook, { url: 'https://kit.test/wh', body: { id: 'w-1' } });
  world.serve([
    ...fakeProvider(notion, { key: GOOD_KEY, expiresIn: 30 }),
    ...fakeProvider(hubspotTickets, { key: GOOD_KEY }),
    ...fakeProvider(encharge, { key: GOOD_KEY }),
  ]);
  const app = await open([notion, hubspotTickets, netlify, saleor, wix, encharge], {
    webhookSecrets: {
      netlify: ['rotated-old', netlifyDel.secret],
      saleor: saleorDel.secret,
      wix: wixDel.secret,
    },
  });

  // 1. Notion OAuth 2: exchange, refresh, and revoke all carry Notion-Version: 2026-03-11
  const { connection: notionId = '' } = await outcome((await connectOAuth(app, world, notion)).done, notion);
  expect((await nearExpiry(() => app.send('POST', `/calls/notion/${notionId}/pages.markdown`, { pageId: 'p1' }))).status).toBe(200);
  expect((await app.send('DELETE', `/integrations/connections/${notionId}`)).status).toBe(204);
  const notionOAuth = world.seen.filter(c => /\/v1\/oauth\/(?:token|revoke)$/u.test(new URL(c.url).pathname));
  expect(notionOAuth.length).toBe(3);
  expect(notionOAuth.every(c => c.headers['notion-version'] === '2026-03-11')).toBe(true);
  expect(JSON.parse(notionOAuth[2]?.body ?? '')).toEqual({ token: GOOD_KEY });

  // 2. Named scope sets: HubSpot + ['tickets'] asks the expanded scopes in the authorize redirect
  const start = await postStart(app, hubspotTickets, new URLSearchParams());
  const askedScopes = new URL(start.headers.get('location') ?? '').searchParams.get('scope')?.split(' ') ?? [];
  expect(askedScopes).toContain('crm.objects.tickets.read');
  expect(askedScopes).toContain('crm.objects.contacts.read');

  // 3. JWT / JWS webhooks (Netlify HS256 rotated, Saleor RS256 detached JWKS, Wix RS256 body-JWT)
  for (const [id, del] of [['netlify', netlifyDel], ['saleor', saleorDel], ['wix', wixDel]] as const) {
    const raw = Buffer.from(await del.request.clone().arrayBuffer());
    const ok = await app.fetch(`${app.base}/webhooks/${id}`, { method: 'POST', headers: del.request.headers, body: raw });
    expect(ok.status).toBe(200);
    const bad = await app.fetch(`${app.base}/webhooks/${id}`, { method: 'POST', headers: del.request.headers, body: Buffer.concat([raw, Buffer.from(' ')]) });
    expect(bad.status).toBe(401);
  }
  expect(app.deliveries.map(d => d.entry.id)).toEqual(['netlify', 'saleor', 'wix']);

  // 4. Whole JSON array request body: Encharge people.create sends raw JSON array directly on the wire
  const { connection: enchargeId = '' } = await outcome(await app.send('POST', '/integrations/connect/encharge', { secret: secretOf(encharge, GOOD_KEY) }));
  const before = world.seen.length;
  const created = await app.send('POST', `/calls/encharge/${enchargeId}/people.create`, { people: [{ email: 'ada@example.test', firstName: 'Ada' }] });
  expect(created.status).toBe(200);
  const wire = world.seen.slice(before).find(c => c.method === 'POST' && new URL(c.url).pathname.endsWith('/people'));
  expect(JSON.parse(wire?.body ?? '')).toEqual([{ email: 'ada@example.test', firstName: 'Ada' }]);
});
