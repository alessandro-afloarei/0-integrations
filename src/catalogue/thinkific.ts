import { defineProvider } from '../catalogue.js';
import { pathInt } from '../catalogue-helpers.js';
const spec = 'https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml';
const baseUrl = 'https://api.thinkific.com/api/public/v1';
const limit = { limit: { in: 'query', type: 'integer', description: '25 by default, 250 at most.' } } as const;
const user = { id: 'integer', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'roles?': ['string'], 'lifecycle_state?': 'string', 'created_at?': 'string' } as const;
const course = { id: 'integer', name: 'string', 'slug?': 'string', 'description?': 'string', product_id: 'number', instructor_id: 'number', reviews_enabled: 'boolean', 'user_id?': 'number' } as const;
export const thinkific = defineProvider({
  id: 'thinkific', name: 'Thinkific', docs: 'https://support.thinkific.dev/hc/en-us/articles/38357676036887-Authorization-using-API-Access-Token', categories: ['hr'],
  fields: [{ name: 'subdomain', title: 'Thinkific subdomain', help: 'The name before .thinkific.com in your site\'s Thinkific address: acme for acme.thinkific.com.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{subdomain}.thinkific.com/oauth2/authorize', tokenUrl: 'https://{subdomain}.thinkific.com/oauth2/token', clientAuth: 'basicRaw', json: true, authorizeParams: { response_type: 'code', response_mode: 'query' }, help: 'Only the Site Owner can install the app on the site, after Thinkific shows the scopes the app set in its '
    + 'Partner Portal. Once it is installed, whoever signs in through it gets a token for their own role: a student\'s '
    + 'is refused by the reads this connection makes. These reads need the Courses, Enrollments, Groups and Users '
    + '[General] read scopes, which also reach bundle enrollments, a group\'s analysts and the course and enrollment '
    + 'webhooks. Users [General] leaves out each user\'s name and email, which need Users [Profile]; that scope also '
    + 'shows custom profile field definitions and the user sign-in, sign-up and update webhooks. Any other scope the app '
    + 'set reaches what Thinkific\'s scope list gives it, among them writes to users, enrollments, coupons, groups and '
    + 'site scripts, and external orders and refunds. Access lasts 24 hours and is renewed with a refresh token that '
    + 'never expires and works once.' }, { kind: 'key', fields: [{ name: 'accessToken', title: 'API Access Token', secret: true, help: 'For your own Thinkific site: Thinkific makes API Access Tokens for one site and its private or one-off app; an '
    + 'app other sites use signs in with OAuth 2, the first way to connect. Create one under Settings, Code & '
    + 'Analytics, API Access Tokens, on the Grow/Pro + Growth plan or higher; it stops working at the expiry date you '
    + 'pick. It acts as the Site Owner: it can also create, change and delete users, categories, coupons, promotions '
    + 'and instructors, create and change enrollments, create and delete groups, read orders, get a learner\'s express '
    + 'sign-in link, and record external orders and refunds.' }], http: { baseUrl } }],
  scopes: { default: [] },
  revoke: { client: { url: 'https://{subdomain}.thinkific.com/oauth2/revoke', token: 'access', body: { token: '{token}' }, basic: ['{clientId}', '{clientSecret}'] } },
  http: { baseUrl, host: '*.thinkific.com', headers: { 'content-type': 'application/json' }, retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/courses', query: { limit: '1' } } },
  webhook: { kind: 'hmac', header: 'x-thinkific-hmac-sha256' },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'items', more: 'meta.pagination.next_page' } },
  operations: {
    'users.list': { docs: spec, path: '/users', paging: 'page', records: 'items', params: limit, result: { items: [user] } },
    'users.get': { docs: spec, path: '/users/{id}', notFound: 'null', params: { id: pathInt }, result: user },
    'groups.list': { docs: spec, path: '/groups', paging: 'page', records: 'items', params: limit, result: { items: [{ id: 'number', name: 'string', created_at: 'string' }] } },
    'courses.list': { docs: spec, path: '/courses', paging: 'page', records: 'items', params: limit, result: { items: [course] } },
    'courses.get': { docs: spec, path: '/courses/{id}', notFound: 'null', params: { id: pathInt }, result: course },
    'enrollments.list': { docs: spec, path: '/enrollments', paging: 'page', records: 'items', params: { 'query[course_id]': { in: 'query', type: 'integer', description: 'Only this course\'s enrollments.' }, ...limit }, result: { items: [{ id: 'integer', user_id: 'integer', course_id: 'integer', percentage_completed: 'number', completed: 'boolean', expired: 'boolean', is_free_trial: 'boolean', updated_at: 'string' }] } },
  },
});
