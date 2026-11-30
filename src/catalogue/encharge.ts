import { defineProvider } from '../catalogue.js';

/** Encharge's REST API with the account's API key, for your own account. Its OAuth 2 client comes by a form, and the
 * flow names no scope while its operations ask some (`people:read`). It creates and updates people only with a JSON
 * list, and has no campaign read: the entry reads. No page states a limit, a read's error code or a webhook signature:
 * https://app-encharge-resources.s3.amazonaws.com/redoc.html */
const person = { id: 'string', 'email?': 'string', 'userId?': 'string', 'name?': 'string', 'firstName?': 'string',
  'lastName?': 'string' } as const;
const ref = 'https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag';
const identifier = (what: string) => ({ in: 'query', type: 'string', description: `The person's ${what}.` }) as const;

export const encharge = defineProvider({
  id: 'encharge', name: 'Encharge', docs: 'https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/Authentication',
  categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own Encharge account: Encharge asks an app that others use to sign in with OAuth 2, which this connection does not offer. Find it under Account, Info. It reaches everything in your account, sending broadcasts and transactional emails and deleting people included.' }],
  auth: [{ kind: 'key', send: { header: 'x-encharge-token' } }],
  http: { baseUrl: 'https://api.encharge.io/v1' },
  identify: { request: { path: '/accounts/info' }, id: 'accountId', name: 'name' },
  // "Number of records to skip", 0 by default.
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'people' } },
  operations: {
    'segments.list': { docs: `${ref}/Segments/operation/GetSegments`, path: '/segments',
      result: { segments: [{ id: 'number', name: 'string', objectName: 'string', color: 'string' }] } },
    'people.list': { docs: `${ref}/People/operation/GetAllPeople`, path: '/people/all', paging: 'offset', records: 'people',
      params: { limit: { in: 'query', type: 'number', description: 'People a page, 100 by default.' },
        order: { in: 'query', type: 'string', enum: ['asc', 'desc'] } },
      result: { people: [person] } },
    'people.get': { docs: `${ref}/People/operation/GetSpecificPeople`, path: '/people',
      anyOf: [['people[0][email]'], ['people[0][userId]'], ['people[0][id]']],
      params: { 'people[0][email]': identifier('email address'), 'people[0][userId]': identifier('user id'),
        'people[0][id]': identifier('Encharge id'),
        includeArchived: { in: 'query', type: 'boolean', description: 'Archived people are left out unless true.' } },
      result: { users: [person] } },
  },
});
