import { defineProvider } from '../catalogue.js';
import { pathInt } from '../catalogue-helpers.js';
const ref = 'https://docs.lime-connect.com/developers/api/json';
const conversation = { id: 'integer', 'status?': 'string', 'subject?': 'string', 'organization_id?': 'integer', 'operator_assigned_to?': 'integer', 'um_widget?': { 'id?': 'integer', 'name?': 'string' }, 'created_at?': 'string', 'updated_at?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'Results per page, at most 100.' } } as const;
const id = { id: pathInt } as const;
export const userlike = defineProvider({
  id: 'userlike', name: 'Userlike', docs: ref, categories: ['support'],
  fields: [{ name: 'apiToken', title: 'Organization API token', secret: true, help: "For your own Lime Connect account, on the Enterprise plan: the organization authentication token under API in your Dashboard. It acts as the account's owner and can also change and delete conversations and contacts (a whole list at once included), add and delete notes, and change and delete operators." }, { name: 'operatorId', title: 'API operator id', optional: true, help: 'Optional: the id of an operator whose role limits what the token may do (a dedicated API operator); left blank, calls run as the account owner.' }],
  auth: [{ kind: 'key', send: { header: 'authorization' } }],
  http: { baseUrl: 'https://api.userlike.com/api/um/v3', headers: { 'userlike-operator-id': '{operatorId}' }, retry: {} },
  identify: { request: { path: '/conversations/', query: { limit: '1' } } },
  paging: { next: { kind: 'nextUrl', next: 'next' } },
  operations: {
    'conversations.list': { docs: ref, path: '/conversations/', paging: 'next', records: 'results', params: limit, result: { results: [conversation] } },
    'conversations.get': { docs: ref, path: '/conversations/{id}/', notFound: 'null', params: id, result: conversation },
    'messages.list': { docs: ref, path: '/conversations/{id}/messages/', paging: 'next', records: 'results', params: { ...id, ...limit }, result: { results: [{ id: 'string', 'conversation_id?': 'integer', 'type?': 'string', 'body?': 'unknown', 'sender?': { 'id?': 'integer', 'type?': 'string' }, 'sent_at?': 'string' }] } },
    'contacts.list': { docs: ref, path: '/contact_identities/', paging: 'next', records: 'results', params: limit, result: { results: [{ id: 'integer', 'name?': 'string', 'email?': 'string', 'phone_number?': 'string', 'mobile_number?': 'string', 'external_customer_id?': 'string', 'created_at?': 'string' }] } },
  },
});
