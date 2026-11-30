import { defineProvider } from '../catalogue.js';

/** Loop Returns: the key; its OAuth 2 begins at Loop's install and is not declared. A connection has no account id.
 * Returns also carry `customer` (the shopper's email), `customer_email`, the shipping country and `label_url`,
 * `status_page_url` and `qr_code_url`: none declared. Loop delivers a webhook at least once and names no delivery id.
 * 300 requests a minute per key, a 429 past it: https://docs.loopreturns.com/api-reference/rate-limit.md */
const ref = 'https://docs.loopreturns.com/api-reference/latest/return-data';

export const loopreturns = defineProvider({
  id: 'loopreturns', name: 'Loop Returns', docs: 'https://docs.loopreturns.com/api-reference/authentication.md',
  categories: ['ecommerce'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'Generate it in the Loop Admin under Returns Management > Tools & integrations > Developer Tools, with the Returns scope alone. Loop has no read-only returns key: the Returns scope also processes returns (which fulfils their remaining outcomes, such as placing exchange orders or creating gift cards), cancels, closes and flags them, removes their line items, writes notes and fraud reports, grades items and assesses their dispositions. The key also reads each return\'s shopper email and shipping country, and its label, status-page and QR code links.' }],
  auth: [{ kind: 'key', send: { header: 'x-authorization' } }],
  // The version is in each path; a next page's link may name another alias of it, so the base stops at `/api`:
  // https://docs.loopreturns.com/api-reference/versioning.md, https://docs.loopreturns.com/api-reference/pagination.md
  http: { baseUrl: 'https://api.loopreturns.com/api', retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/2026-10/warehouse/return/list', query: { paginate: 'true', pageSize: '1' } } },
  // A return looked up and not found is a 200 holding `error`.
  errors: { failed: { path: 'error' } },
  // https://docs.loopreturns.com/webhook-reference/validation.md
  webhook: { kind: 'hmac', header: 'x-loop-signature', encoding: 'base64' },
  paging: { next: { kind: 'nextUrl', next: 'nextPageUrl' } },
  operations: {
    // Without `from`, returns of the last 24 hours; a range spans at most 120 days.
    'returns.list': { docs: `${ref}/detailed-returns-list`, path: '/2026-10/warehouse/return/list', paging: 'next', records: 'returns',
      params: { paginate: { in: 'query', type: 'true', required: true, description: 'Pages the list.' },
        pageSize: { in: 'query', type: 'integer', description: 'Returns a page: 100 by default, at most 750.' },
        from: { in: 'query', type: 'string', description: 'The start, as 2022-01-01T00:00:00.000Z.' },
        to: { in: 'query', type: 'string', description: 'The end; read only beside `from`.' },
        filter: { in: 'query', type: 'string', enum: ['created_at', 'updated_at'] },
        state: { in: 'query', type: 'string', enum: ['open', 'closed', 'cancelled', 'expired', 'review'],
          description: 'Open, closed and expired returns when left out.' } },
      result: { returns: [{ id: 'string', 'state?': 'string', 'created_at?': 'string', 'updated_at?': 'string', 'total?': 'string',
        'currency?': 'string', 'order_id?': 'string', 'order_name?': 'string' }] } },
    'returns.get': { docs: `${ref}/get-return-details`, path: '/2026-10/warehouse/return/details',
      anyOf: [['return_id'], ['order_id'], ['order_name']],
      params: { return_id: { in: 'query', type: 'integer' }, order_id: { in: 'query', type: 'integer', description: 'The commerce provider\'s order id.' },
        order_name: { in: 'query', type: 'string', description: 'The commerce provider\'s order name.' } },
      result: { id: 'integer', 'state?': 'string', 'created_at?': 'string', 'updated_at?': 'string', 'total?': 'string',
        'currency?': 'string', 'order_id?': 'integer', 'order_name?': 'string' } },
  },
});
