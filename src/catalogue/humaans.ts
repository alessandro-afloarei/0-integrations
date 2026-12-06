import { defineProvider } from '../catalogue.js';
import { pathStr, queryStr } from '../catalogue-helpers.js';
const person = { id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'email?': 'string', 'status?': 'string', 'locationId?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const timeAway = { id: 'string', 'personId?': 'string', 'startDate?': 'string', 'endDate?': 'string', 'timeAwayTypeId?': 'string', 'requestStatus?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const limit = { $limit: { in: 'query', type: 'integer', description: '100 by default, 250 at most.' } } as const;
const id = { id: pathStr } as const;
const ref = 'https://docs.humaans.io/api/';
export const humaans = defineProvider({
  id: 'humaans', name: 'Humaans', docs: `${ref}#authentication`, categories: ['hr'],
  fields: [{ name: 'accessToken', title: 'API access token', secret: true, help: 'From the API tokens page in Humaans. This entry reads with the public:read scope, and orgModel:read for org units; a token acts within its creator\'s role, so make it as an Owner or Admin to read every profile.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://app.humaans.io/api', minIntervalMs: 143, retry: {} },
  errors: { detail: 'name' },
  identify: { request: { path: '/me' }, id: 'id', name: 'email' },
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
  paging: { skip: { kind: 'offset', send: { query: '$skip' }, list: 'data' } },
  operations: {
    'people.list': { docs: `${ref}#list-all-people`, path: '/people', paging: 'skip', records: 'data', params: { email: { in: 'query', type: 'string', description: 'The work email.' }, status: { in: 'query', type: 'string', enum: ['all', 'newHire', 'active', 'offboarded'], description: '`active` by default.' }, ...limit }, result: { data: [person] } },
    'people.get': { docs: `${ref}#retrieve-a-person`, path: '/people/{id}', notFound: 'null', params: id, result: person },
    'orgUnits.list': { docs: `${ref}#list-all-org-units`, path: '/org-units', paging: 'skip', records: 'data', params: limit, result: { data: [{ id: 'string', 'name?': 'string', 'code?': 'string', 'parentId?': 'string', 'orgHierarchyId?': 'string', 'isArchived?': 'boolean', 'createdAt?': 'string', 'updatedAt?': 'string' }] } },
    'locations.list': { docs: `${ref}#list-all-locations`, path: '/locations', paging: 'skip', records: 'data', params: limit, result: { data: [{ id: 'string', 'label?': 'string', 'code?': 'string', 'city?': 'string', 'countryCode?': 'string', 'timezone?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' }] } },
    'timeAway.list': { docs: `${ref}#list-all-time-away`, path: '/time-away', paging: 'skip', records: 'data', params: { personId: queryStr, requestStatus: { in: 'query', type: 'string', description: '`pending`, `approved` or `declined`, where approvals are on.' }, ...limit }, result: { data: [timeAway] } },
    'timeAway.get': { docs: `${ref}#retrieve-a-time-away`, path: '/time-away/{id}', notFound: 'null', params: id, result: timeAway },
    'timeAwayTypes.list': { docs: `${ref}#list-all-time-away-types`, path: '/time-away-types', paging: 'skip', records: 'data', params: limit, result: { data: [{ id: 'string', 'name?': 'string', 'category?': 'string', 'baseType?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' }] } },
  },
});
