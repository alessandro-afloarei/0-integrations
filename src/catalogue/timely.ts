import { defineProvider } from '../catalogue.js';

/** Timely (API 1.1) on OAuth 2, an app an account's admin creates at app.timelyapp.com/{account_id}/oauth_applications;
 * the token is the person's, in the account typed. The entry declares no rate. The webhook's `X-Signature` encoding
 * is not stated: https://developer.timely.com/ */
const ref = 'https://developer.timely.com/';
const offset = { limit: { in: 'query', type: 'integer', description: 'How many to return.' } } as const;
const hour = { id: 'integer', day: 'string', 'note?': 'string', user: { id: 'integer', name: 'string' },
  project: { id: 'integer', name: 'string' }, duration: { total_seconds: 'integer', formatted: 'string' }, billable: 'boolean',
  updated_at: 'integer' } as const;
const id = { id: { in: 'path', type: 'integer', required: true } } as const;
const written = { 'hours?': 'integer', 'minutes?': 'integer', 'seconds?': 'integer', 'from?': 'string', 'to?': 'string',
  'note?': 'string', 'billable?': 'boolean' } as const;

export const timely = defineProvider({
  id: 'timely', name: 'Timely', docs: ref,
  categories: ['hr'],
  fields: [{ name: 'accountId', title: 'Account ID',
    help: 'The number after app.timelyapp.com/ in your Timely workspace\'s web address.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.timelyapp.com/1.1/oauth/authorize',
    tokenUrl: 'https://api.timelyapp.com/1.1/oauth/token', json: true, authorizeParams: { response_type: 'code' },
    help: "Timely gives an app one permission, which every API call needs: with it the app can do whatever your Timely role allows, such as creating, changing and deleting time entries, projects, teams and users, and reading users' hourly and internal hourly rates." }],
  scopes: { default: ['manage'] },
  // "Revoke an access token or refresh token.": the token requests' JSON, the client in it; the refresh token first
  // (RFC 7009 §2.1): https://developer.timely.com/
  revoke: { url: 'https://api.timelyapp.com/1.1/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.timelyapp.com/1.1/{accountId}' },
  identify: { request: { path: '/users/current' }, id: 'id', name: ['name', 'email'] },
  paging: { offset: { kind: 'offset', send: { query: 'offset' } }, page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'users.list': { docs: ref, path: '/users', paging: 'offset', params: offset,
      result: [{ id: 'integer', name: 'string', email: 'string', active: 'boolean', 'user_level?': 'string',
        created_at: 'integer', updated_at: 'integer' }] },
    'projects.list': { docs: ref, path: '/projects', paging: 'offset',
      params: { ...offset, state: { in: 'query', type: 'string', enum: ['all', 'active', 'archived'] } },
      result: [{ id: 'integer', name: 'string', active: 'boolean', account_id: 'integer', billable: 'boolean',
        'color?': 'string', created_at: 'integer', updated_at: 'integer' }] },
    'clients.list': { docs: ref, path: '/clients', paging: 'offset',
      params: { ...offset, show: { in: 'query', type: 'string', enum: ['all', 'active', 'archived'] } },
      result: [{ id: 'integer', name: 'string', active: 'boolean', updated_at: 'string' }] },
    'hours.list': { docs: ref, path: '/hours', paging: 'page',
      params: { since: { in: 'query', type: 'string', description: 'From this date, inclusive; with upto.' },
        upto: { in: 'query', type: 'string', description: 'Up to this date, inclusive; with since.' },
        day: { in: 'query', type: 'string', description: 'One date; today when left out, ignored beside since and upto.' },
        project_id: { in: 'query', type: 'integer' }, user_id: { in: 'query', type: 'integer' },
        per_page: { in: 'query', type: 'integer' } },
      result: [hour] },
    'hours.get': { docs: ref, path: '/hours/{id}', params: id, result: hour },
    // Records a time entry for the signed-in person; it moves no money. `project_join_mode` is `log_once`: where the
    // account lets people log to any project, an entry on a project they are not a member of keeps no membership.
    'hours.create': { docs: ref, kind: 'write', method: 'POST', path: '/hours',
      params: { event: { in: 'body',
        type: { project_id: 'integer', day: 'string', ...written, project_join_mode: 'log_once' }, required: true,
        description: 'day: YYYY-MM-DD; a duration in hours, minutes and seconds, or from and to (HH:MM).' } },
      result: hour },
  },
});
