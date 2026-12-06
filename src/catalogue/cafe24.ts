import { defineProvider } from '../catalogue.js';
import { pathInt, pathStr } from '../catalogue-helpers.js';
const product = { product_no: 'integer', 'product_code?': 'string', 'product_name?': 'string', 'display?': 'string', 'selling?': 'string', 'created_date?': 'string', 'updated_date?': 'string' } as const;
const order = { order_id: 'string', 'currency?': 'string', 'order_date?': 'string', 'payment_date?': 'string', 'paid?': 'string', 'canceled?': 'string', 'member_id?': 'string' } as const;
const customer = { member_id: 'string', 'name?': 'string', 'email?': 'string', 'cellphone?': 'string', 'phone?': 'string', 'address1?': 'string', 'zipcode?': 'string', 'created_date?': 'string' } as const;
const limit = (most: string) => ({ limit: { in: 'query', type: 'integer', description: `How many records a page holds, at most ${most}.` } } as const);
const ref = 'https://apidocs.cafe24.com/en/docs/admin';
export const cafe24 = defineProvider({
  id: 'cafe24', name: 'Cafe24', docs: 'https://apidocs.cafe24.com/en/docs/guide/oauth2-authentication', categories: ['ecommerce'],
  fields: [{ name: 'mallId', title: 'Mall ID', help: 'Your Cafe24 shopping mall ID: yourmall for yourmall.cafe24api.com.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{mallId}.cafe24api.com/api/v2/oauth/authorize', tokenUrl: 'https://{mallId}.cafe24api.com/api/v2/oauth/token', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' }, help: 'Cafe24 reviews an app before more than five malls can install it. The grant reads the mall\'s store settings, its products, its orders, and its customers\' personal information: names, emails, phones, addresses, birthdays, refund bank accounts and more.' }],
  scopes: { default: ['mall.read_store', 'mall.read_product', 'mall.read_order', 'mall.read_privacy'] },
  revoke: { client: { url: 'https://{mallId}.cafe24api.com/api/v2/oauth/revoke', token: 'access', body: { token: '{token}', token_hint: 'access_token' }, basic: ['{clientId}', '{clientSecret}'] } },
  http: { baseUrl: 'https://{mallId}.cafe24api.com/api/v2/admin', host: '*.cafe24api.com', headers: { 'x-cafe24-api-version': '2026-09-01' }, retry: {} },
  identify: { request: { path: '/store' }, id: 'store.mall_id', name: 'store.shop_name' },
  errors: { detail: 'error.code' },
  paging: { products: { kind: 'offset', send: { query: 'offset' }, list: 'products' }, orders: { kind: 'offset', send: { query: 'offset' }, list: 'orders' }, customers: { kind: 'offset', send: { query: 'offset' }, list: 'customersprivacy' } },
  operations: {
    'products.list': { docs: `${ref}/get-products`, path: '/products', paging: 'products', records: 'products', params: limit('100'), result: { products: [product] } },
    'products.get': { docs: `${ref}/get-products-by-product-no`, path: '/products/{product_no}', params: { product_no: pathInt }, result: { product } },
    'orders.list': { docs: `${ref}/get-orders`, path: '/orders', paging: 'orders', records: 'orders', params: limit('1,000'), result: { orders: [order] } },
    'orders.get': { docs: `${ref}/get-orders-by-order-id`, path: '/orders/{order_id}', params: { order_id: pathStr }, result: { order } },
    'customers.list': { docs: `${ref}/get-customersprivacy`, path: '/customersprivacy', paging: 'customers', records: 'customersprivacy', params: limit('1,000'), result: { customersprivacy: [customer] } },
    'customers.get': { docs: `${ref}/get-customersprivacy-by-member-id`, path: '/customersprivacy/{member_id}', params: { member_id: pathStr }, result: { customersprivacy: customer } },
  },
});
