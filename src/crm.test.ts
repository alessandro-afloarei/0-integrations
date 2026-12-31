import { expect, test, vi } from 'vitest';
import { attioCrm } from './attio/attio.js';
import { closeCrm } from './close/close.js';
import { crmGaps, crmRecord, type CrmShape, type CrmStream } from './crm.js';
import { hubspotCrm } from './hubspot/hubspot.js';
import { pipedriveCrm } from './pipedrive/pipedrive.js';
import { salesforceCrm } from './salesforce/salesforce.js';
import { withoutFields } from './sync-records.js';

const lisbon = { street: 'Rua do Ouro 1', city: 'Lisboa', region: 'Lisboa', postalCode: '1100-060', country: 'Portugal' };

// Shaped as real accounts answered on 2026-12-27, with made-up values.
const hubspot = {
  contact: { id: '501', createdAt: '2026-01-02T03:04:05.678Z', updatedAt: '2026-02-03T04:05:06.789Z', archived: false,
    properties: { firstname: 'Ana', lastname: 'Lima', email: 'ana@lumen.test', hs_additional_emails: 'a.lima@lumen.test;ana@home.test', phone: '+351 21 000 0000',
      mobilephone: '+351 91 000 0000', jobtitle: 'Buyer', associatedcompanyid: '901', hubspot_owner_id: '77', my_tier: 'gold',
      address: 'Rua do Ouro 1', city: 'Lisboa', state: 'Lisboa', zip: '1100-060', country: 'Portugal' } },
  company: { id: '901', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z',
    properties: { name: 'Lumen', domain: 'lumen.test', numberofemployees: '250', hubspot_owner_id: '77', industry: 'COMPUTER_SOFTWARE',
      address: 'Rua do Ouro 1', address2: '2.º andar', city: 'Lisboa', state: 'Lisboa', zip: '1100-060', country: 'Portugal' } },
  deal: { id: '301', createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-09T00:00:00.000Z',
    properties: { dealname: 'Lumen renewal', amount: '1500.50', deal_currency_code: 'EUR', dealstage: 'contractsent', pipeline: 'default', closedate: '2026-04-30T22:00:00.000Z',
      hs_is_closed: 'false', hs_is_closed_won: 'false', hs_primary_associated_company: '901', hubspot_owner_id: '77' } },
};
const pipedrive = {
  person: { id: 12, name: 'Ana Lima', first_name: 'Ana', last_name: 'Lima', add_time: '2026-01-02T03:04:05Z', update_time: '2026-02-03T04:05:06Z', visible_to: 3, custom_fields: null,
    owner_id: 77, label_ids: [], org_id: 9, is_deleted: false, picture_id: null, phones: [{ value: '+351 21 000 0000', primary: true, label: 'work' }],
    emails: [{ value: 'ana@home.test', primary: false, label: 'home' }, { value: 'ana@lumen.test', primary: true, label: 'work' }] },
  organization: { id: 9, name: 'Lumen', add_time: '2026-01-01T00:00:00Z', update_time: '2026-01-05T00:00:00Z', visible_to: 3, custom_fields: null, owner_id: 77, label_ids: [],
    website: 'https://lumen.test', linkedin: null, industry: 7, annual_revenue: null, employee_count: 250, is_deleted: false,
    address: { value: 'Rua do Ouro 1, 1100-060 Lisboa, Portugal', route: 'Rua do Ouro', street_number: '1', subpremise: null, sublocality: null, locality: 'Lisboa',
      admin_area_level_1: 'Lisboa', admin_area_level_2: null, postal_code: '1100-060', country: 'Portugal' } },
  deal: { id: 3, title: 'Lumen renewal', creator_user_id: 77, value: 1500.5, person_id: 12, org_id: 9, stage_id: 4, currency: 'EUR', add_time: '2026-03-01T00:00:00Z',
    update_time: '2026-03-09T00:00:00Z', status: 'open', probability: null, lost_reason: null, visible_to: 3, close_time: null, pipeline_id: 1, won_time: null, lost_time: null,
    expected_close_date: '2026-04-30', custom_fields: null, owner_id: 77, label_ids: [], is_deleted: false, is_archived: false },
};

