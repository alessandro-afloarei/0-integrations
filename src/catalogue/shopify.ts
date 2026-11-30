import { defineProvider } from '../catalogue.js';

/** Shopify: OAuth 2 on the shop's own host, for an app outside the Shopify admin. Shopify approves a public app before
 * merchants can install it. The callback's `hmac` is not checked: the shop is the value the person typed, never the
 * callback's, and the `state` and the client secret on the exchange stand for it; an app may check it itself:
 * https://shopify.dev/docs/apps/build/authentication-authorization/authenticate-standalone-apps */
export const shopify = defineProvider({
  id: 'shopify', name: 'Shopify', docs: 'https://shopify.dev/docs/api/admin-graphql',
  categories: ['ecommerce'],
  fields: [{ name: 'shop', title: 'Shop', help: 'The name before .myshopify.com in your store\'s admin address: acme for acme.myshopify.com.' }],
  // The code exchange asks an expiring offline token (`expiring=1`), which public apps created on or after April 1,
  // 2026, and all other apps created on or after December 1, 2026, must use; a public app still on non-expiring tokens
  // is delisted and blocked from new installs on January 1, 2027, and its requests are rejected from April 1, 2027. The
  // token lasts an hour, and each refresh returns a new refresh token. No token revoke exists: an uninstall ends the
  // app's access. Its terms ask an app to delete a shop's data within 30 days of an uninstall:
  // https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{shop}.myshopify.com/admin/oauth/authorize', tokenUrl: 'https://{shop}.myshopify.com/admin/oauth/access_token',
    scopeSeparator: ',', exchangeParams: { expiring: '1' }, send: { header: 'x-shopify-access-token' } }],
  scopes: { default: ['read_products'] },
  http: { baseUrl: 'https://{shop}.myshopify.com/admin/api/2026-10/graphql.json', host: '*.myshopify.com' },
  identify: { request: { graphql: 'query Shop { shop { id name } }' }, id: 'data.shop.id', name: 'data.shop.name' },
  // A 200 can hold `errors`, its code at `extensions.code`: https://shopify.dev/docs/api/admin-graphql/latest#200-ok
  errors: { detail: 'errors.0.extensions.code', failed: { path: 'errors.0' }, rules: [{ when: { detail: 'THROTTLED' }, code: 'rate_limited' }] },
  paging: { products: { kind: 'cursor', next: 'data.products.pageInfo.endCursor', more: 'data.products.pageInfo.hasNextPage', send: { variables: 'after' } } },
  operations: {
    // `read_products` also reads variants and collections. A walk stops at 25,000 objects.
    'products.list': { docs: 'https://shopify.dev/docs/api/admin-graphql/latest/queries/products', kind: 'read', paging: 'products', records: 'data.products.nodes',
      graphql: 'query Products($first: Int!, $after: String) { products(first: $first, after: $after) { nodes { id title status updatedAt } pageInfo { hasNextPage endCursor } } }',
      params: { first: { in: 'variables', type: 'integer', required: true, description: 'How many products a page holds, at most 250.' } },
      result: { data: { products: { nodes: [{ id: 'string', 'title?': 'string', 'status?': 'string', 'updatedAt?': 'string' }],
        pageInfo: { 'hasNextPage?': 'boolean', 'endCursor?': 'string' } } } } },
  },
});
