import { defineProvider } from '../catalogue.js';

/** The EU and US hosts: https://360learning.readme.io/docs/step-2-create-an-access-token.md */
const hosts = ['app.360learning.com', 'app.us.360learning.com'] as const;

/** 360Learning: a client ID and secret buy an hour's token; calls run with platform admin rights within the
 * credential's scopes, and also read phone numbers and profile notes, which the entry declares none of. A 429 is
 * per company, retried after a second: https://360learning.readme.io/docs/copy-of-rate-limiting-errors.md */
const user = { _id: 'string', status: 'string', lang: 'string', 'mail?': 'string', 'firstName?': 'string',
  'lastName?': 'string', 'job?': 'string', 'primaryGroupId?': 'string' } as const;
const course = { _id: 'string', name: 'string', status: 'string', type: 'string', groupId: 'string', authorId: 'string',
  createdAt: 'string', modifiedAt: 'string' } as const;
const published = { 'status[eq]': { in: 'query', type: 'string', description: '`archived` or `published`.' } } as const;
const ref = 'https://360learning.readme.io/reference';

export const threesixtylearning = defineProvider({
  id: 'threesixtylearning', name: '360Learning', docs: 'https://360learning.readme.io/docs/authentication.md',
  categories: ['hr'],
  fields: [{ name: 'region', title: 'Region', choices: hosts,
    help: 'app.360learning.com in the EU, app.us.360learning.com in the US.' },
  { name: 'clientId', title: 'Client ID',
    help: 'API v2 credentials a platform owner or admin creates in Settings, then API v2, with users:read, groups:read, courses:read and paths:read.' },
  { name: 'clientSecret', title: 'Client secret', secret: true }],
  auth: [{ kind: 'token', request: { url: 'https://{region}/api/v2/oauth2/token', json: true,
    body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
  http: { baseUrl: 'https://{region}/api/v2', host: hosts, headers: { '360-api-version': 'v2.0' },
    retry: { defaultWaitMs: 1000 } },
  errors: { detail: 'code' },
  identify: { request: { path: '/groups' } },
  // Svix's scheme; `webhook-id` stays the same on every retry. A delivery can hold a user's name, email, phone and
  // custom field values, and whether a learner passed an assessment:
  // https://360learning.readme.io/docs/event-payload-and-headers.md
  // https://360learning.readme.io/reference/webhookuserupdated.md
  // https://360learning.readme.io/reference/webhookuserassessmentcorrected.md
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
  // A `Link` header names the next page until the last: https://360learning.readme.io/docs/pagination.md
  paging: { link: { kind: 'linkHeader' } },
  operations: {
    'users.list': { docs: `${ref}/v2usersgetuserscontroller_getusers.md`, path: '/users', paging: 'link',
      params: { 'mail[eq]': { in: 'query', type: 'string' }, 'status[eq]': { in: 'query', type: 'string',
        description: '`active`, `invited` or `deleted`.' } },
      result: [user] },
    'users.get': { docs: `${ref}/v2usersgetusercontroller_getuser.md`, path: '/users/{userId}', notFound: 'null',
      params: { userId: { in: 'path', type: 'string', required: true } }, result: user },
    'groups.list': { docs: `${ref}/v2groupsgetgroupscontroller_getgroups.md`, path: '/groups', paging: 'link',
      result: [{ _id: 'string', name: 'string', public: 'boolean', 'parentId?': 'string' }] },
    'courses.list': { docs: `${ref}/v2coursesgetcoursescontroller_getcourses.md`, path: '/courses', paging: 'link',
      params: { 'status[eq]': { in: 'query', type: 'string', description: '`archived`, `deleted` or `published`.' } },
      result: [course] },
    'courses.get': { docs: `${ref}/v2coursesgetcoursecontroller_getcourse.md`, path: '/courses/{courseId}',
      notFound: 'null', params: { courseId: { in: 'path', type: 'string', required: true } }, result: course },
    // The paths whose ids `enrollments.list` takes.
    'paths.list': { docs: `${ref}/v2pathsgetpathscontroller_getpaths.md`, path: '/paths', paging: 'link',
      params: published,
      result: [{ _id: 'string', name: 'string', status: 'string', groupId: 'string' }] },
    'enrollments.list': { docs: `${ref}/v2pathsgetenrollmentscontroller_getenrollments.md`,
      path: '/paths/{pathId}/enrollments', paging: 'link',
      params: { pathId: { in: 'path', type: 'string', required: true }, ...published },
      result: [{ _id: 'string', userId: 'string', sessionId: 'string', status: 'string', isSelfEnrolled: 'boolean',
        createdAt: 'string', 'modifiedAt?': 'string', 'archivedAt?': 'string' }] },
  },
});
