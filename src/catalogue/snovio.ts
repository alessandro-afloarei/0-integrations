import { defineProvider } from '../catalogue.js';

/** Snov.io, every method on https://snov.io/api: 60 requests a minute, credit costs per method, and the v1 reads'
 * inputs sent as form fields (the page's samples; the add as JSON, its JSON tab). Campaigns are its sequences, run on a
 * prospect list. The balance read names no account: a connection has no account id. Searches are a task started, then
 * polled; webhooks are unsigned. */
const prospect = { id: 'string', 'name?': 'string', 'firstName?': 'string', 'lastName?': 'string' } as const;
const api = 'https://snov.io/api';

export const snovio = defineProvider({
  id: 'snovio', name: 'Snov.io', docs: `${api}#Authentification`,
  categories: ['sales'],
  fields: [{ name: 'clientId', title: 'Client ID', help: 'Your id, in your account settings under API.' },
    { name: 'clientSecret', title: 'Client secret', secret: true,
      help: 'Your secret key, in your account settings under API. The API is on paid plans; a free plan asks Snov.io for test access. The pair has no scopes: it can also spend the account\'s credits, create, start, pause and delete campaigns, set a recipient\'s status in a campaign, connect, warm up and delete sender accounts, and add to and change prospect lists and do-not-email lists.' }],
  auth: [{ kind: 'token', request: { url: 'https://api.snov.io/v1/oauth/access_token',
    body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
  http: { baseUrl: 'https://api.snov.io', minIntervalMs: 1000 },
  identify: { request: { path: '/v1/get-balance' } },
  operations: {
    'campaigns.list': { docs: `${api}#UserCampaigns`, path: '/v1/get-user-campaigns',
      result: [{ id: 'integer', 'campaign?': 'string', 'list_id?': 'integer', 'status?': 'string',
        'created_at?': 'integer', 'updated_at?': 'integer', 'started_at?': 'integer' }] },
    // The prospect lists: each one's id is the `listId` that `prospects.list` and `prospects.create` take.
    'lists.list': { docs: `${api}#UserLists`, path: '/v1/get-user-lists',
      result: [{ id: 'integer', 'name?': 'string', 'contacts?': 'integer', 'isDeleted?': 'boolean' }] },
    'prospects.list': { docs: `${api}#ViewProspectsInList`, method: 'POST', kind: 'read', path: '/v1/prospect-list',
      params: { listId: { in: 'form', type: 'integer', required: true },
        page: { in: 'form', type: 'integer', description: 'The page to begin on.' },
        perPage: { in: 'form', type: 'integer', description: 'Prospects per page, at most 5,000.' } },
      result: { prospects: [{ ...prospect, 'emails?': [{ 'email?': 'string' }] }] } },
    'prospects.get': { docs: `${api}#FindProspectbyID`, method: 'POST', kind: 'read', path: '/v1/get-prospect-by-id',
      params: { id: { in: 'form', type: 'string', required: true } },
      result: { data: { ...prospect, 'industry?': 'string', 'country?': 'string', 'locality?': 'string' } } },
    // Adds a prospect to a list: when that list is an active drip campaign's, the campaign starts for them and emails
    // them. Free. `updateContact` is always false: a create never changes an existing prospect.
    'prospects.create': { docs: `${api}#AddProspectToList`, method: 'POST', kind: 'write',
      path: '/v1/add-prospect-to-list',
      anyOf: [['email'], ['socialLinks.linkedIn']],
      params: { listId: { in: 'body', type: 'integer', required: true },
        email: { in: 'body', type: 'string' }, fullName: { in: 'body', type: 'string' },
        firstName: { in: 'body', type: 'string' }, lastName: { in: 'body', type: 'string' },
        position: { in: 'body', type: 'string' }, companyName: { in: 'body', type: 'string' },
        companySite: { in: 'body', type: 'string', description: 'The company\'s website, as http://example.com.' },
        socialLinks: { in: 'body', type: { 'linkedIn?': 'string' },
          description: 'The prospect\'s LinkedIn profile link.' },
        updateContact: { in: 'body', type: false, required: true,
          description: 'Always false: a create never changes an existing prospect.' } },
      result: { 'success?': 'boolean', 'id?': 'string', 'added?': 'boolean', 'updated?': 'boolean' } },
    // Spends 1 credit when a profile is found.
    'people.get': { docs: `${api}#GetProfileByEmail`, method: 'POST', kind: 'write', path: '/v1/get-profile-by-email',
      params: { email: { in: 'form', type: 'string', required: true } },
      result: { id: 'integer', 'name?': 'string', 'firstName?': 'string', 'lastName?': 'string', 'industry?': 'string',
        'country?': 'string', 'locality?': 'string', 'source?': 'string' } },
  },
});
