import { defineProvider } from '../catalogue.js';
import { bodyStr } from '../catalogue-helpers.js';
const prospect = { id: 'string', 'name?': 'string', 'firstName?': 'string', 'lastName?': 'string' } as const;
const api = 'https://snov.io/api';
export const snovio = defineProvider({
  id: 'snovio', name: 'Snov.io', docs: `${api}#Authentification`, categories: ['sales'],
  fields: [{ name: 'clientId', title: 'Client ID', help: 'Your id, in your account settings under API.' }, { name: 'clientSecret', title: 'Client secret', secret: true, help: 'Your secret key, in your account settings under API. The API is on paid plans; a free plan asks Snov.io for test access. The pair has no scopes: it can also spend the account\'s credits, create, start, pause and delete campaigns, set a recipient\'s status in a campaign, connect, warm up and delete sender accounts, and add to and change prospect lists and do-not-email lists.' }],
  auth: [{ kind: 'token', request: { url: 'https://api.snov.io/v1/oauth/access_token', body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
  http: { baseUrl: 'https://api.snov.io', minIntervalMs: 1000 },
  identify: { request: { path: '/v1/get-balance' } },
  operations: {
    'campaigns.list': { docs: `${api}#UserCampaigns`, path: '/v1/get-user-campaigns', result: [{ id: 'integer', 'campaign?': 'string', 'list_id?': 'integer', 'status?': 'string', 'created_at?': 'integer', 'updated_at?': 'integer', 'started_at?': 'integer' }] },
    'lists.list': { docs: `${api}#UserLists`, path: '/v1/get-user-lists', result: [{ id: 'integer', 'name?': 'string', 'contacts?': 'integer', 'isDeleted?': 'boolean' }] },
    'prospects.list': { docs: `${api}#ViewProspectsInList`, method: 'POST', kind: 'read', path: '/v1/prospect-list', params: { listId: { in: 'form', type: 'integer', required: true }, page: { in: 'form', type: 'integer', description: 'The page to begin on.' }, perPage: { in: 'form', type: 'integer', description: 'Prospects per page, at most 5,000.' } }, result: { prospects: [{ ...prospect, 'emails?': [{ 'email?': 'string' }] }] } },
    'prospects.get': { docs: `${api}#FindProspectbyID`, method: 'POST', kind: 'read', path: '/v1/get-prospect-by-id', params: { id: { in: 'form', type: 'string', required: true } }, result: { data: { ...prospect, 'industry?': 'string', 'country?': 'string', 'locality?': 'string' } } },
    'prospects.create': { docs: `${api}#AddProspectToList`, method: 'POST', kind: 'write', path: '/v1/add-prospect-to-list', anyOf: [['email'], ['socialLinks.linkedIn']], params: { listId: { in: 'body', type: 'integer', required: true }, email: bodyStr, fullName: bodyStr, firstName: bodyStr, lastName: bodyStr, position: bodyStr, companyName: bodyStr, companySite: { in: 'body', type: 'string', description: 'The company\'s website, as http://example.com.' }, socialLinks: { in: 'body', type: { 'linkedIn?': 'string' }, description: 'The prospect\'s LinkedIn profile link.' }, updateContact: { in: 'body', type: false, required: true, description: 'Always false: a create never changes an existing prospect.' } }, result: { 'success?': 'boolean', 'id?': 'string', 'added?': 'boolean', 'updated?': 'boolean' } },
    'people.get': { docs: `${api}#GetProfileByEmail`, method: 'POST', kind: 'write', path: '/v1/get-profile-by-email', params: { email: { in: 'form', type: 'string', required: true } }, result: { id: 'integer', 'name?': 'string', 'firstName?': 'string', 'lastName?': 'string', 'industry?': 'string', 'country?': 'string', 'locality?': 'string', 'source?': 'string' } },
  },
});
