import { defineProvider } from '../catalogue.js';

/** Postscript's partner API, for a Shopify shop: the app's own partner key, requested from Postscript, is `appKey`,
 * sent as Bearer beside the shop's Private API Key. Its terms let an app use a shop's key only "with the advance
 * written authorization of the Customer", to serve that shop: https://postscript.io/api-terms-of-service. No page
 * states a limit status. */
const ref = 'https://developers.postscript.io/reference';
const subscriber = { id: 'string', 'email?': 'string', 'phone_number?': 'string', 'tags?': ['string'], 'created_at?': 'string',
  'updated_at?': 'string' } as const;
const filter = (description: string) => ({ in: 'query', type: 'string', description }) as const;

export const postscript = defineProvider({
  id: 'postscript', name: 'Postscript', docs: 'https://developers.postscript.io/docs/api-authentication',
  categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'Private API key', secret: true,
    help: 'The shop\'s Private API Key, shown on the API page of the shop\'s Postscript account; a shop on any plan can connect it to this app, and its Public Key does not connect. Postscript offers no narrower key: with this app\'s partner key it reads the shop\'s subscribers, keywords, sent messages and message requests, adds subscribers (an opt-in keyword\'s reply then texts them), updates subscribers, unsubscribes and redacts them, sends custom events that can start the shop\'s flows, sends a text message to any subscriber and manages the shop\'s webhooks.' }],
  auth: [{ kind: 'key', send: { header: 'x-postscript-shop-token' } }],
  http: { baseUrl: 'https://api.postscript.io/api/v2', headers: { authorization: 'Bearer {appKey}' } },
  // The shop the keys act for: https://developers.postscript.io/reference/verify-identity
  identify: { request: { path: '/me' }, id: 'resource_id', name: 'resource_name' },
  // Pages count from 1, and `page_info.total_pages` says how many there are.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'subscribers', total: { pages: 'page_info.total_pages' } } },
  operations: {
    // Returns personal data: each subscriber's phone number and email. Walked from a stored bound, it is read with
    // `sort: 'updated_at__asc'`, the order `ordered` states: any other order is `since_unordered`.
    'subscribers.list': { docs: `${ref}/get-subscribers`, path: '/subscribers', paging: 'page', records: 'subscribers',
      params: { subscription_type: { in: 'query', type: 'string', enum: ['promotional', 'transactional', 'all'],
        description: 'Whether to fetch promotional subscribers, transactional subscribers or all subscribers (both transactional and promotional); promotional by default, which leaves out subscribers who are only transactional.' },
        email__eq: filter('The email, exactly.'), phone_number__eq: filter('The phone number, exactly.'),
        created_at__gte: filter('Created at or after this date-time.'), updated_at__gte: filter('Updated at or after this date-time.'),
        sort: filter('`{field}__asc` or `{field}__desc`, over `created_at`, `updated_at`, `phone_number` or `shopify_customer_id`.') },
      result: { subscribers: [subscriber] }, since: { param: 'updated_at__gte', field: 'updated_at', ordered: true } },
    // Returns personal data, as the list does.
    'subscribers.get': { docs: `${ref}/get-subscriber`, path: '/subscribers/{id}',
      params: { id: { in: 'path', type: 'string', required: true, description: 'The subscriber\'s id, beginning with `s_`.' } }, result: subscriber },
  },
});
