import { defineProvider } from '../catalogue.js';
import { pathStr, queryStr } from '../catalogue-helpers.js';
const job = { id: 'string', 'attributes?': { 'title?': 'string', 'status?': 'string', 'visibility?': 'string', 'opened_at?': 'string', 'closed_at?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } } as const;
const candidate = { id: 'string', 'attributes?': { 'first_name?': 'string', 'last_name?': 'string', 'full_name?': 'string', 'email?': 'string', 'phone?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } } as const;
const size = { 'page[size]': { in: 'query', type: 'integer', description: '100 by default, 1000 at most.' } } as const;
const id = { id: pathStr } as const;
const ref = 'https://developers.pinpointhq.com/reference';
export const pinpoint = defineProvider({
  id: 'pinpoint', name: 'Pinpoint', docs: 'https://developers.pinpointhq.com/docs/authentication', categories: ['hr'],
  fields: [{ name: 'subdomain', title: 'Subdomain', help: 'The subdomain you see when you sign in to Pinpoint: the acme of acme.pinpointhq.com.' }, { name: 'vendorName', title: 'Vendor name', help: 'The name of the app calling Pinpoint for the company (Pinpoint asks third parties to send it on every request), such as awesome-hris.' }, { name: 'apiKey', title: 'API key', secret: true, help: 'From Settings > API & Webhooks > API Keys in Pinpoint, with the Pinpoint API toggle on: a key with Read on jobs, candidates, applications, hiring workflows and users.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: { baseUrl: 'https://{subdomain}.pinpointhq.com/api/v1', host: '*.pinpointhq.com', headers: { 'x-vendor-name': '{vendorName}' }, retry: { onlyStated: true, wait: { header: 'ratelimit-reset', unit: 'epochSeconds' } } },
  errors: { detail: 'errors.0.code' },
  identify: { request: { path: '/jobs', query: { 'page[size]': '1' } } },
  webhook: { kind: 'hmac', header: 'pinpoint-hmac-sha256', encoding: 'base64' },
  paging: { page: { kind: 'page', send: { query: 'page[number]' }, list: 'data' } },
  operations: {
    'jobs.list': { docs: `${ref}/get-jobs`, path: '/jobs', paging: 'page', records: 'data', params: size, result: { data: [job] } },
    'jobs.get': { docs: `${ref}/get-job`, path: '/jobs/{id}', notFound: 'null', params: id, result: { data: job } },
    'candidates.list': { docs: `${ref}/get-candidates`, path: '/candidates', paging: 'page', records: 'data', params: { 'filter[updated_at][gt]': { in: 'query', type: 'string', description: 'Only those updated after this time.' }, ...size }, result: { data: [candidate] } },
    'candidates.get': { docs: `${ref}/get-candidate`, path: '/candidates/{id}', notFound: 'null', params: id, result: { data: candidate } },
    'applications.list': { docs: `${ref}/get-applications`, path: '/applications', paging: 'page', records: 'data', params: { 'filter[job_id]': queryStr, 'filter[candidate_id]': queryStr, 'filter[stage_id]': queryStr, ...size }, result: { data: [{ id: 'string', 'attributes?': { 'candidate_id?': 'integer', 'job_id?': 'integer', 'stage_id?': 'integer', 'hired_at?': 'string', 'rejected_at?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } }] } },
    'hiringWorkflows.list': { docs: `${ref}/get-hiring-workflows`, path: '/hiring_workflows', paging: 'page', records: 'data', params: size, result: { data: [{ id: 'string', 'attributes?': { 'name?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } }] } },
    'users.list': { docs: `${ref}/get-users`, path: '/users', paging: 'page', records: 'data', params: size, result: { data: [{ id: 'string', 'attributes?': { 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } }] } },
  },
});
