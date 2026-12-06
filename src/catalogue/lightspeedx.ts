import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://x-series-api.lightspeedhq.com/reference';
const product = { id: 'string', variant_name: 'string', sku: 'string', family_id: 'string', prices: { price_excluding_tax: 'string', 'price_including_tax?': 'string' }, created_at: 'string', updated_at: 'string', 'deleted_at?': 'string' } as const;
const sale = { id: 'string', 'receipt_number?': 'string', 'state?': 'string', 'customer_id?': 'string', 'date?': 'string', 'totals?': { 'price?': 'number', 'price_incl_tax?': 'number', 'tax?': 'number' }, 'line_items?': [{ 'id?': 'string', 'product?': { 'id?': 'string', 'name?': 'string', 'sku?': 'string' }, 'quantity?': 'number' }], 'updated_at?': 'string' } as const;
const customer = { id: 'string', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'phone?': 'string', 'mobile?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const id = { id: pathStr } as const;
const pageSize = { page_size: { in: 'query', type: 'integer', description: 'The maximum number of items to be returned in the response.' } } as const;
export const lightspeedx = defineProvider({
  id: 'lightspeedx', name: 'Lightspeed Retail (X-Series)', docs: 'https://x-series-api.lightspeedhq.com/docs/authorization', categories: ['ecommerce'],
  fields: [{ name: 'domainPrefix', title: 'Store domain prefix', help: 'The domain prefix of your store: mystore in mystore.retail.lightspeed.app.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://secure.retail.lightspeed.app/connect', tokenUrl: 'https://{domainPrefix}.retail.lightspeed.app/api/1.0/token', authorizeParams: { response_type: 'code' }, help: 'Sign in to the store whose domain prefix you typed, as a user with the admin role. The grant only reads: products (with their types, images, brands and tags, not their costs), every sale and payment, customers and customer groups (each customer\'s name, email, phones, addresses, date of birth, gender, tax ID and notes), outlets, the store\'s whole account configuration and its payment types (not the internal ones).' }],
  scopes: { default: ['products:read', 'sales:read', 'customers:read', 'outlets:read', 'retailer:read', 'payment_types:read'] },
  http: { baseUrl: 'https://{domainPrefix}.retail.lightspeed.app/api/2026-10', host: '*.retail.lightspeed.app', headers: { accept: 'application/json' }, retry: {} },
  identify: { request: { path: '/retailer' }, id: 'data.id', name: 'data.name' },
  paging: { version: { kind: 'cursor', next: 'version.max', send: { query: 'after' } }, lastVersion: { kind: 'last', next: 'version', send: { query: 'after' }, list: 'data' } },
  operations: {
    'products.list': { docs: `${ref}/listproducts`, path: '/products', paging: 'lastVersion', records: 'data', params: pageSize, result: { data: [product] } },
    'products.get': { docs: `${ref}/getproductbyid`, path: '/products/{id}', params: id, result: { data: product } },
    'sales.list': { docs: `${ref}/listsales`, path: '/sales', paging: 'version', records: 'data', params: pageSize, result: { data: [sale] } },
    'sales.get': { docs: `${ref}/getsalebyid`, path: '/sales/{id}', params: id, result: { data: sale } },
    'customers.list': { docs: `${ref}/listcustomers`, path: '/customers', paging: 'version', records: 'data', params: pageSize, result: { data: [customer] } },
    'customers.get': { docs: `${ref}/getcustomerbyid`, path: '/customers/{id}', params: id, result: { data: customer } },
    'outlets.list': { docs: `${ref}/listoutlets`, path: '/outlets', paging: 'version', records: 'data', params: pageSize, result: { data: [{ id: 'string', name: 'string', currency: 'string', display_prices: 'string', 'time_zone?': 'string', 'deleted_at?': 'string' }] } },
  },
});
