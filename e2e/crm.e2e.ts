import postgres from 'postgres';
import { expect, inject, onTestFinished, test } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { hubspot } from '0-integrations/catalogue/hubspot';
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import { crmRecord, type CrmCompany, type CrmContact, type CrmDeal } from '0-integrations/crm';
import { hubspotCrm } from '0-integrations/hubspot';
import { fakeHubSpot } from '0-integrations/hubspot/fake';
import { pipedriveCrm } from '0-integrations/pipedrive';
import { fakePipedrive } from '0-integrations/pipedrive/fake';
import { syncWorker } from '0-integrations/sync';
import { queryOf, testDatabase } from './support/database.js';
import { connectOAuth, keyConnect, OAUTH_CLIENT, openApp, outcome } from './support/derive.js';
import { openWorld } from './support/world.js';

const url = inject('databaseUrl');

test.skipIf(url === '')('a HubSpot account and a Pipedrive account are read as one shape, from the changes handed over and from the stored rows', { timeout: 60_000 }, async () => {
  const { url: databaseUrl, drop } = await testDatabase(url);
  const pipedriveKey = signInWith(pipedrive, 'key');
  const world = await openWorld(), app = await openApp(world, [hubspot, pipedriveKey], { databaseUrl }), sql = postgres(databaseUrl, { max: 4 });
  onTestFinished(async () => { await Promise.all([sql.end(), app.close(), world.close()]); await drop(); });

  // The same contact, company and deal, as each CRM keeps them.
  world.serve([...fakeHubSpot({ client: OAUTH_CLIENT, redirectUri: `${app.base}/callback/hubspot`, hubId: 42, dealCompanies: {}, pipelines: [], owners: [],
    contacts: [{ id: '501', updatedAt: '2026-02-03T04:05:06.000Z', properties: { firstname: 'Ana', lastname: 'Lima', email: 'ana@lumen.test', phone: '+351 21 000 0000',
      jobtitle: 'Buyer', associatedcompanyid: '901', hubspot_owner_id: '77', my_tier: 'gold', fax: null } }],
    companies: [{ id: '901', updatedAt: '2026-01-05T00:00:00.000Z', properties: { name: 'Lumen', website: 'https://lumen.test', numberofemployees: '250', hubspot_owner_id: '77' } }],
    deals: [{ id: '301', updatedAt: '2026-03-09T00:00:00.000Z', properties: { dealname: 'Lumen renewal', amount: '1500.50', deal_currency_code: 'EUR', dealstage: 'contractsent',
      pipeline: 'default', closedate: '2026-04-30T00:00:00.000Z', hs_is_closed: 'false', hs_is_closed_won: 'false', hs_primary_associated_company: '901', hubspot_owner_id: '77' } }] }),
  ...fakePipedrive({ companyDomain: 'kit', apiToken: 'kit-token',
    persons: [{ id: 12, name: 'Ana Lima', first_name: 'Ana', last_name: 'Lima', add_time: '2026-01-02T03:04:05Z', update_time: '2026-02-03T04:05:06Z', owner_id: 77, org_id: 9,
      is_deleted: false, custom_fields: { tier: 'gold' }, phones: [{ value: '+351 21 000 0000', primary: true }],
      emails: [{ value: 'ana@home.test', primary: false }, { value: 'ana@lumen.test', primary: true }] }],
    organizations: [{ id: 9, name: 'Lumen', add_time: '2026-01-01T00:00:00Z', update_time: '2026-01-05T00:00:00Z', owner_id: 77, website: 'https://lumen.test', employee_count: 250,
      address: null }],
    deals: [{ id: 3, title: 'Lumen renewal', value: 1500.5, currency: 'EUR', status: 'open', stage_id: 4, pipeline_id: 1, person_id: 12, org_id: 9, owner_id: 77,
      add_time: '2026-03-01T00:00:00Z', update_time: '2026-03-09T00:00:00Z', close_time: null, expected_close_date: '2026-04-30' }] })]);
  const { connection: onHubspot = '' } = await outcome((await connectOAuth(app, world, hubspot)).done, hubspot);
  const { connection: onPipedrive = '' } = await keyConnect(app, pipedriveKey, { companyDomain: 'kit', apiToken: 'kit-token' });
  expect([onHubspot, onPipedrive]).not.toContain('');

  const handed: Record<string, CrmContact | CrmCompany | CrmDeal> = {}, errors: unknown[] = [];
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [hubspotCrm(), pipedriveCrm()], onError: error => { errors.push(error); },
    onChanges: ({ provider, stream, records }) => {
      if (stream !== 'contacts' && stream !== 'companies' && stream !== 'deals') throw new Error(`unexpected stream ${stream}`);
      for (const { raw } of records) handed[`${provider} ${stream}`] = crmRecord(provider, stream, raw);
      return Promise.resolve();
    } });
  for (const connection of [onHubspot, onPipedrive]) expect(await worker.enable(connection, app.owner)).toBe(true);
  await worker.tick({ until: Date.now() + 30_000 });
  expect(errors).toEqual([]);

  // One shape: the same person, company and deal read the same from both, apart from ids and what only one of the two CRMs has.
  const common = { ownerId: '77', raw: expect.anything() as unknown };
  expect(handed['hubspot contacts']).toEqual({ ...common, id: '501', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test'], phones: ['+351 21 000 0000'], jobTitle: 'Buyer',
    companyId: '901', createdAt: null, updatedAt: '2026-02-03T04:05:06.000Z' });
  expect(handed['pipedrive contacts']).toEqual({ ...common, id: '12', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test', 'ana@home.test'], phones: ['+351 21 000 0000'],
    companyId: '9', createdAt: '2026-01-02T03:04:05.000Z', updatedAt: '2026-02-03T04:05:06.000Z' });
  const company = { ...common, name: 'Lumen', website: 'https://lumen.test', employees: 250, updatedAt: '2026-01-05T00:00:00.000Z' };
  expect(handed['hubspot companies']).toEqual({ ...company, id: '901', createdAt: null });
  expect(handed['pipedrive companies']).toEqual({ ...company, id: '9', createdAt: '2026-01-01T00:00:00.000Z' });
  const deal = { ...common, name: 'Lumen renewal', amount: 1500.5, currency: 'EUR', status: 'open', closeDate: '2026-04-30', updatedAt: '2026-03-09T00:00:00.000Z' };
  expect(handed['hubspot deals']).toEqual({ ...deal, id: '301', stageId: 'contractsent', pipelineId: 'default', companyId: '901', createdAt: null });
  expect(handed['pipedrive deals']).toEqual({ ...deal, id: '3', stageId: '4', pipelineId: '1', companyId: '9', contactId: '12', createdAt: '2026-03-01T00:00:00.000Z' });

  // The provider's own fields stay beside the common ones, a custom one too, and an empty HubSpot property is left out.
  expect(handed['hubspot contacts']?.raw).toMatchObject({ properties: { my_tier: 'gold' } });
  expect(handed['hubspot contacts']?.raw).not.toHaveProperty('properties.fax');
  expect(handed['pipedrive contacts']?.raw).toMatchObject({ custom_fields: { tier: 'gold' }, name: 'Ana Lima' });

  // Read back later from the stored rows, with the provider from the join, a record is the same one.
  const rows = await sql<{ provider: string; stream: 'contacts' | 'companies' | 'deals'; payload: unknown }[]>`select s.provider, r.stream, r.payload from integrations.records r
    join integrations.syncs s on s.connection_id = r.connection_id and s.stream = r.stream where s.tenant_id = ${app.owner.tenantId} and r.payload is not null`;
  expect(Object.fromEntries(rows.map(({ provider, stream, payload }) => [`${provider} ${stream}`, crmRecord(provider, stream, payload)]))).toEqual(handed);
});
