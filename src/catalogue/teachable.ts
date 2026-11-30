import { defineProvider } from '../catalogue.js';

/** Teachable: the school's API key in `apiKey`, on the Growth plan or higher; Teachable's terms license the API
 * "solely for your internal business purposes" and bar sharing the key with a third party (9.2):
 * https://www.teachable.com/legal/terms-of-use
 * Its OAuth API signs in a school's user on `/v1/current_user`, another principal. No endpoint names the school: a
 * connection has no account id. The key also reads users' last sign-in IPs, the school's sales and quiz
 * responses; the entry declares none. No rate limit or error code stated. Pages count from 1 to
 * `meta.number_of_pages`; users past the 10,000th need `search_after`:
 * https://docs.teachable.com/docs/pagination.md */
const user = { id: 'integer', email: 'string', 'name?': 'string' } as const;
const course = { id: 'integer', name: 'string', 'heading?': 'string', is_published: 'boolean', 'image_url?': 'string' } as const;
const per = { per: { in: 'query', type: 'integer', description: '20 at most, and by default.' } } as const;
const ref = 'https://docs.teachable.com/reference';

export const teachable = defineProvider({
  id: 'teachable', name: 'Teachable', docs: 'https://docs.teachable.com/docs/authentication.md',
  categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: "For your own Teachable school: Teachable's terms keep the API to your school's internal business use. A school "
      + 'owner creates the key under Settings, then API, on the Growth plan or higher. It can also create and update '
      + "users, enroll and unenroll them, mark lectures complete, and read the school's sales, pricing plans, quiz "
      + "responses and users' last sign-in IPs." }],
  auth: [{ kind: 'key', send: { header: 'apikey' } }],
  http: { baseUrl: 'https://developers.teachable.com' },
  identify: { request: { path: '/v1/courses', query: { per: '1' } } },
  paging: {
    users: { kind: 'page', send: { query: 'page' }, list: 'users', total: { pages: 'meta.number_of_pages' } },
    courses: { kind: 'page', send: { query: 'page' }, list: 'courses', total: { pages: 'meta.number_of_pages' } },
  },
  operations: {
    'users.list': { docs: `${ref}/listusers.md`, path: '/v1/users', paging: 'users', records: 'users',
      params: { email: { in: 'query', type: 'string' }, ...per }, result: { users: [user] } },
    'users.get': { docs: `${ref}/showuser.md`, path: '/v1/users/{user_id}', notFound: 'null',
      params: { user_id: { in: 'path', type: 'integer', required: true } }, result: user },
    'courses.list': { docs: `${ref}/listcourses.md`, path: '/v1/courses', paging: 'courses', records: 'courses',
      params: { name: { in: 'query', type: 'string' }, is_published: { in: 'query', type: 'boolean' }, ...per },
      result: { courses: [course] } },
    'courses.get': { docs: `${ref}/showcourse.md`, path: '/v1/courses/{course_id}', notFound: 'null',
      params: { course_id: { in: 'path', type: 'integer', required: true } }, result: { course } },
    // One page: its page states no page parameter; `meta` says how many there are.
    'enrollments.list': { docs: `${ref}/showcourseenrollments.md`, path: '/v1/courses/{course_id}/enrollments',
      params: { course_id: { in: 'path', type: 'integer', required: true },
        enrolled_in_after: { in: 'query', type: 'string', description: 'ISO 8601.' },
        enrolled_in_before: { in: 'query', type: 'string', description: 'ISO 8601.' },
        sort_direction: { in: 'query', type: 'string', enum: ['asc', 'desc'] } },
      result: { enrollments: [{ user_id: 'integer', enrolled_at: 'string', 'expires_at?': 'string', 'completed_at?': 'string',
        percent_complete: 'integer' }], meta: { total: 'integer', number_of_pages: 'integer' } } },
  },
});
