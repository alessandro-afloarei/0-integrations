import postgres from 'postgres';
import { expect, inject, onTestFinished, test } from 'vitest';
import { attioCrm } from '0-integrations/attio';
import { fakeAttio } from '0-integrations/attio/fake';
import { defineProvider, signInWith, withScopes } from '0-integrations/catalogue';
import { attio } from '0-integrations/catalogue/attio';
import { close } from '0-integrations/catalogue/close';
import { hubspot } from '0-integrations/catalogue/hubspot';
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import { salesforce } from '0-integrations/catalogue/salesforce';
import { closeCrm } from '0-integrations/close';
import { fakeClose } from '0-integrations/close/fake';
import { crmCreate, crmFields, crmForm, crmGaps, crmObjects, crmRecord, crmUpdate, type CrmActivity, type CrmCompany, type CrmContact, type CrmDeal, type CrmNote, type CrmOwner, type CrmProvider, type CrmShape, type CrmStage, type CrmStream, type CrmTask } from '0-integrations/crm';
import { hubspotCrm } from '0-integrations/hubspot';
import { fakeHubSpot } from '0-integrations/hubspot/fake';
import { pipedriveCrm } from '0-integrations/pipedrive';
import { fakePipedrive } from '0-integrations/pipedrive/fake';
import { salesforceCrm } from '0-integrations/salesforce';
import { fakeSalesforce } from '0-integrations/salesforce/fake';
import { catalogueSource, syncWorker } from '0-integrations/sync';
import { fakeProvider } from '0-integrations/testing';
import { queryOf, testDatabase } from './support/database.js';
import { connectOAuth, GOOD_KEY, keyConnect, OAUTH_CLIENT, openApp, outcome } from './support/derive.js';
import { openWorld } from './support/world.js';

const url = inject('databaseUrl');

