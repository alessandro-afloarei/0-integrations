import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr, queryInt } from '../catalogue-helpers.js';
const incident = { id: 'string', 'attributes?': { 'name?': 'string', 'status?': 'string', 'started_at?': 'string', 'resolved_at?': 'string' } } as const;
const api = 'https://betterstack.com/docs/uptime/api';
export const betterstack = defineProvider({
  id: 'betterstack', name: 'Better Stack', docs: `${api}/getting-started-with-uptime-api/`, categories: ['monitoring'],
  fields: [{ name: 'apiToken', title: 'Incidents API token', secret: true, help: 'A team-based token, labeled Incidents, made under API tokens, then Team-based tokens: a global token would need a team named on each call.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://incidents.betterstack.com/api' },
  identify: { request: { path: '/v2/monitors' } },
  paging: { next: { kind: 'nextUrl', next: 'pagination.next' } },
  operations: {
    'incidents.list': { docs: `${api}/list-all-incidents/`, path: '/v5/incidents', paging: 'next', params: { monitor_id: queryInt, per_page: queryInt }, records: 'data', result: { data: [incident] } },
    'incidents.get': { docs: `${api}/list-a-single-incident/`, path: '/v5/incidents/{incident_id}', params: { incident_id: pathStr }, result: { data: incident } },
    'incidents.create': { docs: `${api}/create-a-new-incident/`, method: 'POST', path: '/v5/incidents', params: { requester_email: bodyReq, summary: bodyReq, name: bodyStr }, result: { data: incident } },
    'incidents.update': { docs: `${api}/update-an-existing-incident/`, method: 'PATCH', path: '/v5/incidents/{incident_id}', params: { incident_id: pathStr, metadata: { in: 'body', type: 'unknown', required: true } }, result: { data: incident } },
    'monitors.list': { docs: `${api}/list-all-existing-monitors/`, path: '/v2/monitors', paging: 'next', params: { per_page: queryInt }, records: 'data', result: { data: [{ id: 'string', 'attributes?': { 'pronounceable_name?': 'string', 'status?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } }] } },
  },
});
