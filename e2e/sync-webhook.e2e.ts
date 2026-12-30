import { createHmac, randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { expect, inject, onTestFinished, test, vi } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { hubspot } from '0-integrations/catalogue/hubspot';
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import type { Delivery } from '0-integrations/handler';
import { hubspotCrm, type HubSpotRecord } from '0-integrations/hubspot';
import { fakeHubSpot } from '0-integrations/hubspot/fake';
import { pipedriveCrm } from '0-integrations/pipedrive';
import { fakePipedrive } from '0-integrations/pipedrive/fake';
import { syncWorker } from '0-integrations/sync';
import { fakeDelivery } from '0-integrations/testing';
import { accountSecret } from '0-integrations/webhooks';
import { queryOf, testDatabase } from './support/database.js';
import { connectOAuth, keyConnect, OAUTH_CLIENT, openApp, outcome } from './support/derive.js';
import { openWorld } from './support/world.js';

const url = inject('databaseUrl');
const SOON = { timeout: 20_000, interval: 100 };

test.skipIf(url === '')('the worker has Pipedrive send its webhooks: a change is stored seconds after it, one whose webhook is lost by the next scheduled pass, and a webhook that is gone is made again', { timeout: 90_000 }, async () => {
  const { url: databaseUrl, drop } = await testDatabase(url);
  const key = signInWith(pipedrive, 'key'), { secret } = fakeDelivery(pipedrive.webhook, { url: 'https://kit.test' }), errors: unknown[] = [];
  // The worker needs the app, and the app's deliveries go to the worker.
  let deliver: (delivery: Delivery) => Promise<void> = () => Promise.resolve();
  const world = await openWorld(), sql = postgres(databaseUrl, { max: 4 });
  const app = await openApp(world, [key], { databaseUrl, webhookSecrets: { pipedrive: secret }, onDelivery: delivery => deliver(delivery) });
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [pipedriveCrm()], pollMs: 50, onError: error => { errors.push(error); },
    webhooks: { baseUrl: app.base, secrets: { pipedrive: secret } } });
  deliver = worker.onDelivery;

  const persons = [{ id: 12, name: 'Ana Lima', update_time: '2026-02-03T04:05:06Z' }], deals = [{ id: 3, title: 'Lumen renewal', update_time: '2026-03-09T00:00:00Z' }];
  const webhooks: (Record<string, unknown> & { id: number })[] = [];
  world.serve(fakePipedrive(() => ({ companyDomain: 'kit', apiToken: 'kit-token', persons, deals, webhooks })));
  const { connection = '' } = await keyConnect(app, key, { companyDomain: 'kit', apiToken: 'kit-token' });
  expect(await worker.enable(connection, app.owner, { streams: ['contacts', 'deals'] })).toBe(true);
  const stop = new AbortController(), running = worker.run(stop.signal);
  onTestFinished(async () => { stop.abort(); await running; await Promise.all([sql.end(), app.close(), world.close()]); await drop(); });

  const stored = async (stream: string) => (await sql<{ id: string }[]>`select id from integrations.records
    where connection_id = ${connection} and stream = ${stream} and payload is not null order by id`).map(({ id }) => id);
  const waits = async () => Object.fromEntries((await worker.status(connection, app.owner)).map(({ stream, state, nextRunAt }) => [stream, state === 'idle' ? Date.parse(nextRunAt) - Date.now() : 0]));
  // What Pipedrive sends for the account's one webhook: to its address, with its user and password, as its owner in its company.
  const tell = (meta: Readonly<Record<string, string>>, pair?: string) => {
    const hook: Record<string, unknown> = webhooks[0] ?? {}, text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');
    return app.fetch(new Request(text(hook.subscription_url), { method: 'POST',
      headers: { authorization: `Basic ${btoa(pair ?? `${text(hook.http_auth_user)}:${text(hook.http_auth_password)}`)}`, 'content-type': 'application/json' },
      body: JSON.stringify({ meta: { version: '2.0', id: randomUUID(), action: 'create', company_id: text(hook.company_id), user_id: '7', webhook_owner_id: text(hook.owner_id), ...meta }, data: null, previous: null }) }));
  };

  // Both lists are read once, and then wait five minutes. The two passes, which began at once, leave one webhook for every event, to the handler.
  await vi.waitFor(async () => { expect(await stored('contacts')).toEqual(['12']); expect(await stored('deals')).toEqual(['3']); }, SOON);
  await vi.waitFor(async () => { expect(Math.min(...Object.values(await waits()))).toBeGreaterThan(4 * 60_000); }, SOON);
  expect(webhooks).toEqual([expect.objectContaining({ subscription_url: `${app.base}/webhooks/pipedrive`, event_action: '*', event_object: '*', version: '2.0' })]);
  // What the account can read of its webhook is a password of its own, not the handler's secret.
  expect(`${String(webhooks[0]?.http_auth_user)}:${String(webhooks[0]?.http_auth_password)}`).toBe(accountSecret(secret, '1:1'));
  expect(accountSecret(secret, '1:1')).not.toBe(secret);

  // Someone adds a person, and Pipedrive says so: the person is stored within seconds, and the deals are not asked for.
  // Another account's delivery came first with the same id, which makes this one no duplicate.
  persons.push({ id: 13, name: 'Rui Paz', update_time: new Date().toISOString() });
  const id = randomUUID();
  expect((await tell({ id, entity: 'person', entity_id: '13', company_id: '2' }, secret)).status).toBe(200);
  expect((await tell({ id, entity: 'person', entity_id: '13' })).status).toBe(200);
  await vi.waitFor(async () => { expect(await stored('contacts')).toEqual(['12', '13']); }, SOON);
  expect((await waits()).deals).toBeGreaterThan(4 * 60_000);

  // With the password read from this account, a delivery that names another company, or another user of this one, is refused. With the handler's own secret
  // it is let in, and moves nothing: nobody connected that account. A wrong password is refused.
  await vi.waitFor(async () => { expect((await waits()).contacts).toBeGreaterThan(4 * 60_000); }, SOON);
  for (const whose of [{ company_id: '2' }, { webhook_owner_id: '2' }]) {
    expect((await tell({ entity: 'deal', entity_id: '3', ...whose })).status).toBe(401);
    expect((await tell({ entity: 'deal', entity_id: '3', ...whose }, secret)).status).toBe(200);
  }
  expect((await tell({ entity: 'deal', entity_id: '3' }, 'kit-user:wrong')).status).toBe(401);
  expect(Math.min(...Object.values(await waits()))).toBeGreaterThan(4 * 60_000);

  // A deal is added and its webhook never comes: nothing is stored until the schedule comes round, here by moving the five minutes forward.
  deals.push({ id: 4, title: 'Lumen expansion', update_time: new Date().toISOString() });
  await sql`update integrations.syncs set next_run_at = now() where connection_id = ${connection} and stream = 'deals'`;
  await vi.waitFor(async () => { expect(await stored('deals')).toEqual(['3', '4']); }, SOON);

  // Pipedrive deletes a webhook that kept failing: the next full pass makes it again, and its deliveries arrive as before.
  webhooks.length = 0;
  await worker.restart(connection, app.owner, 'deals');
  await vi.waitFor(() => { expect(webhooks).toEqual([expect.objectContaining({ subscription_url: `${app.base}/webhooks/pipedrive` })]); }, SOON);
  await vi.waitFor(async () => { expect((await waits()).contacts).toBeGreaterThan(4 * 60_000); }, SOON);
  persons.push({ id: 14, name: 'Eva Sol', update_time: new Date().toISOString() });
  expect((await tell({ entity: 'person', entity_id: '14' })).status).toBe(200);
  await vi.waitFor(async () => { expect(await stored('contacts')).toEqual(['12', '13', '14']); }, SOON);

  // And when the app stops syncing the connection, the webhook goes with the records.
  await worker.remove(connection, app.owner);
  expect(webhooks).toEqual([]);
  expect(await stored('contacts')).toEqual([]);
  expect(errors).toEqual([]);
});

