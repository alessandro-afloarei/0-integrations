import { defineProvider } from '../catalogue.js';

/** 7shifts (API v2, version 2026-01-01) on an access token: admin access to the one company it was made for, which no
 * setting narrows, on The Works plan (the reference's minimum for shifts and time off; Entrée for users and punches).
 * It can also read birth dates, home addresses, wages and tips; the entry declares none. Company webhooks carry no
 * signature: https://developers.7shifts.com/reference/webhooks-introduction */
const ref = 'https://developers.7shifts.com/reference';
const companyId = { company_id: { in: 'path', type: 'integer', required: true } } as const;
const since = { modified_since: { in: 'query', type: 'string', description: 'Only records modified after this date time.' } } as const;
const punch = { id: 'integer', 'user_id?': 'integer', 'shift_id?': 'integer', 'location_id?': 'integer', 'role_id?': 'integer',
  'approved?': 'boolean', 'clocked_in?': 'string', 'clocked_out?': 'string' } as const;
const timeOff = { id: 'integer', 'user_id?': 'integer', 'company_id?': 'integer', 'from_date?': 'string', 'to_date?': 'string',
  'partial?': 'boolean', 'amount_of_hours?': 'number', 'created?': 'string' } as const;

export const sevenshifts = defineProvider({
  id: 'sevenshifts', name: '7shifts', docs: `${ref}/authentication`,
  categories: ['hr'],
  fields: [{ name: 'accessToken', title: 'Access token', secret: true,
    help: 'For one company\'s own use (a product that other 7shifts customers connect needs an OAuth client, which 7shifts issues only to vetted partners): an access token from Company Settings, Developer Tools, Access Tokens, made by a company admin. It has admin-level access to that company; 7shifts deletes a token unused for 6 months. Its shifts and time off need 7shifts\' The Works plan (users and time punches alone need Entrée).' }],
  auth: [{ kind: 'key' }],
  // 600 requests a minute, per token: https://developers.7shifts.com/docs/getting-started
  http: { baseUrl: 'https://api.7shifts.com/v2', headers: { 'x-api-version': '2026-01-01' }, minIntervalMs: 100,
    // A 429 blocks the token for a minute: https://developers.7shifts.com/reference/errors
    retry: { defaultWaitMs: 60_000 } },
  errors: { detail: 'error' },
  // A token reaches only the company it was created for, the first and only one listed.
  identify: { request: { path: '/companies' }, id: 'data.0.id', name: 'data.0.name' },
  paging: { cursor: { kind: 'cursor', next: 'meta.cursor.next', send: { query: 'cursor' } } },
  operations: {
    'companies.list': { docs: `${ref}/listcompanies`, path: '/companies',
      result: { data: [{ id: 'number', 'name?': 'string', 'status?': 'string', 'created?': 'string', 'modified?': 'string' }] } },
    'users.list': { docs: `${ref}/listuserslist`, path: '/company/{company_id}/users', paging: 'cursor', records: 'data',
      params: { ...companyId,
        location_id: { in: 'query', type: 'integer', description: 'Not with department_id or role_id.' },
        department_id: { in: 'query', type: 'integer', description: 'Not with location_id or role_id.' },
        role_id: { in: 'query', type: 'integer', description: 'Not with location_id or department_id.' },
        status: { in: 'query', type: 'string', enum: ['active', 'inactive'] },
        name: { in: 'query', type: 'string', description: 'A partial or full name.' },
        modified_since: { in: 'query', type: 'string', description: 'YYYY-MM-DD.' },
        limit: { in: 'query', type: 'integer', description: '100 by default, at most 500.' } },
      result: { data: [{ id: 'integer', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'active?': 'boolean',
        'employee_id?': 'string', 'created?': 'string', 'modified?': 'string' }] } },
    // `localize_search_time` stays undeclared: it would read `since`'s bound in the punches' local zone.
    'timePunches.list': { docs: `${ref}/gettimepunches`, path: '/company/{company_id}/time_punches', paging: 'cursor',
      records: 'data', params: { ...companyId, location_id: { in: 'query', type: 'integer' }, user_id: { in: 'query', type: 'integer' },
        approved: { in: 'query', type: 'boolean', description: 'true lists approved punches only, false unapproved; both by default.' },
        ...since, 'clocked_in[gte]': { in: 'query', type: 'string', description: 'Clocked in on or after; ISO 8601, UTC.' },
        'clocked_in[lte]': { in: 'query', type: 'string', description: 'Clocked in on or before; ISO 8601, UTC.' },
        limit: { in: 'query', type: 'integer', description: '20 by default.' } },
      since: { param: 'modified_since' },
      result: { data: [punch] } },
    'timePunches.get': { docs: `${ref}/gettimepunchbyid`, path: '/company/{company_id}/time_punches/{time_punch_id}',
      params: { ...companyId, time_punch_id: { in: 'path', type: 'integer', required: true } }, result: { data: punch } },
    'shifts.list': { docs: `${ref}/listshift`, path: '/company/{company_id}/shifts', paging: 'cursor', records: 'data',
      params: { ...companyId, location_id: { in: 'query', type: 'integer' }, user_id: { in: 'query', type: 'integer' },
        'start[gte]': { in: 'query', type: 'string', description: 'Starting on or after; ISO 8601.' },
        'start[lte]': { in: 'query', type: 'string', description: 'Starting on or before; ISO 8601.' }, ...since,
        limit: { in: 'query', type: 'integer', description: '100 by default, at most 500.' } },
      result: { data: [{ id: 'integer', 'user_id?': 'integer', 'location_id?': 'integer', 'department_id?': 'integer',
        'role_id?': 'integer', 'start?': 'string', 'end?': 'string', 'publish_status?': 'string' }] } },
    'timeOff.list': { docs: `${ref}/gettimeofflist`, path: '/time_off', paging: 'cursor', records: 'data',
      params: { company_id: { in: 'query', type: 'integer', required: true }, location_id: { in: 'query', type: 'integer' },
        user_id: { in: 'query', type: 'integer' },
        to_date_gte: { in: 'query', type: 'string', description: 'Time off ending after this date; YYYY-MM-DD.' },
        sort_by: { in: 'query', type: 'string', enum: ['created', 'from_date'] },
        sort_dir: { in: 'query', type: 'string', enum: ['asc', 'desc'] }, limit: { in: 'query', type: 'integer' } },
      result: { data: [timeOff] } },
    'timeOff.get': { docs: `${ref}/findbyid`, path: '/time_off/{time_off_id}',
      params: { time_off_id: { in: 'path', type: 'integer', required: true } }, result: timeOff },
  },
});
