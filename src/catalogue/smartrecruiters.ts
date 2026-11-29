import { defineProvider } from '../catalogue.js';

/** SmartRecruiters (Customer API): the organization's own API key, which reaches all its data, or its own OAuth client
 * credentials; the code flow is not documented. Both can also read candidates' screening answers and attachments, and
 * the key offers too; the entry declares none:
 * https://developers.smartrecruiters.com/docs/access-scopes */
const ref = 'https://developers.smartrecruiters.com/reference';
const limit = { limit: { in: 'query', type: 'integer', description: '10 by default (100 for users), at most 100.' } } as const;
const candidate = { id: 'string', 'internal?': 'boolean', 'firstName?': 'string', 'lastName?': 'string', 'email?': 'string',
  'createdOn?': 'string', 'updatedOn?': 'string', 'primaryAssignment?': { 'status?': 'string', 'job?': { 'id?': 'string' } } } as const;
const job = { id: 'string', 'title?': 'string', 'refNumber?': 'string', 'status?': 'string', 'postingStatus?': 'string',
  'department?': { 'id?': 'string', 'label?': 'string' }, 'createdOn?': 'string', 'updatedOn?': 'string' } as const;
const scopes = 'candidates_read, jobs_read, users_read, configuration_read and user_me_read';

export const smartrecruiters = defineProvider({
  id: 'smartrecruiters', name: 'SmartRecruiters', docs: 'https://developers.smartrecruiters.com/docs/authentication',
  categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own SmartRecruiters organization: an API key an administrator makes in Credential Manager (New Credential, API Key). It reaches all of the organization\'s data.' }],
  // An administrator makes the key: https://developers.smartrecruiters.com/docs/authentication-api-key
  auth: [{ kind: 'key', send: { header: 'x-smarttoken' } },
  // The client credentials grant, with a System role and scopes:
  // https://developers.smartrecruiters.com/docs/authentication-oauth-client-credential
  { kind: 'token', fields: [{ name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true,
    help: `For your own organization: an OAuth client ID from Credential Manager, with a System role and the scopes ${scopes} (users and configuration need an Admin role).` }],
  request: { url: 'https://api.smartrecruiters.com/identity/oauth/token',
    body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
  // 10 requests a second per credential, a 429 retried, and requests given at least 128 s to answer:
  // https://developers.smartrecruiters.com/docs/throttling-policies
  // https://developers.smartrecruiters.com/docs/rate-limiting
  http: { baseUrl: 'https://api.smartrecruiters.com', timeoutMs: 128_000, minIntervalMs: 100, retry: {} },
  errors: { detail: 'errors.0.code' },
  // The user it answers for a key or a client credential is not stated: a credential check.
  identify: { request: { path: '/user-api/v201804/users/me' } },
  paging: { cursor: { kind: 'cursor', next: 'nextPageId', send: { query: 'pageId' } }, link: { kind: 'linkHeader' } },
  // The header and value the app sets as the subscription's `callbackAuthentication` (`type: 'header'`); deliveries
  // hold only a resource's id. Its HMAC signs headers with the body, which is not verified here:
  // https://developers.smartrecruiters.com/docs/webhooks-security
  webhook: { kind: 'token', header: 'x-token', deliveryId: { header: 'event-id' } },
  operations: {
    // SmartRecruiters answers one candidates request at a time per credential. The next page's `pageId` comes "either
    // in the `nextPageId` property, or" in the `Link` header; the answer may leave `nextPageId` out, and the header
    // holds a `next` link "if there is a next page".
    'candidates.list': { docs: `${ref}/candidatesall-1`, path: '/candidates', paging: 'link', records: 'content',
      params: { q: { in: 'query', type: 'string', description: 'Keyword search.' },
        jobId: { in: 'query', type: 'string', description: 'Candidates who applied for this job.' },
        status: { in: 'query', type: 'string',
          enum: ['LEAD', 'NEW', 'IN_REVIEW', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN', 'TRANSFERRED'] }, ...limit },
      result: { content: [candidate] } },
    'candidates.get': { docs: `${ref}/candidatesget-1`, path: '/candidates/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: candidate },
    'jobs.list': { docs: `${ref}/jobsall-1`, path: '/jobs', paging: 'cursor', records: 'content',
      params: { sort: { in: 'query', type: 'job_id', required: true, description: 'The order the next pages need.' },
        q: { in: 'query', type: 'string', description: 'Full-text search on the job title.' },
        statuses: { in: 'query', type: 'string', enum: ['CREATED', 'SOURCING', 'FILLED', 'INTERVIEW', 'OFFER', 'CANCELLED', 'ON_HOLD'] },
        ...limit },
      result: { content: [job] } },
    'jobs.get': { docs: `${ref}/jobsget-1`, path: '/jobs/{jobId}', notFound: 'null',
      params: { jobId: { in: 'path', type: 'string', required: true } }, result: job },
    'hiringProcesses.list': { docs: `${ref}/configurationhiring-processall-1`, path: '/configuration/hiring-processes',
      result: { content: [{ id: 'string', 'name?': 'string', 'active?': 'boolean' }] } },
    'users.list': { docs: `${ref}/usersall-2`, path: '/user-api/v201804/users', paging: 'cursor', records: 'content',
      params: { q: { in: 'query', type: 'string', description: 'Search on first name, last name and email.' }, ...limit },
      result: { content: [{ id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'email?': 'string', 'active?': 'boolean',
        'systemRole?': { 'id?': 'string' }, 'updatedOn?': 'string' }] } },
  },
});
