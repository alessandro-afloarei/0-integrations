import { describe, expect, test } from 'vitest';
import { attio } from './catalogue/attio.js';
import { close } from './catalogue/close.js';
import { hubspot } from './catalogue/hubspot.js';
import { pipedrive } from './catalogue/pipedrive.js';
import { salesforce } from './catalogue/salesforce.js';
import { signInWith, type Entry } from './catalogue.js';
import { client } from './client.js';
import { crmCreate, crmRecord, crmUpdate, type CrmProvider, type CrmValues } from './crm.js';
import { ProviderHttpError } from './errors.js';

type Json = Record<string, unknown>;
type Sent = { method: string; path: string; body: Json };
const ENTRIES: Readonly<Record<CrmProvider, Entry>> = { hubspot: signInWith(hubspot, 'key'), salesforce, salesforcesandbox: salesforce, pipedrive: signInWith(pipedrive, 'key'), attio: signInWith(attio, 'key'), close: signInWith(close, 'key') };
const VALUES: Partial<Record<CrmProvider, Record<string, string>>> = { salesforce: { instanceUrl: 'https://kit.my.salesforce.com' }, pipedrive: { companyDomain: 'kit' } };
const MADE: Readonly<Record<CrmProvider, Json>> = { hubspot: { id: '7' }, salesforce: { id: '7', success: true, errors: [] }, salesforcesandbox: { id: '7' }, pipedrive: { success: true, data: { id: 7 } }, attio: { data: { id: { record_id: '7' } } }, close: { id: '7' } };

// The client of a connection, which keeps what it sent.
function account(provider: CrmProvider, answer = () => Response.json(MADE[provider])) {
  const sent: Sent[] = [];
  const api = client(ENTRIES[provider], { token: 'k', values: VALUES[provider] ?? {}, fetch: async input => {
    const request = input as Request;
    sent.push({ method: request.method, path: new URL(request.url).pathname, body: await request.json() as Json });
    return answer();
  } });
  return { api, sent, last: () => sent.at(-1) ?? { method: '', path: '', body: {} } };
}
const PROVIDERS = ['hubspot', 'salesforce', 'pipedrive', 'attio', 'close'] as const;
type Name = typeof PROVIDERS[number];

// The record a CRM has after a create, as its reference shows it.
const list = (value: unknown) => (Array.isArray(value) ? value : [value]) as unknown[];
const SAYS: Readonly<Record<string, (value: unknown) => unknown>> = { email_addresses: email => ({ email_address: email }), phone_numbers: phone => ({ phone_number: phone }), domains: domain => ({ domain }),
  value: amount => ({ currency_value: amount }), stage: stage => ({ status: { id: { status_id: (stage as { status: string }).status } } }) };
const STORED: Readonly<Record<Name, (body: Json) => Json>> = {
  hubspot: ({ properties, associations }) => {
    const to = (type: number) => (associations as { to: { id: string }; types: { associationTypeId: number }[] }[]).find(({ types }) => types[0]?.associationTypeId === type)?.to.id;
    return { id: '7', properties: { ...properties as Json, associatedcompanyid: to(1), hs_primary_associated_company: to(5) } };
  },
  salesforce: body => ({ id: '7', ...body }), pipedrive: body => ({ id: 7, ...body }), close: body => ({ id: '7', ...body }),
  attio: ({ data }) => ({ id: '7', values: Object.fromEntries(Object.entries((data as { values: Json }).values).map(([slug, value]) => [slug, list(value).map(each => SAYS[slug]?.(each) ?? (typeof each === 'object' ? each : { value: each }))])) }),
};

const contact = { firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test'], phones: ['+351210000000'], jobTitle: 'Buyer', companyId: '9', ownerId: '77',
  addresses: [{ street: 'Rua do Ouro 1', city: 'Lisboa', region: 'Lisboa', postalCode: '1100-060', country: 'PT' }] };
