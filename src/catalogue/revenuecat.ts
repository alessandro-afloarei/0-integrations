import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const customer = { id: 'string', project_id: 'string', first_seen_at: 'integer', 'last_seen_at?': 'integer', 'last_seen_country?': 'string', 'last_seen_platform?': 'string' } as const;
const subscription = { id: 'string', customer_id: 'string', 'product_id?': 'string', status: 'string', starts_at: 'integer', 'current_period_ends_at?': 'integer', gives_access: 'boolean', store: 'string' } as const;
const invoice = { id: 'string', total_amount: { currency: 'string', gross: 'number', tax: 'number', proceeds: 'number' }, issued_at: 'integer', 'paid_at?': 'integer', 'invoice_url?': 'string' } as const;
const product = { id: 'string', store_identifier: 'string', type: 'string', state: 'string', created_at: 'integer', app_id: 'string', 'display_name?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'Records per page, 1 to 100 (20 by default).' } } as const;
const ref = 'https://www.revenuecat.com/docs/api-v2';
export const revenuecat = defineProvider({
  id: 'revenuecat', name: 'RevenueCat', docs: 'https://www.revenuecat.com/docs/projects/oauth-setup', categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.revenuecat.com/oauth2/authorize', tokenUrl: 'https://api.revenuecat.com/oauth2/token', clientAuth: 'basic', authorizeParams: { response_type: 'code' } }],
  scopes: { default: ['project_configuration:projects:read', 'customer_information:customers:read', 'customer_information:subscriptions:read', 'customer_information:invoices:read', 'project_configuration:products:read'] },
  http: { baseUrl: 'https://api.revenuecat.com/v2', retry: {} },
  identify: { request: { path: '/projects' } },
  errors: { detail: 'type' },
  webhook: { kind: 'hmac', header: 'x-revenuecat-webhook-signature', part: 'v1', timestamp: { part: 't' }, signed: '{timestamp}.{body}', deliveryId: { body: ['event.id'] } },
  paging: { next: { kind: 'nextUrl', next: 'next_page' } },
  operations: {
    'customers.list': { docs: `${ref}/customer`, path: '/projects/{project_id}/customers', paging: 'next', records: 'items', params: { project_id: pathStr, ...limit, search: { in: 'query', type: 'string', description: 'Matched against the $email attribute (exact match), the app user IDs, store transaction ids and Apple order ids.' } }, result: { items: [customer] } },
    'customers.get': { docs: `${ref}/customer`, path: '/projects/{project_id}/customers/{customer_id}', notFound: 'null', params: { project_id: pathStr, customer_id: pathStr }, result: customer },
    'subscriptions.list': { docs: `${ref}/customer/resources`, path: '/projects/{project_id}/customers/{customer_id}/subscriptions', paging: 'next', records: 'items', params: { project_id: pathStr, customer_id: pathStr, ...limit }, result: { items: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscription`, path: '/projects/{project_id}/subscriptions/{subscription_id}', notFound: 'null', params: { project_id: pathStr, subscription_id: pathStr }, result: subscription },
    'invoices.list': { docs: `${ref}/invoice`, path: '/projects/{project_id}/customers/{customer_id}/invoices', paging: 'next', records: 'items', params: { project_id: pathStr, customer_id: pathStr, ...limit }, result: { items: [invoice] } },
    'products.list': { docs: `${ref}/product`, path: '/projects/{project_id}/products', paging: 'next', records: 'items', params: { project_id: pathStr, ...limit }, result: { items: [product] } },
  },
});
