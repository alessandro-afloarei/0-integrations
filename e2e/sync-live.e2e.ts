import postgres from 'postgres';
import { expect, inject, onTestFinished, test } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { hubspot } from '0-integrations/catalogue/hubspot';
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import { hubspotCrm } from '0-integrations/hubspot';
import { catalogueSource, syncWorker, type Source } from '0-integrations/sync';
import { queryOf, testDatabase } from './support/database.js';
import { keyConnect, openApp } from './support/derive.js';
import { realFetch, type World } from './support/world.js';

// Real accounts, so these run only when their variables are set. Use test accounts: the Pipedrive case writes.
const url = inject('databaseUrl');
const { INTEGRATIONS_LIVE_PIPEDRIVE_DOMAIN: companyDomain = '', INTEGRATIONS_LIVE_PIPEDRIVE_TOKEN: apiToken = '',
  INTEGRATIONS_LIVE_HUBSPOT_TOKEN: accessToken = '' } = process.env;

// Both entries sign in with OAuth 2 first; a test account connects with its key.
// Pipedrive allows an API token 20 requests in 2 seconds. The worker and this file's own calls share the pace of the connection.
const PACE = { minIntervalMs: 150 };
const pipedriveKey = signInWith(pipedrive, 'key'), hubspotKey = signInWith(hubspot, 'key');

async function openLive(entry: typeof pipedriveKey | typeof hubspotKey, host: RegExp, source: Source, key: Readonly<Record<string, string>>) {
  const database = await testDatabase(url);
  const sql = postgres(database.url, { max: 2 });
  const sent: URL[] = [], reach = realFetch(host);
  const internet: World = { serve: () => undefined, seen: [], script: () => undefined, close: () => Promise.resolve(),
    fetch: (input, init) => {
      const request = new Request(input, init);
      sent.push(new URL(request.url));
      return reach(request);
    } };
  const app = await openApp(internet, [entry], { databaseUrl: database.url });
  onTestFinished(async () => {
    await Promise.all([sql.end(), app.close()]);
    await database.drop();
  }, 30_000);
  const { connection: connectionId, ...refusal } = await keyConnect(app, entry, key);
  if (!connectionId) throw new Error(`key connect failed: ${JSON.stringify(refusal)}`);
  // With onChanges the same record may be handed over more than once, so each step compares a set.
  const handed = new Set<string>();
  const errors: unknown[] = [];
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [source],
    onChanges: ({ stream, records, deleted }) => {
      for (const { id, kind } of records) handed.add(`${stream} ${id} ${kind}`);
      for (const id of deleted) handed.add(`${stream} ${id} deleted`);
      return Promise.resolve();
    },
    onError: error => { errors.push(error); } });
  return { app, connectionId, worker, sent,
    handedOver() {
      const all = [...handed].sort();
      handed.clear();
      return all;
    },
    async drain() {
      await worker.tick({ until: Date.now() + 60_000 });
      expect(errors).toEqual([]);
      for (const status of await worker.status(connectionId, app.owner)) expect(status).toMatchObject({ state: 'idle', reason: null, pass: null });
    },
    rows: (stream: string) => sql<{ id: string; payload: Record<string, unknown> | null; deleted: boolean }[]>`select id, payload, deleted_at is not null as deleted
      from integrations.records where connection_id = ${connectionId} and stream = ${stream} order by id::bigint` };
}

