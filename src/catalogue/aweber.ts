import { bodyReq, bodyStr, defineProvider, pathInt } from '../catalogue-helpers.js';
const subscriber = { id: 'integer', 'email?': 'string', 'name?': 'string', 'status?': 'string', 'is_verified?': 'boolean', 'subscribed_at?': 'string', 'unsubscribed_at?': 'string', 'tags?': ['string'] } as const;
const broadcast = { broadcast_id: 'integer', 'uuid?': 'string', 'subject?': 'string', 'status?': 'string', 'scheduled_for?': 'string', 'sent_at?': 'string' } as const;
const size = { in: 'query', type: 'integer', description: 'Entries a page, 100 by default.' } as const;
const ref = 'https://api.aweber.com/#tag';
export const aweber = defineProvider({
  id: 'aweber', name: 'AWeber', docs: `${ref}/Authentication-Overview`, categories: ['marketing'],
  // The client's header, as https://api.aweber.com/#tag/OAuth-2.0-Reference gives it, read 2026-12-30:
  // A base-64 encoded string for `client_id:client_secret`.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.aweber.com/oauth2/authorize', tokenUrl: 'https://auth.aweber.com/oauth2/token', pkce: false, clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' } }],
  scopes: { default: ['account.read', 'list.read', 'subscriber.read', 'subscriber.write', 'email.read'] },
  revoke: { url: 'https://auth.aweber.com/oauth2/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.aweber.com/1.0/accounts/{accountId}', bases: { api: 'https://api.aweber.com/1.0' }, retry: { defaultWaitMs: 60000 }, rateLimit: { when: [{ status: 403, path: 'error.message', equals: 'Rate Limit Error' }], defaultWaitMs: 60000 } },
  identify: { request: { base: 'api', path: '/accounts' }, id: 'entries.0.id', name: 'entries.0.company' },
  save: { accountId: 'entries.0.id' },
  errors: { detail: 'error.type' },
  paging: { next: { kind: 'nextUrl', next: 'next_collection_link' } },
  operations: {
    'lists.list': { docs: `${ref}/Lists`, path: '/lists', paging: 'next', records: 'entries', params: { 'ws.size': size }, result: { entries: [{ id: 'integer', 'name?': 'string', 'unique_list_id?': 'string', 'total_subscribers?': 'integer', 'total_subscribed_subscribers?': 'integer' }] } },
    'subscribers.list': { docs: `${ref}/Subscribers`, path: '/lists/{listId}/subscribers', paging: 'next', records: 'entries', params: { listId: pathInt, 'ws.size': size, sort_order: { in: 'query', type: 'string', enum: ['asc', 'desc'], description: 'By the order the subscribers were added to the list; asc by default.' } }, result: { entries: [subscriber] } },
    'subscribers.get': { docs: `${ref}/Subscribers`, path: '/lists/{listId}/subscribers/{subscriberId}', notFound: 'null', params: { listId: pathInt, subscriberId: pathInt }, result: subscriber },
    'subscribers.create': { docs: `${ref}/Subscribers`, method: 'POST', path: '/lists/{listId}/subscribers', kind: 'write', params: { listId: pathInt, email: bodyReq, name: bodyStr, misc_notes: bodyStr, last_followup_message_number_sent: { in: 'body', type: 'integer', description: 'The follow-up last sent: 0 (the default) sends the 1st (autoresponse) follow-up, and on an existing subscriber (update_existing) restarts its follow-ups; 1001 sends no follow-ups.' }, update_existing: { in: 'body', type: 'string', enum: ['true', 'false'], description: 'true updates a subscriber already on the list (tags appended, its status unchanged) instead of answering 400.' } } },
    'subscribers.update': { docs: `${ref}/Subscribers`, method: 'PATCH', path: '/lists/{listId}/subscribers/{subscriberId}', kind: 'write', params: { listId: pathInt, subscriberId: pathInt, name: bodyStr, email: bodyStr, misc_notes: bodyStr, status: { in: 'body', type: 'string', enum: ['subscribed', 'unsubscribed'], description: 'The page lists both as writable ("you cannot set a subscriber\'s status to unconfirmed"); no page says what subscribed does for a person who unsubscribed.' } }, result: subscriber },
    'broadcasts.list': { docs: `${ref}/Broadcasts`, path: '/lists/{listId}/broadcasts', paging: 'next', records: 'entries', params: { listId: pathInt, status: { in: 'query', type: 'string', enum: ['draft', 'scheduled', 'sent'], required: true, description: 'draft returns only broadcast drafts made through the API.' }, 'ws.size': size }, result: { entries: [broadcast] } },
    'broadcasts.get': { docs: `${ref}/Broadcasts`, path: '/lists/{listId}/broadcasts/{broadcastId}', notFound: 'null', params: { listId: pathInt, broadcastId: pathInt }, result: broadcast },
  },
});