test('a HubSpot record and a Pipedrive record of the same thing have the same shape, with the provider record beside it', () => {
  expect(crmRecord('hubspot', 'contacts', hubspot.contact)).toEqual({ id: '501', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test', 'a.lima@lumen.test', 'ana@home.test'],
    phones: ['+351 21 000 0000', '+351 91 000 0000'], jobTitle: 'Buyer', companyId: '901', ownerId: '77', createdAt: '2026-01-02T03:04:05.678Z', updatedAt: '2026-02-03T04:05:06.789Z',
    addresses: [lisbon], raw: hubspot.contact });
  expect(crmRecord('pipedrive', 'contacts', pipedrive.person)).toEqual({ id: '12', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test', 'ana@home.test'],
    phones: ['+351 21 000 0000'], companyId: '9', ownerId: '77', createdAt: '2026-01-02T03:04:05.000Z', updatedAt: '2026-02-03T04:05:06.000Z', raw: pipedrive.person });

  expect(crmRecord('hubspot', 'companies', hubspot.company)).toEqual({ id: '901', name: 'Lumen', website: 'lumen.test', employees: 250, ownerId: '77', industry: 'COMPUTER_SOFTWARE',
    addresses: [{ ...lisbon, street: 'Rua do Ouro 1\n2.º andar' }], createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z', raw: hubspot.company });
  expect(crmRecord('pipedrive', 'companies', pipedrive.organization)).toEqual({ id: '9', name: 'Lumen', website: 'https://lumen.test', employees: 250, ownerId: '77', addresses: [lisbon],
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z', raw: pipedrive.organization });

  const deal = { name: 'Lumen renewal', amount: 1500.5, currency: 'EUR', status: 'open', closeDate: '2026-04-30', ownerId: '77',
    createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-09T00:00:00.000Z' };
  expect(crmRecord('hubspot', 'deals', hubspot.deal)).toEqual({ ...deal, id: '301', stageId: 'contractsent', pipelineId: 'default', companyId: '901', raw: hubspot.deal });
  expect(crmRecord('pipedrive', 'deals', pipedrive.deal)).toEqual({ ...deal, id: '3', stageId: '4', pipelineId: '1', companyId: '9', contactId: '12', raw: pipedrive.deal });
});

test('a field the provider has no place for is absent, and one it left empty is null or an empty list', () => {
  const person = crmRecord('pipedrive', 'contacts', { id: 1, name: 'x', first_name: null, last_name: null, emails: [], phones: [], org_id: null, owner_id: 7 });
  for (const absent of ['jobTitle', 'addresses']) expect(person).not.toHaveProperty(absent);
  expect(person).toMatchObject({ firstName: null, lastName: null, emails: [], phones: [], companyId: null, createdAt: null });
  expect(crmRecord('hubspot', 'deals', { id: '1', properties: {}, updatedAt: '2026-01-01T00:00:00.000Z' })).not.toHaveProperty('contactId');
  // `hubspotCrm` leaves an empty property out of the record, so here a missing one is empty.
  expect(crmRecord('hubspot', 'contacts', { id: '1', properties: {}, updatedAt: '2026-01-01T00:00:00.000Z' })).toEqual({ id: '1', firstName: null, lastName: null, emails: [],
    phones: [], jobTitle: null, companyId: null, addresses: [], ownerId: null, createdAt: null, updatedAt: '2026-01-01T00:00:00.000Z',
    raw: { id: '1', properties: {}, updatedAt: '2026-01-01T00:00:00.000Z' } });
  expect(crmRecord('hubspot', 'companies', { id: '1', properties: { website: 'https://x.test', domain: 'x.test' } })).toMatchObject({ website: 'https://x.test', updatedAt: null,
    industry: null, addresses: [] });
});

test('an address is left out when none of its parts is known, and Pipedrive gives no industry and, for an address not found on the map, only its text', () => {
  expect(crmRecord('hubspot', 'contacts', { id: '1', properties: { city: 'Porto' } }).addresses).toEqual([{ street: null, city: 'Porto', region: null, postalCode: null, country: null }]);
  const organization = (address: unknown) => crmRecord('pipedrive', 'companies', { id: 1, industry: 7, address });
  expect(organization(null)).toMatchObject({ addresses: [] });
  expect(organization(null)).not.toHaveProperty('industry');
  expect(organization({ value: 'Somewhere in Lisbon', route: null, street_number: null, locality: null, admin_area_level_1: null, postal_code: null, country: null }).addresses)
    .toEqual([{ street: 'Somewhere in Lisbon', city: null, region: null, postalCode: null, country: null }]);
  expect(organization({ value: 'Lisboa, Portugal', route: null, street_number: null, locality: 'Lisboa', country: 'Portugal' }).addresses)
    .toEqual([{ street: null, city: 'Lisboa', region: null, postalCode: null, country: 'Portugal' }]);
});

test('a deal is open, won or lost in both, and a closed one has the day it closed', () => {
  const hubspotDeal = (properties: Record<string, string>) => crmRecord('hubspot', 'deals', { id: '1', properties });
  expect(hubspotDeal({ hs_is_closed: 'true', hs_is_closed_won: 'true', closedate: '2026-05-02T09:00:00Z' })).toMatchObject({ status: 'won', closeDate: '2026-05-02' });
  expect(hubspotDeal({ hs_is_closed: 'true', hs_is_closed_won: 'false' })).toMatchObject({ status: 'lost' });
  // Read with a property list that leaves the two out, the status is not known.
  expect(hubspotDeal({ dealname: 'x' })).toMatchObject({ status: null, amount: null, closeDate: null });
  const pipedriveDeal = (fields: Record<string, unknown>) => crmRecord('pipedrive', 'deals', { id: 1, ...fields });
  expect(pipedriveDeal({ status: 'won', close_time: '2026-05-02T09:00:00Z', expected_close_date: '2026-04-30' })).toMatchObject({ status: 'won', closeDate: '2026-05-02' });
  expect(pipedriveDeal({ status: 'lost', close_time: '2026-05-03T09:00:00Z' })).toMatchObject({ status: 'lost', closeDate: '2026-05-03' });
  expect(pipedriveDeal({ status: 'deleted', value: 0 })).toMatchObject({ status: null, amount: 0, closeDate: null });
});

// Shaped as Salesforce's object reference describes them and as `salesforceCrm` stores them, with made-up values: no real org has answered yet.
const salesforce = {
  contact: { id: '003000000000000012', Id: '003000000000000012', IsDeleted: false, AccountId: '001000000000000009', FirstName: 'Ana', LastName: 'Lima', Name: 'Ana Lima',
    Email: 'ana@lumen.test', Phone: '+351 21 000 0000', MobilePhone: '+351 91 000 0000', Title: 'Buyer', OwnerId: '005000000000000077', Tier__c: 'gold',
    MailingStreet: 'Rua do Ouro 1', MailingCity: 'Lisboa', MailingState: 'Lisboa', MailingPostalCode: '1100-060', MailingCountry: 'Portugal', OtherCity: 'Porto',
    CreatedDate: '2026-01-02T03:04:05.000+0000', LastModifiedDate: '2026-02-03T04:05:06.000+0000', SystemModstamp: '2026-02-03T04:05:09.000+0000' },
  account: { id: '001000000000000009', Id: '001000000000000009', Name: 'Lumen', Website: 'https://lumen.test', NumberOfEmployees: 250, OwnerId: '005000000000000077',
    Industry: 'Technology', BillingStreet: 'Rua do Ouro 1', BillingCity: 'Lisboa', BillingState: 'Lisboa', BillingPostalCode: '1100-060', BillingCountry: 'Portugal',
    ShippingCountry: 'Spain',
    CreatedDate: '2026-01-01T00:00:00.000+0000', LastModifiedDate: '2026-01-05T00:00:00.000+0000' },
  opportunity: { id: '006000000000000003', Id: '006000000000000003', Name: 'Lumen renewal', Amount: 1500.5, CurrencyIsoCode: 'EUR', StageName: 'Negotiation/Review', CloseDate: '2026-04-30',
    IsClosed: false, IsWon: false, AccountId: '001000000000000009', OwnerId: '005000000000000077', CreatedDate: '2026-03-01T00:00:00.000+0000', LastModifiedDate: '2026-03-09T00:00:00.000+0000' },
};

test('a Salesforce contact, account and opportunity read in the same shape, with the stage by its name and no pipeline or contact on a deal', () => {
  const common = { ownerId: '005000000000000077' };
  expect(crmRecord('salesforce', 'contacts', salesforce.contact)).toEqual({ ...common, id: '003000000000000012', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test'],
    phones: ['+351 21 000 0000', '+351 91 000 0000'], jobTitle: 'Buyer', companyId: '001000000000000009', createdAt: '2026-01-02T03:04:05.000Z', updatedAt: '2026-02-03T04:05:06.000Z',
    // The mailing address before the other one, the billing address before the shipping one.
    addresses: [lisbon, { street: null, city: 'Porto', region: null, postalCode: null, country: null }], raw: salesforce.contact });
  expect(crmRecord('salesforce', 'companies', salesforce.account)).toEqual({ ...common, id: '001000000000000009', name: 'Lumen', website: 'https://lumen.test', employees: 250,
    industry: 'Technology', addresses: [lisbon, { street: null, city: null, region: null, postalCode: null, country: 'Spain' }],
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z', raw: salesforce.account });
  const deal = crmRecord('salesforce', 'deals', salesforce.opportunity);
  expect(deal).toEqual({ ...common, id: '006000000000000003', name: 'Lumen renewal', amount: 1500.5, currency: 'EUR', status: 'open', stageId: 'Negotiation/Review', closeDate: '2026-04-30',
    companyId: '001000000000000009', createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-09T00:00:00.000Z', raw: salesforce.opportunity });
  for (const absent of ['pipelineId', 'contactId']) expect(deal).not.toHaveProperty(absent);
  // A sandbox is a copy of an org, under an entry of its own.
  expect(crmRecord('salesforcesandbox', 'deals', salesforce.opportunity)).toEqual(deal);
});

test('a Salesforce opportunity is open, won or lost, and a field `salesforceCrm` left out as empty reads as empty', () => {
  const opportunity = (fields: Record<string, unknown>) => crmRecord('salesforce', 'deals', { id: '006000000000000003', ...fields });
  expect(opportunity({ IsClosed: true, IsWon: true })).toMatchObject({ status: 'won' });
  expect(opportunity({ IsClosed: true, IsWon: false })).toMatchObject({ status: 'lost' });
  // Read with a field list that leaves the two out, the status is not known. An org with one currency has no `CurrencyIsoCode`.
  expect(opportunity({ Name: 'x', Amount: 0 })).toMatchObject({ status: null, amount: 0, currency: null, closeDate: null, stageId: null, companyId: null });
  expect(crmRecord('salesforce', 'contacts', { id: '003000000000000012' })).toEqual({ id: '003000000000000012', firstName: null, lastName: null, emails: [], phones: [],
    jobTitle: null, companyId: null, addresses: [], ownerId: null, createdAt: null, updatedAt: null, raw: { id: '003000000000000012' } });
});

// A HubSpot owner and a Pipedrive user as their references describe them, a Salesforce user as `salesforceCrm` stores it: no real account has listed them yet.
const owners = {
  hubspot: { id: '77', email: 'sam@lumen.test', type: 'PERSON', firstName: 'Sam', lastName: 'Lee', userId: 9001, userIdIncludingInactive: 9001,
    createdAt: '2025-06-01T08:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z', archived: false, teams: [{ id: '4', name: 'Iberia', primary: true }] },
  pipedrive: { id: 77, name: 'Sam Lee', default_currency: 'EUR', locale: 'pt_PT', lang: 1, email: 'sam@lumen.test', phone: null, activated: true, last_login: '2026-01-04 18:00:00',
    created: '2025-06-01 08:00:00', modified: '2026-01-05 00:00:00', active_flag: true, timezone_name: 'Europe/Lisbon', role_id: 1, icon_url: null, is_you: false, is_deleted: false },
  salesforce: { id: '005000000000000077', Id: '005000000000000077', Username: 'sam@lumen.test.kit', FirstName: 'Sam', LastName: 'Lee', Name: 'Sam Lee', Email: 'sam@lumen.test',
    IsActive: true, UserType: 'Standard', CreatedDate: '2025-06-01T08:00:00.000+0000', LastModifiedDate: '2026-01-05T00:00:00.000+0000', SystemModstamp: '2026-01-05T00:00:02.000+0000' },
};

test('an owner reads the same from all three: a name, an email and whether the person can still sign in, with no owner of its own', () => {
  const owner = { name: 'Sam Lee', email: 'sam@lumen.test', active: true, createdAt: '2025-06-01T08:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' };
  expect(crmRecord('hubspot', 'owners', owners.hubspot)).toEqual({ ...owner, id: '77', raw: owners.hubspot });
  // A Pipedrive user's times have no zone, and are read as UTC wherever the app runs.
  vi.stubEnv('TZ', 'Asia/Tokyo');
  try {
    expect(crmRecord('pipedrive', 'owners', owners.pipedrive)).toEqual({ ...owner, id: '77', raw: owners.pipedrive });
  } finally { vi.unstubAllEnvs(); }
  expect(crmRecord('salesforce', 'owners', owners.salesforce)).toEqual({ ...owner, id: '005000000000000077', raw: owners.salesforce });
  expect(crmRecord('salesforcesandbox', 'owners', owners.salesforce)).toEqual(crmRecord('salesforce', 'owners', owners.salesforce));
  // The id is the one a contact, a company and a deal have as `ownerId`.
  expect(crmRecord('pipedrive', 'deals', pipedrive.deal).ownerId).toBe(crmRecord('pipedrive', 'owners', owners.pipedrive).id);
});

test('an archived, deactivated or inactive owner is not active, and what the record does not say is null', () => {
  expect(crmRecord('hubspot', 'owners', { ...owners.hubspot, archived: true })).toMatchObject({ active: false, name: 'Sam Lee' });
  expect(crmRecord('pipedrive', 'owners', { ...owners.pipedrive, active_flag: false })).toMatchObject({ active: false });
  expect(crmRecord('salesforce', 'owners', { ...owners.salesforce, IsActive: false })).toMatchObject({ active: false });
  // A HubSpot queue has no name, and one name is not padded.
  expect(crmRecord('hubspot', 'owners', { id: '9', type: 'QUEUE' })).toEqual({ id: '9', name: null, email: null, active: null, createdAt: null, updatedAt: null, raw: { id: '9', type: 'QUEUE' } });
  expect(crmRecord('hubspot', 'owners', { id: '9', lastName: 'Lee' }).name).toBe('Lee');
  expect(crmRecord('pipedrive', 'owners', { id: 9, modified: null, created: '2025-06-01T08:00:00+01:00' })).toEqual({ id: '9', name: null, email: null, active: null,
    createdAt: '2025-06-01T07:00:00.000Z', updatedAt: null, raw: { id: 9, modified: null, created: '2025-06-01T08:00:00+01:00' } });
  // Read with a field list that leaves `IsActive` out, whether the user is active is not known.
  expect(crmRecord('salesforce', 'owners', { id: '005000000000000077', Name: 'Sam Lee' })).toMatchObject({ active: null, email: null, createdAt: null });
  expect(crmRecord('salesforce', 'owners', owners.salesforce)).not.toHaveProperty('ownerId');
});

// A HubSpot stage as `hubspotCrm` stores it, with its pipeline beside it, a Pipedrive stage as its reference describes it, and a Salesforce stage as `salesforceCrm`
// stores it, under its `ApiName`: no real account has listed them yet.
const stages = {
  hubspot: { id: 'contractsent', label: 'Contract sent', displayOrder: 4, metadata: { isClosed: 'false', probability: '0.9' }, createdAt: '2025-06-01T08:00:00.000Z',
    updatedAt: '2026-01-05T00:00:00.000Z', archived: false, writePermissions: 'CRM_PERMISSIONS_ENFORCEMENT', pipeline: { id: 'default', label: 'Sales', displayOrder: 0, archived: false } },
  pipedrive: { id: 4, order_nr: 4, name: 'Contract sent', is_deleted: false, deal_probability: 90, pipeline_id: 1, is_deal_rot_enabled: false, days_to_rotten: null,
    add_time: '2025-06-01T08:00:00Z', update_time: '2026-01-05T00:00:00Z' },
  salesforce: { id: 'Negotiation/Review', Id: '01J000000000000004', ApiName: 'Negotiation/Review', MasterLabel: 'Contract sent', SortOrder: 4, DefaultProbability: 90, IsActive: true,
    IsClosed: false, IsWon: false, ForecastCategory: 'Pipeline', CreatedDate: '2025-06-01T08:00:00.000+0000', LastModifiedDate: '2026-01-05T00:00:00.000+0000' },
};

test('a deal stage reads the same from all three, under the id a deal has for it: a name, an order and a probability from 0 to 1', () => {
  const stage = { name: 'Contract sent', order: 4, probability: 0.9, active: true, createdAt: '2025-06-01T08:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' };
  expect(crmRecord('hubspot', 'stages', stages.hubspot)).toEqual({ ...stage, id: 'contractsent', pipelineId: 'default', status: 'open', raw: stages.hubspot });
  // In Pipedrive a deal is won or lost in any stage, so a stage has no status. In Salesforce the stages are one list, with no pipeline.
  const inPipedrive = crmRecord('pipedrive', 'stages', stages.pipedrive), inSalesforce = crmRecord('salesforce', 'stages', stages.salesforce);
  expect(inPipedrive).toEqual({ ...stage, id: '4', pipelineId: '1', raw: stages.pipedrive });
  expect(inPipedrive).not.toHaveProperty('status');
  expect(inSalesforce).toEqual({ ...stage, id: 'Negotiation/Review', status: 'open', raw: stages.salesforce });
  expect(inSalesforce).not.toHaveProperty('pipelineId');
  expect(crmRecord('salesforcesandbox', 'stages', stages.salesforce)).toEqual(inSalesforce);
  // The id is the one a deal has as `stageId`, and the pipeline the one it has as `pipelineId`.
  expect([crmRecord('hubspot', 'deals', hubspot.deal).stageId, crmRecord('pipedrive', 'deals', pipedrive.deal).stageId, crmRecord('salesforce', 'deals', salesforce.opportunity).stageId])
    .toEqual(['contractsent', '4', 'Negotiation/Review']);
  expect(crmRecord('pipedrive', 'deals', pipedrive.deal).pipelineId).toBe(inPipedrive.pipelineId);
});

test('a stage says whether its deals are open, won or lost where the provider does, and what the record does not say is null', () => {
  const hubspotStage = (probability: unknown) => crmRecord('hubspot', 'stages', { id: 's', metadata: { probability } });
  expect(hubspotStage('1.0')).toMatchObject({ status: 'won', probability: 1 });
  expect(hubspotStage('0.0')).toMatchObject({ status: 'lost', probability: 0 });
  expect(hubspotStage('0.35')).toMatchObject({ status: 'open', probability: 0.35 });
  expect(crmRecord('hubspot', 'stages', { id: 's', archived: true })).toEqual({ id: 's', name: null, pipelineId: null, order: null, probability: null, status: null, active: false,
    createdAt: null, updatedAt: null, raw: { id: 's', archived: true } });
  const salesforceStage = (fields: Record<string, unknown>) => crmRecord('salesforce', 'stages', { id: 'Closed', ...fields });
  expect(salesforceStage({ IsClosed: true, IsWon: true, DefaultProbability: 100, IsActive: false })).toMatchObject({ status: 'won', probability: 1, active: false });
  expect(salesforceStage({ IsClosed: true, IsWon: false, DefaultProbability: 0 })).toMatchObject({ status: 'lost', probability: 0 });
  expect(salesforceStage({})).toMatchObject({ name: null, order: null, probability: null, status: null, active: null, createdAt: null });
  expect(crmRecord('pipedrive', 'stages', { id: 4, is_deleted: true, deal_probability: 35, order_nr: 0 })).toEqual({ id: '4', name: null, pipelineId: null, order: 0, probability: 0.35,
    active: false, createdAt: null, updatedAt: null, raw: { id: 4, is_deleted: true, deal_probability: 35, order_nr: 0 } });
});

// A HubSpot note as `hubspotCrm` stores it, a Pipedrive note as its reference describes it, and a classic Salesforce note as `salesforceCrm` stores it:
// no real account has listed them yet.
const notes = {
  hubspot: { id: '8001', createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-02T11:00:00.000Z', archived: false,
    properties: { hs_note_body: '<p>Ana wants the offer by Friday</p>', hs_timestamp: '2026-03-02T09:30:00.000Z', hubspot_owner_id: '77', hs_lastmodifieddate: '2026-03-02T11:00:00.000Z' } },
  pipedrive: { id: 81, active_flag: true, add_time: '2026-03-02 10:00:00', update_time: '2026-03-02 11:00:00', content: '<p>Ana wants the offer by Friday</p>', deal_id: 3, lead_id: null,
    org_id: 9, person_id: 12, user_id: 77, last_update_user_id: null, pinned_to_deal_flag: false, deal: { title: 'Lumen renewal' } },
  salesforce: { id: '002000000000000081', Id: '002000000000000081', Title: 'Offer', Body: 'Ana wants the offer by Friday', ParentId: '006000000000000003', OwnerId: '005000000000000077',
    IsPrivate: false, IsDeleted: false, CreatedDate: '2026-03-02T10:00:00.000+0000', LastModifiedDate: '2026-03-02T11:00:00.000+0000' },
};

test('a note reads the same from all three: its text, who wrote it and when, and what it is on where the record says so', () => {
  const note = { ownerId: '77', createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-02T11:00:00.000Z' };
  // What a HubSpot note is on are associations, so it names no contact, company or deal.
  const inHubspot = crmRecord('hubspot', 'notes', notes.hubspot);
  expect(inHubspot).toEqual({ ...note, id: '8001', body: '<p>Ana wants the offer by Friday</p>', raw: notes.hubspot });
  for (const absent of ['contactId', 'companyId', 'dealId']) expect(inHubspot).not.toHaveProperty(absent);
  vi.stubEnv('TZ', 'Asia/Tokyo');
  try {
    expect(crmRecord('pipedrive', 'notes', notes.pipedrive)).toEqual({ ...note, id: '81', body: '<p>Ana wants the offer by Friday</p>', contactId: '12', companyId: '9', dealId: '3',
      raw: notes.pipedrive });
  } finally { vi.unstubAllEnvs(); }
  // A classic Salesforce note is on one record, here an opportunity.
  expect(crmRecord('salesforce', 'notes', notes.salesforce)).toEqual({ ...note, id: '002000000000000081', ownerId: '005000000000000077', body: 'Ana wants the offer by Friday',
    contactId: null, companyId: null, dealId: '006000000000000003', raw: notes.salesforce });
  expect(crmRecord('salesforcesandbox', 'notes', notes.salesforce)).toEqual(crmRecord('salesforce', 'notes', notes.salesforce));
});

test('a Salesforce note names the contact, the company or the deal it is on, and a note that says nothing reads as empty', () => {
  const on = (ParentId: unknown) => crmRecord('salesforce', 'notes', { id: '002000000000000081', ParentId });
  expect(on('003000000000000012')).toMatchObject({ contactId: '003000000000000012', companyId: null, dealId: null });
  expect(on('001000000000000009')).toMatchObject({ contactId: null, companyId: '001000000000000009', dealId: null });
  // A lead, or no parent at all, is none of the three.
  for (const other of ['00Q000000000000001', undefined]) expect(on(other)).toMatchObject({ contactId: null, companyId: null, dealId: null, body: null, ownerId: null });
  expect(crmRecord('pipedrive', 'notes', { id: 81, person_id: null, org_id: null, deal_id: null })).toEqual({ id: '81', body: null, contactId: null, companyId: null, dealId: null,
    ownerId: null, createdAt: null, updatedAt: null, raw: { id: 81, person_id: null, org_id: null, deal_id: null } });
  expect(crmRecord('hubspot', 'notes', { id: '1', properties: {} })).toEqual({ id: '1', body: null, ownerId: null, createdAt: null, updatedAt: null, raw: { id: '1', properties: {} } });
});

// A HubSpot task as `hubspotCrm` stores it, a Pipedrive activity as its reference describes it, and a Salesforce task as `salesforceCrm` stores it:
// no real account has listed them yet.
const tasks = {
  hubspot: { id: '9001', createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-03T11:00:00.000Z', archived: false,
    properties: { hs_task_subject: 'Send the offer', hs_task_body: 'Ana wants it by Friday', hs_task_status: 'NOT_STARTED', hs_task_priority: 'HIGH', hs_task_type: 'TODO',
      hs_timestamp: '2026-03-06T09:00:00.000Z', hubspot_owner_id: '77' } },
  pipedrive: { id: 91, subject: 'Send the offer', note: 'Ana wants it by Friday', type: 'task', done: false, due_date: '2026-03-06', due_time: '09:00:00', duration: null,
    marked_as_done_time: null, priority: 263, owner_id: 77, person_id: 12, org_id: 9, deal_id: 3, lead_id: null, is_deleted: false,
    add_time: '2026-03-02T10:00:00Z', update_time: '2026-03-03T11:00:00Z' },
  salesforce: { id: '00T000000000000091', Id: '00T000000000000091', Subject: 'Send the offer', Description: 'Ana wants it by Friday', Status: 'Not Started', IsClosed: false,
    ActivityDate: '2026-03-06', Priority: 'High', TaskSubtype: 'Task', WhoId: '003000000000000012', WhatId: '006000000000000003', AccountId: '001000000000000009',
    OwnerId: '005000000000000077', IsArchived: false, CreatedDate: '2026-03-02T10:00:00.000+0000', LastModifiedDate: '2026-03-03T11:00:00.000+0000' },
};

test('a task reads the same from all three: what to do, by which day, whether it is done, and who and what it is about where the record says so', () => {
  const task = { subject: 'Send the offer', body: 'Ana wants it by Friday', status: 'open', dueDate: '2026-03-06', ownerId: '77',
    createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-03T11:00:00.000Z' };
  // What a HubSpot task is about are associations, and its guide names no time of completion.
  const inHubspot = crmRecord('hubspot', 'tasks', tasks.hubspot);
  expect(inHubspot).toEqual({ ...task, id: '9001', priority: 'HIGH', type: 'TODO', raw: tasks.hubspot });
  for (const absent of ['contactId', 'companyId', 'dealId', 'completedAt']) expect(inHubspot).not.toHaveProperty(absent);
  // Pipedrive's priority is the number of an option of the account, so it has none here.
  const inPipedrive = crmRecord('pipedrive', 'tasks', tasks.pipedrive);
  expect(inPipedrive).toEqual({ ...task, id: '91', completedAt: null, type: 'task', contactId: '12', companyId: '9', dealId: '3', raw: tasks.pipedrive });
  expect(inPipedrive).not.toHaveProperty('priority');
  expect(crmRecord('salesforce', 'tasks', tasks.salesforce)).toEqual({ ...task, id: '00T000000000000091', ownerId: '005000000000000077', completedAt: null, priority: 'High',
    type: 'Task', contactId: '003000000000000012', companyId: '001000000000000009', dealId: '006000000000000003', raw: tasks.salesforce });
  expect(crmRecord('salesforcesandbox', 'tasks', tasks.salesforce)).toEqual(crmRecord('salesforce', 'tasks', tasks.salesforce));
});

test('a task is done or open in all three, with the time it was done where the provider keeps it, and a task that says nothing reads as empty', () => {
  const hubspotTask = (properties: Record<string, string>) => crmRecord('hubspot', 'tasks', { id: '1', properties });
  expect(hubspotTask({ hs_task_status: 'COMPLETED' })).toMatchObject({ status: 'done' });
  // The guide's own example has a status it does not list: anything but completed is open.
  expect(hubspotTask({ hs_task_status: 'WAITING' })).toMatchObject({ status: 'open' });
  expect(hubspotTask({})).toEqual({ id: '1', subject: null, body: null, status: null, dueDate: null, priority: null, type: null, ownerId: null, createdAt: null, updatedAt: null,
    raw: { id: '1', properties: {} } });
  vi.stubEnv('TZ', 'Asia/Tokyo');
  try {
    // A time of completion in either of Pipedrive's formats is UTC.
    expect(crmRecord('pipedrive', 'tasks', { id: 91, type: 'deadline', done: true, marked_as_done_time: '2026-03-05 16:30:00' })).toMatchObject({ status: 'done', type: 'deadline',
      completedAt: '2026-03-05T16:30:00.000Z' });
    expect(crmRecord('pipedrive', 'tasks', { id: 91, done: true, marked_as_done_time: '2026-03-05T16:30:00Z' })).toMatchObject({ completedAt: '2026-03-05T16:30:00.000Z' });
  } finally { vi.unstubAllEnvs(); }
  expect(crmRecord('pipedrive', 'tasks', { id: 91 })).toMatchObject({ status: null, dueDate: null, completedAt: null, type: null, contactId: null, companyId: null, dealId: null });
  const salesforceTask = (fields: Record<string, unknown>) => crmRecord('salesforce', 'tasks', { id: '00T000000000000091', ...fields });
  expect(salesforceTask({ IsClosed: true, CompletedDateTime: '2026-03-05T16:30:00.000+0000', TaskSubtype: 'Cadence' })).toMatchObject({ status: 'done', type: 'Cadence',
    completedAt: '2026-03-05T16:30:00.000Z' });
  // A task about a lead, or on a campaign, names no contact and no deal, and Salesforce names no account for it.
  expect(salesforceTask({ WhoId: '00Q000000000000001', WhatId: '701000000000000001' })).toMatchObject({ contactId: null, companyId: null, dealId: null, status: null, priority: null });
});

// A HubSpot call and meeting as `hubspotCrm` stores them, with the object each is, a Pipedrive activity as its reference describes it, and a Salesforce event
// and logged call as `salesforceCrm` stores them: no real account has listed them yet.
const activities = {
  hubspotCall: { id: '7001', object: 'calls', createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-02T11:00:00.000Z',
    properties: { hs_call_title: 'Intro call', hs_call_body: 'Ana asked for the offer', hs_timestamp: '2026-03-02T09:30:00.000Z', hs_call_duration: '900000', hs_call_direction: 'OUTBOUND',
      hubspot_owner_id: '77' } },
  hubspotMeeting: { id: '7002', object: 'meetings', createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-02T11:00:00.000Z',
    properties: { hs_meeting_title: 'Kick-off', hs_meeting_body: 'Agenda', hs_meeting_start_time: '2026-03-06T09:00:00.000Z', hs_meeting_end_time: '2026-03-06T10:00:00.000Z',
      hs_timestamp: '2026-03-02T10:00:00.000Z', hubspot_owner_id: '77' } },
  pipedrive: { id: 71, subject: 'Kick-off', note: 'Agenda', type: 'meeting', done: false, due_date: '2026-03-06', due_time: '09:00:00', duration: '01:00:00', owner_id: 77,
    person_id: 12, org_id: 9, deal_id: 3, add_time: '2026-03-02T10:00:00Z', update_time: '2026-03-02T11:00:00Z' },
  salesforceEvent: { id: '00U000000000000071', Id: '00U000000000000071', Subject: 'Kick-off', Description: 'Agenda', StartDateTime: '2026-03-06T09:00:00.000+0000',
    EndDateTime: '2026-03-06T10:00:00.000+0000', IsChild: false, WhoId: '003000000000000012', WhatId: '006000000000000003', AccountId: '001000000000000009',
    OwnerId: '005000000000000077', CreatedDate: '2026-03-02T10:00:00.000+0000', LastModifiedDate: '2026-03-02T11:00:00.000+0000' },
  salesforceCall: { id: '00T000000000000072', Id: '00T000000000000072', Subject: 'Intro call', Description: 'Ana asked for the offer', TaskSubtype: 'Call', CallType: 'Outbound',
    CallDurationInSeconds: 900, ActivityDate: '2026-03-02', CompletedDateTime: '2026-03-02T09:45:00.000+0000', WhoId: '003000000000000012', AccountId: '001000000000000009',
    OwnerId: '005000000000000077', CreatedDate: '2026-03-02T10:00:00.000+0000', LastModifiedDate: '2026-03-02T11:00:00.000+0000' },
};

test('a meeting reads the same from all three: its kind, title, text, start and end, and who and what it is with where the record says so', () => {
  const meeting = { type: 'meeting', subject: 'Kick-off', body: 'Agenda', startAt: '2026-03-06T09:00:00.000Z', endAt: '2026-03-06T10:00:00.000Z', ownerId: '77',
    createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-02T11:00:00.000Z' };
  // What a HubSpot activity is with are associations. A meeting has no place for a direction, in any of the three.
  const inHubspot = crmRecord('hubspot', 'activities', activities.hubspotMeeting);
  expect(inHubspot).toEqual({ ...meeting, id: '7002', raw: activities.hubspotMeeting });
  for (const absent of ['contactId', 'companyId', 'dealId', 'direction']) expect(inHubspot).not.toHaveProperty(absent);
  vi.stubEnv('TZ', 'Asia/Tokyo');
  try {
    // Pipedrive has a day, a time of day and a length, read as UTC wherever the app runs, and no direction.
    const inPipedrive = crmRecord('pipedrive', 'activities', activities.pipedrive);
    expect(inPipedrive).toEqual({ ...meeting, id: '71', contactId: '12', companyId: '9', dealId: '3', raw: activities.pipedrive });
    expect(inPipedrive).not.toHaveProperty('direction');
  } finally { vi.unstubAllEnvs(); }
  const inSalesforce = crmRecord('salesforce', 'activities', activities.salesforceEvent);
  expect(inSalesforce).toEqual({ ...meeting, id: '00U000000000000071', ownerId: '005000000000000077',
    contactId: '003000000000000012', companyId: '001000000000000009', dealId: '006000000000000003', raw: activities.salesforceEvent });
  expect(inSalesforce).not.toHaveProperty('direction');
  expect(crmRecord('salesforcesandbox', 'activities', activities.salesforceEvent)).toEqual(crmRecord('salesforce', 'activities', activities.salesforceEvent));
});

test('a call has its direction where the provider keeps it, an email is told apart, and an activity that says nothing reads as empty', () => {
  // A HubSpot call has no place for an end, and a Salesforce call or email that was logged has none either.
  const called = crmRecord('hubspot', 'activities', activities.hubspotCall);
  expect(called).toEqual({ id: '7001', type: 'call', subject: 'Intro call', body: 'Ana asked for the offer', startAt: '2026-03-02T09:30:00.000Z', direction: 'outbound', ownerId: '77',
    createdAt: '2026-03-02T10:00:00.000Z', updatedAt: '2026-03-02T11:00:00.000Z', raw: activities.hubspotCall });
  expect(called).not.toHaveProperty('endAt');
  const hubspotCall = (properties: Record<string, string>) => crmRecord('hubspot', 'activities', { id: '1', object: 'calls', properties });
  expect(hubspotCall({ hs_call_direction: 'INBOUND' })).toMatchObject({ direction: 'inbound' });
  expect(hubspotCall({})).toMatchObject({ direction: null, subject: null, startAt: null });
  // A meeting with no start of its own starts at its time on the timeline, and a record with no object is of no kind.
  expect(crmRecord('hubspot', 'activities', { id: '1', object: 'meetings', properties: { hs_timestamp: '2026-03-06T09:00:00.000Z' } })).toMatchObject({ type: 'meeting',
    startAt: '2026-03-06T09:00:00.000Z', endAt: null });
  expect(crmRecord('hubspot', 'activities', { id: '1', properties: {} })).toEqual({ id: '1', type: null, subject: null, body: null, startAt: null, endAt: null,
    ownerId: null, createdAt: null, updatedAt: null, raw: { id: '1', properties: {} } });

  // A logged Salesforce call or email is a task there: it starts when it was saved as done, or else on its day, and has no end.
  const loggedCall = crmRecord('salesforce', 'activities', activities.salesforceCall);
  expect(loggedCall).toMatchObject({ type: 'call', subject: 'Intro call', body: 'Ana asked for the offer', startAt: '2026-03-02T09:45:00.000Z',
    direction: 'outbound', contactId: '003000000000000012', companyId: '001000000000000009', dealId: null, ownerId: '005000000000000077' });
  expect(loggedCall).not.toHaveProperty('endAt');
  // An event with nothing in it is a meeting still, with an empty start and end.
  expect(crmRecord('salesforce', 'activities', { id: '00U000000000000071' })).toMatchObject({ type: 'meeting', startAt: null, endAt: null, subject: null });
  const logged = (fields: Record<string, unknown>) => crmRecord('salesforce', 'activities', { id: '00T000000000000072', ...fields });
  expect(logged({ TaskSubtype: 'Email', ActivityDate: '2026-03-02' })).toMatchObject({ type: 'email', startAt: '2026-03-02T00:00:00.000Z', direction: null });
  expect(logged({ TaskSubtype: 'ListEmail', CallType: 'Inbound' })).toMatchObject({ type: 'email', direction: 'inbound', startAt: null });
  // One about an account is about no deal, and one about a lead with no contact.
  expect(logged({ TaskSubtype: 'Call', WhatId: '001000000000000009', WhoId: '00Q000000000000001' })).toMatchObject({ dealId: null, contactId: null });
  expect(logged({ CallType: 'Internal' })).toMatchObject({ type: null, direction: null, subject: null, contactId: null });

  // A Pipedrive activity with no time of day starts at midnight and has no end, and one with no day has no start.
  const inPipedrive = (fields: Record<string, unknown>) => crmRecord('pipedrive', 'activities', { id: 71, ...fields });
  expect(inPipedrive({ type: 'call', due_date: '2026-03-06', due_time: null, duration: '00:15' })).toMatchObject({ type: 'call', startAt: '2026-03-06T00:00:00.000Z', endAt: null });
  expect(inPipedrive({ type: 'email', due_date: '2026-03-06', due_time: '9:05', duration: '1:30' })).toMatchObject({ type: 'email', startAt: '2026-03-06T09:05:00.000Z',
    endAt: '2026-03-06T10:35:00.000Z' });
  expect(inPipedrive({ type: 'call', due_date: '2026-03-06', due_time: '09:00:30', duration: null })).toMatchObject({ startAt: '2026-03-06T09:00:30.000Z', endAt: null });
  expect(inPipedrive({ type: 'lunch', due_time: '09:00' })).toMatchObject({ type: null, startAt: null, endAt: null, subject: null, body: null });
});

// Attio's records as `attioCrm` stores them: under the one id that names each in its list.
const value = { active_from: '2026-01-02T03:04:05.000000000Z', active_until: null, created_by_actor: { type: 'workspace-member', id: 'mem-77' } };
const sam = { referenced_actor_type: 'workspace-member', referenced_actor_id: 'mem-77' };
const attio = {
  person: { id: 'per-12', created_at: '2026-01-02T03:04:05.061281000Z', web_url: 'https://app.attio.com/lumen/person/per-12', values: {
    name: [{ ...value, first_name: 'Ana', last_name: 'Lima', full_name: 'Ana Lima', attribute_type: 'personal-name' }],
    email_addresses: [{ ...value, email_address: 'ana@lumen.test', original_email_address: 'Ana@Lumen.test' }, { ...value, email_address: 'ana@home.test' }],
    phone_numbers: [{ ...value, phone_number: '+351210000000', original_phone_number: '+351 21 000 0000', country_code: 'PT' }],
    job_title: [{ ...value, value: 'Buyer' }], company: [{ ...value, target_object: 'companies', target_record_id: 'com-9' }], my_tier: [{ ...value, value: 'gold' }],
    primary_location: [{ ...value, line_1: 'Rua do Ouro 1', line_2: '2.º', line_3: null, line_4: null, locality: 'Lisboa', region: 'Estremadura', postcode: '1100-060', country_code: 'PT' }] } },
  company: { id: 'com-9', created_at: '2026-01-01T00:00:00.000000000Z', values: { name: [{ ...value, value: 'Lumen' }],
    domains: [{ ...value, domain: 'lumen.test', root_domain: 'lumen.test' }, { ...value, domain: 'lumen.example', root_domain: 'lumen.example' }],
    employee_range: [{ ...value, option: { title: '251-1K' } }], categories: [{ ...value, option: { title: 'SaaS' } }], primary_location: [] } },
  deal: { id: 'dea-3', created_at: '2026-03-01T00:00:00.000000000Z', values: { name: [{ ...value, value: 'Lumen renewal' }],
    value: [{ ...value, currency_value: 1500.5, currency_code: 'EUR' }], owner: [{ ...value, ...sam }],
    stage: [{ ...value, status: { id: { workspace_id: 'ws-1', object_id: 'obj-1', attribute_id: 'att-1', status_id: 'sta-4' }, title: 'Contract sent', is_archived: false } }],
    associated_company: [{ ...value, target_object: 'companies', target_record_id: 'com-9' }], associated_people: [{ ...value, target_object: 'people', target_record_id: 'per-12' }] } },
  member: { id: 'mem-77', first_name: 'Sam', last_name: 'Lee', email_address: 'sam@lumen.test', avatar_url: null, created_at: '2025-06-01T08:00:00.000000000Z', access_level: 'member' },
  stage: { id: 'sta-4', title: 'Contract sent', is_archived: false, celebration_enabled: false, target_time_in_status: null },
  note: { id: 'not-81', parent_object: 'deals', parent_record_id: 'dea-3', title: 'Offer', meeting_id: null, content_plaintext: 'Ana wants the offer by Friday',
    content_markdown: 'Ana wants the offer by **Friday**', tags: [], created_by_actor: { type: 'workspace-member', id: 'mem-77' }, created_at: '2026-03-02T10:00:00.000000000Z' },
  task: { id: 'tas-91', content_plaintext: 'Send the offer', deadline_at: '2026-03-06T00:00:00.000000000Z', is_completed: false, completed_at: null,
    linked_records: [{ target_object_id: 'companies', target_record_id: 'com-9' }, { target_object_id: 'people', target_record_id: 'per-12' }, { target_object_id: 'people', target_record_id: 'per-13' }],
    assignees: [{ referenced_actor_type: 'app', referenced_actor_id: 'app-1' }, sam], created_by_actor: { type: 'api-token', id: 'tok-1' }, created_at: '2026-03-02T10:00:00.000000000Z' },
  meeting: { id: 'mee-71', title: 'Kick-off', description: 'The plan for March', is_all_day: false, start: { datetime: '2026-03-06T10:00:00.000+01:00', timezone: 'Europe/Paris' },
    end: { datetime: '2026-03-06T11:00:00.000+01:00', timezone: 'Europe/Paris' }, participants: [],
    linked_records: [{ object_slug: 'people', object_id: 'obj-p', record_id: 'per-12' }, { object_slug: 'deals', object_id: 'obj-d', record_id: 'dea-3' }],
    created_at: '2026-03-02T10:00:00.000000000Z', created_by_actor: { type: 'workspace-member', id: 'mem-77' } },
  call: { id: 'cal-72', created_at: '2026-03-04T12:00:00.000000000Z', values: { title: [{ ...value, value: 'Renewal call' }], timestamp: [{ ...value, value: '2026-03-04T11:00:00.000000000Z' }],
    end_timestamp: [{ ...value, value: '2026-03-04T11:20:00.000000000Z' }], direction: [{ ...value, option: { title: 'Outbound' } }], created_by: [{ ...value, ...sam }],
    linked_records: [{ ...value, target_object: 'companies', target_record_id: 'com-9' }, { ...value, target_object: 'people', target_record_id: 'per-12' }] } },
};

test('an Attio person, company and deal read in the same shape from their values, with what Attio has no place for left out', () => {
  expect(crmRecord('attio', 'contacts', attio.person)).toEqual({ id: 'per-12', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test', 'ana@home.test'], phones: ['+351210000000'],
    jobTitle: 'Buyer', companyId: 'com-9', addresses: [{ street: 'Rua do Ouro 1\n2.º', city: 'Lisboa', region: 'Estremadura', postalCode: '1100-060', country: 'PT' }],
    createdAt: '2026-01-02T03:04:05.061Z', raw: attio.person });
  // The website is the first domain. The range of employees and the categories are options of the workspace.
  expect(crmRecord('attio', 'companies', attio.company)).toEqual({ id: 'com-9', name: 'Lumen', website: 'lumen.test', addresses: [], createdAt: '2026-01-01T00:00:00.000Z', raw: attio.company });
  expect(crmRecord('attio', 'deals', attio.deal)).toEqual({ id: 'dea-3', name: 'Lumen renewal', amount: 1500.5, currency: 'EUR', stageId: 'sta-4', companyId: 'com-9', ownerId: 'mem-77',
    createdAt: '2026-03-01T00:00:00.000Z', raw: attio.deal });
  expect(crmGaps('attio', 'contacts', attio.person)).toEqual({ ownerId: 'unsupported', updatedAt: 'unsupported' });
  expect(crmGaps('attio', 'companies', attio.company)).toEqual({ employees: 'unmapped', industry: 'unmapped', addresses: 'empty', ownerId: 'unsupported', updatedAt: 'unsupported' });
  expect(crmGaps('attio', 'deals', attio.deal)).toEqual({ status: 'unsupported', pipelineId: 'unsupported', closeDate: 'unsupported', contactId: 'unmapped', updatedAt: 'unsupported' });
  // A record with no value for an attribute, an attribute with an empty list, and a deal owned by a token and worth a text.
  expect(crmRecord('attio', 'contacts', { id: 'per-1', values: { name: [], email_addresses: 'x', primary_location: [{ line_1: null, locality: null }] } })).toEqual({ id: 'per-1', firstName: null,
    lastName: null, emails: [], phones: [], jobTitle: null, companyId: null, addresses: [], createdAt: null, raw: expect.anything() as unknown });
  expect(crmRecord('attio', 'deals', { id: 'dea-1', values: { owner: [{ referenced_actor_type: 'api-token', referenced_actor_id: 'tok-1' }], value: [{ currency_value: 'twelve', currency_code: null }],
    stage: [{ status: null }] } })).toMatchObject({ ownerId: null, amount: null, currency: null, stageId: null });
});

test('an Attio member, stage, note and task read in the same shape, with the member a note or a task belongs to as its owner', () => {
  expect(crmRecord('attio', 'owners', attio.member)).toEqual({ id: 'mem-77', name: 'Sam Lee', email: 'sam@lumen.test', active: true, createdAt: '2025-06-01T08:00:00.000Z', raw: attio.member });
  expect(crmRecord('attio', 'owners', { ...attio.member, access_level: 'suspended', last_name: '' })).toMatchObject({ name: 'Sam', active: false });
  expect(crmRecord('attio', 'owners', { ...attio.member, access_level: 'admin' })).toMatchObject({ active: true });
  expect(crmRecord('attio', 'owners', { id: 'mem-1' })).toEqual({ id: 'mem-1', name: null, email: null, active: null, createdAt: null, raw: { id: 'mem-1' } });
  expect(crmRecord('attio', 'stages', attio.stage)).toEqual({ id: 'sta-4', name: 'Contract sent', active: true, raw: attio.stage });
  expect(crmRecord('attio', 'stages', { ...attio.stage, is_archived: true })).toMatchObject({ active: false });
  expect(crmGaps('attio', 'stages', attio.stage)).toEqual({ pipelineId: 'unsupported', order: 'unmapped', probability: 'unsupported', status: 'unsupported', createdAt: 'unsupported',
    updatedAt: 'unsupported' });
  // The body is the Markdown, and a note is on one record: a person, a company or a deal.
  const note = { id: 'not-81', body: 'Ana wants the offer by **Friday**', ownerId: 'mem-77', createdAt: '2026-03-02T10:00:00.000Z' };
  expect(crmRecord('attio', 'notes', attio.note)).toEqual({ ...note, contactId: null, companyId: null, dealId: 'dea-3', raw: attio.note });
  expect(crmRecord('attio', 'notes', { ...attio.note, parent_object: 'people', created_by_actor: { type: 'system', id: null } })).toMatchObject({ contactId: 'dea-3', dealId: null, ownerId: null });
  expect(crmRecord('attio', 'notes', { ...attio.note, parent_object: 'companies', created_by_actor: null })).toMatchObject({ companyId: 'dea-3', contactId: null, ownerId: null });
  expect(crmRecord('attio', 'notes', { ...attio.note, parent_object: 'projects', created_by_actor: { type: 'api-token', id: 'tok-1' } })).toMatchObject({ contactId: null, companyId: null, dealId: null, ownerId: null });
  // A task's one text is its subject, its owner the first member it is assigned to, and it is about the first person and the first company it is linked to.
  expect(crmRecord('attio', 'tasks', attio.task)).toEqual({ id: 'tas-91', subject: 'Send the offer', status: 'open', dueDate: '2026-03-06', completedAt: null, contactId: 'per-12',
    companyId: 'com-9', ownerId: 'mem-77', createdAt: '2026-03-02T10:00:00.000Z', raw: attio.task });
  expect(crmRecord('attio', 'tasks', { ...attio.task, is_completed: true, completed_at: '2026-03-05T09:30:00.000000000Z', deadline_at: null, assignees: [], linked_records: [] }))
    .toMatchObject({ status: 'done', completedAt: '2026-03-05T09:30:00.000Z', dueDate: null, ownerId: null, contactId: null, companyId: null });
  expect(crmRecord('attio', 'tasks', { id: 'tas-1' })).toMatchObject({ subject: null, status: null, ownerId: null, contactId: null });
  expect(crmGaps('attio', 'tasks', attio.task)).toEqual({ body: 'unsupported', completedAt: 'empty', priority: 'unsupported', type: 'unsupported', dealId: 'unsupported', updatedAt: 'unsupported' });
});

test('an Attio meeting and a phone call read as activities: a meeting has no direction and a call no description', () => {
  expect(crmRecord('attio', 'activities', attio.meeting)).toEqual({ id: 'mee-71', type: 'meeting', subject: 'Kick-off', body: 'The plan for March', startAt: '2026-03-06T09:00:00.000Z',
    endAt: '2026-03-06T10:00:00.000Z', contactId: 'per-12', companyId: null, dealId: 'dea-3', ownerId: 'mem-77', createdAt: '2026-03-02T10:00:00.000Z', raw: attio.meeting });
  // A meeting of whole days has dates, and one that Attio took from a calendar has no member who set it up.
  expect(crmRecord('attio', 'activities', { ...attio.meeting, is_all_day: true, start: { date: '2026-03-06' }, end: { date: '2026-03-08' }, created_by_actor: { type: 'system', id: null },
    linked_records: [] })).toMatchObject({ startAt: '2026-03-06T00:00:00.000Z', endAt: '2026-03-08T00:00:00.000Z', ownerId: null, contactId: null, dealId: null });
  expect(crmRecord('attio', 'activities', { id: 'mee-1', start: 'soon' })).toMatchObject({ type: 'meeting', subject: null, body: null, startAt: null, endAt: null });
  // A time in UTC is read as it is, and one that states no offset is a wall time in the meeting's zone: an hour ahead of UTC in Paris in winter, two in summer.
  const at = (datetime: unknown, timezone: unknown) => crmRecord('attio', 'activities', { id: 'mee-1', start: { datetime: '2026-03-06T09:00:00.000Z', timezone: null }, end: { datetime, timezone } });
  expect(at('2026-03-06T11:00:00.000', 'Europe/Paris')).toMatchObject({ startAt: '2026-03-06T09:00:00.000Z', endAt: '2026-03-06T10:00:00.000Z' });
  expect([at('2026-07-06T11:00:00.250', 'Europe/Paris').endAt, at('2027-11-27T15:00:00', 'America/New_York').endAt, at('2026-03-06T11:00:00.000', 'UTC').endAt])
    .toEqual(['2026-07-06T09:00:00.250Z', '2027-11-27T20:00:00.000Z', '2026-03-06T11:00:00.000Z']);
  // The hour after the clocks go forward in Paris, and the hour before. The half hour they skip is read with the offset from before the change.
  expect(['2026-03-29T03:30:00', '2026-03-29T01:30:00', '2026-03-29T02:30:00'].map(time => at(time, 'Europe/Paris').endAt))
    .toEqual(['2026-03-29T01:30:00.000Z', '2026-03-29T00:30:00.000Z', '2026-03-29T01:30:00.000Z']);
  // A time the clocks show twice is its first: when they go back in Paris, and by half an hour on Lord Howe Island. The hours around it are as they are.
  expect(['2026-10-25T02:30:00', '2026-10-25T01:30:00', '2026-10-25T03:30:00'].map(time => at(time, 'Europe/Paris').endAt))
    .toEqual(['2026-10-25T00:30:00.000Z', '2026-10-24T23:30:00.000Z', '2026-10-25T02:30:00.000Z']);
  expect(at('2026-04-05T01:45:00', 'Australia/Lord_Howe').endAt).toBe('2026-04-04T14:45:00.000Z');
  // With no zone, a zone Node does not know or a text that is no time, there is no instant: it is not read in the zone of this machine.
  expect([at('2026-03-06T11:00:00.000', null).endAt, at('2026-03-06T11:00:00.000', 'Mars/Olympus').endAt, at('eleven', 'Europe/Paris').endAt]).toEqual([null, null, null]);
  expect(crmRecord('attio', 'activities', { id: 'mee-1', start: { datetime: 20260306, date: '2026-03-06' } })).toMatchObject({ startAt: null });
  expect(crmGaps('attio', 'activities', attio.meeting)).toEqual({ direction: 'unsupported', companyId: 'empty', updatedAt: 'unsupported' });
  expect(crmRecord('attio', 'activities', attio.call)).toEqual({ id: 'cal-72', type: 'call', subject: 'Renewal call', startAt: '2026-03-04T11:00:00.000Z', endAt: '2026-03-04T11:20:00.000Z',
    direction: 'outbound', contactId: 'per-12', companyId: 'com-9', dealId: null, ownerId: 'mem-77', createdAt: '2026-03-04T12:00:00.000Z', raw: attio.call });
  const towards = (title: unknown) => crmRecord('attio', 'activities', { id: 'cal-1', values: { direction: [{ option: { title } }] } }).direction;
  expect(['Inbound', 'Outbound', 'Internal', 'Unknown', null].map(towards)).toEqual(['inbound', 'outbound', null, null, null]);
  expect(crmRecord('attio', 'activities', { id: 'cal-1', values: {} })).toMatchObject({ type: 'call', subject: null, startAt: null, endAt: null, direction: null, ownerId: null });
  expect(crmGaps('attio', 'activities', attio.call)).toEqual({ body: 'unsupported', dealId: 'empty', updatedAt: 'unsupported' });
});

// Close's records as `closeCrm` stores them: a searched lead or contact with the kind of object it is, the others as their lists answer.
const stamped = { created_by: 'user_1', updated_by: 'user_2', date_created: '2026-03-02T10:00:00.123456+00:00', date_updated: '2026-03-03T11:00:00.654321+00:00' };
const onLumen = { lead_id: 'lead_9', contact_id: 'cont_12', user_id: 'user_77' };
const close = {
  contact: { __object_type: 'contact', id: 'cont_12', lead_id: 'lead_9', name: 'Ana Lima', display_name: 'Ana Lima', title: 'Buyer', urls: [], 'custom.cf_tier': 'gold', ...stamped,
    emails: [{ email: 'ana@lumen.test', type: 'office', is_unsubscribed: false }, { email: 'ana@home.test', type: 'home', is_unsubscribed: false }],
    phones: [{ phone: '+351210000000', type: 'office', phone_formatted: '+351 21 000 0000', country: 'PT' }] },
  lead: { __object_type: 'lead', id: 'lead_9', name: 'Lumen', display_name: 'Lumen Lda', description: null, url: 'https://lumen.test', status_id: 'stat_l1', status_label: 'Potential', ...stamped,
    addresses: [{ label: 'business', address_1: 'Rua do Ouro 1', address_2: '2.º', city: 'Lisboa', state: 'Estremadura', zipcode: '1100-060', country: 'PT' },
      { label: 'mailing', address_1: null, address_2: null, city: null, state: null, zipcode: null, country: null },
      { label: 'other', address_1: null, address_2: null, city: 'Porto', state: null, zipcode: null, country: 'PT' }] },
  opportunity: { id: 'oppo_3', ...onLumen, status_id: 'stat_4', status_type: 'active', status_label: 'Contract sent', pipeline_id: 'pipe_1', value: 150050, value_currency: 'EUR',
    value_period: 'one_time', confidence: 90, date_won: '2026-04-30', date_lost: null, note: 'Renewal', ...stamped },
  user: { id: 'user_77', email: 'sam@lumen.test', first_name: 'Sam', last_name: 'Lee', image: null, organizations: ['orga_1'], date_created: '2025-06-01T08:00:00+00:00',
    date_updated: '2026-01-05T00:00:00+00:00' },
  status: { id: 'stat_4', label: 'Contract sent', type: 'active', pipeline_id: 'pipe_1', organization_id: 'orga_1' },
  note: { _type: 'Note', id: 'acti_81', ...onLumen, contact_id: null, title: null, note: 'Ana wants the offer by Friday', note_html: '<p>Ana wants the offer by <b>Friday</b></p>', ...stamped },
  task: { _type: 'lead', id: 'task_91', text: 'Send the offer', date: '2026-03-06', is_complete: false, priority: 'high', assigned_to: 'user_77', lead_id: 'lead_9', contact_id: 'cont_12',
    ...stamped },
  call: { _type: 'Call', id: 'acti_72', ...onLumen, direction: 'outbound', status: 'completed', duration: 1200, note: 'Went well', activity_at: '2026-03-04T11:00:00+00:00', ...stamped },
  meeting: { _type: 'Meeting', id: 'acti_71', ...onLumen, contact_id: null, title: 'Kick-off', note: 'The plan for March', starts_at: '2026-03-06T09:00:00+00:00',
    ends_at: '2026-03-06T10:00:00+00:00', duration: 3600, activity_at: null, ...stamped },
  email: { _type: 'Email', id: 'acti_73', ...onLumen, subject: 'Offer', direction: 'incoming', status: 'inbox', date_sent: '2026-03-05T08:00:00+00:00', body_text: 'Thanks', activity_at: null,
    ...stamped },
};
const inClose = { createdAt: '2026-03-02T10:00:00.123Z', updatedAt: '2026-03-03T11:00:00.654Z' };

test('a Close contact, lead and opportunity read in the same shape: a lead is the company, and an opportunity has its value in cents and no name', () => {
  // A contact has one name, which the shape does not split in two.
  expect(crmRecord('close', 'contacts', close.contact)).toEqual({ id: 'cont_12', emails: ['ana@lumen.test', 'ana@home.test'], phones: ['+351210000000'], jobTitle: 'Buyer', companyId: 'lead_9',
    ...inClose, raw: close.contact });
  expect(crmGaps('close', 'contacts', close.contact)).toEqual({ firstName: 'unmapped', lastName: 'unmapped', addresses: 'unsupported', ownerId: 'unsupported' });
  // Every address that has a part, in the order Close has them.
  expect(crmRecord('close', 'companies', close.lead)).toEqual({ id: 'lead_9', name: 'Lumen', website: 'https://lumen.test', ...inClose, raw: close.lead,
    addresses: [{ street: 'Rua do Ouro 1\n2.º', city: 'Lisboa', region: 'Estremadura', postalCode: '1100-060', country: 'PT' },
      { street: null, city: 'Porto', region: null, postalCode: null, country: 'PT' }] });
  expect(crmGaps('close', 'companies', close.lead)).toEqual({ employees: 'unsupported', industry: 'unsupported', ownerId: 'unsupported' });
  expect(crmRecord('close', 'companies', { id: 'lead_1', addresses: 'none' })).toMatchObject({ name: null, website: null, addresses: [] });
  expect(crmRecord('close', 'deals', close.opportunity)).toEqual({ id: 'oppo_3', amount: 1500.5, currency: 'EUR', status: 'open', stageId: 'stat_4', pipelineId: 'pipe_1', closeDate: '2026-04-30',
    companyId: 'lead_9', contactId: 'cont_12', ownerId: 'user_77', ...inClose, raw: close.opportunity });
  expect(crmGaps('close', 'deals', close.opportunity)).toEqual({ name: 'unsupported' });
  const state = (type: unknown) => crmRecord('close', 'deals', { id: 'oppo_1', status_type: type, value: null }).status;
  expect(['active', 'won', 'lost', 'paused', undefined].map(state)).toEqual(['open', 'won', 'lost', null, null]);
  expect(crmRecord('close', 'deals', { id: 'oppo_1', value: null })).toMatchObject({ amount: null, currency: null, closeDate: null, contactId: null });
  expect(crmRecord('close', 'deals', { id: 'oppo_1', value: 0 }).amount).toBe(0);
});

test('a Close user, status, note and task read in the same shape, with the lead as the company they are on', () => {
  expect(crmRecord('close', 'owners', close.user)).toEqual({ id: 'user_77', name: 'Sam Lee', email: 'sam@lumen.test', createdAt: '2025-06-01T08:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z',
    raw: close.user });
  expect(crmGaps('close', 'owners', close.user)).toEqual({ active: 'unmapped' });
  expect(crmRecord('close', 'stages', close.status)).toEqual({ id: 'stat_4', name: 'Contract sent', pipelineId: 'pipe_1', status: 'open', raw: close.status });
  expect(crmRecord('close', 'stages', { ...close.status, type: 'lost' }).status).toBe('lost');
  expect(crmGaps('close', 'stages', close.status)).toEqual({ order: 'unmapped', probability: 'unsupported', active: 'unsupported', createdAt: 'unsupported', updatedAt: 'unsupported' });
  // The body is the HTML, or the plain text of a note that has none.
  expect(crmRecord('close', 'notes', close.note)).toEqual({ id: 'acti_81', body: '<p>Ana wants the offer by <b>Friday</b></p>', contactId: null, companyId: 'lead_9', ownerId: 'user_77',
    ...inClose, raw: close.note });
  expect(crmRecord('close', 'notes', { ...close.note, note_html: '', contact_id: 'cont_12' })).toMatchObject({ body: 'Ana wants the offer by Friday', contactId: 'cont_12' });
  expect(crmGaps('close', 'notes', close.note)).toEqual({ contactId: 'empty', dealId: 'unsupported' });
  expect(crmRecord('close', 'tasks', close.task)).toEqual({ id: 'task_91', subject: 'Send the offer', status: 'open', dueDate: '2026-03-06', priority: 'high', contactId: 'cont_12',
    companyId: 'lead_9', ownerId: 'user_77', ...inClose, raw: close.task });
  // A task due at a time has the UTC day of it.
  expect(crmRecord('close', 'tasks', { ...close.task, is_complete: true, date: '2026-03-06T23:30:00-05:00', assigned_to: null })).toMatchObject({ status: 'done', dueDate: '2026-03-07', ownerId: null });
  expect(crmRecord('close', 'tasks', { id: 'task_1' })).toMatchObject({ subject: null, status: null, dueDate: null, priority: null });
  // A task with no due day still has a `date`, which is then not its due day.
  expect([true, false, null].map(dateless => crmRecord('close', 'tasks', { ...close.task, is_dateless: dateless }).dueDate)).toEqual([null, '2026-03-06', '2026-03-06']);
  expect(crmGaps('close', 'tasks', close.task)).toEqual({ body: 'unsupported', completedAt: 'unmapped', type: 'unsupported', dealId: 'unsupported' });
});

test('a Close call, meeting and email read as activities: only a meeting has an end, and a call has no title', () => {
  const on = { contactId: 'cont_12', companyId: 'lead_9', ownerId: 'user_77', ...inClose };
  expect(crmRecord('close', 'activities', close.call)).toEqual({ id: 'acti_72', type: 'call', body: 'Went well', startAt: '2026-03-04T11:00:00.000Z', direction: 'outbound', ...on, raw: close.call });
  expect(crmGaps('close', 'activities', close.call)).toEqual({ subject: 'unsupported', endAt: 'unsupported', dealId: 'unsupported' });
  expect(crmRecord('close', 'activities', close.meeting)).toEqual({ id: 'acti_71', type: 'meeting', subject: 'Kick-off', body: 'The plan for March', startAt: '2026-03-06T09:00:00.000Z',
    endAt: '2026-03-06T10:00:00.000Z', ...on, contactId: null, raw: close.meeting });
  expect(crmGaps('close', 'activities', close.meeting)).toEqual({ direction: 'unsupported', contactId: 'empty', dealId: 'unsupported' });
  // An email is seen from the organisation: one that came in is inbound.
  expect(crmRecord('close', 'activities', close.email)).toEqual({ id: 'acti_73', type: 'email', subject: 'Offer', body: 'Thanks', startAt: '2026-03-05T08:00:00.000Z', direction: 'inbound', ...on,
    raw: close.email });
  expect(crmGaps('close', 'activities', close.email)).toEqual({ endAt: 'unsupported', dealId: 'unsupported' });
  const towards = (kind: string, direction: unknown) => crmRecord('close', 'activities', { id: 'acti_1', _type: kind, direction }).direction;
  expect([towards('Call', 'inbound'), towards('Call', 'outbound'), towards('Email', 'incoming'), towards('Email', 'outgoing'), towards('Email', null), towards('Call', 'sideways')])
    .toEqual(['inbound', 'outbound', 'inbound', 'outbound', null, null]);
  // A draft has no time it was sent, and an activity of another kind has no type.
  expect(crmRecord('close', 'activities', { ...close.email, status: 'draft', date_sent: null, activity_at: '2026-03-05T08:00:00+00:00' })).toMatchObject({ startAt: null });
  expect(crmRecord('close', 'activities', { id: 'acti_1', _type: 'SMS', title: 'x' })).toMatchObject({ type: null, subject: 'x', startAt: null });
});

test('refuses a provider or a stream it has no mapping for, and a record with no id', () => {
  for (const provider of ['zohocrm', 'toString']) expect(() => crmRecord(provider, 'contacts', { id: '1' })).toThrow(new TypeError(`crm_unsupported: ${provider} contacts`));
  expect(() => crmRecord('hubspot', 'tickets' as 'deals', { id: '1' })).toThrow(new TypeError('crm_unsupported: hubspot tickets'));
  // A deleted record's payload is null.
  for (const raw of [null, 'x', [], {}, { id: '' }, { id: {} }]) expect(() => crmRecord('pipedrive', 'deals', raw)).toThrow(new TypeError('crm_record_invalid'));
});

test('why a field has no value: the CRM has no place for it, or keeps it in a form the field does not read', () => {
  expect(crmGaps('hubspot', 'contacts', hubspot.contact)).toEqual({});
  expect(crmGaps('pipedrive', 'contacts', pipedrive.person)).toEqual({ jobTitle: 'unsupported', addresses: 'unsupported' });
  // Pipedrive's industry is the number of an option, and a HubSpot deal's contacts are associations: the CRM has them, the field does not read them.
  expect(crmGaps('pipedrive', 'companies', pipedrive.organization)).toEqual({ industry: 'unmapped' });
  expect(crmGaps('hubspot', 'deals', hubspot.deal)).toEqual({ contactId: 'unmapped' });
  expect(crmGaps('salesforce', 'deals', salesforce.opportunity)).toEqual({ pipelineId: 'unsupported', contactId: 'unmapped' });
  expect(crmGaps('salesforcesandbox', 'deals', salesforce.opportunity)).toEqual(crmGaps('salesforce', 'deals', salesforce.opportunity));
  expect(crmGaps('pipedrive', 'stages', stages.pipedrive)).toEqual({ status: 'unsupported' });
  expect(crmGaps('salesforce', 'stages', stages.salesforce)).toEqual({ pipelineId: 'unsupported' });
  expect(crmGaps('pipedrive', 'tasks', tasks.pipedrive)).toEqual({ priority: 'unmapped', completedAt: 'empty' });
  expect(crmGaps('hubspot', 'tasks', tasks.hubspot)).toEqual({ completedAt: 'unsupported', contactId: 'unmapped', companyId: 'unmapped', dealId: 'unmapped' });
  expect(crmGaps('hubspot', 'notes', notes.hubspot)).toEqual({ contactId: 'unmapped', companyId: 'unmapped', dealId: 'unmapped' });
  expect(crmGaps('salesforce', 'notes', notes.salesforce)).toEqual({ contactId: 'empty', companyId: 'empty' });
});

test('a record of a kind that has no place for a field says so: a meeting has no direction, and a call no end where the CRM keeps none', () => {
  const associated = { contactId: 'unmapped', companyId: 'unmapped', dealId: 'unmapped' };
  expect(crmGaps('hubspot', 'activities', activities.hubspotMeeting)).toEqual({ ...associated, direction: 'unsupported' });
  expect(crmGaps('hubspot', 'activities', activities.hubspotCall)).toEqual({ ...associated, endAt: 'unsupported' });
  expect(crmGaps('salesforce', 'activities', activities.salesforceEvent)).toEqual({ direction: 'unsupported' });
  expect(crmGaps('salesforce', 'activities', activities.salesforceCall)).toEqual({ endAt: 'unsupported', dealId: 'empty' });
  expect(crmGaps('pipedrive', 'activities', activities.pipedrive)).toEqual({ direction: 'unsupported' });
});

test('with the fields that were read, a field that reads none of them was not read, and one that reads any of them is empty', () => {
  const contact = Object.freeze({ id: '1', properties: Object.freeze({ firstname: 'Ana' }), updatedAt: '2026-01-01T00:00:00.000Z' });
  const empty = { lastName: 'empty', emails: 'empty', phones: 'empty', jobTitle: 'empty', companyId: 'empty', addresses: 'empty', ownerId: 'empty', createdAt: 'empty' };
  // A stored record does not say which fields were left out, so without the list a missing one counts as empty.
  expect(crmGaps('hubspot', 'contacts', contact)).toEqual(empty);
  // The times of a HubSpot record are beside its properties, and are always read.
  expect(crmGaps('hubspot', 'contacts', contact, ['firstname', 'email', 'jobtitle'])).toEqual({ ...empty, lastName: 'unread', phones: 'unread', companyId: 'unread',
    addresses: 'unread', ownerId: 'unread' });
  const some = crmGaps('hubspot', 'contacts', contact, ['hs_additional_emails', 'zip']);
  expect(some).toMatchObject({ emails: 'empty', addresses: 'empty', phones: 'unread' });
  // A field with a value has no reason.
  expect(some).not.toHaveProperty('firstName');
  expect(crmGaps('hubspot', 'contacts', contact, [])).toEqual({ ...Object.fromEntries(Object.keys(empty).map(name => [name, 'unread'])), createdAt: 'empty' });
  // A deal's status reads two properties, and a company's website either of two.
  const deal = { id: '1', properties: { dealname: 'x' } };
  expect(crmGaps('hubspot', 'deals', deal, ['dealname', 'hs_is_closed'])).toMatchObject({ status: 'empty', amount: 'unread', contactId: 'unmapped' });
  expect(crmGaps('hubspot', 'deals', deal, ['dealname'])).toMatchObject({ status: 'unread' });
  expect(crmGaps('hubspot', 'companies', { id: '1', properties: {} }, ['domain'])).toMatchObject({ website: 'empty', name: 'unread' });

  // In Salesforce every field is one of the record, the times too. The id it is stored under is not a field that is read.
  expect(crmGaps('salesforce', 'contacts', { id: '003000000000000012', FirstName: 'Ana' }, ['FirstName', 'Email', 'MailingCity'])).toEqual({ lastName: 'unread', emails: 'empty',
    phones: 'unread', jobTitle: 'unread', companyId: 'unread', addresses: 'empty', ownerId: 'unread', createdAt: 'unread', updatedAt: 'unread' });
  expect(crmGaps('salesforce', 'activities', { id: '00U000000000000071' }, ['Subject'])).toEqual({ subject: 'empty', body: 'unread', startAt: 'unread', endAt: 'unread',
    direction: 'unsupported', contactId: 'unread', companyId: 'unread', dealId: 'unread', ownerId: 'unread', createdAt: 'unread', updatedAt: 'unread' });
  // Salesforce takes a field's name in any case, so a list written in another case names the same fields.
  expect(crmGaps('salesforce', 'contacts', { id: '003000000000000012' }, ['email', 'FIRSTNAME'])).toMatchObject({ emails: 'empty', firstName: 'empty', lastName: 'unread' });
  // Pipedrive's lists have every field, so there is no list to pass. One that is passed is taken at its word.
  expect(crmGaps('pipedrive', 'deals', { id: 3 }, [])).toMatchObject({ name: 'unread', amount: 'unread' });
});

test('the fields with a value and the fields with a reason are all the common fields of a record, whatever the CRM and the kind', () => {
  const records: [string, CrmStream, unknown][] = [['hubspot', 'contacts', hubspot.contact], ['hubspot', 'companies', hubspot.company], ['hubspot', 'deals', hubspot.deal],
    ['pipedrive', 'contacts', pipedrive.person], ['pipedrive', 'companies', pipedrive.organization], ['pipedrive', 'deals', pipedrive.deal],
    ['salesforce', 'contacts', salesforce.contact], ['salesforce', 'companies', salesforce.account], ['salesforce', 'deals', salesforce.opportunity],
    ...(['hubspot', 'pipedrive', 'salesforce'] as const).flatMap((provider): [string, CrmStream, unknown][] => [[provider, 'owners', owners[provider]],
      [provider, 'stages', stages[provider]], [provider, 'notes', notes[provider]], [provider, 'tasks', tasks[provider]]]),
    ['hubspot', 'activities', activities.hubspotCall], ['hubspot', 'activities', activities.hubspotMeeting], ['pipedrive', 'activities', activities.pipedrive],
    ['salesforce', 'activities', activities.salesforceEvent], ['salesforce', 'activities', activities.salesforceCall],
    ['attio', 'contacts', attio.person], ['attio', 'companies', attio.company], ['attio', 'deals', attio.deal], ['attio', 'owners', attio.member], ['attio', 'stages', attio.stage],
    ['attio', 'notes', attio.note], ['attio', 'tasks', attio.task], ['attio', 'activities', attio.meeting], ['attio', 'activities', attio.call],
    ['hubspot', 'contacts', { id: '1', properties: {} }], ['pipedrive', 'tasks', { id: 1 }], ['salesforce', 'activities', { id: '00T000000000000072' }], ['attio', 'activities', { id: 'x' }],
    ['close', 'contacts', close.contact], ['close', 'companies', close.lead], ['close', 'deals', close.opportunity], ['close', 'owners', close.user], ['close', 'stages', close.status],
    ['close', 'notes', close.note], ['close', 'tasks', close.task], ['close', 'activities', close.call], ['close', 'activities', close.meeting], ['close', 'activities', close.email]];
  // The common fields of each kind, from the CRM that has them all or says why not.
  const all = (stream: CrmStream) => Object.keys({ ...crmRecord('pipedrive', stream, { id: 1 }), ...crmGaps('pipedrive', stream, { id: 1 }) }).filter(name => name !== 'id' && name !== 'raw').sort();
  for (const [provider, stream, raw] of records) {
    const record: Record<string, unknown> = crmRecord(provider, stream, raw), gaps: Record<string, string | undefined> = crmGaps(provider, stream, raw);
    const valued = Object.keys(record).filter(name => name !== 'id' && name !== 'raw' && record[name] !== null && !(Array.isArray(record[name]) && record[name].length === 0));
    expect([provider, stream, [...valued, ...Object.keys(gaps)].sort()]).toEqual([provider, stream, all(stream)]);
    // A field that is absent has no place or is not read by the shape, and one that is there with no value is empty.
    for (const [name, gap] of Object.entries(gaps)) expect([name, Object.hasOwn(record, name)]).toEqual([name, gap === 'empty']);
  }
});

test('the reasons refuse what the record does: a provider or a stream with no mapping, and a record with no id', () => {
  for (const provider of ['zohocrm', 'toString']) expect(() => crmGaps(provider, 'contacts', { id: '1' })).toThrow(new TypeError(`crm_unsupported: ${provider} contacts`));
  expect(() => crmGaps('hubspot', 'tickets' as 'deals', { id: '1' })).toThrow(new TypeError('crm_unsupported: hubspot tickets'));
  for (const raw of [null, {}, { id: '' }]) expect(() => crmGaps('pipedrive', 'deals', raw)).toThrow(new TypeError('crm_record_invalid'));
});

test('a customer\'s own fields are under the names the app gives them, wherever the CRM keeps them', () => {
  const key = 'd4de1c1518b4531717c676029a45911c340390a6';
  const values = { tier: [{ attribute_type: 'select', active_until: null, option: { title: 'Gold' } }], seats: [] };
  expect([
    crmRecord('hubspot', 'contacts', { id: '1', properties: { tier: 'gold' }, tier: 'not this one' }, { level: 'tier', seats: 'seats' }).custom,
    crmRecord('pipedrive', 'contacts', { id: 1, custom_fields: { [key]: { value: 500, currency: 'EUR' } } }, { level: `custom_fields.${key}`, seats: `custom_fields.${key}.value` }).custom,
    crmRecord('salesforce', 'contacts', { id: '1', Tier__c: 'Gold', Seats__c: null }, { level: 'Tier__c', seats: 'Seats__c' }).custom,
    crmRecord('attio', 'contacts', { id: '1', values }, { level: 'tier.0.option.title', seats: 'seats.0.value' }).custom,
    crmRecord('close', 'contacts', { id: '1', 'custom.cf_tier': 'Gold', 'custom.cf_seats': 0 }, { level: 'custom.cf_tier', seats: 'custom.cf_seats' }).custom,
  ]).toEqual([{ level: 'gold', seats: null }, { level: { value: 500, currency: 'EUR' }, seats: 500 }, { level: 'Gold', seats: null }, { level: 'Gold', seats: null }, { level: 'Gold', seats: 0 }]);
  // The common fields keep their own names, and a record read without a list has no `custom`.
  expect(crmRecord('salesforce', 'contacts', { id: '1', LastName: 'Lima', Alias__c: 'x' }, { lastName: 'Alias__c' })).toMatchObject({ lastName: 'Lima', custom: { lastName: 'x' } });
  expect(crmRecord('salesforce', 'contacts', { id: '1', Tier__c: 'Gold' })).not.toHaveProperty('custom');
});

test('no name or path of a customer reaches past the record', () => {
  const { custom } = crmRecord('salesforce', 'contacts', { id: '1', Tier__c: 'Gold' }, { ['__proto__']: 'Tier__c', made: 'constructor', length: 'Tier__c.length' });
  expect([Object.getPrototypeOf(custom), Object.entries(custom)]).toEqual([Object.prototype, [['__proto__', 'Gold'], ['made', null], ['length', null]]]);
});

// A CRM the app added itself, which keeps a record's fields under `data`.
const known = (value: unknown) => (typeof value === 'string' ? value : null);
const acme: CrmShape<'contacts' | 'owners'> = { at: raw => raw.data as Record<string, unknown>, streams: {
  contacts: { firstName: ({ first }) => known(first), lastName: ({ last }) => known(last), emails: ({ mail }) => (typeof mail === 'string' ? [mail] : []), phones: 'unmapped', jobTitle: 'unsupported',
    companyId: 'unsupported', addresses: 'unsupported', ownerId: 'unmapped', createdAt: (_, { made }) => known(made), updatedAt: 'unsupported' },
  owners: { name: ({ name }) => known(name), email: 'unsupported', active: 'unsupported', createdAt: 'unsupported', updatedAt: 'unsupported' } } };

test('a CRM of the app\'s own is read through the shape the app wrote for it, a customer\'s own fields and the reasons too', () => {
  const raw = { id: 7, made: '2026-01-02T03:04:05.000Z', data: { first: 'Ana', last: '', mail: 'ana@lumen.test', extra: { tier: 'gold' } } };
  const read = { id: '7', firstName: 'Ana', lastName: '', emails: ['ana@lumen.test'], createdAt: '2026-01-02T03:04:05.000Z', raw };
  expect(crmRecord(acme, 'contacts', raw)).toEqual(read);
  expect(crmRecord(acme, 'contacts', raw, { tier: 'extra.tier', seats: 'extra.seats' })).toEqual({ ...read, custom: { tier: 'gold', seats: null } });
  expect(crmRecord(acme, 'owners', { id: 'o1', data: { name: 'Sam Lee' } })).toMatchObject({ id: 'o1', name: 'Sam Lee' });

  const absent = { phones: 'unmapped', jobTitle: 'unsupported', companyId: 'unsupported', addresses: 'unsupported', ownerId: 'unmapped', updatedAt: 'unsupported' };
  expect(crmGaps(acme, 'contacts', { id: 7, data: { first: 'Ana' } }, ['first', 'last'])).toEqual({ ...absent, lastName: 'empty', emails: 'unread', createdAt: 'empty' });

  // From JavaScript, or for a stream known only as text: a kind of record the shape leaves out, and one with no id.
  expect(() => crmRecord(acme as CrmShape, 'deals', raw)).toThrow(new TypeError('crm_unsupported: deals'));
  expect(() => crmGaps(acme as CrmShape, 'deals', raw)).toThrow(new TypeError('crm_unsupported: deals'));
  expect(() => crmRecord(acme, 'contacts', { data: {} })).toThrow(new TypeError('crm_record_invalid'));
});

test('a field is switched off by the path crmFields and crmRecord have for it, whole, wherever the CRM keeps its fields', () => {
  const left = (source: { fieldAt?: (path: string) => readonly string[] }, item: object, path: string) => withoutFields(item, source.fieldAt?.(path) ?? [path]);
  expect(left(hubspotCrm(), { id: '1', archived: false, properties: { tier: 'gold', name: 'x' } }, 'tier')).toEqual({ id: '1', archived: false, properties: { name: 'x' } });
  // An owner has its fields beside its id, and a path from the top of a record works too.
  expect(left(hubspotCrm(), { id: '1', email: 'a@b.test' }, 'email')).toEqual({ id: '1' });
  expect(left(hubspotCrm(), { id: '1', properties: { tier: 'gold' } }, 'properties.tier')).toEqual({ id: '1', properties: {} });
  expect(left(attioCrm(), { id: 'r1', values: { tier: [{ option: { title: 'Gold' } }, { option: { title: 'Tin' } }], name: [] } }, 'tier.0.option.title')).toEqual({ id: 'r1', values: { name: [] } });
  expect(left(pipedriveCrm(), { id: 1, custom_fields: { k1: { value: 'Rua do Ouro 1', locality: 'Lisboa' }, k2: 'x' } }, 'custom_fields.k1.value')).toEqual({ id: 1, custom_fields: { k2: 'x' } });
  expect(left(pipedriveCrm(), { id: 1, phones: [{ value: '1' }], name: 'x' }, 'phones')).toEqual({ id: 1, name: 'x' });
  expect(left(salesforceCrm(), { id: '003', Tier__c: 'Gold' }, 'Tier__c')).toEqual({ id: '003' });
  expect(left(closeCrm(), { 'id': 'cont_1', 'custom.cf_a': 'gold' }, 'custom.cf_a')).toEqual({ id: 'cont_1' });
});

test('a record with every one of its fields switched off is still read', () => {
  for (const provider of ['attio', 'close', 'hubspot', 'pipedrive', 'salesforce'] as const) {
    for (const stream of ['contacts', 'companies', 'deals', 'owners', 'stages', 'notes', 'tasks', 'activities'] as const) expect(crmRecord(provider, stream, { id: '1' })).toMatchObject({ id: '1' });
  }
});

test('a kind of record the account made has its owner and times in common, and the fields that are asked for', () => {
  const car = { id: '7', createdAt: '2026-01-02T03:04:05.678Z', updatedAt: '2026-02-03T04:05:06.789Z', properties: { price: '12000', hubspot_owner_id: '77' } };
  expect(crmRecord('hubspot', 'custom:2-3465404', car, { price: 'price', color: 'color' })).toEqual({ id: '7', ownerId: '77', createdAt: car.createdAt, updatedAt: car.updatedAt, custom: { price: '12000', color: null }, raw: car });
  const invoice = { id: 'a001', Id: 'a001', Total__c: 5, OwnerId: '005', CreatedDate: '2026-01-02T03:04:05.000+0000', LastModifiedDate: '2026-02-03T04:05:06.000+0000' };
  for (const provider of ['salesforce', 'salesforcesandbox'] as const) expect(crmRecord(provider, 'custom:Invoice__c', invoice)).toEqual({ id: 'a001', ownerId: '005', createdAt: '2026-01-02T03:04:05.000Z', updatedAt: '2026-02-03T04:05:06.000Z', raw: invoice });
  // An object that hangs on another has no owner of its own.
  expect(crmGaps('salesforce', 'custom:Line__c', { ...invoice, OwnerId: undefined })).toEqual({ ownerId: 'empty' });
  expect(crmRecord({ streams: {}, custom: { ownerId: 'unsupported', createdAt: 'unsupported', updatedAt: ({ changed }) => String(changed) } }, 'custom:thing', { id: 1, changed: 'x' })).toEqual({ id: '1', updatedAt: 'x', raw: { id: 1, changed: 'x' } });
  for (const provider of ['pipedrive', 'attio', 'close']) expect(() => crmRecord(provider, 'custom:thing', { id: '1' })).toThrow(new TypeError(`crm_unsupported: ${provider} custom:thing`));
  expect(() => crmRecord('hubspot', 'toString' as 'deals', { id: '1' })).toThrow(new TypeError('crm_unsupported: hubspot toString'));
});