test.skipIf(url === '')('a HubSpot account, a Pipedrive account, a Salesforce org, an Attio workspace and a Close organisation are read as one shape, from the changes handed over and from the stored rows', { timeout: 60_000 }, async () => {
  const { url: databaseUrl, drop } = await testDatabase(url);
  const pipedriveKey = signInWith(pipedrive, 'key'), attioKey = signInWith(attio, 'key'), closeKey = signInWith(close, 'key');
  const world = await openWorld(), app = await openApp(world, [hubspot, pipedriveKey, salesforce, attioKey, closeKey], { databaseUrl }), sql = postgres(databaseUrl, { max: 4 });
  onTestFinished(async () => { await Promise.all([sql.end(), app.close(), world.close()]); await drop(); });

  // The same contact, company, deal, owner, deal stage, note, task and meeting, as each CRM keeps them.
  world.serve([
    // What each account calls its fields. The fakes of HubSpot and of Close answer that themselves.
    { method: 'GET', url: /^https:\/\/kit\.pipedrive\.com\/api\/v2\/personFields/u, respond: () => Response.json({ success: true, data: [{ field_name: 'Tier', field_code: 'tier', field_type: 'varchar', is_custom_field: true, options: null }] }) },
    { method: 'GET', url: /^https:\/\/kit\.my\.salesforce\.com\/services\/data\/v67\.0\/sobjects\/Contact\/describe$/u, respond: () => Response.json({ fields: [{ name: 'Tier__c', label: 'Tier', type: 'string', custom: true, picklistValues: [] }] }) },
    { method: 'GET', url: /^https:\/\/api\.attio\.com\/v2\/objects\/people\/attributes/u, respond: () => Response.json({ data: [{ title: 'Tier', api_slug: 'my_tier', type: 'text', is_system_attribute: false, is_archived: false }] }) },
    ...fakeHubSpot({ client: OAUTH_CLIENT, redirectUri: `${app.base}/callback/hubspot`, hubId: 42, dealCompanies: {},
    pipelines: [{ id: 'default', label: 'Sales', stages: [{ id: 'contractsent', label: 'Contract sent', displayOrder: 4, metadata: { probability: '0.9' }, archived: false }] }],
    owners: [{ id: '77', email: 'sam@lumen.test', firstName: 'Sam', lastName: 'Lee' }],
    activities: { meetings: { associations: {}, records: [{ id: '7002', createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-02T11:00:00.000Z',
      properties: { hs_meeting_title: 'Kick-off', hs_meeting_start_time: '2026-03-06T09:00:00.000Z', hs_meeting_end_time: '2026-03-06T10:00:00.000Z', hubspot_owner_id: '77' } }] },
    tasks: { associations: {}, records: [{ id: '9001', createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-03T11:00:00.000Z',
      properties: { hs_task_subject: 'Send the offer', hs_task_status: 'NOT_STARTED', hs_timestamp: '2026-03-06T09:00:00.000Z', hubspot_owner_id: '77' } }] } },
    notes: [{ id: '8001', updatedAt: '2026-03-02T11:00:00.000Z', properties: { hs_note_body: 'Ana wants the offer by Friday', hubspot_owner_id: '77' } }],
    contacts: [{ id: '501', updatedAt: '2026-02-03T04:05:06.000Z', properties: { firstname: 'Ana', lastname: 'Lima', email: 'ana@lumen.test', phone: '+351 21 000 0000',
      jobtitle: 'Buyer', associatedcompanyid: '901', hubspot_owner_id: '77', my_tier: 'gold', fax: null } }],
    companies: [{ id: '901', updatedAt: '2026-01-05T00:00:00.000Z', properties: { name: 'Lumen', website: 'https://lumen.test', numberofemployees: '250', hubspot_owner_id: '77',
      industry: 'COMPUTER_SOFTWARE', city: 'Lisboa', country: 'Portugal' } }],
    deals: [{ id: '301', updatedAt: '2026-03-09T00:00:00.000Z', properties: { dealname: 'Lumen renewal', amount: '1500.50', deal_currency_code: 'EUR', dealstage: 'contractsent',
      pipeline: 'default', closedate: '2026-04-30T00:00:00.000Z', hs_is_closed: 'false', hs_is_closed_won: 'false', hs_primary_associated_company: '901', hubspot_owner_id: '77' } }] }),
  ...fakePipedrive({ companyDomain: 'kit', apiToken: 'kit-token',
    activities: [{ id: 71, subject: 'Kick-off', type: 'meeting', done: false, due_date: '2026-03-06', due_time: '09:00:00', duration: '01:00:00', owner_id: 77, person_id: 12,
      org_id: 9, deal_id: 3, add_time: '2026-03-02T10:00:00Z', update_time: '2026-03-02T11:00:00Z' }, { id: 91, subject: 'Send the offer', type: 'task', done: false, due_date: '2026-03-06', owner_id: 77, person_id: 12, org_id: 9, deal_id: 3,
      add_time: '2026-03-02T10:00:00Z', update_time: '2026-03-03T11:00:00Z' }],
    notes: [{ id: 81, content: 'Ana wants the offer by Friday', user_id: 77, person_id: 12, org_id: 9, deal_id: 3, add_time: '2026-03-02 10:00:00', update_time: '2026-03-02 11:00:00' }],
    stages: [{ id: 4, name: 'Contract sent', pipeline_id: 1, order_nr: 4, deal_probability: 90, is_deleted: false }],
    users: [{ id: 77, name: 'Sam Lee', email: 'sam@lumen.test', active_flag: true, created: '2025-06-01 08:00:00', modified: '2026-01-05 00:00:00' }],
    persons: [{ id: 12, name: 'Ana Lima', first_name: 'Ana', last_name: 'Lima', add_time: '2026-01-02T03:04:05Z', update_time: '2026-02-03T04:05:06Z', owner_id: 77, org_id: 9,
      is_deleted: false, custom_fields: { tier: 'gold' }, phones: [{ value: '+351 21 000 0000', primary: true }],
      emails: [{ value: 'ana@home.test', primary: false }, { value: 'ana@lumen.test', primary: true }] }],
    organizations: [{ id: 9, name: 'Lumen', add_time: '2026-01-01T00:00:00Z', update_time: '2026-01-05T00:00:00Z', owner_id: 77, website: 'https://lumen.test', employee_count: 250,
      address: { value: 'Lisboa, Portugal', route: null, street_number: null, locality: 'Lisboa', admin_area_level_1: null, postal_code: null, country: 'Portugal' } }],
    deals: [{ id: 3, title: 'Lumen renewal', value: 1500.5, currency: 'EUR', status: 'open', stage_id: 4, pipeline_id: 1, person_id: 12, org_id: 9, owner_id: 77,
      add_time: '2026-03-01T00:00:00Z', update_time: '2026-03-09T00:00:00Z', close_time: null, expected_close_date: '2026-04-30' }] }),
  // The org answers who is signed in and the queries, and the fake derived from the entry answers the OAuth sign-in with the org's address.
  ...fakeSalesforce({ domain: 'kit', token: GOOD_KEY,
    Event: [{ Id: '00U000000000000071', Subject: 'Kick-off', StartDateTime: '2026-03-06T09:00:00.000+0000', EndDateTime: '2026-03-06T10:00:00.000+0000', IsChild: false,
      WhoId: '003000000000000012', WhatId: '006000000000000003', AccountId: '001000000000000009', OwnerId: '005000000000000077',
      CreatedDate: '2026-03-02T10:00:00.000+0000', LastModifiedDate: '2026-03-02T11:00:00.000+0000', SystemModstamp: '2026-03-02T11:00:00.000+0000' }],
    Task: [{ Id: '00T000000000000091', Subject: 'Send the offer', IsClosed: false, ActivityDate: '2026-03-06', WhoId: '003000000000000012', WhatId: '006000000000000003',
      AccountId: '001000000000000009', OwnerId: '005000000000000077', CreatedDate: '2026-03-02T10:00:00.000+0000', LastModifiedDate: '2026-03-03T11:00:00.000+0000',
      SystemModstamp: '2026-03-03T11:00:00.000+0000' }],
    Note: [{ Id: '002000000000000081', Body: 'Ana wants the offer by Friday', ParentId: '006000000000000003', OwnerId: '005000000000000077',
      CreatedDate: '2026-03-02T10:00:00.000+0000', LastModifiedDate: '2026-03-02T11:00:00.000+0000', SystemModstamp: '2026-03-02T11:00:00.000+0000' }],
    OpportunityStage: [{ Id: '01J000000000000004', ApiName: 'Negotiation/Review', MasterLabel: 'Contract sent', SortOrder: 4, DefaultProbability: 90, IsActive: true,
      IsClosed: false, IsWon: false }],
    User: [{ Id: '005000000000000077', Name: 'Sam Lee', Email: 'sam@lumen.test', IsActive: true, CreatedDate: '2025-06-01T08:00:00.000+0000',
      LastModifiedDate: '2026-01-05T00:00:00.000+0000', SystemModstamp: '2026-01-05T00:00:00.000+0000' }],
    Contact: [{ Id: '003000000000000012', FirstName: 'Ana', LastName: 'Lima', Email: 'ana@lumen.test', Phone: '+351 21 000 0000', Title: 'Buyer', Fax: null, Tier__c: 'gold',
      AccountId: '001000000000000009', OwnerId: '005000000000000077', CreatedDate: '2026-01-02T03:04:05.000+0000', LastModifiedDate: '2026-02-03T04:05:06.000+0000',
      SystemModstamp: '2026-02-03T04:05:06.000+0000' }],
    Account: [{ Id: '001000000000000009', Name: 'Lumen', Website: 'https://lumen.test', NumberOfEmployees: 250, OwnerId: '005000000000000077', Industry: 'Technology',
      BillingCity: 'Lisboa', BillingCountry: 'Portugal', BillingStreet: null,
      CreatedDate: '2026-01-01T00:00:00.000+0000', LastModifiedDate: '2026-01-05T00:00:00.000+0000', SystemModstamp: '2026-01-05T00:00:00.000+0000' }],
    Opportunity: [{ Id: '006000000000000003', Name: 'Lumen renewal', Amount: 1500.5, CurrencyIsoCode: 'EUR', StageName: 'Negotiation/Review', CloseDate: '2026-04-30', IsClosed: false,
      IsWon: false, AccountId: '001000000000000009', OwnerId: '005000000000000077', CreatedDate: '2026-03-01T00:00:00.000+0000', LastModifiedDate: '2026-03-09T00:00:00.000+0000',
      SystemModstamp: '2026-03-09T00:00:00.000+0000' }] }),
  ...fakeProvider(salesforce, { key: GOOD_KEY, client: OAUTH_CLIENT, values: { instanceUrl: 'https://kit.my.salesforce.com' } }),
  // The workspace keeps a record's values by attribute, each a list, and names the object of the task by its id.
  ...fakeAttio({ workspace: key => (key === GOOD_KEY ? { workspace_id: 'ws-1', workspace_name: 'Lumen', workspace_slug: 'lumen',
    objects: [{ id: { object_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }, api_slug: 'people' }],
    members: [{ id: { workspace_member_id: 'mem-77' }, first_name: 'Sam', last_name: 'Lee', email_address: 'sam@lumen.test', access_level: 'member', created_at: '2025-06-01T08:00:00.000000000Z' }],
    stages: [{ id: { status_id: 'sta-4' }, title: 'Contract sent', is_archived: false }],
    meetings: [{ id: { workspace_id: 'ws-1', meeting_id: 'mee-71' }, title: 'Kick-off', description: '', is_all_day: false, start: { datetime: '2026-03-06T09:00:00.000Z', timezone: null },
      end: { datetime: '2026-03-06T10:00:00.000Z', timezone: null }, participants: [], created_at: '2026-03-02T10:00:00.000000000Z', created_by_actor: { type: 'workspace-member', id: 'mem-77' },
      linked_records: [{ object_slug: 'people', object_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', record_id: 'per-12' }, { object_slug: 'deals', object_id: 'obj-d', record_id: 'dea-3' }] }],
    calls: [],
    tasks: [{ id: { workspace_id: 'ws-1', task_id: 'tas-91' }, content_plaintext: 'Send the offer', deadline_at: '2026-03-06', is_completed: false, completed_at: null,
      created_at: '2026-03-02T10:00:00.000000000Z', linked_records: [{ target_object_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', target_record_id: 'per-12' }],
      assignees: [{ referenced_actor_type: 'workspace-member', referenced_actor_id: 'mem-77' }] }],
    notes: [{ id: { note_id: 'not-81' }, parent_object: 'deals', parent_record_id: 'dea-3', title: 'Offer', content_plaintext: 'Ana wants the offer by Friday',
      content_markdown: 'Ana wants the offer by Friday', created_by_actor: { type: 'workspace-member', id: 'mem-77' }, created_at: '2026-03-02T10:00:00.000000000Z' }],
    records: {
      people: [{ id: { record_id: 'per-12' }, created_at: '2026-01-02T03:04:05.000000000Z', web_url: 'https://app.attio.com/lumen/person/per-12', values: {
        name: [{ attribute_type: 'personal-name', active_until: null, first_name: 'Ana', last_name: 'Lima', full_name: 'Ana Lima' }],
        email_addresses: [{ attribute_type: 'email-address', active_until: null, email_address: 'ana@lumen.test' }],
        phone_numbers: [{ attribute_type: 'phone-number', active_until: null, phone_number: '+351210000000' }], job_title: [{ attribute_type: 'text', active_until: null, value: 'Buyer' }],
        company: [{ attribute_type: 'record-reference', active_until: null, target_object: 'companies', target_record_id: 'com-9' }],
        my_tier: [{ attribute_type: 'text', active_until: null, value: 'gold' }] } }],
      companies: [{ id: { record_id: 'com-9' }, created_at: '2026-01-01T00:00:00.000000000Z', web_url: 'https://app.attio.com/lumen/company/com-9', values: {
        name: [{ attribute_type: 'text', active_until: null, value: 'Lumen' }], domains: [{ attribute_type: 'domain', active_until: null, domain: 'lumen.test', root_domain: 'lumen.test' }],
        primary_location: [{ attribute_type: 'location', active_until: null, line_1: null, locality: 'Lisboa', region: null, postcode: null, country_code: 'PT' }] } }],
      deals: [{ id: { record_id: 'dea-3' }, created_at: '2026-03-01T00:00:00.000000000Z', web_url: 'https://app.attio.com/lumen/deals/dea-3', values: {
        name: [{ attribute_type: 'text', active_until: null, value: 'Lumen renewal' }], value: [{ attribute_type: 'currency', active_until: null, currency_value: 1500.5, currency_code: 'EUR' }],
        stage: [{ attribute_type: 'status', active_until: null, status: { id: { status_id: 'sta-4' }, title: 'Contract sent' } }],
        owner: [{ attribute_type: 'actor-reference', active_until: null, referenced_actor_type: 'workspace-member', referenced_actor_id: 'mem-77' }],
        associated_company: [{ attribute_type: 'record-reference', active_until: null, target_object: 'companies', target_record_id: 'com-9' }] } }] } } : null) }),
  // In the organisation the company is a lead, and the note, the task and the meeting are on it.
  ...fakeClose({ apiKey: 'close-kit', customFields: { contact: ['cf_tier'] },
    users: [{ id: 'user_77', first_name: 'Sam', last_name: 'Lee', email: 'sam@lumen.test', date_created: '2025-06-01T08:00:00+00:00', date_updated: '2026-01-05T00:00:00+00:00' }],
    statuses: [{ id: 'stat_4', label: 'Contract sent', type: 'active', pipeline_id: 'pipe_1' }],
    meetings: [{ _type: 'Meeting', id: 'acti_71', title: 'Kick-off', note: '', starts_at: '2026-03-06T09:00:00+00:00', ends_at: '2026-03-06T10:00:00+00:00', lead_id: 'lead_9',
      contact_id: 'cont_12', user_id: 'user_77', date_created: '2026-03-02T10:00:00+00:00', date_updated: '2026-03-02T11:00:00+00:00' }],
    tasks: [{ _type: 'lead', id: 'task_91', text: 'Send the offer', date: '2026-03-06', is_complete: false, priority: 'medium', assigned_to: 'user_77', lead_id: 'lead_9',
      contact_id: 'cont_12', date_created: '2026-03-02T10:00:00+00:00', date_updated: '2026-03-03T11:00:00+00:00' }],
    notes: [{ _type: 'Note', id: 'acti_81', note: 'Ana wants the offer by Friday', note_html: '', lead_id: 'lead_9', contact_id: null, user_id: 'user_77',
      date_created: '2026-03-02T10:00:00+00:00', date_updated: '2026-03-02T11:00:00+00:00' }],
    contacts: [{ id: 'cont_12', lead_id: 'lead_9', name: 'Ana Lima', title: 'Buyer', emails: [{ email: 'ana@lumen.test', type: 'office' }], phones: [{ phone: '+351210000000', type: 'office' }],
      'custom.cf_tier': 'gold', timezone: 'Europe/Lisbon', date_created: '2026-01-02T03:04:05+00:00', date_updated: '2026-02-03T04:05:06+00:00' }],
    leads: [{ id: 'lead_9', name: 'Lumen', url: 'https://lumen.test', addresses: [{ address_1: null, address_2: null, city: 'Lisboa', state: null, zipcode: null, country: 'PT' }],
      date_created: '2026-01-01T00:00:00+00:00', date_updated: '2026-01-05T00:00:00+00:00' }],
    opportunities: [{ id: 'oppo_3', lead_id: 'lead_9', contact_id: 'cont_12', user_id: 'user_77', status_id: 'stat_4', status_type: 'active', pipeline_id: 'pipe_1', value: 150050,
      value_currency: 'EUR', date_won: '2026-04-30', date_created: '2026-03-01T00:00:00+00:00', date_updated: '2026-03-09T00:00:00+00:00' }] })]);
  const { connection: onHubspot = '' } = await outcome((await connectOAuth(app, world, hubspot)).done, hubspot);
  const { connection: onPipedrive = '' } = await keyConnect(app, pipedriveKey, { companyDomain: 'kit', apiToken: 'kit-token' });
  const { connection: onSalesforce = '' } = await outcome((await connectOAuth(app, world, salesforce)).done, salesforce);
  const { connection: onAttio = '' } = await keyConnect(app, attioKey, { apiKey: GOOD_KEY });
  const { connection: onClose = '' } = await keyConnect(app, closeKey, { apiKey: 'close-kit' });
  expect([onHubspot, onPipedrive, onSalesforce, onAttio, onClose]).not.toContain('');

  const handed: Record<string, CrmContact | CrmCompany | CrmDeal | CrmOwner | CrmStage | CrmNote | CrmTask | CrmActivity> = {}, errors: unknown[] = [];
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [hubspotCrm(), pipedriveCrm(), salesforceCrm(), attioCrm(), closeCrm()], onError: error => { errors.push(error); },
    onChanges: ({ provider, stream, records }) => {
      for (const { raw } of records) handed[`${provider} ${stream}`] = crmRecord(provider, stream, raw);
      return Promise.resolve();
    } });
  for (const connection of [onHubspot, onPipedrive, onSalesforce, onAttio, onClose]) expect(await worker.enable(connection, app.owner)).toBe(true);
  await worker.tick({ until: Date.now() + 30_000 });
  expect(errors).toEqual([]);

  // One shape: the same person, company and deal read the same from all three, apart from ids and what only some of the CRMs have.
  const owned = { ownerId: '77', raw: expect.anything() as unknown };
  expect(handed['hubspot contacts']).toEqual({ ...owned, id: '501', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test'], phones: ['+351 21 000 0000'], jobTitle: 'Buyer',
    companyId: '901', addresses: [], createdAt: null, updatedAt: '2026-02-03T04:05:06.000Z' });
  expect(handed['pipedrive contacts']).toEqual({ ...owned, id: '12', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test', 'ana@home.test'], phones: ['+351 21 000 0000'],
    companyId: '9', createdAt: '2026-01-02T03:04:05.000Z', updatedAt: '2026-02-03T04:05:06.000Z' });
  const company = { ...owned, name: 'Lumen', website: 'https://lumen.test', employees: 250, updatedAt: '2026-01-05T00:00:00.000Z',
    addresses: [{ street: null, city: 'Lisboa', region: null, postalCode: null, country: 'Portugal' }] };
  // Pipedrive's industry is the number of an option of the account, so it has none here.
  expect(handed['hubspot companies']).toEqual({ ...company, id: '901', industry: 'COMPUTER_SOFTWARE', createdAt: null });
  expect(handed['pipedrive companies']).toEqual({ ...company, id: '9', createdAt: '2026-01-01T00:00:00.000Z' });
  const deal = { ...owned, name: 'Lumen renewal', amount: 1500.5, currency: 'EUR', status: 'open', closeDate: '2026-04-30', updatedAt: '2026-03-09T00:00:00.000Z' };
  expect(handed['hubspot deals']).toEqual({ ...deal, id: '301', stageId: 'contractsent', pipelineId: 'default', companyId: '901', createdAt: null });
  expect(handed['pipedrive deals']).toEqual({ ...deal, id: '3', stageId: '4', pipelineId: '1', companyId: '9', contactId: '12', createdAt: '2026-03-01T00:00:00.000Z' });
  const inSalesforce = { ownerId: '005000000000000077' };
  expect(handed['salesforce contacts']).toEqual({ ...owned, ...inSalesforce, id: '003000000000000012', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test'],
    phones: ['+351 21 000 0000'], jobTitle: 'Buyer', companyId: '001000000000000009', addresses: [], createdAt: '2026-01-02T03:04:05.000Z', updatedAt: '2026-02-03T04:05:06.000Z' });
  expect(handed['salesforce companies']).toEqual({ ...company, ...inSalesforce, id: '001000000000000009', industry: 'Technology', createdAt: '2026-01-01T00:00:00.000Z' });
  expect(handed['salesforce deals']).toEqual({ ...deal, ...inSalesforce, id: '006000000000000003', stageId: 'Negotiation/Review', companyId: '001000000000000009',
    createdAt: '2026-03-01T00:00:00.000Z' });

  // The owner those records name is a record too, with the id they have as `ownerId`. The fake HubSpot owner has no times.
  const owner = { name: 'Sam Lee', email: 'sam@lumen.test', active: true, raw: expect.anything() as unknown };
  expect(handed['hubspot owners']).toEqual({ ...owner, id: '77', createdAt: null, updatedAt: null });
  expect(handed['pipedrive owners']).toEqual({ ...owner, id: '77', createdAt: '2025-06-01T08:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' });
  expect(handed['salesforce owners']).toEqual({ ...owner, id: '005000000000000077', createdAt: '2025-06-01T08:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' });

  // So is the stage of the deal, under the id the deal has as `stageId`. Pipedrive's has no status, Salesforce's no pipeline, and the fakes give no times.
  const stage = { name: 'Contract sent', order: 4, probability: 0.9, active: true, createdAt: null, updatedAt: null, raw: expect.anything() as unknown };
  expect(handed['hubspot stages']).toEqual({ ...stage, id: 'contractsent', pipelineId: 'default', status: 'open' });
  expect(handed['pipedrive stages']).toEqual({ ...stage, id: '4', pipelineId: '1' });
  expect(handed['salesforce stages']).toEqual({ ...stage, id: 'Negotiation/Review', status: 'open' });

  // A note on that deal reads the same too. HubSpot's names no record, which there is an association, and a classic Salesforce note is on one record.
  const note = { body: 'Ana wants the offer by Friday', updatedAt: '2026-03-02T11:00:00.000Z', raw: expect.anything() as unknown };
  expect(handed['hubspot notes']).toEqual({ ...note, id: '8001', ownerId: '77', createdAt: null });
  expect(handed['pipedrive notes']).toEqual({ ...note, id: '81', ownerId: '77', contactId: '12', companyId: '9', dealId: '3', createdAt: '2026-03-02T10:00:00.000Z' });
  expect(handed['salesforce notes']).toEqual({ ...note, id: '002000000000000081', ownerId: '005000000000000077', contactId: null, companyId: null, dealId: '006000000000000003',
    createdAt: '2026-03-02T10:00:00.000Z' });

  // And a task about that deal. HubSpot's names no record and keeps no time of completion, Pipedrive's has no priority.
  const task = { subject: 'Send the offer', body: null, status: 'open', dueDate: '2026-03-06', createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-03T11:00:00.000Z',
    raw: expect.anything() as unknown };
  expect(handed['hubspot tasks']).toEqual({ ...task, id: '9001', ownerId: '77', priority: null, type: null });
  expect(handed['pipedrive tasks']).toEqual({ ...task, id: '91', ownerId: '77', completedAt: null, type: 'task', contactId: '12', companyId: '9', dealId: '3' });
  expect(handed['salesforce tasks']).toEqual({ ...task, id: '00T000000000000091', ownerId: '005000000000000077', completedAt: null, priority: null, type: null,
    contactId: '003000000000000012', companyId: '001000000000000009', dealId: '006000000000000003' });

  // And a meeting with that contact about that deal, which is an activity and no task. HubSpot's names no record, and a meeting has no direction.
  const meeting = { type: 'meeting', subject: 'Kick-off', body: null, startAt: '2026-03-06T09:00:00.000Z', endAt: '2026-03-06T10:00:00.000Z',
    createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-02T11:00:00.000Z', raw: expect.anything() as unknown };
  expect(handed['hubspot activities']).toEqual({ ...meeting, id: '7002', ownerId: '77' });
  expect(handed['pipedrive activities']).toEqual({ ...meeting, id: '71', ownerId: '77', contactId: '12', companyId: '9', dealId: '3' });
  expect(handed['salesforce activities']).toEqual({ ...meeting, id: '00U000000000000071', ownerId: '005000000000000077', contactId: '003000000000000012',
    companyId: '001000000000000009', dealId: '006000000000000003' });

  // The Attio workspace has the same eight, under its own ids. It keeps no time of a change, a person and a company have no owner, a deal no status or day it closes,
  // a stage only its name, and a task is one text, here about the person its link names by the id of the object.
  const inAttio = { raw: expect.anything() as unknown };
  expect(handed['attio contacts']).toEqual({ ...inAttio, id: 'per-12', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test'], phones: ['+351210000000'], jobTitle: 'Buyer',
    companyId: 'com-9', addresses: [], createdAt: '2026-01-02T03:04:05.000Z' });
  expect(handed['attio companies']).toEqual({ ...inAttio, id: 'com-9', name: 'Lumen', website: 'lumen.test', createdAt: '2026-01-01T00:00:00.000Z',
    addresses: [{ street: null, city: 'Lisboa', region: null, postalCode: null, country: 'PT' }] });
  expect(handed['attio deals']).toEqual({ ...inAttio, id: 'dea-3', name: 'Lumen renewal', amount: 1500.5, currency: 'EUR', stageId: 'sta-4', companyId: 'com-9', ownerId: 'mem-77',
    createdAt: '2026-03-01T00:00:00.000Z' });
  expect(handed['attio owners']).toEqual({ ...inAttio, id: 'mem-77', name: 'Sam Lee', email: 'sam@lumen.test', active: true, createdAt: '2025-06-01T08:00:00.000Z' });
  expect(handed['attio stages']).toEqual({ ...inAttio, id: 'sta-4', name: 'Contract sent', active: true });
  expect(handed['attio notes']).toEqual({ ...inAttio, id: 'not-81', body: 'Ana wants the offer by Friday', ownerId: 'mem-77', contactId: null, companyId: null, dealId: 'dea-3',
    createdAt: '2026-03-02T10:00:00.000Z' });
  expect(handed['attio tasks']).toEqual({ ...inAttio, id: 'tas-91', subject: 'Send the offer', status: 'open', dueDate: '2026-03-06', completedAt: null, ownerId: 'mem-77',
    contactId: 'per-12', companyId: null, createdAt: '2026-03-02T10:00:00.000Z' });
  expect(handed['attio activities']).toEqual({ ...inAttio, id: 'mee-71', type: 'meeting', subject: 'Kick-off', body: null, startAt: '2026-03-06T09:00:00.000Z',
    endAt: '2026-03-06T10:00:00.000Z', ownerId: 'mem-77', contactId: 'per-12', companyId: null, dealId: 'dea-3', createdAt: '2026-03-02T10:00:00.000Z' });

  // The Close organisation has the same eight. A contact has one name, an opportunity none, its value is in cents, and what a record is on is the lead, which is the company.
  const inClose = { raw: expect.anything() as unknown };
  expect(handed['close contacts']).toEqual({ ...inClose, id: 'cont_12', emails: ['ana@lumen.test'], phones: ['+351210000000'], jobTitle: 'Buyer', companyId: 'lead_9',
    createdAt: '2026-01-02T03:04:05.000Z', updatedAt: '2026-02-03T04:05:06.000Z' });
  expect(handed['close companies']).toEqual({ ...inClose, id: 'lead_9', name: 'Lumen', website: 'https://lumen.test', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z',
    addresses: [{ street: null, city: 'Lisboa', region: null, postalCode: null, country: 'PT' }] });
  expect(handed['close deals']).toEqual({ ...inClose, id: 'oppo_3', amount: 1500.5, currency: 'EUR', status: 'open', stageId: 'stat_4', pipelineId: 'pipe_1', closeDate: '2026-04-30',
    companyId: 'lead_9', contactId: 'cont_12', ownerId: 'user_77', createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-09T00:00:00.000Z' });
  expect(handed['close owners']).toEqual({ ...inClose, id: 'user_77', name: 'Sam Lee', email: 'sam@lumen.test', createdAt: '2025-06-01T08:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' });
  expect(handed['close stages']).toEqual({ ...inClose, id: 'stat_4', name: 'Contract sent', pipelineId: 'pipe_1', status: 'open' });
  expect(handed['close notes']).toEqual({ ...inClose, id: 'acti_81', body: 'Ana wants the offer by Friday', ownerId: 'user_77', contactId: null, companyId: 'lead_9',
    createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-02T11:00:00.000Z' });
  expect(handed['close tasks']).toEqual({ ...inClose, id: 'task_91', subject: 'Send the offer', status: 'open', dueDate: '2026-03-06', priority: 'medium', ownerId: 'user_77',
    contactId: 'cont_12', companyId: 'lead_9', createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-03T11:00:00.000Z' });
  expect(handed['close activities']).toEqual({ ...inClose, id: 'acti_71', type: 'meeting', subject: 'Kick-off', body: null, startAt: '2026-03-06T09:00:00.000Z',
    endAt: '2026-03-06T10:00:00.000Z', ownerId: 'user_77', contactId: 'cont_12', companyId: 'lead_9', createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-02T11:00:00.000Z' });

  // The provider's own fields stay beside the common ones, a custom one too, and an empty HubSpot property or Salesforce field is left out.
  // A searched Close contact has the fields the source names, its custom ones among them, and not the rest.
  expect(handed['close contacts']?.raw).toMatchObject({ name: 'Ana Lima', 'custom.cf_tier': 'gold' });
  expect(handed['close contacts']?.raw).not.toHaveProperty('timezone');
  expect(handed['attio contacts']?.raw).toMatchObject({ id: 'per-12', values: { my_tier: [{ value: 'gold' }] } });
  expect(handed['hubspot contacts']?.raw).toMatchObject({ properties: { my_tier: 'gold' } });
  expect(handed['hubspot contacts']?.raw).not.toHaveProperty('properties.fax');
  expect(handed['pipedrive contacts']?.raw).toMatchObject({ custom_fields: { tier: 'gold' }, name: 'Ana Lima' });
  expect(handed['salesforce contacts']?.raw).toMatchObject({ Tier__c: 'gold', Id: '003000000000000012' });
  for (const left of ['Fax', 'attributes']) expect(handed['salesforce contacts']?.raw).not.toHaveProperty(left);

  // Read back later from the stored rows, with the provider from the join, a record is the same one.
  const rows = await sql<{ provider: string; stream: CrmStream; payload: unknown }[]>`select s.provider, r.stream, r.payload from integrations.records r
    join integrations.syncs s on s.connection_id = r.connection_id and s.stream = r.stream where s.tenant_id = ${app.owner.tenantId} and r.payload is not null`;
  expect(Object.fromEntries(rows.map(({ provider, stream, payload }) => [`${provider} ${stream}`, crmRecord(provider, stream, payload)]))).toEqual(handed);

  const stored = (key: string) => rows.find(({ provider, stream }) => `${provider} ${stream}` === key)?.payload;
  // Each customer keeps its tier in a field of its own, and the app reads all five under the one name it gave them.
  // The customer picked it from the list of the account's fields, by what it is called there.
  for (const [entry, connection] of [[hubspot, onHubspot], [pipedriveKey, onPipedrive], [salesforce, onSalesforce], [attioKey, onAttio], [closeKey, onClose]] as const) {
    const { id: provider } = entry, api = await app.jobs.open(entry, connection, app.owner);
    const tier = api && (await crmFields(provider, 'contacts', api)).find(({ label }) => /tier/iu.test(label))?.path;
    if (!tier) throw new Error(`no tier in ${provider}`);
    expect(crmRecord(provider, 'contacts', stored(`${provider} contacts`), { tier })).toEqual({ ...handed[`${provider} contacts`], custom: { tier: 'gold' } });

    // And switched off by the same path, it is gone from the stored row at once, and stays away when the record is read again.
    const ofContacts = async () => (await sql<{ payload: unknown }[]>`select payload from integrations.records where connection_id = ${connection} and stream = 'contacts'`).map(({ payload }) => payload);
    expect(JSON.stringify(await ofContacts())).toContain('gold');
    await worker.enable(connection, app.owner, { streams: ['contacts'], omit: { contacts: [tier] } });
    expect(JSON.stringify(await ofContacts())).not.toContain('gold');
    await worker.tick({ until: Date.now() + 30_000 });
    const [left] = await ofContacts();
    expect(JSON.stringify([left, handed[`${provider} contacts`]])).not.toContain('gold');
    expect(crmRecord(provider, 'contacts', left)).toMatchObject({ emails: expect.arrayContaining(['ana@lumen.test']) as unknown });
  }
  expect(errors).toEqual([]);

  // And each field with no value says why, from the stored row: the CRM has no place for it, keeps it elsewhere, was not asked for it, or left it empty.
  expect(crmGaps('pipedrive', 'companies', stored('pipedrive companies'))).toEqual({ industry: 'unmapped' });
  expect(crmGaps('salesforce', 'deals', stored('salesforce deals'))).toEqual({ pipelineId: 'unsupported', contactId: 'unmapped' });
  expect(crmGaps('hubspot', 'contacts', stored('hubspot contacts'), ['firstname', 'lastname', 'email', 'phone', 'jobtitle', 'associatedcompanyid', 'hubspot_owner_id']))
    .toEqual({ addresses: 'unread', createdAt: 'empty' });
  expect(crmGaps('close', 'contacts', stored('close contacts'))).toEqual({ firstName: 'unmapped', lastName: 'unmapped', addresses: 'unsupported', ownerId: 'unsupported' });
  expect(crmGaps('attio', 'deals', stored('attio deals'))).toEqual({ status: 'unsupported', pipelineId: 'unsupported', closeDate: 'unsupported', contactId: 'unmapped', updatedAt: 'unsupported' });
});

test.skipIf(url === '')('a CRM the app added itself is synced beside HubSpot, and its contacts are read as the same shape through the one the app wrote', { timeout: 60_000 }, async () => {
  const acme = defineProvider({ id: 'acmecrm', name: 'Acme CRM', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }], identify: { request: { path: '/me' }, id: 'id' },
    http: { baseUrl: 'https://api.acmecrm.test' }, paging: { page: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
    operations: { 'people.list': { path: '/people', paging: 'page', records: 'people', params: { team: { in: 'query', type: 'string' } }, result: { people: [{ id: 'integer' }], 'next?': 'string' } } } });
  const known = (value: unknown) => (typeof value === 'string' ? value : null);
  const acmeShape: CrmShape<'contacts'> = { streams: { contacts: { firstName: ({ given_name: name }) => known(name), lastName: ({ family_name: name }) => known(name),
    emails: ({ mail }) => (typeof mail === 'string' ? [mail] : []), phones: 'unmapped', jobTitle: 'unsupported', companyId: 'unsupported', addresses: 'unsupported', ownerId: 'unsupported',
    createdAt: 'unsupported', updatedAt: ({ changed }) => known(changed) } } };

  const { url: databaseUrl, drop } = await testDatabase(url);
  const world = await openWorld(), app = await openApp(world, [hubspot, acme], { databaseUrl }), sql = postgres(databaseUrl, { max: 4 });
  onTestFinished(async () => { await Promise.all([sql.end(), app.close(), world.close()]); await drop(); });
  const asked: string[] = [];
  world.serve([{ url: /^https:\/\/api\.acmecrm\.test\/me$/u, respond: () => Response.json({ id: 'acme-1' }) },
    { url: /^https:\/\/api\.acmecrm\.test\/people/u, respond: request => {
      asked.push(new URL(request.url).search);
      return Response.json({ people: [{ id: 7, given_name: 'Ana', family_name: 'Lima', mail: 'ana@lumen.test', changed: '2026-02-03T04:05:06.000Z', extra: { tier: 'gold' } }] });
    } },
    ...fakeHubSpot({ client: OAUTH_CLIENT, redirectUri: `${app.base}/callback/hubspot`, hubId: 42, dealCompanies: {}, pipelines: [], owners: [], companies: [], deals: [],
      contacts: [{ id: '501', updatedAt: '2026-02-03T04:05:06.000Z', properties: { firstname: 'Ana', lastname: 'Lima', email: 'ana@lumen.test' } }] })]);
  const { connection: onHubspot = '' } = await outcome((await connectOAuth(app, world, hubspot)).done, hubspot);
  const { connection: onAcme = '' } = await keyConnect(app, acme, { apiKey: GOOD_KEY });

  const handed: Record<string, CrmContact> = {}, errors: unknown[] = [];
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [hubspotCrm(), catalogueSource(acme, { contacts: { operation: 'people.list' } })],
    onError: error => { errors.push(error); },
    onChanges: ({ provider, stream, records }) => {
      if (stream === 'contacts') for (const { raw } of records) handed[provider] = crmRecord(provider === 'acmecrm' ? acmeShape : provider, stream, raw, { tier: 'extra.tier' });
      return Promise.resolve();
    } });
  expect(await worker.enable(onHubspot, app.owner, { streams: ['contacts'] })).toBe(true);
  expect(await worker.enable(onAcme, app.owner, { args: { contacts: { team: 'sales' } } })).toBe(true);
  await worker.tick({ until: Date.now() + 30_000 });
  expect(errors).toEqual([]);

  const ana = { firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test'], updatedAt: '2026-02-03T04:05:06.000Z' };
  expect(handed).toMatchObject({ hubspot: { ...ana, id: '501' }, acmecrm: { ...ana, id: '7', custom: { tier: 'gold' } } });
  expect(new Set(asked)).toEqual(new Set(['?team=sales']));
  const [row] = await sql<{ payload: unknown }[]>`select payload from integrations.records where connection_id = ${onAcme} and stream = 'contacts'`;
  expect(crmRecord(acmeShape, 'contacts', row?.payload, { tier: 'extra.tier' })).toEqual(handed.acmecrm);
});

test.skipIf(url === '')('a customer of HubSpot and one of Salesforce choose a kind of record they made themselves, and it is synced, read and switched off as any other', { timeout: 60_000 }, async () => {
  const enterprise = withScopes(hubspot, ['custom']), { url: databaseUrl, drop } = await testDatabase(url);
  const world = await openWorld(), app = await openApp(world, [enterprise, salesforce], { databaseUrl }), sql = postgres(databaseUrl, { max: 4 });
  onTestFinished(async () => { await Promise.all([sql.end(), app.close(), world.close()]); await drop(); });
  let price = '12000';
  world.serve([
    { method: 'GET', url: /\/sobjects\/Invoice__c\/describe$/u, respond: () => Response.json({ fields: [{ name: 'Total__c', label: 'Total', type: 'currency', custom: true, picklistValues: [] }] }) },
    ...fakeHubSpot(() => ({ client: OAUTH_CLIENT, redirectUri: `${app.base}/callback/hubspot`, hubId: 42, dealCompanies: {}, pipelines: [], owners: [], companies: [], contacts: [], deals: [],
      customObjects: { '2-3465404': { name: 'car', label: 'Cars', records: [{ id: '181308', updatedAt: new Date().toISOString(), properties: { model: 'Frontier', price, hubspot_owner_id: '77' } }] } } })),
    ...fakeSalesforce({ domain: 'kit', token: GOOD_KEY, Invoice__c: [{ Id: 'a00000000000000012', Name: 'INV-1', Total__c: 5, OwnerId: '005000000000000077', CreatedDate: '2026-01-02T03:04:05.000+0000',
      LastModifiedDate: '2026-02-03T04:05:06.000+0000', SystemModstamp: '2026-02-03T04:05:06.000+0000' }] }),
    ...fakeProvider(salesforce, { key: GOOD_KEY, client: OAUTH_CLIENT, values: { instanceUrl: 'https://kit.my.salesforce.com' } })]);
  const { connection: onHubspot = '' } = await outcome((await connectOAuth(app, world, enterprise)).done, enterprise);
  const { connection: onSalesforce = '' } = await outcome((await connectOAuth(app, world, salesforce)).done, salesforce);

  const handed: Record<string, unknown> = {}, errors: unknown[] = [];
  const names: Record<string, Record<string, string>> = { hubspot: { total: 'price' }, salesforce: { total: 'Total__c' } };
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [hubspotCrm(), salesforceCrm()], onError: error => { errors.push(error); },
    onChanges: ({ provider, stream, records }) => {
      for (const { raw } of records) handed[`${provider} ${stream}`] = crmRecord(provider, stream, raw, names[provider] ?? {});
      return Promise.resolve();
    } });
  const stored = async (connection: string) => (await sql<{ stream: string; payload: unknown }[]>`select stream, payload from integrations.records where connection_id = ${connection}`).map(({ stream, payload }) => [stream, payload]);
  const now = expect.any(String) as string;
  for (const [entry, connection, chosen, field] of [[enterprise, onHubspot, { stream: 'custom:2-3465404', label: 'Cars' }, 'price'], [salesforce, onSalesforce, { stream: 'custom:Invoice__c', label: 'Invoices' }, 'Total__c']] as const) {
    const api = await app.jobs.open(entry, connection, app.owner);
    if (!api) throw new Error('missing connection');
    expect(await crmObjects(entry.id, api)).toEqual([chosen]);
    expect((await crmFields(entry.id, chosen.stream, api)).map(({ path }) => path)).toContain(field);
    expect(await worker.enable(connection, app.owner, { streams: [chosen.stream] })).toBe(true);
  }
  // Another CRM's name for one, and a name without what marks it as the customer's own.
  for (const stream of ['custom:Invoice__c', '2-3465404']) await expect(worker.enable(onHubspot, app.owner, { streams: [stream] })).rejects.toThrow(`stream_unknown: ${stream}`);
  await worker.tick({ until: Date.now() + 30_000 });
  expect(errors).toEqual([]);
  expect(handed).toEqual({
    'hubspot custom:2-3465404': { id: '181308', ownerId: '77', createdAt: null, updatedAt: now, custom: { total: '12000' }, raw: expect.anything() as unknown },
    'salesforce custom:Invoice__c': { id: 'a00000000000000012', ownerId: '005000000000000077', createdAt: '2026-01-02T03:04:05.000Z', updatedAt: '2026-02-03T04:05:06.000Z', custom: { total: 5 }, raw: expect.anything() as unknown } });

  // A change is read by the next pass, and a delivery that names the kind makes it due. A field of it is switched off by its path.
  price = '9000';
  await worker.onDelivery({ entry: enterprise, request: { method: 'POST', url: `${app.base}/webhooks/hubspot`, headers: new Headers(),
    rawBody: new TextEncoder().encode(JSON.stringify([{ portalId: 42, subscriptionType: 'object.propertyChange', objectTypeId: '2-3465404' }])) } });
  expect(await sql`select stream from integrations.syncs where next_run_at <= now() + interval '6 seconds'`).toEqual([{ stream: 'custom:2-3465404' }]);
  await worker.syncNow(onHubspot, app.owner, ['custom:2-3465404']);
  await sql`update integrations.syncs set next_run_at = now()`;
  await worker.tick({ until: Date.now() + 30_000 });
  expect(handed['hubspot custom:2-3465404']).toMatchObject({ custom: { total: '9000' } });
  await worker.enable(onHubspot, app.owner, { streams: ['custom:2-3465404'], omit: { 'custom:2-3465404': ['price'] } });
  await worker.tick({ until: Date.now() + 30_000 });
  expect(await stored(onHubspot)).toEqual([['custom:2-3465404', { id: '181308', updatedAt: now, properties: { model: 'Frontier', hubspot_owner_id: '77' } }]]);
  await worker.remove(onSalesforce, app.owner, ['custom:Invoice__c']);
  expect([await stored(onSalesforce), errors]).toEqual([[], []]);
});

test.skipIf(url === '')('one contact is made from the form of each account and changed, in five CRMs with the same calls, once each though the first answer is "slow down", and the next sync stores what was written', { timeout: 60_000 }, async () => {
  const { url: databaseUrl, drop } = await testDatabase(url);
  const pipedriveKey = signInWith(pipedrive, 'key'), attioKey = signInWith(attio, 'key'), closeKey = signInWith(close, 'key');
  const world = await openWorld(), app = await openApp(world, [hubspot, pipedriveKey, salesforce, attioKey, closeKey], { databaseUrl }), sql = postgres(databaseUrl, { max: 4 });
  onTestFinished(async () => { await Promise.all([sql.end(), app.close(), world.close()]); await drop(); });

  // The contacts of each account, as it keeps them, and what its reference says a create and an update do to them.
  type Json = Record<string, unknown>;
  const at = '2026-12-31T10:00:00.000Z', on: Record<CrmProvider, Json[]> = { hubspot: [], pipedrive: [], salesforce: [], salesforcesandbox: [], attio: [], close: [] };
  const json = async (request: Request) => await request.json() as Json;
  const first = (records: Json[]) => { const [record] = records; if (!record) throw new Error('no record'); return record; };
  const SAID: Record<string, string> = { email_addresses: 'email_address', phone_numbers: 'phone_number' };
  const valued = async (request: Request) => Object.fromEntries(Object.entries(((await json(request)).data as { values: Json }).values)
    .map(([slug, value]) => [slug, (Array.isArray(value) ? value : [value]).map((each: unknown) => (typeof each === 'object' ? each : { [SAID[slug] ?? 'value']: each }))]));
  world.serve([
    // Each account has a field of its own, `Tier`, that a new contact needs. Close can require none.
    { method: 'GET', url: /^https:\/\/api\.hubapi\.com\/crm\/properties\/2026-09\/contacts$/u, respond: () => Response.json({ results: [...['firstname', 'lastname', 'email', 'phone', 'associatedcompanyid'].map(name => ({ name, label: name, type: 'string', hubspotDefined: true, options: [] })),
      { name: 'my_tier', label: 'Tier', type: 'string', hubspotDefined: false, options: [] }] }) },
    { method: 'GET', url: /^https:\/\/api\.hubapi\.com\/crm-object-schemas\/2027-03-beta\/schemas\/0-1$/u, respond: () => Response.json({ effectiveRequiredProperties: ['my_tier'] }) },
    { method: 'GET', url: /^https:\/\/kit\.pipedrive\.com\/api\/v2\/personFields/u, respond: () => Response.json({ success: true, data: [{ field_name: 'Tier', field_code: 'tier', field_type: 'varchar', is_custom_field: true, options: null, required_fields: { enabled: true } }] }) },
    { method: 'GET', url: /^https:\/\/kit\.my\.salesforce\.com\/services\/data\/v67\.0\/sobjects\/Contact\/describe$/u, respond: () => Response.json({ fields: ['FirstName', 'LastName', 'Email', 'Phone', 'AccountId', 'Tier__c']
      .map(name => ({ name, label: name === 'Tier__c' ? 'Tier' : name, type: 'string', custom: name === 'Tier__c', picklistValues: [], nillable: name !== 'Tier__c', createable: true, defaultedOnCreate: false })) }) },
    { method: 'GET', url: /^https:\/\/api\.attio\.com\/v2\/objects\/people\/attributes/u, respond: () => Response.json({ data: [...[['name', 'personal-name'], ['email_addresses', 'email-address'], ['company', 'record-reference']].map(([slug, type]) => ({ title: slug, api_slug: slug, type, is_system_attribute: true, is_archived: false, is_required: false, is_writable: true })),
      { title: 'Tier', api_slug: 'my_tier', type: 'text', is_system_attribute: false, is_archived: false, is_required: true, is_writable: true }] }) },
    { method: 'POST', url: /^https:\/\/api\.hubapi\.com\/crm\/objects\/2026-09\/contacts$/u, respond: async request => {
      const { properties, associations } = await json(request) as { properties: Json; associations: { to: { id: string } }[] };
      on.hubspot.push({ id: '501', updatedAt: at, properties: { ...properties, associatedcompanyid: associations[0]?.to.id } });
      return Response.json({ id: '501', properties }, { status: 201 });
    } },
    { method: 'PATCH', url: /^https:\/\/api\.hubapi\.com\/crm\/objects\/2026-09\/contacts\/501$/u, respond: async request => {
      Object.assign(first(on.hubspot).properties as Json, (await json(request)).properties);
      return Response.json({ id: '501' });
    } },
    { method: 'POST', url: /^https:\/\/kit\.pipedrive\.com\/api\/v2\/persons$/u, respond: async request => {
      on.pipedrive.push({ id: 12, update_time: at, ...await json(request) });
      return Response.json({ success: true, data: { id: 12 } });
    } },
    { method: 'PATCH', url: /^https:\/\/kit\.pipedrive\.com\/api\/v2\/persons\/12$/u, respond: async request => {
      Object.assign(first(on.pipedrive), await json(request));
      return Response.json({ success: true, data: { id: 12 } });
    } },
    { method: 'POST', url: /^https:\/\/kit\.my\.salesforce\.com\/services\/data\/v67\.0\/sobjects\/Contact$/u, respond: async request => {
      on.salesforce.push({ Id: '003000000000000012', SystemModstamp: at, ...await json(request) });
      return Response.json({ id: '003000000000000012', success: true, errors: [] }, { status: 201 });
    } },
    { method: 'PATCH', url: /^https:\/\/kit\.my\.salesforce\.com\/services\/data\/v67\.0\/sobjects\/Contact\/003000000000000012$/u, respond: async request => {
      Object.assign(first(on.salesforce), await json(request));
      return new Response(null, { status: 204 });
    } },
    { method: 'POST', url: /^https:\/\/api\.attio\.com\/v2\/objects\/people\/records$/u, respond: async request => {
      on.attio.push({ id: { record_id: 'per-12' }, created_at: at, values: await valued(request) });
      return Response.json({ data: { id: { record_id: 'per-12' } } });
    } },
    { method: 'PUT', url: /^https:\/\/api\.attio\.com\/v2\/objects\/people\/records\/per-12$/u, respond: async request => {
      Object.assign(first(on.attio).values as Json, await valued(request));
      return Response.json({ data: { id: { record_id: 'per-12' } } });
    } },
    { method: 'POST', url: /^https:\/\/api\.close\.com\/api\/v1\/contact\/$/u, respond: async request => {
      on.close.push({ id: 'cont_12', date_created: at, date_updated: at, ...await json(request) });
      return Response.json(first(on.close));
    } },
    { method: 'PUT', url: /^https:\/\/api\.close\.com\/api\/v1\/contact\/cont_12\/$/u, respond: async request => Response.json(Object.assign(first(on.close), await json(request))) },
    ...fakeHubSpot({ client: OAUTH_CLIENT, redirectUri: `${app.base}/callback/hubspot`, hubId: 42, dealCompanies: {}, pipelines: [], owners: [], companies: [], deals: [], contacts: on.hubspot as never }),
    ...fakePipedrive(() => ({ companyDomain: 'kit', apiToken: 'kit-token', persons: on.pipedrive as never })),
    ...fakeSalesforce(() => ({ domain: 'kit', token: GOOD_KEY, Contact: on.salesforce as never })),
    ...fakeProvider(salesforce, { key: GOOD_KEY, client: OAUTH_CLIENT, values: { instanceUrl: 'https://kit.my.salesforce.com' } }),
    ...fakeAttio({ workspace: key => (key === GOOD_KEY ? { workspace_id: 'ws-1', workspace_name: 'Lumen', workspace_slug: 'lumen', members: [], notes: [], records: { people: on.attio as never } } : null) }),
    ...fakeClose(() => ({ apiKey: 'close-kit', customFields: { contact: ['cf_tier'] }, contacts: on.close as never }))]);

  const connections = { hubspot: (await outcome((await connectOAuth(app, world, hubspot)).done, hubspot)).connection ?? '', pipedrive: (await keyConnect(app, pipedriveKey, { companyDomain: 'kit', apiToken: 'kit-token' })).connection ?? '',
    salesforce: (await outcome((await connectOAuth(app, world, salesforce)).done, salesforce)).connection ?? '', attio: (await keyConnect(app, attioKey, { apiKey: GOOD_KEY })).connection ?? '',
    close: (await keyConnect(app, closeKey, { apiKey: 'close-kit' })).connection ?? '' };
  const entries = { hubspot, pipedrive: pipedriveKey, salesforce, attio: attioKey, close: closeKey };
  const own = { hubspot: 'my_tier', pipedrive: 'custom_fields.tier', salesforce: 'Tier__c', attio: 'my_tier.0.value', close: 'custom.cf_tier' };
  const providers = ['hubspot', 'pipedrive', 'salesforce', 'attio', 'close'] as const;
  const creates = (call: { method: string; url: string }) => call.method === 'POST' && /\/(?:contacts|persons|Contact|people\/records|contact\/)$/u.test(new URL(call.url).pathname);

  for (const provider of providers) {
    const api = await app.jobs.open(entries[provider], connections[provider], app.owner);
    if (!api) throw new Error(`missing connection: ${provider}`);
    const form = await crmForm(provider, 'contacts', api), tier = form.find(({ label }) => label.endsWith(provider === 'close' ? 'cf_tier' : 'Tier'));
    expect([provider, tier]).toMatchObject([provider, { name: own[provider], custom: true, required: provider !== 'close' }]);
    const person = { firstName: 'Ana', lastName: 'Lima', emails: ['old@lumen.test'], companyId: '9' };
    expect(form.map(({ name }) => name)).toEqual(expect.arrayContaining(Object.keys(person)));
    const before = world.seen.filter(creates).length;
    world.script(creates, (_request, response) => { response.writeHead(429, { 'content-type': 'application/json' }).end('{}'); });
    const { id } = await crmCreate(provider, 'contacts', api, { ...person, custom: { [tier?.name ?? '']: 'gold' } }, { retry: { limit: 1, maxWaitMs: 1 } });
    // Told to slow down, the call was sent again, and made one record.
    expect([provider, world.seen.filter(creates).length - before, on[provider].length]).toEqual([provider, 2, 1]);
    await crmUpdate(provider, 'contacts', api, id, { emails: ['ana@lumen.test'], phones: ['+351210000000'] });
  }

  const errors: unknown[] = [];
  const worker = syncWorker({ app: app.jobs, store: app.store, query: queryOf(sql), sources: [hubspotCrm(), pipedriveCrm(), salesforceCrm(), attioCrm(), closeCrm()], onError: error => { errors.push(error); } });
  for (const provider of providers) expect(await worker.enable(connections[provider], app.owner, { streams: ['contacts'] })).toBe(true);
  await worker.tick({ until: Date.now() + 30_000 });
  expect(errors).toEqual([]);
  for (const provider of providers) {
    const rows = await sql<{ payload: unknown }[]>`select payload from integrations.records where connection_id = ${connections[provider]} and stream = 'contacts' and deleted_at is null`;
    expect([provider, rows.length]).toEqual([provider, 1]);
    // Close keeps a name whole.
    expect(crmRecord(provider, 'contacts', rows[0]?.payload, { tier: own[provider] })).toMatchObject({ ...provider !== 'close' && { firstName: 'Ana', lastName: 'Lima' }, emails: ['ana@lumen.test'], phones: ['+351210000000'],
      companyId: '9', custom: { tier: 'gold' } });
  }
});
