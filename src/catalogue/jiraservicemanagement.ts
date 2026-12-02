import { defineProvider } from '../catalogue.js';

/** Jira Service Management Cloud on a member's 3LO grant. The account is the first site the grant reaches: its cloud
 * id is saved, and the API base takes it as a path segment. A list pages by `start`, counted from 0. No customer list:
 * it needs `manage:servicedesk-customer`, which also creates and deletes customers. It is its own entry beside `jira`.
 * An app connecting several Atlassian entries for a person registers an OAuth 2 app each, or later scopes override. */
const ref = 'https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request';
const request = { issueId: 'string', 'issueKey?': 'string', 'summary?': 'string', 'serviceDeskId?': 'string', 'requestTypeId?': 'string',
  'currentStatus?': { 'status?': 'string', 'statusCategory?': 'string' }, 'createdDate?': { 'iso8601?': 'string' }, '_links?': { 'web?': 'string' } } as const;
const issueIdOrKey = { in: 'path', type: 'string', required: true, description: 'The request\'s id or key, such as HELPDESK-1.' } as const;
const limit = { in: 'query', type: 'integer', description: '50 by default.' } as const;

export const jiraservicemanagement = defineProvider({
  id: 'jiraservicemanagement', name: 'Jira Service Management',
  docs: 'https://developer.atlassian.com/cloud/jira/service-desk/oauth-2-authorization-code-grants-3lo-for-apps/',
  categories: ['support'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.atlassian.com/authorize', tokenUrl: 'https://auth.atlassian.com/oauth/token',
    json: true, authorizeParams: { audience: 'api.atlassian.com', prompt: 'consent', response_type: 'code' },
    help: 'Reads the customer requests you can see on each site you grant, with their approvals, attachments and their files, comments, participants, status, feedback, your notification setting and the transitions you can make; the service desks and request types, with their fields, properties and groups, and which request types a person may submit or administer; the knowledge base\'s articles across every service desk; and the IDs of the site\'s Assets (formerly Insight) workspaces.' }],
  scopes: { default: ['read:servicedesk-request', 'offline_access'] },
  // No revoke, though Atlassian's metadata names an RFC 7009 endpoint: one grant spans the person's sites ("Only one grant
  // exists per app for a given Atlassian account. If a user grants access to more than one Atlassian site for this app,
  // then the additional sites are added to the same grant."), so revoking it would end the app's connections to their
  // other sites too: https://developer.atlassian.com/cloud/jira/service-desk/oauth-2-authorization-code-grants-3lo-for-apps/
  http: { baseUrl: 'https://api.atlassian.com/ex/jira/{cloudId}/rest/servicedeskapi', bases: { api: 'https://api.atlassian.com' } },
  identify: { request: { base: 'api', path: '/oauth/token/accessible-resources' }, id: '0.id', name: '0.name' },
  save: { cloudId: '0.id' },
  paging: { start: { kind: 'offset', send: { query: 'start' }, list: 'values' } },
  operations: {
    // Not every request of a desk: without `requestOwnership` (left out), "filtering defaults to `OWNED_REQUESTS`,
    // `PARTICIPATED_REQUESTS`, and `ALL_ORGANIZATIONS`": the person's own, those they join, their organizations'.
    'requests.list': { docs: `${ref}/#api-rest-servicedeskapi-request-get`, path: '/request', paging: 'start', records: 'values',
      params: { serviceDeskId: { in: 'query', type: 'integer', description: 'Only this service desk\'s requests.' }, limit },
      result: { values: [request] } },
    'requests.get': { docs: `${ref}/#api-rest-servicedeskapi-request-issueidorkey-get`, path: '/request/{issueIdOrKey}', notFound: 'null',
      params: { issueIdOrKey }, result: request },
    // Public and internal comments alike: `public` and `internal` both default to true.
    'comments.list': { docs: `${ref}/#api-rest-servicedeskapi-request-issueidorkey-comment-get`, path: '/request/{issueIdOrKey}/comment',
      paging: 'start', records: 'values', params: { issueIdOrKey, limit },
      result: { values: [{ id: 'string', 'body?': 'unknown', 'public?': 'boolean', 'created?': { 'iso8601?': 'string' },
        'author?': { 'accountId?': 'string' } }] } },
  },
});
