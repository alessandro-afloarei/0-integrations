import { expect, test, vi } from 'vitest';
import { signInWith } from './catalogue.js';
import { attio } from './catalogue/attio.js';
import { close } from './catalogue/close.js';
import { hubspot } from './catalogue/hubspot.js';
import { pipedrive } from './catalogue/pipedrive.js';
import { salesforce } from './catalogue/salesforce.js';
import { client } from './client.js';
import { crmFields, crmObjects, crmRecord, type CrmFielded } from './crm.js';
import { fakeFetch } from './testing.js';

const token = 't';
const open = {
  hubspot: (fetch: typeof globalThis.fetch) => client(hubspot, { token, fetch }),
  pipedrive: (fetch: typeof globalThis.fetch) => client(signInWith(pipedrive, 'key'), { token, fetch, values: { companyDomain: 'kit' } }),
  salesforce: (fetch: typeof globalThis.fetch) => client(salesforce, { token, fetch, values: { instanceUrl: 'https://kit.my.salesforce.com' } }),
  attio: (fetch: typeof globalThis.fetch) => client(signInWith(attio, 'key'), { token, fetch }),
  close: (fetch: typeof globalThis.fetch) => client(signInWith(close, 'key'), { token, fetch }),
};
// Asks for the fields of an account that answers the given bodies in turn, and says what it was asked.
const listed = async (provider: keyof typeof open, stream: CrmFielded, ...answers: unknown[]) => {
  const fake = fakeFetch([{ url: /./u, respond: () => Response.json(answers[fake.calls.length - 1]) }]);
  const fields = await crmFields(provider, stream, open[provider](fake.fetch));
  return { fields, asked: fake.calls.map(({ url }) => decodeURIComponent(new URL(url).pathname + new URL(url).search)) };
};
const pipedriveField = (code: string, type: string, custom = true, options: unknown = null) => ({ field_name: `Name of ${code}`, field_code: code, field_type: type, is_custom_field: custom,
  is_optional_response_field: false, options, subfields: null });

test('the fields of an account are listed with where a record has each, and what the account calls it', async () => {
  const property = (name: string, extra: object) => ({ name, label: `Label ${name}`, type: 'string', fieldType: 'text', groupName: 'g', description: '', options: [], ...extra });
  expect(await listed('hubspot', 'deals', { results: [property('my_tier', { label: 'Tier', type: 'enumeration', options: [{ value: 'gold', label: 'Gold', hidden: false }] }),
    property('amount', { type: 'number', hubspotDefined: true, hidden: false }), property('hs_secret', { hubspotDefined: true, hidden: true }), property('hs_v2_time_in_current_stage', { hubspotDefined: true })] }))
    .toEqual({ asked: ['/crm/properties/2026-09/deals'], fields: [{ path: 'my_tier', label: 'Tier', type: 'enumeration', custom: true, options: [{ value: 'gold', label: 'Gold' }] },
      { path: 'amount', label: 'Label amount', type: 'number', custom: false }] });

  expect(await listed('salesforce', 'companies', { fields: [{ name: 'Name', label: 'Account Name', type: 'string', custom: false, picklistValues: [] },
    { name: 'Tier__c', label: 'Tier', type: 'picklist', custom: true, picklistValues: [{ value: 'Gold', label: null, active: true }, { value: 'Tin', label: 'Tin', active: false }] }] }))
    .toEqual({ asked: ['/services/data/v67.0/sobjects/Account/describe'], fields: [{ path: 'Name', label: 'Account Name', type: 'string', custom: false },
      { path: 'Tier__c', label: 'Tier', type: 'picklist', custom: true, options: [{ value: 'Gold', label: 'Gold' }] }] });

  expect(await listed('close', 'companies', { fields: [{ id: 'cf_a', name: 'Tier', type: 'choices', choices: ['Gold', 'Tin'] }, { id: 'cf_b', name: 'Owner', type: 'user' }] }))
    .toEqual({ asked: ['/api/v1/custom_field_schema/lead/'], fields: [{ path: 'custom.cf_a', label: 'Tier', type: 'choices', custom: true, options: [{ value: 'Gold', label: 'Gold' }, { value: 'Tin', label: 'Tin' }] },
      { path: 'custom.cf_b', label: 'Owner', type: 'user', custom: true }] });
});

