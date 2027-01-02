import { createHash, createHmac, randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { afterEach, beforeEach, describe, expect, inject, test } from 'vitest';
import { defineProvider, type Entry } from '0-integrations/catalogue';
import { integrations, type Delivery, type Owner } from '0-integrations/handler';
import { catalogueSource, syncWorker } from '0-integrations/sync';
import { fakeProvider, memoryKeys } from '0-integrations/testing';
import { queryOf, testDatabase } from './support/database.js';
import { KIT_USER, keyConnect, openApp, type App } from './support/derive.js';
import { loopbackFetch, openWorld } from './support/world.js';

const url = inject('databaseUrl');
const fields = [{ name: 'apiKey', title: 'API key', secret: true }] as const;
const paging = { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } } as const;
const list = (path: string) => ({ path, paging: 'cursor', records: 'items', result: { items: [{ id: 'string' }], 'next?': 'string' } }) as const;
// The provider signs with a secret that each of its customers can read in their own account.
const forms = defineProvider({ id: 'forms', name: 'Forms', fields, auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.forms.test' }, identify: { request: { path: '/me' }, id: 'id' }, paging,
  operations: { 'answers.list': { ...list('/answers'), since: { param: 'since' }, params: { since: { in: 'query', type: 'string' } } }, 'forms.list': list('/forms') },
  webhook: { kind: 'hmac', header: 'x-signature', signed: '{url}{body}', deliveryId: { body: ['id'] }, challenge: { echo: 'challenge', when: { path: 'type', equals: 'hello' } } } });
const calls = defineProvider({ ...forms, id: 'calls', name: 'Calls', auth: [{ kind: 'key' }], webhook: { kind: 'hmac', header: 'x-signature', deliveryId: { body: ['id'] },
  deauthorize: { when: { path: 'type', equals: 'removed' }, account: 'account' } } });
