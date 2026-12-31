import { describe, expect, test, vi } from 'vitest';
import { signInWith } from './catalogue.js';
import { attio } from './catalogue/attio.js';
import { close } from './catalogue/close.js';
import { hubspot } from './catalogue/hubspot.js';
import { pipedrive } from './catalogue/pipedrive.js';
import { salesforce } from './catalogue/salesforce.js';
import { client } from './client.js';
import { crmCreate, crmForm, type CrmFielded } from './crm.js';
import { fakeFetch, type Route } from './testing.js';

const token = 't';
const open = {
  hubspot: (fetch: typeof globalThis.fetch) => client(hubspot, { token, fetch }),
  pipedrive: (fetch: typeof globalThis.fetch) => client(signInWith(pipedrive, 'key'), { token, fetch, values: { companyDomain: 'kit' } }),
  salesforce: (fetch: typeof globalThis.fetch) => client(salesforce, { token, fetch, values: { instanceUrl: 'https://kit.my.salesforce.com' } }),
  attio: (fetch: typeof globalThis.fetch) => client(signInWith(attio, 'key'), { token, fetch }),
  close: (fetch: typeof globalThis.fetch) => client(signInWith(close, 'key'), { token, fetch }),
};
type Name = keyof typeof open;
const answer = (url: RegExp, body: unknown, status = 200): Route => ({ method: 'GET', url, respond: () => Response.json(body, { status }) });

// How each provider lists a field, as its reference shows it.
const property = (name: string, more: object = {}) => ({ name, label: `HubSpot ${name}`, type: 'string', options: [], hubspotDefined: true, calculated: false, modificationMetadata: { readOnlyValue: false }, ...more });
const describe_ = (name: string, more: object = {}) => ({ name, label: `Salesforce ${name}`, type: 'string', custom: name.endsWith('__c'), picklistValues: [], nillable: true, createable: true, defaultedOnCreate: false, ...more });
const field = (code: string, more: object = {}) => ({ field_name: `Pipedrive ${code}`, field_code: code, field_type: 'varchar', is_custom_field: false, options: null, required_fields: { enabled: false }, ...more });
const attribute = (slug: string, type: string, more: object = {}) => ({ title: `Attio ${slug}`, api_slug: slug, type, is_system_attribute: true, is_archived: false, is_required: false, is_writable: true, ...more });

const CONTACTS: Readonly<Record<Name, Route[]>> = {
  hubspot: [answer(/2027-03-beta\/schemas\/0-1$/u, { effectiveRequiredProperties: ['lastname', 'tier', 'hs_lead_status'] }), answer(/properties/u, { results: [property('firstname'), property('lastname'), property('email'), property('phone'), property('jobtitle'),
    property('hs_lead_status'), property('hs_score', { calculated: true }), property('hs_object_id', { modificationMetadata: { readOnlyValue: true } }), property('fax'),
    property('tier', { hubspotDefined: false, type: 'enumeration', options: [{ value: 'gold', label: 'Gold' }] })] })],
  salesforce: [answer(/Contact\/describe$/u, { fields: [describe_('FirstName'), describe_('LastName', { nillable: false }), describe_('Email', { nillable: false }), describe_('Name', { nillable: false, createable: false }), describe_('AccountId'),
    describe_('OwnerId', { nillable: false, defaultedOnCreate: true }), describe_('Fax'), describe_('Tier__c', { nillable: false, type: 'picklist', picklistValues: [{ value: 'Gold', label: 'Gold', active: true }] })] })],
  pipedrive: [answer(/personFields/u, { data: [field('name'), field('phone', { required_fields: { enabled: true } }), field('email'), field('org_id'), field('label_ids', { required_fields: { enabled: true } }),
    field('t1', { is_custom_field: true, field_type: 'enum', options: [{ id: 7, label: 'Gold' }], required_fields: { enabled: true } })] })],
  attio: [answer(/people\/attributes\/tier\/options$/u, { data: [{ id: { option_id: 'o1' }, title: 'Gold', is_archived: false }, { id: { option_id: 'o2' }, title: 'Tin', is_archived: true }] }), answer(/people\/attributes/u, { data: [attribute('name', 'personal-name'),
    attribute('email_addresses', 'email-address', { is_required: true }), attribute('phone_numbers', 'phone-number'), attribute('company', 'record-reference', { is_system_attribute: false }), attribute('strength', 'select', { is_writable: false }),
    attribute('mentor', 'record-reference', { is_system_attribute: false }), attribute('parent', 'record-reference', { is_required: true }), attribute('tier', 'select', { is_system_attribute: false, is_required: true })] })],
  close: [answer(/custom_field_schema\/contact/u, { fields: [{ id: 'cf_1', name: 'Tier', type: 'choices', choices: ['Gold'] }] })],
};
const form = async (provider: Name, stream: CrmFielded, routes: Route[]) => { const fake = fakeFetch(routes); return { fields: await crmForm(provider, stream, open[provider](fake.fetch)), asked: fake.calls.map(({ url }) => decodeURIComponent(new URL(url).pathname + new URL(url).search)) }; };

