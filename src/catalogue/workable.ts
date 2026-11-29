import { defineProvider } from '../catalogue.js';

/** Workable (SPI v3) on an account's API access token, scoped when it is made. It can also read candidates' addresses,
 * phone numbers and offers (with `r_employees`, employee data), and `w_candidates` also updates, moves, disqualifies,
 * copies, relocates, rates and tags candidates; the entry declares none of it. A 429 waits out the 10-second interval:
 * https://workable.readme.io/reference/rate-limits */
const ref = 'https://workable.readme.io/reference';
const page = { limit: { in: 'query', type: 'integer', description: 'Per page; 50 by default where stated.' },
  since_id: { in: 'query', type: 'string', description: 'Records with an id greater than or equal to this one.' } } as const;
const paging = { 'paging?': { 'next?': 'string' } } as const;
const job = { id: 'string', 'title?': 'string', 'full_title?': 'string', 'shortcode?': 'string', 'state?': 'string',
  'department?': 'string', 'url?': 'string', 'created_at?': 'string' } as const;
const candidate = { id: 'string', 'name?': 'string', 'firstname?': 'string', 'lastname?': 'string', 'email?': 'string',
  'stage?': 'string', 'job?': { 'shortcode?': 'string', 'title?': 'string' }, 'updated_at?': 'string' } as const;

export const workable = defineProvider({
  id: 'workable', name: 'Workable', docs: `${ref}/generate-an-access-token`,
  categories: ['hr'],
  fields: [{ name: 'subdomain', title: 'Account subdomain',
    help: 'Your account\'s subdomain, from the company profile settings: the part before .workable.com.' },
  { name: 'accessToken', title: 'API access token', secret: true,
    help: 'From Integrations, Generate new token, with r_jobs, r_candidates and w_candidates (or w_comments for comments alone). r_employees, which reads confidential employee data, is not needed.' }],
  // Third parties that borrow account tokens are "legacy partners" to the rate-limit page; no page bars them.
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{subdomain}.workable.com/spi/v3', host: '*.workable.com',
    retry: { defaultWaitMs: 10_000 } },
  // The account is read on another host (workable.com): a credential check on the stages read.
  identify: { request: { path: '/stages' } },
  // Lists answer one page: their next link names another Workable host. Webhooks state no digest encoding, so none is
  // declared: https://workable.readme.io/reference/webhook-subscriptions-candidates-employees
  operations: {
    'jobs.list': { docs: `${ref}/jobs`, path: '/jobs',
      params: { state: { in: 'query', type: 'string', enum: ['draft', 'published', 'archived', 'closed'] }, ...page },
      result: { jobs: [job], ...paging } },
    'jobs.get': { docs: `${ref}/jobsshortcode`, path: '/jobs/{shortcode}', notFound: 'null',
      params: { shortcode: { in: 'path', type: 'string', required: true } }, result: job },
    'candidates.list': { docs: `${ref}/job-candidates-index`, path: '/candidates',
      params: { shortcode: { in: 'query', type: 'string', description: 'A job\'s shortcode.' },
        stage: { in: 'query', type: 'string', description: 'A stage slug, from stages.list.' },
        email: { in: 'query', type: 'string' }, ...page },
      result: { candidates: [candidate], ...paging } },
    'candidates.get': { docs: `${ref}/job-candidates-show`, path: '/candidates/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: { candidate } },
    // Adds a candidate to a job as uploaded by the account (`sourced: true`), in its sourced stage, so Workable sends
    // the candidate no thank-you email.
    'candidates.create': { docs: `${ref}/job-candidates-create`, method: 'POST', path: '/jobs/{shortcode}/candidates', kind: 'write',
      params: { shortcode: { in: 'path', type: 'string', required: true }, sourced: { in: 'body', type: true, required: true },
        candidate: { in: 'body', type: { 'name?': 'string', 'firstname?': 'string', 'lastname?': 'string', email: 'string',
          'headline?': 'string', 'summary?': 'string', 'tags?': ['string'] }, required: true } },
      anyOf: [['candidate.name'], ['candidate.firstname', 'candidate.lastname']],
      result: { candidate } },
    'stages.list': { docs: `${ref}/stages`, path: '/stages',
      result: { stages: [{ slug: 'string', 'name?': 'string', 'kind?': 'string', 'position?': 'integer' }] } },
    'members.list': { docs: `${ref}/members`, path: '/members',
      params: { email: { in: 'query', type: 'string' }, role: { in: 'query', type: 'string', enum: ['simple', 'admin', 'reviewer'] },
        status: { in: 'query', type: 'string', enum: ['active', 'inactive', 'all'], description: 'active by default.' }, ...page },
      result: { members: [{ id: 'string', 'name?': 'string', 'headline?': 'string', 'email?': 'string', 'role?': 'string',
        'active?': 'boolean' }], ...paging } },
    // Posts a comment on a candidate's timeline, seen by the account's admins alone; the page requires the member it
    // is posted for (`member_id`).
    'comments.create': { docs: `${ref}/comment-on-candidate`, method: 'POST', path: '/candidates/{id}/comments', kind: 'write',
      params: { id: { in: 'path', type: 'string', required: true },
        member_id: { in: 'body', type: 'string', required: true, description: 'The member who comments, from members.list.' },
        comment: { in: 'body', type: { body: 'string', policy: ['admin'] }, required: true } } },
  },
});
