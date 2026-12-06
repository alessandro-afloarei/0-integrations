import { defineProvider } from '../catalogue.js';
import { pathInt, queryStr } from '../catalogue-helpers.js';
const ref = 'https://woocommerce.github.io/woocommerce-rest-api-docs/';
const id = { id: pathInt } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: 'Items in a page, 10 by default.' } } as const;
const modifiedAfter = { modified_after: { in: 'query', type: 'string', description: 'ISO 8601; only those modified after it.' } } as const;
const product = { id: 'integer', 'name?': 'string', 'sku?': 'string', 'status?': 'string', 'price?': 'string', 'stock_quantity?': 'integer', 'date_modified_gmt?': 'string', 'permalink?': 'string' } as const;
const order = { id: 'integer', 'status?': 'string', 'currency?': 'string', 'total?': 'string', 'customer_id?': 'integer', 'date_created_gmt?': 'string', 'date_modified_gmt?': 'string', 'line_items?': [{ id: 'integer', 'product_id?': 'integer', 'quantity?': 'integer', 'total?': 'string' }] } as const;
const customer = { id: 'integer', 'email?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'date_created_gmt?': 'string', 'date_modified_gmt?': 'string', 'billing?': { 'phone?': 'string', 'address_1?': 'string', 'address_2?': 'string', 'city?': 'string', 'state?': 'string', 'postcode?': 'string', 'country?': 'string' } } as const;
const review = { id: 'integer', 'product_id?': 'integer', 'status?': 'string', 'rating?': 'integer', 'verified?': 'boolean', 'date_created_gmt?': 'string' } as const;
export const woocommerce = defineProvider({
  id: 'woocommerce', name: 'WooCommerce', docs: 'https://developer.woocommerce.com/docs/apis/rest-api/authentication/', categories: ['ecommerce'],
  fields: [{ name: 'host', title: 'Store host', help: 'Your WordPress store\'s host name as the store\'s own address writes it, www. included where it has one, without https:// (shop.example.com), and its port if it is not 443 (shop.example.com:8443). The store must answer on HTTPS with a publicly trusted certificate: over plain HTTP WooCommerce asks a signed request this connection does not make, so a store on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. It needs pretty permalinks (Settings > Permalinks): with the default permalinks the REST API does not work.' }, { name: 'consumerKey', title: 'Consumer key', help: 'Make a key under WooCommerce > Settings > Advanced > REST API with Read access, for a WordPress user who may read orders, products, product reviews and customers.' }, { name: 'consumerSecret', title: 'Consumer secret', secret: true, help: 'The key\'s consumer secret. A Read key cannot create, change or delete anything; it reads all its WordPress user may read through the REST API (it conforms to that user\'s roles and capabilities): orders and customers with buyers\' names, emails, phones, addresses and IP addresses, coupons, reports and settings, payment gateways\' settings among them, and, where WooPayments is active, its transactions, authorizations and payouts and customers\' saved cards (brand, last four digits and expiry). A server that drops the Authorization header (a "Consumer key is missing" error) cannot connect.' }],
  auth: [{ kind: 'key', send: { basic: ['{consumerKey}', '{consumerSecret}'] } }],
  http: { baseUrl: 'https://{host}/wp-json/wc/v3', host: '*' },
  identify: { request: { path: '/products', query: { per_page: '1' } } },
  errors: { detail: 'code' },
  paging: { link: { kind: 'linkHeader' } },
  webhook: { kind: 'hmac', header: 'x-wc-webhook-signature', encoding: 'base64' },
  operations: {
    'products.list': { docs: `${ref}#list-all-products`, path: '/products', paging: 'link', params: { ...perPage, ...modifiedAfter }, result: [product] },
    'products.get': { docs: `${ref}#retrieve-a-product`, path: '/products/{id}', notFound: 'null', params: id, result: product },
    'orders.list': { docs: `${ref}#list-all-orders`, path: '/orders', paging: 'link', params: { ...perPage, ...modifiedAfter, customer: { in: 'query', type: 'integer', description: 'A customer\'s id.' } }, result: [order] },
    'orders.get': { docs: `${ref}#retrieve-an-order`, path: '/orders/{id}', notFound: 'null', params: id, result: order },
    'customers.list': { docs: `${ref}#list-all-customers`, path: '/customers', paging: 'link', params: { ...perPage, email: queryStr }, result: [customer] },
    'customers.get': { docs: `${ref}#retrieve-a-customer`, path: '/customers/{id}', notFound: 'null', params: id, result: customer },
    'reviews.list': { docs: `${ref}#list-all-product-reviews`, path: '/products/reviews', paging: 'link', params: perPage, result: [review] },
    'reviews.get': { docs: `${ref}#retrieve-a-product-review`, path: '/products/reviews/{id}', notFound: 'null', params: id, result: review },
  },
});
