import { defineProvider } from '../catalogue.js';
import { pathStr, queryStr } from '../catalogue-helpers.js';
const ref = 'https://developers.lattice.com/reference';
const hosts = ['api.latticehq.com', 'api.emea.latticehq.com'] as const;
const link = { id: 'string' } as const;
const user = { id: 'string', 'name?': 'string', email: 'string', title: 'string', status: 'string', 'department?': link, 'manager?': link, 'createdAt?': 'integer' } as const;
const goal = { id: 'string', name: 'string', state: 'string', 'status?': 'string', goalType: 'string', isPrivate: 'boolean', dueDate: 'string', updatedAt: 'integer' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '1 to 100, 10 by default.' } } as const;
const id = { id: pathStr } as const;
export const lattice = defineProvider({
  id: 'lattice', name: 'Lattice', docs: 'https://developers.lattice.com/docs/authentication-1.md', categories: ['hr'],
  fields: [{ name: 'apiHost', title: 'Data residency', choices: hosts, help: "Your company's data residency: the US (api.latticehq.com) or EMEA (api.emea.latticehq.com)." }, { name: 'apiKey', title: 'API key', secret: true, help: "For your own Lattice account: Lattice's API Terms of Use license the key for integrations within your "
    + "company's own tech stack; another company's app may hold it only with Lattice's written authorization or for "
    + 'an integration Lattice has approved, and the Talent API documents no other sign-in. A Lattice admin generates '
    + 'the key under Admin, Platform, API keys. It carries the privileges of the user who created it and stops '
    + 'working once that user is no longer active. It can read every object the Talent API lists (users with their '
    + 'birth dates and gender, custom attributes, reviews with their ratings and comments, feedback with its text, '
    + 'updates, tasks and goals), and it can create and update goals and post goal progress updates.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{apiHost}/v1', host: hosts, retry: {} },
  identify: { request: { path: '/me' }, id: 'id', name: ['name', 'email'] },
  paging: { cursor: { kind: 'cursor', next: 'endingCursor', more: 'hasMore', send: { query: 'startingAfter' } } },
  operations: {
    'users.list': { docs: `${ref}/api_users.md`, path: '/users', paging: 'cursor', records: 'data', params: { ...limit, status: { in: 'query', type: 'string', enum: ['ACTIVE', 'INVITED', 'CREATED', 'DEACTIVATED', 'NULL'], description: 'Active users by default; NULL for every status.' } }, result: { data: [user] } },
    'users.get': { docs: `${ref}/api_user-1.md`, path: '/user/{id}', notFound: 'null', params: id, result: user },
    'departments.list': { docs: `${ref}/api_departments.md`, path: '/departments', paging: 'cursor', records: 'data', params: limit, result: { data: [{ id: 'string', name: 'string', createdAt: 'integer' }] } },
    'reviewCycles.list': { docs: `${ref}/api_reviewcycles.md`, path: '/reviewCycles', paging: 'cursor', records: 'data', params: { ...limit, recurringReviewCycleRuleId: queryStr }, result: { data: [{ id: 'string', name: 'string', stage: 'string', 'reviewsStartedAt?': 'integer', 'reviewsEndedAt?': 'integer', createdAt: 'integer', updatedAt: 'integer' }] } },
    'reviews.list': { docs: `${ref}/api_reviewcycle_reviews.md`, path: '/reviewCycle/{id}/reviews', paging: 'cursor', records: 'data', params: { ...id, ...limit, orderDirection: { in: 'query', type: 'string', enum: ['asc', 'desc'] } }, result: { data: [{ id: 'string', reviewee: link, reviewer: link, question: link, reviewType: 'string', 'submittedAt?': 'integer', 'declinedAt?': 'integer' }] } },
    'goals.list': { docs: `${ref}/api_goals.md`, path: '/goals', paging: 'cursor', records: 'data', params: { ...limit, state: { in: 'query', type: 'string', enum: ['Draft', 'Active', 'Ended', 'Archived'] } }, result: { data: [goal] } },
    'goals.get': { docs: `${ref}/api_goal.md`, path: '/goal/{id}', notFound: 'null', params: id, result: goal },
    'feedbacks.list': { docs: `${ref}/api_feedbacks.md`, path: '/feedbacks?onlyPublic=true', paging: 'cursor', records: 'data', params: limit, result: { data: [{ id: 'string', author: link, isPublic: 'boolean', 'visibility?': 'string', createdAt: 'integer' }] } },
  },
});
