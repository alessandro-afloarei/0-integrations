import { defineProvider } from '../catalogue.js';

/** Ashby, applicant tracking: an API key as the Basic user, every call a POST with a JSON body, failures a 200
 * with `success: false`: https://developers.ashbyhq.com/reference/responses. The key can also read offers and their
 * salaries, résumés, survey answers, the IP an application came from and, with the permission private notes need,
 * private field values; none declared. Write access to Candidates also creates, updates, moves and anonymizes them. */
const ref = 'https://developers.ashbyhq.com/reference';
const page = { limit: { in: 'body', type: 'integer', description: '100 at most.' } } as const;
const candidate = { id: 'string', 'name?': 'string', 'primaryEmailAddress?': { 'value?': 'string' }, 'position?': 'string',
  'company?': 'string', 'profileUrl?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const job = { id: 'string', 'title?': 'string', 'status?': 'string', 'departmentId?': 'string', 'locationId?': 'string',
  'defaultInterviewPlanId?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;

export const ashby = defineProvider({
  id: 'ashby', name: 'Ashby', docs: 'https://developers.ashbyhq.com/reference/authentication',
  categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'An API key from Admin > Integrations > API Credentials in Ashby, made by an Organization Admin (the Foundations, '
      + 'Plus, Legacy Plus and Enterprise plans), with read access to API Keys, Jobs, Candidates, Interviews and '
      + 'Organization, write access to Candidates, and "Allow access to non-offer private fields?" for private notes.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  // Every request names the version the reference documents: https://developers.ashbyhq.com/reference/versioning
  // 1000 requests a minute per API key: https://docs.ashbyhq.com/how-do-i-generate-an-api-key
  http: { baseUrl: 'https://api.ashbyhq.com', headers: { 'content-type': 'application/json', 'ashby-version': '2026-01-01' },
    minIntervalMs: 60 },
  errors: { detail: 'errorInfo.code', failed: { path: 'success', equals: false } },
  // No endpoint names the organization: a credential check on the key's own details, which needs API Keys read access.
  identify: { request: { method: 'POST', path: '/apiKey.info', json: true } },
  // The first page posts no cursor; "Continue using `nextCursor` until `moreDataAvailable` is `false`":
  // https://developers.ashbyhq.com/docs/pagination-and-incremental-sync
  paging: { cursor: { kind: 'cursor', next: 'nextCursor', more: 'moreDataAvailable', send: { body: 'cursor' } } },
  // `sha256=` and the hex HMAC-SHA256 of the raw body, keyed with the webhook's secret token. No delivery id: the
  // body's `webhookActionId` "will be the same across retries for a single event", and related webhooks of one event
  // "are generated with the same `webhookActionId`", so an app that dedupes does so on its own reading of both. A
  // delivery may hold, whole, a candidate's email and phone numbers, custom field values, an offer's salary, file
  // handles, survey answers and the IP an application came from:
  // https://developers.ashbyhq.com/docs/authenticating-webhooks
  // https://developers.ashbyhq.com/docs/common-payload-data
  // https://developers.ashbyhq.com/docs/related-webhooks
  webhook: { kind: 'hmac', header: 'ashby-signature', prefix: 'sha256=' },
  operations: {
    'jobs.list': { docs: `${ref}/joblist`, method: 'POST', kind: 'read', path: '/job.list', paging: 'cursor', records: 'results',
      params: { status: { in: 'body', type: ['string'], description: 'Draft, Open, Closed or Archived.' }, ...page },
      result: { results: [job] } },
    'jobs.get': { docs: `${ref}/jobinfo`, method: 'POST', kind: 'read', path: '/job.info',
      params: { id: { in: 'body', type: 'string', required: true } }, result: { results: job } },
    'candidates.list': { docs: `${ref}/candidatelist`, method: 'POST', kind: 'read', path: '/candidate.list', paging: 'cursor',
      records: 'results', params: page, result: { results: [candidate] } },
    'candidates.get': { docs: `${ref}/candidateinfo`, method: 'POST', kind: 'read', path: '/candidate.info',
      params: { id: { in: 'body', type: 'string', required: true } }, result: { results: candidate } },
    'applications.list': { docs: `${ref}/applicationlist`, method: 'POST', kind: 'read', path: '/application.list',
      paging: 'cursor', records: 'results',
      params: { jobId: { in: 'body', type: 'string', description: 'Only the applications for this job.' },
        status: { in: 'body', type: 'string', enum: ['Hired', 'Archived', 'Active', 'Lead'] },
        limit: { in: 'body', type: 'integer' } },
      result: { results: [{ id: 'string', 'status?': 'string', 'candidate?': { 'id?': 'string', 'name?': 'string' },
        'job?': { 'id?': 'string', 'title?': 'string' }, 'currentInterviewStage?': { 'id?': 'string', 'title?': 'string' },
        'createdAt?': 'string', 'updatedAt?': 'string' }] } },
    // The plans an interview stages list is asked for (a job's `defaultInterviewPlanId` names one too).
    'interviewPlans.list': { docs: `${ref}/interviewplanlist`, method: 'POST', kind: 'read', path: '/interviewPlan.list',
      paging: 'cursor', records: 'results', params: page,
      result: { results: [{ id: 'string', 'title?': 'string', 'isArchived?': 'boolean', 'createdAt?': 'string',
        'updatedAt?': 'string' }] } },
    // One page: its request takes no cursor.
    'interviewStages.list': { docs: `${ref}/interviewstagelist`, method: 'POST', kind: 'read', path: '/interviewStage.list',
      params: { interviewPlanId: { in: 'body', type: 'string', required: true } },
      result: { results: [{ id: 'string', 'title?': 'string', 'type?': 'string', 'interviewPlanId?': 'string',
        'orderInInterviewPlan?': 'integer' }] } },
    'users.list': { docs: `${ref}/userlist`, method: 'POST', kind: 'read', path: '/user.list', paging: 'cursor', records: 'results',
      params: page, result: { results: [{ id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'email?': 'string',
        'globalRole?': 'string', 'isEnabled?': 'boolean', 'updatedAt?': 'string' }] } },
    // Adds a private note to a candidate's feed, seen only by Organization Admins and users with Admin Private
    // access, never the candidate, and notifies no one; the key's service account is its author.
    'notes.create': { docs: `${ref}/candidatecreatenote`, method: 'POST', path: '/candidate.createNote', kind: 'write',
      params: { candidateId: { in: 'body', type: 'string', required: true }, note: { in: 'body', type: 'string', required: true },
        isPrivate: { in: 'body', type: true, required: true }, sendNotifications: { in: 'body', type: false, required: true } },
      result: { results: { id: 'string', 'createdAt?': 'string', 'isPrivate?': 'boolean', 'content?': 'string' } } },
  },
});
