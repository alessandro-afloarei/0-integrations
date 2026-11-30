import { defineProvider } from '../catalogue.js';

/** Thinkific's Admin API: a site's API Access Token as Bearer, "for an individual Thinkific Site", Grow/Pro + Growth
 * plan or higher. It sees data "from the perspective of a Site Owner", custom profile fields, affiliate payouts, orders
 * and coupons included, none declared: https://developers.thinkific.com/api/api-documentation/
 * No endpoint names the site: a connection has no account id. */
const spec = 'https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml';
const limit = { limit: { in: 'query', type: 'integer', description: '25 by default, 250 at most.' } } as const;
const user = { id: 'integer', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'roles?': ['string'],
  'lifecycle_state?': 'string', 'created_at?': 'string' } as const;
const course = { id: 'integer', name: 'string', 'slug?': 'string', 'description?': 'string', product_id: 'number',
  instructor_id: 'number', reviews_enabled: 'boolean', 'user_id?': 'number' } as const;

export const thinkific = defineProvider({
  id: 'thinkific', name: 'Thinkific',
  docs: 'https://support.thinkific.dev/hc/en-us/articles/38357676036887-Authorization-using-API-Access-Token',
  categories: ['hr'],
  fields: [{ name: 'accessToken', title: 'API Access Token', secret: true,
    help: 'For your own Thinkific site: Thinkific makes API Access Tokens for one site and its private or one-off app; an '
      + 'app other sites use signs in with OAuth, which this connection does not offer. Create one under Settings, Code & '
      + 'Analytics, API Access Tokens, on the Grow/Pro + Growth plan or higher; it stops working at the expiry date you '
      + 'pick. It acts as the Site Owner: it can also create, change and delete users, categories, coupons, promotions '
      + 'and instructors, create and change enrollments, create and delete groups, read orders, get a learner\'s express '
      + 'sign-in link, and record external orders and refunds.' }],
  // Its OAuth 2 runs on the site's own host, beside the fixed API host:
  // https://support.thinkific.dev/hc/en-us/articles/4422658129175-OAuth-Authorization
  auth: [{ kind: 'key' }],
  // 120 requests a minute per site, more on Plus, and at most 10 at once; a 429's `RateLimit-Reset` is not read (the
  // page calls it an epoch time and a number of milliseconds). Every request sends a JSON content type:
  // https://support.thinkific.dev/hc/en-us/articles/4422684774935-REST-API-Rate-Limits
  // https://support.thinkific.dev/hc/en-us/articles/38357676036887-Authorization-using-API-Access-Token
  http: { baseUrl: 'https://api.thinkific.com/api/public/v1', headers: { 'content-type': 'application/json' },
    retry: { defaultWaitMs: 60_000 } },
  // The token page's own test request: a list of the site's courses.
  identify: { request: { path: '/courses', query: { limit: '1' } } },
  // The hex HMAC-SHA256 of the body, keyed with the webhook's signing secret or the site's API key. No page names a
  // delivery id. An order or transaction delivery holds the buyer's billing name and address, emails and amounts:
  // https://support.thinkific.dev/hc/en-us/articles/4422685850775-Using-Webhooks
  // https://support.thinkific.dev/hc/en-us/articles/4422658311703-Webhooks-Documentation
  webhook: { kind: 'hmac', header: 'x-thinkific-hmac-sha256' },
  // "You can use the information in the pagination hash to determine whether there are more items to fetch." Pages
  // count from 1: https://support.thinkific.dev/hc/en-us/articles/4422657182743-REST-API-Response-Format
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'items', more: 'meta.pagination.next_page' } },
  operations: {
    'users.list': { docs: spec, path: '/users', paging: 'page', records: 'items', params: limit, result: { items: [user] } },
    'users.get': { docs: spec, path: '/users/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'integer', required: true } }, result: user },
    'groups.list': { docs: spec, path: '/groups', paging: 'page', records: 'items', params: limit,
      result: { items: [{ id: 'number', name: 'string', created_at: 'string' }] } },
    // Courses made in the new course builder are left out of the courses reads; their enrollments appear:
    // https://support.thinkific.dev/hc/en-us/articles/4422677315351-REST-API-Introduction
    'courses.list': { docs: spec, path: '/courses', paging: 'page', records: 'items', params: limit, result: { items: [course] } },
    'courses.get': { docs: spec, path: '/courses/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'integer', required: true } }, result: course },
    'enrollments.list': { docs: spec, path: '/enrollments', paging: 'page', records: 'items',
      params: { 'query[course_id]': { in: 'query', type: 'integer', description: 'Only this course\'s enrollments.' },
        ...limit },
      result: { items: [{ id: 'integer', user_id: 'integer', course_id: 'integer', percentage_completed: 'number',
        completed: 'boolean', expired: 'boolean', is_free_trial: 'boolean', updated_at: 'string' }] } },
  },
});
