import { defineProvider, pathStr } from '../catalogue-helpers.js';
const docs = 'https://developer.loyverse.com/docs/';
const item = { id: 'string', 'item_name?': 'string', 'category_id?': 'string', 'created_at?': 'string', 'updated_at?': 'string', 'deleted_at?': 'string', 'variants?': [{ 'variant_id?': 'string', 'sku?': 'string', 'default_price?': 'number' }] } as const;
const receipt = { receipt_number: 'string', 'receipt_type?': 'string', 'store_id?': 'string', 'customer_id?': 'string', 'total_money?': 'number', 'created_at?': 'string', 'updated_at?': 'string', 'line_items?': [{ 'item_id?': 'string', 'variant_id?': 'string', 'item_name?': 'string', 'quantity?': 'number', 'total_money?': 'number' }] } as const;
const customer = { id: 'string', 'name?': 'string', 'email?': 'string', 'phone_number?': 'string', 'address?': 'string', 'city?': 'string', 'postal_code?': 'string', 'country_code?': 'string' } as const;
const limit = { in: 'query', type: 'integer', description: '1 to 250, 50 by default.' } as const;
const updated = { params: { updated_at_min: { in: 'query', type: 'string', description: 'ISO 8601, as 2020-03-30T18:30:00.000Z: only what was updated after it.' }, limit }, since: { param: 'updated_at_min' } } as const;
export const loyverse = defineProvider({
  id: 'loyverse', name: 'Loyverse',
  docs,
  categories: ['ecommerce'],
  fields: [{ name: 'accessToken', title: 'Personal access token', secret: true, help: 'For your own Loyverse account: a personal access token from the Access tokens page under Integrations in your Back Office. Loyverse says it gives unlimited access to the account: besides reading the merchant\'s details, stores, items, inventory, receipts (with masked card numbers), customers (their names, emails, phones and addresses) and employees (their names, emails and phones), it creates sales receipts and refund receipts, changes inventory levels, uploads and deletes item images, and creates, changes and deletes items, variants, categories, modifiers, customers, discounts, taxes, suppliers, POS devices and webhooks. Loyverse prefers OAuth 2 for an app.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.loyverse.com/oauth/authorize', tokenUrl: 'https://api.loyverse.com/oauth/token', authorizeParams: { response_type: 'code' }, help: 'The grant only reads: the merchant\'s details, stores, items (with their categories, discounts and modifiers), inventory levels, receipts (with each card payment\'s masked card number) and customers, with each customer\'s name, email, phone and address.' }, { kind: 'key' }],
  scopes: { default: ['MERCHANT_READ', 'STORES_READ', 'ITEMS_READ', 'INVENTORY_READ', 'RECEIPTS_READ', 'CUSTOMERS_READ'] },
  http: { baseUrl: 'https://api.loyverse.com/v1.0', retry: {} },
  errors: { detail: 'errors.0.code' },
  identify: { request: { path: '/merchant/' }, id: 'id', name: 'business_name' },
  webhook: { kind: 'hmac', header: 'x-loyverse-signature', hash: 'sha1' },
  paging: { cursor: { kind: 'cursor', next: 'cursor', send: { query: 'cursor' } } },
  operations: {
    'items.list': { docs, path: '/items', paging: 'cursor', records: 'items', ...updated, result: { items: [item] } },
    'items.get': { docs, path: '/items/{item_id}', notFound: 'null', params: { item_id: pathStr }, result: item },
    'receipts.list': { docs, path: '/receipts', paging: 'cursor', records: 'receipts', params: { store_id: { in: 'query', type: 'string', description: 'Only the receipts of this store.' }, ...updated.params }, since: updated.since, result: { receipts: [receipt] } },
    'receipts.get': { docs, path: '/receipts/{receipt_number}', notFound: 'null', params: { receipt_number: pathStr }, result: receipt },
    'customers.list': { docs, path: '/customers', paging: 'cursor', records: 'customers', ...updated, result: { customers: [customer] } },
    'customers.get': { docs, path: '/customers/{customer_id}', notFound: 'null', params: { customer_id: pathStr }, result: customer },
    'stores.list': { docs, path: '/stores', result: { stores: [{ id: 'string', 'name?': 'string', 'created_at?': 'string', 'updated_at?': 'string' }] } },
    'inventoryLevels.list': { docs, path: '/inventory', paging: 'cursor', records: 'inventory_levels', params: { store_ids: { in: 'query', type: 'string', description: 'A comma-separated list of store ids.' }, updated_at_min: { in: 'query', type: 'string', description: 'ISO 8601: only levels updated at or after it.' }, limit }, since: updated.since, result: { inventory_levels: [{ 'variant_id?': 'string', 'store_id?': 'string', 'in_stock?': 'number', 'updated_at?': 'string' }] } },
  },
});