test.skipIf(url === '' || companyDomain === '' || apiToken === '')('the sync worker keeps a copy of a real Pipedrive account', async () => {
  const live = await openLive(pipedriveKey, /\.pipedrive\.com$/u, catalogueSource(pipedriveKey, { persons: { operation: 'persons.list' },
    organizations: { operation: 'organizations.list' }, deals: { operation: 'deals.list' } }, PACE), { companyDomain, apiToken });
  const { app, connectionId, worker } = live;
  const api = await app.jobs.open(pipedriveKey, connectionId, app.owner, PACE);
  if (!api) throw new Error('missing connection');
  // What this case adds to the account it takes away again. A raw request is not retried, so a refusal or a failed request leaves a person: each is tried, then the ones left are named.
  const made = new Set<string>();
  const make = async (name: string) => {
    const id = String((await api.persons.create({ name })).data.id);
    made.add(id);
    return id;
  };
  const drop = async (id: string) => {
    if ((await api.request(`/v2/persons/${id}`, { method: 'DELETE' })).status === 200) made.delete(id);
  };
  onTestFinished(async () => {
    const thrown: unknown[] = [];
    for (const id of [...made]) await drop(id).catch((error: unknown) => thrown.push(error));
    expect([[...made], thrown]).toEqual([[], []]);
  }, 30_000);
  const lists = { persons: () => api.persons.list(), organizations: () => api.organizations.list(), deals: () => api.deals.list() };
  const others = ['organizations', 'deals'] as const;
  const listed = async (stream: keyof typeof lists = 'persons') => {
    const ids: string[] = [];
    for await (const { id } of lists[stream]()) ids.push(String(id));
    return ids.sort((a, b) => Number(a) - Number(b));
  };
  const stored = async (stream = 'persons') => (await live.rows(stream)).filter(row => !row.deleted).map(row => row.id);
  const nextFullPass = async () => {
    expect(await worker.restart(connectionId, app.owner, 'persons')).toBe(true);
    await live.drain();
  };
  const [first, second, third] = [await make('Sync live 1'), await make('Sync live 2'), await make('Sync live 3')];

  // 1. The first pass copies every person, two to a page, with a field the entry does not declare, and every organization and deal.
  expect(await worker.enable(connectionId, app.owner, { args: { persons: { limit: 2 } } })).toBe(true);
  await live.drain();
  const before = await listed();
  expect(before).toEqual(expect.arrayContaining([first, second, third]));
  expect(await stored()).toEqual(before);
  expect((await live.rows('persons')).find(row => row.id === first)?.payload).toMatchObject({ name: 'Sync live 1', is_deleted: false });
  const rest: string[] = [];
  for (const stream of others) {
    const ids = await listed(stream);
    expect(await stored(stream)).toEqual(ids);
    rest.push(...ids.map(id => `${stream} ${id} new`));
  }
  expect(live.handedOver()).toEqual([...before.map(id => `persons ${id} new`), ...rest].sort());

  // 2. A person created and one renamed arrive with a changes pass. Each list is asked only for what changed, and the pages of persons follow a cursor.
  const fourth = await make('Sync live 4');
  await api.persons.update({ id: Number(second), name: 'Sync live 2 renamed' });
  const asked = live.sent.length;
  expect(await worker.syncNow(connectionId, app.owner)).toBe(3);
  await live.drain();
  const pages = (stream: string) => live.sent.slice(asked).filter(({ pathname }) => pathname === `/api/v2/${stream}`).map(({ searchParams }) => searchParams);
  for (const stream of ['persons', ...others]) expect([...new Set(pages(stream).map(query => query.has('updated_since')))]).toEqual([true]);
  expect([...new Set(pages('persons').slice(1).map(query => query.has('cursor')))]).toEqual([true]);
  expect(live.handedOver()).toEqual([`persons ${fourth} new`, `persons ${second} changed`].sort());
  expect((await live.rows('persons')).find(row => row.id === second)?.payload).toMatchObject({ name: 'Sync live 2 renamed' });

  // 3. A person deleted at Pipedrive is marked after two full passes that miss it, not after one.
  await drop(third);
  expect(made).not.toContain(third);
  await nextFullPass();
  expect(await stored()).toContain(third);
  expect(live.handedOver()).toEqual([]);
  await nextFullPass();
  expect((await live.rows('persons')).find(row => row.id === third)).toMatchObject({ deleted: true, payload: null });
  expect(live.handedOver()).toEqual([`persons ${third} deleted`]);
  expect(await stored()).toEqual(await listed());
}, 180_000);

test.skipIf(url === '' || accessToken === '')('the sync worker keeps a copy of a real HubSpot account', async () => {
  const live = await openLive(hubspotKey, /^api\.hubapi\.com$/u, hubspotCrm(), { accessToken });
  const { app, connectionId, worker } = live;
  const api = await app.jobs.open(hubspotKey, connectionId, app.owner);
  if (!api) throw new Error('missing connection');
  const streams = ['companies', 'contacts', 'deals'] as const;
  const listed = async (object: string) => {
    const ids: string[] = [];
    for (let after: string | undefined = '0'; after !== undefined;) {
      const { status, data } = await api.request(`/crm/v3/objects/${object}?limit=100&after=${after}`);
      expect(status).toBe(200);
      const page = data as { results: { id: string }[]; paging?: { next?: { after?: string } } };
      ids.push(...page.results.map(({ id }) => id));
      after = page.paging?.next?.after;
    }
    return ids.sort((a, b) => Number(a) - Number(b));
  };

  // 1. The first pass copies every record of the three objects, with its properties.
  expect(await worker.enable(connectionId, app.owner)).toBe(true);
  await live.drain();
  const all: string[] = [];
  for (const stream of streams) {
    const ids = await listed(stream), rows = await live.rows(stream);
    expect(rows.map(row => row.id)).toEqual(ids);
    for (const { payload } of rows) expect(payload).toMatchObject({ properties: { hs_object_id: expect.any(String) as string } });
    all.push(...ids.map(id => `${stream} ${id} new`));
  }
  expect(live.handedOver()).toEqual(all.sort());

  // 2. Reading everything again, and then only what changed, hands nothing over: no property moved by itself.
  for (const stream of streams) expect(await worker.restart(connectionId, app.owner, stream)).toBe(true);
  await live.drain();
  expect(await worker.syncNow(connectionId, app.owner)).toBe(streams.length);
  await live.drain();
  expect(live.handedOver()).toEqual([]);

  // 3. HubSpot names an id it does not have the way the source reads it: a record deleted between the search and the read is left out.
  const known = (await listed('contacts')).at(-1) ?? '', missing = String(Number(known) + 1);
  const read = await api.request('/crm/v3/objects/contacts/batch/read', { method: 'POST', json: { properties: [], inputs: [{ id: known }, { id: missing }] } });
  expect([read.status, read.data]).toMatchObject([207, { results: [{ id: known }], errors: [{ category: 'OBJECT_NOT_FOUND', context: { ids: [missing] } }] }]);
}, 180_000);
