import { defineProvider } from '../catalogue.js';

/** Outline: OAuth 2 on app.getoutline.com, its app registered under Settings, then Applications, and `published` to
 * sign in other workspaces (https://www.getoutline.com/openapi.json, with the types); or the key, on the cloud or the
 * person's own server, behind the address guard. Each method is a POST with a JSON body; a 429 waits `Retry-After`;
 * lists page by a body `offset`; revoke: https://app.getoutline.com/.well-known/oauth-authorization-server */
const document = { id: 'string', 'title?': 'string', 'collectionId?': 'string', 'parentDocumentId?': 'string',
  'path?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const limit = { limit: { in: 'body', type: 'number' } } as const;
const pagination = { 'offset?': 'number', 'limit?': 'number', 'nextPath?': 'string' } as const;
const fields = { title: { in: 'body', type: 'string' }, text: { in: 'body', type: 'string' },
  collectionId: { in: 'body', type: 'string', nullable: true }, publish: { in: 'body', type: 'boolean' } } as const;
const ref = 'https://www.getoutline.com/developers#tag';

export const outline = defineProvider({
  id: 'outline', name: 'Outline', docs: 'https://www.getoutline.com/developers#description/oauth-20',
  categories: ['docs'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.getoutline.com/oauth/authorize', tokenUrl: 'https://app.getoutline.com/oauth/token',
    authorizeParams: { response_type: 'code' } },
  { kind: 'key', fields: [{ name: 'host', title: 'Outline host', default: 'app.getoutline.com',
    help: 'app.getoutline.com, or the host name of your own Outline, without https://, with its port if it is not 443 (wiki.example.com:8443). A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'Create it under Settings, then API & Apps. If you limit its scopes, give it this space-separated list of endpoints: auth.info documents.list documents.info documents.create documents.update collections.list.' }],
  http: { baseUrl: 'https://{host}/api', host: '*' } }],
  scopes: { default: ['read', 'write'] },
  // RFC 7009, the refresh token first (§2.1): the metadata names the endpoint and no token to send.
  revoke: { url: 'https://app.getoutline.com/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://app.getoutline.com/api', headers: { 'content-type': 'application/json' }, retry: {} },
  identify: { request: { method: 'POST', path: '/auth.info' }, id: 'data.user.id', name: ['data.user.name', 'data.user.email'] },
  errors: { detail: 'error' },
  paging: { offset: { kind: 'offset', send: { body: 'offset' }, list: 'data' } },
  operations: {
    'documents.list': { docs: `${ref}/documents/POST/documents.list`, method: 'POST', path: '/documents.list', kind: 'read',
      paging: 'offset', records: 'data', params: { filters: { in: 'body', type: ['unknown'] }, ...limit },
      result: { data: [document], 'pagination?': pagination } },
    'documents.get': { docs: `${ref}/documents/POST/documents.info`, method: 'POST', path: '/documents.info', kind: 'read',
      notFound: 'null', params: { id: { in: 'body', type: 'string', required: true } }, result: { data: document } },
    'documents.create': { docs: `${ref}/documents/POST/documents.create`, method: 'POST', path: '/documents.create',
      params: { ...fields, parentDocumentId: { in: 'body', type: 'string', nullable: true } }, result: { data: document } },
    'documents.update': { docs: `${ref}/documents/POST/documents.update`, method: 'POST', path: '/documents.update',
      params: { id: { in: 'body', type: 'string', required: true }, ...fields }, result: { data: document } },
    'collections.list': { docs: `${ref}/collections/POST/collections.list`, method: 'POST', path: '/collections.list',
      kind: 'read', paging: 'offset', records: 'data', params: limit,
      result: { data: [{ id: 'string', 'name?': 'string', 'url?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' }],
        'pagination?': pagination } },
  },
});
