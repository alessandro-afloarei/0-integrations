import { defineProvider } from '../catalogue.js';

/** Short.io's short links, on a secret key made for a team or a domain. No call names the account: a sign-in only
 * checks the key on the domains list. Links also carry a `password`, their creator (`User`: name, email, photo) and
 * routing rules; domains carry analytics ids and a webhook address: none declared. Click statistics are on another
 * host. A 429 states no wait: https://developers.short.io/changelog/rate-limit-fixed.md */
const ref = 'https://developers.short.io/reference';
// A link's id is `idString`: `id` is being removed, already "for new users and those who did not use API before":
// https://developers.short.io/changelog/breaking-change-deprecation-of-id-property-in-the-link-create-endpoint.md
const link = { idString: 'string', originalURL: 'string', shortURL: 'string', secureShortURL: 'string', 'path?': 'string',
  'title?': 'string', 'archived?': 'boolean', 'DomainId?': 'integer' } as const;
const domain = { id: 'integer', hostname: 'string', unicodeHostname: 'string', 'TeamId?': 'integer', createdAt: 'string',
  updatedAt: 'string' } as const;

export const shortio = defineProvider({
  id: 'shortio', name: 'Short.io', docs: 'https://developers.short.io/docs/creating-an-api-key.md',
  categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'Secret API key', secret: true,
    help: 'Make it under Integrations and API in Short.io with Public key off, restricted to a team or a domain: it reaches only those. Short.io names no read-only key: it can also change, archive and delete links, set their targeting, permissions and QR codes, make folders and tag links in bulk, add domains and change their settings, clear a domain\'s statistics, and read each click\'s visitor details (IP address, city, browser and user agent) on its statistics API.' }],
  auth: [{ kind: 'key', send: { header: 'authorization' } }],
  http: { baseUrl: 'https://api.short.io', retry: {} },
  identify: { request: { path: '/api/domains', query: { limit: '1' } } },
  operations: {
    // One page: no page says what its offset counts.
    'domains.list': { docs: `${ref}/get_api-domains.md`, path: '/api/domains',
      params: { limit: { in: 'query', type: 'integer', description: 'Domains in the one page: 100 by default, at most 300.' },
        teamId: { in: 'query', type: 'number', description: 'Only the domains of this team.' },
        pattern: { in: 'query', type: 'string' } },
      result: [domain] },
    // One page: no page ties `pageToken` to the answer's `nextPageToken`.
    'links.list': { docs: `${ref}/get_api-links.md`, path: '/api/links',
      params: { domain_id: { in: 'query', type: 'integer', required: true, description: "The domain's id, from domains.list." },
        limit: { in: 'query', type: 'integer', description: 'Under 150, as the guide asks.' },
        dateSortOrder: { in: 'query', type: 'string', enum: ['asc', 'desc'] },
        folderId: { in: 'query', type: 'string' } },
      result: { links: [link] } },
    'links.get': { docs: `${ref}/get_links-linkid.md`, path: '/links/{linkId}', notFound: 'null',
      params: { linkId: { in: 'path', type: 'string', required: true, description: "The link's id, as lnk_… ." } },
      result: link },
    // Makes a short link, public at once. Without a path, a long URL already shortened answers that link and makes
    // none; a path already used for another URL is a 409. No page says what a create counts against.
    'links.create': { docs: `${ref}/post_links.md`, method: 'POST', path: '/links', kind: 'write',
      params: { originalURL: { in: 'body', type: 'string', required: true },
        domain: { in: 'body', type: 'string', required: true, description: 'The domain\'s hostname, from domains.list.' },
        path: { in: 'body', type: 'string', description: 'The slug; one is made by the domain\'s settings when left out.' },
        title: { in: 'body', type: 'string' } },
      result: link },
  },
});
