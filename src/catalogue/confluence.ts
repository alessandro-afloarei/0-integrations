import { defineProvider } from '../catalogue.js';

/** Confluence Cloud on a member's 3LO grant: the account is the first site it reaches, its cloud id saved for the API
 * base. A list answers one page, its next link relative to the site: pass back that link's `cursor`. A read is retried
 * only with a `Retry-After`; a 429 reports its reset: https://developer.atlassian.com/cloud/confluence/rate-limiting/
 * An app connecting several Atlassian entries for a person registers an OAuth 2 app each, or later scopes override. */
const page = { id: 'string', 'status?': 'string', 'title?': 'string', 'spaceId?': 'string', 'parentId?': 'string',
  'createdAt?': 'string', 'version?': { 'number?': 'integer', 'createdAt?': 'string' }, '_links?': { 'webui?': 'string' } } as const;
const pageId = { in: 'path', type: 'integer', required: true, description: 'The page\'s id, as a number.' } as const;
const status = { in: 'body', type: 'string', enum: ['current', 'draft'] } as const;
const body = { in: 'body', type: 'unknown', description: 'The body: `{ representation, value }`, the representation `storage`, `atlas_doc_format` or `wiki`.' } as const;
const list = {
  cursor: { in: 'query', type: 'string', description: 'The `cursor` in the previous answer\'s `_links.next`.' },
  limit: { in: 'query', type: 'integer', description: '25 by default, 1 to 250.' },
} as const;
const next = { '_links?': { 'next?': 'string' } } as const;
const ref = 'https://developer.atlassian.com/cloud/confluence/rest/v2';

export const confluence = defineProvider({
  id: 'confluence', name: 'Confluence', docs: 'https://developer.atlassian.com/cloud/confluence/oauth-2-3lo-apps/',
  categories: ['docs'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.atlassian.com/authorize', tokenUrl: 'https://auth.atlassian.com/oauth/token',
    json: true, authorizeParams: { audience: 'api.atlassian.com', prompt: 'consent', response_type: 'code' } }],
  scopes: { default: ['read:page:confluence', 'write:page:confluence', 'read:space:confluence', 'offline_access'] },
  // No revoke, though Atlassian's metadata names an RFC 7009 endpoint: one grant spans the person's sites ("Only one grant
  // exists per app for a given Atlassian account. If a user grants access to more than one Atlassian site for this app,
  // then the additional sites are added to the same grant."), so revoking it would end the app's connections to their
  // other sites too: https://developer.atlassian.com/cloud/confluence/oauth-2-3lo-apps/
  http: { baseUrl: 'https://api.atlassian.com/ex/confluence/{cloudId}', bases: { api: 'https://api.atlassian.com' },
    retry: { onlyStated: true }, rateLimit: { when: [{ status: 429, wait: { header: 'x-ratelimit-reset', unit: 'iso8601' } }] } },
  identify: { request: { base: 'api', path: '/oauth/token/accessible-resources' }, id: '0.id', name: '0.name' },
  save: { cloudId: '0.id' },
  operations: {
    'pages.list': { docs: `${ref}/api-group-page/#api-pages-get`, path: '/wiki/api/v2/pages',
      params: { 'space-id': { in: 'query', type: 'string', description: 'Space ids, comma-separated.' }, ...list },
      result: { results: [page], ...next } },
    'pages.get': { docs: `${ref}/api-group-page/#api-pages-id-get`, path: '/wiki/api/v2/pages/{pageId}', notFound: 'null',
      params: { pageId }, result: page },
    'pages.create': { docs: `${ref}/api-group-page/#api-pages-post`, method: 'POST', path: '/wiki/api/v2/pages',
      params: { spaceId: { in: 'body', type: 'string', required: true },
        status: { ...status, description: 'current (published, the default) or draft.' },
        title: { in: 'body', type: 'string', description: 'Required unless the status is draft.' },
        parentId: { in: 'body', type: 'string', description: 'The parent page; the space\'s homepage when left out.' }, body },
      result: page },
    'pages.update': { docs: `${ref}/api-group-page/#api-pages-id-put`, method: 'PUT', path: '/wiki/api/v2/pages/{pageId}',
      params: { pageId, id: { in: 'body', type: 'string', required: true, description: 'The page\'s id, as in the path.' },
        status: { in: 'body', type: 'current', required: true,
          description: 'Publishes the content as the next version; on a trashed or deleted page, restores it to current and leaves its content as it was.' },
        title: { in: 'body', type: 'string', required: true }, body: { ...body, required: true },
        version: { in: 'body', type: { number: 'integer', 'message?': 'string' }, required: true,
          description: 'The current version number plus one.' } },
      result: page },
    'spaces.list': { docs: `${ref}/api-group-space/#api-spaces-get`, path: '/wiki/api/v2/spaces', params: list,
      result: { results: [{ id: 'string', 'key?': 'string', 'name?': 'string', 'status?': 'string', 'createdAt?': 'string',
        '_links?': { 'webui?': 'string' } }], ...next } },
  },
});
