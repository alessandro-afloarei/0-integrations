import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr, queryStr } from '../catalogue-helpers.js';
const contact = { contactId: 'string', email: 'string', 'name?': 'string', 'campaign?': { campaignId: 'string', 'name?': 'string' }, 'origin?': 'string', 'createdOn?': 'string', 'changedOn?': 'string', href: 'string' } as const;
const newsletter = { newsletterId: 'string', href: 'string', 'name?': 'string', 'subject?': 'string', 'type?': 'string', 'status?': 'unknown', 'sendOn?': 'string', 'createdOn?': 'string' } as const;
const perPage = { in: 'query', type: 'integer', description: 'Results a page, 100 by default.' } as const;
const ref = 'https://apireference.getresponse.com/#operation';
const dayOfCycle = { in: 'body', type: 'string', nullable: true, description: 'null: "the contacts is not in the cycle", so its autoresponders send nothing; a day number (as a string, "42") places the contact on that day of the autoresponder cycle, whose messages then email it.' } as const;
export const getresponse = defineProvider({
  id: 'getresponse', name: 'GetResponse', docs: 'https://apidocs.getresponse.com/v3/authentication', categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'Find it at https://app.getresponse.com/api. GetResponse calls the API key its primary method, to be used in most cases. An API key unused for 90 days expires.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.getresponse.com/oauth2_authorize.html', tokenUrl: 'https://api.getresponse.com/v3/token', clientAuth: 'basic', authorizeParams: { response_type: 'code' } }, { kind: 'key', send: { header: 'x-auth-token', value: 'api-key {apiKey}' } }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api.getresponse.com/v3', headers: { 'content-type': 'application/json' }, retry: { onlyStated: true, wait: { header: 'x-ratelimit-reset', unit: 's' } } },
  identify: { request: { path: '/accounts' }, id: 'accountId', name: ['companyName', 'email'] },
  errors: { detail: 'code' },
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'campaigns.list': { docs: `${ref}/getCampaignList`, path: '/campaigns', paging: 'page', params: { 'query[name]': queryStr, perPage }, result: [{ campaignId: 'string', 'name?': 'string', 'languageCode?': 'string', 'isDefault?': 'unknown', 'createdOn?': 'string', 'href?': 'string' }] },
    'contacts.list': { docs: `${ref}/getContactList`, path: '/contacts', paging: 'page', params: { 'query[email]': { in: 'query', type: 'string', description: 'Contacts by email (a like match unless additionalFlags is exactMatch).' }, 'query[campaignId]': { in: 'query', type: 'string', description: 'Contacts of one campaign (contact list).' }, additionalFlags: { in: 'query', type: 'string', description: 'exactMatch matches the email and name given exactly.' }, perPage }, result: [contact] },
    'contacts.get': { docs: `${ref}/getContactById`, path: '/contacts/{contactId}', notFound: 'null', params: { contactId: pathStr }, result: contact },
    'contacts.create': { docs: `${ref}/createContact`, method: 'POST', path: '/contacts', kind: 'write', params: { email: bodyReq, campaign: { in: 'body', type: { campaignId: 'string' }, required: true, description: 'The campaign (contact list) to add the contact to.' }, name: bodyStr, dayOfCycle } },
    'contacts.update': { docs: `${ref}/updateContact`, method: 'POST', path: '/contacts/{contactId}', kind: 'write', params: { contactId: pathStr, name: bodyStr, note: bodyStr, dayOfCycle, campaign: { in: 'body', type: { campaignId: 'string' }, description: '"the contact will be moved from the original campaign (list) to the new campaign (list)", with its activity history and statistics; no page says what a move does for a contact who unsubscribed.' } }, result: contact },
    'newsletters.list': { docs: `${ref}/getNewsletterList`, path: '/newsletters', paging: 'page', params: { 'query[campaignId]': queryStr, perPage }, result: [newsletter] },
    'newsletters.get': { docs: `${ref}/getNewsletter`, path: '/newsletters/{newsletterId}', notFound: 'null', params: { newsletterId: pathStr }, result: newsletter },
  },
});
