import { defineProvider } from '../catalogue.js';

/** PrestaShop 9's Admin API: an API client's id and secret buy a token on the shop's own `/admin-api/access_token`
 * (client credentials); the entry only reads. Each scope goes as one repeated `scope[]`, so the request asks one,
 * `product_read`: customers and order returns, each needing its own scope, are not declared, and the Admin API has no
 * orders list. A product's `coverThumbnailUrl` is not declared. Answer shapes: the swagger-doc page's OpenAPI file. */
const ref = 'https://devdocs.prestashop-project.org/9/admin-api/swagger-doc/';

export const prestashopadmin = defineProvider({
  id: 'prestashopadmin', name: 'PrestaShop Admin API', docs: 'https://devdocs.prestashop-project.org/9/admin-api/authorization_server/internal_authorization/',
  categories: ['ecommerce'],
  fields: [{ name: 'host', title: 'Shop host',
    help: 'Your PrestaShop 9 shop\'s host name, without https:// (shop.example.com), with its port if it is not 443 (shop.example.com:8443) and the subfolder it is installed in, if any (example.com/prestashop). In production mode the Admin API needs HTTPS: a shop on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. Nor can a multistore shop with the Admin API\'s multistore feature turned on, where every request must name a shop.' },
  { name: 'clientId', title: 'Client ID',
    help: 'Make an API client under Advanced Parameters, then Admin API (on by default in PrestaShop 9), with the product_read scope alone, and give its Client ID.' },
  { name: 'clientSecret', title: 'Client secret', secret: true,
    help: 'The client secret, shown once when the client is saved. It gets a token for any scope its client has: product_read reads products, their combinations and images, and any of the client\'s tokens can also delete a product image, which the Admin API\'s description guards with no scope; any other scope the client is given (a write scope creates, changes and deletes) the secret can use too.' }],
  // The answer is `{ token_type, expires_in, access_token }`, a JWT that lasts the client's Lifetime (3,600 s in
  // the sample).
  auth: [{ kind: 'token', request: { url: 'https://{host}/admin-api/access_token',
    body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}', 'scope[]': 'product_read' } } }],
  http: { baseUrl: 'https://{host}/admin-api', host: '*' },
  // The API client itself, an id local to that shop; it needs no scope. The OpenAPI file's path (its prose writes
  // `/admin-api/api-client/info`): https://devdocs.prestashop-project.org/9/admin-api/how-to-use/
  identify: { request: { path: '/api-clients/infos' }, id: 'apiClientId', name: 'clientName' },
  // Collections answer a JSON array; `page` counts from 1, its default.
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'products.list': { docs: ref, path: '/products', paging: 'page',
      result: [{ productId: 'integer', 'type?': 'string', 'enabled?': 'boolean', 'name?': 'string', 'quantity?': 'integer',
        'priceTaxExcluded?': 'number', 'priceTaxIncluded?': 'number', 'category?': 'string' }] },
    // Names, descriptions and other translated fields are maps keyed by language: none is declared.
    'products.get': { docs: ref, path: '/products/{productId}', notFound: 'null',
      params: { productId: { in: 'path', type: 'string', required: true } },
      result: { productId: 'integer', 'type?': 'string', 'enabled?': 'boolean', 'reference?': 'string', 'quantity?': 'integer',
        'priceTaxExcluded?': 'number', 'priceTaxIncluded?': 'number', 'visibility?': 'string' } },
    'products.search': { docs: ref, path: '/products/search', paging: 'page',
      params: { phrase: { in: 'query', type: 'string', required: true, description: 'The words to find.' },
        resultsLimit: { in: 'query', type: 'integer', required: true, description: 'The most results to return, 20 by default.' },
        isoCode: { in: 'query', type: 'string', required: true, description: 'A currency\'s ISO code (EUR, USD) for the prices.' } },
      result: [{ productId: 'integer', 'name?': 'string', 'priceTaxIncl?': 'number', 'priceTaxExcl?': 'number', 'stock?': 'integer',
        'availableOutOfStock?': 'boolean' }] },
  },
});