test('HubSpot: the account\'s words and options, what an admin made required, and none of the properties nobody has to fill in', async () => {
  const { fields, asked } = await form('hubspot', 'contacts', CONTACTS.hubspot);
  expect(asked.sort()).toEqual(['/crm-object-schemas/2027-03-beta/schemas/0-1', '/crm/properties/2026-09/contacts']);
  expect(fields).toEqual([{ name: 'firstName', label: 'HubSpot firstname', custom: false, required: false, type: 'string' }, { name: 'lastName', label: 'HubSpot lastname', custom: false, required: true, type: 'string' },
    { name: 'emails', label: 'HubSpot email', custom: false, required: false, type: 'string' }, { name: 'phones', label: 'Phones', custom: false, required: false, parts: [{ label: 'HubSpot phone', required: false }] }, { name: 'jobTitle', label: 'HubSpot jobtitle', custom: false, required: false, type: 'string' },
    { name: 'companyId', label: 'Company', custom: false },
    { name: 'hs_lead_status', label: 'HubSpot hs_lead_status', custom: true, required: true, type: 'string' },
    { name: 'tier', label: 'HubSpot tier', custom: true, required: true, type: 'enumeration', options: [{ value: 'gold', label: 'Gold' }] }]);
});

test('HubSpot: where it does not say what is required, the form does not either, and any other failure is one', async () => {
  const [, properties] = CONTACTS.hubspot;
  if (!properties) throw new Error('no properties');
  for (const schema of [answer(/schemas/u, {}, 403), answer(/schemas/u, {}, 404), answer(/schemas/u, { effectiveRequiredProperties: null }), answer(/schemas/u, {})]) {
    const { fields } = await form('hubspot', 'contacts', [schema, properties]);
    expect([fields.length, fields.filter(each => 'required' in each)]).toEqual([7, []]);
  }
  // Only what any account needs, and nothing of the rest.
  const some = await form('hubspot', 'contacts', [answer(/schemas/u, { requiredProperties: ['email'] }), properties]);
  expect(some.fields.filter(each => 'required' in each)).toMatchObject([{ name: 'emails', required: true }]);
  await expect(form('hubspot', 'contacts', [answer(/schemas/u, {}, 401), properties])).rejects.toMatchObject({ code: 'rejected' });
  // A currency is a property only of an account with several, and a deal needs a name and a stage in any.
  const { fields } = await form('hubspot', 'deals', [answer(/schemas/u, {}, 403), answer(/properties/u, { results: [property('dealname'), property('dealstage')] })]);
  expect([fields.map(({ name }) => name).includes('currency'), fields.filter(({ required }) => required).map(({ name }) => name)]).toEqual([false, ['name', 'stageId']]);
});

