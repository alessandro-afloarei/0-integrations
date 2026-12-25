import postgres from 'postgres';
import { expect, inject, onTestFinished, test } from 'vitest';
import { stripe } from '0-integrations/catalogue/stripe';
import { catalogueSource, syncWorker } from '0-integrations/sync';
import { queryOf, testDatabase } from './support/database.js';
import { keyConnect, openApp, sentFor } from './support/derive.js';
import { emulatorRefusal, holder, openEmulator } from './support/emulator.js';

const url = inject('databaseUrl');
const refusal = await emulatorRefusal();
const SEEDED = ['cus_kit1', 'cus_kit2', 'cus_kit3', 'cus_kit4', 'cus_kit5'];

test.skipIf(url === '' || refusal !== undefined)('the sync worker keeps a copy of an emulated Stripe account', async () => {
  // A worker claims any stream that is due, so this one gets a database no other test file has.
  const database = await testDatabase(url);
  const sql = postgres(database.url, { max: 2 });
  const held = holder();
  onTestFinished(async () => {
    await held.close();
    await sql.end();
    await database.drop();
  }, 30_000);
  const world = await held.add(openEmulator('stripe', { stripe: { api_keys: ['sk_test_kit'],
    customers: SEEDED.map(id => ({ id, email: `${id}@example.com` })) } }, [['https://api.stripe.com', '']]));
  // The emulator serves no GET /v1/balance, the entry's identify, so that one request is answered here.
  // The request is built once: building it uses up the body of a write.
  const app = await held.add(openApp({ ...world, fetch: (input, init) => {
    const request = new Request(input, init);
    return request.url === 'https://api.stripe.com/v1/balance' ? Promise.resolve(Response.json({})) : world.fetch(request);
  } }, [stripe], { databaseUrl: database.url }));
  const { connection: connectionId } = await keyConnect(app, stripe, { secretKey: 'sk_test_kit' });
  if (!connectionId) throw new Error('key connect failed');
  const api = await app.jobs.open(stripe, connectionId, app.owner);
  if (!api) throw new Error('missing connection');

  // With onChanges the same record may be handed over more than once, so each step compares a set.
  const handed = new Set<string>();
  const handedOver = () => {
    const all = [...handed].sort();
    handed.clear();
    return all;
  };
  const errors: unknown[] = [];
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql),
    sources: [catalogueSource(stripe, { customers: { operation: 'customers.list' } })],
    onChanges: ({ records, deleted }) => {
      for (const { id, kind } of records) handed.add(`${id} ${kind}`);
      for (const id of deleted) handed.add(`${id} deleted`);
      return Promise.resolve();
    },
    onError: error => { errors.push(error); } });
  const drain = async () => {
    await worker.tick({ until: Date.now() + 40_000 });
    expect(errors).toEqual([]);
    expect(await worker.status(connectionId, app.owner)).toMatchObject([{ state: 'idle', reason: null, pass: null }]);
  };
  const nextPass = async () => {
    expect(await worker.restart(connectionId, app.owner, 'customers')).toBe(true);
    await drain();
  };
  const rows = () => sql<{ id: string; payload: unknown; deleted: boolean }[]>`select id, payload, deleted_at is not null as deleted
    from integrations.records where connection_id = ${connectionId} and stream = 'customers' order by id collate "C"`;
  const row = async (id: string) => (await rows()).find(each => each.id === id);
  const listRequests = () => world.answered.filter(sentFor(stripe.operations['customers.list']));

  // What the emulator lists, in its order: the seeded customers and one of its own.
  const listed: string[] = [];
  for await (const { id } of api.customers.list()) listed.push(id);
  expect(listed).toHaveLength(6);
  expect(listed).toEqual(expect.arrayContaining(SEEDED));
  const ids = [...listed].sort();
  const requestsBefore = listRequests().length;

  // 1. The first pass copies every customer, over three pages, with a field the entry does not declare.
  expect(await worker.enable(connectionId, app.owner, { args: { customers: { limit: 2 } } })).toBe(true);
  await drain();
  expect(listRequests().slice(requestsBefore).map(call => new URL(call.url).searchParams.get('starting_after'))).toEqual([null, listed[1], listed[3]]);
  expect((await rows()).map(each => each.id)).toEqual(ids);
  expect((await rows())[0]?.payload).toHaveProperty('object', 'customer');
  expect(handedOver()).toEqual(ids.map(id => `${id} new`));

  // 2. A customer created and one renamed at the provider arrive with the next pass, and nothing else does.
  const created = await api.customers.create({ name: 'Created', email: 'created@example.com' });
  await api.customers.update({ id: 'cus_kit1', name: 'Renamed' });
  await nextPass();
  expect((await rows()).map(each => each.id)).toEqual([...ids, created.id].sort());
  expect((await row('cus_kit1'))?.payload).toMatchObject({ name: 'Renamed' });
  expect(handedOver()).toEqual([`${created.id} new`, 'cus_kit1 changed'].sort());

  // 3. A customer deleted at the provider is marked after two full passes that miss it, not after one.
  expect((await api.request('/customers/cus_kit2', { method: 'DELETE' })).data).toMatchObject({ id: 'cus_kit2', deleted: true });
  await nextPass();
  expect(await row('cus_kit2')).toMatchObject({ deleted: false });
  expect(handedOver()).toEqual([]);
  await nextPass();
  expect(await row('cus_kit2')).toMatchObject({ deleted: true, payload: null });
  expect(handedOver()).toEqual(['cus_kit2 deleted']);
  expect(await worker.status(connectionId, app.owner)).toMatchObject([{ stream: 'customers', state: 'idle', live: 6, deleted: 1 }]);
}, 60_000);
