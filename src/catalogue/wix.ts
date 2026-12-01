import { defineProvider } from '../catalogue.js';

/** Wix: an API key, which Wix names for external integrations with third-party tools, sent with the site's id. A
 * connection has no account id: identify reads the site's catalog version. Orders also carry `buyerInfo`,
 * `billingInfo`, `shippingInfo`, `recipientInfo` and `checkoutId`, products their images; none is declared. Webhooks
 * are JWTs. */
const product = { id: 'string', 'name?': 'string', 'slug?': 'string', 'visible?': 'boolean', 'visibleInPos?': 'boolean',
  'createdDate?': 'string', 'updatedDate?': 'string' } as const;
const order = { id: 'string', 'status?': 'string', 'paymentStatus?': 'string', 'currency?': 'string',
  'priceSummary?': { 'total?': { 'amount?': 'string' } }, 'createdDate?': 'string', 'updatedDate?': 'string' } as const;
// Get Contact with no `fields` returns the whole contact; its addresses, birthdate and picture URL are not declared.
const contact = { id: 'string', 'createdDate?': 'string', 'updatedDate?': 'string', 'primaryInfo?': { 'email?': 'string', 'phone?': 'string' },
  'info?': { 'name?': { 'first?': 'string', 'last?': 'string' } } } as const;
const limit = { type: { 'cursorPaging?': { 'limit?': 'integer' } }, description: 'cursorPaging.limit: how many records a page holds, at most 100.' } as const;
const ref = 'https://dev.wix.com/docs/api-reference/business-solutions';
const contacts = 'https://dev.wix.com/docs/api-reference/crm/members-contacts/contacts/contacts/contact-v4';

export const wix = defineProvider({
  id: 'wix', name: 'Wix', docs: 'https://dev.wix.com/docs/overview/auth-permissions/authentication-methods',
  categories: ['ecommerce'],
  fields: [{ name: 'siteId', title: 'Site ID', help: 'In your site\'s dashboard address, the part after /dashboard/.' },
    { name: 'apiKey', title: 'API key', secret: true,
      help: 'An account owner or co-owner creates it in the API Keys Manager. Give it this site alone and the permissions Read v3 catalog (PII), Read products in v3 catalog, Read Orders and Read Contacts: a key can reach every site of the account and do what its permissions allow. Read Orders also shows each order\'s buyer, with their email, and its billing, shipping and recipient details, the final recipient\'s address and contact details among them. Read Contacts reads every contact of the site whole (names, emails, phones, addresses, birthdates, companies, job titles, pictures, labels, custom fields, marketing subscription status and last activity), each contact\'s activity log, and contacts deleted in the last 90 days. It stays valid until you revoke it. A store still on Wix Stores\' first catalog version cannot use the product reads.' }],
  auth: [{ kind: 'key', send: { header: 'authorization' } }],
  http: { baseUrl: 'https://www.wixapis.com', headers: { 'wix-site-id': '{siteId}' }, retry: {} },
  identify: { request: { path: '/stores/v3/provision/version' } },
  // https://dev.wix.com/docs/api-reference/articles/work-with-wix-apis/troubleshooting/about-errors
  errors: { detail: 'details.applicationError.code' },
  paging: { products: { kind: 'cursor', next: 'pagingMetadata.cursors.next', more: 'pagingMetadata.hasNext', send: { body: 'query.cursorPaging.cursor' } },
    contacts: { kind: 'offset', send: { query: 'paging.offset' }, list: 'contacts' },
    orders: { kind: 'cursor', next: 'pagingMetadata.cursors.next', more: 'pagingMetadata.hasNext', send: { body: 'search.cursorPaging.cursor' } } },
  operations: {
    // A POST that retrieves; a hidden product needs Product v3 read admin.
    'products.list': { docs: `${ref}/stores/catalog-v3/products-v3/query-products`, method: 'POST', path: '/stores/v3/products/query', kind: 'read',
      paging: 'products', records: 'products', params: { query: { in: 'body', ...limit } }, result: { products: [product] } },
    'products.get': { docs: `${ref}/stores/catalog-v3/products-v3/get-product`, path: '/stores/v3/products/{productId}',
      params: { productId: { in: 'path', type: 'string', required: true } }, result: { product } },
    // A POST that retrieves, newest first; pending and rejected orders only when a filter asks for them. Order numbers
    // are a number in the schema and a string in its samples: left out.
    'orders.search': { docs: `${ref}/e-commerce/orders/orders/search-orders`, method: 'POST', path: '/ecom/v1/orders/search', kind: 'read',
      paging: 'orders', records: 'orders', params: { search: { in: 'body', ...limit } }, result: { orders: [order] } },
    'orders.get': { docs: `${ref}/e-commerce/orders/orders/get-order`, path: '/ecom/v1/orders/{id}',
      params: { id: { in: 'path', type: 'string', required: true } }, result: { order } },
    // Contacts, Wix's customers: returns personal data (names, emails, phones), read with Read Contacts.
    'customers.list': { docs: `${contacts}/list-contacts`, path: '/contacts/v4/contacts', paging: 'contacts', records: 'contacts',
      params: { 'paging.limit': { in: 'query', type: 'integer', description: 'How many contacts a page holds, at most 1,000 (50 by default).' } },
      result: { contacts: [contact] } },
    // A contact: returns personal data (a name, an email, a phone), read with Read Contacts.
    'customers.get': { docs: `${contacts}/get-contact`, path: '/contacts/v4/contacts/{id}',
      params: { id: { in: 'path', type: 'string', required: true } }, result: { contact } },
  },
});