test('which phone or which part of an address the account asks for is said, with the first phone that a second one takes', async () => {
  const { fields } = await form('hubspot', 'contacts', [answer(/schemas/u, { effectiveRequiredProperties: ['mobilephone', 'city'] }), answer(/properties/u, { results: ['phone', 'mobilephone', 'address', 'city', 'zip'].map(name => property(name)) })]);
  expect(fields.slice(0, 1)).toEqual([{ name: 'phones', label: 'Phones', custom: false, required: true, parts: [{ label: 'HubSpot phone', required: true }, { label: 'HubSpot mobilephone', required: true }] }]);
  expect(fields.find(({ name }) => name === 'addresses')).toEqual({ name: 'addresses', label: 'Addresses', custom: false, required: true, parts: [{ name: 'street', label: 'HubSpot address', required: false },
    { name: 'city', label: 'HubSpot city', required: true }, { name: 'postalCode', label: 'HubSpot zip', required: false }] });
});

test('the second line of a company\'s street is a part of its address where the account requires it, and is written from there', async () => {
  const company = async (required: string[]) => (await form('hubspot', 'companies', [answer(/schemas/u, { effectiveRequiredProperties: required }), answer(/properties/u, { results: ['name', 'address', 'address2', 'city'].map(name => property(name)) })])).fields;
  const street = { name: 'street', label: 'HubSpot address' }, city = { name: 'city', label: 'HubSpot city', required: false };
  expect((await company([])).map(({ name, parts }) => [name, parts])).toEqual([['name', undefined], ['addresses', [{ ...street, required: false }, city]]]);
  expect((await company(['address2'])).map(({ name, parts }) => [name, parts])).toEqual([['name', undefined], ['addresses', [{ ...street, required: true }, city, { name: 'street', label: 'HubSpot address2', required: true }]]]);
  const fake = fakeFetch([{ method: 'POST', url: /./u, respond: () => Response.json({ id: '7' }) }]);
  await crmCreate('hubspot', 'companies', open.hubspot(fake.fetch), { name: 'Lumen', addresses: [{ street: 'Rua do Ouro 1\n2.º andar', city: 'Lisboa' }] });
  expect(JSON.parse(fake.calls[0]?.body ?? '')).toMatchObject({ properties: { address: 'Rua do Ouro 1', address2: '2.º andar' } });
});

test('Salesforce: a field the person may not see is not on the form, and one that Salesforce fills in is not required', async () => {
  const { fields } = await form('salesforce', 'contacts', CONTACTS.salesforce);
  expect(fields.map(({ name, custom, required }) => [name, custom, required])).toEqual([['firstName', false, false], ['lastName', false, true], ['emails', false, true], ['companyId', false, false], ['ownerId', false, false], ['Tier__c', true, true]]);
  // One that the person may see and not write leaves the others.
  const partly = await form('salesforce', 'contacts', [answer(/describe$/u, { fields: [describe_('LastName'), describe_('Phone'), describe_('MobilePhone', { createable: false }), describe_('Title', { createable: false }), describe_('MailingCity'), describe_('MailingStreet', { createable: false })] })]);
  expect(partly.fields.map(({ name, parts }) => [name, parts?.map(({ label }) => label)])).toEqual([['lastName', undefined], ['phones', ['Salesforce Phone']], ['addresses', ['Salesforce MailingCity']]]);
  // The first phone and the first address go to fields this person does not see. What the org requires of the second address is on the form by itself.
  const hidden = await form('salesforce', 'contacts', [answer(/describe$/u, { fields: [describe_('LastName'), describe_('MobilePhone'), describe_('OtherStreet'), describe_('OtherCity', { nillable: false })] })]);
  expect(hidden.fields.map(({ name, custom, required }) => [name, custom, required])).toEqual([['lastName', false, true], ['OtherCity', true, true]]);
  expect(fields.at(-1)).toMatchObject({ label: 'Salesforce Tier__c', options: [{ value: 'Gold', label: 'Gold' }] });
});

