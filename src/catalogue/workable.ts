import { defineProvider } from '../catalogue.js';
import { pathStr, queryStr } from '../catalogue-helpers.js';
const ref = 'https://workable.readme.io/reference';
const page = { limit: { in: 'query', type: 'integer', description: 'Per page; 50 by default where stated.' }, since_id: { in: 'query', type: 'string', description: 'Records with an id greater than or equal to this one.' } } as const;
const paging = { 'paging?': { 'next?': 'string' } } as const;
const job = { id: 'string', 'title?': 'string', 'full_title?': 'string', 'shortcode?': 'string', 'state?': 'string', 'department?': 'string', 'url?': 'string', 'created_at?': 'string' } as const;
const candidate = { id: 'string', 'name?': 'string', 'firstname?': 'string', 'lastname?': 'string', 'email?': 'string', 'stage?': 'string', 'job?': { 'shortcode?': 'string', 'title?': 'string' }, 'updated_at?': 'string' } as const;
export const workable = defineProvider({
  id: 'workable', name: 'Workable', docs: `${ref}/generate-an-access-token`, categories: ['hr'],
  fields: [{ name: 'subdomain', title: 'Account subdomain', help: 'Your account\'s subdomain, from the company profile settings: the part before .workable.com.' }, { name: 'accessToken', title: 'API access token', secret: true, help: 'From Integrations, Generate new token, with r_jobs, r_candidates and w_candidates. r_employees, which reads confidential employee data, is not needed.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{subdomain}.workable.com/spi/v3', host: '*.workable.com', retry: { defaultWaitMs: 10000 } },
  identify: { request: { path: '/stages' } },
  operations: {
    'jobs.list': { docs: `${ref}/jobs`, path: '/jobs', params: { state: { in: 'query', type: 'string', enum: ['draft', 'published', 'archived', 'closed'] }, ...page }, result: { jobs: [job], ...paging } },
    'jobs.get': { docs: `${ref}/jobsshortcode`, path: '/jobs/{shortcode}', notFound: 'null', params: { shortcode: pathStr }, result: job },
    'candidates.list': { docs: `${ref}/job-candidates-index`, path: '/candidates', params: { shortcode: { in: 'query', type: 'string', description: 'A job\'s shortcode.' }, stage: { in: 'query', type: 'string', description: 'A stage slug, from stages.list.' }, email: queryStr, ...page }, result: { candidates: [candidate], ...paging } },
    'candidates.get': { docs: `${ref}/job-candidates-show`, path: '/candidates/{id}', notFound: 'null', params: { id: pathStr }, result: { candidate } },
    'candidates.create': { docs: `${ref}/job-candidates-create`, method: 'POST', path: '/jobs/{shortcode}/candidates', kind: 'write', params: { shortcode: pathStr, sourced: { in: 'body', type: true, required: true }, candidate: { in: 'body', type: { 'name?': 'string', 'firstname?': 'string', 'lastname?': 'string', email: 'string', 'headline?': 'string', 'summary?': 'string', 'tags?': ['string'] }, required: true } }, anyOf: [['candidate.name'], ['candidate.firstname', 'candidate.lastname']], result: { candidate } },
    'stages.list': { docs: `${ref}/stages`, path: '/stages', result: { stages: [{ slug: 'string', 'name?': 'string', 'kind?': 'string', 'position?': 'integer' }] } },
    'members.list': { docs: `${ref}/members`, path: '/members', params: { email: queryStr, role: { in: 'query', type: 'string', enum: ['simple', 'admin', 'reviewer'] }, status: { in: 'query', type: 'string', enum: ['active', 'inactive', 'all'], description: 'active by default.' }, ...page }, result: { members: [{ id: 'string', 'name?': 'string', 'headline?': 'string', 'email?': 'string', 'role?': 'string', 'active?': 'boolean' }], ...paging } },
  },
});