const signedElsewhere = defineProvider({ ...forms, id: 'elsewhere', name: 'Elsewhere', webhook: { kind: 'ed25519', header: 'x-signature' } });
const silent = defineProvider({ id: 'silent', name: 'Silent', fields, auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.silent.test' } });
const entries: readonly Entry[] = [forms, calls, signedElsewhere, silent];

describe('a webhook address for each connection, on a real Postgres', { timeout: 30_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  let own: Awaited<ReturnType<typeof testDatabase>>, sql: postgres.Sql, world: Awaited<ReturnType<typeof openWorld>>, app: App, deliver: (delivery: Delivery) => Promise<void>;
  const ana: Owner = { tenantId: 'tenant-a', ownerId: 'ana' }, ben: Owner = { tenantId: 'tenant-b', ownerId: 'ben' };
  beforeEach(async () => {
    own = await testDatabase(url);
    sql = postgres(own.url, { max: 4 });
    world = await openWorld();
    deliver = () => Promise.resolve();
    app = await openApp(world, entries, { databaseUrl: own.url, webhookSecrets: { forms: 'shared-secret' }, onDelivery: delivery => deliver(delivery) });
    world.serve([{ url: /\/me$/u, respond: request => Response.json({ id: request.headers.get('authorization')?.slice('Bearer '.length) }) }, { url: /\.test\//u, respond: () => Response.json({ items: [] }) },
      ...fakeProvider(silent, { key: 'any' })]);
  });
  afterEach(async () => { await Promise.all([sql.end(), app.close(), world.close()]); await own.drop(); });

  const connect = async (entry: Entry, owner: Owner, apiKey: string = randomUUID()) => {
    const page: typeof app.page = (input, init) => app.fetch(input, { ...init, headers: [...new Headers(init?.headers), ['origin', app.url], [KIT_USER, `${owner.tenantId}:${owner.ownerId}`]] });
    return (await keyConnect({ ...app, page }, entry, { apiKey })).connection ?? '';
  };
  const addressOf = async (id: string, owner: Owner, options?: Parameters<typeof app.jobs.webhook>[2]) => {
    const found = await app.jobs.webhook(id, owner, options);
    if (!found) throw new Error('no address');
    return found;
  };
  // A delivery as the provider signs one. `forms` signs the address too.
  const send = async (to: string, secret: string, body: object, signsUrl = true) => {
    const text = JSON.stringify(body), signature = createHmac('sha256', secret).update((signsUrl ? to : '') + text).digest('hex');
    const answer = await loopbackFetch(to, { method: 'POST', body: text, headers: { 'x-signature': signature } });
    return answer.status;
  };

  test('each connection has an address and a secret of its own, and what one customer signs is never another\'s', async () => {
    const [a, b] = [await connect(forms, ana), await connect(forms, ben)], [hookA, hookB] = [await addressOf(a, ana), await addressOf(b, ben)];
    expect([hookA.url, hookB.url]).toEqual([`${app.base}/webhooks/forms/${a}`, `${app.base}/webhooks/forms/${b}`]);
    expect(hookA.secret).not.toBe(hookB.secret);
    expect(hookA.secret.length).toBeGreaterThan(40);
    // The same each time it is asked for, also by two at once.
    expect(await addressOf(a, ana)).toEqual(hookA);

    expect([await send(hookA.url, hookA.secret, { id: 1 }), await send(hookB.url, hookB.secret, { id: 1 })]).toEqual([200, 200]);
    // One id at two addresses is two deliveries, and once more at one is the same.
    expect(await send(hookA.url, hookA.secret, { id: 1 })).toBe(200);
    expect(app.deliveries.map(({ connection, events }) => [connection, events])).toEqual([[{ id: a, ...ana }, [{ id: '1', duplicate: false }]], [{ id: b, ...ben }, [{ id: '1', duplicate: false }]]]);

    const shared = `${app.base}/webhooks/forms`;
    expect([await send(hookB.url, hookA.secret, { id: 2 }), await send(hookA.url, 'shared-secret', { id: 3 }), await send(shared, hookA.secret, { id: 4 })]).toEqual([401, 401, 401]);
    expect(app.deliveries).toHaveLength(2);
    expect(await send(shared, 'shared-secret', { id: 5 })).toBe(200);
    expect(app.deliveries.at(-1)?.connection).toBeNull();
    expect(app.events.filter(event => event.type.startsWith('webhook.')).map(event => [event.type, 'connectionId' in event ? event.connectionId : undefined])).toEqual([
      ['webhook.delivered', a], ['webhook.delivered', b], ['webhook.delivered', a], ['webhook.rejected', b], ['webhook.rejected', a], ['webhook.rejected', undefined], ['webhook.delivered', undefined]]);
  });

  test('two first calls at once agree on one secret, and another owner is told of none', async () => {
    const id = await connect(forms, ana), found = await Promise.all(Array.from({ length: 6 }, () => app.jobs.webhook(id, ana)));
    expect(new Set(found.map(each => each?.secret)).size).toBe(1);
    expect(await send(found[0]?.url ?? '', found[0]?.secret ?? '', { id: 1 })).toBe(200);
    expect([await app.jobs.webhook(id, ben), await app.jobs.webhook(id, { ...ana, ownerId: 'eve' }), await app.jobs.webhook('none', ana)]).toEqual([null, null, null]);
  });

  test('an address nobody asked for, of another provider, or of a connection that is gone, is no address', async () => {
    const [id, other] = [await connect(forms, ana), await connect(calls, ana)];
    const at = (path: string) => `${app.base}/webhooks/${path}`, post = (path: string) => send(at(path), 'x', { id: 1 });
    expect([await post(`forms/${id}`), await post('forms/none'), await post('none/x'), await post(`forms/${id}/more`)]).toEqual([404, 404, 404, 404]);
    const hook = await addressOf(id, ana);
    await addressOf(other, ana);
    expect(await send(at(`calls/${id}`), hook.secret, { id: 1 }, false)).toBe(404);
    expect(await send(hook.url, hook.secret, { id: 1 })).toBe(200);
    await app.jobs.disconnect(id, ana);
    expect(await send(hook.url, hook.secret, { id: 2 })).toBe(404);
    expect(app.deliveries).toHaveLength(1);
  });

  test('a secret the provider gives is kept sealed, can be changed with the old one still let in, and survives a new sign-in', async () => {
    const apiKey = randomUUID(), id = await connect(forms, ana, apiKey);
    expect(await addressOf(id, ana, { secret: 'given-by-the-provider' })).toMatchObject({ secret: 'given-by-the-provider' });
    const [kept] = await sql<{ text: string }[]>`select webhook::text as text from integrations.connections where id = ${id}`;
    expect(kept?.text).toContain('ciphertext');
    expect(kept?.text).not.toContain('given-by');
    const { url: to } = await addressOf(id, ana, { secret: ['the-new-one', 'given-by-the-provider'] });
    expect([await send(to, 'the-new-one', { id: 1 }), await send(to, 'given-by-the-provider', { id: 2 }), await send(to, 'another', { id: 3 })]).toEqual([200, 200, 401]);
    expect(await connect(forms, ana, apiKey)).toBe(id);
    expect(await addressOf(id, ana)).toEqual({ url: to, secret: 'the-new-one' });
    // The sealed sign-in of a connection does not open as its webhook secret.
    await sql`update integrations.connections set webhook = sealed where id = ${id}`;
    await expect(app.jobs.webhook(id, ana)).rejects.toThrow('secret_unavailable');
  });

  test('a challenge at a connection\'s address is answered with its own secret', async () => {
    const id = await connect(forms, ana), { url: to, secret } = await addressOf(id, ana), body = JSON.stringify({ type: 'hello', challenge: 'abc' });
    const ask = (key: string) => loopbackFetch(to, { method: 'POST', body, headers: { 'x-signature': createHmac('sha256', key).update(to + body).digest('hex') } });
    expect(await (await ask(secret)).json()).toEqual({ challenge: 'abc' });
    expect((await ask('shared-secret')).status).toBe(401);
  });

  test('a customer cannot have another\'s connection removed by signing that it was', async () => {
    const account = randomUUID(), [a, b] = [await connect(calls, ana), await connect(calls, ben, account)], hookA = await addressOf(a, ana), hookB = await addressOf(b, ben);
    await sql`update integrations.connections set kind = 'oauth2'`;
    expect(await send(hookA.url, hookA.secret, { id: 1, type: 'removed', account }, false)).toBe(200);
    expect(await app.store.connections.get(b)).not.toBeNull();
    expect(await send(hookB.url, hookB.secret, { id: 1, type: 'removed', account }, false)).toBe(200);
    expect([await app.store.connections.get(a), await app.store.connections.get(b)]).toMatchObject([{ id: a }, null]);
  });

  test('a notice at the shared address is known again after an update of the library, by the key it always had', async () => {
    const text = JSON.stringify({ type: 'removed', account: 'nobody' }), plain = defineProvider({ ...calls, id: 'plain', webhook: { kind: 'hmac', header: 'x-signature', deauthorize: { when: { path: 'type', equals: 'removed' }, account: 'account' } } });
    const shared = await openApp(world, [plain], { databaseUrl: own.url, webhookSecrets: { plain: 'shared-secret' } });
    try {
      expect(await send(`${shared.base}/webhooks/plain`, 'shared-secret', { type: 'removed', account: 'nobody' }, false)).toBe(200);
      expect(shared.added.map(([key]) => key)).toContain(`webhook:deauthorized:${createHash('sha256').update('plain').update(text).digest('base64url')}`);
    } finally { await shared.close(); }
  });

  test('a delivery wakes the synced streams of its own connection that can read what changed, and nobody else\'s', async () => {
    const source = catalogueSource(forms, { answers: { operation: 'answers.list' }, forms: { operation: 'forms.list' } });
    const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [source] }), [a, b] = [await connect(forms, ana), await connect(forms, ben)];
    deliver = worker.onDelivery;
    for (const [id, owner] of [[a, ana], [b, ben]] as const) await worker.enable(id, owner);
    await sql`update integrations.syncs set next_run_at = now() + interval '1 hour'`;
    const { url: to, secret } = await addressOf(a, ana), due = () => sql`select connection_id as id, stream from integrations.syncs where next_run_at < now() + interval '1 minute' order by 1, 2`;
    expect(await send(to, secret, { id: 1 })).toBe(200);
    expect(await due()).toEqual([{ id: a, stream: 'answers' }]);
    // Where the source reads the delivery, it says which streams. The account it names is the customer's to choose, and counts for nothing.
    const reading = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [{ ...source, wakes: () => [{ account: 'the account of ben', streams: ['forms'] }, { account: 'x', streams: ['forms'] }] }] });
    deliver = reading.onDelivery;
    await sql`update integrations.syncs set next_run_at = now() + interval '1 hour'`;
    expect(await send(to, secret, { id: 2 })).toBe(200);
    expect(await due()).toEqual([{ id: a, stream: 'forms' }]);
  });

  test('what cannot work is said when the address is asked for', async () => {
    const [id, other, none] = [await connect(forms, ana), await connect(signedElsewhere, ana), await connect(silent, ana, 'any')];
    await expect(app.jobs.webhook(none, ana)).rejects.toThrow(new TypeError('webhook_unknown: silent'));
    // Only the provider has the key it signs with.
    await expect(app.jobs.webhook(other, ana)).rejects.toThrow(new TypeError('webhook_secret_required: elsewhere'));
    await expect(app.jobs.webhook(other, ana, { secret: 'a'.repeat(64) })).resolves.toMatchObject({ secret: 'a'.repeat(64) });
    for (const secret of ['', [], ['a', '']]) await expect(app.jobs.webhook(id, ana, { secret })).rejects.toThrow(new TypeError('webhook_secret_invalid: forms'));
    const narrow = (connections: typeof app.store.connections, webhooks: Parameters<typeof integrations>[0]['webhooks'], keys = memoryKeys() as Parameters<typeof integrations>[0]['keys']) => integrations({ entries,
      baseUrl: 'https://app.test/api', store: { ...app.store, connections }, keys, keySource: app.keySource, user: () => Promise.resolve(null), returnTo: '/', onRevokeFailed: () => undefined, ...webhooks && { webhooks } });
    const onDelivery = () => Promise.resolve(), without = { ...app.store.connections }, blind = memoryKeys() as Partial<ReturnType<typeof memoryKeys>>;
    delete without.webhook;
    delete blind.get;
    await expect(narrow(without, { onDelivery }).webhook(id, ana)).rejects.toThrow(new TypeError('store_webhook_missing'));
    await expect(narrow(app.store.connections, undefined).webhook(id, ana)).rejects.toThrow(new TypeError('webhook_unknown: forms'));
    await expect(narrow(app.store.connections, { onDelivery }, blind as ReturnType<typeof memoryKeys>).webhook(id, ana)).rejects.toThrow(new TypeError('keys_get_missing: forms'));
    // No secret for all customers is needed where each has its own.
    await expect(narrow(app.store.connections, { onDelivery }).webhook(id, ana)).resolves.toMatchObject({ url: `https://app.test/api/webhooks/forms/${id}` });
  });
});
