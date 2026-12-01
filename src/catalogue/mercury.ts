import { defineProvider } from '../catalogue.js';

/** Mercury: a token for your own account, reads only. No page states a rate limit or an error code. The answers also
 * hold, left out: account and routing numbers, recipients' bank details, a card's name, the EIN. Webhooks,
 * the body's `id` the event's (https://docs.mercury.com/reference/events): https://docs.mercury.com/reference/webhooks
 * Terms (software the customer connects acts under its keys): https://mercury.com/legal/terms */
const page = { page: { 'nextPage?': 'string', 'previousPage?': 'string' } } as const;
const account = { id: 'string', name: 'string', status: 'string', type: 'string', kind: 'string', availableBalance: 'number',
  currentBalance: 'number', 'nickname?': 'string' } as const;
const transaction = { id: 'string', accountId: 'string', amount: 'number', status: 'string', kind: 'string',
  counterpartyName: 'string', createdAt: 'string', 'postedAt?': 'string' } as const;
const recipient = { id: 'string', name: 'string', status: 'string', emails: ['string'], defaultPaymentMethod: 'string',
  'nickname?': 'string', 'dateLastPaid?': 'string', 'isBusiness?': 'boolean' } as const;
const order = { order: { in: 'query', type: 'string', enum: ['asc', 'desc'], description: "'asc' by default." } } as const;
// The lists below are one page: no page says that `page.nextPage` is the value to send as `start_after`.
const onePage = (noun: string, size: string) => ({
  limit: { in: 'query', type: 'integer', description: `From 1 to 1000; ${size} by default.` },
  start_after: { in: 'query', type: 'string', description: `The id of the ${noun} to start after (exclusive).` },
  ...order }) as const;
const ref = 'https://docs.mercury.com/reference';

export const mercury = defineProvider({
  id: 'mercury', name: 'Mercury', docs: 'https://docs.mercury.com/docs/getting-started',
  categories: ['finance'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true,
    help: "For your own Mercury account: an app that connects other Mercury customers uses Mercury's OAuth2 sign-in, which needs Mercury's prior approval and which this connection does not offer. In Mercury, under Settings, then Tokens, create a Read Only token and paste it whole, with its secret-token: prefix. A Read Only token fetches all the account's data, its account and routing numbers, its EIN and its recipients' bank details included, and needs no IP allowlist; no Mercury page says whether it is kept from the Vault, which reveals an agent card's full number, expiration date and CVC. A Custom token limited to the reads your app makes is narrower, but no Mercury page names its scopes. A Read and Write token also sends money without admin approval and manages recipients, which this entry never does. A token unused for 45 days is deleted, and one with more permissions than it uses in 45 days is downgraded." }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.mercury.com/api/v1' },
  identify: { request: { path: '/organization' }, id: 'organization.id', name: 'organization.legalBusinessName' },
  // `t=<timestamp>,v1=<signature>` over `<timestamp>.<body>`, with the 5-minute window the page recommends.
  webhook: { kind: 'hmac', header: 'mercury-signature', part: 'v1', timestamp: { part: 't' }, signed: '{timestamp}.{body}',
    deliveryId: { body: ['id'] } },
  // "Number of results to skip for pagination", from 0.
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'transactions' } },
  operations: {
    'accounts.list': { docs: `${ref}/getaccounts`, path: '/accounts', params: onePage('account', '1000'),
      result: { accounts: [account], ...page } },
    'accounts.get': { docs: `${ref}/getaccount`, path: '/account/{accountId}', notFound: 'null',
      params: { accountId: { in: 'path', type: 'string', required: true } }, result: account },
    'transactions.list': { docs: `${ref}/listaccounttransactions`, path: '/account/{accountId}/transactions', paging: 'offset',
      records: 'transactions',
      params: { accountId: { in: 'path', type: 'string', required: true },
        start: { in: 'query', type: 'string', description: 'YYYY-MM-DD or ISO 8601; 30 days before today by default.' },
        end: { in: 'query', type: 'string', description: 'YYYY-MM-DD or ISO 8601; today by default.' },
        status: { in: 'query', type: 'string', enum: ['pending', 'sent', 'cancelled', 'failed', 'reversed', 'blocked'] },
        search: { in: 'query', type: 'string', description: 'Matches the description, note, recipient memo or counterparty name.' },
        limit: { in: 'query', type: 'integer', description: 'From 1 to 1000; 1000 by default.' },
        order: { in: 'query', type: 'string', enum: ['asc', 'desc'], description: "'desc' by default." } },
      result: { transactions: [transaction] } },
    'transactions.get': { docs: `${ref}/gettransactionbyid`, path: '/transaction/{transactionId}', notFound: 'null',
      params: { transactionId: { in: 'path', type: 'string', required: true } }, result: transaction },
    'cards.list': { docs: `${ref}/listcards`, path: '/cards',
      params: { userId: { in: 'query', type: 'string', description: "The cardholder's user id." }, ...onePage('card', '500') },
      result: { cards: [{ id: 'string', accountId: 'string', userId: 'string', lastFour: 'string', status: 'string',
        type: 'string', kind: 'string', 'nickname?': 'string' }], ...page } },
    'users.list': { docs: `${ref}/getusers`, path: '/users', params: onePage('user', '1000'),
      result: { users: [{ userId: 'string', firstName: 'string', lastName: 'string', email: 'string',
        organizationRole: 'string' }], ...page } },
    'vendors.list': { docs: `${ref}/getrecipients`, path: '/recipients', params: onePage('recipient', '1000'),
      result: { recipients: [recipient], ...page } },
    'vendors.get': { docs: `${ref}/getrecipient`, path: '/recipient/{recipientId}', notFound: 'null',
      params: { recipientId: { in: 'path', type: 'string', required: true } }, result: recipient },
  },
});