const company = { name: 'Lumen', website: 'lumen.test', employees: 250, industry: '12', ownerId: '77', addresses: contact.addresses };
const deal = { name: 'Renewal', amount: 1500.5, currency: 'EUR', status: 'won', stageId: '4', pipelineId: '1', closeDate: '2027-04-30', companyId: '9', contactId: '12', ownerId: '77' } as const;
const WHOLE = { contacts: contact, companies: company, deals: deal } as const;
// What each has no place for.
const LACKS: Readonly<Record<Name, { readonly [S in keyof typeof WHOLE]: readonly string[] }>> = {
  hubspot: { contacts: [], companies: [], deals: ['status'] }, salesforce: { contacts: [], companies: [], deals: ['status', 'pipelineId'] }, pipedrive: { contacts: [], companies: [], deals: [] },
  attio: { contacts: ['ownerId'], companies: ['employees', 'industry', 'ownerId'], deals: ['currency', 'status', 'pipelineId', 'closeDate'] },
  close: { contacts: ['addresses', 'ownerId'], companies: ['employees', 'industry', 'ownerId'], deals: ['name', 'currency', 'status'] } };
// Written, and not read: a name kept whole, a contact that is one of several, and two fields Pipedrive's shape leaves out.
const UNREAD: Readonly<Record<Name, readonly string[]>> = { hubspot: ['contactId'], salesforce: ['contactId'], pipedrive: ['jobTitle', 'industry', 'addresses'], attio: ['contactId'], close: ['firstName', 'lastName'] };

const without = (values: object, names: readonly string[]) => Object.fromEntries(Object.entries(values).filter(([name]) => !names.includes(name)));

describe.each(PROVIDERS)('writing to %s', provider => {
  test.each(['contacts', 'companies', 'deals'] as const)('%s: what is written is what is read, and a field it has no place for is refused before anything is sent', async stream => {
    const { api, sent, last } = account(provider), lacks = LACKS[provider][stream], values = without(WHOLE[stream], lacks) as CrmValues[typeof stream];
    expect(await crmCreate(provider, stream, api, values)).toEqual({ id: '7' });
    expect(last().method).toBe('POST');
    const read = crmRecord(provider, stream, STORED[provider](last().body)), unread = provider === 'pipedrive' && stream === 'companies' ? ['industry'] : UNREAD[provider];
    expect(read).toMatchObject(without(values, unread));
    for (const name of lacks) await expect(crmCreate(provider, stream, api, { [name]: (WHOLE[stream] as Json)[name] })).rejects.toThrow(new TypeError(`crm_field_unsupported: ${provider} ${stream} ${name}`));
    await expect(crmCreate(provider, stream, api, { nmae: 'x' } as CrmValues[typeof stream])).rejects.toThrow(`crm_field_unsupported: ${provider} ${stream} nmae`);
    for (const nothing of [{}, { name: undefined }, { ownerId: null }, { ownerId: '' }, { addresses: [] }, { emails: [''] }, { custom: {} }, { custom: { a: '' } }]) await expect(crmCreate(provider, stream, api, nothing as CrmValues[typeof stream])).rejects.toThrow(new TypeError('crm_values_missing'));
    expect(sent).toHaveLength(1);
  });

  test('an update names the record in its address, and an id that would lead elsewhere is refused', async () => {
    const { api, sent, last } = account(provider);
    await crmUpdate(provider, 'companies', api, 'a_1-b', { name: 'New' });
    expect(last().path.replace(/\/$/u, '').split('/').at(-1)).toBe('a_1-b');
    for (const id of ['', '..', 'a/b', 'a?b', '7#']) await expect(crmUpdate(provider, 'companies', api, id, { name: 'New' })).rejects.toThrow(new TypeError('crm_id_invalid'));
    expect(sent).toHaveLength(1);
  });

  test('what the provider refuses is its own error, and an answer without the new id is no success', async () => {
    const refusing = account(provider, () => Response.json({ message: 'no' }, { status: 400 }));
    await expect(crmCreate(provider, 'companies', refusing.api, { name: 'x' })).rejects.toMatchObject({ status: 400, outcome: 'refused' });
    const silent = account(provider, () => Response.json({ success: true, data: {} }));
    const made = crmCreate(provider, 'companies', silent.api, { name: 'x' });
    await expect(made).rejects.toBeInstanceOf(ProviderHttpError);
    await expect(made).rejects.toMatchObject({ code: 'invalid_response', outcome: 'unknown' });
  });
});

