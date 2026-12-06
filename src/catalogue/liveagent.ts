import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr, queryBool } from '../catalogue-helpers.js';
const ref = 'https://support.ladesk.com/docs/api/v3/#';
const ticket = { id: 'string', 'subject?': 'string', 'status?': 'string', 'owner_contactid?': 'string', 'owner_email?': 'string', 'agentid?': 'string', 'date_created?': 'string', 'date_changed?': 'string' } as const;
const list = { _sortDir: { in: 'query', type: 'string', enum: ['ASC', 'DESC'] }, _filters: { in: 'query', type: 'string', description: 'A JSON object {"column":"value"} or a JSON list [["column","operator","value"]].' } } as const;
const ticketId = { ticketId: pathStr } as const;
export const liveagent = defineProvider({
  id: 'liveagent', name: 'LiveAgent', docs: 'https://support.liveagent.com/741982-API-key', categories: ['support'],
  fields: [{ name: 'account', title: 'LiveAgent account', help: 'The part before .ladesk.com in your LiveAgent address.' }, { name: 'apiKey', title: 'API key', secret: true, help: 'An admin makes it under Configuration, System, API (v3). The API definition lists the privileges ticket.read, ticket.create and ticket.answer for tickets, and contact.read for contacts.' }],
  auth: [{ kind: 'key', send: { header: 'apikey' } }],
  http: { baseUrl: 'https://{account}.ladesk.com/api/v3', host: '*.ladesk.com' },
  identify: { request: { path: '/ping' } },
  paging: { page: { kind: 'page', send: { query: '_page' } } },
  operations: {
    'tickets.list': { docs: `${ref}/tickets/getTicketsList`, path: '/tickets', paging: 'page', params: { ...list, _sortField: { in: 'query', type: 'string', enum: ['importance', 'date_created', 'date_changed'] } }, result: [ticket] },
    'tickets.get': { docs: `${ref}/tickets/getTicket`, path: '/tickets/{ticketId}', notFound: 'null', params: ticketId, result: ticket },
    'tickets.create': { docs: `${ref}/tickets/createTicket`, method: 'POST', path: '/tickets', params: { useridentifier: bodyReq, subject: bodyReq, departmentid: bodyReq, recipient: bodyReq, message: bodyReq, recipient_name: bodyStr, carbon_copies: bodyStr, blind_carbon_copies: bodyStr, status: { in: 'body', type: 'string', enum: ['N', 'T', 'P', 'R', 'A', 'C', 'W'], description: 'N by default: N new, T chatting, P calling, R resolved, A answered, C open, W postponed.' }, do_not_send_mail: { in: 'body', type: 'string', enum: ['Y', 'N'], description: 'Y sends no mail; N is the default.' }, is_html_message: { in: 'body', type: 'string', enum: ['Y', 'N'] }, tags: { in: 'body', type: ['string'], description: 'Tag IDs.' } }, result: { id: 'string', 'subject?': 'string', 'status?': 'string', 'owner_contactid?': 'string', 'departmentid?': 'string', 'agentid?': 'string', 'code?': 'string', 'date_created?': 'string' } },
    'messages.list': { docs: `${ref}/tickets/getTicketMessageGroups`, path: '/tickets/{ticketId}/messages', paging: 'page', params: { ...ticketId, ...list, includeQuotedMessages: queryBool }, result: [{ id: 'string', 'parent_id?': 'string', 'userid?': 'string', 'user_full_name?': 'string', 'type?': 'string', 'status?': 'string', 'datecreated?': 'string', 'messages?': 'unknown' }] },
    'contacts.list': { docs: `${ref}/contacts/getContactsList`, path: '/contacts', paging: 'page', params: list, result: [{ id: 'string', 'firstname?': 'string', 'lastname?': 'string', 'system_name?': 'string', 'emails?': 'unknown', 'company_id?': 'string', 'date_created?': 'string', 'date_changed?': 'string' }] },
  },
});
