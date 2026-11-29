import { defineProvider } from '../catalogue.js';

/** Toggl Track (API v9) on a person's API token, as the Basic user with the password `api_token`; it reaches every
 * workspace of that person, and can also read workspace, project and member rates, which the entry declares none of.
 * The quota is answered 402 with `X-Toggl-Quota-Remaining`, and a 429 asks to back off for minutes:
 * https://engineering.toggl.com/docs/track/ */
const ref = 'https://engineering.toggl.com/docs/track/api';
const timeEntry = { id: 'integer', 'description?': 'string', 'start?': 'string', 'stop?': 'string', 'duration?': 'integer',
  'project_id?': 'integer', 'user_id?': 'integer', 'workspace_id?': 'integer' } as const;
const workspaceId = { workspaceId: { in: 'path', type: 'integer', required: true } } as const;
const written = { description: { in: 'body', type: 'string' },
  duration: { in: 'body', type: 'integer', description: 'Seconds; negative (-1) for a running entry.' },
  stop: { in: 'body', type: 'string', description: 'In UTC; may be left out for a running entry or one given a duration.' },
  billable: { in: 'body', type: 'boolean' }, project_id: { in: 'body', type: 'integer' },
  task_id: { in: 'body', type: 'integer' }, tag_ids: { in: 'body', type: ['integer'] } } as const;
const marked = 'The Swagger file marks it required; the guide lists projects without it.';

export const toggl = defineProvider({
  id: 'toggl', name: 'Toggl Track', docs: 'https://engineering.toggl.com/docs/track/authentication/',
  categories: ['hr'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true,
    help: 'Your personal Toggl Track API token. It acts as you in every workspace you belong to; requests about your own user are limited to 30 an hour.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiToken}', 'api_token'] } }],
  // Every request is JSON; the quota (a 402 that leaves no requests) resets in seconds, often more than a minute.
  http: { baseUrl: 'https://api.track.toggl.com/api/v9', headers: { 'content-type': 'application/json' },
    retry: { onlyStated: true },
    rateLimit: { when: [{ status: 402, header: 'x-toggl-quota-remaining', equals: '0',
      wait: { header: 'x-toggl-quota-resets-in', unit: 's' } }] } },
  identify: { request: { path: '/me' }, id: 'id', name: ['fullname', 'email'] },
  // `sha256=` and the hex HMAC-SHA256 of the raw body, keyed with the subscription's secret; the body's `timestamp`,
  // renewed on each retry, is not checked here:
  // https://engineering.toggl.com/docs/track/webhooks_start/validating_received_events/
  webhook: { kind: 'hmac', header: 'x-webhook-signature-256', prefix: 'sha256=' },
  operations: {
    'workspaces.list': { docs: `${ref}/me/`, path: '/me/workspaces',
      result: [{ id: 'integer', 'name?': 'string', 'organization_id?': 'integer', 'role?': 'string' }] },
    'users.list': { docs: `${ref}/workspaces/`, path: '/workspaces/{workspaceId}/users',
      params: { ...workspaceId, exclude_deleted: { in: 'query', type: 'boolean' } },
      result: [{ id: 'integer', 'fullname?': 'string', 'email?': 'string', 'role?': 'string', 'is_active?': 'boolean',
        'inactive?': 'boolean' }] },
    'projects.list': { docs: `${ref}/projects/`, path: '/workspaces/{workspaceId}/projects',
      params: { ...workspaceId, active: { in: 'query', type: 'string', description: 'true, false, or both.' },
        name: { in: 'query', type: 'string', description: marked }, search: { in: 'query', type: 'string', description: marked },
        page: { in: 'query', type: 'integer', description: marked },
        per_page: { in: 'query', type: 'integer', description: '151 by default, at most 200.' } },
      result: [{ id: 'integer', 'name?': 'string', 'client_id?': 'integer', 'active?': 'boolean', 'is_private?': 'boolean',
        'workspace_id?': 'integer', 'created_at?': 'string', 'at?': 'string' }] },
    'clients.list': { docs: `${ref}/clients/`, path: '/workspaces/{workspaceId}/clients',
      params: { ...workspaceId, status: { in: 'query', type: 'string', enum: ['active', 'archived', 'both'],
        description: 'Active clients only when left out.' }, name: { in: 'query', type: 'string' } },
      result: [{ id: 'integer', 'name?': 'string', 'archived?': 'boolean', 'wid?': 'integer', 'at?': 'string' }] },
    'timeEntries.list': { docs: `${ref}/time_entries/`, path: '/me/time_entries',
      params: { start_date: { in: 'query', type: 'string', description: 'YYYY-MM-DD or RFC 3339; with end_date.' },
        end_date: { in: 'query', type: 'string', description: 'YYYY-MM-DD or RFC 3339; with start_date.' },
        since: { in: 'query', type: 'integer', description: 'A UNIX timestamp: entries modified since, deleted ones included.' },
        before: { in: 'query', type: 'string', description: 'YYYY-MM-DD or RFC 3339.' } },
      result: [timeEntry] },
    'timeEntries.get': { docs: `${ref}/time_entries/`, path: '/me/time_entries/{time_entry_id}',
      params: { time_entry_id: { in: 'path', type: 'integer', required: true } }, result: timeEntry },
    // Records a time entry for the token's user; a negative duration starts it running. It moves no money.
    'timeEntries.create': { docs: `${ref}/time_entries/`, kind: 'write', method: 'POST', path: '/workspaces/{workspaceId}/time_entries',
      params: { ...workspaceId, workspace_id: { in: 'body', type: 'integer', required: true, description: 'The same workspace id.' },
        created_with: { in: 'body', type: 'string', required: true, description: 'The service or application that creates it.' },
        start: { in: 'body', type: 'string', required: true, description: 'In UTC: 2006-01-02T15:04:05Z.' }, ...written },
      result: timeEntry },
    // Changes the fields sent: an update sends only the fields that have changed. The token's role decides whose
    // entries an update by id can change.
    'timeEntries.update': { docs: `${ref}/time_entries/`, kind: 'write', method: 'PUT',
      path: '/workspaces/{workspaceId}/time_entries/{time_entry_id}',
      params: { ...workspaceId, time_entry_id: { in: 'path', type: 'integer', required: true },
        workspace_id: { in: 'body', type: 'integer', required: true, description: 'Workspace ID, required.' },
        start: { in: 'body', type: 'string', description: 'In UTC: 2006-01-02T15:04:05Z.' }, ...written,
        tag_action: { in: 'body', type: 'string', enum: ['add', 'delete'], description: 'Whether tag_ids are added or removed.' } },
      result: timeEntry },
  },
});
