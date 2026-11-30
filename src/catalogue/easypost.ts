import { defineProvider } from '../catalogue.js';

/** EasyPost: an API key as the Basic user, no password, with full account access. Shipments also carry `to_address`,
 * `buyer_address`, `from_address`, `return_address`, `postage_label` (its label links), `tracker` (its `public_url`)
 * and `fees`; carrier accounts `fields` and `credentials`: the entry declares none. Webhooks also offer an HMAC whose
 * recipe is on no page that opens; the Basic credentials sent back carry no delivery id. */
const shipment = { id: 'string', 'status?': 'string', 'mode?': 'string', 'tracking_code?': 'string', 'is_return?': 'boolean',
  'refund_status?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const ref = 'https://docs.easypost.com/docs';

export const easypost = defineProvider({
  id: 'easypost', name: 'EasyPost', docs: `${ref}/authentication`,
  categories: ['ecommerce'],
  // The agreement: a customer will not "otherwise permit third parties to access or use the EasyPost Products and
  // Services"; platforms buy for others through its sales team (https://legal.easypost.com/, Use Restrictions).
  fields: [{ name: 'apiKey', title: 'Production API key', secret: true,
    help: 'For your own EasyPost account: EasyPost\'s agreement does not let a customer permit third parties to use its services. A Production API key from the Dashboard\'s API Keys page, which opens once the account has a Wallet and a ship-from address (a Test key cannot sign in: the Users API takes Production keys only). It allows full account access: it can also buy labels and insurance, request refunds, schedule pickups, create trackers (billed past one per label purchased), add funds to the wallet from its payment method, add and delete payment methods, change the wallet\'s recharge settings, add, change and delete carrier accounts and webhooks, and create child users and their keys.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  // Five requests a second across index endpoints, then a 429 that states no wait:
  // https://docs.easypost.com/guides/rate-limiting-guide.md
  http: { baseUrl: 'https://api.easypost.com/v2', retry: {} },
  errors: { detail: 'error.code' },
  // `GET /users` retrieves the authenticated user: https://docs.easypost.com/docs/users
  identify: { request: { path: '/users' }, id: 'id', name: ['name', 'email'] },
  // https://docs.easypost.com/docs/webhooks.md: "Each webhook delivery includes an `Authorization` header".
  webhook: { kind: 'basic' },
  // Newest first; while `has_more`, the next page is `before_id` the last record's id:
  // https://docs.easypost.com/docs/pagination
  paging: { before: { kind: 'last', list: 'shipments', next: 'id', send: { query: 'before_id' }, more: 'has_more' } },
  operations: {
    'shipments.list': { docs: `${ref}/shipments#retrieve-all-shipments`, path: '/shipments', paging: 'before', records: 'shipments',
      params: { start_datetime: { in: 'query', type: 'string', description: 'Created after this time; 1 month ago by default.' },
        end_datetime: { in: 'query', type: 'string', description: 'Created before this time; the end of today by default.' },
        purchased: { in: 'query', type: 'boolean', description: 'Purchased shipments only; true by default.' },
        page_size: { in: 'query', type: 'integer', description: '20 by default, at most 100.' } },
      result: { shipments: [shipment] } },
    'shipments.get': { docs: `${ref}/shipments#retrieve-a-shipment`, path: '/shipments/{id}',
      params: { id: { in: 'path', type: 'string', required: true, description: 'The shipment\'s id (shp_…) or its reference.' } },
      result: shipment },
    // Unpaged; Production keys only.
    'carrierAccounts.list': { docs: `${ref}/carrier-accounts#retrieve-all-carrieraccounts`, path: '/carrier_accounts',
      result: [{ id: 'string', 'type?': 'string', 'readable?': 'string', 'description?': 'string', 'reference?': 'string',
        'billing_type?': 'string', 'created_at?': 'string', 'updated_at?': 'string' }] },
  },
});
