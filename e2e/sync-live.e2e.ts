import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import postgres from 'postgres';
import { expect, inject, onTestFinished, test } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { hubspot } from '0-integrations/catalogue/hubspot';
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import { crmRecord } from '0-integrations/crm';
import { hubspotCrm } from '0-integrations/hubspot';
import { mcpHandler } from '0-integrations/mcp';
import { pipedriveCrm } from '0-integrations/pipedrive';
import { syncWorker, type Source } from '0-integrations/sync';
import { agentTools, searchTools } from '0-integrations/tools';
import { queryOf, testDatabase } from './support/database.js';
import { keyConnect, openApp } from './support/derive.js';
import { realFetch, type World } from './support/world.js';

// Real accounts, so these run only when their variables are set. Use test accounts: the Pipedrive case writes.
const url = inject('databaseUrl');
const { INTEGRATIONS_LIVE_PIPEDRIVE_DOMAIN: companyDomain = '', INTEGRATIONS_LIVE_PIPEDRIVE_TOKEN: apiToken = '',
  INTEGRATIONS_LIVE_HUBSPOT_TOKEN: accessToken = '' } = process.env;

// Both entries sign in with OAuth 2 first; a test account connects with its key.
const pipedriveKey = signInWith(pipedrive, 'key'), hubspotKey = signInWith(hubspot, 'key');
// Pipedrive allows an API token 20 requests in 2 seconds. This file's own calls take the pace of the source, which they share through the connection.
const PACE = { minIntervalMs: 150 };
const INSTANT = expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u) as string, DIGITS = expect.stringMatching(/^\d+$/u) as string;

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

