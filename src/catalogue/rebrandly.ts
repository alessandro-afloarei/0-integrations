import { defineProvider } from '../catalogue.js';

/** Rebrandly API v1, on its API key alone: its OAuth 2 is open only to apps Rebrandly has authorized first. A
 * workspace's owner and plan are left out. A 429 states no wait; its reset header is `X-rate-limit-reset` on one
 * page and `X-RateLimit-Reset`, a Unix timestamp, on another: https://developers.rebrandly.com/docs/troubleshooting.md
 * Links and domains page by the last id read: https://developers.rebrandly.com/docs/understanding-pagination.md */
const ref = 'https://developers.rebrandly.com/reference';
const link = { id: 'string', destination: 'string', shortUrl: 'string', 'title?': 'string', 'domainName?': 'string',
  'clicks?': 'integer', status: 'string', createdAt: 'string' } as const;
const workspace = { in: 'header', type: 'string', description: "The workspace's id, from workspaces.list; the main workspace when left out." } as const;
const limit = { in: 'query', type: 'integer', description: 'At most 25, the default.' } as const;

export const rebrandly = defineProvider({
  id: 'rebrandly', name: 'Rebrandly', docs: 'https://developers.rebrandly.com/docs/api-key-authentication.md',
  categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: "For your own Rebrandly account: Rebrandly asks an app that acts for other Rebrandly accounts to use its OAuth 2, which it opens only to apps it has authorized. Make a key under API keys in your Rebrandly dashboard. Rebrandly names no way to narrow it: it reaches the whole account and every workspace you belong to, so it can also change and delete links, attach tags and scripts, add, share and delete domains, create and delete workspaces, invite people to them by email and manage teammates, make apps, and change the account's billing details." }],
  auth: [{ kind: 'key', send: { header: 'apikey' } }],
  http: { baseUrl: 'https://api.rebrandly.com/v1', retry: {} },
  identify: { request: { path: '/account' }, id: 'id', name: ['fullName', 'email'] },
  errors: { detail: 'code' },
  paging: { last: { kind: 'last', next: 'id', send: { query: 'last' } } },
  operations: {
    // The workspaces a create must name. One page: its reference lists an offset it does not explain, and no last.
    'workspaces.list': { docs: `${ref}/getsharedworkspaces.md`, path: '/workspaces',
      params: { limit: { in: 'query', type: 'integer', description: 'Workspaces a page, 25 by default.' } },
      result: [{ id: 'string', 'name?': 'string', 'default?': 'boolean', 'type?': 'string', 'role?': 'string', 'createdAt?': 'string' }] },
    'links.list': { docs: `${ref}/getlinks.md`, path: '/links', paging: 'last',
      params: { workspace, limit, orderDir: { in: 'query', type: 'string', enum: ['asc', 'desc'], description: 'asc by default.' },
        'domain.id': { in: 'query', type: 'string', description: 'Only the links on this domain, from domains.list.' },
        slashtag: { in: 'query', type: 'string', description: 'The link with exactly this slashtag.' } },
      result: [link] },
    'links.get': { docs: `${ref}/getlink.md`, path: '/links/{link_id}', notFound: 'null',
      params: { workspace, link_id: { in: 'path', type: 'string', required: true } }, result: link },
    // Makes a short link, public at once, counted against the plan's links (403 LimitExceeded past them); a slashtag
    // already taken is 403 AlreadyExists. No page says whether a destination created again makes another link.
    // Its page requires the workspace header; a guide of Rebrandly's creates a link without it:
    // https://developers.rebrandly.com/docs/get-started.md
    'links.create': { docs: `${ref}/createlink.md`, method: 'POST', path: '/links', kind: 'write',
      params: { workspace: { ...workspace, required: true, description: "The workspace's id, from workspaces.list: its page requires it." },
        destination: { in: 'body', type: 'string', required: true, description: 'The URL the link redirects to.' },
        domainId: { in: 'body', type: 'string', description: 'A verified domain shared with the workspace, from domains.list.' },
        slashtag: { in: 'body', type: 'string', description: 'The path after the domain; made when left out.' },
        title: { in: 'body', type: 'string' } },
      result: link },
    'domains.list': { docs: `${ref}/getshareddomains.md`, path: '/domains', paging: 'last',
      params: { workspace, limit, active: { in: 'query', type: 'boolean' }, verified: { in: 'query', type: 'boolean' },
        type: { in: 'query', type: 'string', enum: ['user', 'service'] } },
      result: [{ id: 'string', fullName: 'string', 'topLevelDomain?': 'string', 'type?': 'string', 'status?': { 'dns?': 'string' },
        'createdAt?': 'string', 'updatedAt?': 'string' }] },
  },
});
