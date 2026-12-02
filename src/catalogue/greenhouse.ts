import { defineProvider } from '../catalogue.js';

/** Greenhouse (Harvest v3): OAuth 2 for partners, whose client Greenhouse issues after a signed partnership agreement
 * (https://harvestdocs.greenhouse.io/docs/harvest-partner-oauth). The client-credentials token, on the same scopes,
 * reaches what the OAuth 2 help names; the entry declares none of that data.
 * A 429 states its wait in `Retry-After`: https://harvestdocs.greenhouse.io/docs/api-rate-limiting */
const ref = 'https://harvestdocs.greenhouse.io/reference';
const perPage = { per_page: { in: 'query', type: 'integer', description: '100 by default, at most 500.' } } as const;
const scopes = ['harvest:jobs:list', 'harvest:candidates:list', 'harvest:applications:list',
  'harvest:job_interview_stages:list', 'harvest:users:list', 'harvest:notes:create'];
const job = { id: 'integer', 'name?': 'string', 'status?': 'string', 'department_id?': 'integer', 'opened_at?': 'string',
  'closed_at?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;

export const greenhouse = defineProvider({
  id: 'greenhouse', name: 'Greenhouse', docs: 'https://harvestdocs.greenhouse.io/docs/authentication',
  categories: ['hr'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.greenhouse.io/authorize', tokenUrl: 'https://auth.greenhouse.io/token',
    clientAuth: 'basic', authorizeParams: { response_type: 'code' },
    help: "Its list calls work only when a Site Admin authorizes it. It can also read candidates' postal addresses, home ones included, phone numbers and custom fields, and applications' answers and custom fields; custom fields can hold salaries and other compensation." },
  { kind: 'token', request: { url: 'https://auth.greenhouse.io/token', body: { grant_type: 'client_credentials', sub: '{userId}' },
    basic: ['{clientId}', '{clientSecret}'] },
  fields: [{ name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true,
    help: `For your own Greenhouse account: API Credentials, Create new API credentials, Harvest V3 (OAuth), with the scopes ${scopes.join(', ')}.` },
  { name: 'userId', title: 'User ID',
    help: 'The numeric id of the Greenhouse user the token acts as, from that user\'s page URL. List calls need a Site Admin.' }] }],
  scopes: { default: scopes },
  // RFC 7009, the refresh token first (§2.1), at the server's `revocation_endpoint`:
  // https://auth.greenhouse.io/.well-known/oauth-authorization-server
  revoke: { url: 'https://auth.greenhouse.io/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://harvest.greenhouse.io/v3', retry: { onlyStated: true } },
  // No endpoint names the organization: a credential check on the smallest jobs read.
  identify: { request: { path: '/jobs', query: { per_page: '1' } } },
  paging: { link: { kind: 'linkHeader' } },
  // `sha256 ` and the hex HMAC-SHA256 of the raw body, keyed with the webhook's secret key; its only id is an unsigned
  // header. A delivery may hold, whole, a candidate's home address and phone numbers, salary custom fields
  // ("current_salary", "desired_salary", "salary"), résumé and offer-letter links and an offer's compensation fields:
  // https://docs.greenhouse.io/webhooks.html
  webhook: { kind: 'hmac', header: 'signature', prefix: 'sha256 ' },
  operations: {
    'jobs.list': { docs: `${ref}/get_v3-jobs`, path: '/jobs', paging: 'link',
      params: { status: { in: 'query', type: 'string', enum: ['open', 'draft', 'closed'] }, ...perPage }, result: [job] },
    'candidates.list': { docs: `${ref}/get_v3-candidates`, path: '/candidates', paging: 'link',
      params: { email: { in: 'query', type: 'string', description: 'Matches any of the candidate\'s addresses, in any case.' },
        ...perPage },
      result: [{ id: 'integer', 'first_name?': 'string', 'last_name?': 'string', 'company?': 'string', 'title?': 'string',
        'email_addresses?': [{ 'value?': 'string', 'type?': 'string' }], 'created_at?': 'string', 'updated_at?': 'string' }] },
    'applications.list': { docs: `${ref}/get_v3-applications`, path: '/applications', paging: 'link',
      params: { candidate_ids: { in: 'query', type: 'string', description: 'Comma-separated candidate ids.' },
        job_ids: { in: 'query', type: 'string', description: 'Comma-separated job ids.' },
        status: { in: 'query', type: 'string', enum: ['rejected', 'hired', 'converted', 'in_process', 'active'] }, ...perPage },
      result: [{ id: 'integer', 'candidate_id?': 'integer', 'job_id?': 'integer', 'status?': 'string', 'stage_name?': 'string',
        'prospect?': 'boolean', 'created_at?': 'string', 'updated_at?': 'string' }] },
    'jobInterviewStages.list': { docs: `${ref}/get_v3-job-interview-stages`, path: '/job_interview_stages', paging: 'link',
      params: { job_ids: { in: 'query', type: 'string', description: 'Comma-separated job ids.' }, ...perPage },
      result: [{ id: 'integer', 'job_id?': 'integer', 'name?': 'string', 'sort_order?': 'integer', 'active?': 'boolean',
        'created_at?': 'string', 'updated_at?': 'string' }] },
    'users.list': { docs: `${ref}/get_v3-users`, path: '/users', paging: 'link', params: perPage,
      result: [{ id: 'integer', 'name?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'primary_email?': 'string',
        'job_title?': 'string', 'deactivated?': 'boolean', 'updated_at?': 'string' }] },
    // Adds a note to a candidate's Notes tab, seen only by Greenhouse users who may see private notes, never the
    // candidate; the signed-in user is recorded as its author.
    'notes.create': { docs: `${ref}/post_v3-notes`, method: 'POST', path: '/notes', kind: 'write',
      params: { candidate_id: { in: 'body', type: 'integer', required: true }, body: { in: 'body', type: 'string', required: true },
        note_type: { in: 'body', type: 'NOTE', required: true },
        visibility: { in: 'body', type: 'private', required: true, description: 'Users with the "see private notes" permission.' },
        application_id: { in: 'body', type: 'integer', description: 'Leave out for a note on the candidate alone.' } },
      result: { id: 'integer', 'candidate_id?': 'integer', 'application_id?': 'integer', 'type?': 'string', 'visibility?': 'string',
        'user_id?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' } },
  },
});