test('each request is the one the provider\'s reference shows', async () => {
  const wrote = async (provider: Name, run: (api: ReturnType<typeof account>['api']) => Promise<unknown>) => { const { api, last } = account(provider); await run(api); return last(); };
  expect(await wrote('hubspot', api => crmCreate('hubspot', 'deals', api, { name: 'New deal', pipelineId: 'default', stageId: 'contractsent', amount: 1500, companyId: '201', contactId: '301' }))).toEqual({
    method: 'POST', path: '/crm/objects/2026-09/deals', body: { properties: { dealname: 'New deal', pipeline: 'default', dealstage: 'contractsent', amount: '1500' }, associations: [
      { to: { id: '201' }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 5 }] }, { to: { id: '301' }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 3 }] }] } });
  expect(await wrote('hubspot', api => crmUpdate('hubspot', 'contacts', api, '7', { phones: ['1'], jobTitle: null }))).toEqual({
    method: 'PATCH', path: '/crm/objects/2026-09/contacts/7', body: { properties: { phone: '1', mobilephone: '', jobtitle: '' } } });
  expect(await wrote('hubspot', api => crmUpdate('hubspot', 'contacts', api, '7', { jobTitle: '' }))).toMatchObject({ body: { properties: { jobtitle: '' } } });
  expect(await wrote('close', api => crmUpdate('close', 'contacts', api, 'cont_1', { emails: ['a@b.test', ''], phones: [''] }))).toMatchObject({ body: { emails: [{ email: 'a@b.test' }], phones: [] } });
  expect(await wrote('salesforce', api => crmUpdate('salesforce', 'contacts', api, '7', { jobTitle: '' }))).toMatchObject({ body: { Title: null } });
  expect(await wrote('salesforce', api => crmCreate('salesforce', 'contacts', api, { lastName: 'Doe' }))).toEqual({ method: 'POST', path: '/services/data/v67.0/sobjects/Contact', body: { LastName: 'Doe' } });
  expect(await wrote('pipedrive', api => crmCreate('pipedrive', 'contacts', api, { firstName: 'Jane', emails: ['a@b.test', 'c@d.test'], companyId: '9' }))).toEqual({
    method: 'POST', path: '/api/v2/persons', body: { first_name: 'Jane', last_name: '', emails: [{ value: 'a@b.test', primary: true }, { value: 'c@d.test', primary: false }], org_id: 9 } });
  expect(await wrote('pipedrive', api => crmUpdate('pipedrive', 'contacts', api, '7', { firstName: 'Jane', companyId: null }))).toEqual({ method: 'PATCH', path: '/api/v2/persons/7', body: { first_name: 'Jane', org_id: null } });
  // The day an open deal is expected to close, and the day a closed one did.
  expect(await wrote('pipedrive', api => crmUpdate('pipedrive', 'deals', api, '7', { closeDate: '2027-01-31', status: 'open' }))).toMatchObject({ body: { expected_close_date: '2027-01-31', status: 'open' } });
  expect(await wrote('pipedrive', api => crmUpdate('pipedrive', 'deals', api, '7', { closeDate: '2027-01-31', status: 'lost' }))).toMatchObject({ body: { close_time: '2027-01-31T00:00:00Z', status: 'lost' } });
  expect(await wrote('pipedrive', api => crmCreate('pipedrive', 'deals', api, { name: 'New deal', closeDate: '2027-01-31' }))).toMatchObject({ body: { title: 'New deal', expected_close_date: '2027-01-31' } });
  expect(await wrote('pipedrive', api => crmUpdate('pipedrive', 'companies', api, '7', { custom: { 'custom_fields.a1': [] } }))).toMatchObject({ body: { custom_fields: { a1: null } } });
  expect(await wrote('attio', api => crmUpdate('attio', 'contacts', api, '7', { jobTitle: 'CTO' }))).toEqual({ method: 'PATCH', path: '/v2/objects/people/records/7', body: { data: { values: { job_title: 'CTO' } } } });
  // `PATCH` would add the address to the others.
  expect(await wrote('attio', api => crmUpdate('attio', 'contacts', api, '7', { emails: ['a@b.test'] }))).toMatchObject({ method: 'PUT', body: { data: { values: { email_addresses: ['a@b.test'] } } } });
  expect(await wrote('attio', api => crmCreate('attio', 'deals', api, { name: 'New deal', stageId: 's1', ownerId: 'm1' }))).toMatchObject({ path: '/v2/objects/deals/records',
    body: { data: { values: { name: 'New deal', stage: { status: 's1' }, owner: { referenced_actor_type: 'workspace-member', referenced_actor_id: 'm1' } } } } });
  for (const website of ['lumen.test', 'https://lumen.test', 'http://lumen.test/']) expect(await wrote('attio', api => crmUpdate('attio', 'companies', api, '7', { website }))).toMatchObject({ body: { data: { values: { domains: [website] } } } });
  // Cents, with no trace of how a computer keeps 19.99.
  expect(await wrote('close', api => crmCreate('close', 'deals', api, { companyId: 'lead_1', amount: 19.99 }))).toEqual({ method: 'POST', path: '/api/v1/opportunity/', body: { lead_id: 'lead_1', value: 1999 } });
  expect(await wrote('close', api => crmUpdate('close', 'deals', api, 'oppo_1', { amount: 0.1 + 0.2 }))).toMatchObject({ body: { value: 30 } });
  expect(await wrote('close', api => crmUpdate('close', 'contacts', api, 'cont_1', { firstName: 'Ana', lastName: 'Lima' }))).toEqual({ method: 'PUT', path: '/api/v1/contact/cont_1/', body: { name: 'Ana Lima' } });
});

