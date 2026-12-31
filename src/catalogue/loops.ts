import { bodyReq, bodyStr, defineProvider, pathStr, queryStr } from '../catalogue-helpers.js';
const contact = { id: 'string', 'email?': 'string', 'firstName?': 'string', 'lastName?': 'string', 'subscribed?': 'boolean', 'userGroup?': 'string', 'userId?': 'string', 'optInStatus?': 'string' } as const;
const fields = { firstName: bodyStr, lastName: bodyStr, subscribed: { in: 'body', type: 'boolean', description: 'Whether the contact gets campaign and workflow emails; new contacts are subscribed. On an update false unsubscribes and true re-subscribes one who unsubscribed; leave it out otherwise.' }, userGroup: bodyStr, source: { in: 'body', type: 'string', description: 'API by default.' }, mailingLists: { in: 'body', type: 'unknown', description: 'Mailing list ids, each true to add the contact or false to remove it.' } } as const;
const campaign = { id: 'string', url: 'string', name: 'string', status: 'string', createdAt: 'string', updatedAt: 'string', 'emailMessageId?': 'string', 'mailingListId?': 'string' } as const;
const audience = { mailingListId: { in: 'body', type: 'string', nullable: true }, audienceSegmentId: { in: 'body', type: 'string', nullable: true }, campaignGroupId: bodyStr } as const;
const ref = 'https://loops.so/docs/api-reference';
export const loops = defineProvider({
  id: 'loops', name: 'Loops', docs: `${ref}/intro`, categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'From Settings, API in Loops; it is shown once.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://app.loops.so/api', retry: {} },
  identify: { request: { path: '/v1/api-key' }, name: 'teamName' },
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
  paging: { cursor: { kind: 'cursor', next: 'pagination.nextCursor', send: { query: 'cursor' } } },
  operations: {
    'lists.list': { docs: `${ref}/list-mailing-lists`, path: '/v1/lists', result: [{ id: 'string', name: 'string', 'description?': 'string', isPublic: 'boolean' }] },
    'contacts.get': { docs: `${ref}/find-contact`, path: '/v1/contacts/find', params: { email: { in: 'query', type: 'string', description: 'Not with userId.' }, userId: { in: 'query', type: 'string', description: 'Not with email.' } }, anyOf: [['email'], ['userId']], result: [contact] },
    'contacts.create': { docs: `${ref}/create-contact`, method: 'POST', path: '/v1/contacts/create', kind: 'write', params: { email: bodyReq, userId: bodyStr, ...fields }, result: { success: 'boolean', id: 'string' } },
    'contacts.update': { docs: `${ref}/update-contact`, method: 'PUT', path: '/v1/contacts/update', kind: 'write', params: { email: bodyStr, userId: bodyStr, ...fields }, anyOf: [['email'], ['userId']], result: { success: 'boolean', id: 'string' } },
    'campaigns.list': { docs: `${ref}/list-campaigns`, path: '/v1/campaigns', paging: 'cursor', records: 'data', params: { perPage: { in: 'query', type: 'string', description: '10 to 50, 20 by default.' }, campaignGroupId: queryStr }, result: { data: [campaign] } },
    'campaigns.get': { docs: `${ref}/get-campaign`, path: '/v1/campaigns/{campaignId}', notFound: 'null', params: { campaignId: pathStr }, result: campaign },
    'campaigns.create': { docs: `${ref}/create-campaign`, method: 'POST', path: '/v1/campaigns', kind: 'write', params: { name: bodyReq, ...audience }, result: campaign },
    'events.create': { docs: `${ref}/send-event`, method: 'POST', path: '/v1/events/send', kind: 'write', once: { name: 'idempotency-key', max: 100 }, params: { eventName: bodyReq, email: bodyStr, userId: bodyStr, eventProperties: { in: 'body', type: 'unknown' }, mailingLists: { in: 'body', type: 'unknown', description: 'Mailing list ids, each true to add the contact or false to remove it.' }, 'idempotency-key': { in: 'header', type: 'string', description: 'Up to 100 characters, unique per request, to avoid duplicate emails.' } }, anyOf: [['email'], ['userId']], result: { success: 'boolean' } },
  },
});
