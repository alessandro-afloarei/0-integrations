import { defineProvider } from '../catalogue.js';

/** Saleor (GraphQL): a local app's token, sent as Bearer; the entry only reads, every operation a query. Its API ends in
 * `/graphql/`. Webhooks are signed with RS256 JWS by the store's own key, or a deprecated HMAC: none declared.
 * Permissions: https://docs.saleor.io/developer/permissions */
const ref = 'https://docs.saleor.io/api-reference';
const first = { first: { in: 'variables', type: 'integer', required: true,
  description: 'How many a page holds, at most 100; `hasNextPage` is calculated only with `first`.' } } as const;
const pageInfo = { hasNextPage: 'boolean', 'endCursor?': 'string' } as const;
const product = { id: 'string', name: 'string', slug: 'string', created: 'string', updatedAt: 'string' } as const;

export const saleor = defineProvider({
  id: 'saleor', name: 'Saleor', docs: 'https://docs.saleor.io/api-usage/authentication',
  categories: ['ecommerce'],
  fields: [{ name: 'host', title: 'Saleor API host',
    help: 'The host of your Saleor API URL, the address that ends in /graphql/, without https:// and without /graphql/ (a Saleor Cloud environment\'s API URL is in its details: example.saleor.cloud), and its port if it is not 443 (shop.example.com:8443). A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect.' },
  { name: 'accessToken', title: 'App token', secret: true,
    help: 'The token of a local app (Extensions, then Add Extension, then Provide details manually) with the MANAGE_ORDERS permission alone, which reads orders, customers and unpublished products. Saleor has no read-only permission: MANAGE_ORDERS also creates, updates, fulfils (a fulfilment can email the customer), cancels and refunds orders, marks them paid, creates draft orders and adds notes, in every channel unless the app is restricted to some.' }],
  auth: [{ kind: 'key' }],
  // A Saleor Cloud sandbox answers 429 past its limit, which "resets every 60 seconds"; production and self-hosted
  // Saleor have no limit unless traffic harms the service: https://docs.saleor.io/api-usage/usage-limits
  http: { baseUrl: 'https://{host}/graphql/', host: '*', retry: { defaultWaitMs: 60000 } },
  // `app` with no id is the authenticated app: https://docs.saleor.io/api-reference/apps/queries/app
  identify: { request: { graphql: 'query App { app { id name } }' }, id: 'data.app.id', name: 'data.app.name' },
  // Relay connections: https://docs.saleor.io/api-usage/pagination
  paging: {
    products: { kind: 'cursor', next: 'data.products.pageInfo.endCursor', more: 'data.products.pageInfo.hasNextPage', send: { variables: 'after' } } },
  operations: {
    'products.list': { docs: `${ref}/products/queries/products`, kind: 'read', paging: 'products', records: 'data.products.edges',
      graphql: 'query Products($first: Int!, $after: String) { products(first: $first, after: $after) { edges { node { id name slug created updatedAt } } pageInfo { hasNextPage endCursor } } }',
      params: first, result: { data: { products: { edges: [{ node: product }], pageInfo } } } },
  },
});
