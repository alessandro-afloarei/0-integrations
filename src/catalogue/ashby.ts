import { defineProvider } from '../catalogue.js';
import { bodyInt, bodyReq } from '../catalogue-helpers.js';
const ref = 'https://developers.ashbyhq.com/reference';
const page = { limit: { in: 'body', type: 'integer', description: '100 at most.' } } as const;
const candidate = { id: 'string', 'name?': 'string', 'primaryEmailAddress?': { 'value?': 'string' }, 'position?': 'string', 'company?': 'string', 'profileUrl?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const job = { id: 'string', 'title?': 'string', 'status?': 'string', 'departmentId?': 'string', 'locationId?': 'string', 'defaultInterviewPlanId?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
export const ashby = defineProvider({
  id: 'ashby', name: 'Ashby', docs: 'https://developers.ashbyhq.com/reference/authentication', categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'An API key from Admin > Integrations > API Credentials in Ashby, made by an Organization Admin (the Foundations, '
    + 'Plus, Legacy Plus and Enterprise plans), with read access to API Keys, Jobs, Candidates, Interviews and '
    + 'Organization, write access to Candidates, and "Allow access to non-offer private fields?" for private notes.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  http: { baseUrl: 'https://api.ashbyhq.com', headers: { 'content-type': 'application/json', 'ashby-version': '2026-01-01' }, minIntervalMs: 60 },
  errors: { detail: 'errorInfo.code', failed: { path: 'success', equals: false } },
  identify: { request: { method: 'POST', path: '/apiKey.info', json: true } },
  paging: { cursor: { kind: 'cursor', next: 'nextCursor', more: 'moreDataAvailable', send: { body: 'cursor' } } },
  webhook: { kind: 'hmac', header: 'ashby-signature', prefix: 'sha256=' },
  operations: {
    'jobs.list': { docs: `${ref}/joblist`, method: 'POST', kind: 'read', path: '/job.list', paging: 'cursor', records: 'results', params: { status: { in: 'body', type: ['string'], description: 'Draft, Open, Closed or Archived.' }, ...page }, result: { results: [job] } },
    'jobs.get': { docs: `${ref}/jobinfo`, method: 'POST', kind: 'read', path: '/job.info', params: { id: bodyReq }, result: { results: job } },
    'candidates.list': { docs: `${ref}/candidatelist`, method: 'POST', kind: 'read', path: '/candidate.list', paging: 'cursor', records: 'results', params: page, result: { results: [candidate] } },
    'candidates.get': { docs: `${ref}/candidateinfo`, method: 'POST', kind: 'read', path: '/candidate.info', params: { id: bodyReq }, result: { results: candidate } },
    'applications.list': { docs: `${ref}/applicationlist`, method: 'POST', kind: 'read', path: '/application.list', paging: 'cursor', records: 'results', params: { jobId: { in: 'body', type: 'string', description: 'Only the applications for this job.' }, status: { in: 'body', type: 'string', enum: ['Hired', 'Archived', 'Active', 'Lead'] }, limit: bodyInt }, result: { results: [{ id: 'string', 'status?': 'string', 'candidate?': { 'id?': 'string', 'name?': 'string' }, 'job?': { 'id?': 'string', 'title?': 'string' }, 'currentInterviewStage?': { 'id?': 'string', 'title?': 'string' }, 'createdAt?': 'string', 'updatedAt?': 'string' }] } },
    'interviewPlans.list': { docs: `${ref}/interviewplanlist`, method: 'POST', kind: 'read', path: '/interviewPlan.list', paging: 'cursor', records: 'results', params: page, result: { results: [{ id: 'string', 'title?': 'string', 'isArchived?': 'boolean', 'createdAt?': 'string', 'updatedAt?': 'string' }] } },
    'interviewStages.list': { docs: `${ref}/interviewstagelist`, method: 'POST', kind: 'read', path: '/interviewStage.list', params: { interviewPlanId: bodyReq }, result: { results: [{ id: 'string', 'title?': 'string', 'type?': 'string', 'interviewPlanId?': 'string', 'orderInInterviewPlan?': 'integer' }] } },
    'users.list': { docs: `${ref}/userlist`, method: 'POST', kind: 'read', path: '/user.list', paging: 'cursor', records: 'results', params: page, result: { results: [{ id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'email?': 'string', 'globalRole?': 'string', 'isEnabled?': 'boolean', 'updatedAt?': 'string' }] } },
    'notes.create': { docs: `${ref}/candidatecreatenote`, method: 'POST', path: '/candidate.createNote', kind: 'write', params: { candidateId: bodyReq, note: bodyReq, isPrivate: { in: 'body', type: true, required: true }, sendNotifications: { in: 'body', type: false, required: true } }, result: { results: { id: 'string', 'createdAt?': 'string', 'isPrivate?': 'boolean', 'content?': 'string' } } },
  },
});
