import { defineProvider } from '../catalogue.js';

/** Hubstaff (API v2) on an organization access token, which acts as the member an admin assigns it to, with that
 * member's role, in the one organization that issued it. It can also read members' pay and bill rates, their profiles
 * (birthdays, tax details, home addresses) and users' last IP addresses, which the entry declares none of. Lists walk
 * `page_start_id`: https://developer.hubstaff.com/pagination-rate-limits/ */
const ref = 'https://developer.hubstaff.com/reference';
const organizationId = { organization_id: { in: 'path', type: 'integer', required: true } } as const;
const pageLimit = { page_limit: { in: 'query', type: 'integer', description: '100 by default, at most 500.' } } as const;
const status = { status: { in: 'query', type: 'string', enum: ['active', 'archived', 'all'] } } as const;
const request = { id: 'integer', user_id: 'integer', time_off_policy_id: 'integer', status: 'string', all_day: 'boolean',
  starts_at: 'string', stops_at: 'string', created_at: 'string' } as const;

export const hubstaff = defineProvider({
  id: 'hubstaff', name: 'Hubstaff', docs: 'https://developer.hubstaff.com/authentication/',
  categories: ['hr'],
  fields: [{ name: 'accessToken', title: 'Organization access token', secret: true,
    help: 'An organization access token (hsoat_…): an owner, manager or Manage-IT member creates it in the Hubstaff web app under Settings → Organization → API tokens and assigns it to a member. It acts as that member, with that member\'s role; the API needs an organization on an active plan.' }],
  auth: [{ kind: 'key' }],
  // A 429 carries `Retry-After`: https://developer.hubstaff.com/error-codes/
  http: { baseUrl: 'https://api.hubstaff.com/v2', retry: {} },
  errors: { detail: 'error_code' },
  // An organization access token lists only the organization that issued it.
  identify: { request: { path: '/organizations' }, id: 'organizations.0.id', name: 'organizations.0.name' },
  // `X-Hook-Signature`, the hex HMAC-SHA256 of the raw body keyed with the `X-Hook-Secret` of the handshake, which the
  // app keeps and sends back to activate the webhook: https://developer.hubstaff.com/webhooks/
  webhook: { kind: 'hmac', header: 'x-hook-signature' },
  paging: { next: { kind: 'cursor', next: 'pagination.next_page_start_id', send: { query: 'page_start_id' } } },
  operations: {
    'organizations.list': { docs: `${ref}/organizations/`, path: '/organizations', paging: 'next', records: 'organizations',
      params: pageLimit, result: { organizations: [{ id: 'integer', name: 'string', status: 'string' }] } },
    'members.list': { docs: `${ref}/members/`, path: '/organizations/{organization_id}/members', paging: 'next', records: 'members',
      params: { ...organizationId, 'search[email]': { in: 'query', type: 'string' }, 'search[name]': { in: 'query', type: 'string' },
        include_removed: { in: 'query', type: 'boolean' }, ...pageLimit },
      result: { members: [{ user_id: 'integer', membership_role: 'string', membership_status: 'string', created_at: 'string',
        updated_at: 'string', 'removed_at?': 'string' }] } },
    'projects.list': { docs: `${ref}/projects/`, path: '/organizations/{organization_id}/projects', paging: 'next', records: 'projects',
      params: { ...organizationId, ...status, ...pageLimit },
      result: { projects: [{ id: 'integer', name: 'string', status: 'string', type: 'string', 'client_id?': 'integer',
        billable: 'boolean', created_at: 'string', updated_at: 'string' }] } },
    'clients.list': { docs: `${ref}/clients/`, path: '/organizations/{organization_id}/clients', paging: 'next', records: 'clients',
      params: { ...organizationId, ...status, ...pageLimit },
      result: { clients: [{ id: 'integer', organization_id: 'integer', name: 'string', status: 'string', created_at: 'string',
        updated_at: 'string' }] } },
    // Records manual time for a member (a time entry that needs approval cannot be added); it answers only success.
    'timeEntries.create': { docs: `${ref}/time_entries/`, kind: 'write', method: 'POST', path: '/users/{user_id}/time_entries',
      params: { user_id: { in: 'path', type: 'integer', required: true },
        project_id: { in: 'body', type: 'integer', required: true },
        start_time: { in: 'body', type: 'string', required: true, description: 'ISO 8601.' },
        tracked: { in: 'body', type: 'integer', required: true, description: 'Seconds tracked.' },
        note: { in: 'body', type: 'string', description: 'Required unless the organization\'s Require Reason setting makes it optional.' },
        billable: { in: 'body', type: 'boolean', description: 'The project\'s setting by default.' },
        task_id: { in: 'body', type: 'integer' } } },
    'timeOffRequests.list': { docs: `${ref}/time_off_requests/`, path: '/organizations/{organization_id}/time_off_requests',
      paging: 'next', records: 'time_off_requests',
      params: { ...organizationId, 'starts_at[start]': { in: 'query', type: 'string', description: 'ISO 8601.' },
        'starts_at[stop]': { in: 'query', type: 'string', description: 'ISO 8601, exclusive.' }, ...pageLimit },
      result: { time_off_requests: [request] } },
    'timeOffRequests.get': { docs: `${ref}/time_off_requests/`, path: '/time_off_requests/{time_off_request_id}', notFound: 'null',
      params: { time_off_request_id: { in: 'path', type: 'integer', required: true } }, result: { time_off_request: request } },
    'timeOffPolicies.list': { docs: `${ref}/time_off_policies/`, path: '/organizations/{organization_id}/time_off_policies',
      paging: 'next', records: 'time_off_policies', params: { ...organizationId, ...status, ...pageLimit },
      result: { time_off_policies: [{ id: 'integer', organization_id: 'integer', name: 'string', status: 'string',
        requires_approval: 'boolean', created_at: 'string', updated_at: 'string' }] } },
    'attendanceShifts.list': { docs: `${ref}/attendance_shifts/`, path: '/organizations/{organization_id}/attendance_shifts',
      paging: 'next', records: 'attendance_shifts',
      params: { ...organizationId, 'date[start]': { in: 'query', type: 'string', required: true, description: 'A date (ISO 8601).' },
        'date[stop]': { in: 'query', type: 'string', required: true, description: 'A date (ISO 8601), inclusive; at most 31 days on.' },
        ...pageLimit },
      result: { attendance_shifts: [{ id: 'integer', user_id: 'integer', attendance_schedule_id: 'integer', date: 'string',
        start_time: 'string', duration: 'integer', status: 'string', updated_at: 'string' }] } },
  },
});
