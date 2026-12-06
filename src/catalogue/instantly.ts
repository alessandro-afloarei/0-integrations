import { defineProvider } from '../catalogue.js';
import { bodyStr, pathStr } from '../catalogue-helpers.js';
const lead = { id: 'string', 'email?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'company_name?': 'string', 'campaign?': 'string', timestamp_created: 'string', timestamp_updated: 'string' } as const;
const written = { first_name: bodyStr, last_name: bodyStr, company_name: bodyStr, job_title: bodyStr, phone: bodyStr, website: bodyStr } as const;
const clearable = { in: 'body', type: 'string', nullable: true } as const;
const patched = { first_name: clearable, last_name: clearable, company_name: clearable, job_title: clearable, phone: clearable, website: clearable } as const;
const limit = { in: 'query', type: 'integer', description: '1 to 100.' } as const;
const ref = 'https://developer.instantly.ai/api-reference';
export const instantly = defineProvider({
  id: 'instantly', name: 'Instantly', docs: 'https://developer.instantly.ai/getting-started/authorization', categories: ['sales'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'An API v2 key, under Settings, then Integrations, then API Keys, with the workspaces:read, campaigns:read, leads:read, leads:create and leads:update scopes.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.instantly.ai/api/v2', retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/workspaces/current' }, id: 'id', name: 'name' },
  paging: { query: { kind: 'cursor', next: 'next_starting_after', send: { query: 'starting_after' } }, body: { kind: 'cursor', next: 'next_starting_after', send: { body: 'starting_after' } } },
  operations: {
    'campaigns.list': { docs: `${ref}/campaign/list-campaign`, path: '/campaigns', paging: 'query', records: 'items', params: { limit }, result: { items: [{ id: 'string', name: 'string', status: 'number', timestamp_created: 'string', timestamp_updated: 'string' }] } },
    'leads.list': { docs: `${ref}/lead/list-leads`, method: 'POST', path: '/leads/list', kind: 'read', paging: 'body', records: 'items', params: { campaign: bodyStr, limit: { in: 'body', type: 'integer', description: '1 to 100.' } }, result: { items: [lead] } },
    'leads.get': { docs: `${ref}/lead/get-lead`, path: '/leads/{id}', notFound: 'null', params: { id: pathStr }, result: lead },
    'leads.create': { docs: `${ref}/lead/create-lead`, method: 'POST', path: '/leads', params: { email: bodyStr, campaign: bodyStr, ...written }, result: lead },
    'leads.update': { docs: `${ref}/lead/patch-lead`, method: 'PATCH', path: '/leads/{id}', params: { id: pathStr, ...patched }, result: lead },
  },
});
