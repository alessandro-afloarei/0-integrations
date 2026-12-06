import { defineProvider } from '../catalogue.js';
import { pathInt, pathStr } from '../catalogue-helpers.js';
const authHosts = ['auth.mercadolibre.com.ar', 'auth.mercadolivre.com.br', 'auth.mercadolibre.com.uy'] as const;
const order = { id: 'integer', 'status?': 'string', 'date_created?': 'string', 'date_closed?': 'string', 'date_last_updated?': 'string', 'total_amount?': 'number', 'currency_id?': 'string' } as const;
const item = { id: 'string', 'title?': 'string', 'seller_id?': 'integer', 'category_id?': 'string', 'price?': 'number', 'currency_id?': 'string', 'available_quantity?': 'integer', 'last_updated?': 'string' } as const;
export const mercadolibre = defineProvider({
  id: 'mercadolibre', name: 'Mercado Libre', docs: 'https://developers.mercadolibre.com.ar/en_us/authentication-and-authorization', categories: ['ecommerce'],
  fields: [{ name: 'authHost', title: 'Country', choices: authHosts, default: 'auth.mercadolibre.com.ar', help: 'Where the seller sells: Argentina (auth.mercadolibre.com.ar), Brazil (auth.mercadolivre.com.br) or Uruguay (auth.mercadolibre.com.uy). A seller in another country cannot connect yet.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{authHost}/authorization', tokenUrl: 'https://api.mercadolibre.com/oauth/token', authorizeParams: { response_type: 'code' }, help: 'Sign in with the seller\'s main Mercado Libre account: an operator or collaborator account is refused. The grant has the scopes the app was registered with. Read lets the app use every GET the API offers for the seller\'s account, such as its orders with buyers\' names, emails and phone numbers, and its listings; offline access keeps it connected. An app also registered with write can use every PUT, POST and DELETE the API offers a seller, such as listing, changing and closing items, leaving feedback on orders and blocking buyers. A connection unused for 4 months ends.' }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api.mercadolibre.com', host: authHosts, retry: {} },
  identify: { id: 'tokenAnswer.user_id' },
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'results', total: { entries: 'paging.total' } } },
  operations: {
    'orders.search': { docs: 'https://developers.mercadolibre.com.ar/en_us/manage-sales', path: '/orders/search', params: { seller: { in: 'query', type: 'integer', required: true, description: 'The seller\'s user id: the connection\'s account id.' } }, result: { results: [order] } },
    'orders.get': { docs: 'https://developers.mercadolibre.com.ar/en_us/manage-sales', path: '/orders/{id}', params: { id: pathInt }, result: order },
    'items.search': { docs: 'https://developers.mercadolibre.com.ar/en_us/items-and-searches', path: '/users/{user_id}/items/search', paging: 'offset', records: 'results', params: { user_id: { in: 'path', type: 'integer', required: true, description: 'The seller\'s user id: the connection\'s account id.' }, limit: { in: 'query', type: 'integer', description: 'How many ids a page holds, at most 100 (50 by default).' } }, result: { results: ['string'] } },
    'items.get': { docs: 'https://developers.mercadolibre.com.ar/en_us/list-products', path: '/items/{id}', params: { id: pathStr }, result: item },
  },
});