test('Pipedrive lists the fields the account added, over every page, and the main part of a value that has parts', async () => {
  const { fields, asked } = await listed('pipedrive', 'contacts',
    { data: [pipedriveField('phone', 'phone', false), pipedriveField('a1', 'enum', true, [{ id: 7, label: 'Gold' }]), pipedriveField('a2', 'monetary')], additional_data: { next_cursor: 'c2' } },
    { data: [pipedriveField('a3', 'varchar'), pipedriveField('a4', 'timerange')], additional_data: { next_cursor: null } });
  expect(asked).toEqual(['/api/v2/personFields?limit=500', '/api/v2/personFields?limit=500&cursor=c2']);
  expect(fields).toEqual([{ path: 'custom_fields.a1', label: 'Name of a1', type: 'enum', custom: true, options: [{ value: 7, label: 'Gold' }] },
    { path: 'custom_fields.a2.value', label: 'Name of a2', type: 'monetary', custom: true }, { path: 'custom_fields.a3', label: 'Name of a3', type: 'varchar', custom: true },
    { path: 'custom_fields.a4.value', label: 'Name of a4', type: 'timerange', custom: true }]);
  expect((await listed('pipedrive', 'companies', { data: [] })).asked).toEqual(['/api/v2/organizationFields?limit=500']);
  const page = { data: [], additional_data: { next_cursor: 'c2' } };
  await expect(listed('pipedrive', 'deals', page, page, page)).rejects.toMatchObject({ detail: 'cursor_repeated' });
});

test('Attio lists every attribute, over every page, with the part of its first value that says it', async () => {
  const attribute = (slug: string, type: string, extra: object = {}) => ({ title: `Title ${slug}`, api_slug: slug, type, is_system_attribute: false, is_archived: false, ...extra });
  const full = Array.from({ length: 1000 }, (_, at) => attribute(`f${String(at)}`, 'text', { is_archived: at > 0 }));
  const { fields, asked } = await listed('attio', 'contacts', { data: full }, { data: [attribute('my_tier', 'select'), attribute('name', 'personal-name', { is_system_attribute: true }), attribute('home', 'location')] });
  expect(asked).toEqual(['/v2/objects/people/attributes?limit=1000&offset=0', '/v2/objects/people/attributes?limit=1000&offset=1000']);
  expect(fields).toEqual([{ path: 'f0.0.value', label: 'Title f0', type: 'text', custom: true }, { path: 'my_tier.0.option.title', label: 'Title my_tier', type: 'select', custom: true },
    { path: 'name.0.full_name', label: 'Title name', type: 'personal-name', custom: false }, { path: 'home.0', label: 'Title home', type: 'location', custom: true }]);
  // Each value is as Attio's reference shows it for its type, read 2026-12-31.
  const values: Record<string, object> = { 'number': { value: 14 }, 'currency': { currency_value: 499, currency_code: 'USD' }, 'status': { status: { title: 'In Progress' } }, 'domain': { domain: 'app.attio.com' },
    'record-reference': { target_object: 'people', target_record_id: 'r1' }, 'actor-reference': { referenced_actor_type: 'workspace-member', referenced_actor_id: 'm1' },
    'email-address': { email_address: 'ana@lumen.test' }, 'phone-number': { phone_number: '+351210000000' }, 'interaction': { interacted_at: '2023-11-25T15:21:06Z' }, 'checkbox': { value: false } };
  const { fields: typed } = await listed('attio', 'deals', { data: Object.keys(values).map(type => attribute(type.replace('-', '_'), type)) });
  const { custom } = crmRecord('attio', 'deals', { id: '1', values: Object.fromEntries(Object.entries(values).map(([type, value]) => [type.replace('-', '_'), [value]])) },
    Object.fromEntries(typed.map(({ type, path }) => [type, path])));
  expect(custom).toEqual({ 'number': 14, 'currency': 499, 'status': 'In Progress', 'domain': 'app.attio.com', 'record-reference': 'r1', 'actor-reference': 'm1', 'email-address': 'ana@lumen.test',
    'phone-number': '+351210000000', 'interaction': '2023-11-25T15:21:06Z', 'checkbox': false });
});

