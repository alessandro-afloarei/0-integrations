import { bodyReq, bodyStr, defineProvider, pathStr } from '../catalogue-helpers.js';
const subscriber = { id: 'string', email_address: 'string', type: 'string', tags: ['string'], creation_date: 'string', 'notes?': 'string', 'metadata?': 'unknown', 'unsubscription_date?': 'string' } as const;
const email = { id: 'string', subject: 'string', status: 'string', creation_date: 'string', modification_date: 'string', absolute_url: 'string', 'publish_date?': 'string', 'slug?': 'string' } as const;
const subscriberKey = { in: 'path', type: 'string', required: true, description: 'The ID or email address of the subscriber.' } as const;
const ref = 'https://docs.buttondown.com';
// Any request takes one: https://docs.buttondown.com/api-idempotency-keys, read 2026-12-31.
const once = { name: 'x-idempotency-key', max: 200 } as const;
export const buttondown = defineProvider({
  id: 'buttondown', name: 'Buttondown', docs: `${ref}/api-authentication`, categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'Manage your keys under API, Keys. A key other than the primary one needs subscriber_access and email_access set to write; no call here needs sending_access.' }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Token {apiKey}' } }],
  http: { baseUrl: 'https://api.buttondown.com/v1', headers: { 'x-api-version': '2026-11-10' }, retry: {} },
  identify: { request: { path: '/accounts/me' } },
  errors: { detail: 'code' },
  webhook: { kind: 'hmac', header: 'x-buttondown-signature', prefix: 'sha256=', deliveryId: { body: ['id'] } },
  paging: { next: { kind: 'nextUrl', next: 'next' } },
  operations: {
    'tags.list': { docs: `${ref}/api-tags-list`, path: '/tags', paging: 'next', records: 'results', params: { page_size: { in: 'query', type: 'integer', description: 'Results a page, 100 by default.' } }, result: { results: [{ id: 'string', name: 'string', color: 'string', creation_date: 'string', 'description?': 'string' }] } },
    'subscribers.list': { docs: `${ref}/api-subscribers-list`, path: '/subscribers', paging: 'next', records: 'results', params: { email_address: { in: 'query', type: 'string', description: 'Subscribers whose email address contains the given string.' }, tag: { in: 'query', type: 'string', description: 'Subscribers with this tag.' }, type: { in: 'query', type: 'string', description: 'Subscribers of this type (regular, unsubscribed, unactivated, …).' } }, result: { results: [subscriber] } },
    'subscribers.get': { docs: `${ref}/api-subscribers-retrieve`, path: '/subscribers/{id_or_email}', notFound: 'null', params: { id_or_email: subscriberKey }, result: subscriber },
    'subscribers.create': { docs: `${ref}/api-subscribers-create`, method: 'POST', path: '/subscribers', kind: 'write', once, params: { email_address: bodyReq, tags: { in: 'body', type: ['string'], description: 'Tag names; a tag that does not exist is created, which needs a plan with tags.' }, notes: bodyStr, metadata: { in: 'body', type: 'unknown' }, type: { in: 'body', type: 'regular', description: 'Skips the confirmation email: "disable it on a per-subscriber basis by providing a type of regular".' } }, result: subscriber },
    'subscribers.update': { docs: `${ref}/api-subscribers-update`, method: 'PATCH', path: '/subscribers/{id_or_email}', kind: 'write', once, params: { id_or_email: subscriberKey, email_address: bodyStr, tags: { in: 'body', type: ['string'] }, notes: bodyStr, metadata: { in: 'body', type: 'unknown' }, type: { in: 'body', type: 'string', enum: ['regular', 'unsubscribed'], description: 'regular reactivates an unsubscribed subscriber with no confirmation email; unsubscribed applies only to an active subscriber and cancels a premium one\'s Stripe subscription.' } }, result: subscriber },
    'emails.list': { docs: `${ref}/api-emails-list`, path: '/emails', paging: 'next', records: 'results', params: { status: { in: 'query', type: 'string', description: 'Emails with this status (draft, scheduled, sent, …).' } }, result: { results: [email] } },
    'emails.get': { docs: `${ref}/api-emails-retrieve`, path: '/emails/{id}', notFound: 'null', params: { id: pathStr }, result: email },
    'emails.create': { docs: `${ref}/api-emails-create`, method: 'POST', path: '/emails', kind: 'write', once, params: { subject: bodyReq, status: { in: 'body', type: 'draft', required: true }, body: { in: 'body', type: 'string', description: 'Markdown or HTML.' } }, result: email },
  },
});
