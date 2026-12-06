import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://documentation.onesignal.com/reference';
const alias = { alias_label: { in: 'path', type: 'string', required: true, description: 'The alias that finds the user: external_id, onesignal_id or a custom alias.' }, alias_id: pathStr } as const;
const properties = { 'tags?': 'unknown', 'language?': 'string', 'timezone_id?': 'string', 'country?': 'string' } as const;
const message = { id: 'string', 'name?': 'string', 'canceled?': 'boolean', 'template_id?': 'string', 'queued_at?': 'integer', 'send_after?': 'integer', 'completed_at?': 'integer', 'successful?': 'integer', 'received?': 'integer', 'converted?': 'integer', 'failed?': 'integer', 'errored?': 'integer', 'remaining?': 'integer' } as const;
const appId = { app_id: { in: 'query', type: 'string', required: true, description: "The App ID again: messages are read outside the app's path." } } as const;
const user = { 'identity?': { 'external_id?': 'string', 'onesignal_id?': 'string' }, 'properties?': { ...properties, 'first_active?': 'integer', 'last_active?': 'integer' }, 'subscriptions?': [{ id: 'string', 'type?': 'string', 'token?': 'string', 'enabled?': 'boolean' }] } as const;
export const onesignal = defineProvider({
  id: 'onesignal', name: 'OneSignal', docs: 'https://documentation.onesignal.com/docs/en/keys-and-ids', categories: ['marketing'],
  fields: [{ name: 'appId', title: 'App ID', help: 'Your OneSignal app\'s App ID, a public UUID, in Settings > Keys & IDs.' }, { name: 'apiKey', title: 'App API key', secret: true, help: 'An App API key of that app, from its Settings > Keys & IDs (it starts with os_v2_app_ and is shown once), not an Organization API key.' }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Key {apiKey}' } }],
  http: { baseUrl: 'https://api.onesignal.com/apps/{appId}', bases: { api: 'https://api.onesignal.com' }, headers: { 'content-type': 'application/json' }, retry: { onlyStated: true } },
  identify: { request: { query: { view: 'config' } }, id: 'id', name: 'name' },
  webhook: { kind: 'token', header: 'authorization' },
  paging: { segments: { kind: 'offset', send: { query: 'offset' }, list: 'segments', total: { entries: 'total_count' } }, messages: { kind: 'offset', send: { query: 'offset' }, list: 'notifications' } },
  operations: {
    'segments.list': { docs: `${ref}/view-segments`, path: '/segments', paging: 'segments', records: 'segments', params: { limit: { in: 'query', type: 'integer', description: '300 by default, at most 300.' } }, result: { segments: [{ id: 'string', 'name?': 'string', 'description?': 'string', 'is_active?': 'boolean', 'read_only?': 'boolean', 'created_at?': 'string', 'updated_at?': 'string' }] } },
    'messages.list': { docs: `${ref}/view-messages`, base: 'api', path: '/notifications', paging: 'messages', records: 'notifications', params: { ...appId, limit: { in: 'query', type: 'integer', description: '50 by default, at most 50.' }, kind: { in: 'query', type: 'integer', description: 'How the messages were made: 0 in the dashboard, 1 by the API, 3 by an automation; every kind by default.' } }, result: { notifications: [message] } },
    'messages.get': { docs: `${ref}/view-message`, base: 'api', path: '/notifications/{message_id}', params: { message_id: pathStr, ...appId }, result: message },
    'users.get': { docs: `${ref}/view-user`, path: '/users/by/{alias_label}/{alias_id}', notFound: 'null', params: alias, result: user },
    'users.create': { docs: `${ref}/create-user`, method: 'POST', kind: 'write', path: '/users', anyOf: [['identity.external_id'], ['subscriptions']], params: { identity: { in: 'body', type: { 'external_id?': 'string' }, description: 'external_id, the user\'s main id, unique across users.' }, properties: { in: 'body', type: properties, description: 'tags: string keys and values.' }, subscriptions: { in: 'body', type: [{ type: 'string', token: 'string', 'enabled?': 'boolean' }], description: 'Each subscription a type (Email, SMS, iOSPush, AndroidPush, ChromePush and the other push types) and its token: the email address, the E.164 phone number or the push token; subscribed unless enabled is false; enabled true (the default) resubscribes an unsubscribed email or SMS subscription.' } }, result: user },
    'users.update': { docs: `${ref}/update-user`, method: 'PATCH', kind: 'write', path: '/users/by/{alias_label}/{alias_id}', params: { ...alias, properties: { in: 'body', type: properties, description: 'tags: string keys and values.' } }, result: { 'properties?': properties } },
    'events.create': { docs: `${ref}/create-custom-events`, method: 'POST', kind: 'write', path: '/custom_events', params: { events: { in: 'body', required: true, type: [{ name: 'string', 'external_id?': 'string', 'onesignal_id?': 'string', 'timestamp?': 'string', 'idempotency_key?': 'string', 'properties?': 'unknown' }], description: 'Each event names its user by external_id or onesignal_id; timestamp is ISO 8601; an event repeated with the same idempotency_key is not processed again.' } } },
  },
});