test('a provider or a kind of record with no list of fields is refused, asking nothing', async () => {
  const api = { json: vi.fn() };
  for (const provider of ['zohocrm', 'toString']) await expect(crmFields(provider, 'contacts', api)).rejects.toThrow(`crm_unsupported: ${provider} contacts`);
  await expect(crmFields('hubspot', 'owners' as 'deals', api)).rejects.toThrow('crm_unsupported: hubspot owners');
  expect(api.json).not.toHaveBeenCalled();
});

test('the kinds of record an account made are listed with what it calls them, and the fields of one as of any other', async () => {
  const asked = (fake: ReturnType<typeof fakeFetch>) => fake.calls.map(({ url }) => new URL(url).pathname + new URL(url).search);
  const cars = fakeFetch([{ url: /schemas/u, respond: () => Response.json({ results: [{ objectTypeId: '2-3465404', name: 'car', labels: { singular: 'Car', plural: 'Cars' } },
    { objectTypeId: '2-8', name: 'boat', labels: { singular: 'Boat' } }, { objectTypeId: '2-9', name: 'plane', labels: {} }, { objectTypeId: '0-1', name: 'contact', labels: {} }] }) },
  { url: /properties/u, respond: () => Response.json({ results: [{ name: 'price', label: 'Price', type: 'number', options: [] }] }) }]);
  expect(await crmObjects('hubspot', open.hubspot(cars.fetch))).toEqual([{ stream: 'custom:2-3465404', label: 'Cars' }, { stream: 'custom:2-8', label: 'Boat' }, { stream: 'custom:2-9', label: 'plane' }]);
  expect(await crmFields('hubspot', 'custom:2-3465404', open.hubspot(cars.fetch))).toEqual([{ path: 'price', label: 'Price', type: 'number', custom: true }]);
  expect(asked(cars)).toEqual(['/crm-object-schemas/2026-09/schemas?includePropertyDefinitions=false&includeAssociationDefinitions=false&includeAuditMetadata=false', '/crm/properties/2026-09/2-3465404']);

  const object = (name: string, more: object = {}) => ({ name, label: name, labelPlural: `${name} all`, custom: true, customSetting: false, queryable: true, ...more });
  const org = fakeFetch([{ url: /describe$/u, respond: () => Response.json({ fields: [{ name: 'Total__c', label: 'Total', type: 'currency', custom: true, picklistValues: [] }] }) },
    { url: /sobjects$/u, respond: () => Response.json({ sobjects: [object('Account', { custom: false }), object('Invoice__c'), object('pkg__Setting__c', { customSetting: true }), object('Hidden__c', { queryable: false }), object('Kind__mdt')] }) }]);
  for (const provider of ['salesforce', 'salesforcesandbox'] as const) expect(await crmObjects(provider, open.salesforce(org.fetch))).toEqual([{ stream: 'custom:Invoice__c', label: 'Invoice__c all' }]);
  expect(await crmFields('salesforce', 'custom:Invoice__c', open.salesforce(org.fetch))).toEqual([{ path: 'Total__c', label: 'Total', type: 'currency', custom: true }]);
  expect(asked(org).at(-1)).toBe('/services/data/v67.0/sobjects/Invoice__c/describe');
});

test('a name that is no kind of record an account made is refused before anything is asked, and so is a provider without them', async () => {
  const api = { json: vi.fn() };
  for (const [provider, name] of [['hubspot', '2-1/../../0-1'], ['hubspot', 'cars'], ['hubspot', '0-1'], ['salesforce', 'Contact'], ['salesforce', '../x__c'], ['pipedrive', '2-1'], ['toString', '2-1']] as [string, string][]) {
    await expect(crmFields(provider, `custom:${name}`, api)).rejects.toThrow(`crm_unsupported: ${provider} custom:${name}`);
  }
  for (const provider of ['pipedrive', 'toString']) await expect(crmObjects(provider, api)).rejects.toThrow(`crm_unsupported: ${provider} objects`);
  expect(api.json).not.toHaveBeenCalled();
});
