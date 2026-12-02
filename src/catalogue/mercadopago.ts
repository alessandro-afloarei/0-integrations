import { defineProvider } from '../catalogue.js';

/** Mercado Pago: OAuth 2 for an application a developer creates in Your integrations, a seller authorizing it; a token
 * lives 180 days and its refresh token is replaced on each refresh
 * (https://www.mercadopago.com.ar/developers/en/docs/checkout-api-payments/additional-content/security/oauth/renewal).
 * Or the app's own Access Token, for your own account. OAuth 2 reads the seller's `user_id`; the key only checks. */
const customer = { id: 'string', 'email?': 'string', 'first_name?': 'string', 'last_name?': 'string',
  'phone?': { 'area_code?': 'string', 'number?': 'string' }, 'description?': 'string', 'date_created?': 'string',
  'date_last_updated?': 'string' } as const;
const subscription = { id: 'string', 'status?': 'string', 'reason?': 'string', 'payer_id?': 'number',
  'preapproval_plan_id?': 'string', 'next_payment_date?': 'string', 'date_created?': 'string', 'last_modified?': 'string' } as const;
const plan = { id: 'string', 'status?': 'string', 'reason?': 'string',
  'auto_recurring?': { 'frequency?': 'number', 'frequency_type?': 'string', 'transaction_amount?': 'number', 'currency_id?': 'string' },
  'subscribed?': 'number', 'date_created?': 'string', 'last_modified?': 'string' } as const;
const ref = 'https://www.mercadopago.com.ar/developers/en/reference/online-payments';

export const mercadopago = defineProvider({
  id: 'mercadopago', name: 'Mercado Pago',
  docs: 'https://www.mercadopago.com.ar/developers/en/docs/checkout-api-payments/additional-content/security/oauth/creation',
  categories: ['finance'],
  fields: [{ name: 'accessToken', title: 'Access Token', secret: true,
    help: 'For your own Mercado Pago account: the production Access Token of your application, under Your integrations, then Credentials. An app for other sellers connects with the OAuth 2 sign-in.' }],
  // PKCE is sent: enable "the use of the authorization code flow with PKCE" in the application's details, since
  // the token request takes `code_verifier` only "if you have configured the PKCE".
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.mercadopago.com/authorization', tokenUrl: 'https://api.mercadopago.com/oauth/token',
    json: true, authorizeParams: { response_type: 'code', platform_id: 'mp' } },
  { kind: 'key', identify: { request: { path: '/v1/payment_methods' } } }],
  // The authorize request names no scope: an application's scopes are set when it is created and configured.
  scopes: { default: [] },
  // No revoke: the seller ends it ("revoking an authorization between the seller and the application triggers the deletion of all tokens"): https://www.mercadopago.com.ar/developers/en/docs/checkout-api-payments/additional-content/security/oauth/management
  http: { baseUrl: 'https://api.mercadopago.com' },
  identify: { id: 'tokenAnswer.user_id' },
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'results', total: { entries: 'paging.total' } } },
  operations: {
    'customers.search': { docs: `${ref}/checkout-api-payments/customers/search-customer/get`, path: '/v1/customers/search',
      params: { email: { in: 'query', type: 'string', required: true } }, result: { 'results?': [customer] } },
    'customers.get': { docs: `${ref}/checkout-api-payments/customers/get-customer/get`, path: '/v1/customers/{id}',
      params: { id: { in: 'path', type: 'string', required: true } }, result: customer },
    // Creates a customer record with contact and address fields only (no card): it charges nothing and sends nothing.
    'customers.create': { docs: `${ref}/checkout-api-payments/customers/create-customer/post`, method: 'POST', path: '/v1/customers',
      kind: 'write',
      params: { email: { in: 'body', type: 'string', required: true }, first_name: { in: 'body', type: 'string' }, last_name: { in: 'body', type: 'string' },
        phone: { in: 'body', type: { 'area_code?': 'string', 'number?': 'string' } },
        identification: { in: 'body', type: { 'type?': 'string', 'number?': 'string' } },
        address: { in: 'body', type: { 'zip_code?': 'string', 'street_name?': 'string', 'street_number?': 'number' } },
        description: { in: 'body', type: 'string' } },
      result: customer },
    'payments.search': { docs: `${ref}/checkout-api-payments/search-payments/get`, path: '/v1/payments/search',
      params: { sort: { in: 'query', type: 'string', required: true, enum: ['date_approved', 'date_created', 'date_last_updated', 'id', 'money_release_date'] },
        criteria: { in: 'query', type: 'string', required: true, enum: ['asc', 'desc'] },
        external_reference: { in: 'query', type: 'string', required: true },
        range: { in: 'query', type: 'string', description: 'The date field the interval reads; date_created when left out.' },
        begin_date: { in: 'query', type: 'string', description: 'A relative date (NOW-30DAYS), or an ISO 8601 date; NOW-3MONTHS when left out.' },
        end_date: { in: 'query', type: 'string', description: 'A relative date (NOW-XDAYS), or an ISO 8601 date; NOW when left out.' },
        'collector.id': { in: 'query', type: 'string', description: 'The page marks it required; its own examples leave it out.' },
        'payer.id': { in: 'query', type: 'string', description: 'The page marks it required; its own examples leave it out.' } } },
    'payments.get': { docs: `${ref}/checkout-api-payments/get-payment/get`, path: '/v1/payments/{id}',
      params: { id: { in: 'path', type: 'number', required: true } },
      result: { id: 'number', 'status?': 'string', 'status_detail?': 'string', 'date_created?': 'string', 'transaction_amount?': 'number',
        'currency_id?': 'string', 'description?': 'string', 'external_reference?': 'string' } },
    'preapprovals.search': { docs: `${ref}/subscriptions/search-preapproval/get`, path: '/preapproval/search', paging: 'offset',
      records: 'results',
      params: { payer_email: { in: 'query', type: 'string' }, status: { in: 'query', type: 'string' },
        preapproval_plan_id: { in: 'query', type: 'string' }, limit: { in: 'query', type: 'number' } },
      result: { 'results?': [subscription] } },
    'plans.search': { docs: `${ref}/subscriptions/search-preapproval-plan/get`, path: '/preapproval_plan/search', paging: 'offset',
      records: 'results', params: { status: { in: 'query', type: 'string' }, q: { in: 'query', type: 'string', description: 'Free search.' },
        limit: { in: 'query', type: 'number' } },
      result: { 'results?': [plan] } },
    'preapprovals.get': { docs: `${ref}/subscriptions/get-preapproval/get`, path: '/preapproval/{id}',
      params: { id: { in: 'path', type: 'string', required: true } }, result: subscription },
  },
});
