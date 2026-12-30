import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { expect, inject, onTestFinished, test, vi } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import type { Delivery } from '0-integrations/handler';
import { pipedriveCrm } from '0-integrations/pipedrive';
import { fakePipedrive } from '0-integrations/pipedrive/fake';
import { syncWorker } from '0-integrations/sync';
import { fakeDelivery } from '0-integrations/testing';
import { queryOf, testDatabase } from './support/database.js';
import { keyConnect, openApp } from './support/derive.js';
import { openWorld } from './support/world.js';

const url = inject('databaseUrl');
const SOON = { timeout: 20_000, interval: 100 };

test.skipIf(url === '')('a change in Pipedrive is stored seconds after its webhook, on a schedule of five minutes, and one whose webhook is lost is stored by the next scheduled pass', { timeout: 90_000 }, async () => {
  const { url: databaseUrl, drop } = await testDatabase(url);
  const key = signInWith(pipedrive, 'key'), { secret } = fakeDelivery(pipedrive.webhook, { url: 'https://kit.test' }), errors: unknown[] = [];
  // The worker needs the app, and the app's deliveries go to the worker.
  let deliver: (delivery: Delivery) => Promise<void> = () => Promise.resolve();
  const world = await openWorld(), sql = postgres(databaseUrl, { max: 4 });
  const app = await openApp(world, [key], { databaseUrl, webhookSecrets: { pipedrive: secret }, onDelivery: delivery => deliver(delivery) });
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [pipedriveCrm()], pollMs: 50, onError: error => { errors.push(error); } });
  deliver = worker.onDelivery;

  // The fake account is company 1 as seen by its user 1, so that is whose webhook this is.
  const persons = [{ id: 12, name: 'Ana Lima', update_time: '2026-02-03T04:05:06Z' }], deals = [{ id: 3, title: 'Lumen renewal', update_time: '2026-03-09T00:00:00Z' }];
  world.serve(fakePipedrive(() => ({ companyDomain: 'kit', apiToken: 'kit-token', persons, deals })));
  const { connection = '' } = await keyConnect(app, key, { companyDomain: 'kit', apiToken: 'kit-token' });
  expect(await worker.enable(connection, app.owner, { streams: ['contacts', 'deals'] })).toBe(true);
  const stop = new AbortController(), running = worker.run(stop.signal);
  onTestFinished(async () => { stop.abort(); await running; await Promise.all([sql.end(), app.close(), world.close()]); await drop(); });

  const stored = async (stream: string) => (await sql<{ id: string }[]>`select id from integrations.records
    where connection_id = ${connection} and stream = ${stream} and payload is not null order by id`).map(({ id }) => id);
  const waits = async () => Object.fromEntries((await worker.status(connection, app.owner)).map(({ stream, state, nextRunAt }) => [stream, state === 'idle' ? Date.parse(nextRunAt) - Date.now() : 0]));
  const { request: signed } = fakeDelivery(pipedrive.webhook, { url: `${app.base}/webhooks/pipedrive` });
  const tell = (meta: Readonly<Record<string, string>>, headers = signed.headers) => app.fetch(new Request(signed.url, { method: 'POST', headers,
    body: JSON.stringify({ meta: { version: '2.0', id: randomUUID(), action: 'create', company_id: '1', user_id: '7', webhook_owner_id: '1', ...meta }, data: null, previous: null }) }));

  // Both lists are read once, and then wait five minutes.
  await vi.waitFor(async () => { expect(await stored('contacts')).toEqual(['12']); expect(await stored('deals')).toEqual(['3']); }, SOON);
  await vi.waitFor(async () => { expect(Math.min(...Object.values(await waits()))).toBeGreaterThan(4 * 60_000); }, SOON);

  // Someone adds a person, and Pipedrive says so: the person is stored within seconds, and the deals are not asked for.
  persons.push({ id: 13, name: 'Rui Paz', update_time: new Date().toISOString() });
  expect((await tell({ entity: 'person', entity_id: '13' })).status).toBe(200);
  await vi.waitFor(async () => { expect(await stored('contacts')).toEqual(['12', '13']); }, SOON);
  expect((await waits()).deals).toBeGreaterThan(4 * 60_000);

  // A webhook of another company, one of another user of this company, and one with a wrong password move nothing.
  await vi.waitFor(async () => { expect((await waits()).contacts).toBeGreaterThan(4 * 60_000); }, SOON);
  for (const whose of [{ company_id: '2' }, { webhook_owner_id: '2' }]) expect((await tell({ entity: 'deal', entity_id: '3', ...whose })).status).toBe(200);
  expect((await tell({ entity: 'deal', entity_id: '3' }, new Headers({ authorization: `Basic ${btoa('kit:wrong')}`, 'content-type': 'application/json' }))).status).toBe(401);
  expect(Math.min(...Object.values(await waits()))).toBeGreaterThan(4 * 60_000);

  // A deal is added and its webhook never comes: nothing is stored until the schedule comes round, here by moving the five minutes forward.
  deals.push({ id: 4, title: 'Lumen expansion', update_time: new Date().toISOString() });
  await sql`update integrations.syncs set next_run_at = now() where connection_id = ${connection} and stream = 'deals'`;
  await vi.waitFor(async () => { expect(await stored('deals')).toEqual(['3', '4']); }, SOON);
  expect(errors).toEqual([]);
});
