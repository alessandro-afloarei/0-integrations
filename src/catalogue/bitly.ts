import { defineProvider } from '../catalogue.js';
import { bodyReq } from '../catalogue-helpers.js';
const ref = 'https://dev.bitly.com/api-reference';
const bitlink = { id: 'string', 'link?': 'string', 'long_url?': 'string', 'title?': 'string', 'archived?': 'boolean', 'created_at?': 'string', 'tags?': ['string'], 'expiration_at?': 'string' } as const;
const group = { guid: 'string', name: 'string', organization_guid: 'string', role: 'string', is_active: 'boolean', bsds: ['string'], created: 'string', modified: 'string' } as const;
export const bitly = defineProvider({
  id: 'bitly', name: 'Bitly', docs: 'https://dev.bitly.com/docs/getting-started/authentication/', categories: ['marketing'],
  fields: [{ name: 'accessToken', title: 'Access token', secret: true, help: "For your own Bitly account: Bitly asks an app that acts for other Bitly users to sign them in with OAuth 2. Generate the token under Developer settings, API, in Bitly. Bitly names no way to narrow it: it acts as you in the organizations and groups you belong to, so it can also edit, archive and delete links, move custom back-halves, make and change QR codes, campaigns, channels, custom domains, webhooks and Bitly Sites, register a domain for an organization, change your profile and a group's settings, and start bulk uploads and exports." }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://bitly.com/oauth/authorize', tokenUrl: 'https://api-ssl.bitly.com/oauth/access_token', help: 'Bitly asks for no scopes: approving lets the app act as you in your organizations and groups, so it can also edit, archive and delete your links and change your QR codes, campaigns, channels, domains, webhooks and Bitly Sites, register a domain for an organization, change your profile and a group\'s settings, and start bulk uploads. The token stops working if you leave the account.' }, { kind: 'key' }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api-ssl.bitly.com/v4' },
  identify: { request: { path: '/user' }, id: 'login', name: 'name' },
  errors: { detail: 'message' },
  paging: { links: { kind: 'cursor', next: 'pagination.search_after', send: { query: 'search_after' } } },
  operations: {
    'groups.list': { docs: `${ref}#getGroups`, path: '/groups', params: { organization_guid: { in: 'query', type: 'string', description: 'Only the groups of this organization.' } }, result: { groups: [group] } },
    'bitlinks.list': { docs: `${ref}#getBitlinksByGroup`, path: '/groups/{group_guid}/bitlinks', paging: 'links', records: 'links', params: { group_guid: { in: 'path', type: 'string', required: true, description: "The group's guid, from groups.list." }, size: { in: 'query', type: 'integer', description: 'Links a page, 50 by default.' }, query: { in: 'query', type: 'string', description: 'Text to search for.' }, archived: { in: 'query', type: 'string', enum: ['on', 'off', 'both'], description: 'Archived links too: off by default.' } }, result: { links: [bitlink] } },
    'bitlinks.get': { docs: `${ref}#getBitlink`, path: '/bitlinks/{bitlink}', notFound: 'null', params: { bitlink: { in: 'path', type: 'string', required: true, segments: true, description: 'The link as its domain and back-half, its `/` kept: bit.ly/Gzmskv.' } }, result: bitlink },
    'bitlinks.create': { docs: `${ref}#createBitlink`, method: 'POST', path: '/shorten', kind: 'write', params: { long_url: bodyReq, domain: { in: 'body', type: 'string', description: 'bit.ly by default, or a custom domain of that group: its bsds in groups.list.' }, group_guid: { in: 'body', type: 'string', description: "The group, from groups.list; the user's default group when left out." } }, result: bitlink },
    'bsds.list': { docs: `${ref}#getBSDs`, path: '/bsds', result: { bsds: ['string'] } },
  },
});
