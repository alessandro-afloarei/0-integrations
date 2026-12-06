import { defineProvider } from '../catalogue.js';
import { queryStr } from '../catalogue-helpers.js';
const ref = 'https://dub.co/docs/api-reference';
const link = { id: 'string', domain: 'string', url: 'string', shortLink: 'string', 'title?': 'string', archived: 'boolean', clicks: 'number', createdAt: 'string' } as const;
export const dub = defineProvider({
  id: 'dub', name: 'Dub', docs: `${ref}/authentication.md`, categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: "For your own Dub workspace: Dub keeps API keys for internal integrations and personal projects, and asks an app other workspaces use to sign in with OAuth 2. Make one under Settings, API Keys, in the workspace; a key reaches that workspace alone. By default a key has All permissions: it can also update and delete links, domains, folders and tags, and in Dub Partners create partners and commissions, message partners, approve or reject their applications (Dub emails the partner), create discount codes and track leads and sales. Choose Restricted and give it Links (a Read only key cannot create links); Dub names no key that creates links but cannot also update and delete them. A Machine user, which holds a key instead of you, has the owner role's permissions." }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.dub.co/oauth/authorize', tokenUrl: 'https://api.dub.co/oauth/token', authorizeParams: { response_type: 'code' }, help: "Approving gives the app read and write access to the workspace's links (links.write), and your name and picture (user.read, which Dub always includes): it can also update and delete every link there." }, { kind: 'key', identify: { request: { path: '/links/count' } } }],
  scopes: { default: ['links.write'] },
  http: { baseUrl: 'https://api.dub.co', retry: {} },
  identify: { request: { path: '/oauth/userinfo' }, id: 'workspace.id', name: 'workspace.name' },
  errors: { detail: 'error.code' },
  webhook: { kind: 'hmac', header: 'dub-signature', deliveryId: { body: ['id'] } },
  operations: {
    'links.list': { docs: `${ref}/links/list.md`, path: '/links', params: { domain: { in: 'query', type: 'string', description: 'Only the links of this domain, as ac.me.' }, search: { in: 'query', type: 'string', description: "Matched against each link's slug and destination URL." }, folderId: queryStr, showArchived: { in: 'query', type: 'boolean', description: 'Archived links too: false by default.' }, pageSize: { in: 'query', type: 'integer', description: 'At most 100, the default.' } }, result: [link] },
    'links.get': { docs: `${ref}/links/retrieve.md`, path: '/links/info', notFound: 'null', anyOf: [['domain', 'key'], ['linkId'], ['externalId']], params: { domain: { in: 'query', type: 'string', description: 'For d.to/github, d.to.' }, key: { in: 'query', type: 'string', description: 'For d.to/github, github.' }, linkId: queryStr, externalId: { in: 'query', type: 'string', description: "The link's id in your own system." } }, result: link },
    'links.create': { docs: `${ref}/links/create.md`, method: 'POST', path: '/links', kind: 'write', params: { url: { in: 'body', type: 'string', required: true, description: 'The destination URL.' }, domain: { in: 'body', type: 'string', description: "The workspace's primary domain (else dub.sh) when left out." }, key: { in: 'body', type: 'string', description: 'The slug; a random 7-character one when left out.' }, title: { in: 'body', type: 'string', description: 'The link preview title, used when Custom Link Previews are on.' } }, result: link },
  },
});