test('a field only a new record takes, and one with no stated way to be emptied, are refused in an update', async () => {
  const refusals: [Name, keyof CrmValues, object][] = [['hubspot', 'contacts', { companyId: '9' }], ['hubspot', 'companies', { website: null }], ['hubspot', 'deals', { contactId: '9' }], ['salesforce', 'deals', { contactId: '9' }], ['close', 'contacts', { companyId: '9' }],
    ['close', 'deals', { companyId: '9' }], ['close', 'deals', { pipelineId: '9' }], ['attio', 'deals', { contactId: '9' }], ['pipedrive', 'companies', { website: null }], ['pipedrive', 'deals', { amount: null }],
    ['attio', 'contacts', { jobTitle: null }], ['attio', 'companies', { addresses: null }], ['close', 'contacts', { jobTitle: null }], ['close', 'deals', { amount: null }]];
  for (const [provider, stream, values] of refusals) {
    const { api, sent } = account(provider);
    await expect(crmUpdate(provider, stream, api, '7', values)).rejects.toThrow(`crm_field_unsupported: ${provider} ${stream} ${Object.keys(values)[0] ?? ''}`);
    expect(sent).toEqual([]);
  }
});

test('a value that would lose something is refused: more than the provider keeps, half a name kept whole, an id that is no number', async () => {
  const refusals: [Name, keyof CrmValues, object, string][] = [['hubspot', 'contacts', { emails: ['a', 'b'] }, 'emails'], ['salesforce', 'contacts', { phones: ['1', '2', '3'] }, 'phones'],
    ['salesforce', 'contacts', { addresses: [{}, {}, {}] }, 'addresses'], ['hubspot', 'companies', { addresses: [{}, {}] }, 'addresses'], ['pipedrive', 'companies', { addresses: [{}, {}] }, 'addresses'],
    ['attio', 'contacts', { addresses: [{}, {}] }, 'addresses'], ['attio', 'contacts', { firstName: 'Ana' }, 'lastName'], ['close', 'contacts', { lastName: 'Lima' }, 'firstName'], ['pipedrive', 'deals', { stageId: 'won' }, 'stageId'], ['pipedrive', 'deals', { closeDate: '2027-01-31' }, 'status'],
    ['salesforce', 'deals', { amount: NaN }, 'amount'], ['hubspot', 'companies', { employees: Infinity }, 'employees'], ['pipedrive', 'companies', { custom: { 'custom_fields.a1': [1, NaN] } }, 'custom_fields.a1'],
    ['close', 'deals', { amount: 1.001 }, 'amount'], ['close', 'deals', { amount: 1.0000005 }, 'amount'], ['close', 'deals', { amount: 1e15 }, 'amount'], ['close', 'contacts', { phones: ['+351210000000', 'n/a'] }, 'phones'],
    ...['https://lumen.test/shop', 'lumen.test?plan=pro', 'https://lumen.test/#a', 'lumen.test:8080', 'https://lumen.test:443', 'https://lumen.test/a/..', 'https://me@lumen.test', 'not a site'].map((website): [Name, keyof CrmValues, object, string] => ['attio', 'companies', { website }, 'website'])];
  for (const [provider, stream, values, field] of refusals) {
    const { api, sent } = account(provider);
    await expect(crmUpdate(provider, stream, api, '7', values)).rejects.toThrow(new TypeError(`crm_value_invalid: ${field}`));
    expect(sent).toEqual([]);
  }
});

