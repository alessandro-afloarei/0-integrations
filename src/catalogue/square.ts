import { defineProvider } from '../catalogue.js';

/** Square: OAuth 2's code flow, an app made in the Developer Console, then the personal access token for your own
 * account; production or the Sandbox. A token lasts 30 days; Square asks for a renewal every 7 days or less:
 * https://developer.squareup.com/docs/oauth-api/receive-and-manage-tokens. A 429 asks for a backoff:
 * https://developer.squareup.com/docs/build-basics/general-considerations/handling-errors */
const hosts = ['connect.squareup.com', 'connect.squareupsandbox.com'] as const;
const host = { name: 'host', title: 'Environment', choices: hosts, default: 'connect.squareup.com',
  help: 'Production, or the Sandbox for testing: each has its own application ID, secret and tokens.' } as const;
const address = { 'address_line_1?': 'string', 'address_line_2?': 'string', 'locality?': 'string',
  'administrative_district_level_1?': 'string', 'postal_code?': 'string', 'country?': 'string' } as const;
const customer = { id: 'string', 'given_name?': 'string', 'family_name?': 'string', 'company_name?': 'string',
  'email_address?': 'string', 'phone_number?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const invoice = { id: 'string', 'invoice_number?': 'string', 'title?': 'string', 'status?': 'string', 'order_id?': 'string',
  'location_id?': 'string', 'public_url?': 'string', 'created_at?': 'string' } as const;
const payment = { id: 'string', 'status?': 'string', 'amount_money?': { 'amount?': 'integer', 'currency?': 'string' },
  'customer_id?': 'string', 'order_id?': 'string', 'location_id?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const subscription = { id: 'string', 'status?': 'string', 'customer_id?': 'string', 'plan_variation_id?': 'string',
  'location_id?': 'string', 'start_date?': 'string', 'created_at?': 'string' } as const;
const item = { type: 'string', id: 'string', 'updated_at?': 'string', 'is_deleted?': 'boolean',
  'item_data?': { 'name?': 'string' } } as const;
const money = { 'amount?': 'integer', 'currency?': 'string' } as const;
const order = { id: 'string', location_id: 'string', 'customer_id?': 'string', 'state?': 'string', 'total_money?': money,
  'line_items?': [{ 'uid?': 'string', 'name?': 'string', quantity: 'string', 'catalog_object_id?': 'string' }],
  'created_at?': 'string', 'updated_at?': 'string' } as const;
const contact = { given_name: { in: 'body', type: 'string' }, family_name: { in: 'body', type: 'string' },
  company_name: { in: 'body', type: 'string' }, email_address: { in: 'body', type: 'string' },
  phone_number: { in: 'body', type: 'string' }, address: { in: 'body', type: address },
  reference_id: { in: 'body', type: 'string' }, note: { in: 'body', type: 'string' } } as const;
const cleared = { in: 'body', type: 'string', nullable: true } as const;
const ref = 'https://developer.squareup.com/reference/square';