test.skipIf(url === '' || companyDomain === '' || apiToken === '')('the sync worker keeps a copy of a real Pipedrive account, read in the common shape', async () => {
  const live = await openLive(pipedriveKey, /\.pipedrive\.com$/u, pipedriveCrm(), { companyDomain, apiToken });
  const { app, connectionId, worker } = live;
  const api = await app.jobs.open(pipedriveKey, connectionId, app.owner, PACE);
  if (!api) throw new Error('missing connection');
  // What this case adds to the account it takes away again. A raw request is not retried, so a refusal or a failed request leaves a person: each is tried, then the ones left are named.
  const made = new Set<string>();
  const make = async (number: number) => {
    const id = String((await api.persons.create({ name: `Sync live ${String(number)}`, emails: [{ value: `sync-live-${String(number)}@example.com`, primary: true }] })).data.id);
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
  // The common streams, each with the list of Pipedrive behind it.
  const lists = { contacts: () => api.persons.list(), companies: () => api.organizations.list(), deals: () => api.deals.list() };
  const paths = { contacts: 'persons', companies: 'organizations', deals: 'deals' };
  const others = ['companies', 'deals'] as const;
  const listed = async (stream: keyof typeof lists = 'contacts') => {
    const ids: string[] = [];
    for await (const { id } of lists[stream]()) ids.push(String(id));
    return ids.sort((a, b) => Number(a) - Number(b));
  };
  const stored = async (stream = 'contacts') => (await live.rows(stream)).filter(row => !row.deleted).map(row => row.id);
  const contact = async (id: string) => (await live.rows('contacts')).find(row => row.id === id);
  const nextFullPass = async () => {
    expect(await worker.restart(connectionId, app.owner, 'contacts')).toBe(true);
    await live.drain();
  };
  const [first, second, third] = [await make(1), await make(2), await make(3)];

  // 1. The first pass copies every person, two to a page, with a field the entry does not declare, and every organization and deal.
  expect(await worker.enable(connectionId, app.owner, { args: { contacts: { limit: 2 } } })).toBe(true);
  await live.drain();
  const before = await listed();
  expect(before).toEqual(expect.arrayContaining([first, second, third]));
  expect(await stored()).toEqual(before);
  expect((await contact(first))?.payload).toMatchObject({ name: 'Sync live 1', is_deleted: false });
  const rest: string[] = [];
  for (const stream of others) {
    const ids = await listed(stream);
    expect(await stored(stream)).toEqual(ids);
    rest.push(...ids.map(id => `${stream} ${id} new`));
  }
  expect(live.handedOver()).toEqual([...before.map(id => `contacts ${id} new`), ...rest].sort());

  // 2. What was copied reads in the common shape: the person this case made, and every company and deal of the account.
  expect(crmRecord('pipedrive', 'contacts', (await contact(first))?.payload)).toMatchObject({ id: first, firstName: 'Sync', lastName: 'live 1',
    emails: ['sync-live-1@example.com'], phones: [], companyId: null, ownerId: DIGITS, createdAt: INSTANT, updatedAt: INSTANT });
  for (const { payload } of await live.rows('companies')) expect(crmRecord('pipedrive', 'companies', payload)).toMatchObject({ name: expect.any(String) as string, ownerId: DIGITS, createdAt: INSTANT });
  for (const { payload } of await live.rows('deals')) {
    expect(crmRecord('pipedrive', 'deals', payload)).toMatchObject({ name: expect.any(String) as string, amount: expect.any(Number) as number,
      currency: expect.stringMatching(/^[A-Z]{3}$/u) as string, status: expect.stringMatching(/^(open|won|lost)$/u) as string, stageId: DIGITS, pipelineId: DIGITS, ownerId: DIGITS });
  }

  // 3. A person created and one renamed arrive with a changes pass. Each list is asked only for what changed, and the pages of persons follow a cursor.
  const fourth = await make(4);
  await api.persons.update({ id: Number(second), name: 'Sync live 2 renamed' });
  const asked = live.sent.length;
  expect(await worker.syncNow(connectionId, app.owner)).toBe(3);
  await live.drain();
  const pages = (stream: keyof typeof paths) => live.sent.slice(asked).filter(({ pathname }) => pathname === `/api/v2/${paths[stream]}`).map(({ searchParams }) => searchParams);
  for (const stream of ['contacts', ...others] as const) expect([...new Set(pages(stream).map(query => query.has('updated_since')))]).toEqual([true]);
  expect([...new Set(pages('contacts').slice(1).map(query => query.has('cursor')))]).toEqual([true]);
  expect(live.handedOver()).toEqual([`contacts ${fourth} new`, `contacts ${second} changed`].sort());
  expect(crmRecord('pipedrive', 'contacts', (await contact(second))?.payload)).toMatchObject({ firstName: 'Sync', lastName: 'live 2 renamed' });

  // 4. A person deleted at Pipedrive is marked after two full passes that miss it, not after one.
  await drop(third);
  expect(made).not.toContain(third);
  await nextFullPass();
  expect(await stored()).toContain(third);
  expect(live.handedOver()).toEqual([]);
  await nextFullPass();
  expect(await contact(third)).toMatchObject({ deleted: true, payload: null });
  expect(live.handedOver()).toEqual([`contacts ${third} deleted`]);
  expect(await stored()).toEqual(await listed());
}, 180_000);

test.skipIf(url === '' || companyDomain === '' || apiToken === '')('an agent\'s tools read a real Pipedrive account a page at a time, directly and through an MCP endpoint, and write to it only when allowed', async () => {
  const { app, connectionId } = await openLive(pipedriveKey, /\.pipedrive\.com$/u, pipedriveCrm(), { companyDomain, apiToken });
  const api = await app.jobs.open(pipedriveKey, connectionId, app.owner, PACE);
  if (!api) throw new Error('missing connection');
  const listed: string[] = [];
  for await (const { id } of api.persons.list()) listed.push(String(id));

  // Reads only: the pair of tools finds the list of persons and reads all of it, two at a time.
  const [search, run] = searchTools(agentTools(pipedriveKey, api));
  expect(((await search.execute({ query: 'pipedrive persons list' })) as { name: string }[])[0]?.name).toBe('pipedrive_persons_list');
  const read: string[] = [];
  for (let cursor: string | null | undefined; cursor !== null;) {
    const page = await run.execute({ name: 'pipedrive_persons_list', args: { limit: 2, ...(cursor ? { cursor } : {}) } }) as { records: { id: number }[]; cursor: string | null };
    read.push(...page.records.map(({ id }) => String(id)));
    ({ cursor } = page);
  }
  expect(read).toEqual(listed);
  await expect(run.execute({ name: 'pipedrive_persons_create', args: { name: 'Blocked' } })).rejects.toThrow(new TypeError('tool_unknown: pipedrive_persons_create'));

  // The same through an MCP endpoint and the official client, with the tools built again for each request as an app's route does.
  const endpoint = mcpHandler({ name: 'live', version: '1.0.0' });
  const mcp = new Client({ name: 'live-client', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
  await mcp.connect(new StreamableHTTPClientTransport(new URL('http://mcp.test/mcp'), { fetch: (input, init) => endpoint(new Request(input, init),
    searchTools(agentTools(pipedriveKey, api, { cursorKey: { secret: 'a-secret-of-32-characters-or-more', scope: connectionId } }))) }));
  const overMcp: string[] = [];
  for (let cursor: string | null | undefined; cursor !== null;) {
    const { content } = await mcp.callTool({ name: 'run_tool', arguments: { name: 'pipedrive_persons_list', args: { limit: 2, ...(cursor ? { cursor } : {}) } } }) as { content: { text: string }[] };
    const page = JSON.parse(content[0]?.text ?? '{}') as { records: { id: number }[]; cursor: string | null };
    overMcp.push(...page.records.map(({ id }) => String(id)));
    ({ cursor } = page);
  }
  expect(overMcp).toEqual(listed);
  await mcp.close();

  // With writes allowed, a tool adds a person, which this case takes away again.
  const [create] = agentTools(pipedriveKey, api, { allow: ['write'], operations: ['persons.create'] });
  const { data: { id } } = await create?.execute({ name: 'Sync live tool' }) as { data: { id: number } };
  onTestFinished(async () => { expect((await api.request(`/v2/persons/${String(id)}`, { method: 'DELETE' })).status).toBe(200); }, 30_000);
  expect((await api.persons.get({ id }))?.data).toMatchObject({ id, name: 'Sync live tool' });
}, 180_000);

test.skipIf(url === '' || accessToken === '')('the sync worker keeps a copy of a real HubSpot account, read in the common shape', async () => {
  const live = await openLive(hubspotKey, /^api\.hubapi\.com$/u, hubspotCrm(), { accessToken });
  const { app, connectionId, worker } = live;
  const api = await app.jobs.open(hubspotKey, connectionId, app.owner);
  if (!api) throw new Error('missing connection');
  const streams = ['companies', 'contacts', 'deals'] as const;
  // Every record of an object as HubSpot lists it, with the properties asked for.
  const listed = async (object: string, properties = '') => {
    const records: { id: string; properties: Record<string, string | null> }[] = [];
    for (let after: string | undefined = '0'; after !== undefined;) {
      const { status, data } = await api.request(`/crm/v3/objects/${object}?limit=100&after=${after}&properties=${properties}`);
      expect(status).toBe(200);
      const page = data as { results: typeof records; paging?: { next?: { after?: string } } };
      records.push(...page.results);
      after = page.paging?.next?.after;
    }
    return records.sort((a, b) => Number(a.id) - Number(b.id));
  };

  // 1. The first pass copies every record of the three objects, with its properties.
  expect(await worker.enable(connectionId, app.owner)).toBe(true);
  await live.drain();
  const all: string[] = [];
  for (const stream of streams) {
    const ids = (await listed(stream)).map(({ id }) => id), rows = await live.rows(stream);
    expect(rows.map(row => row.id)).toEqual(ids);
    for (const { payload } of rows) expect(payload).toMatchObject({ properties: { hs_object_id: expect.any(String) as string } });
    all.push(...ids.map(id => `${stream} ${id} new`));
  }
  expect(live.handedOver()).toEqual(all.sort());

  // 2. What was copied reads in the common shape, with the names and the address HubSpot itself lists.
  const contacts = await live.rows('contacts');
  for (const { id, properties: { firstname, lastname, email } } of await listed('contacts', 'firstname,lastname,email')) {
    expect(crmRecord('hubspot', 'contacts', contacts.find(row => row.id === id)?.payload)).toMatchObject({ id, firstName: firstname || null, lastName: lastname || null,
      emails: expect.arrayContaining(email ? [email] : []) as string[], phones: expect.any(Array) as string[], createdAt: INSTANT, updatedAt: INSTANT });
  }
  const companies = await live.rows('companies');
  for (const { id, properties: { name } } of await listed('companies', 'name')) {
    expect(crmRecord('hubspot', 'companies', companies.find(row => row.id === id)?.payload)).toMatchObject({ id, name: name || null, createdAt: INSTANT, updatedAt: INSTANT });
  }

  // 3. Reading everything again, and then only what changed, hands nothing over: no property moved by itself.
  for (const stream of streams) expect(await worker.restart(connectionId, app.owner, stream)).toBe(true);
  await live.drain();
  expect(await worker.syncNow(connectionId, app.owner)).toBe(streams.length);
  await live.drain();
  expect(live.handedOver()).toEqual([]);

  // 4. HubSpot names an id it does not have the way the source reads it: a record deleted between the search and the read is left out.
  const known = contacts.at(-1)?.id ?? '', missing = String(Number(known) + 1);
  const read = await api.request('/crm/v3/objects/contacts/batch/read', { method: 'POST', json: { properties: [], inputs: [{ id: known }, { id: missing }] } });
  expect([read.status, read.data]).toMatchObject([207, { results: [{ id: known }], errors: [{ category: 'OBJECT_NOT_FOUND', context: { ids: [missing] } }] }]);
}, 180_000);
