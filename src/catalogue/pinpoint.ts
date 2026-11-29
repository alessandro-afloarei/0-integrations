import { defineProvider } from '../catalogue.js';

/** Pinpoint: an API key in `X-API-KEY` on the company's own subdomain, with the `x-vendor-name` header Pinpoint asks
 * third parties to send. The key can also read candidates' dates of birth and home addresses, applications' national
 * identifiers and jobs' compensation; the entry declares none. Limits are per IP; a 429 lasts until the reset:
 * https://developers.pinpointhq.com/docs/rate-limits */
const job = { id: 'string', 'attributes?': { 'title?': 'string', 'status?': 'string', 'visibility?': 'string',
  'opened_at?': 'string', 'closed_at?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } } as const;
const candidate = { id: 'string', 'attributes?': { 'first_name?': 'string', 'last_name?': 'string', 'full_name?': 'string',
  'email?': 'string', 'phone?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } } as const;
const size = { 'page[size]': { in: 'query', type: 'integer', description: '100 by default, 1000 at most.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://developers.pinpointhq.com/reference';

export const pinpoint = defineProvider({
  id: 'pinpoint', name: 'Pinpoint', docs: 'https://developers.pinpointhq.com/docs/authentication',
  categories: ['hr'],
  fields: [{ name: 'subdomain', title: 'Subdomain',
    help: 'The subdomain you see when you sign in to Pinpoint: the acme of acme.pinpointhq.com.' },
  { name: 'vendorName', title: 'Vendor name',
    help: 'The name of the app calling Pinpoint for the company (Pinpoint asks third parties to send it on every request), such as awesome-hris.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'From Settings > API & Webhooks > API Keys in Pinpoint, with the Pinpoint API toggle on: a key with Read on jobs, candidates, applications, hiring workflows and users.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  // Third parties: "we ask you to add an additional header to all API requests":
  // https://developers.pinpointhq.com/docs/3rd-party-vendors-integrations
  http: { baseUrl: 'https://{subdomain}.pinpointhq.com/api/v1', host: '*.pinpointhq.com',
    headers: { 'x-vendor-name': '{vendorName}' },
    retry: { onlyStated: true, wait: { header: 'ratelimit-reset', unit: 'epochSeconds' } } },
  errors: { detail: 'errors.0.code' },
  // No endpoint names the company: a credential check on the job list.
  identify: { request: { path: '/jobs', query: { 'page[size]': '1' } } },
  // Each event's payload differs by event type, and the page shows none: a New application, Background check
  // completed or Offer accepted delivery may carry what an application, a check's outcome or an offer holds. No
  // delivery id is documented: https://developers.pinpointhq.com/docs/webhooks-overview
  webhook: { kind: 'hmac', header: 'pinpoint-hmac-sha256', encoding: 'base64' },
  paging: { page: { kind: 'page', send: { query: 'page[number]' }, list: 'data' } },
  operations: {
    'jobs.list': { docs: `${ref}/get-jobs`, path: '/jobs', paging: 'page', records: 'data', params: size,
      result: { data: [job] } },
    'jobs.get': { docs: `${ref}/get-job`, path: '/jobs/{id}', notFound: 'null', params: id, result: { data: job } },
    'candidates.list': { docs: `${ref}/get-candidates`, path: '/candidates', paging: 'page', records: 'data',
      params: { 'filter[updated_at][gt]': { in: 'query', type: 'string', description: 'Only those updated after this time.' },
        ...size },
      result: { data: [candidate] } },
    'candidates.get': { docs: `${ref}/get-candidate`, path: '/candidates/{id}', notFound: 'null', params: id,
      result: { data: candidate } },
    'applications.list': { docs: `${ref}/get-applications`, path: '/applications', paging: 'page', records: 'data',
      params: { 'filter[job_id]': { in: 'query', type: 'string' }, 'filter[candidate_id]': { in: 'query', type: 'string' },
        'filter[stage_id]': { in: 'query', type: 'string' }, ...size },
      result: { data: [{ id: 'string', 'attributes?': { 'candidate_id?': 'integer', 'job_id?': 'integer',
        'stage_id?': 'integer', 'hired_at?': 'string', 'rejected_at?': 'string', 'created_at?': 'string',
        'updated_at?': 'string' } }] } },
    'hiringWorkflows.list': { docs: `${ref}/get-hiring-workflows`, path: '/hiring_workflows', paging: 'page', records: 'data',
      params: size,
      result: { data: [{ id: 'string', 'attributes?': { 'name?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } }] } },
    'users.list': { docs: `${ref}/get-users`, path: '/users', paging: 'page', records: 'data', params: size,
      result: { data: [{ id: 'string', 'attributes?': { 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string',
        'created_at?': 'string', 'updated_at?': 'string' } }] } },
  },
});
