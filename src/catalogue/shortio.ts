import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, queryStr } from '../catalogue-helpers.js';
const ref = 'https://developers.short.io/reference';
const link = { idString: 'string', originalURL: 'string', shortURL: 'string', secureShortURL: 'string', 'path?': 'string', 'title?': 'string', 'archived?': 'boolean', 'DomainId?': 'integer' } as const;
const domain = { id: 'integer', hostname: 'string', unicodeHostname: 'string', 'TeamId?': 'integer', createdAt: 'string', updatedAt: 'string' } as const;
export const shortio = defineProvider({
  id: 'shortio', name: 'Short.io', docs: 'https://developers.short.io/docs/creating-an-api-key.md', categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'Secret API key', secret: true, help: 'Make it under Integrations and API in Short.io with Public key off, restricted to a team or a domain: it reaches only those. Short.io names no read-only key: it can also change, archive and delete links, set their targeting, permissions and QR codes, make folders and tag links in bulk, add domains and change their settings, clear a domain\'s statistics, and read each click\'s visitor details (IP address, city, browser and user agent) on its statistics API.' }],
  auth: [{ kind: 'key', send: { header: 'authorization' } }],
  http: { baseUrl: 'https://api.short.io', retry: {} },
  identify: { request: { path: '/api/domains', query: { limit: '1' } } },
  operations: {
    'domains.list': { docs: `${ref}/get_api-domains.md`, path: '/api/domains', params: { limit: { in: 'query', type: 'integer', description: 'Domains in the one page: 100 by default, at most 300.' }, teamId: { in: 'query', type: 'number', description: 'Only the domains of this team.' }, pattern: queryStr }, result: [domain] },
    'links.list': { docs: `${ref}/get_api-links.md`, path: '/api/links', params: { domain_id: { in: 'query', type: 'integer', required: true, description: "The domain's id, from domains.list." }, limit: { in: 'query', type: 'integer', description: 'Under 150, as the guide asks.' }, dateSortOrder: { in: 'query', type: 'string', enum: ['asc', 'desc'] }, folderId: queryStr }, result: { links: [link] } },
    'links.get': { docs: `${ref}/get_links-linkid.md`, path: '/links/{linkId}', notFound: 'null', params: { linkId: { in: 'path', type: 'string', required: true, description: "The link's id, as lnk_… ." } }, result: link },
    'links.create': { docs: `${ref}/post_links.md`, method: 'POST', path: '/links', kind: 'write', params: { originalURL: bodyReq, domain: { in: 'body', type: 'string', required: true, description: 'The domain\'s hostname, from domains.list.' }, path: { in: 'body', type: 'string', description: 'The slug; one is made by the domain\'s settings when left out.' }, title: bodyStr }, result: link },
  },
});
