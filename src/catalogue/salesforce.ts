import { bodyReq, bodyStr, defineProvider, pathStr } from '../catalogue-helpers.js';
const ref = 'https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest';
const fieldsRef = 'https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference';
// 67.0 is Summer '26, the latest the REST guide listed on 2026-12-28.
const api = '/data/v67.0';
const object = { object: { ...pathStr, description: 'The API name of the object, such as Contact or Invoice__c.' } } as const;
const id = { id: pathStr } as const;
const created = { id: 'string', success: 'boolean' } as const;
// The standard fields an app most often sets. A custom field or any other goes through `request`.
const contact = { FirstName: bodyStr, Email: bodyStr, Phone: bodyStr, Title: bodyStr, AccountId: bodyStr, OwnerId: bodyStr } as const;
const account = { Website: bodyStr, Phone: bodyStr, Industry: bodyStr, NumberOfEmployees: { in: 'body', type: 'integer' }, OwnerId: bodyStr } as const;
const opportunity = { Amount: { in: 'body', type: 'number' }, AccountId: bodyStr, OwnerId: bodyStr } as const;
const closeDate = 'The day it is expected to close, as YYYY-MM-DD.';
export const salesforce = defineProvider({
  id: 'salesforce', name: 'Salesforce', docs: 'https://help.salesforce.com/s/articleView?id=xcloud.remoteaccess_oauth_web_server_flow.htm', categories: ['crm'],
  // The answer to the code has the address of the person's org and no lifetime: a token is renewed when Salesforce refuses it.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.salesforce.com/services/oauth2/authorize', tokenUrl: 'https://login.salesforce.com/services/oauth2/token', authorizeParams: { response_type: 'code' },
    help: 'Production and Developer Edition orgs. A sandbox signs in at test.salesforce.com, which this entry does not reach.' }],
  // Every scope includes the identity service: https://help.salesforce.com/s/articleView?id=xcloud.remoteaccess_oauth_tokens_scopes.htm, read 2026-12-28.
  scopes: { default: ['api', 'refresh_token'] },
  revoke: { url: 'https://login.salesforce.com/services/oauth2/revoke', token: ['refresh'] },
  save: { instanceUrl: 'tokenAnswer.instance_url' },
  http: { baseUrl: 'https://{instanceUrl}/services', host: '*.salesforce.com', headers: { 'content-type': 'application/json' },
    // A 403 with this code is the org's allowance for 24 hours, or 25 requests at once that each ran over 20 seconds:
    // https://developer.salesforce.com/docs/atlas.en-us.salesforce_app_limits_cheatsheet.meta/salesforce_app_limits_cheatsheet/salesforce_app_limits_platform_api.htm, read 2026-12-28.
    rateLimit: { when: [{ status: 403, path: '0.errorCode', equals: 'REQUEST_LIMIT_EXCEEDED' }] } },
  identify: { request: { path: '/oauth2/userinfo' }, id: '{organization_id}:{user_id}', name: ['name', 'email'] },
  errors: { detail: '0.errorCode' },
  paging: { more: { kind: 'nextUrl', next: 'nextRecordsUrl' } },
  operations: {
    query: { docs: `${ref}/resources_query.htm`, path: `${api}/query`, paging: 'more', records: 'records', params: { q: { in: 'query', type: 'string', required: true, description: 'A SOQL query, such as SELECT Id, Name FROM Account. It leaves out deleted records.' } }, result: { totalSize: 'integer', done: 'boolean', records: [{ 'Id?': 'string' }] } },
    'objects.list': { docs: `${ref}/resources_describeGlobal.htm`, path: `${api}/sobjects`, result: { sobjects: [{ name: 'string', label: 'string', custom: 'boolean', queryable: 'boolean', createable: 'boolean', updateable: 'boolean', deletable: 'boolean' }] } },
    'objects.describe': { docs: `${ref}/resources_sobject_describe.htm`, path: `${api}/sobjects/{object}/describe`, params: object, result: { name: 'string', label: 'string', custom: 'boolean', fields: [{ name: 'string', label: 'string', type: 'string', custom: 'boolean', nillable: 'boolean', createable: 'boolean', updateable: 'boolean', 'referenceTo?': ['string'], 'picklistValues?': [{ value: 'string', 'label?': 'string', active: 'boolean' }] }] } },
    'records.get': { docs: `${ref}/resources_sobject_retrieve_get.htm`, path: `${api}/sobjects/{object}/{id}`, notFound: 'null', params: { ...object, ...id, fields: { in: 'query', type: 'string', description: 'The field API names to read, comma-separated; every field by default.' } }, result: { Id: 'string' } },
    'records.delete': { docs: `${ref}/resources_sobject_retrieve_delete.htm`, method: 'DELETE', path: `${api}/sobjects/{object}/{id}`, params: { ...object, ...id } },
    'contacts.create': { docs: `${fieldsRef}/sforce_api_objects_contact.htm`, method: 'POST', path: `${api}/sobjects/Contact`, params: { LastName: bodyReq, ...contact }, result: created },
    'contacts.update': { docs: `${fieldsRef}/sforce_api_objects_contact.htm`, method: 'PATCH', path: `${api}/sobjects/Contact/{id}`, params: { ...id, LastName: bodyStr, ...contact } },
    'accounts.create': { docs: `${fieldsRef}/sforce_api_objects_account.htm`, method: 'POST', path: `${api}/sobjects/Account`, params: { Name: bodyReq, ...account }, result: created },
    'accounts.update': { docs: `${fieldsRef}/sforce_api_objects_account.htm`, method: 'PATCH', path: `${api}/sobjects/Account/{id}`, params: { ...id, Name: bodyStr, ...account } },
    'opportunities.create': { docs: `${fieldsRef}/sforce_api_objects_opportunity.htm`, method: 'POST', path: `${api}/sobjects/Opportunity`, params: { Name: bodyReq, StageName: { ...bodyReq, description: 'One of the stages the org defines, such as Prospecting.' }, CloseDate: { ...bodyReq, description: closeDate }, ...opportunity }, result: created },
    'opportunities.update': { docs: `${fieldsRef}/sforce_api_objects_opportunity.htm`, method: 'PATCH', path: `${api}/sobjects/Opportunity/{id}`, params: { ...id, Name: bodyStr, StageName: bodyStr, CloseDate: { ...bodyStr, description: closeDate }, ...opportunity } },
  },
});
