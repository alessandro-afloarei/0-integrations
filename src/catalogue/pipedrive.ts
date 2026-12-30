import { bodyInt, bodyReq, bodyStr, defineProvider, pathInt, queryBool, queryInt } from '../catalogue-helpers.js';
const person = { id: 'integer', 'name?': 'string', 'emails?': [{ 'value?': 'string', 'primary?': 'boolean' }], 'org_id?': 'integer', 'owner_id?': 'integer', 'add_time?': 'string', 'update_time?': 'string', 'custom_fields?': 'unknown' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '100 by default, at most 500.' } } as const;
// The page of each of the three lists has it beside `cursor`, and does not say in words that the two combine:
// https://developers.pipedrive.com/docs/api/v1/Persons#getPersons, /Organizations#getOrganizations and /Deals#getDeals, read 2026-12-25.
// A real account answered that they do, on 2026-12-27 (e2e/sync-live.e2e.ts).
const updatedSince = { updated_since: { in: 'query', type: 'string', description: 'RFC 3339 with no fractional seconds, such as 2025-01-01T10:20:00Z.' } } as const;
const id = { id: pathInt } as const;
const written = { emails: { in: 'body', type: [{ 'value?': 'string', 'primary?': 'boolean', 'label?': 'string' }] }, org_id: bodyInt, owner_id: bodyInt } as const;
const ref = 'https://developers.pipedrive.com/docs/api/v1';
export const pipedrive = defineProvider({
  id: 'pipedrive', name: 'Pipedrive', docs: 'https://pipedrive.readme.io/docs/marketplace-oauth-authorization', categories: ['crm'],
  // The client's header, as https://pipedrive.readme.io/docs/marketplace-oauth-authorization.md gives it, read 2026-12-30:
  // Authorization: Basic <base64(client_id:client_secret)>
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://oauth.pipedrive.com/oauth/authorize', tokenUrl: 'https://oauth.pipedrive.com/oauth/token', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' } }, { kind: 'key', fields: [{ name: 'companyDomain', title: 'Company domain', help: 'The acme of acme.pipedrive.com.' }, { name: 'apiToken', title: 'API token', secret: true, help: 'For your own company: Personal preferences, API. It acts as you, with access to all your data.' }], http: { baseUrl: 'https://{companyDomain}.pipedrive.com/api', host: '*.pipedrive.com' }, send: { header: 'x-api-token' }, save: {} }],
  scopes: { default: [] },
  revoke: { url: 'https://oauth.pipedrive.com/oauth/revoke', token: ['refresh'] },
  save: { apiDomain: 'tokenAnswer.api_domain' },
  http: { baseUrl: 'https://{apiDomain}/api', host: '*.pipedrive.com', headers: { 'content-type': 'application/json' }, retry: { defaultWaitMs: 2000 } },
  identify: { request: { path: '/v1/users/me' }, id: '{data.company_id}:{data.id}', name: ['data.name', 'data.email'] },
  errors: { detail: 'code' },
  paging: { cursor: { kind: 'cursor', next: 'additional_data.next_cursor', send: { query: 'cursor' } } },
  // A webhook is its owner's: "ID of the company where the webhook was triggered in" and "ID of the user who owns the webhook",
  // https://pipedrive.readme.io/docs/guide-for-webhooks-v2, read 2026-12-29.
  // The id of a delivery begins with its account: an account that named another's delivery first would else have that one counted as seen.
  webhook: { kind: 'basic', account: ['meta.company_id', 'meta.webhook_owner_id'],
    deliveryId: { body: ['meta.company_id', 'meta.webhook_owner_id', 'meta.version', 'meta.id'] } },
  operations: {
    'persons.list': { docs: `${ref}/Persons#getPersons`, path: '/v2/persons', paging: 'cursor', records: 'data', params: { org_id: queryInt, ...limit, ...updatedSince }, since: { param: 'updated_since' }, result: { data: [person] } },
    'persons.search': { docs: `${ref}/Persons#searchPersons`, path: '/v2/persons/search', paging: 'cursor', records: 'data.items', params: { term: { in: 'query', type: 'string', required: true, description: 'At least 2 characters (or 1 with exact_match).' }, fields: { in: 'query', type: 'string', description: 'Comma-separated fields to search, such as email; all of them by default.' }, exact_match: queryBool, organization_id: queryInt, limit: { in: 'query', type: 'integer', description: '100 by default, at most 100.' } }, result: { data: { items: [{ 'result_score?': 'number', item: { id: 'integer', 'name?': 'string', 'emails?': ['string'], 'organization?': { 'id?': 'integer', 'name?': 'string' }, 'owner?': { 'id?': 'integer' } } }] } } },
    'persons.get': { docs: `${ref}/Persons#getPerson`, path: '/v2/persons/{id}', notFound: 'null', params: id, result: { data: person } },
    'persons.create': { docs: `${ref}/Persons#addPerson`, method: 'POST', path: '/v2/persons', params: { name: bodyReq, ...written }, result: { data: person } },
    'persons.update': { docs: `${ref}/Persons#updatePerson`, method: 'PATCH', path: '/v2/persons/{id}', params: { ...id, name: bodyStr, ...written }, result: { data: person } },
    'organizations.list': { docs: `${ref}/Organizations#getOrganizations`, path: '/v2/organizations', paging: 'cursor', records: 'data', params: { ...limit, ...updatedSince }, since: { param: 'updated_since' }, result: { data: [{ id: 'integer', 'name?': 'string', 'owner_id?': 'integer', 'website?': 'string', 'add_time?': 'string', 'update_time?': 'string', 'custom_fields?': 'unknown' }] } },
    'deals.list': { docs: `${ref}/Deals#getDeals`, path: '/v2/deals', paging: 'cursor', records: 'data', params: { org_id: queryInt, ...limit, ...updatedSince }, since: { param: 'updated_since' }, result: { data: [{ id: 'integer', 'title?': 'string', 'status?': 'string', 'person_id?': 'integer', 'org_id?': 'integer', 'add_time?': 'string', 'update_time?': 'string', 'custom_fields?': 'unknown' }] } },
    'stages.list': { docs: `${ref}/Stages#getStages`, path: '/v2/stages', paging: 'cursor', records: 'data', params: { pipeline_id: queryInt, ...limit }, result: { data: [{ id: 'integer', 'name?': 'string', 'order_nr?': 'integer', 'pipeline_id?': 'integer', 'deal_probability?': 'integer', 'is_deleted?': 'boolean', 'add_time?': 'string', 'update_time?': 'string' }] } },
    'activities.list': { docs: `${ref}/Activities#getActivities`, path: '/v2/activities', paging: 'cursor', records: 'data', params: { owner_id: queryInt, deal_id: queryInt, person_id: queryInt, org_id: queryInt, done: queryBool, ...limit, ...updatedSince }, since: { param: 'updated_since' }, result: { data: [{ id: 'integer', 'subject?': 'string', 'type?': 'string', 'done?': 'boolean', 'due_date?': 'string', 'owner_id?': 'integer', 'person_id?': 'integer', 'org_id?': 'integer', 'deal_id?': 'integer', 'add_time?': 'string', 'update_time?': 'string' }] } },
  },
});
