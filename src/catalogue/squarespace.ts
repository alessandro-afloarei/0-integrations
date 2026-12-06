import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const product = { id: 'string', 'type?': 'string', 'name?': 'string', 'storePageId?': 'string', 'urlSlug?': 'string', 'isVisible?': 'boolean', 'createdOn?': 'string', 'modifiedOn?': 'string' } as const;
const order = { id: 'string', 'orderNumber?': 'string', 'createdOn?': 'string', 'modifiedOn?': 'string', 'fulfillmentStatus?': 'string', 'paymentState?': 'string', 'grandTotal?': { 'currency?': 'string', 'value?': 'number' }, 'customerId?': 'string' } as const;
const contact = { id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'primaryEmail?': { 'email?': 'string' }, 'defaultShippingAddress?': { 'address?': { 'line1?': 'string', 'line2?': 'string', 'city?': 'string', 'region?': 'string', 'postalCode?': 'string', countryCode: 'string', 'phoneNumber?': 'string' } }, 'createdOn?': 'string' } as const;
const cursor = { kind: 'cursor', next: 'pagination.nextPageCursor', more: 'pagination.hasNextPage', send: { query: 'cursor' } } as const;
const ref = 'https://developers.squarespace.com/commerce-apis';
const modified = (edge: string, other: string) => ({ in: 'query', type: 'string', firstPage: true,
    description: `Orders modified ${edge} this ISO 8601 UTC date and time (YYYY-MM-DDThh:mm:ss.sZ); required with \`${other}\`.` }) as const;
export const squarespace = defineProvider({
  id: 'squarespace', name: 'Squarespace', docs: `${ref}/authentication-and-permissions`, categories: ['ecommerce'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own Squarespace site, as a custom application on the Commerce Advanced plan; a Squarespace Extension, for sites on any plan, must connect with OAuth 2. Under Settings, Advanced, Developer API Keys, generate a key with Read Only on the Orders, Products and Contacts APIs. Orders Read Only also shows customers\' names, emails and addresses; Contacts Read Only shows contact records, address books and marketing preferences. It is shown once and never expires while the site is active.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.squarespace.com/api/1/login/oauth/provider/authorize', tokenUrl: 'https://login.squarespace.com/api/1/login/oauth/provider/tokens', clientAuth: 'basicRaw', scopeSeparator: ',', authorizeParams: { access_type: 'offline' }, help: 'Squarespace issues an app its OAuth client at once, in Demo Mode, and takes it live after reviewing the app. You pick one site on Squarespace\'s page, and the grant reaches that site alone: its public details (name, language, currency, time zone, location), its products, its orders and fulfilments, with each buyer\'s name, email, phone and billing and shipping addresses, and its contacts with their names, emails, phone numbers, address books and marketing preferences. The app can also create, change and delete webhook subscriptions with it, order notifications among them. You can revoke it in Squarespace.' }, { kind: 'key' }],
  scopes: { default: ['website.products.read', 'website.orders.read', 'website.contacts.read'] },
  http: { baseUrl: 'https://api.squarespace.com', headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' }, retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/1.0/authorization/website' }, id: 'id', name: 'title' },
  errors: { detail: 'type' },
  paging: { cursor },
  webhook: { kind: 'hmac', header: 'squarespace-signature', secret: 'hex', deliveryId: { body: ['id'] } },
  operations: {
    'products.list': { docs: `${ref}/retrieve-all-products`, path: '/v2/commerce/products', paging: 'cursor', records: 'products', result: { 'products?': [product] } },
    'products.get': { docs: `${ref}/retrieve-specific-products`, path: '/v2/commerce/products/{productIds}', params: { productIds: { in: 'path', type: 'string', required: true, description: 'Up to 50 product ids, separated by commas.' } }, result: { 'products?': [product] } },
    'orders.list': { docs: `${ref}/retrieve-all-orders`, path: '/1.0/commerce/orders', paging: 'cursor', records: 'result', params: { customerId: { in: 'query', type: 'string', firstPage: true, description: 'Orders of this customer.' }, modifiedAfter: modified('after', 'modifiedBefore'), modifiedBefore: modified('before', 'modifiedAfter'), fulfillmentStatus: { in: 'query', type: 'string', firstPage: true, enum: ['PENDING', 'FULFILLED', 'CANCELED'] }, paymentStates: { in: 'query', type: 'string', firstPage: true, description: 'Comma-separated, of NOT_CHARGED, AUTHORIZED, PAID, REFUNDED, PENDING, FAILED, REFUND_PENDING, REFUND_FAILED and PARTIALLY_PAID; NOT_CHARGED, AUTHORIZED, PAID and REFUNDED by default.' } }, result: { 'result?': [order] } },
    'orders.get': { docs: `${ref}/retrieve-all-orders`, path: '/1.0/commerce/orders/{id}', params: { id: pathStr }, result: order },
    'customers.list': { docs: `${ref}/contacts`, path: '/v1/contacts', paging: 'cursor', records: 'contacts', params: { pageSize: { in: 'query', type: 'integer', description: 'How many contacts a page holds, 0 to 1000 (50 by default).' } }, result: { 'contacts?': [contact] } },
    'customers.get': { docs: `${ref}/contacts`, path: '/v1/contacts/{contactId}', params: { contactId: pathStr }, result: { contact } },
  },
});
