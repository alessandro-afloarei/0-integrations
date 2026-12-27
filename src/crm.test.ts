import { expect, test } from 'vitest';
import { crmRecord } from './crm.js';

// Shaped as real accounts answered on 2026-12-27, with made-up values.
const hubspot = {
  contact: { id: '501', createdAt: '2026-01-02T03:04:05.678Z', updatedAt: '2026-02-03T04:05:06.789Z', archived: false,
    properties: { firstname: 'Ana', lastname: 'Lima', email: 'ana@lumen.test', hs_additional_emails: 'a.lima@lumen.test;ana@home.test', phone: '+351 21 000 0000',
      mobilephone: '+351 91 000 0000', jobtitle: 'Buyer', associatedcompanyid: '901', hubspot_owner_id: '77', my_tier: 'gold' } },
  company: { id: '901', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z',
    properties: { name: 'Lumen', domain: 'lumen.test', numberofemployees: '250', hubspot_owner_id: '77' } },
  deal: { id: '301', createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-09T00:00:00.000Z',
    properties: { dealname: 'Lumen renewal', amount: '1500.50', deal_currency_code: 'EUR', dealstage: 'contractsent', pipeline: 'default', closedate: '2026-04-30T22:00:00.000Z',
      hs_is_closed: 'false', hs_is_closed_won: 'false', hs_primary_associated_company: '901', hubspot_owner_id: '77' } },
};
const pipedrive = {
  person: { id: 12, name: 'Ana Lima', first_name: 'Ana', last_name: 'Lima', add_time: '2026-01-02T03:04:05Z', update_time: '2026-02-03T04:05:06Z', visible_to: 3, custom_fields: null,
    owner_id: 77, label_ids: [], org_id: 9, is_deleted: false, picture_id: null, phones: [{ value: '+351 21 000 0000', primary: true, label: 'work' }],
    emails: [{ value: 'ana@home.test', primary: false, label: 'home' }, { value: 'ana@lumen.test', primary: true, label: 'work' }] },
  organization: { id: 9, name: 'Lumen', add_time: '2026-01-01T00:00:00Z', update_time: '2026-01-05T00:00:00Z', visible_to: 3, custom_fields: null, owner_id: 77, label_ids: [],
    website: 'https://lumen.test', linkedin: null, industry: null, annual_revenue: null, employee_count: 250, is_deleted: false, address: null },
  deal: { id: 3, title: 'Lumen renewal', creator_user_id: 77, value: 1500.5, person_id: 12, org_id: 9, stage_id: 4, currency: 'EUR', add_time: '2026-03-01T00:00:00Z',
    update_time: '2026-03-09T00:00:00Z', status: 'open', probability: null, lost_reason: null, visible_to: 3, close_time: null, pipeline_id: 1, won_time: null, lost_time: null,
    expected_close_date: '2026-04-30', custom_fields: null, owner_id: 77, label_ids: [], is_deleted: false, is_archived: false },
};

test('a HubSpot record and a Pipedrive record of the same thing have the same shape, with the provider record beside it', () => {
  expect(crmRecord('hubspot', 'contacts', hubspot.contact)).toEqual({ id: '501', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test', 'a.lima@lumen.test', 'ana@home.test'],
    phones: ['+351 21 000 0000', '+351 91 000 0000'], jobTitle: 'Buyer', companyId: '901', ownerId: '77', createdAt: '2026-01-02T03:04:05.678Z', updatedAt: '2026-02-03T04:05:06.789Z',
    raw: hubspot.contact });
  expect(crmRecord('pipedrive', 'contacts', pipedrive.person)).toEqual({ id: '12', firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test', 'ana@home.test'],
    phones: ['+351 21 000 0000'], companyId: '9', ownerId: '77', createdAt: '2026-01-02T03:04:05.000Z', updatedAt: '2026-02-03T04:05:06.000Z', raw: pipedrive.person });

  expect(crmRecord('hubspot', 'companies', hubspot.company)).toEqual({ id: '901', name: 'Lumen', website: 'lumen.test', employees: 250, ownerId: '77',
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z', raw: hubspot.company });
  expect(crmRecord('pipedrive', 'companies', pipedrive.organization)).toEqual({ id: '9', name: 'Lumen', website: 'https://lumen.test', employees: 250, ownerId: '77',
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z', raw: pipedrive.organization });

  const deal = { name: 'Lumen renewal', amount: 1500.5, currency: 'EUR', status: 'open', closeDate: '2026-04-30', ownerId: '77',
    createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-09T00:00:00.000Z' };
  expect(crmRecord('hubspot', 'deals', hubspot.deal)).toEqual({ ...deal, id: '301', stageId: 'contractsent', pipelineId: 'default', companyId: '901', raw: hubspot.deal });
  expect(crmRecord('pipedrive', 'deals', pipedrive.deal)).toEqual({ ...deal, id: '3', stageId: '4', pipelineId: '1', companyId: '9', contactId: '12', raw: pipedrive.deal });
});

test('a field the provider has no place for is absent, and one it left empty is null or an empty list', () => {
  const person = crmRecord('pipedrive', 'contacts', { id: 1, name: 'x', first_name: null, last_name: null, emails: [], phones: [], org_id: null, owner_id: 7 });
  expect(person).not.toHaveProperty('jobTitle');
  expect(person).toMatchObject({ firstName: null, lastName: null, emails: [], phones: [], companyId: null, createdAt: null });
  expect(crmRecord('hubspot', 'deals', { id: '1', properties: {}, updatedAt: '2026-01-01T00:00:00.000Z' })).not.toHaveProperty('contactId');
  // `hubspotCrm` leaves an empty property out of the record, so here a missing one is empty.
  expect(crmRecord('hubspot', 'contacts', { id: '1', properties: {}, updatedAt: '2026-01-01T00:00:00.000Z' })).toEqual({ id: '1', firstName: null, lastName: null, emails: [],
    phones: [], jobTitle: null, companyId: null, ownerId: null, createdAt: null, updatedAt: '2026-01-01T00:00:00.000Z', raw: { id: '1', properties: {}, updatedAt: '2026-01-01T00:00:00.000Z' } });
  expect(crmRecord('hubspot', 'companies', { id: '1', properties: { website: 'https://x.test', domain: 'x.test' } })).toMatchObject({ website: 'https://x.test', updatedAt: null });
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

test('refuses a provider or a stream it has no mapping for, and a record with no id', () => {
  expect(() => crmRecord('salesforce', 'contacts', { id: '1' })).toThrow(new TypeError('crm_unsupported: salesforce contacts'));
  expect(() => crmRecord('toString', 'contacts', { id: '1' })).toThrow(new TypeError('crm_unsupported: toString contacts'));
  expect(() => crmRecord('hubspot', 'tickets' as 'deals', { id: '1' })).toThrow(new TypeError('crm_unsupported: hubspot tickets'));
  // A deleted record's payload is null.
  for (const raw of [null, 'x', [], {}, { id: '' }, { id: {} }]) expect(() => crmRecord('pipedrive', 'deals', raw)).toThrow(new TypeError('crm_record_invalid'));
});
