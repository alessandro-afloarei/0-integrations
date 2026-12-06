import { defineProvider } from '../catalogue.js';
import { bodyInt, bodyStr, pathInt, queryStr } from '../catalogue-helpers.js';
const ref = 'https://docs.zammad.org/en/latest/api';
const ticket = { id: 'integer', 'number?': 'string', 'title?': 'string', 'state_id?': 'integer', 'group_id?': 'integer', 'customer_id?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const article = { id: 'integer', 'ticket_id?': 'integer', 'type?': 'string', 'sender?': 'string', 'from?': 'string', 'internal?': 'boolean', 'body?': 'unknown', 'created_at?': 'string' } as const;
const id = { id: pathInt } as const;
const perPage = { per_page: { in: 'query', type: 'integer', required: true, description: 'Objects per page; paging needs it, and Zammad caps it at a limit of its own.' } } as const;
const internal = 'true keeps the article to agents; an outgoing email article is still sent.';
const newArticle = 'A new article on the ticket. type: email, phone, note and more';
const written = { title: bodyStr, group: { in: 'body', type: 'string', description: 'A group\'s name.' }, state: { in: 'body', type: 'string', description: 'A state\'s name, such as new, open or closed (the entry does not check the value).' }, priority: { in: 'body', type: 'string', description: 'A priority\'s name, such as 3 high.' }, article: { in: 'body', type: { 'subject?': 'string', 'body?': 'string', 'type?': 'string', 'internal?': 'boolean' }, description: `${newArticle}; internal: ${internal}` }, 'x-zammad-suppress-notifications': { in: 'header', type: 'boolean', description: 'true: no agent notifications (email and in-app); ignored for customers.' } } as const;
export const zammad = defineProvider({
  id: 'zammad', name: 'Zammad', docs: `${ref}/intro.html`, categories: ['support'],
  fields: [{ name: 'host', title: 'Zammad host', help: 'The host name of your Zammad, without https://, with its port if it is not 443 (zammad.example.com:8443). A Zammad on plain HTTP (the zammad.conf a package installs, for local testing only), or with a certificate that is not publicly trusted, cannot connect.' }, { name: 'accessToken', title: 'Personal access token', secret: true, help: 'Create it in your profile (Avatar, Profile, Token Access) with the ticket.agent permission. An admin can switch token access off.' }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Token token={token}' } }],
  http: { baseUrl: 'https://{host}/api/v1', host: '*' },
  identify: { request: { path: '/users/me' }, id: 'id', name: ['login', 'email'] },
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  webhook: { kind: 'hmac', header: 'x-hub-signature-256', prefix: 'sha256=' },
  operations: {
    'tickets.list': { docs: `${ref}/ticket/index.html`, path: '/tickets', paging: 'page', params: perPage, result: [ticket] },
    'tickets.search': { docs: `${ref}/intro.html`, path: '/tickets/search', paging: 'page', params: { query: { in: 'query', type: 'string', required: true }, sort_by: queryStr, order_by: { in: 'query', type: 'string', enum: ['asc', 'desc'] }, ...perPage }, result: [ticket] },
    'tickets.get': { docs: `${ref}/ticket/index.html`, path: '/tickets/{id}', params: id, result: ticket },
    'tickets.create': { docs: `${ref}/ticket/index.html`, method: 'POST', path: '/tickets', params: { ...written, customer: { in: 'body', type: 'string', description: 'The customer\'s email address.' }, article: { in: 'body', type: { 'subject?': 'string', 'body?': 'string', 'type?': 'string', 'sender?': 'string', 'internal?': 'boolean' }, description: `${newArticle}; sender: Agent, Customer or System (the page asks for Customer when the ticket is made on a customer's behalf); internal: ${internal}` } }, result: ticket },
    'tickets.update': { docs: `${ref}/ticket/index.html`, method: 'PUT', path: '/tickets/{id}', params: { ...id, ...written }, result: ticket },
    'articles.list': { docs: `${ref}/ticket/articles.html`, path: '/ticket_articles/by_ticket/{ticket_id}', params: { ticket_id: pathInt }, result: [article] },
    'articles.create': { docs: `${ref}/ticket/articles.html`, method: 'POST', path: '/ticket_articles', params: { ticket_id: bodyInt, to: bodyStr, subject: bodyStr, body: bodyStr, content_type: { in: 'body', type: 'string', enum: ['text/html', 'text/plain'] }, type: { in: 'body', type: 'string', description: 'email: sent to `to`, or recorded as incoming, depending on the sender; note: an internal note; phone, web and more.' }, internal: { in: 'body', type: 'boolean', description: internal } }, result: article },
    'users.list': { docs: `${ref}/user.html`, path: '/users', paging: 'page', params: perPage, result: [{ id: 'integer', 'login?': 'string', 'firstname?': 'string', 'lastname?': 'string', 'email?': 'string', 'organization_id?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' }] },
  },
});
