import { defineProvider } from '../catalogue.js';
import { bodyInt, bodyReq, bodyStr, pathInt } from '../catalogue-helpers.js';
const swagger = 'https://api.insightly.com/v3.1/swagger/docs/v3.1';
const contact = { CONTACT_ID: 'integer', FIRST_NAME: 'string', 'LAST_NAME?': 'string', 'EMAIL_ADDRESS?': 'string', 'ORGANISATION_ID?': 'integer', 'OWNER_USER_ID?': 'integer', 'DATE_CREATED_UTC?': 'string', 'DATE_UPDATED_UTC?': 'string' } as const;
const top = { top: { in: 'query', type: 'integer', description: 'Records a page: 100 by default, at most 500.' } } as const;
const written = { LAST_NAME: bodyStr, EMAIL_ADDRESS: bodyStr, TITLE: bodyStr, ORGANISATION_ID: bodyInt, OWNER_USER_ID: bodyInt } as const;
export const insightly = defineProvider({
  id: 'insightly', name: 'Insightly', docs: 'https://support.insight.ly/hc/en-us/articles/204061444-Working-with-the-Insightly-Web-API', categories: ['crm'],
  fields: [{ name: 'pod', title: 'Pod', help: 'The pod in your API URL, shown under your API key in User Settings: na1 in https://api.na1.insightly.com/v3.1/.' }, { name: 'apiKey', title: 'API key', secret: true, help: 'Your API key, under User Settings: the API acts with your permissions in Insightly.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  http: { baseUrl: 'https://api.{pod}.insightly.com/v3.1', host: '*.insightly.com', retry: {} },
  identify: { request: { path: '/Users/Me' }, id: 'USER_ID', name: ['EMAIL_ADDRESS', 'FIRST_NAME'] },
  paging: { skip: { kind: 'offset', send: { query: 'skip' } } },
  operations: {
    'contacts.list': { docs: swagger, path: '/Contacts', paging: 'skip', params: top, result: [contact] },
    'contacts.search': { docs: swagger, path: '/Contacts/Search', paging: 'skip', params: { field_name: { in: 'query', type: 'string', description: 'A field name; sent with field_value.' }, field_value: { in: 'query', type: 'string', description: 'The value field_name must have; sent with field_name.' }, ...top }, result: [contact] },
    'contacts.get': { docs: swagger, path: '/Contacts/{id}', notFound: 'null', params: { id: pathInt }, result: contact },
    'contacts.create': { docs: swagger, method: 'POST', path: '/Contacts', params: { FIRST_NAME: bodyReq, ...written }, result: contact },
    'contacts.update': { docs: swagger, method: 'PUT', path: '/Contacts', params: { CONTACT_ID: { in: 'body', type: 'integer', required: true }, FIRST_NAME: bodyStr, ...written }, result: contact },
    'organisations.list': { docs: swagger, path: '/Organisations', paging: 'skip', params: top, result: [{ ORGANISATION_ID: 'integer', ORGANISATION_NAME: 'string', 'WEBSITE?': 'string', 'OWNER_USER_ID?': 'integer', 'DATE_CREATED_UTC?': 'string', 'DATE_UPDATED_UTC?': 'string' }] },
    'opportunities.list': { docs: swagger, path: '/Opportunities', paging: 'skip', params: top, result: [{ OPPORTUNITY_ID: 'integer', OPPORTUNITY_NAME: 'string', 'OPPORTUNITY_STATE?': 'string', 'ORGANISATION_ID?': 'integer', 'PIPELINE_ID?': 'integer', 'STAGE_ID?': 'integer', 'OWNER_USER_ID?': 'integer', 'DATE_CREATED_UTC?': 'string' }] },
  },
});
