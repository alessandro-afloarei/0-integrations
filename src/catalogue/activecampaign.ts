import { defineProvider } from '../catalogue.js';
import { pathInt, queryStr } from '../catalogue-helpers.js';
const contact = { id: 'string', 'email?': 'string', 'firstName?': 'string', 'lastName?': 'string', 'phone?': 'string', 'cdate?': 'string', 'udate?': 'string' } as const;
const campaign = { id: 'string', 'name?': 'string', 'type?': 'string', 'status?': 'string', 'cdate?': 'string', 'sdate?': 'string', 'mdate?': 'string' } as const;
const written = { 'firstName?': 'string', 'lastName?': 'string', 'phone?': 'string' } as const;
const id = { id: pathInt } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '20 by default, at most 100.' } } as const;
const ref = 'https://developers.activecampaign.com/reference';
export const activecampaign = defineProvider({
  id: 'activecampaign', name: 'ActiveCampaign', docs: `${ref}/authentication`, categories: ['marketing'],
  fields: [{ name: 'host', title: 'API URL host', help: 'The host of the API URL in Settings, Developer tab, such as yourname.api-us1.com (no https:// and no /api/3). ActiveCampaign does not guarantee api-us1.com for every account, and the Developer tab is the source of truth: an API URL on another domain cannot connect here.' }, { name: 'apiKey', title: 'API key', secret: true, help: 'Your API key from Settings, Developer tab. Each user has their own key, and calls run with that user\'s permissions (adding and editing contacts included).' }],
  auth: [{ kind: 'key', send: { header: 'api-token' } }],
  http: { baseUrl: 'https://{host}/api/3', host: '*.api-us1.com', retry: {} },
  errors: { detail: 'errors.0.code' },
  identify: { request: { path: '/users/me' }, id: '{connection.host}:{user.id}', name: ['user.username', 'user.email'] },
  paging: { contacts: { kind: 'offset', send: { query: 'offset' }, list: 'contacts' }, lists: { kind: 'offset', send: { query: 'offset' }, list: 'lists' }, campaigns: { kind: 'offset', send: { query: 'offset' }, list: 'campaigns' } },
  operations: {
    'lists.list': { docs: `${ref}/retrieve-all-lists`, path: '/lists', paging: 'lists', records: 'lists', params: { ...limit, 'filters[name]': queryStr, 'filters[channel]': { in: 'query', type: 'string', enum: ['email', 'sms', 'all'], description: 'email by default.' } }, result: { lists: [{ id: 'string', 'name?': 'string', 'stringid?': 'string', 'cdate?': 'string', 'udate?': 'string' }] } },
    'contacts.list': { docs: `${ref}/list-all-contacts`, path: '/contacts', paging: 'contacts', records: 'contacts', params: { ...limit, email: queryStr, listid: queryStr, search: { in: 'query', type: 'string', description: 'A full email address matches exactly; any other value matches email, names, phone and account name.' } }, result: { contacts: [contact] } },
    'contacts.get': { docs: `${ref}/get-contact`, path: '/contacts/{id}', notFound: 'null', params: id, result: { contact } },
    'contacts.create': { docs: `${ref}/create-a-new-contact`, method: 'POST', path: '/contacts', kind: 'write', params: { contact: { in: 'body', required: true, type: { email: 'string', ...written } } }, result: { contact } },
    'contacts.update': { docs: `${ref}/update-a-contact-new`, method: 'PUT', path: '/contacts/{id}', kind: 'write', params: { ...id, contact: { in: 'body', required: true, type: { 'email?': 'string', ...written }, description: 'Fields left out keep their current values.' } }, result: { contact } },
    'subscriptions.create': { docs: `${ref}/update-list-status-for-contact`, method: 'POST', path: '/contactLists', kind: 'write', params: { contactList: { in: 'body', required: true, type: { list: 'string', contact: 'string', status: '1', 'suppressInstantAutoresponder?': 'boolean', 'responder?': 'integer' }, description: 'list and contact are the ids the lists and contacts reads give. suppressInstantAutoresponder true does not send the list\'s subscribe autoresponders; responder 0 stops its later, scheduled ones. From unsubscribed (2) to active (1) it re-subscribes a contact to a list they had manually unsubscribed from, and needs the resubscribe permission.' } }, result: { contactList: { 'id?': 'string', 'list?': 'string', 'contact?': 'string', 'sdate?': 'string' } } },
    'campaigns.list': { docs: `${ref}/list-all-campaigns`, path: '/campaigns', paging: 'campaigns', records: 'campaigns', result: { campaigns: [campaign] } },
    'campaigns.get': { docs: `${ref}/retrieve-a-campaign`, path: '/campaigns/{id}', notFound: 'null', params: id, result: { campaign } },
  },
});
