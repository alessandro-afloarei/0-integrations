import postgres from 'postgres';
import { expect, inject, onTestFinished, test } from 'vitest';
import { hubspot } from '0-integrations/catalogue/hubspot';
import { hubspotCrm, type HubSpotRecord } from '0-integrations/hubspot';
import { fakeHubSpot } from '0-integrations/hubspot/fake';
import { syncWorker } from '0-integrations/sync';
import { queryOf, testDatabase } from './support/database.js';
import { connectOAuth, OAUTH_CLIENT, openApp, outcome } from './support/derive.js';
import { openWorld } from './support/world.js';

const url = inject('databaseUrl');

test.skipIf(url === '')('the worker copies HubSpot contacts with their custom properties, reads only what changed, and marks a deleted one after two full passes in a row', { timeout: 60_000 }, async () => {
  const { url: databaseUrl, drop } = await testDatabase(url);
  const world = await openWorld(), app = await openApp(world, [hubspot], { databaseUrl }), sql = postgres(databaseUrl, { max: 4 });
  onTestFinished(async () => { await Promise.all([sql.end(), app.close(), world.close()]); await drop(); });
  let contacts: HubSpotRecord[] = Array.from({ length: 250 }, (_, at) => ({ id: String(at + 1), properties: { email: `c${String(at + 1)}@example.com`, my_tier: 'gold', phone: null }, updatedAt: '2026-01-01T00:00:00.000Z' }));
  world.serve(fakeHubSpot(() => ({ client: OAUTH_CLIENT, redirectUri: `${app.base}/callback/hubspot`, hubId: 42, contacts, companies: [], deals: [], dealCompanies: {}, pipelines: [], owners: [] })));
  const { connection = '' } = await outcome((await connectOAuth(app, world, hubspot)).done, hubspot);

  const changes: string[] = [], errors: unknown[] = [];
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [hubspotCrm()], onError: error => { errors.push(error); },
    onChanges: ({ records, deleted }) => { changes.push(...records.map(({ id, kind }) => `${id} ${kind}`), ...deleted.map(id => `${id} deleted`)); return Promise.resolve(); } });
  const tick = async () => {
    changes.length = 0;
    const before = world.seen.length;
    expect(await worker.tick({ until: Date.now() + 30_000 })).toEqual({ turns: 1 });
    expect(errors).toEqual([]);
    const sent = (path: string) => world.seen.slice(before).filter(call => call.url.endsWith(path)).map(call => JSON.parse(call.body) as { properties: string[]; inputs?: unknown[] });
    // The fake answers every property, whatever is asked for, so what is asked for is looked at here.
    const searches = sent('/contacts/search'), reads = sent('/contacts/batch/read');
    expect(searches.flatMap(({ properties }) => properties)).toEqual([]);
    for (const { properties } of reads) expect(properties).toEqual(['email', 'my_tier', 'phone']);
    return { filtered: searches.map(body => JSON.stringify(body).includes('lastmodifieddate')), read: reads.map(({ inputs }) => inputs?.length) };
  };
  const stored = () => sql<{ id: string; properties: unknown; deleted: boolean }[]>`select id, payload->'properties' as properties, deleted_at is not null as deleted from integrations.records order by id::integer`;

  expect(await worker.enable(connection, app.owner, { streams: ['contacts'] })).toBe(true);
  expect(await tick()).toEqual({ filtered: [false, false], read: [100, 100, 50] });
  expect([...await stored()]).toEqual(contacts.map(({ id, properties: { email } }) => ({ id, properties: { email, my_tier: 'gold' }, deleted: false })));
  expect(changes).toHaveLength(250);

  // Changed before the pass that has just ended began, and only found now: the lookback reaches it.
  const justBefore = new Date(Date.now() - 120_000).toISOString();
  contacts = contacts.map(contact => (contact.id === '7' ? { ...contact, properties: { ...contact.properties, my_tier: 'silver' }, updatedAt: justBefore } : contact));
  await worker.syncNow(connection, app.owner);
  expect(await tick()).toEqual({ filtered: [true], read: [1] });
  expect(changes).toEqual(['7 changed']);
  expect((await stored())[6]?.properties).toMatchObject({ my_tier: 'silver' });

  contacts = contacts.filter(({ id }) => id !== '9');
  for (const marked of [[], ['9 deleted']]) {
    await worker.restart(connection, app.owner, 'contacts');
    await tick();
    expect(changes).toEqual(marked);
  }
  expect((await stored()).filter(({ deleted }) => deleted).map(({ id }) => id)).toEqual(['9']);
});