test('Pipedrive: a job title and an address only with contact sync, and a field that a later stage needs is not required of a new deal', async () => {
  const { fields, asked } = await form('pipedrive', 'contacts', CONTACTS.pipedrive);
  expect(asked).toEqual(['/api/v2/personFields?include_fields=required_fields&limit=500']);
  expect(fields.map(({ name, required }) => [name, required])).toEqual([['firstName', true], ['lastName', undefined], ['emails', false], ['phones', true], ['companyId', false], ['ownerId', undefined], ['custom_fields.t1', true]]);
  const synced = await form('pipedrive', 'contacts', [answer(/personFields/u, { data: [field('job_title'), field('postal_address')] })]);
  expect(synced.fields.map(({ name }) => name)).toEqual(expect.arrayContaining(['jobTitle', 'addresses']));
  const late = (required: object | null | undefined) => field('t1', { is_custom_field: true, required_fields: required });
  for (const [required, asks] of [[{ enabled: true, stage_ids: [], statuses: {} }, true], [{ enabled: true, stage_ids: [4] }, false], [{ enabled: true, stage_ids: [], statuses: { 1: ['won'] } }, false], [null, undefined], [undefined, undefined]] as const) {
    expect((await form('pipedrive', 'deals', [answer(/dealFields/u, { data: [late(required)] })])).fields.at(-1)).toEqual({ name: 'custom_fields.t1', label: 'Pipedrive t1', custom: true, type: 'varchar', ...asks !== undefined && { required: asks } });
  }
});

test('Attio: the options of what is on the form, a stage by its id, and no link of the workspace\'s own', async () => {
  const { fields, asked } = await form('attio', 'contacts', CONTACTS.attio);
  expect(asked).toEqual(['/v2/objects/people/attributes?limit=1000&offset=0', '/v2/objects/people/attributes/tier/options']);
  // One attribute has both parts of the name, so neither has its word.
  expect(fields.slice(0, 2)).toEqual([{ name: 'firstName', label: 'First name', custom: false, required: false }, { name: 'lastName', label: 'Last name', custom: false, required: false }]);
  expect(fields.map(({ name, required }) => [name, required])).toEqual([['firstName', false], ['lastName', false], ['emails', true], ['phones', false], ['companyId', false], ['tier.0.option.title', true]]);
  expect(fields.at(-1)?.options).toEqual([{ value: 'Gold', label: 'Gold' }]);
  const deals = await form('attio', 'deals', [answer(/stage\/statuses$/u, { data: [{ id: { status_id: 's1' }, title: 'Lead', is_archived: false }] }), answer(/deals\/attributes/u, { data: [attribute('stage', 'status')] })]);
  expect(deals.fields.find(({ name }) => name === 'stageId')).toEqual({ name: 'stageId', label: 'Attio stage', custom: false, required: true, type: 'status', options: [{ value: 's1', label: 'Lead' }] });
  expect(deals.fields.filter(({ required }) => required).map(({ name }) => name)).toEqual(['name', 'stageId', 'ownerId']);
});

describe.each(Object.keys(open) as Name[])('a form of %s', provider => {
  test('filled in by its names makes the record, with every field it has', async () => {
    const { fields } = await form(provider, 'contacts', CONTACTS[provider]);
    const typed: Record<string, unknown> = { emails: ['a@b.test'], phones: ['+351210000000'], addresses: [{ city: 'Lisboa' }] };
    const filled = (custom: boolean) => Object.fromEntries(fields.filter(each => each.custom === custom).map(({ name, options }) => [name, typed[name] ?? options?.[0]?.value ?? '7']));
    const fake = fakeFetch([{ method: 'POST', url: /./u, respond: () => Response.json({ id: '7', data: { id: provider === 'attio' ? { record_id: '7' } : 7 } }) }]);
    await expect(crmCreate(provider, 'contacts', open[provider](fake.fetch), { ...filled(false), custom: filled(true) })).resolves.toEqual({ id: '7' });
  });
});

test('a provider or a kind of record that is not written has no form, and nothing is asked', async () => {
  const api = { json: vi.fn() };
  await expect(crmForm('zohocrm' as never, 'contacts', api)).rejects.toThrow(new TypeError('crm_unsupported: zohocrm contacts'));
  await expect(crmForm('hubspot', 'notes' as never, api)).rejects.toThrow(new TypeError('crm_unsupported: hubspot notes'));
  expect(api.json).not.toHaveBeenCalled();
});
