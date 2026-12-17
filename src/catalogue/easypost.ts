import { defineProvider } from '../catalogue-helpers.js';
const shipment = { id: 'string', 'status?': 'string', 'mode?': 'string', 'tracking_code?': 'string', 'is_return?': 'boolean', 'refund_status?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const ref = 'https://docs.easypost.com/docs';
export const easypost = defineProvider({
  id: 'easypost', name: 'EasyPost', docs: `${ref}/authentication`, categories: ['ecommerce'],
  fields: [{ name: 'apiKey', title: 'Production API key', secret: true, help: 'For your own EasyPost account: EasyPost\'s agreement does not let a customer permit third parties to use its services. A Production API key from the Dashboard\'s API Keys page, which opens once the account has a Wallet and a ship-from address (a Test key cannot sign in: the Users API takes Production keys only). It allows full account access: it can also buy labels and insurance, request refunds, schedule pickups, create trackers (billed past one per label purchased), add funds to the wallet from its payment method, add and delete payment methods, change the wallet\'s recharge settings, add, change and delete carrier accounts and webhooks, and create child users and their keys.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  http: { baseUrl: 'https://api.easypost.com/v2', retry: {} },
  errors: { detail: 'error.code' },
  identify: { request: { path: '/users' }, id: 'id', name: ['name', 'email'] },
  webhook: { kind: 'basic' },
  paging: { before: { kind: 'last', list: 'shipments', next: 'id', send: { query: 'before_id' }, more: 'has_more' } },
  operations: {
    'shipments.list': { docs: `${ref}/shipments#retrieve-all-shipments`, path: '/shipments', paging: 'before', records: 'shipments', params: { start_datetime: { in: 'query', type: 'string', description: 'Created after this time; 1 month ago by default.' }, end_datetime: { in: 'query', type: 'string', description: 'Created before this time; the end of today by default.' }, purchased: { in: 'query', type: 'boolean', description: 'Purchased shipments only; true by default.' }, page_size: { in: 'query', type: 'integer', description: '20 by default, at most 100.' } }, result: { shipments: [shipment] } },
    'shipments.get': { docs: `${ref}/shipments#retrieve-a-shipment`, path: '/shipments/{id}', params: { id: { in: 'path', type: 'string', required: true, description: 'The shipment\'s id (shp_…) or its reference.' } }, result: shipment },
    'carrierAccounts.list': { docs: `${ref}/carrier-accounts#retrieve-all-carrieraccounts`, path: '/carrier_accounts', result: [{ id: 'string', 'type?': 'string', 'readable?': 'string', 'description?': 'string', 'reference?': 'string', 'billing_type?': 'string', 'created_at?': 'string', 'updated_at?': 'string' }] },
  },
});
