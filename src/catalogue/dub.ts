import { defineProvider } from '../catalogue.js';

/** Dub's short links: OAuth 2 for an app other workspaces connect, then a workspace's API key. Links also carry a
 * `password`, a QR code link, their creator's id, comments, device and country routing, and partner ids: none declared.
 * Dub documents no list of domains. Its referral programme (Dub Partners) is not declared here. A 429 states its
 * `Retry-After` in seconds: https://dub.co/docs/api-reference/rate-limits.md */
const ref = 'https://dub.co/docs/api-reference';
const link = { id: 'string', domain: 'string', url: 'string', shortLink: 'string', 'title?': 'string', archived: 'boolean',
  clicks: 'number', createdAt: 'string' } as const;

export const dub = defineProvider({
  id: 'dub', name: 'Dub', docs: `${ref}/authentication.md`,
  categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: "For your own Dub workspace: Dub keeps API keys for internal integrations and personal projects, and asks an app other workspaces use to sign in with OAuth 2. Make one under Settings, API Keys, in the workspace; a key reaches that workspace alone. By default a key has All permissions: it can also update and delete links, domains, folders and tags, and in Dub Partners create partners and commissions, message partners, approve or reject their applications (Dub emails the partner), create discount codes and track leads and sales. Choose Restricted and give it Links (a Read only key cannot create links); Dub names no key that creates links but cannot also update and delete them. A Machine user, which holds a key instead of you, has the owner role's permissions." }],
  // Any workspace makes an app in its OAuth Apps tab; access tokens last 2 hours, and a refresh replaces both tokens:
  // https://dub.co/docs/integrations/quickstart.md
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.dub.co/oauth/authorize', tokenUrl: 'https://api.dub.co/oauth/token',
    authorizeParams: { response_type: 'code' },
    help: "Approving gives the app read and write access to the workspace's links (links.write), and your name and picture (user.read, which Dub always includes): it can also update and delete every link there." },
  // No page says the user info answers a key: a key connection only checks the key, on the count of its links.
  { kind: 'key', identify: { request: { path: '/links/count' } } }],
  // links.write is "Read and write access to links": the reads need nothing more, and user.read comes by default.
  scopes: { default: ['links.write'] },
  // No revoke: its OAuth page documents none an app can call: https://dub.co/docs/api-reference/authentication.md
  http: { baseUrl: 'https://api.dub.co', retry: {} },
  identify: { request: { path: '/oauth/userinfo' }, id: 'workspace.id', name: 'workspace.name' },
  errors: { detail: 'error.code' },
  // On the Business plan and above; `id` is the "Unique event ID": https://dub.co/docs/webhooks/event-types.md
  webhook: { kind: 'hmac', header: 'dub-signature', deliveryId: { body: ['id'] } },
  operations: {
    // One page: no page ties `startingAfter`'s cursor to a field of the answer, and `page` is deprecated.
    'links.list': { docs: `${ref}/links/list.md`, path: '/links',
      params: { domain: { in: 'query', type: 'string', description: 'Only the links of this domain, as ac.me.' },
        search: { in: 'query', type: 'string', description: "Matched against each link's slug and destination URL." },
        folderId: { in: 'query', type: 'string' },
        showArchived: { in: 'query', type: 'boolean', description: 'Archived links too: false by default.' },
        pageSize: { in: 'query', type: 'integer', description: 'At most 100, the default.' } },
      result: [link] },
    'links.get': { docs: `${ref}/links/retrieve.md`, path: '/links/info', notFound: 'null',
      anyOf: [['domain', 'key'], ['linkId'], ['externalId']],
      params: { domain: { in: 'query', type: 'string', description: 'For d.to/github, d.to.' },
        key: { in: 'query', type: 'string', description: 'For d.to/github, github.' },
        linkId: { in: 'query', type: 'string' },
        externalId: { in: 'query', type: 'string', description: "The link's id in your own system." } },
      result: link },
    // Makes a short link, public at once. A create past the workspace plan's limits is refused (403 exceeded_limit),
    // and a domain and key already in use is a 409. The page does not say whether a URL created again makes another
    // link.
    'links.create': { docs: `${ref}/links/create.md`, method: 'POST', path: '/links', kind: 'write',
      params: { url: { in: 'body', type: 'string', required: true, description: 'The destination URL.' },
        domain: { in: 'body', type: 'string', description: "The workspace's primary domain (else dub.sh) when left out." },
        key: { in: 'body', type: 'string', description: 'The slug; a random 7-character one when left out.' },
        title: { in: 'body', type: 'string', description: 'The link preview title, used when Custom Link Previews are on.' } },
      result: link },
  },
});
