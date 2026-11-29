import { defineProvider } from '../catalogue.js';

/** Paychex Flex API: the API key and secret of your company's own application, exchanged for a token (client
 * credentials, an hour, no refresh). The credential can read workers' tax ids, birth dates, demographics, direct
 * deposits and pay; worker reads ask the non-PII profile and the entry declares none. Limits and Retry-After:
 * https://developer.paychex.com/resources/rate-limiting */
const ref = 'https://developer.paychex.com/documentation';
const company = { companyId: { in: 'path', type: 'string', required: true, description: 'A company\'s id (`companies.list`).' } } as const;
const limit = { limit: { in: 'query', type: 'integer', required: true, description: 'Turns paging on; 100 is advised.' } } as const;
const asof = { asof: { in: 'query', type: 'string', description: 'As of this date.' } } as const;
const worker = { workerId: 'string', 'employeeId?': 'string', 'workerType?': 'string', 'employmentType?': 'string',
  'name?': { 'givenName?': 'string', 'familyName?': 'string' }, 'locationId?': 'string',
  'organization?': { 'organizationId?': 'string', 'name?': 'string' }, 'currentStatus?': { 'statusType?': 'string' } } as const;

export const paychex = defineProvider({
  id: 'paychex', name: 'Paychex', docs: 'https://developer.paychex.com/resources/authentication',
  categories: ['hr'],
  fields: [{ name: 'clientId', title: 'API key' }, { name: 'clientSecret', title: 'API secret', secret: true,
    help: 'For your own company: the key and secret of an application you create in Paychex Flex under Company Settings, Connected Applications (a Super Admin or Security Admin can), with access to company and worker data.' }],
  auth: [{ kind: 'token', request: { url: 'https://api.paychex.com/auth/oauth/v2/token',
    body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
  http: { baseUrl: 'https://api.paychex.com', retry: {} },
  // The companies the application reaches, one or more: a credential check.
  identify: { request: { path: '/companies' } },
  errors: { detail: 'errors.0.code' },
  // Without both offset and limit nothing is paged: https://developer.paychex.com/resources/paging
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'content', first: 0,
    total: { entries: 'metadata.pagination.itemCount' } } },
  operations: {
    'companies.list': { docs: `${ref}#operation/getCompanies_1`, path: '/companies', paging: 'offset', records: 'content', params: limit,
      result: { content: [{ companyId: 'string', 'displayId?': 'string', 'legalName?': 'string', 'hasPermission?': 'boolean' }] } },
    'workers.list': { docs: `${ref}#operation/getCompanyWorkers`, path: '/companies/{companyId}/workers', paging: 'offset',
      records: 'content',
      params: { ...company, ...limit,
        accept: { in: 'header', type: 'application/vnd.paychex.workers.nonpii.v1+json', required: true,
          description: 'The profile without birth dates, sex, ethnicity and tax ids.' } },
      result: { content: [worker] } },
    'workers.get': { docs: `${ref}#operation/getWorkerUsersCommunicationsNonpii_1_1_1_1_1_1_1_1`, path: '/workers/{workerId}', notFound: 'null',
      params: { workerId: { in: 'path', type: 'string', required: true },
        accept: { in: 'header', type: 'application/vnd.paychex.worker.nonpii.v1+json', required: true,
          description: 'The profile without birth dates, sex, ethnicity and tax ids.' } },
      result: { content: [worker] } },
    'organizations.list': { docs: `${ref}#operation/getCompanyOrganizations`, path: '/companies/{companyId}/organizations',
      params: { ...company, ...asof },
      result: { content: [{ organizationId: 'string', 'name?': 'string', 'number?': 'string', 'level?': 'string' }] } },
    'locations.list': { docs: `${ref}#operation/getCompanyLocations`, path: '/companies/{companyId}/locations',
      params: { ...company, ...asof },
      result: { content: [{ locationId: 'string', 'name?': 'string', 'movedIn?': 'string', 'movedOut?': 'string' }] } },
  },
});
