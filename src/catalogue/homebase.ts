import { defineProvider } from '../catalogue.js';

/** Homebase (Public API v1) on an API key the owner's account requests and Homebase approves, on the All in One plan:
 * https://support.joinhomebase.com/s/article/Homebase-API-Overview-Integrations
 * The key can also read wage rates, PINs, payroll ids, tips and labor costs; the entry declares none. Lists page by
 * `Link`, the version rides in `Accept`: https://docs.joinhomebase.com/reference/usage */
const ref = 'https://docs.joinhomebase.com/reference';
const locationUuid = { location_uuid: { in: 'path', type: 'string', required: true } } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: 'Results per page.' } } as const;
const range = { start_date: { in: 'query', type: 'string', required: true, description: 'ISO 8601.' },
  end_date: { in: 'query', type: 'string', required: true, description: 'ISO 8601.' } } as const;
const timecard = { id: 'integer', 'user_id?': 'integer', 'job_id?': 'integer', 'shift_id?': 'integer', 'role?': 'string',
  'approved?': 'boolean', 'clock_in?': 'string', 'clock_out?': 'string' } as const;

export const homebase = defineProvider({
  id: 'homebase', name: 'Homebase', docs: `${ref}/authentication-1`,
  categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'Needs Homebase\'s All in One plan. In the owner\'s account, request it under Settings, Account, API Access (Request API Key); it shows there once Homebase approves the request, usually within a business day. It reads every location of the company.' }],
  auth: [{ kind: 'key' }],
  // The host every reference page's description names as its server.
  http: { baseUrl: 'https://app.joinhomebase.com/api/public', headers: { accept: 'application/vnd.homebase-v1+json' },
    // A 429 past 60 requests a minute per UUID in the URL: https://docs.joinhomebase.com/reference/rate-limiting
    retry: { defaultWaitMs: 60_000 } },
  // The company has no id of its own: its name alone.
  identify: { request: { path: '/company' }, name: 'name' },
  paging: { link: { kind: 'linkHeader' } },
  operations: {
    'locations.list': { docs: `${ref}/getlocations`, path: '/locations', paging: 'link',
      result: [{ uuid: 'string', 'name?': 'string', 'time_zone?': 'string', 'created_at?': 'string', 'updated_at?': 'string' }] },
    'employees.list': { docs: `${ref}/getlocationslocationuuidemployees`, path: '/locations/{location_uuid}/employees',
      paging: 'link', params: { ...locationUuid, ...perPage,
        with_archived: { in: 'query', type: 'boolean', description: 'true includes archived employees; false by default.' } },
      result: [{ id: 'integer', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string',
        'job?': { 'id?': 'integer', 'level?': 'string', 'default_role?': 'string', 'archived_at?': 'string' },
        'created_at?': 'string', 'updated_at?': 'string' }] },
    'shifts.list': { docs: `${ref}/getlocationslocationuuidshifts`, path: '/locations/{location_uuid}/shifts', paging: 'link',
      params: { ...locationUuid, ...range, open: { in: 'query', type: 'boolean', description: 'true lists open shifts only.' },
        date_filter: { in: 'query', type: 'string', enum: ['start_at', 'end_at', 'created_at', 'updated_at'],
          description: 'The date the range applies to; start_at by default.' },
        per_page: { in: 'query', type: 'integer', description: 'Results per page; 25 by default.' } },
      result: [{ id: 'integer', 'user_id?': 'integer', 'job_id?': 'integer', 'role?': 'string', 'open?': 'boolean',
        'published?': 'boolean', 'start_at?': 'string', 'end_at?': 'string' }] },
    'timecards.list': { docs: `${ref}/getlocationslocationuuidtimecards`, path: '/locations/{location_uuid}/timecards',
      paging: 'link', params: { ...locationUuid, ...range, ...perPage,
        date_filter: { in: 'query', type: 'string', enum: ['clock_in', 'clock_out', 'created_at', 'updated_at'],
          description: 'The date the range applies to; clock_in by default.' } },
      result: [timecard] },
    'timecards.get': { docs: `${ref}/getlocationslocationuuidtimecardsid`, path: '/locations/{location_uuid}/timecards/{id}',
      params: { ...locationUuid, id: { in: 'path', type: 'integer', required: true } }, result: timecard },
  },
});