export const square = defineProvider({
  id: 'square', name: 'Square', docs: 'https://developer.squareup.com/docs/oauth-api/overview',
  categories: ['finance', 'ecommerce'],
  fields: [{ ...host, app: true }],
  // No PKCE: a `code_challenge` "indicates that you're using the PKCE flow", whose refresh tokens "are single-use
  // tokens and expire after 90 days", and "You cannot mix and match OAuth flows"; the code flow's "don't expire":
  // https://developer.squareup.com/docs/oauth-api/create-urls-for-square-authorization
  // https://developer.squareup.com/docs/oauth-api/overview. `session=false` makes a seller sign in, as production
  // requires. No revoke: RevokeToken takes `Authorization: Client <application secret>`.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/oauth2/authorize', tokenUrl: 'https://{host}/oauth2/token',
    json: true, pkce: false, authorizeParams: { session: 'false' },
    help: 'It can read your business and locations, customers with their groups and segments, invoices, payments and refunds, cards on file, Terminal checkouts, refunds and actions, subscriptions, the catalog, orders, inventory, and the custom attributes of your business, locations, customers and orders, and it can create, change and delete customers, customer groups and customer custom attributes, and add or delete a customer\'s card on file through Square\'s deprecated customer card calls. A connection made before this app asked for a new permission must connect again to grant it.' },
  // Square forbids asking sellers for their personal access tokens:
  // https://developer.squareup.com/docs/oauth-api/movetoprod
  { kind: 'key', fields: [host, { name: 'accessToken', title: 'Personal access token', secret: true,
    help: 'For your own Square account: the personal access token on your application\'s Credentials page in the Developer Console, for the environment chosen. It has every permission of the account, orders and inventory counts included. Square forbids asking sellers for theirs: an app for other sellers uses OAuth.' }] }],
  scopes: { default: ['MERCHANT_PROFILE_READ', 'CUSTOMERS_READ', 'CUSTOMERS_WRITE', 'INVOICES_READ', 'PAYMENTS_READ',
    'SUBSCRIPTIONS_READ', 'ITEMS_READ', 'ORDERS_READ', 'INVENTORY_READ'] },
  // An application's own default version answers a request that names none:
  // https://developer.squareup.com/docs/build-basics/versioning-overview
  http: { baseUrl: 'https://{host}/v2', host: hosts, headers: { 'square-version': '2026-11-18' }, retry: {} },
  errors: { detail: 'errors.0.code', revoked: ['ACCESS_TOKEN_REVOKED'] },
  // https://developer.squareup.com/reference/square/merchants-api/retrieve-merchant
  identify: { request: { path: '/merchants/me' }, id: 'merchant.id', name: 'merchant.business_name' },
  // The page's worked example signs the notification URL, then the body, its HMAC in base64; each notification's
  // `event_id` is its idempotency value: https://developer.squareup.com/docs/webhooks/step3validate
  // https://developer.squareup.com/docs/webhooks/step4manage
  webhook: { kind: 'hmac', header: 'x-square-hmacsha256-signature', signed: '{url}{body}', encoding: 'base64',
    deliveryId: { body: ['event_id'] } },
  // "The last page of the result set doesn't include a cursor": a GET sends it in the query, a POST in its body:
  // https://developer.squareup.com/docs/build-basics/common-api-patterns/pagination
  paging: { list: { kind: 'cursor', next: 'cursor', send: { query: 'cursor' } },
    search: { kind: 'cursor', next: 'cursor', send: { body: 'cursor' } } },
  // Every list walks its pages: "If there are no objects for a list call to return, it returns an empty JSON object",
  // its list left out, a page with no records:
  // https://developer.squareup.com/docs/build-basics/general-considerations/using-rest-api
  operations: {
    // It returns personal data: each customer's name, company, email and phone, read with CUSTOMERS_READ.
    'customers.list': { docs: `${ref}/customers-api/list-customers`, path: '/customers', paging: 'list', records: 'customers',
      params: { limit: { in: 'query', type: 'integer', description: '100 by default, from 1 to 100.' } },
      result: { 'customers?': [customer], 'cursor?': 'string' } },
    // It returns personal data: the customer's name, company, email and phone, read with CUSTOMERS_READ.
    'customers.get': { docs: `${ref}/customers-api/retrieve-customer`, path: '/customers/{customer_id}', notFound: 'null',
      params: { customer_id: { in: 'path', type: 'string', required: true } }, result: { customer } },
    // Makes a customer profile from contact fields.
    'customers.create': { docs: `${ref}/customers-api/create-customer`, method: 'POST', path: '/customers', kind: 'write',
      params: { ...contact, idempotency_key: { in: 'body', type: 'string' } },
      anyOf: [['given_name'], ['family_name'], ['company_name'], ['email_address'], ['phone_number']], result: { customer } },
    // Changes a customer profile's contact fields: "sparse updates", only the fields sent, null removing one.
    'customers.update': { docs: `${ref}/customers-api/update-customer`, method: 'PUT', path: '/customers/{customer_id}',
      kind: 'write',
      params: { customer_id: { in: 'path', type: 'string', required: true }, given_name: cleared, family_name: cleared,
        company_name: cleared, email_address: cleared, phone_number: cleared,
        address: { in: 'body', type: address, nullable: true }, reference_id: cleared, note: cleared,
        version: { in: 'body', type: 'integer', description: 'The profile\'s current version, for optimistic concurrency.' } },
      result: { customer } },
    'invoices.list': { docs: `${ref}/invoices-api/list-invoices`, path: '/invoices', paging: 'list', records: 'invoices',
      params: { location_id: { in: 'query', type: 'string', required: true },
        limit: { in: 'query', type: 'integer', description: '100 by default, at most 200.' } },
      result: { 'invoices?': [invoice], 'cursor?': 'string' } },
    'invoices.get': { docs: `${ref}/invoices-api/get-invoice`, path: '/invoices/{invoice_id}', notFound: 'null',
      params: { invoice_id: { in: 'path', type: 'string', required: true } }, result: { invoice } },
    'payments.list': { docs: `${ref}/payments-api/list-payments`, path: '/payments', paging: 'list', records: 'payments',
      params: { begin_time: { in: 'query', type: 'string', description: 'RFC 3339; a year ago by default.' },
        end_time: { in: 'query', type: 'string', description: 'RFC 3339; now by default.' },
        location_id: { in: 'query', type: 'string', description: 'The main location by default.' },
        limit: { in: 'query', type: 'integer', description: '100, the default and the maximum.' } },
      result: { 'payments?': [payment], 'cursor?': 'string' } },
    'payments.get': { docs: `${ref}/payments-api/get-payment`, path: '/payments/{payment_id}', notFound: 'null',
      params: { payment_id: { in: 'path', type: 'string', required: true } }, result: { payment } },
    'subscriptions.search': { docs: `${ref}/subscriptions-api/search-subscriptions`, method: 'POST', kind: 'read',
      path: '/subscriptions/search', paging: 'search', records: 'subscriptions',
      params: { query: { in: 'body', type: 'unknown', description: 'Filters (location_ids, customer_ids, …); none returns every subscription.' },
        limit: { in: 'body', type: 'integer' } },
      result: { 'subscriptions?': [subscription], 'cursor?': 'string' } },
    'subscriptions.get': { docs: `${ref}/subscriptions-api/retrieve-subscription`,
      path: '/subscriptions/{subscription_id}', notFound: 'null',
      params: { subscription_id: { in: 'path', type: 'string', required: true } }, result: { subscription } },
    'items.list': { docs: `${ref}/catalog-api/list-catalog`, path: '/catalog/list', paging: 'list', records: 'objects',
      params: { types: { in: 'query', type: 'ITEM', required: true, description: 'ITEM: the catalog\'s items.' } },
      result: { 'objects?': [item], 'cursor?': 'string' } },
    // Every sale, return and exchange of the chosen locations, whatever made it. A search is a read: it changes
    // nothing. An order also carries `fulfillments` (a recipient's name, email, phone and address), `tenders` (card
    // details), `ticket_name` (a customer's first name, say) and `metadata`; none is declared.
    'orders.search': { docs: `${ref}/orders-api/search-orders`, method: 'POST', kind: 'read', path: '/orders/search',
      paging: 'search', records: 'orders',
      params: { location_ids: { in: 'body', type: ['string'], required: true, description: 'The locations to search, at most 10, of one seller.' },
        limit: { in: 'body', type: 'integer', description: '500 by default, at most 1000.' } },
      result: { 'orders?': [order] } },
    'orders.get': { docs: `${ref}/orders-api/retrieve-order`, path: '/orders/{order_id}', notFound: 'null',
      params: { order_id: { in: 'path', type: 'string', required: true } }, result: { order } },
    // Every location, inactive ones too. A location also carries its address, phone, email, coordinates and links;
    // none is declared.
    'locations.list': { docs: `${ref}/locations-api/list-locations`, path: '/locations',
      result: { 'locations?': [{ id: 'string', 'name?': 'string', 'status?': 'string', 'type?': 'string',
        'currency?': 'string', 'created_at?': 'string' }] } },
    // The current count of each catalog item variation at each location, newest first; with no filter, all of them.
    // A retrieve is a read: it changes nothing.
    'inventoryCounts.list': { docs: `${ref}/inventory-api/batch-retrieve-inventory-counts`, method: 'POST', kind: 'read',
      path: '/inventory/counts/batch-retrieve', paging: 'search', records: 'counts',
      params: { location_ids: { in: 'body', type: ['string'], description: 'Only these locations.' },
        catalog_object_ids: { in: 'body', type: ['string'], description: 'Only these catalog objects.' },
        limit: { in: 'body', type: 'integer', description: '1 to 1000.' } },
      result: { 'counts?': [{ 'catalog_object_id?': 'string', 'catalog_object_type?': 'string', 'state?': 'string',
        'location_id?': 'string', 'quantity?': 'string', 'calculated_at?': 'string' }] } },
  },
});
