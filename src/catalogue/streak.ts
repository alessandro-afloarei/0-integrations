import { defineProvider } from '../catalogue.js';
import { bodyStr, pathStr } from '../catalogue-helpers.js';
const contact = { key: 'string', 'teamKey?': 'string', 'givenName?': 'string', 'familyName?': 'string', 'emailAddresses?': ['string'], 'title?': 'string', 'creationDate?': 'integer', 'lastSavedTimestamp?': 'integer' } as const;
const written = { givenName: bodyStr, familyName: bodyStr, title: bodyStr } as const;
const emails = 'The contact\'s only email addresses: send every address it keeps, not only a new one.';
const ref = 'https://streak.readme.io/reference';
export const streak = defineProvider({
  id: 'streak', name: 'Streak', docs: 'https://streak.readme.io/docs/authentication', categories: ['crm'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own Streak account. In Gmail, open the Streak sidebar\'s Integrations, then under Streak API: Create New Key. A key has all of the same privileges you have in Streak: every pipeline you can open, with the email threads and files in its boxes, and it can also change and delete boxes, pipelines, contacts and organizations, and share a pipeline with other people, who are emailed.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  http: { baseUrl: 'https://api.streak.com/api' },
  identify: { request: { path: '/v1/users/me' }, id: 'userKey', name: ['displayName', 'email'] },
  errors: { detail: 'errorCode' },
  webhook: { kind: 'token', header: 'x-streak-webhook-token' },
  operations: {
    'contacts.search': { docs: `${ref}/searching-for-boxes-contacts-and-organizations`, path: '/v1/search', params: { query: { in: 'query', type: 'string', required: true, description: 'The search term, such as an email address; boxes and organizations match too.' } }, result: { results: { 'contacts?': [contact] } } },
    'contacts.get': { docs: `${ref}/read-a-contact-1`, path: '/v2/contacts/{contactKey}', params: { contactKey: pathStr }, result: contact },
    'contacts.create': { docs: `${ref}/create-a-contact`, method: 'POST', kind: 'write', path: '/v2/teams/{teamKey}/contacts/', params: { teamKey: pathStr, ...written, emailAddresses: { in: 'body', type: ['string'], required: true, description: 'No address twice.' } }, result: contact },
    'contacts.update': { docs: `${ref}/update-a-contact-1`, method: 'POST', kind: 'write', path: '/v2/contacts/{contactKey}', params: { contactKey: pathStr, ...written, emailAddresses: { in: 'body', type: ['string'], description: emails } }, result: contact },
    'boxes.list': { docs: `${ref}/list-all-boxes-in-pipeline`, path: '/v1/pipelines/{pipelineKey}/boxes', params: { pipelineKey: pathStr }, result: [{ boxKey: 'string', 'name?': 'string', 'pipelineKey?': 'string', 'stageKey?': 'string', 'creationTimestamp?': 'integer', 'lastUpdatedTimestamp?': 'integer' }] },
    'pipelines.list': { docs: `${ref}/list-all-pipelines`, path: '/v1/pipelines', result: [{ pipelineKey: 'string', 'name?': 'string', 'creationTimestamp?': 'integer', 'lastUpdatedTimestamp?': 'integer' }] },
    'teams.list': { docs: `${ref}/get-teams`, path: '/v2/users/me/teams', result: { results: [{ key: 'string', 'name?': 'string', 'creationDate?': 'integer' }] } },
  },
});
