import { defineProvider } from '../catalogue.js';

/** Connecteam (API v1) on an API key or an OAuth 2.0 client-credentials app of the same account. Both can also read
 * users' kiosk codes, phone numbers and custom fields, punch locations and pay rates; the entry declares none. */
const hosts = ['api.connecteam.com', 'api-au.connecteam.com'] as const;
const ref = 'https://developer.connecteam.com/reference';
const apiHost = { name: 'apiHost', title: 'Region', choices: hosts, default: 'api.connecteam.com',
  help: 'api-au.connecteam.com if you sign in to Connecteam at app-au.connecteam.com, else api.connecteam.com.' } as const;
const limit500 = { limit: { in: 'query', type: 'integer', description: '10 by default, at most 500.' } } as const;
const point = { 'timestamp?': 'integer', 'timezone?': 'string' } as const;

export const connecteam = defineProvider({
  id: 'connecteam', name: 'Connecteam', docs: 'https://developer.connecteam.com/docs/authentication-1',
  categories: ['hr'],
  fields: [apiHost, { name: 'apiKey', title: 'API key', secret: true,
    help: 'Connecteam\'s terms keep the API to "Customer’s internal business purposes". An owner makes it: General Settings, API keys (a setting accessible to owners only), Add API key. The API needs the Expert plan or higher; time clocks and schedules need the Operations hub, time off the HR & Skills hub.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } },
    // An app made in the account's own Integration Center; its scopes are chosen there and sent with no request.
    { kind: 'token', fields: [apiHost, { name: 'clientId', title: 'Client ID',
      help: 'Connecteam\'s terms keep the API to "Customer’s internal business purposes". Of an OAuth 2.0 app from your name, Integration Center, OAuth 2.0, made with account_information.read, users.read, time_clock.read, time_off.read and schedule.read. The API needs the Expert plan or higher.' },
    { name: 'clientSecret', title: 'Client secret', secret: true, help: 'The same app\'s client secret (shown once).' }],
    request: { url: 'https://{apiHost}/oauth/v1/token', basic: ['{clientId}', '{clientSecret}'],
      body: { grant_type: 'client_credentials' } } }],
  // A 429 waits the reset of the limit used up: the day's is longer than a retry waits, so it is reported:
  // https://developer.connecteam.com/docs/rate-limiting-1
  http: { baseUrl: 'https://{apiHost}', host: hosts, retry: {},
    rateLimit: { when: [
      { status: 429, header: 'x-ratelimit-day-remaining', equals: '0',
        wait: { header: 'x-ratelimit-day-reset', unit: 'epochSeconds' } },
      { status: 429, header: 'x-ratelimit-minute-remaining', equals: '0',
        wait: { header: 'x-ratelimit-minute-reset', unit: 'epochSeconds' } },
    ] } },
  identify: { request: { path: '/me' }, id: 'data.companyId', name: 'data.companyName' },
  paging: { users: { kind: 'offset', send: { query: 'offset' }, list: 'data.users' },
    shifts: { kind: 'offset', send: { query: 'offset' }, list: 'data.shifts' },
    requests: { kind: 'offset', send: { query: 'offset' }, list: 'data.requests' } },
  // A delivery can hold a user's kiosk code ("Code for kiosk app access"), phone number and custom fields, a punch's
  // location, and a form submission's answers ("Array of question answers"):
  // https://developer.connecteam.com/docs/users-webhook
  // https://developer.connecteam.com/docs/time-activity-webhook-1
  // https://developer.connecteam.com/docs/forms-webhook
  // The secret the app sets on the webhook, sent as it is; no delivery id (`requestId` correlates, it does not dedupe):
  // https://developer.connecteam.com/docs/setting-up-webhook-via-api
  webhook: { kind: 'token', header: 'x-webhook-secret' },
  operations: {
    'users.list': { docs: `${ref}/get_users_users_v1_users_get`, path: '/users/v1/users', paging: 'users', records: 'data.users',
      params: { ...limit500, userStatus: { in: 'query', type: 'string', enum: ['active', 'archived', 'all'],
        description: 'active by default.' } },
      result: { data: { users: [{ userId: 'integer', 'firstName?': 'string', 'lastName?': 'string', 'email?': 'string',
        'userType?': 'string', 'isArchived?': 'boolean', 'createdAt?': 'integer', 'modifiedAt?': 'integer' }] } } },
    'timeClocks.list': { docs: `${ref}/get_time_clocks_time_clock_v1_time_clocks_get`, path: '/time-clock/v1/time-clocks',
      result: { data: { timeClocks: [{ id: 'integer', 'name?': 'string', 'isArchived?': 'boolean' }] } } },
    'timeActivities.list': { docs: `${ref}/get_time_activities_time_clock_v1_time_clocks__timeclockid__time_activities_get`,
      path: '/time-clock/v1/time-clocks/{timeClockId}/time-activities',
      params: { timeClockId: { in: 'path', type: 'integer', required: true },
        startDate: { in: 'query', type: 'string', required: true, description: 'YYYY-MM-DD; at most 92 days before endDate.' },
        endDate: { in: 'query', type: 'string', required: true, description: 'YYYY-MM-DD.' } },
      result: { data: { timeActivitiesByUsers: [{ userId: 'integer', 'shifts?': [{ id: 'string', 'start?': point, 'end?': point,
        'jobId?': 'string', 'schedulerShiftId?': 'string', 'createdAt?': 'integer', 'modifiedAt?': 'integer' }] }] } } },
    'timeOffRequests.list': { docs: `${ref}/list_time_off_requests_time_off_v1_requests_get`, path: '/time-off/v1/requests',
      paging: 'requests', records: 'data.requests',
      params: { startDate: { in: 'query', type: 'string', required: true, description: 'YYYY-MM-DD; requests overlapping the range.' },
        endDate: { in: 'query', type: 'string', required: true, description: 'YYYY-MM-DD; at most 365 days after startDate.' },
        userIds: { in: 'query', type: 'integer', description: 'One user id; every user by default.' },
        statuses: { in: 'query', type: 'string', enum: ['approved', 'pending', 'denied'], description: 'approved by default.' },
        limit: { in: 'query', type: 'integer', description: '10 by default, at most 100.' } },
      result: { data: { requests: [{ id: 'string', 'userId?': 'integer', 'policyTypeId?': 'string', 'isAllDay?': 'boolean',
        'startDate?': 'string', 'endDate?': 'string', 'status?': 'string', 'createdAt?': 'integer' }] } } },
    'policyTypes.list': { docs: `${ref}/get_policy_groups_time_off_v1_policy_types_get`, path: '/time-off/v1/policy-types',
      result: { data: { policyTypes: [{ id: 'string', 'name?': 'string' }] } } },
    'schedulers.list': { docs: `${ref}/get_schedulers_scheduler_v1_schedulers_get`, path: '/scheduler/v1/schedulers',
      result: { data: { schedulers: [{ schedulerId: 'integer', 'name?': 'string', 'isArchived?': 'boolean', 'timezone?': 'string' }] } } },
    'shifts.list': { docs: `${ref}/get_shifts_scheduler_v1_schedulers__schedulerid__shifts_get`,
      path: '/scheduler/v1/schedulers/{schedulerId}/shifts', paging: 'shifts', records: 'data.shifts',
      params: { schedulerId: { in: 'path', type: 'integer', required: true },
        startTime: { in: 'query', type: 'integer', required: true, description: 'Unix seconds; at most 92 days before endTime.' },
        endTime: { in: 'query', type: 'integer', required: true, description: 'Unix seconds.' },
        isOpenShift: { in: 'query', type: 'boolean' }, isPublished: { in: 'query', type: 'boolean' },
        title: { in: 'query', type: 'string' }, ...limit500 },
      result: { data: { shifts: [{ id: 'string', 'title?': 'string', 'startTime?': 'integer', 'endTime?': 'integer',
        'timezone?': 'string', 'assignedUserIds?': ['integer'], 'isOpenShift?': 'boolean', 'isPublished?': 'boolean' }] } } },
  },
});
