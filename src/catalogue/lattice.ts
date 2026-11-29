import { defineProvider } from '../catalogue.js';

/** The two data residency hosts: https://developers.lattice.com/docs/base-url-1.md */
const hosts = ['api.latticehq.com', 'api.emea.latticehq.com'] as const;

/** Lattice: an API key as Bearer, with its creator's privileges; it also reads dates of birth, gender, review answers
 * and feedback text, and the entry declares none. 240 requests a minute, a 429 with Retry-After in seconds:
 * https://developers.lattice.com/docs/rate-limits-1.md */
const ref = { id: 'string' } as const;
const user = { id: 'string', 'name?': 'string', email: 'string', title: 'string', status: 'string', 'department?': ref,
  'manager?': ref, 'createdAt?': 'integer' } as const;
const goal = { id: 'string', name: 'string', state: 'string', 'status?': 'string', goalType: 'string', dueDate: 'string',
  'parentGoal?': ref, updatedAt: 'integer' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '1 to 100, 10 by default.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const docs = 'https://developers.lattice.com/reference';

export const lattice = defineProvider({
  id: 'lattice', name: 'Lattice', docs: 'https://developers.lattice.com/docs/authentication-1.md',
  categories: ['hr'],
  fields: [{ name: 'apiHost', title: 'Data residency', choices: hosts,
    help: 'Where the company\'s data is kept: api.latticehq.com in the US, api.emea.latticehq.com in EMEA.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'From the Lattice admin dashboard. A key has the privileges of the user who created it.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{apiHost}/v1', host: hosts, retry: {} },
  identify: { request: { path: '/me' }, id: 'id', name: ['name', 'email'] },
  // Lists page on `startingAfter` until `hasMore` is false: https://developers.lattice.com/docs/pagination-1.md
  paging: { cursor: { kind: 'cursor', next: 'endingCursor', more: 'hasMore', send: { query: 'startingAfter' } } },
  operations: {
    'users.list': { docs: `${docs}/api_users.md`, path: '/users', paging: 'cursor', records: 'data',
      params: { status: { in: 'query', type: 'string', enum: ['ACTIVE', 'INVITED', 'CREATED', 'DEACTIVATED', 'NULL'],
        description: 'Active users by default; `NULL` for every status.' }, ...limit },
      result: { data: [user] } },
    'users.get': { docs: `${docs}/api_user-1.md`, path: '/user/{id}', notFound: 'null', params: id, result: user },
    'departments.list': { docs: `${docs}/api_departments.md`, path: '/departments', paging: 'cursor', records: 'data',
      params: limit, result: { data: [{ id: 'string', name: 'string', createdAt: 'integer' }] } },
    'goals.list': { docs: `${docs}/api_goals.md`, path: '/goals', paging: 'cursor', records: 'data',
      params: { state: { in: 'query', type: 'string', enum: ['Draft', 'Active', 'Ended', 'Archived'] }, ...limit },
      result: { data: [goal] } },
    'goals.get': { docs: `${docs}/api_goal.md`, path: '/goal/{id}', notFound: 'null', params: id, result: goal },
    'reviewCycles.list': { docs: `${docs}/api_reviewcycles.md`, path: '/reviewCycles', paging: 'cursor', records: 'data',
      params: limit, result: { data: [{ id: 'string', name: 'string', stage: 'string', 'reviewsStartedAt?': 'integer',
        'reviewsEndedAt?': 'integer', createdAt: 'integer', updatedAt: 'integer' }] } },
    // A review's response is left out: the reviewer's words, null where the key's user may not see them.
    'reviews.list': { docs: `${docs}/api_reviewcycle_reviews.md`, path: '/reviewCycle/{id}/reviews', paging: 'cursor',
      records: 'data', params: { ...id, ...limit },
      result: { data: [{ id: 'string', reviewee: ref, reviewer: ref, question: ref, reviewType: 'string',
        'submittedAt?': 'integer', 'declinedAt?': 'integer' }] } },
    // Each feedback's text is left out; `isPublic` says whether anyone in the company can read it.
    'feedbacks.list': { docs: `${docs}/api_feedbacks.md`, path: '/feedbacks', paging: 'cursor', records: 'data',
      params: { onlyPublic: { in: 'query', type: 'boolean' }, ...limit },
      result: { data: [{ id: 'string', author: ref, 'competency?': ref, 'visibility?': 'string', isPublic: 'boolean',
        createdAt: 'integer' }] } },
  },
});
