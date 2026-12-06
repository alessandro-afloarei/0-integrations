import { defineProvider } from '../catalogue.js';
import { bodyInt, bodyReq, bodyStr, queryInt, queryStr } from '../catalogue-helpers.js';
const ref = 'https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/';
const named = { 'id?': 'integer', 'name?': 'string' } as const;
const ticket = { id: 'integer', 'display_id?': 'string', 'subject?': 'string', 'status?': named, 'priority?': named, 'user?': { 'id?': 'integer', 'email?': 'string' }, 'created_at?': 'string', 'last_updated_at?': 'string' } as const;
const pageInfo = { 'page_info?': { 'count?': 'integer', 'page_count?': 'integer', 'start_index?': 'integer', 'end_index?': 'integer' } } as const;
const size = { size: { in: 'query', type: 'integer', description: '10 by default, at most 50; `page_info.page_count` counts pages of this size.' } } as const;
const ticketNumber = { ticket_number: { in: 'path', type: 'string', required: true, description: 'The ticket number, or its ID such as HFS00000001.' } } as const;
const staff = { staff: { in: 'body', type: 'integer', required: true, description: 'The ID of the agent adding it (from /staff/).' } } as const;
const changes = { status: { in: 'body', type: 'integer', description: 'A status ID (from /statuses/).' }, priority: { in: 'body', type: 'integer', description: 'A priority ID (from /priorities/).' }, assignee: { in: 'body', type: 'integer', nullable: true, description: 'An agent ID; null leaves the ticket unassigned.' }, due_date: { in: 'body', type: 'string', description: 'yyyy-mm-dd or dd/mm/yyyy.' }, tags: { in: 'body', type: 'string', description: 'Tags separated by commas.' }, time_spent: { in: 'body', type: 'integer', description: 'Minutes; required when the category asks for it.' }, html: bodyStr, plaintext: bodyStr } as const;
export const happyfox = defineProvider({
  id: 'happyfox', name: 'HappyFox', docs: ref, categories: ['support'],
  fields: [{ name: 'host', title: 'HappyFox host', help: 'Your HappyFox account\'s host, such as acme.happyfox.com, or acme.happyfox.net for an account hosted in the EU.' }, { name: 'apiKey', title: 'API key', help: 'Made under Apps, Goodies, API, with its auth code; an account signed up recently may need HappyFox support to open the API settings.' }, { name: 'authCode', title: 'Auth code', secret: true }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', '{token}'] } }],
  http: { baseUrl: 'https://{host}/api/1.1/json', host: ['*.happyfox.com', '*.happyfox.net'], retry: { onlyStated: true } },
  identify: { request: { path: '/statuses/' } },
  paging: { pages: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'page_info.page_count' } } },
  operations: {
    'tickets.list': { docs: ref, path: '/tickets/', paging: 'pages', records: 'data', params: { ...size, status: { in: 'query', type: 'string', description: '_all (the default), or a status ID.' }, category: queryInt, q: { in: 'query', type: 'string', description: 'A search, such as contact:"james@example.com" or status:"New".' }, sort: queryStr }, result: { ...pageInfo, data: [ticket] } },
    'tickets.get': { docs: ref, path: '/ticket/{ticket_number}/', params: ticketNumber, result: ticket },
    'tickets.create': { docs: ref, method: 'POST', path: '/tickets/', params: { subject: bodyReq, category: { in: 'body', type: 'integer', required: true, description: 'The ID of a public category.' }, text: bodyStr, html: bodyStr, name: { in: 'body', type: 'string', description: 'The contact\'s name; required for a new contact.' }, email: { in: 'body', type: 'string', description: 'The contact\'s email address; required for a new contact.' }, phone: bodyStr, priority: bodyInt, assignee: { in: 'body', type: 'integer', nullable: true }, tags: bodyStr, cc: bodyStr, bcc: bodyStr, due_date: bodyStr, visible_only_staff: { in: 'body', type: 'boolean', description: 'True makes the ticket private.' } }, anyOf: [['text'], ['html']], result: ticket },
    'tickets.update': { docs: ref, method: 'POST', path: '/ticket/{ticket_number}/staff_update/', params: { ...ticketNumber, ...staff, ...changes, update_customer: { in: 'body', type: 'boolean', description: 'True sends the reply to the ticket\'s contact; false by default.' }, subject: { in: 'body', type: 'string', description: 'The reply\'s subject.' }, cc: bodyStr, bcc: bodyStr }, result: ticket },
    'notes.create': { docs: ref, method: 'POST', path: '/ticket/{ticket_number}/staff_pvtnote/', params: { ...ticketNumber, ...staff, ...changes, alert: { in: 'body', type: 'string', description: 's alerts all subscribers, c the category\'s agents, or an agent ID.' } } },
    'users.list': { docs: 'https://support.happyfox.com/kb/article/1092-contacts-and-contact-groups-api-endpoints/', path: '/users/', paging: 'pages', records: 'data', params: { ...size, q: { in: 'query', type: 'string', description: 'A search, such as email:adam@example.com.' } }, result: { ...pageInfo, data: [{ id: 'integer', 'name?': 'string', 'email?': 'string', 'tickets_count?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' }] } },
  },
});
