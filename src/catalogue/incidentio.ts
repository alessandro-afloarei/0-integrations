import { bodyReq, bodyStr, defineProvider, pathStr, queryInt } from '../catalogue-helpers.js';
const incident = { id: 'string', reference: 'string', name: 'string', incident_status: { id: 'string', name: 'string', category: 'string' }, 'severity?': { id: 'string', name: 'string' }, 'permalink?': 'string', created_at: 'string', updated_at: 'string' } as const;
const api = 'https://docs.incident.io/api-reference';
export const incidentio = defineProvider({
  id: 'incidentio', name: 'incident.io', docs: `${api}/introduction`, categories: ['monitoring'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'An organization API key made for the app under Settings, then API keys, not a user API key (user credentials may not be shared), with the View data, Create incidents and Edit incidents permissions, and View all incident data for private incidents.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.incident.io', retry: {} },
  identify: { request: { path: '/v1/identity' }, name: 'identity.name' },
  paging: { after: { kind: 'cursor', next: 'pagination_meta.after', send: { query: 'after' } } },
  errors: { detail: 'errors.0.code' },
  operations: {
    'incidents.list': { docs: `${api}/incidents-v2/list`, path: '/v2/incidents', paging: 'after', params: { page_size: queryInt }, records: 'incidents', result: { incidents: [incident] } },
    'incidents.get': { docs: `${api}/incidents-v2/show`, path: '/v2/incidents/{id}', notFound: 'null', params: { id: pathStr }, result: { incident } },
    'incidents.create': { docs: `${api}/incidents-v2/create`, method: 'POST', path: '/v2/incidents', once: { name: 'idempotency_key' }, params: { idempotency_key: bodyReq, visibility: { ...bodyReq, enum: ['public', 'private'] }, name: bodyStr, summary: bodyStr, severity_id: bodyStr, incident_status_id: bodyStr }, result: { incident } },
    'incidents.update': { docs: `${api}/incidents-v2/edit`, method: 'POST', path: '/v2/incidents/{id}/actions/edit', params: { id: pathStr, notify_incident_channel: { in: 'body', type: 'boolean', required: true }, incident: { in: 'body', required: true, type: { 'name?': 'string', 'summary?': 'string', 'severity_id?': 'string', 'incident_status_id?': 'string' } } }, result: { incident } },
    'severities.list': { docs: `${api}/severities-v1/list`, path: '/v1/severities', result: { severities: [{ id: 'string', name: 'string', rank: 'integer', created_at: 'string', updated_at: 'string' }] } },
  },
});
