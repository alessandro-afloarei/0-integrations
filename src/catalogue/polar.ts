import { defineProvider } from '../catalogue.js';
import { pathStr, queryBool, queryStr } from '../catalogue-helpers.js';
const ref = 'https://polar.sh/docs/api-reference/2026-10';
const customer = { id: 'string', 'email?': 'string', 'name?': 'string', type: 'string', 'external_id?': 'string', 'organization_id?': 'string', created_at: 'string', 'modified_at?': 'string' } as const;
const order = { id: 'string', status: 'string', paid: 'boolean', total_amount: 'integer', currency: 'string', customer_id: 'string', 'invoice_number?': 'string', created_at: 'string' } as const;
const subscription = { id: 'string', status: 'string', amount: 'integer', currency: 'string', recurring_interval: 'string', customer_id: 'string', current_period_end: 'string', created_at: 'string' } as const;
const product = { id: 'string', name: 'string', 'description?': 'string', 'recurring_interval?': 'string', is_archived: 'boolean', created_at: 'string' } as const;
const organization = { in: 'query', type: 'string', description: 'Filter by organization ID.' } as const;
const limit = { in: 'query', type: 'integer', description: '10 by default, at most 100.' } as const;
export const polar = defineProvider({
  id: 'polar', name: 'Polar', docs: 'https://polar.sh/docs/integrate/oauth2/connect', categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://polar.sh/oauth2/authorize', tokenUrl: 'https://api.polar.sh/v1/oauth2/token', authorizeParams: { response_type: 'code', sub_type: 'organization' } }, { kind: 'key', fields: [{ name: 'accessToken', title: 'Organization access token', secret: true, help: 'For your own organization: a token from Settings → Access Tokens (polar_oat_…), production\'s own, with organizations:read, which sign-in reads, and what your calls need: customers:read, customers:write, orders:read, subscriptions:read, products:read. It expires as set when made, or never. An app or service for other Polar users connects with OAuth instead.' }] }],
  scopes: { default: ['organizations:read', 'customers:read', 'customers:write', 'orders:read', 'subscriptions:read', 'products:read'] },
  revoke: { url: 'https://api.polar.sh/v1/oauth2/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.polar.sh/v1', headers: { 'polar-version': '2026-10' }, retry: {} },
  identify: { request: { path: '/organizations/' }, id: 'items.0.id', name: 'items.0.name' },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'items', total: { pages: 'pagination.max_page' } } },
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
  operations: {
    'customers.list': { docs: `${ref}/customers/list-customers`, path: '/customers/', paging: 'page', records: 'items', params: { email: { in: 'query', type: 'string', description: 'An exact email address.' }, query: { in: 'query', type: 'string', description: 'Matches the name, email or external ID.' }, organization_id: organization, limit }, result: { items: [customer] } },
    'customers.get': { docs: `${ref}/customers/get-customer`, path: '/customers/{id}', notFound: 'null', params: { id: pathStr }, result: customer },
    'customers.create': { docs: `${ref}/customers/create-customer`, method: 'POST', path: '/customers/', kind: 'write', params: { email: { in: 'body', type: 'string', required: true, description: 'Unique within the organization.' }, name: { in: 'body', type: 'string', nullable: true }, external_id: { in: 'body', type: 'string', nullable: true, description: 'The customer\'s ID in your system, unique in the organization; it cannot be changed later.' }, organization_id: { in: 'body', type: 'string', required: true, description: 'The organization owning the customer: the connection\'s account id. Polar: "Required unless you use an organization token."' } }, result: customer },
    'orders.list': { docs: `${ref}/orders/list-orders`, path: '/orders/', paging: 'page', records: 'items', params: { customer_id: queryStr, subscription_id: queryStr, organization_id: organization, limit }, result: { items: [order] } },
    'orders.get': { docs: `${ref}/orders/get-order`, path: '/orders/{id}', notFound: 'null', params: { id: pathStr }, result: order },
    'subscriptions.list': { docs: `${ref}/subscriptions/list-subscriptions`, path: '/subscriptions/', paging: 'page', records: 'items', params: { customer_id: queryStr, active: queryBool, organization_id: organization, limit }, result: { items: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscriptions/get-subscription`, path: '/subscriptions/{id}', notFound: 'null', params: { id: pathStr }, result: subscription },
    'products.list': { docs: `${ref}/products/list-products`, path: '/products/', paging: 'page', records: 'items', params: { is_archived: queryBool, organization_id: organization, limit }, result: { items: [product] } },
  },
});
