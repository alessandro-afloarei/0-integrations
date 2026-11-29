import { defineProvider } from '../catalogue.js';

/** Teamtailor: an API key sent as `Token token=…` on the EU or the NA stack's host; requests name API version
 * 20240904. The key also reads candidates' home addresses, resumes and answers, and jobs' salaries; the entry
 * declares none. Webhooks wait: their TT-Signature header is the base64 of `t=…,v2=…`:
 * https://partner.teamtailor.com/company_webhooks/ */
const hosts = ['api.teamtailor.com', 'api.na.teamtailor.com'] as const;
const candidate = { id: 'string', 'attributes?': { 'first-name?': 'string', 'last-name?': 'string', 'email?': 'string',
  'phone?': 'string', 'sourced?': 'boolean', 'created-at?': 'string', 'updated-at?': 'string' } } as const;
const job = { id: 'string', 'attributes?': { 'title?': 'string', 'status?': 'string', 'human-status?': 'string',
  'internal?': 'boolean', 'created-at?': 'string', 'updated-at?': 'string' } } as const;
const size = { 'page[size]': { in: 'query', type: 'integer', description: '10 by default, 30 at most.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const docs = 'https://docs.teamtailor.com/';

export const teamtailor = defineProvider({
  id: 'teamtailor', name: 'Teamtailor', docs,
  categories: ['hr'],
  fields: [{ name: 'host', title: 'Region', choices: hosts, default: 'api.teamtailor.com',
    help: 'Where the account\'s data is stored: api.teamtailor.com for the EU stack, api.na.teamtailor.com for the NA stack.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'From Settings > Integrations > API keys: an Admin key with read/write access (candidates, applications, stages and users need Admin; adding a candidate needs write).' }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Token token={token}' } }],
  // "The X-Api-Version header is required when making requests to the API"; writes send the JSON:API media type.
  // 50 requests every 10 seconds, then a 429 whose X-Rate-Limit-Reset is "The number of seconds left in the current
  // period" (Rate limits on the docs page).
  http: { baseUrl: 'https://{host}/v1', host: hosts,
    headers: { 'x-api-version': '20240904', 'content-type': 'application/vnd.api+json' },
    retry: { wait: { header: 'x-rate-limit-reset', unit: 's' } } },
  errors: { detail: 'errors.0.code' },
  identify: { request: { path: '/company' }, id: 'data.id', name: 'data.attributes.name' },
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  operations: {
    'jobs.list': { docs, path: '/jobs', paging: 'next', records: 'data',
      params: { 'filter[status]': { in: 'query', type: 'string',
        enum: ['published', 'unlisted', 'archived', 'completed', 'draft', 'scheduled', 'all'],
        description: 'published by default; some statuses need an internal or Admin key.' }, ...size },
      result: { data: [job] } },
    'jobs.get': { docs, path: '/jobs/{id}', params: id, result: { data: job } },
    'candidates.list': { docs, path: '/candidates', paging: 'next', records: 'data',
      params: { 'filter[email]': { in: 'query', type: 'string' }, ...size }, result: { data: [candidate] } },
    'candidates.get': { docs, path: '/candidates/{id}', params: id, result: { data: candidate } },
    // Adds a candidate to no job, so no stage's triggers run; "send-welcome-message" (the "Welcome to connect" email,
    // "Default: false") is fixed false. `merge`, which would change an existing candidate, is left out.
    'candidates.create': { docs, method: 'POST', kind: 'write', path: '/candidates',
      params: { data: { in: 'body', required: true, type: { type: 'candidates', attributes: { email: 'string',
        'first-name?': 'string', 'last-name?': 'string', 'phone?': 'string', 'pitch?': 'string', 'tags?': ['string'],
        'send-welcome-message': false } },
      description: 'email must be unique in the account; send-welcome-message: false sends no welcome email.' } },
      result: { data: candidate } },
    'jobApplications.list': { docs, path: '/job-applications', paging: 'next', records: 'data',
      params: { 'filter[stage-type]': { in: 'query', type: 'string', enum: ['Inbox', 'In process', 'Hired'] },
        'filter[updated-at][from]': { in: 'query', type: 'string', description: 'Only those updated after this date.' },
        ...size },
      result: { data: [{ id: 'string', 'attributes?': { 'created-at?': 'string', 'updated-at?': 'string',
        'changed-stage-at?': 'string', 'rejected-at?': 'string', 'sourced?': 'boolean' } }] } },
    'stages.list': { docs, path: '/stages', paging: 'next', records: 'data',
      params: { 'filter[job]': { in: 'query', type: 'string', description: 'Only the stages of this job.' }, ...size },
      result: { data: [{ id: 'string', 'attributes?': { 'name?': 'string', 'row-order?': 'integer',
        'legacy-stage-type-name?': 'string', 'created-at?': 'string', 'updated-at?': 'string' } }] } },
    'users.list': { docs, path: '/users', paging: 'next', records: 'data', params: size,
      result: { data: [{ id: 'string', 'attributes?': { 'name?': 'string', 'email?': 'string', 'role?': 'string',
        'title?': 'string', 'username?': 'string' } }] } },
  },
});