test.skipIf(url === '')('a HubSpot webhook, signed as HubSpot signs one, has the contacts of the account it names read seconds later, and the deals left alone', { timeout: 90_000 }, async () => {
  const { url: databaseUrl, drop } = await testDatabase(url);
  const secret = 'the-app-client-secret', errors: unknown[] = [];
  let deliver: (delivery: Delivery) => Promise<void> = () => Promise.resolve();
  const world = await openWorld(), sql = postgres(databaseUrl, { max: 4 });
  const app = await openApp(world, [hubspot], { databaseUrl, webhookSecrets: { hubspot: secret }, onDelivery: delivery => deliver(delivery) });
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [hubspotCrm()], pollMs: 50, onError: error => { errors.push(error); } });
  deliver = worker.onDelivery;

  const contact = (id: string): HubSpotRecord => ({ id, properties: { email: `c${id}@example.com` }, updatedAt: new Date().toISOString() });
  const contacts = [contact('1')];
  world.serve(fakeHubSpot(() => ({ client: OAUTH_CLIENT, redirectUri: `${app.base}/callback/hubspot`, hubId: 42, contacts, companies: [], deals: [], dealCompanies: {}, pipelines: [], owners: [] })));
  const { connection = '' } = await outcome((await connectOAuth(app, world, hubspot)).done, hubspot);
  expect(await worker.enable(connection, app.owner, { streams: ['contacts', 'deals'] })).toBe(true);
  const stop = new AbortController(), running = worker.run(stop.signal);
  onTestFinished(async () => { stop.abort(); await running; await Promise.all([sql.end(), app.close(), world.close()]); await drop(); });

  const stored = async () => (await sql<{ id: string }[]>`select id from integrations.records where connection_id = ${connection} and stream = 'contacts' and payload is not null order by id`).map(({ id }) => id);
  const waits = async () => Object.fromEntries((await worker.status(connection, app.owner)).map(({ stream, state, nextRunAt }) => [stream, state === 'idle' ? Date.parse(nextRunAt) - Date.now() : 0]));
  // What HubSpot sends to the app's one target address: a list of events, each with the account it happened in. Signed here by hand, as HubSpot's page on
  // validating requests has it: the method, the address, the body and the time in milliseconds, with the app's client secret, in base64.
  const target = `${app.base}/webhooks/hubspot`;
  const tell = (portalId: number, { signedFor = target, at = Date.now(), sent = at }: { signedFor?: string; at?: number; sent?: number } = {}) => {
    const body = JSON.stringify([{ eventId: 1, subscriptionId: 25, portalId, appId: 7, occurredAt: at, subscriptionType: 'contact.creation', attemptNumber: 0, objectId: 2 }]);
    return app.fetch(new Request(target, { method: 'POST', body, headers: { 'content-type': 'application/json',
      'x-hubspot-signature-v3': createHmac('sha256', secret).update(`POST${signedFor}${body}${String(at)}`).digest('base64'), 'x-hubspot-request-timestamp': String(sent) } }));
  };

  await vi.waitFor(async () => { expect(await stored()).toEqual(['1']); }, SOON);
  await vi.waitFor(async () => { expect(Math.min(...Object.values(await waits()))).toBeGreaterThan(4 * 60_000); }, SOON);

  // A contact is added in another account that installed the app, then in this one: only this one's delivery has the contacts read, and the deals wait on.
  contacts.push(contact('2'));
  expect((await tell(43)).status).toBe(200);
  expect(Math.min(...Object.values(await waits()))).toBeGreaterThan(4 * 60_000);
  expect((await tell(42)).status).toBe(200);
  await vi.waitFor(async () => { expect(await stored()).toEqual(['1', '2']); }, SOON);
  expect((await waits()).deals).toBeGreaterThan(4 * 60_000);

  // A delivery whose signature is of another address, or of another moment than the one it states, is refused. So is one from more than five minutes ago.
  await vi.waitFor(async () => { expect((await waits()).contacts).toBeGreaterThan(4 * 60_000); }, SOON);
  expect((await tell(42, { signedFor: `${target}?to=elsewhere` })).status).toBe(401);
  expect((await tell(42, { sent: Date.now() - 1000 })).status).toBe(401);
  expect((await tell(42, { at: Date.now() - 4 * 60_000 })).status).toBe(200);
  await vi.waitFor(async () => { expect((await waits()).contacts).toBeGreaterThan(4 * 60_000); }, SOON);
  expect((await tell(42, { at: Date.now() - 6 * 60_000 })).status).toBe(401);
  expect(Math.min(...Object.values(await waits()))).toBeGreaterThan(4 * 60_000);
  expect(errors).toEqual([]);
});
