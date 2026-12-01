import { defineProvider } from '../catalogue.js';

/** Lattice (Talent API): an admin's API key, acting with the privileges of the user who made it; its API Terms of Use:
 * https://legal.lattice.com/#api-terms It can also read birth dates, gender, review ratings and comments, and
 * feedback text, none declared. Lattice documents no webhooks. 240 requests a minute; a 429 states its `Retry-After`
 * in seconds: https://developers.lattice.com/docs/rate-limits-1.md */
const ref = 'https://developers.lattice.com/reference';
/** The US and EMEA hosts, by the company's data residency (https://developers.lattice.com/docs/base-url-1.md). */
const hosts = ['api.latticehq.com', 'api.emea.latticehq.com'] as const;
const link = { id: 'string' } as const;
const user = { id: 'string', 'name?': 'string', email: 'string', title: 'string', status: 'string',
  'department?': link, 'manager?': link, 'createdAt?': 'integer' } as const;
// A goal, a private one too (`isPrivate`), its name included: an admin's key reads every goal.
const goal = { id: 'string', name: 'string', state: 'string', 'status?': 'string', goalType: 'string',
  isPrivate: 'boolean', dueDate: 'string', updatedAt: 'integer' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '1 to 100, 10 by default.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;

export const lattice = defineProvider({
  id: 'lattice', name: 'Lattice', docs: 'https://developers.lattice.com/docs/authentication-1.md',
  categories: ['hr'],
  fields: [{ name: 'apiHost', title: 'Data residency', choices: hosts,
    help: "Your company's data residency: the US (api.latticehq.com) or EMEA (api.emea.latticehq.com)." },
  { name: 'apiKey', title: 'API key', secret: true,
    help: "For your own Lattice account: Lattice's API Terms of Use license the key for integrations within your "
      + "company's own tech stack; another company's app may hold it only with Lattice's written authorization or for "
      + 'an integration Lattice has approved, and the Talent API documents no other sign-in. A Lattice admin generates '
      + 'the key under Admin, Platform, API keys. It carries the privileges of the user who created it and stops '
      + 'working once that user is no longer active. It can read every object the Talent API lists (users with their '
      + 'birth dates and gender, custom attributes, reviews with their ratings and comments, feedback with its text, '
      + 'updates, tasks and goals), and it can create and update goals and post goal progress updates.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{apiHost}/v1', host: hosts, retry: {} },
  // The key's own user: no endpoint names the company.
  identify: { request: { path: '/me' }, id: 'id', name: ['name', 'email'] },
  paging: { cursor: { kind: 'cursor', next: 'endingCursor', more: 'hasMore', send: { query: 'startingAfter' } } },
  operations: {
    // Returns personal data: each user's name and email.
    'users.list': { docs: `${ref}/api_users.md`, path: '/users', paging: 'cursor', records: 'data',
      params: { ...limit, status: { in: 'query', type: 'string',
        enum: ['ACTIVE', 'INVITED', 'CREATED', 'DEACTIVATED', 'NULL'],
        description: 'Active users by default; NULL for every status.' } },
      result: { data: [user] } },
    // Returns personal data: the user's name and email.
    'users.get': { docs: `${ref}/api_user-1.md`, path: '/user/{id}', notFound: 'null', params: id, result: user },
    'departments.list': { docs: `${ref}/api_departments.md`, path: '/departments', paging: 'cursor',
      records: 'data', params: limit, result: { data: [{ id: 'string', name: 'string', createdAt: 'integer' }] } },
    'reviewCycles.list': { docs: `${ref}/api_reviewcycles.md`, path: '/reviewCycles', paging: 'cursor',
      records: 'data', params: { ...limit, recurringReviewCycleRuleId: { in: 'query', type: 'string' } },
      result: { data: [{ id: 'string', name: 'string', stage: 'string', 'reviewsStartedAt?': 'integer',
        'reviewsEndedAt?': 'integer', createdAt: 'integer', updatedAt: 'integer' }] } },
    // Each review request's people and question as ids; its response (a rating, a comment) is left out.
    'reviews.list': { docs: `${ref}/api_reviewcycle_reviews.md`, path: '/reviewCycle/{id}/reviews',
      paging: 'cursor', records: 'data',
      params: { ...id, ...limit, orderDirection: { in: 'query', type: 'string', enum: ['asc', 'desc'] } },
      result: { data: [{ id: 'string', reviewee: link, reviewer: link, question: link, reviewType: 'string',
        'submittedAt?': 'integer', 'declinedAt?': 'integer' }] } },
    'goals.list': { docs: `${ref}/api_goals.md`, path: '/goals', paging: 'cursor', records: 'data',
      params: { ...limit, state: { in: 'query', type: 'string', enum: ['Draft', 'Active', 'Ended', 'Archived'] } },
      result: { data: [goal] } },
    'goals.get': { docs: `${ref}/api_goal.md`, path: '/goal/{id}', notFound: 'null', params: id, result: goal },
    // Newest first, public feedback only (`onlyPublic=true`); its text is left out.
    'feedbacks.list': { docs: `${ref}/api_feedbacks.md`, path: '/feedbacks?onlyPublic=true', paging: 'cursor',
      records: 'data', params: limit,
      result: { data: [{ id: 'string', author: link, isPublic: 'boolean', 'visibility?': 'string',
        createdAt: 'integer' }] } },
  },
});
