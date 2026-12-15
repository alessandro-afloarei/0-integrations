import { defineProvider } from '../catalogue-helpers.js';
const ref = 'https://docs.pydio.com/latest/developer-guide/rest-api/tree-service';
const node = { Path: 'string', 'Uuid?': 'string', 'Type?': 'string', 'Size?': 'string', 'MTime?': 'string', 'Etag?': 'string' } as const;
export const pydio = defineProvider({
  id: 'pydio', name: 'Pydio Cells', docs: 'https://docs.pydio.com/latest/developer-guide/introduction/authentication/', categories: ['storage'],
  fields: [{ name: 'host', title: 'Pydio Cells host', help: 'The host name of your own Pydio Cells server, without https://, as its site\'s External URL gives it (the address people open to connect, which a reverse proxy can expose); if that URL has a port other than 443, add it (cells.example.com:8443). It must answer on HTTPS with a publicly trusted certificate: a site on plain HTTP, or on the self-signed certificate Cells generates for its default 0.0.0.0:8080, cannot connect. Its admin first registers this app there as an OAuth 2 client (Enterprise: Authentication, then + OAUTH2 Client; Home: staticClients in pydio.json), with the scope openid email profile pydio offline and the app\'s callback URL; a server without that client cannot connect.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/oidc/oauth2/auth', tokenUrl: 'https://{host}/oidc/oauth2/token', clientAuth: 'basic', authorizeParams: { response_type: 'code' }, help: "It reaches all you may do on your Pydio Cells server, deleting and sharing included, and through the server's S3 API it can read and write your files' contents." }],
  scopes: { default: ['openid', 'email', 'profile', 'pydio', 'offline'] },
  http: { baseUrl: 'https://{host}/a', host: '*' },
  identify: { request: { path: '/user-meta/namespace' } },
  operations: {
    'files.get': { docs: `${ref}/get-a-tree-stat-node/`, path: '/tree/stat/{Node}', params: { Node: { in: 'path', type: 'string', required: true, segments: true, description: "The file's or folder's path, its workspace's slug first, with no leading `/`: `personal-files/folder/file.txt`." } }, result: { 'Node?': node } },
    'files.list': { docs: `${ref}/post-a-tree-stats/`, method: 'POST', kind: 'read', path: '/tree/stats', params: { NodePaths: { in: 'body', type: ['string'], description: 'The paths to read; a path ending in `/*` lists a folder\'s children, and `/*` the workspaces.' }, Limit: { in: 'body', type: 'integer', description: 'At most this many nodes.' }, Offset: { in: 'body', type: 'integer', description: 'The position the listing starts at.' } }, result: { 'Nodes?': [node], 'Pagination?': { 'Total?': 'integer', 'CurrentOffset?': 'integer', 'NextOffset?': 'integer', 'Limit?': 'integer' } } },
  },
});