test('the account\'s own fields go by the path a customer chose, and never over a common one', async () => {
  const cases: [Name, string, unknown, Json][] = [['hubspot', 'my_tier', ['a', 'b'], { properties: { my_tier: 'a;b' }, associations: [] }], ['hubspot', 'contact', true, { properties: { contact: 'true' }, associations: [] }],
    ['salesforce', 'Tier__c', 'gold', { Tier__c: 'gold' }], ['pipedrive', 'custom_fields.abc1', 7, { custom_fields: { abc1: 7 } }], ['pipedrive', 'custom_fields.abc1.value', 7, { custom_fields: { abc1: { value: 7 } } }],
    ['attio', 'my_tier.0.value', 'gold', { data: { values: { my_tier: 'gold' } } }], ['attio', 'sponsor.0.referenced_actor_id', 'm1', { data: { values: { sponsor: { referenced_actor_type: 'workspace-member', referenced_actor_id: 'm1' } } } }], ['close', 'custom.cf_1', 'gold', { 'custom.cf_1': 'gold' }]];
  for (const [provider, path, value, body] of cases) {
    const { api, last } = account(provider);
    await crmCreate(provider, 'companies', api, { custom: { [path]: value } });
    expect(last().body).toEqual(body);
  }
  // A list of the workspace's own replaces the old one too, and must not take a company's other domains with it.
  const workspace = account('attio');
  await crmUpdate('attio', 'companies', workspace.api, '7', { custom: { 'tags.0.option.title': ['a', 'b'] } });
  expect(workspace.last()).toMatchObject({ method: 'PUT', body: { data: { values: { tags: ['a', 'b'] } } } });
  await expect(crmUpdate('attio', 'companies', workspace.api, '7', { website: 'lumen.test', custom: { 'tags.0.option.title': ['a'] } })).rejects.toThrow('crm_value_invalid: website');
  await expect(crmUpdate('attio', 'companies', workspace.api, '7', { custom: { 'parent.0.target_record_id': 'r1' } })).rejects.toThrow('crm_field_unsupported: attio companies parent.0.target_record_id');
  await crmUpdate('attio', 'companies', workspace.api, '7', { website: 'lumen.test' });
  expect([workspace.last().method, workspace.sent.length]).toEqual(['PATCH', 2]);
  // A name that means something to JavaScript is a field as any other.
  const odd = account('hubspot');
  await crmCreate('hubspot', 'companies', odd.api, { name: 'x', custom: JSON.parse('{"__proto__":"gold"}') as Json });
  expect(JSON.stringify(odd.last().body)).toBe('{"properties":{"name":"x","__proto__":"gold"},"associations":[]}');
  const { api, sent } = account('salesforce');
  await expect(crmCreate('salesforce', 'companies', api, { name: 'Lumen', custom: { Name: 'Other' } })).rejects.toThrow(new TypeError('crm_field_twice: Name'));
  await expect(crmCreate('salesforce', 'companies', api, { custom: { 'a.b': 1 } })).rejects.toThrow('crm_field_unsupported: salesforce companies a.b');
  await expect(crmCreate('zoho' as never, 'companies', api, { name: 'x' })).rejects.toThrow(new TypeError('crm_unsupported: zoho companies'));
  await expect(crmCreate('salesforce', 'notes' as never, api, { body: 'x' } as never)).rejects.toThrow(new TypeError('crm_unsupported: salesforce notes'));
  expect(sent).toEqual([]);
});

test('an update that Salesforce answers with no body is done', async () => {
  const { api } = account('salesforce', () => new Response(null, { status: 204 }));
  await expect(crmUpdate('salesforce', 'contacts', api, '003', { jobTitle: null })).resolves.toBeUndefined();
});
