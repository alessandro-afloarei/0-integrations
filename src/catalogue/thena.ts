import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr, queryStr } from '../catalogue-helpers.js';
const ticket = { id: 'string', 'ticketId?': 'number', 'title?': 'string', 'status?': 'string', 'teamId?': 'string', 'requestorEmail?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const comment = { id: 'string', 'contentHtml?': 'unknown', 'commentType?': 'string', 'commentVisibility?': 'string', 'authorId?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const id = { id: pathStr } as const;
const written = { description: bodyStr, statusName: bodyStr, priorityName: bodyStr, assignedAgentId: bodyStr, assignedAgentEmail: bodyStr, accountId: bodyStr } as const;
const ref = 'https://docs.thena.ai/api-reference/platform/tickets';
export const thena = defineProvider({
  id: 'thena', name: 'Thena', docs: 'https://docs.thena.ai/api-reference/introduction', categories: ['support'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'Your personal API key, in Settings > Security & access: it is tied to your user-level permissions. Tickets and comments need the Standard or Enterprise plan.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: { baseUrl: 'https://platform.thena.ai', retry: { onlyStated: true, wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } } },
  identify: { request: { path: '/v1/users/details' }, id: 'id', name: ['name', 'email'] },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', zeroBased: true } },
  operations: {
    'tickets.list': { docs: `${ref}/get-all-tickets`, path: '/v1/tickets', paging: 'page', records: 'data', params: { teamId: queryStr, dateRange: { in: 'query', type: 'string', enum: ['1d', '2d', '1w', '2w', '3w', '4w', '1m', '3m'], description: 'A calendar range in UTC: 1d is since 00:00 UTC yesterday.' }, limit: { in: 'query', type: 'number', description: '10 by default, 1 to 100.' } }, result: { data: [ticket] } },
    'tickets.get': { docs: `${ref}/get-a-ticket`, path: '/v1/tickets/{id}', params: id, result: { data: ticket } },
    'tickets.create': { docs: `${ref}/create-a-ticket`, method: 'POST', path: '/v1/tickets', params: { title: bodyReq, requestorEmail: bodyReq, teamId: bodyReq, ...written }, result: { data: ticket } },
    'tickets.update': { docs: `${ref}/update-a-ticket`, method: 'PATCH', path: '/v1/tickets/{id}', params: { ...id, title: bodyStr, ...written }, result: { data: ticket } },
    'comments.list': { docs: `${ref}/get-comments-for-a-ticket`, path: '/v1/tickets/{id}/comments', params: { ...id, commentType: { in: 'query', type: 'string', required: true, enum: ['comment', 'note'] }, visibility: { in: 'query', type: 'string', required: true, enum: ['private', 'public'] }, page: { in: 'query', type: 'number' }, limit: { in: 'query', type: 'number' } }, result: { data: [comment] } },
    'comments.create': { docs: `${ref}/comment-on-a-ticket`, method: 'POST', path: '/v1/tickets/{id}/comment', params: { ...id, content: bodyStr, contentHtml: bodyStr, commentType: { in: 'body', type: 'string', description: '`comment`, or `note`: a note is internal, invisible to customers.' }, commentVisibility: { in: 'body', type: 'string', description: '`public` or `private`.' }, shouldSendEmail: { in: 'body', type: 'boolean', description: 'Whether to send an email.' } }, result: { data: comment } },
    'contacts.search': { docs: 'https://docs.thena.ai/api-reference/specs/platform-openapi.yaml', path: '/v1/search/contact-search', params: { query: { in: 'query', type: 'string', required: true, description: 'Matched against first name, last name, email and phone number.' }, cursor: { in: 'query', type: 'string', description: 'The ID of the last item of the previous page.' }, limit: { in: 'query', type: 'number', description: '1 to 100.' } } },
  },
});
