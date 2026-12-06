import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const money = { centAmount: 'integer', currencyCode: 'string' } as const;
const order = { id: 'string', 'orderNumber?': 'string', 'customerId?': 'string', orderState: 'string', 'paymentState?': 'string', totalPrice: money, createdAt: 'string', lastModifiedAt: 'string' } as const;
const customer = { id: 'string', email: 'string', 'firstName?': 'string', 'lastName?': 'string', 'customerNumber?': 'string', isEmailVerified: 'boolean', createdAt: 'string', lastModifiedAt: 'string' } as const;
const product = { id: 'string', 'key?': 'string', productType: { id: 'string' }, masterData: { published: 'boolean', hasStagedChanges: 'boolean' }, createdAt: 'string', lastModifiedAt: 'string' } as const;
const inventoryEntry = { id: 'string', 'key?': 'string', sku: 'string', 'supplyChannel?': { id: 'string' }, quantityOnStock: 'integer', availableQuantity: 'integer', createdAt: 'string', lastModifiedAt: 'string' } as const;
const review = { id: 'string', 'rating?': 'integer', 'target?': { typeId: 'string', id: 'string' }, includedInStatistics: 'boolean', 'state?': { id: 'string' }, 'customer?': { id: 'string' }, createdAt: 'string', lastModifiedAt: 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'How many records a page holds, 0 to 500 (20 by default).' } } as const;
const id = { id: pathStr } as const;
const page = (name: string) => `https://docs.commercetools.com/api/projects/${name}`;
const authHosts = { 'api.us-central1.gcp.commercetools.com': 'auth.us-central1.gcp.commercetools.com', 'api.us-east-2.aws.commercetools.com': 'auth.us-east-2.aws.commercetools.com', 'api.europe-west1.gcp.commercetools.com': 'auth.europe-west1.gcp.commercetools.com', 'api.eu-central-1.aws.commercetools.com': 'auth.eu-central-1.aws.commercetools.com', 'api.australia-southeast1.gcp.commercetools.com': 'auth.australia-southeast1.gcp.commercetools.com' } as const;
export const commercetools = defineProvider({
  id: 'commercetools', name: 'commercetools', docs: 'https://docs.commercetools.com/api/authorization', categories: ['ecommerce'],
  fields: [{ name: 'apiHost', title: 'Region', choices: ['api.us-central1.gcp.commercetools.com', 'api.us-east-2.aws.commercetools.com', 'api.europe-west1.gcp.commercetools.com', 'api.eu-central-1.aws.commercetools.com', 'api.australia-southeast1.gcp.commercetools.com'], default: 'api.us-central1.gcp.commercetools.com', help: "Your Project's Region, by the API URL shown when its API Client was made: North America (Google Cloud, Iowa) api.us-central1.gcp.commercetools.com, North America (AWS, Ohio) api.us-east-2.aws.commercetools.com, Europe (Google Cloud, Belgium) api.europe-west1.gcp.commercetools.com, Europe (AWS, Frankfurt) api.eu-central-1.aws.commercetools.com or Australia (Google Cloud, Sydney) api.australia-southeast1.gcp.commercetools.com.", hosts: { authHost: authHosts } }, { name: 'projectKey', title: 'Project key', help: 'The key of your commercetools Project.' }, { name: 'clientId', title: 'Client ID', help: 'For your own commercetools Project: an API Client made in the Merchant Center (Settings > Developer settings) with the View scopes for Products, Orders, Customers and Project settings, and no Manage scope. The client then reads all products, product types, channels, inventory, reviews, product discounts, categories and tax categories; all carts and orders, associate carts and orders, zones, cart discounts, discount codes, states and shipping methods; all customers with their emails, names and addresses, and customer groups; all custom objects; and the Project\'s settings.' }, { name: 'clientSecret', title: 'Client secret', secret: true }],
  auth: [{ kind: 'token', request: { url: 'https://{authHost}/oauth/token', body: { grant_type: 'client_credentials', scope: 'view_products:{projectKey} view_orders:{projectKey} view_customers:{projectKey} view_project_settings:{projectKey}' }, basic: ['{clientId}', '{clientSecret}'] } }],
  http: { baseUrl: 'https://{apiHost}/{projectKey}', host: [...Object.keys(authHosts), ...Object.values(authHosts)], retry: { wait: { header: 'ratelimit-reset', unit: 's' } } },
  identify: { request: { path: '' }, id: 'key', name: 'name' },
  errors: { detail: 'errors.0.code' },
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'results' } },
  operations: {
    'products.list': { docs: page('products'), path: '/products', paging: 'offset', records: 'results', params: limit, result: { results: [product] } },
    'products.get': { docs: page('products'), path: '/products/{id}', notFound: 'null', params: id, result: product },
    'orders.list': { docs: page('orders'), path: '/orders', paging: 'offset', records: 'results', params: limit, result: { results: [order] } },
    'orders.get': { docs: page('orders'), path: '/orders/{id}', notFound: 'null', params: id, result: order },
    'customers.list': { docs: page('customers'), path: '/customers', paging: 'offset', records: 'results', params: limit, result: { results: [customer] } },
    'customers.get': { docs: page('customers'), path: '/customers/{id}', notFound: 'null', params: id, result: customer },
    'inventory.list': { docs: page('inventory'), path: '/inventory', paging: 'offset', records: 'results', params: limit, result: { results: [inventoryEntry] } },
    'reviews.list': { docs: page('reviews'), path: '/reviews', paging: 'offset', records: 'results', params: limit, result: { results: [review] } },
    'reviews.get': { docs: page('reviews'), path: '/reviews/{id}', notFound: 'null', params: id, result: review },
  },
});
