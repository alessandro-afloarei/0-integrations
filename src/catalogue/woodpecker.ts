import { defineProvider } from '../catalogue.js';

/** Woodpecker, pages under https://developers.woodpecker.co/docs/: one request at a time per account, six queued, then
 * a 429 (getting-started/rate-limiting), a v1 path's rate limit a 409 `E_TOO_MANY_REQUESTS` (prospects). Campaigns are
 * its sequences. No read names the account: a connection has no account id. The prospect lists answer an empty result
 * as a 200 object, not a list, so they are left out; webhooks are unsigned (webhooks). */
const prospect = { email: 'string', 'first_name?': 'string', 'last_name?': 'string', 'company?': 'string',
  'title?': 'string', 'phone?': 'string', 'website?': 'string', 'linkedin_url?': 'string' } as const;
const prospects = { 'prospects?': [{ 'id?': 'integer', 'email?': 'string', 'status?': 'string', 'code?': 'string' }],
  'status?': { 'status?': 'string', 'code?': 'string' } } as const;
const ref = 'https://developers.woodpecker.co/docs';

export const woodpecker = defineProvider({
  id: 'woodpecker', name: 'Woodpecker', docs: `${ref}/getting-started/authentication`,
  categories: ['sales'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'Under Add-ons, then API & Integrations, then API keys: Create a key. The account needs the "API keys & integrations" add-on (trial accounts have it); an agency connects a client account with that account\'s own key. A key has no scopes: it can also run, pause, stop and delete campaigns, send an email and reply to prospects by email and on LinkedIn, delete prospects, connect mailboxes, spend the account\'s credits on enrichments, buy domains and mailboxes from its prepaid funds and, on an agency account, manage client companies, their keys and their guests.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: { baseUrl: 'https://api.woodpecker.co/rest', retry: {},
    rateLimit: { when: [{ status: 409, detail: 'E_TOO_MANY_REQUESTS' }] } },
  identify: { request: { path: '/v1/me' } },
  errors: { detail: 'status.code' },
  operations: {
    'campaigns.list': { docs: `${ref}/campaigns/GET-campaign-list-v1`, path: '/v1/campaign_list', noContent: 'null',
      params: { status: { in: 'query', type: 'string',
        description: 'Comma-separated statuses: RUNNING, DRAFT, EDITED, PAUSED, STOPPED, COMPLETED.' } },
      result: [{ id: 'integer', 'name?': 'string', 'status?': 'string', 'created?': 'string',
        'folder_id?': 'integer' }] },
    // Adds prospects to the account's prospect list, in no campaign; a prospect already there is left unchanged.
    'prospects.create': { docs: `${ref}/prospects/POST-add-prospects-list`, method: 'POST', kind: 'write',
      path: '/v1/add_prospects_list',
      params: { prospects: { in: 'body', type: [prospect], required: true,
        description: 'Up to 20,000 prospects, each with its email.' },
        file_name: { in: 'body', type: 'string', description: 'The import batch\'s name.' } },
      result: prospects },
    // Changes the fields sent of prospects found by email, keeping the others; a prospect not there yet is added.
    'prospects.update': { docs: `${ref}/prospects/POST-update-prospect-list`, method: 'POST', kind: 'write',
      path: '/v1/add_prospects_list',
      params: { update: { in: 'body', type: true, required: true },
        prospects: { in: 'body', type: [prospect], required: true,
          description: 'Up to 20,000 prospects, each found by its email.' },
        file_name: { in: 'body', type: 'string',
          description: 'The import batch\'s name; left out, it clears the name the prospects were imported under.' } },
      result: prospects },
    // Adds prospects to a campaign, and any new one to the prospect list: a running campaign then emails them. A
    // prospect whose status is not ACTIVE (replied, bounced, opted out) is refused.
    'campaignProspects.create': { docs: `${ref}/prospects/POST-add-prospects-campaign`, method: 'POST', kind: 'write',
      path: '/v1/add_prospects_campaign',
      params: { campaign: { in: 'body', type: { campaign_id: 'integer', 'send_after?': 'string' }, required: true,
        description: '`send_after` is the earliest time the prospects may be contacted (ISO 8601).' },
        prospects: { in: 'body', type: [prospect], required: true,
          description: 'Up to 20,000 prospects, each with its email; a prospect already in the list keeps its data.' },
        file_name: { in: 'body', type: 'string', description: 'The import batch\'s name.' } },
      result: prospects },
  },
});
