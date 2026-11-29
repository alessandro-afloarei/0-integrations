import { defineProvider } from '../catalogue.js';

/** Polar: OAuth 2 through a client made in Account Settings → OAuth Apps, its token held to one organization, then an
 * organization access token for your own organization; production only (the sandbox has its own sign-in and API hosts).
 * A 429 carries Retry-After: https://polar.sh/docs/api-reference/2026-10/introduction. Endpoints, PKCE (S256) and the
 * client's body authentication: https://api.polar.sh/.well-known/openid-configuration */
const ref = 'https://polar.sh/docs/api-reference/2026-10';
const customer = { id: 'string', 'email?': 'string', 'name?': 'string', type: 'string', 'external_id?': 'string',
  'organization_id?': 'string', created_at: 'string', 'modified_at?': 'string' } as const;
const order = { id: 'string', status: 'string', paid: 'boolean', total_amount: 'integer', currency: 'string',
  customer_id: 'string', 'invoice_number?': 'string', created_at: 'string' } as const;
const subscription = { id: 'string', status: 'string', amount: 'integer', currency: 'string', recurring_interval: 'string',
  customer_id: 'string', current_period_end: 'string', created_at: 'string' } as const;
const product = { id: 'string', name: 'string', 'description?': 'string', 'recurring_interval?': 'string',
  is_archived: 'boolean', created_at: 'string' } as const;
const organization = { in: 'query', type: 'string', description: 'Filter by organization ID.' } as const;
const limit = { in: 'query', type: 'integer', description: '10 by default, at most 100.' } as const;

export const polar = defineProvider({
  id: 'polar', name: 'Polar', docs: 'https://polar.sh/docs/integrate/oauth2/connect',
  categories: ['finance'],
  // `sub_type=organization` "Makes the user pick exactly one organization on the consent screen, so the token is
  // limited to it"; each refresh returns a new refresh token. The client is made in Account Settings → OAuth Apps:
  // https://polar.sh/docs/integrate/oauth2/setup. OAuth is for an app that serves other Polar users, the organization
  // access token for your own: https://polar.sh/docs/integrate/oauth2/introduction, https://polar.sh/docs/integrate/oat
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://polar.sh/oauth2/authorize', tokenUrl: 'https://api.polar.sh/v1/oauth2/token',
    authorizeParams: { response_type: 'code', sub_type: 'organization' } },
  { kind: 'key', fields: [{ name: 'accessToken', title: 'Organization access token', secret: true,
    help: 'For your own organization: a token from Settings → Access Tokens (polar_oat_…), production\'s own, with organizations:read, which sign-in reads, and what your calls need: customers:read, customers:write, orders:read, subscriptions:read, products:read. It expires as set when made, or never. An app or service for other Polar users connects with OAuth instead.' }] }],
  scopes: { default: ['organizations:read', 'customers:read', 'customers:write', 'orders:read', 'subscriptions:read',
    'products:read'] },
  // "To disconnect a user, revoke the token": https://polar.sh/docs/api-reference/current/oauth2/revoke-token
  revoke: { url: 'https://api.polar.sh/v1/oauth2/revoke', token: ['refresh', 'access'] },
  // Pinned: a request that names no version gets the Current one, which changes each quarter:
  // https://polar.sh/docs/api-reference/versioning
  http: { baseUrl: 'https://api.polar.sh/v1', headers: { 'polar-version': '2026-10' }, retry: {} },
  // The token reaches one organization (`sub_type`, or an organization access token): the first one listed is it.
  // https://polar.sh/docs/api-reference/2026-10/organizations/list-organizations
  identify: { request: { path: '/organizations/' }, id: 'items.0.id', name: 'items.0.name' },
  // Pages count from 1; `max_page` is "Total number of pages available, given the current limit value".
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'items', total: { pages: 'pagination.max_page' } } },
  // The signed `webhook-id` is the same on every retry: https://polar.sh/docs/integrate/webhooks/delivery. A secret
  // made before 8 September 2026 keys Polar's original HMAC: pass its whsec_ string base64-encoded.
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
  operations: {
    'customers.list': { docs: `${ref}/customers/list-customers`, path: '/customers/', paging: 'page', records: 'items',
      params: { email: { in: 'query', type: 'string', description: 'An exact email address.' },
        query: { in: 'query', type: 'string', description: 'Matches the name, email or external ID.' },
        organization_id: organization, limit },
      result: { items: [customer] } },
    'customers.get': { docs: `${ref}/customers/get-customer`, path: '/customers/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: customer },
    // Makes a customer from an email address and a name. The OAuth 2 token is a user's, so the organization is named,
    // the connection's own (an organization access token needs none, its page says).
    'customers.create': { docs: `${ref}/customers/create-customer`, method: 'POST', path: '/customers/', kind: 'write',
      params: { email: { in: 'body', type: 'string', required: true, description: 'Unique within the organization.' },
        name: { in: 'body', type: 'string', nullable: true },
        external_id: { in: 'body', type: 'string', nullable: true,
          description: 'The customer\'s ID in your system, unique in the organization; it cannot be changed later.' },
        organization_id: { in: 'body', type: 'string', required: true,
          description: 'The organization owning the customer: the connection\'s account id. Polar: "Required unless you use an organization token."' } },
      result: customer },
    'orders.list': { docs: `${ref}/orders/list-orders`, path: '/orders/', paging: 'page', records: 'items',
      params: { customer_id: { in: 'query', type: 'string' }, subscription_id: { in: 'query', type: 'string' },
        organization_id: organization, limit },
      result: { items: [order] } },
    'orders.get': { docs: `${ref}/orders/get-order`, path: '/orders/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: order },
    'subscriptions.list': { docs: `${ref}/subscriptions/list-subscriptions`, path: '/subscriptions/', paging: 'page',
      records: 'items',
      params: { customer_id: { in: 'query', type: 'string' }, active: { in: 'query', type: 'boolean' },
        organization_id: organization, limit },
      result: { items: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscriptions/get-subscription`, path: '/subscriptions/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: subscription },
    'products.list': { docs: `${ref}/products/list-products`, path: '/products/', paging: 'page', records: 'items',
      params: { is_archived: { in: 'query', type: 'boolean' }, organization_id: organization, limit },
      result: { items: [product] } },
  },
});
